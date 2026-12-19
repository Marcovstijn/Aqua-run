// Runs the body model (MediaPipe pose) in its own thread, so the game keeps drawing smoothly while the model thinks.
// A classic worker on purpose: MediaPipe loads its wasm helper with importScripts, which module workers do not have.
let lm = null, MPV = null;
self.onmessage = async (e) => {
  const m = e.data;
  if (m.type === 'init') {
    try {
      self.module = { exports: {} }; self.exports = self.module.exports;   // the .cjs bundle exports through module.exports
      importScripts(m.bundle); MPV = self.module.exports;
      const fs = await MPV.FilesetResolver.forVisionTasks(m.wasm);
      const opts = d => ({ baseOptions: { modelAssetPath: m.model, delegate: d }, runningMode: 'VIDEO', numPoses: 1,
        minPoseDetectionConfidence: .4, minPosePresenceConfidence: .4, minTrackingConfidence: .4 });
      let dl = 'GPU';
      try { lm = await MPV.PoseLandmarker.createFromOptions(fs, opts('GPU')); } catch (err) { dl = 'CPU'; lm = await MPV.PoseLandmarker.createFromOptions(fs, opts('CPU')); }
      self.postMessage({ type: 'ready', dl });
    } catch (err) { self.postMessage({ type: 'error', msg: String(err && err.message || err) }); }
  } else if (m.type === 'frame') {
    let out = null;
    try { const r = lm.detectForVideo(m.bmp, m.ts); out = r.landmarks && r.landmarks[0] || null; } catch (err) { self.postMessage({ type: 'error', msg: String(err && err.message || err) }); }
    m.bmp.close();
    self.postMessage({ type: 'pose', id: m.id, lm: out });
  }
};
