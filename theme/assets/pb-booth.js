/* pb-booth.js: the photobooth engine. Python (Components/Stage) mounts it and drives it; it owns the camera, the
   picture pipeline and the nine shot formats, and hands finished shots back as small JSON descriptions.

   PB.FORMATS, PB.EFFECTS, PB.CATEGORIES, PB.SWIPE      the menus (Python shows them as chips)
   PB.booth(host, opts, hooks) -> api
     opts  {caption, theme, smallText}                  caption under every shot (party name or the date), frame theme
     hooks {state(json), result(json), effect(id)}      Python functions; called only when something changed
     api   start() flip() useFile(file) setFormat(id) setEffect(id) next(dir) surprise() shoot() done() cancel()
           setTimer(s) setSound(on) setSmileSnap(on) setClipSound(id) setCaption(text, theme) destroy()
   PB.result(id) / PB.share(id, title) / PB.save(id) / PB.blobOf(id) / PB.load(albumId) / PB.saveZip(json, name)

   Pipeline per frame: camera -> raw (mirrored, cropped) -> [ML on a small copy] -> base (backgrounds, aura, crowd)
   -> fx (WebGL warps and styles) -> out (the clean picture that gets captured) -> view (out + guides, on screen). */
(function () {
  'use strict';
  var PB = window.PB = window.PB || {};

  /* ------------------------------------------------------------------ menus */
  PB.FORMATS = [
    { id: 'photo', name: 'Photo', hint: 'One shot after a 3, 2, 1' },
    { id: 'strip', name: 'Strip', hint: 'Four poses, one classic photo strip' },
    { id: 'boomerang', name: 'Boomerang', hint: 'A short loop that bounces back and forth' },
    { id: 'gif', name: 'GIF', hint: 'Six poses in a row, played as a flipbook' },
    { id: 'clone', name: 'Clone me', hint: 'Three shots: stand left, then middle, then right' },
    { id: 'timewarp', name: 'Time warp', hint: 'A line sweeps down and freezes whatever it passes' },
    { id: 'ghost', name: 'Ghost trail', hint: 'Keep moving: you leave a trail behind you' },
    { id: 'stopmo', name: 'Stop-motion', hint: 'Tap the shutter for every frame, then Done' },
    { id: 'clip', name: 'Mini clip', hint: 'Five seconds of video with a sound effect' }
  ];
  PB.CATEGORIES = [
    { id: 'hats', name: 'Hats & ears' }, { id: 'masks', name: 'Masks' }, { id: 'games', name: 'Party tricks' },
    { id: 'face', name: 'Face fun' }, { id: 'places', name: 'Places' }, { id: 'mirrors', name: 'Mirrors' },
    { id: 'styles', name: 'Styles' }, { id: 'frames', name: 'Frames' }
  ];
  function E(id, name, cat, kind, need, tip) { return { id: id, name: name, cat: cat, kind: kind, need: need || '', tip: tip || '' }; }
  PB.EFFECTS = [
    E('none', 'No effect', '', 'none'),
    E('bunny', 'Bunny ears', 'hats', 'prop', 'face', 'Raise your eyebrows to perk them up'), E('santa', 'Santa hat', 'hats', 'prop', 'face'),
    E('antlers', 'Reindeer', 'hats', 'prop', 'face'), E('elf', 'Elf hat', 'hats', 'prop', 'face'), E('crown', 'Crown', 'hats', 'prop', 'face'),
    E('tiara', 'Tiara', 'hats', 'prop', 'face'), E('flowers', 'Flower crown', 'hats', 'prop', 'face'), E('partyhat', 'Party hat', 'hats', 'prop', 'face'),
    E('tophat', 'Top hat', 'hats', 'prop', 'face'), E('gradcap', 'Grad cap', 'hats', 'prop', 'face'), E('viking', 'Viking', 'hats', 'prop', 'face'),
    E('halo', 'Halo', 'hats', 'prop', 'face'), E('cat', 'Cat ears', 'hats', 'prop', 'face'), E('hearts', 'Heart glasses', 'hats', 'prop', 'face'),
    E('stars', 'Star glasses', 'hats', 'prop', 'face'), E('shades', 'Cool shades', 'hats', 'prop', 'face'), E('moustache', 'Moustache', 'hats', 'prop', 'face', 'Smile to curl it up'),
    E('bowtie', 'Bow tie', 'hats', 'prop', 'face'),
    E('bear', 'Bear', 'masks', 'mask', 'face', 'Blink, smile and open your mouth: the bear copies you'),
    E('robot', 'Robot', 'masks', 'mask', 'face', 'Talk and watch the robot light up'), E('frog', 'Frog', 'masks', 'mask', 'face', 'Open wide!'),
    E('smileking', 'Smile contest', 'games', 'game', 'face', 'The biggest smile wins the crown'),
    E('confetti', 'Confetti mouth', 'games', 'game', 'face', 'Open your mouth wide'),
    E('bubbles', 'Speech bubble', 'games', 'game', 'face', 'Open your mouth for a new line'),
    E('faceswap', 'Face swap', 'games', 'game', 'face', 'Needs two people in the picture'),
    E('sparkles', 'Sparkle eyes', 'games', 'prop', 'face'),
    E('crowd', 'Echo crew', 'games', 'crowd', 'seg', 'Dance: your copies follow a beat behind'),
    E('aura', 'Mood aura', 'games', 'aura', 'seg,face', 'Smile to turn your glow gold'),
    E('bigeyes', 'Big eyes', 'face', 'gl', 'face'), E('bobble', 'Bobblehead', 'face', 'gl', 'face'), E('tinyface', 'Tiny face', 'face', 'gl', 'face'),
    E('bignose', 'Big nose', 'face', 'gl', 'face'), E('alien', 'Alien', 'face', 'gl', 'face'), E('longface', 'Long face', 'face', 'gl', 'face'),
    E('squishface', 'Squish', 'face', 'gl', 'face'), E('tinyeyes', 'Tiny eyes', 'face', 'gl', 'face'),
    E('moon', 'On the moon', 'places', 'scene', 'seg'), E('space', 'Outer space', 'places', 'scene', 'seg'), E('sea', 'Under the sea', 'places', 'scene', 'seg'),
    E('dino', 'Dino valley', 'places', 'scene', 'seg'), E('beach', 'Beach day', 'places', 'scene', 'seg'), E('party', 'Balloon party', 'places', 'scene', 'seg'),
    E('snow', 'Snowy night', 'places', 'scene', 'seg'), E('carpet', 'Red carpet', 'places', 'scene', 'seg'),
    E('tall', 'Tall mirror', 'mirrors', 'gl'), E('wide', 'Wide mirror', 'mirrors', 'gl'), E('hourglass', 'Hourglass', 'mirrors', 'gl'),
    E('wavy', 'Wobbly', 'mirrors', 'gl'), E('swirl', 'Swirl', 'mirrors', 'gl'), E('bulge', 'Bulge', 'mirrors', 'gl'), E('pinch', 'Pinch', 'mirrors', 'gl'),
    E('fisheye', 'Fisheye', 'mirrors', 'gl'), E('twin', 'Twins', 'mirrors', 'gl'), E('kaleido', 'Kaleidoscope', 'mirrors', 'gl'),
    E('ripple', 'Ripple', 'mirrors', 'gl'), E('planet', 'Tiny planet', 'mirrors', 'gl'),
    E('comic', 'Comic book', 'styles', 'gl'), E('popart', 'Pop art', 'styles', 'gl'), E('pixel', '8-bit', 'styles', 'gl'), E('vhs', 'Old tape', 'styles', 'gl'),
    E('thermal', 'Heat camera', 'styles', 'gl'), E('sketch', 'Pencil sketch', 'styles', 'gl'), E('oldfilm', 'Old film', 'styles', 'gl'),
    E('noir', 'Black and white', 'styles', 'gl'), E('glow', 'Glow lines', 'styles', 'gl'), E('dreamy', 'Dreamy', 'styles', 'gl'), E('duotone', 'Duotone', 'styles', 'gl'),
    E('magazine', 'Magazine cover', 'frames', 'frame'), E('employee', 'Employee of the month', 'frames', 'frame'),
    E('breaking', 'Breaking news', 'frames', 'frame'), E('wanted', 'Wanted', 'frames', 'frame'), E('award', 'Award winner', 'frames', 'frame')
  ];
  PB.SWIPE = ['none', 'bunny', 'santa', 'bigeyes', 'moon', 'swirl', 'crown', 'bear', 'comic', 'bubbles', 'tall', 'party', 'hearts',
    'popart', 'antlers', 'faceswap', 'magazine', 'bobble', 'sea', 'confetti', 'robot', 'kaleido', 'flowers', 'vhs', 'smileking'];
  var BY_ID = {};
  PB.EFFECTS.forEach(function (e) { BY_ID[e.id] = e; });
  PB.effectInfo = function (id) { return BY_ID[id] || BY_ID.none; };

  /* ------------------------------------------------------------------ sounds (made on the fly, no files) */
  var AC = null;
  function ac() {
    if (!AC) { var C = window.AudioContext || window.webkitAudioContext; if (C) AC = new C(); }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function noiseBuf(a, secs) {
    var b = a.createBuffer(1, Math.ceil(a.sampleRate * secs), a.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function env(a, node, t0, peak, atk, dec) {
    var gn = a.createGain(); gn.gain.setValueAtTime(0.0001, t0);
    gn.gain.exponentialRampToValueAtTime(peak, t0 + atk); gn.gain.exponentialRampToValueAtTime(0.0001, t0 + atk + dec);
    node.connect(gn); return gn;
  }
  function tone(a, out, type, f, t0, peak, atk, dec, f2) {
    var o = a.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + atk + dec);
    env(a, o, t0, peak, atk, dec).connect(out); o.start(t0); o.stop(t0 + atk + dec + 0.05);
  }
  function noise(a, out, t0, peak, atk, dec, hp, lp) {
    var s = a.createBufferSource(); s.buffer = noiseBuf(a, atk + dec + 0.05);
    var node = s;
    if (hp) { var h = a.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; node.connect(h); node = h; }
    if (lp) { var l = a.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; node.connect(l); node = l; }
    env(a, node, t0, peak, atk, dec).connect(out); s.start(t0);
  }
  var SFX = {
    beep: function (a, out, t, hi) { tone(a, out, 'sine', hi ? 1320 : 880, t, 0.25, 0.005, 0.16); },
    shutter: function (a, out, t) { noise(a, out, t, 0.5, 0.002, 0.06, 2000); noise(a, out, t + 0.09, 0.35, 0.002, 0.05, 3000); },
    tada: function (a, out, t) {
      [523, 659, 784].forEach(function (f) { tone(a, out, 'sawtooth', f, t, 0.07, 0.02, 0.22); });
      [523, 659, 784, 1047].forEach(function (f) { tone(a, out, 'sawtooth', f, t + 0.28, 0.07, 0.03, 1.1); });
      return 1.5;
    },
    drumroll: function (a, out, t) {
      for (var i = 0; i < 46; i++) noise(a, out, t + i * 0.032, 0.05 + i * 0.006, 0.002, 0.03, 200, 1800);
      noise(a, out, t + 1.5, 0.45, 0.005, 1.2, 5000);
      tone(a, out, 'sine', 90, t + 1.5, 0.5, 0.005, 0.3, 50);
      return 2.8;
    },
    applause: function (a, out, t) {
      for (var i = 0; i < 140; i++) { var tt = t + Math.random() * 2.6, k = 1 - Math.abs(tt - t - 1.2) / 1.6; noise(a, out, tt, 0.04 + 0.1 * Math.max(0, k), 0.001, 0.04, 900, 5000); }
      return 2.8;
    },
    boing: function (a, out, t) {
      var o = a.createOscillator(), lfo = a.createOscillator(), lg = a.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.5);
      lfo.frequency.value = 14; lg.gain.value = 30; lfo.connect(lg); lg.connect(o.frequency);
      env(a, o, t, 0.4, 0.01, 0.9).connect(out); o.start(t); lfo.start(t); o.stop(t + 1); lfo.stop(t + 1);
      return 1.0;
    },
    horn: function (a, out, t) {
      var o = a.createOscillator(), f = a.createBiquadFilter();
      o.type = 'square'; o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(600, t + 0.35); o.frequency.setValueAtTime(600, t + 0.9);
      f.type = 'lowpass'; f.frequency.value = 1600; o.connect(f);
      env(a, f, t, 0.18, 0.04, 1.0).connect(out); o.start(t); o.stop(t + 1.1);
      return 1.2;
    }
  };
  PB.CLIP_SOUNDS = [{ id: 'tada', name: 'Ta-da' }, { id: 'drumroll', name: 'Drumroll' }, { id: 'applause', name: 'Applause' },
    { id: 'boing', name: 'Boing' }, { id: 'horn', name: 'Party horn' }, { id: 'none', name: 'No sound' }];

  /* ------------------------------------------------------------------ results kept in memory, by id */
  var RESULTS = {};
  function newId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function describe(r) {
    return JSON.stringify({ id: r.id, kind: r.kind, mime: r.mime, url: r.url, w: r.w, h: r.h, format: r.format, effect: r.effect,
      name: r.name, size: r.blob.size, posted: r.posted || '' });
  }
  function ext(mime) { return /gif/.test(mime) ? 'gif' : /mp4/.test(mime) ? 'mp4' : /webm/.test(mime) ? 'webm' : /svg/.test(mime) ? 'svg' : /png/.test(mime) ? 'png' : 'jpg'; }
  function keep(blob, kind, w, h, format, effect, thumbCv) {
    var id = newId(), d = new Date();
    var stamp = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + '-' + ('0' + d.getHours()).slice(-2) + ('0' + d.getMinutes()).slice(-2) + ('0' + d.getSeconds()).slice(-2);
    var r = { id: id, blob: blob, kind: kind, mime: blob.type, url: URL.createObjectURL(blob), w: w, h: h, format: format, effect: effect,
      name: 'photobooth-' + stamp + '.' + ext(blob.type) };
    RESULTS[id] = r;
    var thumb = '';
    try { thumb = scaled(thumbCv, 280).toDataURL('image/jpeg', 0.72); } catch (e) { thumb = ''; }
    PB.store.put({ id: id, created: Date.now(), kind: kind, mime: blob.type, blob: blob, w: w, h: h, format: format, effect: effect, thumb: thumb, name: r.name })
      .catch(function () { /* private browsing: the album is just off */ });
    return r;
  }
  PB.result = function (id) { var r = RESULTS[id]; return r ? describe(r) : ''; };
  PB.blobOf = function (id) { var r = RESULTS[id]; return r ? r.blob : null; };
  PB.markPosted = function (id, key) { var r = RESULTS[id]; if (r) r.posted = key; PB.store.mark(id, key).catch(function () {}); };
  /* an album entry back into memory (so Share / Save / Post work on it); '' if it's gone */
  PB.load = function (albumId) {
    if (RESULTS[albumId]) return Promise.resolve(describe(RESULTS[albumId]));
    return PB.store.get(albumId).then(function (rec) {
      if (!rec) return '';
      RESULTS[albumId] = { id: albumId, blob: rec.blob, kind: rec.kind, mime: rec.mime, url: URL.createObjectURL(rec.blob), w: rec.w, h: rec.h,
        format: rec.format, effect: rec.effect, name: rec.name || ('photobooth.' + ext(rec.mime)), posted: rec.posted || '' };
      return describe(RESULTS[albumId]);
    });
  };
  /* a posted photo (by its address) into memory, so Share / Save work on it; '' if it can't be fetched */
  PB.loadUrl = function (url, base) {
    var id = 'u:' + url;
    if (RESULTS[id]) return Promise.resolve(describe(RESULTS[id]));
    return fetch(url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then(function (blob) {
        var kind = /gif/.test(blob.type) ? 'gif' : /video/.test(blob.type) ? 'video' : 'photo';
        RESULTS[id] = { id: id, blob: blob, kind: kind, mime: blob.type, url: URL.createObjectURL(blob), w: 0, h: 0, format: '', effect: '',
          name: (base || 'photobooth') + '.' + ext(blob.type) };
        return describe(RESULTS[id]);
      }, function () { return ''; });
  };
  PB.forget = function (albumId) {
    var r = RESULTS[albumId];
    if (r) { URL.revokeObjectURL(r.url); delete RESULTS[albumId]; }
    return PB.store.del(albumId);
  };
  /* the phone's share sheet. 'shared' | 'cancelled' | 'unsupported' | 'failed' */
  PB.share = function (id, title) {
    var r = RESULTS[id];
    if (!r) return Promise.resolve('failed');
    var file;
    try { file = new File([r.blob], r.name, { type: r.mime }); } catch (e) { return Promise.resolve('unsupported'); }
    var data = { files: [file], title: title || 'Photobooth' };
    if (!navigator.share || !navigator.canShare || !navigator.canShare(data)) return Promise.resolve('unsupported');
    return navigator.share(data).then(function () { return 'shared'; }, function (e) { return e && e.name === 'AbortError' ? 'cancelled' : 'failed'; });
  };
  function download(blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); a.remove(); }, 4000);
  }
  PB.save = function (id) { var r = RESULTS[id]; if (!r) return false; download(r.blob, r.name); return true; };
  /* the host's "Download all": items = JSON [{url, name}] -> one zip. Resolves to how many files made it in. */
  PB.saveZip = function (json, zipName) {
    var items = JSON.parse(json), files = [], used = {};
    return items.reduce(function (p, it) {
      return p.then(function () {
        return fetch(it.url, { credentials: 'same-origin' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then(function (buf) {
            var n = it.name; while (used[n]) n = n.replace(/(\.\w+)$/, '-2$1'); used[n] = 1;
            files.push({ name: n, bytes: new Uint8Array(buf) });
          }, function () { /* a photo that was deleted meanwhile: skip it */ });
      });
    }, Promise.resolve()).then(function () {
      if (files.length) download(PB.zip(files), zipName || 'photobooth.zip');
      return files.length;
    });
  };
  /* My photos -> one zip, straight from IndexedDB. Resolves to the number of files. */
  PB.saveAlbumZip = function (zipName) {
    return PB.store.all().then(function (rows) {
      rows.sort(function (a, b) { return a.created - b.created; });
      var used = {};
      return Promise.all(rows.map(function (r) {
        return r.blob.arrayBuffer().then(function (buf) {
          var n = r.name || ('photobooth.' + ext(r.mime));
          while (used[n]) n = n.replace(/(\.\w+)$/, '-2$1');
          used[n] = 1;
          return { name: n, bytes: new Uint8Array(buf) };
        });
      })).then(function (files) {
        if (files.length) download(PB.zip(files), zipName || 'photobooth.zip');
        return files.length;
      });
    });
  };

  /* ------------------------------------------------------------------ QR codes (pb-qrgen.js = qrcode-generator 1.4.4, MIT) */
  PB.qr = function (el, text, label) {
    if (!el) return;
    el.textContent = '';
    if (!window.qrcode || !text) return;
    var q = window.qrcode(0, 'M');
    q.addData(String(text));
    q.make();
    var n = q.getModuleCount(), pad = 2, d = '', size = n + pad * 2, NS = 'http://www.w3.org/2000/svg';
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + (x + pad) + ' ' + (y + pad) + 'h1v1h-1z';
    var svg = document.createElementNS(NS, 'svg'), rect = document.createElementNS(NS, 'rect'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size); svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label || 'QR code');
    rect.setAttribute('width', size); rect.setAttribute('height', size); rect.setAttribute('fill', '#ffffff');
    path.setAttribute('d', d); path.setAttribute('fill', '#1b1b2f');
    svg.appendChild(rect); svg.appendChild(path); el.appendChild(svg);
  };

  /* ------------------------------------------------------------------ canvas helpers */
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function copy(src) { var c = canvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c; }
  function scaled(src, maxSide) {
    var k = Math.min(1, maxSide / Math.max(src.width, src.height)), c = canvas(src.width * k, src.height * k);
    var g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return c;
  }
  function cropTo(src, aspect) {  // centre crop to width/height = aspect
    var w = src.width, h = src.height, cw = w, ch = h;
    if (w / h > aspect) cw = h * aspect; else ch = w / aspect;
    var c = canvas(cw, ch); c.getContext('2d').drawImage(src, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch); return c;
  }
  function toBlob(cv, type, q) {
    return new Promise(function (res) {
      if (cv.toBlob) cv.toBlob(function (b) { res(b); }, type, q);
      else { var d = atob(cv.toDataURL(type, q).split(',')[1]), u = new Uint8Array(d.length); for (var i = 0; i < d.length; i++) u[i] = d.charCodeAt(i); res(new Blob([u], { type: type })); }
    });
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function today() {
    var d = new Date(), m = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return d.getDate() + ' ' + m[d.getMonth()] + ' ' + d.getFullYear();
  }

  /* ------------------------------------------------------------------ frame themes for finished shots */
  var THEMES = {
    classic: { bg: '#ffffff', ink: '#1b1b2f', line: null, dots: ['#e8432f', '#ffc83d', '#2fbf8f'], font: '600 {s}px Fredoka, Nunito, sans-serif' },
    wedding: { bg: '#fffaf6', ink: '#7a5a2a', line: '#c9a24b', dots: ['#f2b8c6', '#c9a24b'], font: 'italic 500 {s}px Georgia, "Times New Roman", serif' },
    office: { bg: '#1b1b2f', ink: '#ffffff', line: null, dots: ['#e8432f'], font: '800 {s}px Nunito, sans-serif' },
    birthday: { bg: '#ffc83d', ink: '#1b1b2f', line: null, dots: ['#e8432f', '#2fbf8f', '#3d7bff', '#ffffff'], font: '600 {s}px Fredoka, Nunito, sans-serif' },
    holiday: { bg: '#1f5f43', ink: '#ffffff', line: '#e8432f', dots: ['#ffffff'], font: '600 {s}px Fredoka, Nunito, sans-serif' }
  };
  PB.THEMES = Object.keys(THEMES);

  function decorate(g, x, y, w, h, th, seed) {  // little confetti dots / hearts / snowflakes in a border area
    var s = seed || 7;
    function r() { s = (s * 9301 + 49297) % 233280; return s / 233280; }
    for (var i = 0; i < Math.max(6, Math.round(w * h / 9000)); i++) {
      var px = x + r() * w, py = y + r() * h, c = th.dots[i % th.dots.length], k = 3 + r() * 5;
      g.fillStyle = c;
      if (th === THEMES.wedding) { PB.drawHeart(g, px, py, k * 0.8); g.globalAlpha = 0.7; g.fill(); g.globalAlpha = 1; }
      else if (th === THEMES.holiday) { PB.drawStar(g, px, py, k, k * 0.35, 6); g.fill(); }
      else { g.beginPath(); g.arc(px, py, k * 0.6, 0, Math.PI * 2); g.fill(); }
    }
  }
  function caption(g, text, small, x, y, w, h, th) {
    var s = Math.round(h * 0.42);
    g.fillStyle = th.ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = th.font.replace('{s}', s);
    while (g.measureText(text).width > w * 0.9 && s > 10) { s -= 2; g.font = th.font.replace('{s}', s); }
    g.fillText(text, x + w / 2, y + h * (small ? 0.42 : 0.5));
    if (small) { g.font = '700 ' + Math.round(h * 0.18) + 'px Nunito, sans-serif'; g.globalAlpha = 0.75; g.fillText(small, x + w / 2, y + h * 0.8); g.globalAlpha = 1; }
  }
  /* a finished photo: the picture in a border with a caption strip under it */
  function framed(pic, o) {
    var th = THEMES[o.theme] || THEMES.classic, b = Math.round(pic.width * 0.045), capH = Math.round(pic.width * 0.13);
    var c = canvas(pic.width + b * 2, pic.height + b * 2 + capH - b * 0.4), g = c.getContext('2d');
    g.fillStyle = th.bg; g.fillRect(0, 0, c.width, c.height);
    decorate(g, 0, pic.height + b * 1.6, c.width, capH, th, pic.width);
    g.drawImage(pic, b, b);
    if (th.line) { g.strokeStyle = th.line; g.lineWidth = Math.max(2, b * 0.12); g.strokeRect(b * 0.45, b * 0.45, c.width - b * 0.9, c.height - b * 0.9); }
    caption(g, o.caption || today(), o.small, 0, pic.height + b * 1.5, c.width, capH, th);
    return c;
  }
  /* a thin caption bar for GIF and video frames */
  function bar(g, w, h, o) {
    var th = THEMES[o.theme] || THEMES.classic, bh = Math.round(h * 0.085);
    g.fillStyle = th.bg; g.fillRect(0, h - bh, w, bh);
    caption(g, o.caption || today(), '', 0, h - bh, w, bh, th);
  }

  /* ------------------------------------------------------------------ the booth */
  PB.booth = function (host, opts, hooks) {
    opts = opts || {};
    var api = {}, alive = true, raf = 0;
    var st = {
      format: 'photo', effect: 'none', timer: 3, sound: true, smileSnap: false, clipSound: 'tada',
      busy: false, phase: 'idle', label: '', cam: 'off', facing: 'user', stopmo: [], frozenY: -1, ghost: false,
      caption: opts.caption || '', small: opts.small || '', theme: opts.theme || 'classic'
    };
    var lastState = '';

    // ---- DOM (the engine's own stage)
    host.classList.add('pb-stage');
    host.innerHTML = '';
    var view = canvas(720, 960);
    view.className = 'pb-view';
    view.setAttribute('role', 'img');
    view.setAttribute('aria-label', 'Camera preview');
    var count = document.createElement('div'); count.className = 'pb-count'; count.setAttribute('aria-live', 'assertive');
    var flash = document.createElement('div'); flash.className = 'pb-flash';
    var toast = document.createElement('div'); toast.className = 'pb-tip'; toast.setAttribute('aria-live', 'polite');
    host.appendChild(view); host.appendChild(count); host.appendChild(flash); host.appendChild(toast);
    var vg = view.getContext('2d');

    var video = document.createElement('video');
    video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.autoplay = true;
    var still = null, stream = null;

    var W = 720, H = 960, raw, rg, base, bg, out, og, person, pg, mlc, mg, fx = null, frozen = null, fzg, acc = null, ag;
    function size() {
      var r = host.getBoundingClientRect(), land = r.width > r.height * 1.05;
      var nw = land ? 960 : 720, nh = land ? 720 : 960;
      if (raw && nw === W && nh === H) return;
      W = nw; H = nh;
      raw = canvas(W, H); rg = raw.getContext('2d', { willReadFrequently: false });
      base = canvas(W, H); bg = base.getContext('2d');
      out = canvas(W, H); og = out.getContext('2d');
      person = canvas(W, H); pg = person.getContext('2d');
      mlc = canvas(W / 2, H / 2); mg = mlc.getContext('2d');
      view.width = W; view.height = H;
      fx = PB.fx ? PB.fx.make(W, H) : null;
      frozen = null; acc = null; crowd.length = 0;
    }

    // ---- state to Python (only when something changed)
    function emit(extra) {
      var e = PB.effectInfo(st.effect), needs = e.need;
      var ml = !needs ? 'off' : needs.split(',').map(function (k) { return PB.ml.status(k); })
        .reduce(function (a, b) { return a === 'failed' || b === 'failed' ? 'failed' : a === 'loading' || b === 'loading' ? 'loading' : 'ready'; });
      var s = JSON.stringify(Object.assign({ busy: st.busy, phase: st.phase, label: st.label, cam: st.cam, format: st.format, effect: st.effect,
        stopmo: st.stopmo.length, ml: ml, faces: lastFaces.length, smileSnap: st.smileSnap, timer: st.timer, sound: st.sound, clipSound: st.clipSound }, extra || {}));
      if (s !== lastState) { lastState = s; try { hooks.state && hooks.state(s); } catch (err) { /* Python reports its own errors */ } }
    }
    function tip(text, ms) {
      toast.textContent = text || '';
      toast.classList.toggle('on', !!text);
      clearTimeout(tip._t);
      if (text) tip._t = setTimeout(function () { toast.classList.remove('on'); }, ms || 1600);
    }
    function sfx(name, at) {
      if (!st.sound) return 0;
      var a = ac(); if (!a) return 0;
      return SFX[name](a, a.destination, (at || a.currentTime) + 0.01, name === 'beep' ? false : undefined) || 0;
    }

    // ---- camera
    function stopStream() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    api.start = function () {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { st.cam = 'none'; emit(); return Promise.resolve('none'); }
      stopStream();
      st.cam = 'starting'; emit();
      return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: st.facing, width: { ideal: 1280 }, height: { ideal: 960 } } })
        .then(function (s) {
          if (!alive) { s.getTracks().forEach(function (t) { t.stop(); }); return 'off'; }
          stream = s; still = null; video.srcObject = s;
          return video.play().catch(function () {}).then(function () { st.cam = 'on'; emit(); return 'on'; });
        }, function (e) {
          st.cam = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'denied' : 'none'; emit(); return st.cam;
        });
    };
    api.flip = function () { st.facing = st.facing === 'user' ? 'environment' : 'user'; return api.start(); };
    api.useFile = function (file) {
      return new Promise(function (res) {
        var img = new Image();
        img.onload = function () { stopStream(); still = img; st.cam = 'photo'; emit(); res('photo'); };
        img.onerror = function () { res('bad'); };
        img.src = URL.createObjectURL(file);
      });
    };
    api.useInput = function (input) {  // an <input type=file>: Python can't index a FileList
      var f = input && input.files && input.files[0];
      if (!f) return Promise.resolve('none');
      return api.useFile(f).then(function (r) { input.value = ''; return r; });
    };
    function sourceSize() {
      if (still) return [still.naturalWidth, still.naturalHeight];
      return [video.videoWidth, video.videoHeight];
    }
    function drawSource(g) {  // cover-crop, mirrored for the front camera
      var s = sourceSize(), sw = s[0], sh = s[1];
      if (!sw || !sh) return false;
      var k = Math.max(W / sw, H / sh), dw = sw * k, dh = sh * k;
      g.save();
      if (!still && st.facing === 'user') { g.translate(W, 0); g.scale(-1, 1); }
      g.drawImage(still || video, (W - dw) / 2, (H - dh) / 2, dw, dh);
      g.restore();
      return true;
    }

    // ---- ML (only when the effect or smile-to-snap needs it)
    var lastFaces = [], lastMask = null, mlBusyFrame = 0;
    function needs() {
      var n = PB.effectInfo(st.effect).need || '';
      return { face: n.indexOf('face') >= 0 || st.smileSnap, seg: n.indexOf('seg') >= 0 };
    }
    function want() {
      var n = needs();
      if (!n.face && !n.seg) return;
      PB.ml.want(n).then(function () { emit(); }, function () { emit(); tip('Face magic could not load. Check the connection and try again.', 4000); });
      emit();
    }

    // ---- effects state: particles, quotes, crowd history
    var particles = [], quote = PB.QUOTES[0], mouthWasOpen = false, crowd = [], crowdTick = 0, frameN = 0;

    function composePerson(mask) {
      pg.globalCompositeOperation = 'source-over';
      pg.clearRect(0, 0, W, H);
      pg.drawImage(raw, 0, 0);
      pg.globalCompositeOperation = 'destination-in';
      pg.filter = 'blur(2px)';
      pg.drawImage(mask, 0, 0, W, H);
      pg.filter = 'none';
      pg.globalCompositeOperation = 'source-over';
    }

    function drawFaceSwap(g, src, a, b) {
      var S = Math.round(Math.max(b.w, b.h) * 1.7), tmp = canvas(S, S), tg = tmp.getContext('2d');
      tg.save(); tg.translate(S / 2, S / 2); tg.rotate(b.angle - a.angle); tg.scale(b.w / a.w, b.w / a.w); tg.translate(-a.cx, -a.cy); tg.drawImage(src, 0, 0); tg.restore();
      tg.globalCompositeOperation = 'destination-in';
      tg.save(); tg.translate(S / 2, S / 2); tg.rotate(b.angle); tg.scale(1, (b.h * 0.62) / (b.w * 0.5));
      var gr = tg.createRadialGradient(0, 0, b.w * 0.32, 0, 0, b.w * 0.5);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      tg.fillStyle = gr; tg.beginPath(); tg.arc(0, 0, b.w * 0.5, 0, Math.PI * 2); tg.fill(); tg.restore();
      g.drawImage(tmp, b.cx - S / 2, b.cy - S / 2);
    }

    function overlays(g, faces, t, dt) {
      var e = PB.effectInfo(st.effect);
      if (e.kind === 'prop' && PB.PROPS[e.id]) faces.forEach(function (f) { PB.drawFaceThing(g, f, PB.PROPS[e.id], t); });
      if (e.kind === 'mask' && PB.MASKS[e.id]) faces.forEach(function (f) { PB.drawFaceThing(g, f, PB.MASKS[e.id], t); });
      if (e.id === 'smileking' && faces.length) {
        var best = faces.reduce(function (a, b) { return b.smile > a.smile ? b : a; });
        faces.forEach(function (f) { PB.drawFaceThing(g, f, f === best ? PB.PROPS.crown : PB.PROPS.partyhat, t); });
        if (faces.length > 1 && best.smile > 0.25) PB.bubble(g, best, 'Biggest smile!', t);
      }
      if (e.id === 'bubbles') {
        faces.forEach(function (f, i) {
          var open = f.jaw > 0.38;
          if (open && !mouthWasOpen && i === 0) quote = PB.QUOTES[Math.floor(Math.random() * PB.QUOTES.length)];
          if (i === 0) mouthWasOpen = open;
          PB.bubble(g, f, i === 0 ? quote : PB.QUOTES[(PB.QUOTES.indexOf(quote) + i * 5) % PB.QUOTES.length], t);
        });
      }
      if (e.id === 'faceswap') {
        if (faces.length >= 2) {
          var a = faces[0], b = faces[faces.length - 1], src = copy(base);
          drawFaceSwap(g, src, a, b); drawFaceSwap(g, src, b, a);
        }
      }
      if (e.id === 'confetti') {
        faces.forEach(function (f) {
          if (f.jaw > 0.32 && particles.length < 500) {
            for (var i = 0; i < 6; i++) {
              var ang = f.angle + Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = f.w * (1.5 + Math.random() * 2.5);
              particles.push({ x: f.mouth.x, y: f.mouth.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - f.w * 1.2, r: Math.random() * 6, life: 2.2,
                c: ['#e8432f', '#ffc83d', '#2fbf8f', '#3d7bff', '#ff8fab', '#ffffff'][Math.floor(Math.random() * 6)], s: Math.max(4, f.w * 0.05) });
            }
          }
        });
      }
      if (particles.length) {
        particles = particles.filter(function (p) { return (p.life -= dt) > 0 && p.y < H + 20; });
        particles.forEach(function (p) {
          p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 8;
          g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.globalAlpha = Math.min(1, p.life * 2); g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
        });
      }
      if (e.kind === 'frame' && PB.FRAMES[e.id]) { g.save(); PB.FRAMES[e.id](g, W, H, { caption: st.caption, seed: 1 }); g.restore(); }
    }

    // ---- the frame loop
    var lastT = 0, smileSince = 0, smileCooldown = 0, warnShown = '';
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      size();
      var t = now / 1000, dt = Math.min(0.1, lastT ? t - lastT : 0.016); lastT = t; frameN++;
      if (!drawSource(rg)) {
        vg.fillStyle = '#1b1b2f'; vg.fillRect(0, 0, W, H);
        return;
      }
      var e = PB.effectInfo(st.effect), need = needs(), faces = [], mask = null;
      if (need.face || need.seg) {
        var ready = (need.face && PB.ml.status('face') === 'ready') || (need.seg && PB.ml.status('seg') === 'ready');
        if (ready && (frameN % 2 === 0 || !lastFaces.length)) {
          mg.drawImage(raw, 0, 0, mlc.width, mlc.height);
          var res = PB.ml.run(mlc, need, now, W, H);
          lastFaces = res.faces; if (res.mask) lastMask = res.mask;
        }
        faces = need.face ? lastFaces : [];
        mask = need.seg ? lastMask : null;
      } else { lastFaces = []; }

      // base: the picture with any background work done
      var src = raw;
      if ((e.kind === 'scene' || e.kind === 'crowd' || e.kind === 'aura') && mask) {
        composePerson(mask);
        bg.globalCompositeOperation = 'source-over';
        if (e.kind === 'scene') { PB.SCENES[e.id](bg, W, H, t); }
        else bg.drawImage(raw, 0, 0);
        if (e.kind === 'crowd') {
          if (++crowdTick % 3 === 0) { var snapP = scaled(person, Math.max(W, H) / 2); crowd.push(snapP); if (crowd.length > 12) crowd.shift(); }
          [[crowd.length - 5, -0.3], [crowd.length - 10, 0.3]].forEach(function (c) {
            var p = crowd[Math.max(0, c[0])];
            if (!p) return;
            var k = 0.82; bg.globalAlpha = 0.92;
            bg.drawImage(p, W / 2 - W * k / 2 + c[1] * W, H - H * k, W * k, H * k);
            bg.globalAlpha = 1;
          });
        }
        if (e.kind === 'aura') {
          var f0 = faces[0], sm = f0 ? f0.smile : 0;
          var col = sm > 0.5 ? '#ffc83d' : sm > 0.2 ? '#ff8fab' : '#2fbf8f';
          var tint = canvas(W, H), tg = tint.getContext('2d');
          tg.fillStyle = col; tg.fillRect(0, 0, W, H); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask, 0, 0, W, H);
          bg.save(); bg.filter = 'blur(22px)'; bg.globalAlpha = 0.9 + 0.1 * Math.sin(t * 3);
          bg.translate(W / 2, H); bg.scale(1.12, 1.06); bg.translate(-W / 2, -H);
          bg.drawImage(tint, 0, 0); bg.drawImage(tint, 0, 0); bg.restore();
        }
        bg.drawImage(person, 0, 0);
        src = base;
      } else if (e.kind === 'scene' || e.kind === 'crowd' || e.kind === 'aura') {
        bg.drawImage(raw, 0, 0); src = base;
      } else {
        bg.drawImage(raw, 0, 0); src = base;
      }

      // fx: WebGL warps and styles
      var pic = src;
      if (e.kind === 'gl' && fx && fx.has(e.id)) { if (fx.draw(src, e.id, faces, t)) pic = fx.canvas; }

      // out: the clean picture (what gets captured)
      og.globalAlpha = 1; og.globalCompositeOperation = 'source-over';
      if (st.format === 'ghost' && st.ghost !== false) {
        if (!acc) { acc = canvas(W, H); ag = acc.getContext('2d'); ag.drawImage(pic, 0, 0); }
        ag.globalAlpha = 0.28; ag.drawImage(pic, 0, 0); ag.globalAlpha = 1;
        og.drawImage(acc, 0, 0);
        og.globalAlpha = 0.55; og.drawImage(pic, 0, 0); og.globalAlpha = 1;
      } else {
        acc = null;
        og.drawImage(pic, 0, 0);
      }
      if (st.frozenY >= 0 && frozen) {  // time warp: everything above the line stays as it was when the line passed
        var y0 = Math.max(0, Math.floor(st.frozenPrev)), y1 = Math.min(H, Math.ceil(st.frozenY));
        if (y1 > y0) fzg.drawImage(out, 0, y0, W, y1 - y0, 0, y0, W, y1 - y0);
        st.frozenPrev = st.frozenY;
        og.drawImage(frozen, 0, 0, W, y1, 0, 0, W, y1);
      }
      overlays(og, faces, t, dt);
      if (st.recording) bar(og, W, H, st);

      // view: out + guides
      vg.drawImage(out, 0, 0);
      guides(vg, t);

      // hints
      var warn = '';
      if (need.face && PB.ml.status('face') === 'ready' && !faces.length) warn = 'Looking for a face...';
      if (e.id === 'faceswap' && faces.length === 1) warn = 'Face swap needs two people';
      if (need.seg && PB.ml.status('seg') === 'ready' && !mask) warn = 'Finding you...';
      if (warn !== warnShown) { warnShown = warn; emit({ warn: warn }); }

      // smile to snap: everyone smiling for half a second starts the countdown
      if (st.smileSnap && !st.busy && faces.length && now > smileCooldown) {
        var all = faces.every(function (f) { return f.smile > 0.55; });
        if (all) { if (!smileSince) smileSince = now; if (now - smileSince > 500) { smileSince = 0; smileCooldown = now + 4000; tip('Great smile!'); api.shoot(); } }
        else smileSince = 0;
      }
    }

    function guides(g, t) {
      if (st.cloneZone >= 0 && st.format === 'clone') {
        var z = st.cloneZone, w3 = W / 3;
        g.fillStyle = 'rgba(27,27,47,.55)';
        for (var i = 0; i < 3; i++) if (i !== z) g.fillRect(i * w3, 0, w3, H);
        g.strokeStyle = '#ffc83d'; g.lineWidth = 4; g.setLineDash([14, 10]); g.strokeRect(z * w3 + 2, 2, w3 - 4, H - 4); g.setLineDash([]);
        g.fillStyle = '#fff'; g.font = '700 ' + Math.round(W * 0.04) + 'px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top';
        g.fillText('Stand here', z * w3 + w3 / 2, H * 0.05);
        st.clones.forEach(function (c, j) { g.globalAlpha = 0.85; g.drawImage(c, j * w3, 0, w3, H, j * w3, 0, w3, H); g.globalAlpha = 1; });
      }
      if (st.frozenY >= 0) {
        var y = st.frozenY;
        g.fillStyle = 'rgba(61,123,255,.9)'; g.fillRect(0, y - 3, W, 6);
        g.fillStyle = 'rgba(127,211,255,.35)'; g.fillRect(0, y - 14, W, 11);
      }
      if (st.format === 'stopmo' && st.stopmo.length && !st.busy) {
        g.globalAlpha = 0.33; g.drawImage(st.stopmo[st.stopmo.length - 1], 0, 0, W, H); g.globalAlpha = 1;
      }
      if (st.recording) {
        var left = Math.max(0, Math.ceil((st.recEnd - performance.now()) / 1000));
        g.fillStyle = '#e8432f'; g.beginPath(); g.arc(W * 0.06, H * 0.05, W * 0.016, 0, Math.PI * 2); g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6); g.fill(); g.globalAlpha = 1;
        g.fillStyle = '#fff'; g.font = '800 ' + Math.round(W * 0.035) + 'px Nunito, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText('REC ' + left, W * 0.09, H * 0.05);
      }
    }

    // ---- countdown, flash, snapshots
    function busy(phase, label) { st.busy = !!phase; st.phase = phase || 'idle'; st.label = label || ''; emit(); }
    var cancelled = false;
    function countdown(n) {
      var p = Promise.resolve();
      for (var i = n; i >= 1; i--) {
        (function (k) {
          p = p.then(function () {
            if (cancelled) throw new Error('cancelled');
            count.textContent = String(k); count.classList.remove('go'); void count.offsetWidth; count.classList.add('go');
            sfx('beep');
            return sleep(1000);
          });
        })(i);
      }
      return p.then(function () { count.classList.remove('go'); count.textContent = ''; if (cancelled) throw new Error('cancelled'); });
    }
    function pop() { flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go'); sfx('shutter'); }
    function snap(maxSide) { return maxSide ? scaled(out, maxSide) : copy(out); }

    function finishStill(pic, format) {
      var done = framed(pic, st);
      return toBlob(done, 'image/jpeg', 0.9).then(function (b) { return keep(b, 'photo', done.width, done.height, format, st.effect, done); });
    }
    function finishGif(frames, delay, format) {
      frames.forEach(function (f) { bar(f.getContext('2d'), f.width, f.height, st); });
      busy('working', 'Making your GIF...');
      return sleep(30).then(function () {
        var blob = PB.gif(frames, delay);
        return keep(blob, 'gif', frames[0].width, frames[0].height, format, st.effect, frames[0]);
      });
    }

    var FLOWS = {
      photo: function () {
        return countdown(st.timer).then(function () { pop(); return finishStill(snap(), 'photo'); });
      },
      strip: function () {
        var shots = [], p = Promise.resolve();
        for (var i = 0; i < 4; i++) {
          (function (k) {
            p = p.then(function () { busy('count', 'Pose ' + (k + 1) + ' of 4'); return countdown(k ? 3 : st.timer); })
              .then(function () { pop(); shots.push(cropTo(snap(), 4 / 3)); return sleep(450); });
          })(i);
        }
        return p.then(function () {
          var th = THEMES[st.theme] || THEMES.classic, cw = 560, ch = 420, m = 20, gap = 14, capH = 120;
          var c = canvas(cw + m * 2, m + 4 * ch + 3 * gap + capH), g = c.getContext('2d');
          g.fillStyle = th.bg; g.fillRect(0, 0, c.width, c.height);
          shots.forEach(function (s, k) { g.drawImage(s, m, m + k * (ch + gap), cw, ch); });
          decorate(g, 0, c.height - capH, c.width, capH, th, 11);
          if (th.line) { g.strokeStyle = th.line; g.lineWidth = 3; g.strokeRect(8, 8, c.width - 16, c.height - 16); }
          caption(g, st.caption || today(), st.small, 0, c.height - capH + 6, c.width, capH - 12, th);
          return toBlob(c, 'image/jpeg', 0.9).then(function (b) { return keep(b, 'photo', c.width, c.height, 'strip', st.effect, c); });
        });
      },
      boomerang: function () {
        return countdown(st.timer).then(function () {
          busy('recording', 'Move!');
          var frames = [], p = Promise.resolve();
          for (var i = 0; i < 16; i++) p = p.then(function () { frames.push(snap(420)); return sleep(85); });
          return p.then(function () {
            var loop = frames.concat(frames.slice(1, -1).reverse());
            return finishGif(loop, 7, 'boomerang');
          });
        });
      },
      gif: function () {
        var frames = [], p = countdown(st.timer);
        for (var i = 0; i < 6; i++) {
          (function (k) {
            p = p.then(function () { busy('count', 'Pose ' + (k + 1) + ' of 6'); pop(); frames.push(snap(420)); return k < 5 ? sleep(900) : null; });
          })(i);
        }
        return p.then(function () { return finishGif(frames, 45, 'gif'); });
      },
      clone: function () {
        st.clones = []; st.cloneZone = 0;
        var p = Promise.resolve();
        for (var i = 0; i < 3; i++) {
          (function (k) {
            p = p.then(function () { st.cloneZone = k; busy('count', ['Stand on the left', 'Now in the middle', 'Now on the right'][k]); return countdown(k ? 3 : Math.max(3, st.timer)); })
              .then(function () { pop(); st.clones.push(snap()); return sleep(400); });
          })(i);
        }
        return p.then(function () {
          var c = canvas(W, H), g = c.getContext('2d'), w3 = W / 3, fe = W * 0.05;
          g.drawImage(st.clones[1], 0, 0);
          [0, 2].forEach(function (k) {
            var part = canvas(W, H), pg2 = part.getContext('2d');
            pg2.drawImage(st.clones[k], 0, 0);
            pg2.globalCompositeOperation = 'destination-in';
            var x0 = k === 0 ? 0 : 2 * w3, gr = pg2.createLinearGradient(k === 0 ? w3 - fe : 2 * w3 - fe, 0, k === 0 ? w3 + fe : 2 * w3 + fe, 0);
            gr.addColorStop(0, k === 0 ? 'rgba(0,0,0,1)' : 'rgba(0,0,0,0)'); gr.addColorStop(1, k === 0 ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,1)');
            pg2.fillStyle = gr; pg2.fillRect(0, 0, W, H);
            if (k === 0) { pg2.fillStyle = '#000'; pg2.fillRect(0, 0, w3 - fe, H); } else { pg2.fillStyle = '#000'; pg2.fillRect(2 * w3 + fe, 0, W, H); }
            void x0;
            g.drawImage(part, 0, 0);
          });
          st.cloneZone = -1; st.clones = [];
          return finishStill(c, 'clone');
        }, function (e) { st.cloneZone = -1; st.clones = []; throw e; });
      },
      timewarp: function () {
        return countdown(st.timer).then(function () {
          busy('recording', 'Hold still as the line passes...');
          frozen = canvas(W, H); fzg = frozen.getContext('2d'); st.frozenPrev = 0; st.frozenY = 0;
          var t0 = performance.now(), dur = 6500;
          return new Promise(function (res, rej) {
            (function step() {
              if (cancelled) { st.frozenY = -1; return rej(new Error('cancelled')); }
              var k = (performance.now() - t0) / dur;
              st.frozenY = Math.min(H, k * H);
              if (k >= 1) { var pic = snap(); st.frozenY = -1; frozen = null; res(pic); return; }
              setTimeout(step, 30);
            })();
          });
        }).then(function (pic) { pop(); return finishStill(pic, 'timewarp'); });
      },
      ghost: function () {
        return countdown(st.timer).then(function () {
          busy('recording', 'Keep moving!');
          var frames = [], p = Promise.resolve();
          for (var i = 0; i < 22; i++) p = p.then(function () { frames.push(snap(420)); return sleep(100); });
          return p.then(function () { return finishGif(frames, 10, 'ghost'); });
        });
      },
      clip: function () {
        var mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].filter(function (m) {
          return window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m);
        })[0];
        if (!mime || !out.captureStream) return Promise.reject(new Error('This browser can\'t record video. Try a Boomerang instead.'));
        return countdown(st.timer).then(function () {
          var vs = out.captureStream(30), tracks = vs.getVideoTracks(), a = st.clipSound !== 'none' ? ac() : null, dest = null;
          if (a && a.createMediaStreamDestination) { dest = a.createMediaStreamDestination(); tracks = tracks.concat(dest.stream.getAudioTracks()); }
          var rec = new MediaRecorder(new MediaStream(tracks), { mimeType: mime, videoBitsPerSecond: 3000000 }), chunks = [];
          rec.ondataavailable = function (ev) { if (ev.data && ev.data.size) chunks.push(ev.data); };
          st.recording = true; st.recEnd = performance.now() + 5000;
          busy('recording', 'Recording...');
          rec.start(250);
          if (a && SFX[st.clipSound]) {
            var t0 = a.currentTime + 0.25;
            SFX[st.clipSound](a, dest, t0);
            if (st.sound) SFX[st.clipSound](a, a.destination, t0);
          }
          var first = snap();
          return new Promise(function (res, rej) {
            rec.onstop = function () { st.recording = false; res(new Blob(chunks, { type: mime.split(';')[0] })); };
            rec.onerror = function () { st.recording = false; rej(new Error('Recording stopped unexpectedly.')); };
            var iv = setInterval(function () {
              if (cancelled || performance.now() >= st.recEnd) { clearInterval(iv); try { rec.stop(); } catch (e) { res(new Blob(chunks, { type: mime })); } }
            }, 100);
          }).then(function (blob) {
            if (cancelled) throw new Error('cancelled');
            return keep(blob, 'video', W, H, 'clip', st.effect, first);
          });
        });
      }
    };

    function run(flow) {
      if (st.busy) return Promise.resolve('');
      cancelled = false;
      ac();
      busy('count', '');
      return flow().then(function (r) {
        busy(null);
        try { hooks.result && hooks.result(describe(r)); } catch (e) { /* Python shows its own error */ }
        return describe(r);
      }, function (e) {
        st.recording = false; st.frozenY = -1; st.cloneZone = -1; count.textContent = ''; count.classList.remove('go');
        busy(null);
        if (!e || e.message !== 'cancelled') tip(e && e.message ? e.message : 'That didn\'t work. Try again.', 4000);
        return '';
      });
    }

    // ---- public controls
    api.shoot = function () {
      if (st.busy || (st.cam !== 'on' && st.cam !== 'photo')) return Promise.resolve('');
      if (st.format === 'stopmo') {  // instant frame, no countdown
        pop();
        st.stopmo.push(snap(420));
        emit();
        if (st.stopmo.length >= 24) return api.done();
        return Promise.resolve('');
      }
      return run(FLOWS[st.format]);
    };
    api.done = function () {
      if (st.format !== 'stopmo' || st.stopmo.length < 2) { tip('Take at least two frames first'); return Promise.resolve(''); }
      var frames = st.stopmo; st.stopmo = [];
      return run(function () { return finishGif(frames, 25, 'stopmo'); });
    };
    api.cancel = function () { cancelled = true; st.stopmo = []; emit(); };
    api.setFormat = function (id) {
      if (st.busy || !FLOWS[id] && id !== 'stopmo') return;
      st.format = id; st.stopmo = []; acc = null;
      var f = PB.FORMATS.filter(function (x) { return x.id === id; })[0];
      if (f) tip(f.hint, 2200);
      emit();
    };
    api.setEffect = function (id) {
      if (!BY_ID[id]) id = 'none';
      st.effect = id; particles = []; crowd.length = 0;
      var e = BY_ID[id];
      tip(e.id === 'none' ? 'No effect' : e.name + (e.tip ? ': ' + e.tip : ''), e.tip ? 2600 : 1400);
      want();
      emit();
    };
    api.next = function (dir) {
      var i = PB.SWIPE.indexOf(st.effect);
      var id = PB.SWIPE[((i < 0 ? 0 : i) + dir + PB.SWIPE.length) % PB.SWIPE.length];
      api.setEffect(id);
      try { hooks.effect && hooks.effect(id); } catch (e) { /* ignore */ }
      return id;
    };
    api.surprise = function () {
      var fs = ['photo', 'strip', 'boomerang', 'gif', 'clone', 'timewarp', 'ghost'];
      var es = PB.EFFECTS.filter(function (e) { return e.id !== 'none'; });
      var f = fs[Math.floor(Math.random() * fs.length)], e = es[Math.floor(Math.random() * es.length)].id;
      api.setFormat(f); api.setEffect(e);
      return JSON.stringify({ format: f, effect: e });
    };
    api.setTimer = function (s) { st.timer = s; emit(); };
    api.setSound = function (on) { st.sound = !!on; emit(); };
    api.setSmileSnap = function (on) { st.smileSnap = !!on; want(); emit(); if (on) tip('Smile together to take the picture', 2600); };
    api.setClipSound = function (id) { st.clipSound = id; emit(); };
    api.setCaption = function (text, theme, small) { st.caption = text || ''; if (theme) st.theme = theme; st.small = small || ''; };
    api.state = function () { return lastState; };

    // ---- swipe on the picture changes the effect
    var sx = null, sy = 0, sid = null;
    function down(ev) { if (st.busy) return; sx = ev.clientX; sy = ev.clientY; sid = ev.pointerId; }
    function up(ev) {
      if (sx === null || ev.pointerId !== sid) return;
      var dx = ev.clientX - sx, dy = ev.clientY - sy; sx = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) api.next(dx < 0 ? 1 : -1);
    }
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', function () { sx = null; });

    api.destroy = function () {
      alive = false; cancelAnimationFrame(raf); stopStream();
      host.removeEventListener('pointerdown', down); host.removeEventListener('pointerup', up);
      host.innerHTML = '';
    };

    size();
    raf = requestAnimationFrame(frame);
    emit();
    return api;
  };
})();
