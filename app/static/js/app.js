const $ = (id) => document.getElementById(id);
const EMOTIONS = ["happy", "neutral", "surprise", "sad", "angry", "fear", "disgust"];
const title = (s) => s[0].toUpperCase() + s.slice(1);

/* ============ Drawn face ============
   Each expression is one set of numbers. The face shown is their average,
   weighted by the model's scores.
   bi, bo, bc: inner brow, outer brow, brow arch   eo, lid, sl: eye opening, raised lower lid, eyelid curve
   pu: pupil size   mw, mc, mu, ml, mk: mouth width, corners, upper lip, lower lip, roundness
   te: teeth   wr: wrinkled nose */
const SHAPES = {
  idle:     { bi: 10,  bo: 14,  bc: -14, eo: 0,    lid: 0,   sl: 46, pu: 0,   mw: 90,  mc: 0,   mu: 4,   ml: 8,   mk: .5,  te: 0,  wr: 0 },
  neutral:  { bi: 0,   bo: 0,   bc: -18, eo: .95,  lid: 0,   sl: 0,  pu: 1,   mw: 135, mc: 0,   mu: 0,   ml: 4,   mk: .5,  te: 0,  wr: 0 },
  happy:    { bi: -24, bo: -12, bc: -46, eo: 1,    lid: 1.05, sl: 0,  pu: 1.1, mw: 215, mc: -62, mu: 4,   ml: 118, mk: .72, te: 44, wr: 0 },
  surprise: { bi: -72, bo: -62, bc: -58, eo: 1.4,  lid: 0,   sl: 0,  pu: .7,  mw: 82,  mc: 20,  mu: -72, ml: 112, mk: 1,   te: 0,  wr: 0 },
  sad:      { bi: -58, bo: 44,  bc: -6,  eo: .72,  lid: 0,   sl: 12, pu: 1.1, mw: 135, mc: 52,  mu: -16, ml: -8,  mk: .5,  te: 0,  wr: 0 },
  angry:    { bi: 66,  bo: -44, bc: 6,   eo: .66,  lid: .15, sl: 0,  pu: .8,  mw: 160, mc: 40,  mu: -24, ml: 44,  mk: .8,  te: 70, wr: .4 },
  fear:     { bi: -80, bo: -6,  bc: -14, eo: 1.3,  lid: 0,   sl: 0,  pu: .5,  mw: 165, mc: 48,  mu: -22, ml: 56,  mk: .75, te: 26, wr: 0 },
  disgust:  { bi: 44,  bo: 6,   bc: -4,  eo: .55,  lid: .5,  sl: 0,  pu: .9,  mw: 140, mc: 44,  mu: -44, ml: -6,  mk: .6,  te: 0,  wr: 1 },
};
const still = matchMedia("(prefers-reduced-motion: reduce)");
let now = { ...SHAPES.idle }, goal = now, raf = 0;

function blend(scores) {
  const sum = EMOTIONS.reduce((s, e) => s + scores[e], 0) || 1, out = {};
  for (const k in SHAPES.idle) out[k] = EMOTIONS.reduce((s, e) => s + SHAPES[e][k] * scores[e], 0) / sum;
  return out;
}

