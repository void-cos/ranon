import * as THREE from 'three';

export const LANGUAGES = [
  { lang: 'English',     code: 'en',  text: 'I love you' },
  { lang: 'French',      code: 'fr',  text: "Je t'aime" },
  { lang: 'Spanish',     code: 'es',  text: 'Te amo' },
  { lang: 'Italian',     code: 'it',  text: 'Ti amo' },
  { lang: 'German',      code: 'de',  text: 'Ich liebe dich' },
  { lang: 'Japanese',    code: 'ja',  text: '愛してる' },
  { lang: 'Korean',      code: 'ko',  text: '사랑해' },
  { lang: 'Chinese',     code: 'zh',  text: '我爱你' },
  { lang: 'Arabic',      code: 'ar',  text: 'أحبك' },
  { lang: 'Turkish',     code: 'tr',  text: 'Seni seviyorum' },
  { lang: 'Portuguese',  code: 'pt',  text: 'Eu te amo' },
  { lang: 'Russian',     code: 'ru',  text: 'Я тебя люблю' },
  { lang: 'Greek',       code: 'el',  text: "Σ' αγαπώ" },
  { lang: 'Dutch',       code: 'nl',  text: 'Ik hou van jou' },
  { lang: 'Swedish',     code: 'sv',  text: 'Jag älskar dig' },
  { lang: 'Hindi',       code: 'hi',  text: 'मैं तुमसे प्यार करता हूँ' },
  { lang: 'Persian',     code: 'fa',  text: 'دوستت دارم' },
  { lang: 'Polish',      code: 'pl',  text: 'Kocham cię' },
  { lang: 'Thai',        code: 'th',  text: 'ฉันรักคุณ' },
  { lang: 'Filipino',    code: 'fil', text: 'Mahal kita' },
  { lang: 'Norwegian',   code: 'no',  text: 'Jeg elsker deg' },
  { lang: 'Danish',      code: 'da',  text: 'Jeg elsker dig' },
  { lang: 'Finnish',     code: 'fi',  text: 'Rakastan sinua' },
  { lang: 'Czech',       code: 'cs',  text: 'Miluji tě' },
  { lang: 'Vietnamese',  code: 'vi',  text: 'Anh yêu em' },
  { lang: 'Hebrew',      code: 'he',  text: 'אני אוהב אותך' },
  { lang: 'Indonesian',  code: 'id',  text: 'Aku cinta kamu' },
  { lang: 'Ukrainian',   code: 'uk',  text: 'Я тебе кохаю' },
  { lang: 'Romanian',    code: 'ro',  text: 'Te iubesc' },
  { lang: 'Hungarian',   code: 'hu',  text: 'Szeretlek' },
  { lang: 'Catalan',     code: 'ca',  text: "T'estimo" },
  { lang: 'Bulgarian',   code: 'bg',  text: 'Обичам те' },
  { lang: 'Croatian',    code: 'hr',  text: 'Volim te' },
  { lang: 'Serbian',     code: 'sr',  text: 'Волим те' },
  { lang: 'Slovak',      code: 'sk',  text: 'Ľúbim ťa' },
  { lang: 'Slovenian',   code: 'sl',  text: 'Ljubim te' },
  { lang: 'Lithuanian',  code: 'lt',  text: 'Aš tave myliu' },
  { lang: 'Latvian',     code: 'lv',  text: 'Es mīlu tevi' },
  { lang: 'Bengali',     code: 'bn',  text: 'আমি তোমাকে ভালোবাসি' },
  { lang: 'Urdu',        code: 'ur',  text: 'میں تم سے پیار کرتا ہوں' },
  { lang: 'Malay',       code: 'ms',  text: 'Saya cintakan awak' },
  { lang: 'Swahili',     code: 'sw',  text: 'Nakupenda' },
];

const EXTRA_WORDS = [
  { key: 'stem', text: 'stem', color: '#587350' },
  { key: 'leaf', text: 'leaf', color: '#6b8a5b' },
];

const FONT_STACK = '"Cormorant Garamond", "Noto Serif", "Noto Sans", "Hiragino Mincho ProN", "Yu Mincho", "Songti SC", "Microsoft YaHei", "Malgun Gothic", "Segoe UI", "Tahoma", "Geeza Pro", "Thonburi", Georgia, serif';
const RTL = new Set(['ar', 'fa', 'he', 'ur']);

