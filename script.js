import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createTypographicBouquet } from './bouquet.js';

const canvas     = document.getElementById('scene');
const panel      = document.getElementById('panel');
const panelLang  = document.getElementById('panel-lang');
const panelText  = document.getElementById('panel-text');
const panelClose = document.getElementById('panel-close');
const hint       = document.getElementById('hint');
const introEl    = document.getElementById('intro');
const statusEl   = document.getElementById('status');
const errorEl    = document.getElementById('error');

let renderer, scene, camera, controls, composer;
let bouquet, quads = [], geometry, posAttr, colAttr, posArr, colArr;
let langQuadIndices, cellByIndex;
let raycaster, pointer;
let clock;

let selectedIndex = -1;
let selectedQuadList = null;

let phase = 'intro';
let introDone = false;
let tNow = 0;
let remainingQuads = 0;
let completionTime = -1;
let finaleInTime = -1;
let zoomInStartTime = -1;
let zoomStartTime = -1;

let framing = null;
const panCenter = new THREE.Vector3();
const MAX_PAN = 0.85;
const PAN_OFFSET = new THREE.Vector3();

const T_ORBIT = 2.6;
const START_ANGLE = -0.95;
const HERO_ANGLE  = 0.12;
const START_YOFF  = 0.85;
const HERO_YOFF   = 0.06;
const FINAL_YOFF  = 0.28;
const FINALE_DELAY_AFTER_DONE = 0.30;
const ZOOM_IN_DUR = 1.10;
const CLOSEUP_HOLD = 1.55;
const ZOOM_OUT_DUR = 1.90;

const tmpCenter = new THREE.Vector3();
const tmpRight  = new THREE.Vector3();
const tmpUp     = new THREE.Vector3();
const tmpQuat   = new THREE.Quaternion();
const tmpQuat2  = new THREE.Quaternion();
const AXIS_Z    = new THREE.Vector3(0, 0, 1);

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = THREE.MathUtils.lerp;

function showFatal(err) {
  if (statusEl) statusEl.style.display = 'none';
  if (errorEl) {
    errorEl.style.display = 'flex';
    errorEl.textContent = 'Bouquet failed to start.\n\n' + (err && (err.stack || err.message) || err);
  }
}

async function init() {
  console.log('[bouquet] init start');
  try {
    document.fonts.load('600 96px "Cormorant Garamond"').catch(() => {});
  } catch (e) {}

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.012);

  camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.03, 80);
  camera.position.set(0, 1.2, 6);

  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.36,
    0.32,
    0.76
  ));
  composer.addPass(new OutputPass());

  controls = new OrbitControls(camera, canvas);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.8;
  controls.zoomSpeed = 0.9;
  controls.panSpeed = 0.7;
  controls.screenSpacePanning = true;
  controls.enablePan = true;
  controls.minDistance = 0.35;
  controls.maxDistance = 18;
  controls.minPolarAngle = 0.05;
  controls.maxPolarAngle = Math.PI * 0.88;

  const aspect = window.innerWidth / window.innerHeight;
  bouquet = createTypographicBouquet({ aspect });
  console.log('[bouquet] created', bouquet.quads.length, 'quads');
  scene.add(bouquet.mesh);

  quads = bouquet.quads;
  remainingQuads = quads.length;
  geometry = bouquet.geometry;
  posAttr = geometry.attributes.position;
  colAttr = geometry.attributes.color;
  posArr = posAttr.array;
  colArr = colAttr.array;

  langQuadIndices = bouquet.langQuadIndices;
  cellByIndex = bouquet.cellByIndex;

  framing = computeFraming();
  console.log('[bouquet] framing', framing);

  hint.classList.add('is-hidden');
  introEl.classList.remove('is-visible');

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();

  let downX = 0, downY = 0, downTime = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!introDone || !e.isPrimary) return;
    downX = e.clientX; downY = e.clientY; downTime = performance.now();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!introDone || !e.isPrimary) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (performance.now() - downTime < 700 && Math.hypot(e.clientX - downX, e.clientY - downY) < 8) {
      handlePick(e.clientX, e.clientY);
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!introDone || e.pointerType === 'touch' || e.buttons !== 0) return;
    canvas.style.cursor = pickFlower(e.clientX, e.clientY) >= 0 ? 'pointer' : 'grab';
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  panelClose.addEventListener('click', deselect);
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') deselect(); });
  window.addEventListener('resize', onResize);

  clock = new THREE.Clock();
  updateConstruction(0);
  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;

  console.log('[bouquet] starting animate');
  animate();

  requestAnimationFrame(() => {
    document.body.classList.add('ready');
    if (statusEl) statusEl.classList.add('is-hidden');
    console.log('[bouquet] ready');
  });
}