function draw(s) {
  const eye = (x) => `M${x - 112} 260Q${x} ${260 - 150 * s.eo + s.sl} ${x + 112} 260Q${x} ${260 + 150 * s.eo * (1 - 1.35 * s.lid) + s.sl} ${x - 112} 260Z`;
  const lip = (mid) => (mid - .25 * s.mc) / .75 + 610;
  const c = 610 + s.mc, k = s.mw * s.mk;
  const mouth = `M${500 - s.mw} ${c}C${500 - k} ${lip(s.mu)} ${500 + k} ${lip(s.mu)} ${500 + s.mw} ${c}C${500 + k} ${lip(s.ml)} ${500 - k} ${lip(s.ml)} ${500 - s.mw} ${c}Z`;
  const brow = (x, d) => `M${x + d * 105} ${132 + s.bi}Q${x} ${132 + (s.bi + s.bo) / 2 + s.bc * 1.6} ${x - d * 120} ${132 + s.bo}`;
  $("eye-l").setAttribute("d", eye(270));
  $("eye-r").setAttribute("d", eye(730));
  $("brow-l").setAttribute("d", brow(270, 1));
  $("brow-r").setAttribute("d", brow(730, -1));
  for (const p of ["pupil-l", "pupil-r"]) {
    $(p).setAttribute("cy", 260 - 34 * s.eo * s.lid);
    $(p).setAttribute("r", 50 * s.pu);
  }
  $("mouth").setAttribute("d", mouth);
  $("mouth-clip").setAttribute("d", mouth);
  $("teeth").setAttribute("y", 610 + Math.min(s.mu, s.mc) - 4);
  $("teeth").setAttribute("height", Math.max(0, s.te * (1 + Math.abs(s.mu - s.mc) / 50) - 10));
  $("wrinkle").style.opacity = Math.max(0, s.wr * 1.2 - .2);
}

function moveTo(shape) {
  goal = shape;
  if (still.matches) { now = { ...goal }; draw(now); return; }
  if (!raf) raf = requestAnimationFrame(step);
}
function step() {
  let far = 0;
  for (const k in goal) { const d = goal[k] - now[k]; now[k] += d * .18; far = Math.max(far, Math.abs(d) / (Math.abs(goal[k]) + 1)); }
  if (far < .004) { now = { ...goal }; raf = 0; } else raf = requestAnimationFrame(step);
  draw(now);
}

/* ============ Reading ============ */
$("scores").innerHTML = EMOTIONS.map((e) => `<li data-e="${e}"><div><span>${title(e)}</span><b>0%</b></div><i></i></li>`).join("");

function setText(id, text) { if ($(id).textContent !== text) $(id).textContent = text; }

function showReading(face, count = 1) {
  document.body.dataset.emotion = face ? face.emotion : "idle";
  setText("word", face ? title(face.emotion) : "Waiting");
  setText("sure", face ? `${Math.round(face.confidence * 100)}% sure${count > 1 ? `, largest of ${count} faces` : ""}` : "for a face");
  for (const li of $("scores").children) {
    const v = Math.round((face ? face.probabilities[li.dataset.e] : 0) * 100);
    li.querySelector("b").textContent = `${v}%`;
    li.querySelector("i").style.setProperty("--v", `${v}%`);
    li.className = face && li.dataset.e === face.emotion ? "top" : "";
  }
  moveTo(face ? blend(face.probabilities) : SHAPES.idle);
}

/* ============ Notices ============ */
let mode = "", problem = "";
function notice() {
  const text = problem || { demo: "Demo mode: best_model.keras was not found, so these scores are random.", offline: "The server is not answering. Start it with uvicorn, then try again." }[mode] || "";
  setText("notice", text);
  $("notice").hidden = !text;
}
function say(text) { problem = text; notice(); }

async function checkStatus() {
  try {
    const r = await fetch("/api/status");
    if (!r.ok) throw new Error(r.status);
    mode = (await r.json()).models_available.cnn ? "live" : "demo";
  } catch { mode = "offline"; }
  notice();
}

/* ============ Camera and photo ============ */
const video = $("video"), photo = $("photo"), stage = $("stage"), frame = $("frame");
let stream = null, timer = 0, busy = false, turn = 0;   // turn: answers to an older picture are dropped
let size = [4, 3];

function fit() {
  const [w, h] = size, k = Math.min(stage.clientWidth / w, stage.clientHeight / h);
  frame.style.width = `${w * k}px`;
  frame.style.height = `${h * k}px`;
}
addEventListener("resize", fit);

function show(what) {
  video.hidden = what !== "video";
  photo.hidden = what !== "photo";
  frame.hidden = !what;
  $("hint").hidden = !!what;
  $("btn-camera").textContent = what === "video" ? "Stop camera" : "Start camera";
  $("btn-snapshot").hidden = what !== "video";
  $("btn-sample").hidden = !!what;
  $("boxes").innerHTML = "";
}