export function buildAtlas() {
  const COLS = 4, ROWS = 11, CW = 512, CH = 186;
  const W = COLS * CW, H = ROWS * CH;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');

  const items = [];
  LANGUAGES.forEach((l) => items.push({ ...l, color: '#ffffff', kind: 'blossom' }));
  EXTRA_WORDS.forEach((x) => items.push({ lang: x.key, code: x.key, text: x.text, color: x.color, kind: x.key }));

  const cells = [];
  items.forEach((item, i) => {
    const col = i % COLS, row = Math.floor(i / COLS);
    const cx = col * CW, cy = row * CH;
    const maxW = CW - 48, maxH = CH - 36;

    let fontPx = 100;
    ctx.font = `600 ${fontPx}px ${FONT_STACK}`;
    let m = ctx.measureText(item.text);
    let w = Math.max(m.width, 1);
    let asc = m.actualBoundingBoxAscent ?? fontPx * 0.75;
    let desc = m.actualBoundingBoxDescent ?? fontPx * 0.25;
    let h = Math.max(asc + desc, 1);
    const fit = Math.min(maxW / w, maxH / h);
    if (fit < 1) {
      fontPx = Math.max(18, Math.floor(fontPx * fit));
      ctx.font = `600 ${fontPx}px ${FONT_STACK}`;
      m = ctx.measureText(item.text);
      w = Math.max(m.width, 1);
      asc = m.actualBoundingBoxAscent ?? fontPx * 0.75;
      desc = m.actualBoundingBoxDescent ?? fontPx * 0.25;
      h = Math.max(asc + desc, 1);
    }

    const centerX = cx + CW / 2;
    const centerY = cy + CH / 2;
    const baselineY = centerY + (asc - desc) / 2;

    ctx.direction = RTL.has(item.code) ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = item.color;
    ctx.fillText(item.text, centerX, baselineY);

    const pad = 6;
    const tx0 = Math.max(cx + 2, centerX - w / 2 - pad);
    const tx1 = Math.min(cx + CW - 2, centerX + w / 2 + pad);
    const ty0 = Math.max(cy + 2, baselineY - asc - pad);
    const ty1 = Math.min(cy + CH - 2, baselineY + desc + pad);

    cells.push({
      index: i,
      entry: item,
      u0: tx0 / W,
      u1: tx1 / W,
      vBottom: 1 - ty1 / H,
      vTop: 1 - ty0 / H,
      aspect: (tx1 - tx0) / Math.max(ty1 - ty0, 1),
    });
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;

  return { texture, cells };
}

export class QuadMeshBuilder {
  constructor() {
    this.positions = [];
    this.uvs = [];
    this.colors = [];
    this.indices = [];
    this.quads = [];
  }

  addQuad({
    center,
    right,
    up,
    width,
    height,
    cell,
    brightness,
    langIndex = -1,
    cat = 'word',
    delay = 0,
    duration = 1.5,
  }) {
    const r = right.clone().normalize();
    const n = new THREE.Vector3().crossVectors(r, up);
    if (n.lengthSq() < 1e-8) n.set(0, 0, 1);
    else n.normalize();
    const u = new THREE.Vector3().crossVectors(n, r).normalize();

    const c = center.clone();
    const hw = width * 0.5, hh = height * 0.5;

    const bl = c.clone().addScaledVector(r, -hw).addScaledVector(u, -hh);
    const br = c.clone().addScaledVector(r,  hw).addScaledVector(u, -hh);
    const tr = c.clone().addScaledVector(r,  hw).addScaledVector(u,  hh);
    const tl = c.clone().addScaledVector(r, -hw).addScaledVector(u,  hh);

    const base = this.positions.length / 3;
    this.positions.push(
      bl.x, bl.y, bl.z,
      br.x, br.y, br.z,
      tr.x, tr.y, tr.z,
      tl.x, tl.y, tl.z
    );

    this.uvs.push(
      cell.u0, cell.vBottom,
      cell.u1, cell.vBottom,
      cell.u1, cell.vTop,
      cell.u0, cell.vTop
    );

    for (let i = 0; i < 4; i++) this.colors.push(brightness, brightness, brightness);

    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);

    const finalQuat = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().makeBasis(r, u, n)
    );

    this.quads.push({
      langIndex,
      r: brightness,
      g: brightness,
      b: brightness,
      cat,
      delay,
      duration,
      finalCenter: c,
      finalRight: r,
      finalUp: u,
      finalQuat,
      finalW: width,
      finalH: height,
      startCenter: null,
      startRight: null,
      startUp: null,
      startQuat: null,
      ctrl1: null,
      ctrl2: null,
      appearDelay: 0,
      appearDur: 0.7,
      done: false,
      initHidden: false,
      startScale: 1,
      wobblePhase: 0,
    });
  }

  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uvs, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geo.setIndex(this.indices);
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    return geo;
  }
}