function computeFraming() {
  const box = bouquet.box;
  const size = box.getSize(new THREE.Vector3());
  const center = bouquet.center;
  const halfH = size.y * 0.5 + 0.08;
  const radiusXZ = Math.max(size.x, size.z) * 0.5 + 0.08;
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const tanH = tanV * camera.aspect;
  const distV = halfH / tanV;
  const distH = radiusXZ / tanH;
  const finalDist = Math.max(distV, distH, 3.4) * 1.25;
  const flowerDist = Math.max(1.35, finalDist * 0.48);
  const startDist = finalDist * 1.12;
  return { center, flowerCenter: bouquet.flowerCenter, finalDist, flowerDist, startDist };
}

function writeQuad(qi, center, right, up, w, h, mult) {
  const q = quads[qi];
  const base = qi * 12;
  const hw = w * 0.5, hh = h * 0.5;
  const rx = right.x * hw, ry = right.y * hw, rz = right.z * hw;
  const ux = up.x * hh,    uy = up.y * hh,    uz = up.z * hh;

  posArr[base + 0] = center.x - rx - ux;
  posArr[base + 1] = center.y - ry - uy;
  posArr[base + 2] = center.z - rz - uz;
  posArr[base + 3] = center.x + rx - ux;
  posArr[base + 4] = center.y + ry - uy;
  posArr[base + 5] = center.z + rz - uz;
  posArr[base + 6] = center.x + rx + ux;
  posArr[base + 7] = center.y + ry + uy;
  posArr[base + 8] = center.z + rz + uz;
  posArr[base + 9]  = center.x - rx + ux;
  posArr[base + 10] = center.y - ry + uy;
  posArr[base + 11] = center.z - rz + uz;

  const r = q.r * mult, g = q.g * mult, b = q.b * mult;
  for (let i = 0; i < 4; i++) {
    const o = base + i * 3;
    colArr[o] = r; colArr[o + 1] = g; colArr[o + 2] = b;
  }
}

function cubicBezier(out, p0, p1, p2, p3, t) {
  const it = 1 - t;
  const b0 = it * it * it, b1 = 3 * it * it * t, b2 = 3 * it * t * t, b3 = t * t * t;
  out.x = p0.x * b0 + p1.x * b1 + p2.x * b2 + p3.x * b3;
  out.y = p0.y * b0 + p1.y * b1 + p2.y * b2 + p3.y * b3;
  out.z = p0.z * b0 + p1.z * b1 + p2.z * b2 + p3.z * b3;
}

