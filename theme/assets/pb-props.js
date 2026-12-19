/* pb-props.js: everything Photobooth draws on top of people, all in code (no image files).
   PB.PROPS[id](g, f, t)      a hat, ears, glasses ... in the face's own frame: origin at the head top, x along the eyes,
                              face width = 100 units (pb-ml.js faceInfo gives f.L = eyes, nose, mouth, chin there).
   PB.MASKS[id](g, f, t)      a cartoon face that copies the person's blinks, smile and open mouth (same frame).
   PB.SCENES[id](g, w, h, t)  a background drawn behind the cut-out person.
   PB.FRAMES[id](g, w, h, o)  a fun frame drawn over the whole picture (o.caption = party name or the date).
   PB.drawFaceThing(g, f, fn, t) puts g into the face frame and calls fn. */
(function () {
  'use strict';
  var PB = window.PB = window.PB || {};
  var INK = '#1b1b2f';

  PB.drawFaceThing = function (g, f, fn, t) {
    g.save();
    g.translate(f.top.x, f.top.y);
    g.rotate(f.angle);
    var k = f.w / 100;
    g.scale(k, k);
    g.lineJoin = 'round'; g.lineCap = 'round';
    fn(g, f, t);
    g.restore();
  };

  function shape(g, fill, stroke, lw) {
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (stroke !== false) { g.strokeStyle = stroke || INK; g.lineWidth = lw || 3; g.stroke(); }
  }
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
  function ellipse(g, x, y, rx, ry, rot) { g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2); }
  function star(g, x, y, r1, r2, n, rot) {
    g.beginPath();
    for (var i = 0; i < n * 2; i++) {
      var a = (rot || -Math.PI / 2) + i * Math.PI / n, r = i % 2 ? r2 : r1;
      g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
  }
  function heart(g, x, y, s) {
    g.beginPath();
    g.moveTo(x, y + s * 0.9);
    g.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 1.0, y - s * 0.95, x, y - s * 0.35);
    g.bezierCurveTo(x + s * 1.0, y - s * 0.95, x + s * 1.3, y + s * 0.1, x, y + s * 0.9);
    g.closePath();
  }
  function rrect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }
  function eyes(f) { return f.L.eyeL && f.L.eyeR ? [f.L.eyeL, f.L.eyeR] : [{ x: -24, y: 56 }, { x: 24, y: 56 }]; }
  function eyeGap(f) { var e = eyes(f); return Math.max(30, Math.abs(e[1].x - e[0].x)); }

  var PROPS = PB.PROPS = {
    bunny: function (g, f, t) {
      var perk = 0.18 - Math.min(f.browUp, 0.6) * 0.3, wig = Math.sin(t * 3.1) * 0.05;
      [-1, 1].forEach(function (s) {
        g.save();
        g.translate(s * 22, 4);
        g.rotate(s * (perk + wig * s));
        ellipse(g, 0, -52, 15, 52); shape(g, '#fbfbff');
        ellipse(g, 0, -50, 7, 38); shape(g, '#ffb3c6', false);
        g.restore();
      });
    },
    santa: function (g, f, t) {
      var sway = Math.sin(t * 2) * 4;
      g.beginPath();
      g.moveTo(-50, 4); g.bezierCurveTo(-46, -50, 4, -92, 66 + sway, -62); g.lineTo(54, 4); g.closePath();
      shape(g, '#e8432f');
      g.beginPath(); g.moveTo(-20, -40); g.quadraticCurveTo(10, -70, 50, -62); g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 6; g.stroke();
      rrect(g, -60, -6, 120, 24, 12); shape(g, '#ffffff');
      for (var i = -50; i <= 50; i += 16) { circle(g, i, 6, 5); shape(g, '#eef0f8', false); }
      circle(g, 70 + sway, -60, 13); shape(g, '#ffffff');
    },
    crown: function (g, f, t) {
      g.beginPath();
      g.moveTo(-50, 8); g.lineTo(-56, -42); g.lineTo(-30, -18); g.lineTo(-14, -54); g.lineTo(0, -22);
      g.lineTo(14, -54); g.lineTo(30, -18); g.lineTo(56, -42); g.lineTo(50, 8); g.closePath();
      shape(g, '#ffc83d');
      g.beginPath(); g.moveTo(-50, -2); g.lineTo(50, -2); g.strokeStyle = '#e0a21c'; g.lineWidth = 4; g.stroke();
      [[-56, -42, '#2fbf8f'], [-14, -54, '#e8432f'], [14, -54, '#3d7bff'], [56, -42, '#2fbf8f']].forEach(function (b) { circle(g, b[0], b[1], 6); shape(g, b[2]); });
      circle(g, 0, -8, 7); shape(g, '#e8432f');
      var gl = 0.5 + 0.5 * Math.sin(t * 4);
      star(g, -30 + 4, -28, 6 * gl + 2, 2, 4); shape(g, '#fff', false);
    },
    partyhat: function (g, f, t) {
      g.save(); g.translate(10, 6); g.rotate(0.18);
      g.beginPath(); g.moveTo(-30, 0); g.lineTo(0, -100); g.lineTo(30, 0); g.closePath();
      g.save(); g.clip();
      g.fillStyle = '#3d7bff'; g.fillRect(-40, -110, 80, 120);
      g.fillStyle = '#ffc83d';
      for (var i = -110; i < 10; i += 24) { g.beginPath(); g.moveTo(-40, i); g.lineTo(40, i - 22); g.lineTo(40, i - 10); g.lineTo(-40, i + 12); g.closePath(); g.fill(); }
      g.restore();
      g.beginPath(); g.moveTo(-30, 0); g.lineTo(0, -100); g.lineTo(30, 0); g.closePath(); shape(g, null);
      for (var j = 0; j < 7; j++) { var a = j / 7 * Math.PI * 2 + t * 2; g.beginPath(); g.moveTo(0, -100); g.lineTo(Math.cos(a) * 14, -100 + Math.sin(a) * 14); g.strokeStyle = j % 2 ? '#e8432f' : '#2fbf8f'; g.lineWidth = 4; g.stroke(); }
      g.restore();
    },
    antlers: function (g, f, t) {
      g.strokeStyle = '#7a4a24'; g.lineWidth = 9;
      [-1, 1].forEach(function (s) {
        g.beginPath(); g.moveTo(s * 26, 6); g.quadraticCurveTo(s * 40, -40, s * 66, -82); g.stroke();
        g.beginPath(); g.moveTo(s * 38, -34); g.lineTo(s * 62, -42); g.stroke();
        g.beginPath(); g.moveTo(s * 50, -58); g.lineTo(s * 40, -84); g.stroke();
        g.beginPath(); g.moveTo(s * 34, -20); g.lineTo(s * 18, -46); g.stroke();
      });
      var n = f.L.nose || { x: 0, y: 86 };
      circle(g, n.x, n.y, 11); shape(g, '#e8432f');
      circle(g, n.x - 3, n.y - 4, 3.5); shape(g, 'rgba(255,255,255,.8)', false);
    },
    flowers: function (g, f, t) {
      var cols = ['#ffb3c6', '#ffffff', '#ffd6a5', '#cdb4ff', '#ffb3c6', '#ffffff', '#ffd6a5', '#cdb4ff', '#ffb3c6'];
      for (var i = 0; i < 9; i++) {
        var u = i / 8, x = -62 + u * 124, y = 12 - Math.sin(u * Math.PI) * 18;
        ellipse(g, x + 8, y + 6, 9, 4, 0.6); shape(g, '#5fb87a', false);
        for (var p = 0; p < 5; p++) { var a = p / 5 * Math.PI * 2 + i; ellipse(g, x + Math.cos(a) * 7, y + Math.sin(a) * 7, 6, 6); shape(g, cols[i], 'rgba(27,27,47,.35)', 1.5); }
        circle(g, x, y, 4.5); shape(g, '#ffc83d', false);
      }
    },
    tophat: function (g, f, t) {
      rrect(g, -38, -84, 76, 88, 6); shape(g, '#222233');
      g.fillStyle = '#e8432f'; g.fillRect(-38, -18, 76, 14);
      ellipse(g, 0, 4, 66, 11); shape(g, '#222233');
      var e = eyes(f)[1];
      circle(g, e.x, e.y, 15); g.fillStyle = 'rgba(255,255,255,.18)'; g.fill(); g.strokeStyle = '#d4a017'; g.lineWidth = 3.5; g.stroke();
      g.beginPath(); g.moveTo(e.x + 12, e.y + 9); g.quadraticCurveTo(e.x + 30, e.y + 40, e.x + 22, e.y + 70); g.strokeStyle = '#d4a017'; g.lineWidth = 1.6; g.stroke();
    },
    hearts: function (g, f, t) {
      var es = eyes(f), s = eyeGap(f) * 0.5;
      g.beginPath(); g.moveTo(es[0].x + s * 0.7, es[0].y - 2); g.quadraticCurveTo(0, es[0].y - 12, es[1].x - s * 0.7, es[1].y - 2); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      es.forEach(function (e) { heart(g, e.x, e.y + 2, s * 0.9); shape(g, 'rgba(232,67,47,.82)', '#b8231a', 3.5); });
      es.forEach(function (e) { ellipse(g, e.x - s * 0.35, e.y - s * 0.2, s * 0.16, s * 0.09, -0.5); shape(g, 'rgba(255,255,255,.75)', false); });
    },
    stars: function (g, f, t) {
      var es = eyes(f), s = eyeGap(f) * 0.55;
      g.beginPath(); g.moveTo(es[0].x + s * 0.8, es[0].y); g.lineTo(es[1].x - s * 0.8, es[1].y); g.strokeStyle = '#ffc83d'; g.lineWidth = 5; g.stroke();
      es.forEach(function (e, i) { star(g, e.x, e.y, s, s * 0.5, 5, -Math.PI / 2 + Math.sin(t * 2 + i) * 0.1); shape(g, 'rgba(120,60,200,.72)', '#ffc83d', 5); });
    },
    shades: function (g, f, t) {
      var es = eyes(f), s = eyeGap(f) * 0.52;
      es.forEach(function (e) {
        g.beginPath();
        g.moveTo(e.x - s, e.y - s * 0.45); g.lineTo(e.x + s, e.y - s * 0.45); g.quadraticCurveTo(e.x + s, e.y + s * 0.75, e.x, e.y + s * 0.7);
        g.quadraticCurveTo(e.x - s, e.y + s * 0.75, e.x - s, e.y - s * 0.45); g.closePath();
        var gr = g.createLinearGradient(0, e.y - s * 0.5, 0, e.y + s * 0.7); gr.addColorStop(0, '#2a2a3a'); gr.addColorStop(1, '#0c0c14');
        shape(g, gr, '#111', 3);
        g.beginPath(); g.moveTo(e.x - s * 0.6, e.y - s * 0.2); g.lineTo(e.x - s * 0.1, e.y - s * 0.3); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.stroke();
      });
      g.beginPath(); g.moveTo(es[0].x + s, es[0].y - s * 0.35); g.lineTo(es[1].x - s, es[1].y - s * 0.35); g.strokeStyle = '#111'; g.lineWidth = 5; g.stroke();
    },
    moustache: function (g, f, t) {
      var n = f.L.nose || { x: 0, y: 86 }, m = f.L.mouth || { x: 0, y: 104 }, y = n.y * 0.4 + m.y * 0.6 - 2, x = (n.x + m.x) / 2;
      var lift = Math.min(f.smile, 1) * 6;
      g.beginPath();
      g.moveTo(x, y - 4);
      g.bezierCurveTo(x - 14, y - 12, x - 34, y - 6, x - 42, y + 2 - lift);
      g.bezierCurveTo(x - 52, y - 8 - lift, x - 50, y - 22 - lift, x - 40, y - 18 - lift);
      g.bezierCurveTo(x - 46, y - 10 - lift, x - 40, y + 10, x - 24, y + 8);
      g.bezierCurveTo(x - 12, y + 6, x - 4, y + 2, x, y + 2);
      g.bezierCurveTo(x + 4, y + 2, x + 12, y + 6, x + 24, y + 8);
      g.bezierCurveTo(x + 40, y + 10, x + 46, y - 10 - lift, x + 40, y - 18 - lift);
      g.bezierCurveTo(x + 50, y - 22 - lift, x + 52, y - 8 - lift, x + 42, y + 2 - lift);
      g.bezierCurveTo(x + 34, y - 6, x + 14, y - 12, x, y - 4);
      g.closePath();
      shape(g, '#3b2416', '#1d120b', 2);
    },
    cat: function (g, f, t) {
      [-1, 1].forEach(function (s) {
        g.beginPath(); g.moveTo(s * 18, 8); g.lineTo(s * 50, -40 + Math.sin(t * 3 + s) * 3); g.lineTo(s * 58, 14); g.closePath(); shape(g, '#2b2b3b');
        g.beginPath(); g.moveTo(s * 28, 6); g.lineTo(s * 48, -26); g.lineTo(s * 51, 8); g.closePath(); shape(g, '#ffb3c6', false);
      });
      var n = f.L.nose || { x: 0, y: 86 };
      g.beginPath(); g.moveTo(n.x - 8, n.y - 4); g.lineTo(n.x + 8, n.y - 4); g.lineTo(n.x, n.y + 5); g.closePath(); shape(g, '#ff8fab', INK, 2);
      g.strokeStyle = 'rgba(27,27,47,.85)'; g.lineWidth = 2;
      [-1, 1].forEach(function (s) {
        for (var i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(n.x + s * 14, n.y + 6 + i * 6); g.quadraticCurveTo(n.x + s * 38, n.y + 2 + i * 9, n.x + s * 56, n.y + i * 14); g.stroke(); }
      });
    },
    halo: function (g, f, t) {
      var y = -30 + Math.sin(t * 2.2) * 4;
      g.save(); g.shadowColor = 'rgba(255,214,90,.9)'; g.shadowBlur = 18;
      ellipse(g, 0, y, 46, 12); g.strokeStyle = '#ffd65a'; g.lineWidth = 8; g.stroke();
      g.restore();
      ellipse(g, 0, y, 46, 12); g.strokeStyle = '#fff3c2'; g.lineWidth = 2.5; g.stroke();
    },
    gradcap: function (g, f, t) {
      g.beginPath(); g.moveTo(-40, 6); g.quadraticCurveTo(0, 16, 40, 6); g.lineTo(38, -16); g.quadraticCurveTo(0, -6, -38, -16); g.closePath(); shape(g, '#222233');
      g.beginPath(); g.moveTo(-78, -20); g.lineTo(0, -44); g.lineTo(78, -20); g.lineTo(0, 2); g.closePath(); shape(g, '#2b2b3b');
      circle(g, 0, -22, 4); shape(g, '#ffc83d', false);
      var sw = Math.sin(t * 2.4) * 6;
      g.beginPath(); g.moveTo(0, -22); g.lineTo(52, -12); g.lineTo(54 + sw, 28); g.strokeStyle = '#ffc83d'; g.lineWidth = 3; g.stroke();
      rrect(g, 49 + sw, 26, 10, 18, 3); shape(g, '#ffc83d', false);
    },
    viking: function (g, f, t) {
      [-1, 1].forEach(function (s) {
        g.beginPath(); g.moveTo(s * 44, -6); g.bezierCurveTo(s * 80, -6, s * 92, -40, s * 82, -76); g.bezierCurveTo(s * 72, -46, s * 62, -30, s * 40, -24); g.closePath();
        shape(g, '#f4ead2');
      });
      g.beginPath(); g.moveTo(-54, 12); g.bezierCurveTo(-54, -62, 54, -62, 54, 12); g.closePath(); shape(g, '#9aa3b5');
      rrect(g, -58, 2, 116, 16, 6); shape(g, '#7b8497');
      for (var i = -44; i <= 44; i += 22) { circle(g, i, 10, 3); shape(g, '#d9dde6', false); }
      rrect(g, -6, -50, 12, 52, 4); shape(g, '#7b8497');
    },
    elf: function (g, f, t) {
      var sw = Math.sin(t * 2.6) * 6;
      g.beginPath(); g.moveTo(-48, 6); g.bezierCurveTo(-40, -50, 10, -70, 40 + sw, -96); g.bezierCurveTo(30, -60, 44, -30, 50, 6); g.closePath(); shape(g, '#2fbf8f');
      rrect(g, -56, -4, 112, 20, 9); shape(g, '#e8432f');
      for (var i = -44; i <= 44; i += 22) { star(g, i, 6, 5, 2.2, 5); shape(g, '#ffc83d', false); }
      circle(g, 42 + sw, -98, 9); shape(g, '#ffc83d');
    },
    tiara: function (g, f, t) {
      g.beginPath(); g.moveTo(-46, 10);
      for (var i = 0; i <= 8; i++) { var x = -46 + i * 11.5, h = i % 2 ? -10 : -24 - (i === 4 ? 14 : 0); g.lineTo(x, i % 2 ? 2 : h); }
      g.lineTo(46, 10); g.quadraticCurveTo(0, 2, -46, 10); g.closePath();
      shape(g, '#e7ecf6', '#9aa6c0', 2.5);
      circle(g, 0, -28, 6); shape(g, '#ff8fab', '#9aa6c0', 2);
      [-23, 23].forEach(function (x) { circle(g, x, -16, 4); shape(g, '#8fd3ff', '#9aa6c0', 1.5); });
      var gl = 0.5 + 0.5 * Math.sin(t * 5);
      star(g, 8, -36, 4 + gl * 5, 1.5, 4); shape(g, '#fff', false);
    },
    bowtie: function (g, f, t) {
      var c = f.L.chin || { x: 0, y: 132 }, y = c.y + 32, x = c.x;
      [-1, 1].forEach(function (s) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 34, y - 16); g.lineTo(x + s * 34, y + 16); g.closePath(); shape(g, '#e8432f'); });
      rrect(g, x - 8, y - 9, 16, 18, 5); shape(g, '#c4321f');
      [[-22, -4], [-16, 8], [20, -6], [24, 7]].forEach(function (d) { circle(g, x + d[0], y + d[1], 3); shape(g, '#fff', false); });
    },
    sparkles: function (g, f, t) {
      eyes(f).forEach(function (e, i) {
        for (var k = 0; k < 3; k++) {
          var ph = t * 3 + k * 2.1 + i, s = 4 + 7 * Math.abs(Math.sin(ph));
          star(g, e.x + Math.cos(k * 2.1 + i) * 22, e.y - 14 + Math.sin(k * 2.1) * 12, s, s * 0.25, 4); shape(g, k ? '#ffffff' : '#ffd65a', false);
        }
      });
    }
  };

  /* ------------------------------------------------------------------ masks that copy the face */
  function mouthOpen(f) { return Math.max(0, Math.min(1, (f.jaw - 0.05) / 0.5)); }
  function eyeShut(v) { return v > 0.5; }

  PB.MASKS = {
    bear: function (g, f, t) {
      var cy = 74;
      [-1, 1].forEach(function (s) { circle(g, s * 48, cy - 56, 20); shape(g, '#8a5a3b'); circle(g, s * 48, cy - 56, 10); shape(g, '#c99772', false); });
      ellipse(g, 0, cy, 68, 72); shape(g, '#8a5a3b');
      ellipse(g, 0, cy + 30, 34, 26); shape(g, '#d9b08c', false);
      ellipse(g, 0, cy + 14, 11, 8); shape(g, INK, false);
      var es = [[-26, cy - 14, f.blinkR], [26, cy - 14, f.blinkL]];
      es.forEach(function (e) {
        if (eyeShut(e[2])) { g.beginPath(); g.moveTo(e[0] - 8, e[1]); g.quadraticCurveTo(e[0], e[1] + 6, e[0] + 8, e[1]); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke(); }
        else { circle(g, e[0], e[1], 7.5); shape(g, INK, false); circle(g, e[0] + 2.5, e[1] - 2.5, 2.5); shape(g, '#fff', false); }
      });
      var mo = mouthOpen(f);
      if (mo > 0.08) { ellipse(g, 0, cy + 38, 12, 4 + mo * 14); shape(g, '#5a1f24'); ellipse(g, 0, cy + 42 + mo * 6, 7, 3 + mo * 4); shape(g, '#ff8fab', false); }
      else { g.beginPath(); g.moveTo(-14, cy + 34); g.quadraticCurveTo(0, cy + 40 + f.smile * 10, 14, cy + 34); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
      if (f.smile > 0.4) { ellipse(g, -44, cy + 14, 10, 6); shape(g, 'rgba(255,143,171,.55)', false); ellipse(g, 44, cy + 14, 10, 6); shape(g, 'rgba(255,143,171,.55)', false); }
    },
    robot: function (g, f, t) {
      var cy = 72;
      g.beginPath(); g.moveTo(0, cy - 70); g.lineTo(0, cy - 94); g.strokeStyle = '#7b8497'; g.lineWidth = 4; g.stroke();
      circle(g, 0, cy - 98, 8); shape(g, Math.sin(t * 6) > 0 ? '#e8432f' : '#ffc83d');
      rrect(g, -64, cy - 72, 128, 150, 26); shape(g, '#b8c2d6');
      rrect(g, -50, cy - 52, 100, 54, 14); shape(g, '#1b1f33');
      [[-24, f.blinkR], [24, f.blinkL]].forEach(function (e) {
        g.fillStyle = '#5ff0c8';
        if (eyeShut(e[1])) g.fillRect(e[0] - 14, cy - 26, 28, 4); else rrect(g, e[0] - 12, cy - 40, 24, 26, 7), g.fill();
      });
      var mo = mouthOpen(f);
      rrect(g, -38, cy + 22, 76, 30, 8); shape(g, '#1b1f33');
      for (var i = 0; i < 7; i++) { var lit = i / 6 <= mo + 0.05 * Math.sin(t * 9 + i); g.fillStyle = lit ? '#ffc83d' : '#3a4060'; g.fillRect(-32 + i * 10, cy + 28, 6, 18); }
      [-1, 1].forEach(function (s) { circle(g, s * 70, cy - 6, 10); shape(g, '#9aa3b5'); });
    },
    frog: function (g, f, t) {
      var cy = 80;
      ellipse(g, 0, cy, 74, 62); shape(g, '#5fc46f');
      [[-30, f.blinkR], [30, f.blinkL]].forEach(function (e) {
        circle(g, e[0], cy - 52, 24); shape(g, '#5fc46f');
        circle(g, e[0], cy - 52, 16); shape(g, '#fff');
        if (eyeShut(e[1])) { g.beginPath(); g.moveTo(e[0] - 14, cy - 52); g.lineTo(e[0] + 14, cy - 52); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
        else { circle(g, e[0] + Math.sin(t * 1.3) * 3, cy - 50, 8); shape(g, INK, false); }
      });
      var mo = mouthOpen(f), w = 46 + f.smile * 10;
      if (mo > 0.08) { ellipse(g, 0, cy + 18, w * 0.8, 6 + mo * 22); shape(g, '#b0303f'); ellipse(g, 0, cy + 24 + mo * 10, 18, 4 + mo * 6); shape(g, '#ff8fab', false); }
      else { g.beginPath(); g.moveTo(-w, cy + 10); g.quadraticCurveTo(0, cy + 24 + f.smile * 12, w, cy + 10); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
      circle(g, -8, cy - 6, 3); shape(g, INK, false); circle(g, 8, cy - 6, 3); shape(g, INK, false);
    }
  };

  /* ------------------------------------------------------------------ backgrounds (drawn behind the cut-out) */
  var cache = {};
  function cached(id, w, h, draw) {
    var k = id + w + 'x' + h;
    if (!cache[k]) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); cache[k] = cv; }
    return cache[k];
  }
  function rnd(seed) { var s = seed; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  function grad(g, h, stops) { var gr = g.createLinearGradient(0, 0, 0, h); stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); }); return gr; }
  function starsField(g, w, h, n, seed) {
    var r = rnd(seed);
    for (var i = 0; i < n; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.7) + ')'; var s = r() * 2.2 + 0.4; g.fillRect(r() * w, r() * h, s, s); }
  }

  PB.SCENES = {
    moon: function (g, w, h, t) {
      g.drawImage(cached('moon', w, h, function (c, w2, h2) {
        c.fillStyle = grad(c, h2, [[0, '#05060f'], [1, '#1b1f3b']]); c.fillRect(0, 0, w2, h2);
        starsField(c, w2, h2 * 0.7, 220, 7);
        circle(c, w2 * 0.8, h2 * 0.18, Math.min(w2, h2) * 0.09); c.fillStyle = '#4f8fff'; c.fill();
        circle(c, w2 * 0.78, h2 * 0.16, Math.min(w2, h2) * 0.04); c.fillStyle = '#5fc46f'; c.fill();
        c.fillStyle = grad(c, h2, [[0.6, '#b9bcc8'], [1, '#7d808c']]);
        c.beginPath(); c.moveTo(0, h2 * 0.72);
        for (var x = 0; x <= w2; x += w2 / 12) c.lineTo(x, h2 * (0.7 + 0.04 * Math.sin(x / w2 * 9)));
        c.lineTo(w2, h2); c.lineTo(0, h2); c.closePath(); c.fill();
        var r = rnd(3);
        for (var i = 0; i < 14; i++) { ellipse(c, r() * w2, h2 * (0.76 + r() * 0.2), 10 + r() * 30, 4 + r() * 8); c.fillStyle = 'rgba(80,82,96,.45)'; c.fill(); }
        c.save(); c.translate(w2 * 0.15, h2 * 0.74);
        c.fillStyle = '#d9dde6'; c.fillRect(-2, -90, 4, 90); c.fillStyle = '#e8432f'; c.fillRect(2, -90, 46, 28);
        c.fillStyle = '#fff'; c.fillRect(2, -80, 46, 8); c.restore();
      }), 0, 0);
    },
    space: function (g, w, h, t) {
      g.drawImage(cached('space', w, h, function (c, w2, h2) {
        c.fillStyle = '#070816'; c.fillRect(0, 0, w2, h2);
        var gr = c.createRadialGradient(w2 * 0.3, h2 * 0.4, 0, w2 * 0.3, h2 * 0.4, w2 * 0.7);
        gr.addColorStop(0, 'rgba(232,67,47,.35)'); gr.addColorStop(0.5, 'rgba(61,123,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = gr; c.fillRect(0, 0, w2, h2);
        starsField(c, w2, h2, 380, 11);
        circle(c, w2 * 0.82, h2 * 0.72, Math.min(w2, h2) * 0.16); c.fillStyle = '#ffb35c'; c.fill();
        c.save(); c.translate(w2 * 0.82, h2 * 0.72); c.rotate(-0.35);
        ellipse(c, 0, 0, Math.min(w2, h2) * 0.28, Math.min(w2, h2) * 0.05); c.strokeStyle = 'rgba(255,230,190,.8)'; c.lineWidth = 6; c.stroke(); c.restore();
      }), 0, 0);
      for (var i = 0; i < 3; i++) {
        var x = ((t * 0.08 + i * 0.37) % 1.3 - 0.15) * w, y = h * (0.15 + i * 0.18) + x * 0.15;
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 50, y - 8); g.stroke();
      }
    },
    sea: function (g, w, h, t) {
      g.drawImage(cached('sea', w, h, function (c, w2, h2) {
        c.fillStyle = grad(c, h2, [[0, '#33c6e8'], [0.6, '#0f6fa8'], [1, '#0a3f6e']]); c.fillRect(0, 0, w2, h2);
        c.fillStyle = '#e9d29a'; c.beginPath(); c.moveTo(0, h2 * 0.88); c.quadraticCurveTo(w2 / 2, h2 * 0.8, w2, h2 * 0.9); c.lineTo(w2, h2); c.lineTo(0, h2); c.fill();
        var r = rnd(5), cols = ['#ff6f91', '#ff9671', '#ffc75f', '#ff8fab'];
        for (var i = 0; i < 9; i++) {
          var x = r() * w2, y = h2 * 0.86;
          c.strokeStyle = cols[i % 4]; c.lineWidth = 10; c.lineCap = 'round';
          c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 20, y - 60, x + 6, y - 90 - r() * 60); c.stroke();
        }
      }), 0, 0);
      for (var j = 0; j < 4; j++) {  // light rays
        g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath();
        var x0 = w * (0.1 + j * 0.25) + Math.sin(t * 0.5 + j) * 30;
        g.moveTo(x0, 0); g.lineTo(x0 + 60, 0); g.lineTo(x0 + 160, h); g.lineTo(x0 + 40, h); g.fill();
      }
      for (var k = 0; k < 14; k++) {  // bubbles
        var bx = (k * 97 % w) + Math.sin(t * 1.5 + k) * 12, by = h - ((t * 60 + k * 83) % (h + 40));
        circle(g, bx, by, 4 + (k % 4) * 3); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.stroke();
      }
      var fx = ((t * 40) % (w + 200)) - 100, fy = h * 0.3 + Math.sin(t) * 20;
      ellipse(g, fx, fy, 30, 16); g.fillStyle = '#ffc83d'; g.fill();
      g.beginPath(); g.moveTo(fx - 26, fy); g.lineTo(fx - 48, fy - 14); g.lineTo(fx - 48, fy + 14); g.fill();
      circle(g, fx + 16, fy - 4, 4); g.fillStyle = INK; g.fill();
    },
    dino: function (g, w, h, t) {
      g.drawImage(cached('dino', w, h, function (c, w2, h2) {
        c.fillStyle = grad(c, h2, [[0, '#ffd89b'], [0.55, '#ffb36b'], [1, '#7cc96b']]); c.fillRect(0, 0, w2, h2);
        circle(c, w2 * 0.2, h2 * 0.22, Math.min(w2, h2) * 0.08); c.fillStyle = '#fff3c2'; c.fill();
        c.fillStyle = '#9b6b4a'; c.beginPath(); c.moveTo(w2 * 0.5, h2 * 0.62); c.lineTo(w2 * 0.66, h2 * 0.3); c.lineTo(w2 * 0.72, h2 * 0.32); c.lineTo(w2 * 0.9, h2 * 0.62); c.fill();
        c.fillStyle = '#e8432f'; c.beginPath(); c.moveTo(w2 * 0.66, h2 * 0.3); c.lineTo(w2 * 0.69, h2 * 0.22); c.lineTo(w2 * 0.72, h2 * 0.32); c.fill();
        c.fillStyle = '#4caa5a'; c.fillRect(0, h2 * 0.62, w2, h2 * 0.38);
        var r = rnd(9);
        for (var i = 0; i < 6; i++) {  // palms
          var x = r() * w2, y = h2 * (0.62 + r() * 0.1);
          c.strokeStyle = '#7a4a24'; c.lineWidth = 8; c.beginPath(); c.moveTo(x, y + 40); c.quadraticCurveTo(x + 8, y - 20, x - 4, y - 70); c.stroke();
          for (var l = 0; l < 5; l++) { c.save(); c.translate(x - 4, y - 70); c.rotate(l * 1.25); ellipse(c, 28, 0, 30, 8); c.fillStyle = '#2f8f45'; c.fill(); c.restore(); }
        }
        // a friendly long-neck dinosaur
        c.save(); c.translate(w2 * 0.16, h2 * 0.66); c.fillStyle = '#6cc7a8';
        ellipse(c, 0, 0, 70, 34); c.fill();
        c.beginPath(); c.moveTo(40, -10); c.quadraticCurveTo(80, -60, 70, -150); c.lineTo(90, -150); c.quadraticCurveTo(105, -50, 62, 10); c.fill();
        ellipse(c, 86, -156, 22, 13); c.fill();
        circle(c, 92, -160, 3); c.fillStyle = INK; c.fill();
        c.fillStyle = '#6cc7a8'; [-40, -14, 20, 44].forEach(function (x) { c.fillRect(x, 20, 14, 34); });
        c.restore();
      }), 0, 0);
      var px = ((t * 50) % (w + 300)) - 150, py = h * 0.18 + Math.sin(t * 2) * 10, flap = Math.sin(t * 8) * 14;
      g.fillStyle = '#8b6fbf'; g.beginPath(); g.moveTo(px, py); g.lineTo(px - 40, py - flap); g.lineTo(px - 10, py + 6); g.lineTo(px + 40, py - flap); g.lineTo(px + 10, py + 6); g.closePath(); g.fill();
    },
    beach: function (g, w, h, t) {
      g.drawImage(cached('beach', w, h, function (c, w2, h2) {
        c.fillStyle = grad(c, h2, [[0, '#7fd3ff'], [0.5, '#c9efff']]); c.fillRect(0, 0, w2, h2 * 0.55);
        circle(c, w2 * 0.78, h2 * 0.18, Math.min(w2, h2) * 0.09); c.fillStyle = '#ffd65a'; c.fill();
        c.fillStyle = grad(c, h2, [[0.5, '#1fa2c9'], [0.66, '#57c9de']]); c.fillRect(0, h2 * 0.5, w2, h2 * 0.18);
        c.fillStyle = '#f3dca6'; c.beginPath(); c.moveTo(0, h2 * 0.68); c.quadraticCurveTo(w2 * 0.5, h2 * 0.62, w2, h2 * 0.7); c.lineTo(w2, h2); c.lineTo(0, h2); c.fill();
        c.save(); c.translate(w2 * 0.12, h2 * 0.8);
        c.strokeStyle = '#7a4a24'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(10, -170); c.stroke();
        var cols = ['#e8432f', '#fff', '#ffc83d', '#fff', '#2fbf8f', '#fff'];
        for (var i = 0; i < 6; i++) { c.beginPath(); c.moveTo(10, -170); c.arc(10, -170, 90, Math.PI + i * Math.PI / 6, Math.PI + (i + 1) * Math.PI / 6); c.closePath(); c.fillStyle = cols[i]; c.fill(); }
        c.restore();
      }), 0, 0);
      for (var j = 0; j < 3; j++) {
        var y = h * (0.56 + j * 0.04), off = Math.sin(t * 1.2 + j) * 20;
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.beginPath();
        for (var x = -20; x < w + 20; x += 40) g.lineTo(x + off, y + Math.sin(x / 40 + t * 2) * 3);
        g.stroke();
      }
    },
    party: function (g, w, h, t) {
      g.drawImage(cached('party', w, h, function (c, w2, h2) {
        c.fillStyle = grad(c, h2, [[0, '#2a1f5c'], [1, '#e8432f']]); c.fillRect(0, 0, w2, h2);
        var cols = ['#ffc83d', '#2fbf8f', '#ff8fab', '#7fd3ff', '#ffffff'];
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 2;
        c.beginPath(); c.moveTo(0, h2 * 0.08); c.quadraticCurveTo(w2 / 2, h2 * 0.2, w2, h2 * 0.08); c.stroke();
        for (var i = 0; i < 14; i++) {
          var u = (i + 0.5) / 14, x = u * w2, y = h2 * 0.08 + Math.sin(u * Math.PI) * h2 * 0.06;
          c.beginPath(); c.moveTo(x - 14, y); c.lineTo(x + 14, y); c.lineTo(x, y + 30); c.closePath(); c.fillStyle = cols[i % 5]; c.fill();
        }
      }), 0, 0);
      var bc = ['#ffc83d', '#2fbf8f', '#ff8fab', '#7fd3ff'];
      for (var b = 0; b < 6; b++) {  // balloons drifting up
        var bx = w * ((b * 0.19 + 0.05) % 1) + Math.sin(t + b) * 14, by = h - ((t * 30 + b * 150) % (h + 160)) + 80;
        ellipse(g, bx, by, 26, 32); g.fillStyle = bc[b % 4]; g.fill();
        g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(bx, by + 32); g.quadraticCurveTo(bx + 8, by + 60, bx, by + 90); g.stroke();
      }
      for (var k = 0; k < 60; k++) {  // falling confetti
        var cx = (k * 61 % w), cy = ((t * 70 + k * 37) % (h + 20)) - 10;
        g.save(); g.translate(cx + Math.sin(t * 2 + k) * 10, cy); g.rotate(t * 3 + k);
        g.fillStyle = ['#ffc83d', '#2fbf8f', '#ff8fab', '#ffffff', '#7fd3ff'][k % 5]; g.fillRect(-4, -2, 8, 4); g.restore();
      }
    },
    snow: function (g, w, h, t) {
      g.drawImage(cached('snow', w, h, function (c, w2, h2) {
        c.fillStyle = grad(c, h2, [[0, '#0e1a3a'], [0.7, '#2b3f7a'], [1, '#5a6fae']]); c.fillRect(0, 0, w2, h2);
        starsField(c, w2, h2 * 0.5, 90, 21);
        for (var i = 0; i < 7; i++) {  // trees
          var x = (i + 0.3) / 7 * w2, y = h2 * 0.8, s = 0.7 + (i % 3) * 0.25;
          c.fillStyle = '#1f6f4a';
          for (var k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x, y - 140 * s + k * 35 * s); c.lineTo(x - (40 + k * 14) * s, y - 60 * s + k * 30 * s); c.lineTo(x + (40 + k * 14) * s, y - 60 * s + k * 30 * s); c.fill(); }
          c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y - 140 * s); c.lineTo(x - 12 * s, y - 112 * s); c.lineTo(x + 12 * s, y - 112 * s); c.fill();
        }
        c.fillStyle = '#eef3ff'; c.beginPath(); c.moveTo(0, h2 * 0.78); c.quadraticCurveTo(w2 * 0.4, h2 * 0.72, w2, h2 * 0.8); c.lineTo(w2, h2); c.lineTo(0, h2); c.fill();
        var cols = ['#ffc83d', '#e8432f', '#2fbf8f', '#7fd3ff'];
        c.strokeStyle = '#333'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, h2 * 0.06); c.quadraticCurveTo(w2 / 2, h2 * 0.14, w2, h2 * 0.06); c.stroke();
        for (var j = 0; j < 16; j++) { var u = (j + 0.5) / 16; circle(c, u * w2, h2 * 0.06 + Math.sin(u * Math.PI) * h2 * 0.08 + 6, 6); c.fillStyle = cols[j % 4]; c.fill(); }
      }), 0, 0);
      g.fillStyle = 'rgba(255,255,255,.9)';
      for (var f = 0; f < 90; f++) {
        var sx = (f * 53 % w) + Math.sin(t + f) * 16, sy = ((t * (30 + f % 5 * 10) + f * 29) % (h + 10)) - 5;
        circle(g, sx, sy, 1.5 + f % 3); g.fill();
      }
    },
    carpet: function (g, w, h, t) {
      g.drawImage(cached('carpet', w, h, function (c, w2, h2) {
        c.fillStyle = '#1a1020'; c.fillRect(0, 0, w2, h2);
        for (var y = 0; y < h2 * 0.75; y += 70) for (var x = (y / 70 % 2) * 60; x < w2; x += 120) {  // step-and-repeat wall
          c.fillStyle = 'rgba(255,200,61,.22)'; c.font = '700 22px Fredoka, sans-serif'; c.fillText('VIP', x + 20, y + 40);
          star(c, x + 80, y + 32, 9, 4, 5); c.fill();
        }
        c.fillStyle = grad(c, h2, [[0.72, '#a3141f'], [1, '#e8432f']]);
        c.beginPath(); c.moveTo(w2 * 0.3, h2 * 0.72); c.lineTo(w2 * 0.7, h2 * 0.72); c.lineTo(w2 * 0.95, h2); c.lineTo(w2 * 0.05, h2); c.closePath(); c.fill();
        [0.12, 0.88].forEach(function (u) {
          c.fillStyle = '#d4a017'; c.fillRect(w2 * u - 4, h2 * 0.68, 8, h2 * 0.3); circle(c, w2 * u, h2 * 0.68, 10); c.fill();
        });
        c.strokeStyle = '#7a0f18'; c.lineWidth = 8; c.beginPath(); c.moveTo(w2 * 0.12, h2 * 0.72); c.quadraticCurveTo(w2 * 0.21, h2 * 0.8, w2 * 0.3, h2 * 0.72); c.stroke();
        c.beginPath(); c.moveTo(w2 * 0.7, h2 * 0.72); c.quadraticCurveTo(w2 * 0.79, h2 * 0.8, w2 * 0.88, h2 * 0.72); c.stroke();
      }), 0, 0);
      for (var i = 0; i < 2; i++) {  // sweeping spotlights
        var a = Math.sin(t * 0.8 + i * 2) * 0.4, x0 = i ? w * 0.9 : w * 0.1;
        g.save(); g.translate(x0, 0); g.rotate(a + (i ? 0.3 : -0.3));
        var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,240,200,.35)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.lineTo(160, h * 1.1); g.lineTo(-160, h * 1.1); g.fill(); g.restore();
      }
      if (Math.sin(t * 7) > 0.92) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 0, w, h); }  // a camera flash now and then
    }
  };

  /* ------------------------------------------------------------------ fun frames (over the whole picture) */
  function fit(g, text, maxW, size, weight, fam) {
    var s = size;
    g.font = weight + ' ' + s + 'px ' + fam;
    while (g.measureText(text).width > maxW && s > 10) { s -= 2; g.font = weight + ' ' + s + 'px ' + fam; }
    return s;
  }
  var DISPLAY = 'Fredoka, "Nunito", system-ui, sans-serif', BODY = 'Nunito, system-ui, sans-serif';

  PB.FRAMES = {
    magazine: function (g, w, h, o) {
      var m = Math.min(w, h);
      g.fillStyle = '#e8432f'; g.textBaseline = 'top'; g.textAlign = 'center';
      var s = fit(g, 'PARTY WEEKLY', w * 0.92, m * 0.17, '700', DISPLAY);
      g.lineWidth = s * 0.08; g.strokeStyle = '#fff'; g.strokeText('PARTY WEEKLY', w / 2, h * 0.02); g.fillText('PARTY WEEKLY', w / 2, h * 0.02);
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6;
      g.font = '800 ' + Math.round(m * 0.045) + 'px ' + BODY;
      ['Exclusive: the guest', 'everyone is talking about', '', 'Inside: 12 dance moves', 'you need tonight'].forEach(function (l, i) { g.fillText(l, w * 0.04, h * 0.6 + i * m * 0.055); });
      g.shadowBlur = 0;
      g.fillStyle = '#ffc83d'; circle(g, w * 0.84, h * 0.32, m * 0.1); g.fill();
      g.fillStyle = INK; g.textAlign = 'center'; g.font = '800 ' + Math.round(m * 0.04) + 'px ' + BODY;
      g.fillText('COVER', w * 0.84, h * 0.3 - m * 0.03); g.fillText('STAR!', w * 0.84, h * 0.3 + m * 0.015);
      g.textAlign = 'right'; g.fillStyle = '#fff'; g.font = '700 ' + Math.round(m * 0.03) + 'px ' + BODY; g.fillText(o.caption || '', w * 0.96, h * 0.95);
    },
    employee: function (g, w, h, o) {
      var m = Math.min(w, h), bw = w * 0.07;
      g.fillStyle = '#c9a24b'; g.fillRect(0, 0, w, bw); g.fillRect(0, h - bw * 2.6, w, bw * 2.6); g.fillRect(0, 0, bw, h); g.fillRect(w - bw, 0, bw, h);
      g.strokeStyle = '#8a6a1f'; g.lineWidth = 3; g.strokeRect(bw, bw, w - bw * 2, h - bw * 3.6);
      g.fillStyle = '#3b2a0b'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fit(g, 'EMPLOYEE OF THE MONTH', w * 0.84, m * 0.07, '700', DISPLAY);
      g.fillText('EMPLOYEE OF THE MONTH', w / 2, h - bw * 1.75);
      g.font = '700 ' + Math.round(m * 0.035) + 'px ' + BODY; g.fillText(o.caption || 'For outstanding smiling', w / 2, h - bw * 0.85);
      star(g, bw * 1.9, h - bw * 1.3, m * 0.05, m * 0.022, 5); g.fillStyle = '#fff3c2'; g.fill();
      star(g, w - bw * 1.9, h - bw * 1.3, m * 0.05, m * 0.022, 5); g.fill();
    },
    breaking: function (g, w, h, o) {
      var m = Math.min(w, h), bh = m * 0.16, y = h - bh * 1.35;
      g.fillStyle = '#e8432f'; g.fillRect(0, y, w * 0.36, bh * 0.45);
      g.fillStyle = '#fff'; g.font = '800 ' + Math.round(bh * 0.28) + 'px ' + BODY; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.fillText('BREAKING', w * 0.03, y + bh * 0.23);
      g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(0, y + bh * 0.45, w, bh * 0.6);
      g.fillStyle = INK; fit(g, 'Local guest has the best time of their life', w * 0.92, bh * 0.3, '800', BODY);
      g.fillText('Local guest has the best time of their life', w * 0.03, y + bh * 0.75);
      g.fillStyle = INK; g.fillRect(0, y + bh * 1.05, w, bh * 0.3);
      g.fillStyle = '#ffc83d'; g.font = '700 ' + Math.round(bh * 0.18) + 'px ' + BODY;
      g.fillText('LIVE  ·  ' + (o.caption || 'Photobooth News') + '  ·  More cake reported at the buffet', w * 0.03, y + bh * 1.2);
      g.fillStyle = '#e8432f'; circle(g, w * 0.92, m * 0.07, m * 0.018); g.fill();
      g.fillStyle = '#fff'; g.font = '800 ' + Math.round(m * 0.035) + 'px ' + BODY; g.textAlign = 'right'; g.fillText('LIVE', w * 0.89, m * 0.07);
    },
    wanted: function (g, w, h, o) {
      var m = Math.min(w, h), b = w * 0.06;
      g.fillStyle = '#e9d3a2'; g.fillRect(0, 0, w, h * 0.2); g.fillRect(0, h * 0.8, w, h * 0.2); g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h);
      g.fillStyle = '#4a2c12'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fit(g, 'WANTED', w * 0.8, h * 0.15, '700', DISPLAY); g.fillText('WANTED', w / 2, h * 0.1);
      g.font = '800 ' + Math.round(m * 0.05) + 'px ' + BODY; g.fillText('ON THE DANCE FLOOR', w / 2, h * 0.86);
      g.font = '700 ' + Math.round(m * 0.035) + 'px ' + BODY; g.fillText('Reward: one slice of cake', w / 2, h * 0.93);
      g.strokeStyle = '#4a2c12'; g.lineWidth = 3; g.strokeRect(b, h * 0.2, w - b * 2, h * 0.6);
    },
    award: function (g, w, h, o) {
      var m = Math.min(w, h);
      g.fillStyle = 'rgba(27,27,47,.55)'; g.fillRect(0, h * 0.78, w, h * 0.22);
      g.save(); g.translate(w * 0.86, h * 0.2);
      for (var i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = i % 2 ? '#e8432f' : '#ffc83d'; g.beginPath(); g.moveTo(0, 0); g.lineTo(m * 0.02, m * 0.13); g.lineTo(-m * 0.02, m * 0.13); g.fill(); }
      circle(g, 0, 0, m * 0.09); g.fillStyle = '#ffc83d'; g.fill(); g.strokeStyle = '#c99a12'; g.lineWidth = 4; g.stroke();
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 ' + Math.round(m * 0.05) + 'px ' + BODY; g.fillText('#1', 0, 0);
      g.restore();
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      var lines = ['BEST DRESSED', 'BEST SMILE', 'BEST DANCER', 'BEST HUGGER'], pick = lines[(o.seed || 0) % lines.length];
      fit(g, pick, w * 0.85, m * 0.085, '700', DISPLAY); g.fillText(pick, w / 2, h * 0.86);
      g.font = '700 ' + Math.round(m * 0.03) + 'px ' + BODY; g.fillText(o.caption || 'Photobooth Awards', w / 2, h * 0.95);
    }
  };

  PB.QUOTES = ['Is it cake time yet?', 'I came for the snacks', 'Best. Party. Ever.', 'Dance floor, here I come!', 'Who let me in here?',
    'Ten out of ten, would party again', 'Did someone say dessert?', 'This is my good side', 'Nailed it.', 'Brb, dancing',
    'Cheers to us!', 'Mondays could never', 'Photo or it didn\'t happen', 'I\'m kind of a big deal', 'Smile! It\'s free',
    'Plot twist: I can dance', 'Save me a slice!', 'Officially the fun table', 'Is the DJ taking requests?', 'Hello, gorgeous people!'];

  /* a speech bubble above a head (canvas pixels) */
  PB.bubble = function (g, f, text, t) {
    var m = f.w, fs = Math.max(14, m * 0.17);
    g.font = '800 ' + fs + 'px ' + BODY;
    var tw = g.measureText(text).width, pad = fs * 0.6, bw = tw + pad * 2, bh = fs * 2;
    var x = f.top.x + m * 0.35, y = f.top.y - m * 0.55 - bh + Math.sin(t * 2) * 3;
    x = Math.max(6, Math.min(g.canvas.width - bw - 6, x));
    y = Math.max(6, y);
    rrect(g, x, y, bw, bh, bh / 2.2); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(2, fs * 0.12); g.stroke();
    g.beginPath(); g.moveTo(x + bw * 0.22, y + bh - 1); g.lineTo(f.top.x + m * 0.1, f.top.y - m * 0.1); g.lineTo(x + bw * 0.36, y + bh - 1); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.stroke();
    g.fillRect(x + bw * 0.22 + 2, y + bh - g.lineWidth * 1.5, bw * 0.14 - 4, g.lineWidth * 2);
    g.fillStyle = INK; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(text, x + pad, y + bh / 2 + 1);
  };

  PB.drawStar = star;
  PB.drawHeart = heart;
  PB.roundRect = rrect;
})();
