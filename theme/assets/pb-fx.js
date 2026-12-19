/* pb-fx.js: picture effects drawn by the graphics card (WebGL 1, one small fragment shader each).
   PB.fx.make(w, h)            -> renderer {canvas, has(id), draw(source, id, faces, time)} or null without WebGL
   PB.FX_SHADERS[id]           the shader body: `vec2 q` = where to read the picture (pixels), `col` = the colour out
   Faces arrive as uniforms in pixels (up to 4): uFace = (centre x, centre y, width, angle), uEye = (left x, y, right x, y),
   uFeat = (nose x, y, chin x, y). Without a face the face effects leave the picture as it is. */
(function () {
  'use strict';
  var PB = window.PB = window.PB || {};

  var HEAD = [
    'precision highp float;',
    'varying vec2 vUv;',
    'uniform sampler2D uTex; uniform vec2 uRes; uniform float uTime; uniform float uN;',
    'uniform vec4 uFace[4]; uniform vec4 uEye[4]; uniform vec4 uFeat[4];',
    'vec4 tex(vec2 px) { return texture2D(uTex, clamp(px / uRes, vec2(0.0), vec2(1.0))); }',
    'float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }',
    'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    // magnify (s > 0) or shrink (s < 0) everything within r of c
    'vec2 bulge(vec2 p, vec2 c, float r, float s) { vec2 d = p - c; float l = length(d); if (l >= r || r <= 0.0) return p;',
    '  float k = l / r; return c + d * (1.0 - s * (1.0 - k) * (1.0 - k)); }',
    'vec2 swirl(vec2 p, vec2 c, float r, float a) { vec2 d = p - c; float l = length(d); if (l >= r) return p;',
    '  float k = 1.0 - l / r; float t = a * k * k; float cs = cos(t), sn = sin(t); return c + vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs); }',
    'float edge(vec2 p) { float s = 1.5;',
    '  float tl = lum(tex(p + vec2(-s, -s)).rgb), t = lum(tex(p + vec2(0, -s)).rgb), tr = lum(tex(p + vec2(s, -s)).rgb);',
    '  float l = lum(tex(p + vec2(-s, 0)).rgb), r = lum(tex(p + vec2(s, 0)).rgb);',
    '  float bl = lum(tex(p + vec2(-s, s)).rgb), b = lum(tex(p + vec2(0, s)).rgb), br = lum(tex(p + vec2(s, s)).rgb);',
    '  float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br; float gy = -tl - 2.0 * t - tr + bl + 2.0 * b + br; return length(vec2(gx, gy)); }',
    'void main() {',
    '  vec2 p = vUv * uRes; vec2 c = uRes * 0.5; float m = min(uRes.x, uRes.y); vec2 q = p; vec4 col = vec4(0.0); bool done = false;'
  ].join('\n');
  var TAIL = '\n  if (!done) col = tex(q);\n  gl_FragColor = vec4(col.rgb, 1.0);\n}';

  // a loop over the faces; BODY sees vec4 f (face), e (eyes), n (features)
  function faces(body) {
    return 'for (int i = 0; i < 4; i++) { if (float(i) >= uN) break; vec4 f = uFace[i]; vec4 e = uEye[i]; vec4 n = uFeat[i];\n' + body + '\n}';
  }

  var S = PB.FX_SHADERS = {
    // ---- funhouse mirrors
    tall: 'q = vec2(c.x + (p.x - c.x) * 1.35, c.y + (p.y - c.y) * 0.7);',
    wide: 'q = vec2(c.x + (p.x - c.x) * 0.55, c.y + (p.y - c.y) * 1.08);',
    hourglass: 'float k = abs(p.y - c.y) / uRes.y; q = vec2(c.x + (p.x - c.x) * (0.55 + 1.3 * k), p.y);',
    wavy: 'q = vec2(p.x + m * 0.035 * sin(p.y / m * 14.0 + uTime * 2.6), p.y + m * 0.02 * sin(p.x / m * 10.0 + uTime * 2.0));',
    swirl: 'q = swirl(p, c, m * 0.62, 3.2 + 0.4 * sin(uTime));',
    bulge: 'q = bulge(p, c, m * 0.58, 0.62);',
    pinch: 'q = bulge(p, c, m * 0.6, -0.9);',
    fisheye: 'vec2 d = (p - c) / (m * 0.75); float r = length(d); q = c + d * (0.55 + 0.45 * r * r) * m * 0.75;',
    twin: 'q = vec2(p.x < c.x ? p.x : uRes.x - p.x, p.y);',
    kaleido: 'vec2 d = p - c; float a = atan(d.y, d.x) + uTime * 0.15; float seg = 6.2831853 / 6.0; a = mod(a, seg); a = abs(a - seg * 0.5);' +
      ' float r = length(d); q = c + vec2(cos(a), sin(a)) * r;',
    ripple: 'vec2 d = p - c; float r = length(d); q = p + normalize(d + 0.0001) * sin(r / m * 40.0 - uTime * 5.0) * m * 0.012;',
    planet: 'vec2 d = (p - c) / m; float r = length(d) * 2.0; float a = atan(d.x, -d.y) / 6.2831853 + 0.5;' +
      ' q = vec2(a * uRes.x, uRes.y * (1.0 - clamp(pow(r, 0.85), 0.0, 1.0)));',

    // ---- face fun (needs faces)
    bigeyes: faces('float r = distance(e.xy, e.zw) * 0.62; q = bulge(q, e.xy, r, 0.62); q = bulge(q, e.zw, r, 0.62);'),
    tinyeyes: faces('float r = distance(e.xy, e.zw) * 0.5; q = bulge(q, e.xy, r, -0.8); q = bulge(q, e.zw, r, -0.8);'),
    bobble: faces('vec2 fc = vec2(f.x, f.y - f.z * 0.08); q = bulge(q, fc, f.z * 1.25, 0.5);'),
    tinyface: faces('q = bulge(q, f.xy, f.z * 1.0, -0.85);'),
    bignose: faces('q = bulge(q, n.xy, f.z * 0.42, 0.7);'),
    alien: faces('float r = distance(e.xy, e.zw) * 0.7; q = bulge(q, e.xy, r, 0.7); q = bulge(q, e.zw, r, 0.7);' +
      ' q = bulge(q, n.zw, f.z * 0.6, -0.9);'),
    longface: faces('vec2 d = q - f.xy; float r = f.z * 1.3; float l = length(d / vec2(1.0, 1.4)); if (l < r) { float k = 1.0 - l / r; q.y = f.y + d.y * (1.0 - 0.45 * k * k); }'),
    squishface: faces('vec2 d = q - f.xy; float r = f.z * 1.2; float l = length(d); if (l < r) { float k = 1.0 - l / r; q.y = f.y + d.y * (1.0 + 0.6 * k * k); q.x = f.x + d.x * (1.0 - 0.35 * k * k); }'),

    // ---- styles
    comic: 'vec3 t = tex(p).rgb; vec3 post = floor(t * 4.0 + 0.5) / 4.0; float l = lum(t);' +
      ' vec2 g = mod(p, 6.0) - 3.0; float dot1 = step(length(g), (1.0 - l) * 3.2);' +
      ' vec3 c2 = mix(post * 1.12, post * 0.7, dot1 * 0.6); float e = smoothstep(0.35, 0.7, edge(p));' +
      ' col = vec4(mix(c2, vec3(0.08, 0.07, 0.12), e), 1.0); done = true;',
    pixel: 'float b = max(6.0, floor(m / 64.0)); vec2 cell = (floor(p / b) + 0.5) * b; vec3 t = tex(cell).rgb;' +
      ' t = floor(t * 5.0 + 0.5) / 5.0; col = vec4(t, 1.0); done = true;',
    vhs: 'float j = (hash(vec2(floor(uTime * 12.0), floor(p.y / 3.0))) - 0.5) * 6.0 * step(0.93, hash(vec2(floor(uTime * 6.0), floor(p.y / 40.0))));' +
      ' vec2 s = vec2(m * 0.006, 0.0); float r = tex(p + s + vec2(j, 0.0)).r, g = tex(p + vec2(j, 0.0)).g, b = tex(p - s + vec2(j, 0.0)).b;' +
      ' vec3 t = vec3(r, g, b) * (0.88 + 0.12 * sin(p.y * 1.6)); t += (hash(p + uTime) - 0.5) * 0.09; t = mix(vec3(lum(t)), t, 1.25);' +
      ' col = vec4(t * vec3(1.02, 0.98, 1.06), 1.0); done = true;',
    thermal: 'float l = lum(tex(p).rgb); vec3 a = vec3(0.05, 0.0, 0.35), b2 = vec3(0.6, 0.0, 0.6), c3 = vec3(1.0, 0.15, 0.1), d = vec3(1.0, 0.85, 0.1), e2 = vec3(1.0);' +
      ' vec3 t = l < 0.25 ? mix(a, b2, l / 0.25) : l < 0.5 ? mix(b2, c3, (l - 0.25) / 0.25) : l < 0.75 ? mix(c3, d, (l - 0.5) / 0.25) : mix(d, e2, (l - 0.75) / 0.25);' +
      ' col = vec4(t, 1.0); done = true;',
    sketch: 'float e = edge(p); float l = lum(tex(p).rgb); float hatch = step(0.5, fract((p.x + p.y) / 5.0)) * step(l, 0.45) * 0.25;' +
      ' float v = 1.0 - smoothstep(0.08, 0.5, e) * 0.85 - hatch; col = vec4(vec3(v) * vec3(0.98, 0.96, 0.92), 1.0); done = true;',
    popart: 'vec2 cell = floor(p / (uRes * 0.5)); vec2 local = mod(p, uRes * 0.5) * 2.0; float l = lum(tex(local).rgb);' +
      ' float k = cell.x + cell.y * 2.0; vec3 A = k < 0.5 ? vec3(1.0, 0.27, 0.4) : k < 1.5 ? vec3(0.15, 0.75, 0.95) : k < 2.5 ? vec3(1.0, 0.82, 0.15) : vec3(0.3, 0.85, 0.45);' +
      ' vec3 B = k < 0.5 ? vec3(0.15, 0.1, 0.45) : k < 1.5 ? vec3(0.95, 0.2, 0.5) : k < 2.5 ? vec3(0.1, 0.3, 0.75) : vec3(0.55, 0.1, 0.55);' +
      ' col = vec4(mix(B, A, smoothstep(0.32, 0.55, l)), 1.0); done = true;',
    oldfilm: 'vec3 t = tex(p).rgb; float l = lum(t); vec3 sep = vec3(l * 1.07, l * 0.9, l * 0.68); float v = 1.0 - 0.75 * pow(length((p - c) / uRes), 1.8) * 2.0;' +
      ' float g = (hash(p + floor(uTime * 18.0)) - 0.5) * 0.14; float fl = 0.95 + 0.05 * sin(uTime * 37.0);' +
      ' float sc = step(0.997, hash(vec2(floor(p.x / 2.0), floor(uTime * 9.0)))) * 0.3; col = vec4((sep + g + sc) * v * fl, 1.0); done = true;',
    noir: 'float l = lum(tex(p).rgb); l = smoothstep(0.18, 0.82, l); float v = 1.0 - 0.8 * pow(length((p - c) / uRes) * 1.25, 2.0); col = vec4(vec3(l * v), 1.0); done = true;',
    glow: 'float e = smoothstep(0.1, 0.55, edge(p)); vec3 hue = 0.5 + 0.5 * cos(6.2831 * (p.y / uRes.y + uTime * 0.2 + vec3(0.0, 0.33, 0.67)));' +
      ' vec3 base = tex(p).rgb * 0.22; col = vec4(base + hue * e * 1.3, 1.0); done = true;',
    dreamy: 'vec3 acc = vec3(0.0); for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; acc += tex(p + vec2(cos(a), sin(a)) * m * 0.012).rgb; }' +
      ' vec3 t = mix(tex(p).rgb, acc / 8.0, 0.55); t = t * 0.85 + vec3(0.12, 0.08, 0.14); col = vec4(mix(vec3(lum(t)), t, 1.15), 1.0); done = true;',
    duotone: 'float l = lum(tex(p).rgb); col = vec4(mix(vec3(0.11, 0.1, 0.3), vec3(1.0, 0.78, 0.25), smoothstep(0.1, 0.9, l)), 1.0); done = true;'
  };

  var VERT = 'attribute vec2 aPos; varying vec2 vUv; void main() { vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5); gl_Position = vec4(aPos, 0.0, 1.0); }';

  PB.fx = {
    make: function (w, h) {
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      var gl = cv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
      if (!gl) return null;
      var progs = {}, buf = gl.createBuffer(), texo = gl.createTexture();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.bindTexture(gl.TEXTURE_2D, texo);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      function shader(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { var msg = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error(msg); }
        return s;
      }
      function prog(id) {
        if (progs[id] !== undefined) return progs[id];
        try {
          var p = gl.createProgram();
          gl.attachShader(p, shader(gl.VERTEX_SHADER, VERT));
          gl.attachShader(p, shader(gl.FRAGMENT_SHADER, HEAD + '\n' + S[id] + TAIL));
          gl.linkProgram(p);
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
          var u = {};
          ['uTex', 'uRes', 'uTime', 'uN', 'uFace', 'uEye', 'uFeat'].forEach(function (n) { u[n] = gl.getUniformLocation(p, n); });
          progs[id] = { p: p, u: u, a: gl.getAttribLocation(p, 'aPos') };
        } catch (e) {
          if (window.console) console.warn('effect ' + id + ' did not compile: ' + e.message);
          progs[id] = null;
        }
        return progs[id];
      }
      var F = new Float32Array(16), E = new Float32Array(16), N = new Float32Array(16);
      return {
        canvas: cv,
        has: function (id) { return !!S[id]; },
        draw: function (src, id, fs, time) {
          var P = prog(id);
          if (!P) return false;
          if (cv.width !== src.width || cv.height !== src.height) { cv.width = src.width; cv.height = src.height; }
          gl.viewport(0, 0, cv.width, cv.height);
          gl.useProgram(P.p);
          gl.bindTexture(gl.TEXTURE_2D, texo);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
          gl.uniform1i(P.u.uTex, 0);
          gl.uniform2f(P.u.uRes, cv.width, cv.height);
          gl.uniform1f(P.u.uTime, time || 0);
          F.fill(0); E.fill(0); N.fill(0);
          var n = Math.min(4, (fs || []).length);
          for (var i = 0; i < n; i++) {
            var f = fs[i];
            F.set([f.cx, f.cy, f.w, f.angle], i * 4);
            E.set([f.eyeL.x, f.eyeL.y, f.eyeR.x, f.eyeR.y], i * 4);
            N.set([f.nose.x, f.nose.y, f.chin.x, f.chin.y], i * 4);
          }
          gl.uniform1f(P.u.uN, n);
          gl.uniform4fv(P.u.uFace, F); gl.uniform4fv(P.u.uEye, E); gl.uniform4fv(P.u.uFeat, N);
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          gl.enableVertexAttribArray(P.a);
          gl.vertexAttribPointer(P.a, 2, gl.FLOAT, false, 0, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          return true;
        }
      };
    }
  };
})();
