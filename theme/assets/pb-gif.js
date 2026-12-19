/* pb-gif.js: Photobooth's file makers, no libraries.
   PB.gif(frames, delayCs)  -> Blob (image/gif)   frames = [canvas | ImageData], all the same size; loops forever
   PB.zip(files)            -> Blob (application/zip, stored)   files = [{name, bytes: Uint8Array}]
   PB.store                 this browser's own photo album (IndexedDB): put / list / get / del. Nothing leaves the device. */
(function () {
  'use strict';
  var PB = window.PB = window.PB || {};

  /* ------------------------------------------------------------------ palette: median cut over sampled pixels */
  function buildPalette(datas) {
    var samples = [], total = 0, i, d;
    for (i = 0; i < datas.length; i++) total += datas[i].length / 4;
    var step = Math.max(1, Math.floor(total / 24000));
    for (i = 0; i < datas.length; i++) {
      d = datas[i];
      for (var p = 0; p < d.length; p += 4 * step) samples.push((d[p] << 16) | (d[p + 1] << 8) | d[p + 2]);
    }
    var boxes = [samples];
    while (boxes.length < 255) {
      var bi = -1, best = -1, ch = 0;
      for (i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        if (b.length < 2) continue;
        var mn = [255, 255, 255], mx = [0, 0, 0];
        for (var k = 0; k < b.length; k++) {
          var c = b[k], r = c >> 16, g = (c >> 8) & 255, bl = c & 255;
          if (r < mn[0]) mn[0] = r; if (r > mx[0]) mx[0] = r;
          if (g < mn[1]) mn[1] = g; if (g > mx[1]) mx[1] = g;
          if (bl < mn[2]) mn[2] = bl; if (bl > mx[2]) mx[2] = bl;
        }
        var rr = mx[0] - mn[0], gr = mx[1] - mn[1], br = mx[2] - mn[2], range = Math.max(rr, gr, br) * Math.sqrt(b.length);
        if (range > best) { best = range; bi = i; ch = rr >= gr && rr >= br ? 16 : (gr >= br ? 8 : 0); }
      }
      if (bi < 0) break;
      var box = boxes[bi].slice().sort(function (a, b2) { return ((a >> ch) & 255) - ((b2 >> ch) & 255); });
      var mid = box.length >> 1;
      boxes.splice(bi, 1, box.slice(0, mid), box.slice(mid));
    }
    var pal = [];
    for (i = 0; i < boxes.length; i++) {
      var bx = boxes[i];
      if (!bx.length) continue;
      var sr = 0, sg = 0, sb = 0;
      for (var j = 0; j < bx.length; j++) { sr += bx[j] >> 16; sg += (bx[j] >> 8) & 255; sb += bx[j] & 255; }
      pal.push([Math.round(sr / bx.length), Math.round(sg / bx.length), Math.round(sb / bx.length)]);
    }
    while (pal.length < 256) pal.push([0, 0, 0]);
    return pal;
  }

  function nearest(pal, r, g, b) {
    var bi = 0, bd = 1e9;
    for (var i = 0; i < pal.length; i++) {
      var p = pal[i], dr = p[0] - r, dg = p[1] - g, db = p[2] - b, dd = dr * dr * 2 + dg * dg * 4 + db * db * 3;
      if (dd < bd) { bd = dd; bi = i; }
    }
    return bi;
  }

  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  function indexFrame(d, w, h, pal, cache) {
    var out = new Uint8Array(w * h);
    for (var y = 0, o = 0; y < h; y++) {
      for (var x = 0; x < w; x++, o++) {
        var p = o * 4, t = (BAYER[(y & 3) * 4 + (x & 3)] - 7.5) * 1.6;
        var r = Math.max(0, Math.min(255, d[p] + t)), g = Math.max(0, Math.min(255, d[p + 1] + t)), b = Math.max(0, Math.min(255, d[p + 2] + t));
        var key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
        var v = cache[key];
        if (v === 255) { v = nearest(pal, (r & 248) + 4, (g & 248) + 4, (b & 248) + 4); cache[key] = v; }
        out[o] = v;
      }
    }
    return out;
  }

  /* ------------------------------------------------------------------ LZW (GIF flavour, 8-bit codes) */
  function lzw(pixels, out) {
    var minSize = 8, clear = 256, eoi = 257, size = minSize + 1, next = eoi + 1;
    var dict = new Map(), buf = 0, nbits = 0, block = [];
    out.push(minSize);
    function emit(code) {
      buf |= code << nbits; nbits += size;
      while (nbits >= 8) { block.push(buf & 255); buf >>= 8; nbits -= 8; if (block.length === 255) { out.push(255); for (var i = 0; i < 255; i++) out.push(block[i]); block = []; } }
    }
    emit(clear);
    var prefix = pixels[0];
    for (var i = 1; i < pixels.length; i++) {
      var k = pixels[i], key = prefix * 256 + k, found = dict.get(key);
      if (found !== undefined) { prefix = found; continue; }
      emit(prefix);
      if (next < 4096) {
        dict.set(key, next++);
        if (next > (1 << size) && size < 12) size++;
      } else {
        emit(clear); dict.clear(); size = minSize + 1; next = eoi + 1;
      }
      prefix = k;
    }
    emit(prefix); emit(eoi);
    if (nbits > 0) block.push(buf & 255);
    if (block.length) { out.push(block.length); for (var j = 0; j < block.length; j++) out.push(block[j]); }
    out.push(0);
  }

  function dataOf(f) {
    if (f.data) return f;
    return f.getContext('2d').getImageData(0, 0, f.width, f.height);
  }

  PB.gif = function (frames, delayCs) {
    var imgs = frames.map(dataOf), w = imgs[0].width, h = imgs[0].height;
    var pal = buildPalette(imgs.map(function (im) { return im.data; }));
    var cache = new Uint8Array(32768).fill(255);
    var out = [];
    function str(s) { for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); }
    function u16(v) { out.push(v & 255, (v >> 8) & 255); }
    str('GIF89a'); u16(w); u16(h); out.push(0xf7, 0, 0);
    for (var i = 0; i < 256; i++) out.push(pal[i][0], pal[i][1], pal[i][2]);
    out.push(0x21, 0xff, 11); str('NETSCAPE2.0'); out.push(3, 1, 0, 0, 0);  // loop forever
    for (var f = 0; f < imgs.length; f++) {
      var dl = Array.isArray(delayCs) ? delayCs[f] : delayCs;
      out.push(0x21, 0xf9, 4, 0); u16(dl || 10); out.push(0, 0);
      out.push(0x2c); u16(0); u16(0); u16(w); u16(h); out.push(0);
      lzw(indexFrame(imgs[f].data, w, h, pal, cache), out);
    }
    out.push(0x3b);
    return new Blob([new Uint8Array(out)], { type: 'image/gif' });
  };

  /* ------------------------------------------------------------------ zip (stored, no compression: photos are already compressed) */
  var CRC = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  function crc32(b) { var c = 0xffffffff; for (var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

  PB.zip = function (files) {
    var parts = [], central = [], offset = 0;
    function le(n, bytes) { var a = []; for (var i = 0; i < bytes; i++) a.push((n >>> (8 * i)) & 255); return a; }
    files.forEach(function (f) {
      var name = new TextEncoder().encode(f.name), crc = crc32(f.bytes), size = f.bytes.length;
      var head = [].concat([0x50, 0x4b, 3, 4], le(20, 2), le(0, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(size, 4), le(size, 4), le(name.length, 2), le(0, 2));
      parts.push(new Uint8Array(head), name, f.bytes);
      central.push(new Uint8Array([].concat([0x50, 0x4b, 1, 2], le(20, 2), le(20, 2), le(0, 2), le(0, 2), le(0, 2), le(0x21, 2), le(crc, 4), le(size, 4), le(size, 4),
        le(name.length, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(offset, 4))), name);
      offset += head.length + name.length + size;
    });
    var csize = central.reduce(function (s, p) { return s + p.length; }, 0);
    var end = new Uint8Array([].concat([0x50, 0x4b, 5, 6], le(0, 2), le(0, 2), le(files.length, 2), le(files.length, 2), le(csize, 4), le(offset, 4), le(0, 2)));
    return new Blob(parts.concat(central, [end]), { type: 'application/zip' });
  };

  /* ------------------------------------------------------------------ this device's album (IndexedDB) */
  var DB_NAME = 'photobooth', STORE = 'shots', LIMIT = 200, dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (res, rej) {
      var r = indexedDB.open(DB_NAME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore(STORE, { keyPath: 'id' }); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
    dbp.catch(function () { dbp = null; });
    return dbp;
  }
  function tx(mode, fn) {
    return db().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), st = t.objectStore(STORE), out = fn(st);
        t.oncomplete = function () { res(out && 'result' in out ? out.result : out); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  PB.store = {
    put: function (rec) {
      return tx('readwrite', function (st) { return st.put(rec); }).then(function () { return PB.store.trim(); });
    },
    all: function () { return tx('readonly', function (st) { return st.getAll(); }); },
    /* newest first, without the big files: [{id, created, kind, format, effect, thumb, posted}] as JSON text */
    list: function () {
      return PB.store.all().then(function (rows) {
        rows.sort(function (a, b) { return b.created - a.created; });
        return JSON.stringify(rows.map(function (r) {
          return { id: r.id, created: r.created, kind: r.kind, format: r.format, effect: r.effect, thumb: r.thumb, posted: r.posted || '' };
        }));
      });
    },
    get: function (id) { return tx('readonly', function (st) { return st.get(id); }); },
    del: function (id) { return tx('readwrite', function (st) { return st.delete(id); }); },
    mark: function (id, posted) {
      return PB.store.get(id).then(function (r) { if (!r) return null; r.posted = posted; return tx('readwrite', function (st) { return st.put(r); }); });
    },
    trim: function () {
      return PB.store.all().then(function (rows) {
        if (rows.length <= LIMIT) return rows.length;
        rows.sort(function (a, b) { return a.created - b.created; });
        var extra = rows.slice(0, rows.length - LIMIT);
        return tx('readwrite', function (st) { extra.forEach(function (r) { st.delete(r.id); }); }).then(function () { return LIMIT; });
      });
    },
    clear: function () { return tx('readwrite', function (st) { return st.clear(); }); }
  };
})();
