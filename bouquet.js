import * as THREE from 'three';
import { buildAtlas, QuadMeshBuilder } from './typography.js';

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createTypographicBouquet({ aspect = 1.6 } = {}) {
  const rnd = mulberry32(0x51f15e);
  const { texture, cells } = buildAtlas();
  const builder = new QuadMeshBuilder();

  const cellByIndex = new Map(cells.map((c) => [c.index, c]));
  const blossomCells = cells.filter((c) => c.entry.kind === 'blossom');
  const stemCell = cells.find((c) => c.entry.kind === 'stem');
  const leafCell = cells.find((c) => c.entry.kind === 'leaf');

  function addWord(center, right, up, width, height, cell, brightness, meta = {}) {
    builder.addQuad({
      center, right, up, width, height, cell, brightness,
      langIndex: meta.langIndex !== undefined ? meta.langIndex : -1,
      cat: meta.cat || 'word',
      delay: meta.delay !== undefined ? meta.delay : 0,
      duration: meta.duration !== undefined ? meta.duration : 1.5,
    });
  }

  const shuffled = blossomCells.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  function placeAlongCurve(curve, cell, opts) {
    const {
      startU = 0.02, endU = 0.995,
      heightStart = 0.020, heightEnd = 0.013,
      brightness = 0.86, gap = 1.04,
      cat = 'stem', delayBase = 0, delaySpan = 0,
      durationBase = 1.4, durationSpan = 0.3, jitter = 0.04,
    } = opts;

    const L = curve.getLength();
    if (L < 1e-4) return;

    let u = startU, guard = 0;
    const O = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), upV = new THREE.Vector3();

    while (u < endU && guard < 300) {
      const h = THREE.MathUtils.lerp(heightStart, heightEnd, u);
      const w = h * cell.aspect;
      const p = curve.getPointAt(Math.min(u, 1));
      T.copy(curve.getTangentAt(Math.min(u, 1))).normalize();

      O.set(p.x, 0, p.z);
      if (O.lengthSq() < 1e-6) O.set(1, 0, 0);
      O.normalize();

      N.copy(O).sub(T.clone().multiplyScalar(O.dot(T)));
      if (N.lengthSq() < 1e-6) N.set(0, 0, 1).sub(T.clone().multiplyScalar(T.z));
      if (N.lengthSq() < 1e-6) N.set(1, 0, 0);
      N.normalize();

      upV.crossVectors(N, T).normalize();

      const delay = delayBase + u * delaySpan + rnd() * jitter;
      const duration = durationBase + rnd() * durationSpan;

      addWord(p, T, upV, w, h, cell, brightness * (0.88 + rnd() * 0.22), {
        cat, delay, duration, langIndex: -1,
      });

      u += (w * gap) / L;
      guard++;
    }
  }

  function buildBell(cell, anchor, hangDir, scale, bellStart) {
    const bellUp = hangDir.clone().negate().normalize();
    const Q = new THREE.Quaternion().setFromUnitVectors(UP, bellUp);
    const H = 0.16 * scale;
    const Rmax = 0.088 * scale;
    const profile = (t) => Rmax * (0.20 + 0.80 * Math.pow(t, 1.65));

    const rings = [
      { t: 0.26, tilt: 0.00, density: 0.92 },
      { t: 0.46, tilt: 0.00, density: 0.95 },
      { t: 0.66, tilt: 0.00, density: 0.95 },
      { t: 0.86, tilt: 0.00, density: 0.92 },
      { t: 1.00, tilt: 0.30, density: 0.88 },
      { t: 1.10, tilt: 0.60, density: 0.80 },
    ];

    const aspectWord = cell.aspect;
    const langIndex = cell.index;

    for (let ri = 0; ri < rings.length; ri++) {
      const ring = rings[ri];
      const r = profile(ring.t);
      const y = -ring.t * H;
      const circ = 2 * Math.PI * r;

      const targetW = Math.max(r * 1.02, 0.014 * scale);
      let count = Math.max(4, Math.round(circ / targetW));
      let segW = (circ / count) * 0.86 * ring.density;

      const maxH = H * 0.18 * ring.density;
      if (segW / aspectWord > maxH) {
        segW = maxH * aspectWord;
        count = Math.max(4, Math.ceil(circ / (segW / (0.86 * ring.density))));
        segW = (circ / count) * 0.86 * ring.density;
      }

      const baseB = 0.92 + rnd() * 0.08;

      for (let k = 0; k < count; k++) {
        const theta = (k / count) * Math.PI * 2 + (rnd() - 0.5) * 0.06 + ring.t * 1.1;
        const rightLocal = new THREE.Vector3(Math.sin(theta), 0, -Math.cos(theta));
        let upLocal = UP.clone();
        if (ring.tilt !== 0) {
          const qTilt = new THREE.Quaternion().setFromAxisAngle(rightLocal, ring.tilt);
          upLocal.applyQuaternion(qTilt);
        }
        const localCenter = new THREE.Vector3(Math.cos(theta) * r, y, Math.sin(theta) * r);
        const center = localCenter.applyQuaternion(Q).add(anchor);
        const right = rightLocal.applyQuaternion(Q);
        const up = upLocal.applyQuaternion(Q);

        const width = segW * (0.92 + rnd() * 0.10);
        const height = width / aspectWord;
        const delay = bellStart + ri * 0.15 + rnd() * 0.05;
        const duration = 1.90 + rnd() * 0.30;

        addWord(center, right, up, width, height, cell, baseB * (0.90 + rnd() * 0.12), {
          cat: 'blossom', delay, duration, langIndex,
        });
      }
    }
  }

  const SCAPES = 8;
  const scapes = [];
  const perScape = Array.from({ length: SCAPES }, () => []);

  for (let s = 0; s < SCAPES; s++) {
    const angle = (s / SCAPES) * Math.PI * 2 + (rnd() - 0.5) * 0.5;
    const f = rnd();
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const H = 1.55 + f * 0.55;
    const R = 0.78 - f * 0.32;
    const pts = [
      new THREE.Vector3(dx * 0.035, -0.32, dz * 0.035),
      new THREE.Vector3(dx * 0.050, -0.02, dz * 0.050),
      new THREE.Vector3(dx * (0.05 + 0.10 * R), 0.36 * H, dz * (0.05 + 0.10 * R)),
      new THREE.Vector3(dx * 0.30 * R, 0.66 * H, dz * 0.30 * R),
      new THREE.Vector3(dx * 0.60 * R, 0.87 * H, dz * 0.60 * R),
      new THREE.Vector3(dx * 0.86 * R, 0.99 * H, dz * 0.86 * R),
      new THREE.Vector3(dx * 1.00 * R, 0.97 * H, dz * 1.00 * R),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    scapes.push({ curve, dx, dz, R, H });
  }

  shuffled.forEach((cell, i) => perScape[i % SCAPES].push(cell));

  for (let si = 0; si < SCAPES; si++) {
    const scape = scapes[si];
    const list = perScape[si];

    placeAlongCurve(scape.curve, stemCell, {
      startU: 0.02, endU: 0.995,
      heightStart: 0.021, heightEnd: 0.0135,
      brightness: 0.86, gap: 1.04,
      cat: 'stem', delayBase: 0.95 + si * 0.02, delaySpan: 3.30,
      durationBase: 1.45, durationSpan: 0.35, jitter: 0.05,
    });

    if (!list.length) continue;
    const n = list.length;
    const uStart = 0.58, uEnd = 0.985;

    for (let j = 0; j < n; j++) {
      const cell = list[j];
      const u = n === 1 ? uEnd : uStart + (uEnd - uStart) * (j / (n - 1));
      const P = scape.curve.getPointAt(Math.min(u, 1));
      const radial = new THREE.Vector3(P.x, 0, P.z);
      if (radial.lengthSq() < 1e-6) radial.set(scape.dx, 0, scape.dz);
      radial.normalize();
      const side = new THREE.Vector3(-radial.z, 0, radial.x);
      const sgn = j % 2 === 0 ? 1 : -1;

      const anchor = P.clone()
        .addScaledVector(radial, 0.072 + rnd() * 0.020)
        .addScaledVector(side, sgn * (0.018 + rnd() * 0.015))
        .addScaledVector(DOWN, 0.030 + rnd() * 0.012);

      const hangDir = DOWN.clone()
        .addScaledVector(radial, 0.16 + rnd() * 0.10)
        .addScaledVector(side, sgn * (0.08 + rnd() * 0.08))
        .normalize();

      const bellStart = 1.35 + si * 0.03 + (j / n) * 1.00 + rnd() * 0.15;

      const ctrl = P.clone()
        .addScaledVector(radial, 0.034)
        .addScaledVector(side, sgn * 0.008)
        .addScaledVector(DOWN, 0.010);

      const pedCurve = new THREE.QuadraticBezierCurve3(P, ctrl, anchor.clone());
      placeAlongCurve(pedCurve, stemCell, {
        startU: 0.04, endU: 0.96,
        heightStart: 0.015, heightEnd: 0.011,
        brightness: 0.82, gap: 1.04,
        cat: 'pedicel', delayBase: bellStart - 0.25, delaySpan: 0.30,
        durationBase: 1.20, durationSpan: 0.25, jitter: 0.03,
      });

      const scale = (1.06 - 0.20 * (n > 1 ? j / (n - 1) : 0)) * (0.94 + rnd() * 0.12);
      buildBell(cell, anchor, hangDir, scale, bellStart);
    }
  }

  const LEAVES = 10;
  for (let li = 0; li < LEAVES; li++) {
    const phi = (li / LEAVES) * Math.PI * 2 + (rnd() - 0.5) * 0.5;
    const Hdir = new THREE.Vector3(Math.sin(phi), 0, Math.cos(phi));
    const A = new THREE.Vector3(Math.cos(phi), 0, -Math.sin(phi));
    const base = new THREE.Vector3(Hdir.x * 0.030, -0.12, Hdir.z * 0.030);
    const outSpan = 0.50 + rnd() * 0.14;
    const upSpan = 1.25 + rnd() * 0.26;
    const droop = 0.64 + rnd() * 0.10;
    const maxHalf = 0.125 + rnd() * 0.045;
    const lines = 6;

    const P = (t) => new THREE.Vector3()
      .copy(base)
      .addScaledVector(Hdir, 0.045 + outSpan * Math.pow(t, 1.15))
      .addScaledVector(UP, 0.08 + upSpan * t - droop * t * t);

    const rawDeriv = (t) => {
      const e = 0.003;
      const t0 = Math.max(0, t - e), t1 = Math.min(1, t + e);
      return P(t1).sub(P(t0)).multiplyScalar(1 / (t1 - t0));
    };

    const halfW = (t) => maxHalf * Math.pow(Math.max(Math.sin(Math.PI * Math.pow(t, 0.72)), 0), 0.85);

    const surfacePoint = (t, uLine) => {
      const w = halfW(t);
      const p = P(t);
      const T = rawDeriv(t).clone().normalize();
      const N = new THREE.Vector3().crossVectors(T, A).normalize();
      const across = uLine * w;
      const fold = 0.20 * (uLine * uLine) * w;
      return p.addScaledVector(A, across).addScaledVector(N, fold);
    };

    for (let lj = 0; lj < lines; lj++) {
      const uLine = ((lj + 0.5) / lines) * 2 - 1;
      let t = 0.02, guard = 0;

      while (t < 0.985 && guard < 90) {
        const w = halfW(t);
        if (w < 0.006) {
          if (t < 0.5) { t += 0.012; guard++; continue; }
          else break;
        }
        const spacing = (2 * w) / lines;
        const wordH = Math.max(spacing * 0.68, 0.0045);
        const wordW = wordH * leafCell.aspect;
        const p = P(t);
        const Traw = rawDeriv(t);
        if (Traw.length() < 1e-5) break;
        const T = Traw.clone().normalize();
        const N = new THREE.Vector3().crossVectors(T, A).normalize();
        const across = uLine * w;
        const fold = 0.20 * (uLine * uLine) * w;
        const center = p.clone().addScaledVector(A, across).addScaledVector(N, fold);

        const e = 0.004;
        const t0 = Math.max(0.001, t - e), t1 = Math.min(0.999, t + e);
        const c0 = surfacePoint(t0, uLine), c1 = surfacePoint(t1, uLine);
        const localSpeed = c1.distanceTo(c0) / (t1 - t0);
        const dt = (wordW * 1.06) / Math.max(localSpeed, 1e-4);

        const delay = 1.40 + li * 0.03 + t * 2.60 + rnd() * 0.12;
        const duration = 1.60 + rnd() * 0.35;

        addWord(center, T, A, wordW, wordH, leafCell, 0.82 * (0.86 + rnd() * 0.24), {
          cat: 'leaf', delay, duration, langIndex: -1,
        });

        t += dt;
        guard++;
      }
    }
  }

  const geometry = builder.build();
  const quads = builder.quads;
  const box = geometry.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  const flowerBounds = new THREE.Box3().makeEmpty();
  let minY = Infinity, maxY = -Infinity;
  for (const q of quads) {
    minY = Math.min(minY, q.finalCenter.y);
    maxY = Math.max(maxY, q.finalCenter.y);
    if (q.langIndex >= 0) flowerBounds.expandByPoint(q.finalCenter);
  }
  const flowerCenter = flowerBounds.getCenter(new THREE.Vector3());
  const heightRange = Math.max(maxY - minY, 1e-4);

  for (const q of quads) {
    const topDownProgress = (maxY - q.finalCenter.y) / heightRange;
    const startCenter = q.finalCenter.clone().addScaledVector(UP, 0.14);
    const segment = q.finalCenter.clone().sub(startCenter);

    q.startCenter = startCenter;
    q.startQuat = q.finalQuat.clone();
    q.startRight = q.finalRight.clone();
    q.startUp = q.finalUp.clone();
    q.startScale = 0.88;
    q.wobblePhase = 0;
    q.ctrl1 = startCenter.clone().addScaledVector(segment, 0.34);
    q.ctrl2 = startCenter.clone().addScaledVector(segment, 0.72);
    q.appearDelay = 0.08 + topDownProgress * 2.15;
    q.appearDur = 0.32;
    q.delay = q.appearDelay;
    q.duration = 0.52;
    q.done = false;
    q.initHidden = false;
  }

  const langQuadIndices = new Map();
  quads.forEach((q, qi) => {
    if (q.langIndex >= 0) {
      let arr = langQuadIndices.get(q.langIndex);
      if (!arr) { arr = []; langQuadIndices.set(q.langIndex, arr); }
      arr.push(qi);
    }
  });

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    vertexColors: true,
    alphaTest: 0.05,
    side: THREE.DoubleSide,
    transparent: false,
    fog: true,
  });
  material.toneMapped = false;

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    mesh, geometry, material, cells, cellByIndex,
    langQuadIndices, quads, center, box,
    flowerCenter,
  };
}