function toJpeg(source, w, h, mirror) {
  const k = Math.min(1, 1280 / Math.max(w, h)), c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
  if (mirror) { x.translate(c.width, 0); x.scale(-1, 1); }
  x.drawImage(source, 0, 0, c.width, c.height);
  return { url: c.toDataURL("image/jpeg", .85), w: c.width, h: c.height };
}

async function read(shot, mirror) {
  const mine = turn;
  const r = await fetch("/api/predict", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: shot.url, model_type: "cnn" }) });
  if (!r.ok) throw new Error(r.status);
  const data = await r.json();
  if (mine !== turn) return;
  // Largest face first; tiny boxes next to a large face are nearly always false detections.
  const found = data.detections.sort((a, b) => b.box[2] - a.box[2]);
  const faces = found.filter((f) => f.box[2] > found[0].box[2] * .15);
  $("boxes").innerHTML = faces.map((f, i) => {
    const [x, y, w, h] = f.box, left = mirror ? shot.w - x - w : x;
    return `<div class="box${i ? "" : " read"}${y / shot.h < .12 ? " low" : ""}" style="left:${left / shot.w * 100}%;top:${y / shot.h * 100}%;width:${w / shot.w * 100}%;height:${h / shot.h * 100}%"><span>${title(f.emotion)} ${Math.round(f.confidence * 100)}%</span></div>`;
  }).join("");
  showReading(faces[0], faces.length);
  say(faces.length || !photo.src || photo.hidden ? "" : "No face found. Try a photo where the face looks at the camera.");
}

async function startCamera() {
  say("");
  const mine = ++turn;
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" }, audio: false });
    if (mine !== turn) { s.getTracks().forEach((t) => t.stop()); return; }
    stream = s;
  } catch {
    say("The camera could not start. Allow camera access for this page, or choose a photo.");
    return;
  }
  video.srcObject = stream;
  showReading(null);
  show("video");
  timer = setInterval(async () => {
    if (busy || !video.videoWidth) return;
    if (size[0] !== video.videoWidth || size[1] !== video.videoHeight) { size = [video.videoWidth, video.videoHeight]; fit(); }
    busy = true;
    try { await read(toJpeg(video, ...size), true); } catch { checkStatus(); } finally { busy = false; }
  }, 250);
}

/* The last reading stays on screen after the camera stops. */
function stopCamera() {
  turn++;
  clearInterval(timer);
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  show(null);
}

async function openPhoto(src) {
  if (stream) stopCamera();
  const mine = ++turn;
  say("");
  photo.src = src;
  try { await photo.decode(); } catch { if (mine === turn) { show(null); say("That file could not be opened as an image."); } return; }
  if (mine !== turn) return;
  size = [photo.naturalWidth, photo.naturalHeight];
  showReading(null);
  show("photo");
  fit();
  try { await read(toJpeg(photo, ...size), false); } catch { if (mine === turn) { say("The photo could not be read. Check that the server is running."); checkStatus(); } }
}
function openFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) { say("That file is not an image."); return; }
  const r = new FileReader();
  r.onload = () => openPhoto(r.result);
  r.readAsDataURL(file);
}

$("btn-camera").onclick = () => (stream ? stopCamera() : startCamera());
$("btn-snapshot").onclick = () => openPhoto(toJpeg(video, ...size, true).url);
$("btn-photo").onclick = () => $("file").click();
$("btn-sample").onclick = () => openPhoto("test_face_happy.png");
$("file").onchange = (e) => { openFile(e.target.files[0]); e.target.value = ""; };
stage.ondragover = (e) => { e.preventDefault(); stage.classList.add("over"); };
stage.ondragleave = () => stage.classList.remove("over");
stage.ondrop = (e) => { e.preventDefault(); stage.classList.remove("over"); openFile(e.dataTransfer.files[0]); };

draw(now);
checkStatus();
setInterval(checkStatus, 5000);