function updateConstruction(t) {
  let changed = false;
  for (let qi = 0; qi < quads.length; qi++) {
    const q = quads[qi];
    if (q.done) continue;

    const apRaw = (t - q.appearDelay) / q.appearDur;
    if (apRaw <= 0) {
      if (!q.initHidden) {
        writeQuad(qi, q.startCenter, q.startRight, q.startUp, 0, 0, 0);
        q.initHidden = true;
        changed = true;
      }
      continue;
    }

    const ap = easeOutCubic(clamp01(apRaw));
    const tpRaw = (t - q.delay) / q.duration;
    const tp = tpRaw <= 0 ? 0 : easeInOutCubic(clamp01(tpRaw));

    if (ap >= 1 && tp >= 1) {
      writeQuad(qi, q.finalCenter, q.finalRight, q.finalUp, q.finalW, q.finalH, 1);
      q.done = true;
      remainingQuads--;
      changed = true;
      continue;
    }

    const scaleT = lerp(q.startScale, 1, tp);
    const w = q.finalW * ap * scaleT;
    const h = q.finalH * ap * scaleT;

    let center, right, up;
    if (tp <= 0) {
      center = q.startCenter;
      const wob = 0.16 * Math.sin(t * 0.9 + q.wobblePhase);
      tmpQuat2.setFromAxisAngle(AXIS_Z, wob);
      tmpQuat.copy(q.startQuat).multiply(tmpQuat2);
      tmpRight.set(1, 0, 0).applyQuaternion(tmpQuat);
      tmpUp.set(0, 1, 0).applyQuaternion(tmpQuat);
      right = tmpRight; up = tmpUp;
    } else {
      cubicBezier(tmpCenter, q.startCenter, q.ctrl1, q.ctrl2, q.finalCenter, tp);
      tmpQuat.slerpQuaternions(q.startQuat, q.finalQuat, tp);
      tmpRight.set(1, 0, 0).applyQuaternion(tmpQuat);
      tmpUp.set(0, 1, 0).applyQuaternion(tmpQuat);
      center = tmpCenter; right = tmpRight; up = tmpUp;
    }

    writeQuad(qi, center, right, up, w, h, ap);
    changed = true;
  }
  if (changed) {
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
  }
}

function updateIntroCamera(t) {
  const fr = framing;
  const c = fr.center;
  const k = easeInOutCubic(clamp01(Math.min(t, T_ORBIT) / T_ORBIT));
  let target = c;
  let radius = lerp(fr.startDist, fr.finalDist, k);
  let angle  = lerp(START_ANGLE, HERO_ANGLE, k);
  let yOff   = lerp(START_YOFF, FINAL_YOFF, k);

  if (phase === 'zoomin') {
    const zoomK = easeInOutCubic(clamp01((t - zoomInStartTime) / ZOOM_IN_DUR));
    target = c.clone().lerp(fr.flowerCenter, zoomK);
    radius = lerp(fr.finalDist, fr.flowerDist, zoomK);
    yOff = lerp(FINAL_YOFF, HERO_YOFF, zoomK);
    angle = HERO_ANGLE;
  } else if (phase === 'closeup') {
    target = fr.flowerCenter;
    radius = fr.flowerDist;
    yOff = HERO_YOFF;
    angle = HERO_ANGLE;
  } else if (phase === 'zoomout') {
    const zk = easeInOutCubic(clamp01((t - zoomStartTime) / ZOOM_OUT_DUR));
    target = fr.flowerCenter.clone().lerp(c, zk);
    radius = lerp(fr.flowerDist, fr.finalDist, zk);
    yOff = lerp(HERO_YOFF, FINAL_YOFF, zk);
    angle = HERO_ANGLE;
  }

  camera.position.set(
    target.x + Math.sin(angle) * radius,
    target.y + yOff,
    target.z + Math.cos(angle) * radius
  );
  camera.lookAt(target);
}

function updateFinaleState(t) {
  if (phase === 'intro' && completionTime >= 0 && t >= completionTime + FINALE_DELAY_AFTER_DONE) {
    phase = 'zoomin';
    zoomInStartTime = t;
  }
  if (phase === 'zoomin' && t >= zoomInStartTime + ZOOM_IN_DUR) {
    phase = 'closeup';
    finaleInTime = t;
  }
  if (phase === 'closeup' && t >= finaleInTime + CLOSEUP_HOLD) {
    phase = 'zoomout';
    zoomStartTime = t;
  }
  if (phase === 'zoomout' && t >= zoomStartTime + ZOOM_OUT_DUR) {
    finishIntro();
  }
}

function forceFinalGeometry() {
  for (let qi = 0; qi < quads.length; qi++) {
    const q = quads[qi];
    if (!q.done) {
      writeQuad(qi, q.finalCenter, q.finalRight, q.finalUp, q.finalW, q.finalH, 1);
      q.done = true;
    }
  }
  remainingQuads = 0;
  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;
}

