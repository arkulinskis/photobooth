/* pb-ml.js: on-device face tracking and person cut-out (MediaPipe Tasks Vision, Apache 2.0).
   Nothing is sent anywhere: the library and the two model files are downloaded once from jsDelivr / Google's model
   storage, then every frame is read inside the browser. Loaded only when an effect needs it.
     PB.ml.want({face, seg})       start loading what is needed (returns a Promise)
     PB.ml.run(canvas, need, t, outW, outH) -> {faces: [face...], mask: canvas|null}   faces in outW x outH pixels
     PB.ml.status()                'off' | 'loading' | 'ready' | 'failed' */
(function () {
  'use strict';
  var PB = window.PB = window.PB || {};
  var MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  var FACE_MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  var SEG_MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
  var lib = null, faceP = null, segP = null, face = null, seg = null, st = { face: 'off', seg: 'off' };
  var maskCv = null, maskCtx = null, lastT = -1;

  function vision() {
    if (!lib) {
      lib = import(MP + '/vision_bundle.mjs').then(function (V) {
        return V.FilesetResolver.forVisionTasks(MP + '/wasm').then(function (files) { return { V: V, files: files }; });
      });
      lib.catch(function () { lib = null; });
    }
    return lib;
  }

  function loadFace() {
    if (faceP) return faceP;
    st.face = 'loading';
    faceP = vision().then(function (L) {
      function make(delegate) {
        return L.V.FaceLandmarker.createFromOptions(L.files, {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: delegate }, runningMode: 'VIDEO', numFaces: 4,
          outputFaceBlendshapes: true, minFaceDetectionConfidence: 0.45, minFacePresenceConfidence: 0.45, minTrackingConfidence: 0.45 });
      }
      return make('GPU').catch(function () { return make('CPU'); });
    }).then(function (f) { face = f; st.face = 'ready'; return f; }, function (e) { st.face = 'failed'; faceP = null; throw e; });
    return faceP;
  }

  function loadSeg() {
    if (segP) return segP;
    st.seg = 'loading';
    segP = vision().then(function (L) {
      function make(delegate) {
        return L.V.ImageSegmenter.createFromOptions(L.files, {
          baseOptions: { modelAssetPath: SEG_MODEL, delegate: delegate }, runningMode: 'VIDEO',
          outputCategoryMask: false, outputConfidenceMasks: true });
      }
      return make('GPU').catch(function () { return make('CPU'); });
    }).then(function (s) { seg = s; st.seg = 'ready'; return s; }, function (e) { st.seg = 'failed'; segP = null; throw e; });
    return segP;
  }

  function P(lm, i, w, h) { return { x: lm[i].x * w, y: lm[i].y * h }; }
  function mid(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  /* one face, in the canvas's pixels: centre, width, angle, head top, eyes, nose, mouth, chin, expression,
     and L = the same points in the face's own frame (origin at the head top, x along the eyes, face width = 100) */
  function faceInfo(lm, shapes, w, h) {
    var e1 = mid(P(lm, 33, w, h), P(lm, 133, w, h)), e2 = mid(P(lm, 263, w, h), P(lm, 362, w, h));
    var eyeL = e1.x < e2.x ? e1 : e2, eyeR = e1.x < e2.x ? e2 : e1;
    var cheekA = P(lm, 234, w, h), cheekB = P(lm, 454, w, h), brow = P(lm, 10, w, h), chin = P(lm, 152, w, h);
    var nose = P(lm, 1, w, h), mouth = mid(P(lm, 13, w, h), P(lm, 14, w, h));
    var fw = dist(cheekA, cheekB), angle = Math.atan2(eyeR.y - eyeL.y, eyeR.x - eyeL.x);
    var up = { x: brow.x - chin.x, y: brow.y - chin.y }, fh = Math.hypot(up.x, up.y);
    var top = { x: brow.x + up.x * 0.22, y: brow.y + up.y * 0.22 };
    var cx = (cheekA.x + cheekB.x) / 2, cy = (brow.y + chin.y) / 2;
    var bs = {};
    if (shapes && shapes.categories) shapes.categories.forEach(function (c) { bs[c.categoryName] = c.score; });
    var cos = Math.cos(-angle), sin = Math.sin(-angle), k = 100 / Math.max(fw, 1);
    function L(p) { var dx = p.x - top.x, dy = p.y - top.y; return { x: (dx * cos - dy * sin) * k, y: (dx * sin + dy * cos) * k }; }
    var smile = ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) / 2;
    return {
      cx: cx, cy: cy, w: fw, h: fh, angle: angle, top: top, eyeL: eyeL, eyeR: eyeR, nose: nose, mouth: mouth, chin: chin, brow: brow,
      jaw: bs.jawOpen || 0, smile: smile, blinkL: bs.eyeBlinkLeft || 0, blinkR: bs.eyeBlinkRight || 0, browUp: bs.browInnerUp || 0,
      L: { eyeL: L(eyeL), eyeR: L(eyeR), nose: L(nose), mouth: L(mouth), chin: L(chin), brow: L(brow) }
    };
  }

  PB.ml = {
    status: function (kind) { return st[kind || 'face']; },
    want: function (need) {
      var ps = [];
      if (need && need.face) ps.push(loadFace());
      if (need && need.seg) ps.push(loadSeg());
      return Promise.all(ps);
    },
    /* canvas = the camera picture as it is shown (mirrored, cropped); returns faces in that canvas's pixels */
    run: function (cv, need, t, outW, outH) {
      var out = { faces: [], mask: null };
      outW = outW || cv.width; outH = outH || cv.height;
      if (t <= lastT) t = lastT + 1;
      lastT = t;
      if (need.face && face) {
        try {
          var r = face.detectForVideo(cv, t);
          (r.faceLandmarks || []).forEach(function (lm, i) {
            out.faces.push(faceInfo(lm, r.faceBlendshapes && r.faceBlendshapes[i], outW, outH));
          });
          out.faces.sort(function (a, b) { return a.cx - b.cx; });
        } catch (e) { /* a dropped frame: keep going with no faces this frame */ }
      }
      if (need.seg && seg) {
        try {
          var res = seg.segmentForVideo(cv, t), m = res.confidenceMasks && res.confidenceMasks[0];
          if (m) {
            var mw = m.width, mh = m.height, f = m.getAsFloat32Array();
            if (!maskCv || maskCv.width !== mw || maskCv.height !== mh) {
              maskCv = document.createElement('canvas'); maskCv.width = mw; maskCv.height = mh; maskCtx = maskCv.getContext('2d');
            }
            var im = maskCtx.createImageData(mw, mh), d = im.data;
            for (var i = 0, p = 3; i < f.length; i++, p += 4) {
              var a = (f[i] - 0.35) / 0.4; d[p] = a <= 0 ? 0 : a >= 1 ? 255 : a * 255;
            }
            maskCtx.putImageData(im, 0, 0);
            out.mask = maskCv;
            m.close && m.close();
          }
          res.close && res.close();
        } catch (e) { /* no mask this frame */ }
      }
      return out;
    }
  };
})();
