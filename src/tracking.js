/* Head tracking with MediaPipe Face Landmarker. Returns nose tip positions in mirrored video coordinates (0..1). */
(function (root) {
  const VISION_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
  const SMOOTH = 0.5;      // weight of the new reading
  const HOLD_MS = 400;     // keep a lost face this long before reporting null
  const MIN_FACE = 0.04;   // ignore very small faces far in the background

  let landmarker = null;
  let video = null;
  let lastVideoTime = -1;
  let sides = [null, null];
  let seenAt = [0, 0];
  let ready = false;

  async function startCamera(videoEl) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('This browser cannot use the camera. Please use Google Chrome.');
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720, facingMode: 'user' }, audio: false });
    } catch (e) {
      throw new Error('Camera is blocked or not found. Allow camera access in Chrome, or play with the keyboard.');
    }
    videoEl.srcObject = stream;
    await videoEl.play();
    video = videoEl;
  }

  async function loadModel() {
    let vision;
    try {
      vision = await import(VISION_URL + '/vision_bundle.mjs');
    } catch (e) {
      throw new Error('Could not load face tracking. Check the internet connection, or play with the keyboard.');
    }
    const fileset = await vision.FilesetResolver.forVisionTasks(VISION_URL + '/wasm');
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO', numFaces: 5,   // extra faces so bystanders cannot push a player out
    });
    try {
      landmarker = await vision.FaceLandmarker.createFromOptions(fileset, opts('GPU'));
    } catch (e) {
      try { landmarker = await vision.FaceLandmarker.createFromOptions(fileset, opts('CPU')); }
      catch (e2) { throw new Error('Could not start face tracking on this computer. Please play with the keyboard.'); }
    }
  }

  async function start(videoEl) {
    if (ready && video === videoEl) return;
    await startCamera(videoEl);
    if (!landmarker) await loadModel();
    ready = true;
  }

  function read(now) {
    if (!ready || !video || video.readyState < 2) return [null, null];
    if (video.currentTime !== lastVideoTime) {
      lastVideoTime = video.currentTime;
      let res;
      try { res = landmarker.detectForVideo(video, now); } catch (e) { return sides.slice(); }
      const pts = (res.faceLandmarks || []).map(lm => {
        let minX = 1, maxX = 0;
        for (const p of lm) { if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; }
        return { x: 1 - lm[1].x, y: lm[1].y, s: maxX - minX };   // s = face width, larger means nearer
      }).filter(p => p.s >= MIN_FACE);
      const assigned = root.VH.assignFaces(pts);
      assigned.forEach((p, i) => {
        if (p) {
          seenAt[i] = now;
          sides[i] = sides[i]
            ? { x: sides[i].x + (p.x - sides[i].x) * SMOOTH, y: sides[i].y + (p.y - sides[i].y) * SMOOTH }
            : { x: p.x, y: p.y };
        } else if (now - seenAt[i] > HOLD_MS) {
          sides[i] = null;
        }
      });
    }
    return sides.slice();
  }

  root.VH = root.VH || {};
  root.VH.tracking = { start, read, isReady: () => ready, video: () => video };
})(window);