function finishIntro() {
  phase = 'interactive';
  introDone = true;
  forceFinalGeometry();
  panCenter.copy(framing.center);
  camera.position.set(
    framing.center.x + Math.sin(HERO_ANGLE) * framing.finalDist,
    framing.center.y + FINAL_YOFF,
    framing.center.z + Math.cos(HERO_ANGLE) * framing.finalDist
  );
  controls.target.copy(framing.center);
  controls.enabled = true;
  controls.update();
  selectedIndex = -1;
  selectedQuadList = null;
  panel.classList.remove('is-visible');
  introEl.classList.add('is-visible');
  hint.classList.remove('is-hidden');
  document.body.classList.add('interactive');
  canvas.style.cursor = 'grab';
  console.log('[bouquet] interactive');
}

function pickFlower(clientX, clientY) {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(bouquet.mesh, false);
  for (let i = 0; i < hits.length; i++) {
    const f = hits[i].faceIndex;
    if (f == null) continue;
    const qi = Math.floor(f / 2);
    const q = quads[qi];
    if (q && q.langIndex >= 0) return q.langIndex;
  }
  return -1;
}

function handlePick(clientX, clientY) {
  const langIndex = pickFlower(clientX, clientY);
  if (langIndex >= 0) select(langIndex);
  else deselect();
}

function select(langIndex) {
  if (selectedIndex === langIndex) return;
  restoreSelectionColors();
  selectedIndex = langIndex;
  selectedQuadList = langQuadIndices.get(langIndex) || [];
  const cell = cellByIndex.get(langIndex);
  if (cell) {
    panelLang.textContent = cell.entry.lang;
    panelText.textContent = cell.entry.text;
    panelText.setAttribute('lang', cell.entry.code || '');
    panelText.setAttribute('dir', 'auto');
  }
  panel.classList.add('is-visible');
  hint.classList.add('is-hidden');
}

function deselect() {
  if (selectedIndex < 0) return;
  restoreSelectionColors();
  selectedIndex = -1;
  selectedQuadList = null;
  panel.classList.remove('is-visible');
  hint.classList.remove('is-hidden');
}

function restoreSelectionColors() {
  if (!selectedQuadList || !selectedQuadList.length) return;
  for (let i = 0; i < selectedQuadList.length; i++) {
    const qi = selectedQuadList[i];
    const q = quads[qi];
    const base = qi * 12;
    for (let v = 0; v < 4; v++) {
      const o = base + v * 3;
      colArr[o] = q.r; colArr[o + 1] = q.g; colArr[o + 2] = q.b;
    }
  }
  colAttr.needsUpdate = true;
}

function updateSelectionGlow(time) {
  if (selectedIndex < 0 || !selectedQuadList) return;
  const pulse = 0.78 + 0.22 * Math.sin(time * 3.4);
  const gr = 1.00 * pulse, gg = 0.86 * pulse, gb = 0.58 * pulse;
  for (let i = 0; i < selectedQuadList.length; i++) {
    const qi = selectedQuadList[i];
    const base = qi * 12;
    for (let v = 0; v < 4; v++) {
      const o = base + v * 3;
      colArr[o] = gr; colArr[o + 1] = gg; colArr[o + 2] = gb;
    }
  }
  colAttr.needsUpdate = true;
}

function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
  composer.setSize(w, h);
  if (!introDone) framing = computeFraming();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (phase !== 'interactive') {
    tNow += dt;
    updateConstruction(tNow);
    if (remainingQuads <= 0 && completionTime < 0) completionTime = tNow;
    updateFinaleState(tNow);
    if (phase !== 'interactive') updateIntroCamera(tNow);
  } else {
    controls.update();
    PAN_OFFSET.copy(controls.target).sub(panCenter);
    const d = PAN_OFFSET.length();
    if (d > MAX_PAN) {
      PAN_OFFSET.multiplyScalar((d - MAX_PAN) / d);
      controls.target.sub(PAN_OFFSET);
      camera.position.sub(PAN_OFFSET);
    }
  }

  updateSelectionGlow(clock.elapsedTime);
  composer.render();
}

init().catch(showFatal);