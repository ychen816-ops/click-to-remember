/* =====================================================================
   receipt3d.js — personal 3D "souvenirs" for the service record.
   Reads the ORIGINAL memory (the words only you wrote), picks up to three
   objects that match it, builds them as soft clay-like toys in Three.js,
   and renders them once into a transparent PNG for the receipt.
   Every memory gets its own objects, colors and arrangement.
   ===================================================================== */

// ---------- which objects belong to which words ------------------------
const SOUVENIRS = [
  { name: "tree",     words: ["tree", "trees", "christmas", "pine", "forest", "park", "garden", "woods"] },
  { name: "snowman",  words: ["winter", "snow", "snowing", "cold", "frozen", "freezing", "ice", "december", "january", "february"] },
  { name: "leaf",     words: ["autumn", "fall", "leaf", "leaves", "october", "november", "september", "wind", "windy"] },
  { name: "sun",      words: ["summer", "sun", "sunny", "hot", "warm", "july", "august", "june", "beach", "sunset", "sunshine"] },
  { name: "star",     words: ["night", "moon", "midnight", "evening", "dark", "stars", "star", "late"] },
  { name: "mug",      words: ["coffee", "cafe", "café", "latte", "tea", "cup", "espresso", "breakfast", "mug"] },
  { name: "pizza",    words: ["pizza", "slice", "dinner", "food", "ate", "eat", "eating", "lunch", "hungry"] },
  { name: "bagel",    words: ["bagel", "bagels", "donut", "doughnut", "bread", "bakery", "deli", "bodega"] },
  { name: "heart",    words: ["love", "loved", "friend", "friends", "happy", "heart", "kiss", "together", "miss", "mom", "dad", "sister", "brother", "roommate", "boyfriend", "girlfriend", "partner"] },
  { name: "bench",    words: ["bench", "sat", "sit", "sitting", "waited", "waiting"] },
  { name: "camera",   words: ["photo", "photos", "picture", "pictures", "camera", "film", "selfie"] },
  { name: "train",    words: ["subway", "train", "metro", "station", "platform", "commute", "mta"] },
  { name: "cab",      words: ["cab", "taxi", "car", "uber", "drive", "ride", "traffic"] },
  { name: "building", words: ["building", "skyline", "city", "apartment", "manhattan", "rooftop", "roof", "tower", "center", "downtown", "midtown", "brooklyn", "queens", "bridge", "street"] },
  { name: "speaker",  words: ["music", "song", "songs", "concert", "dance", "danced", "dancing", "party", "sing", "band", "sound", "loud", "noise"] },
  { name: "umbrella", words: ["rain", "rainy", "raining", "umbrella", "wet", "storm"] },
  { name: "book",     words: ["book", "books", "bookstore", "library", "read", "reading", "school", "class", "study", "studio", "museum"] },
  { name: "gift",     words: ["gift", "present", "birthday", "give", "gave", "surprise"] },
  { name: "apple",    words: [] }, // the Big Apple: used when nothing else matches
];

// small deterministic random, seeded from the memory itself
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seededRandom(seed) {
  let a = seed || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// pick up to 3 souvenirs: most mentioned first, then first mentioned
function pickSouvenirs(text, max = 3) {
  const words = text.toLowerCase().match(/[a-zé']+/g) || [];
  const scored = SOUVENIRS.map((s, order) => {
    let count = 0, first = Infinity;
    words.forEach((w, i) => { if (s.words.includes(w)) { count++; first = Math.min(first, i); } });
    return { name: s.name, count, first, order };
  }).filter((s) => s.count > 0);
  scored.sort((a, b) => b.count - a.count || a.first - b.first);
  const picks = scored.slice(0, max).map((s) => s.name);
  for (const fill of ["apple", "heart", "gift"]) if (picks.length < max && !picks.includes(fill)) picks.push(fill);
  return picks;
}

// ---------- Three.js building blocks -----------------------------------
const T = () => window.THREE;

function clay(color, opts = {}) {
  return new (T().MeshPhysicalMaterial)({
    color, roughness: 0.42, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.5, ...opts,
  });
}
function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new (T().Mesh)(geo, mat);
  m.position.set(x, y, z);
  return m;
}
// soft rounded box (centered)
function rbox(w, h, d, r, mat) {
  const THREE = T();
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  const s = new THREE.Shape();
  const x = -w / 2 + r, y = -h / 2 + r, iw = w - 2 * r, ih = h - 2 * r;
  s.moveTo(x, y);
  s.lineTo(x + iw, y);
  s.lineTo(x + iw, y + ih);
  s.lineTo(x, y + ih);
  s.lineTo(x, y);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(0.001, d - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 6, curveSegments: 4,
  });
  g.center();
  return new THREE.Mesh(g, mat);
}
function extrude(shape, depth, bevel, mat) {
  const g = new (T().ExtrudeGeometry)(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 6, curveSegments: 24 });
  g.center();
  return new (T().Mesh)(g, mat);
}
function starShape(outer, inner, points = 5) {
  const s = new (T().Shape)();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? inner : outer;
    const a = Math.PI / 2 + (i * Math.PI) / points;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}
function heartShape() {
  const s = new (T().Shape)();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.15, -0.35, -0.6, -0.1, -0.6, 0.18);
  s.bezierCurveTo(-0.6, 0.45, -0.38, 0.58, -0.2, 0.55);
  s.bezierCurveTo(-0.08, 0.53, 0, 0.42, 0, 0.32);
  s.bezierCurveTo(0, 0.42, 0.08, 0.53, 0.2, 0.55);
  s.bezierCurveTo(0.38, 0.58, 0.6, 0.45, 0.6, 0.18);
  s.bezierCurveTo(0.6, -0.1, 0.15, -0.35, 0, -0.5);
  return s;
}
function leafShape() {
  const s = new (T().Shape)();
  s.moveTo(0, -0.55);
  s.bezierCurveTo(0.45, -0.3, 0.45, 0.3, 0, 0.6);
  s.bezierCurveTo(-0.45, 0.3, -0.45, -0.3, 0, -0.55);
  return s;
}

// ---------- the souvenirs ------------------------------------------------
const BUILD = {
  tree() {
    const THREE = T(), g = new THREE.Group(), green = clay(0x2f9e5b);
    [[0.62, 0.62, -0.05], [0.5, 0.55, 0.3], [0.36, 0.48, 0.62]].forEach(([r, h, y]) => g.add(mesh(new THREE.ConeGeometry(r, h, 40), green, 0, y)));
    g.add(mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.3, 24), clay(0x8a5a3b), 0, -0.45));
    const star = extrude(starShape(0.17, 0.08), 0.05, 0.03, clay(0xffc928));
    star.position.y = 0.98; g.add(star);
    [[0.3, 0.02, 0.38, 0xe33b3b], [-0.25, 0.3, 0.3, 0xffc928], [0.1, 0.5, 0.27, 0x3b6be3], [-0.35, -0.1, 0.4, 0xffc928]]
      .forEach(([x, y, z, c]) => g.add(mesh(new THREE.SphereGeometry(0.065, 20, 16), clay(c), x, y, z)));
    return g;
  },
  snowman() {
    const THREE = T(), g = new THREE.Group(), snow = clay(0xf4f6fb, { roughness: 0.6 });
    g.add(mesh(new THREE.SphereGeometry(0.42, 40, 32), snow, 0, -0.35));
    g.add(mesh(new THREE.SphereGeometry(0.31, 40, 32), snow, 0, 0.18));
    g.add(mesh(new THREE.SphereGeometry(0.23, 40, 32), snow, 0, 0.6));
    const nose = mesh(new THREE.ConeGeometry(0.05, 0.22, 20), clay(0xff7a1a), 0, 0.6, 0.3);
    nose.rotation.x = Math.PI / 2; g.add(nose);
    [-0.08, 0.08].forEach((x) => g.add(mesh(new THREE.SphereGeometry(0.03, 12, 12), clay(0x222222), x, 0.68, 0.2)));
    const scarf = mesh(new THREE.TorusGeometry(0.24, 0.07, 16, 40), clay(0xe33b3b), 0, 0.4);
    scarf.rotation.x = Math.PI / 2; g.add(scarf);
    return g;
  },
  leaf() {
    const THREE = T(), g = new THREE.Group();
    const leaf = extrude(leafShape(), 0.05, 0.05, clay(0xf07a2a));
    g.add(leaf);
    const vein = rbox(0.04, 0.9, 0.04, 0.02, clay(0xc4531a)); vein.position.z = 0.09; g.add(vein);
    const stem = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 12), clay(0x8a5a3b), 0, -0.7, 0); g.add(stem);
    g.rotation.z = -0.5;
    return g;
  },
  sun() {
    const THREE = T(), g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.42, 40, 32), clay(0xffc928)));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const ray = mesh(new THREE.CapsuleGeometry(0.06, 0.16, 8, 16), clay(0xff9a1f), Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0);
      ray.rotation.z = a - Math.PI / 2; g.add(ray);
    }
    return g;
  },
  star() {
    const THREE = T(), g = new THREE.Group();
    g.add(extrude(starShape(0.55, 0.25), 0.12, 0.08, clay(0xffc928)));
    const small = extrude(starShape(0.2, 0.09), 0.05, 0.04, clay(0x7a8cff));
    small.position.set(0.55, 0.5, -0.1); g.add(small);
    return g;
  },
  mug() {
    const THREE = T(), g = new THREE.Group(), white = clay(0xf7f3ee);
    const pts = [[0, -0.42], [0.36, -0.42], [0.4, -0.38], [0.4, 0.42], [0.35, 0.42], [0.35, -0.34], [0, -0.34]].map(([x, y]) => new THREE.Vector2(x, y));
    g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), white));
    const coffee = mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.02, 40), clay(0x6b3f24), 0, 0.3); g.add(coffee);
    const handle = mesh(new THREE.TorusGeometry(0.2, 0.06, 16, 32, Math.PI), white, 0.4, 0);
    handle.rotation.z = -Math.PI / 2; g.add(handle);
    return g;
  },
  pizza() {
    const THREE = T(), g = new THREE.Group();
    const s = new THREE.Shape(); s.moveTo(0, -0.6); s.lineTo(0.48, 0.38); s.lineTo(-0.48, 0.38); s.closePath();
    const slice = extrude(s, 0.06, 0.04, clay(0xffcf4a)); g.add(slice);
    const crust = mesh(new THREE.CapsuleGeometry(0.08, 0.95, 8, 16), clay(0xd98a3a), 0, 0.43, 0);
    crust.rotation.z = Math.PI / 2; g.add(crust);
    [[0, 0.1], [-0.18, 0.22], [0.17, 0.2], [0, -0.22]].forEach(([x, y]) => {
      const p = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 24), clay(0xd83a2e), x, y, 0.09);
      p.rotation.x = Math.PI / 2; g.add(p);
    });
    g.rotation.x = -0.5;
    return g;
  },
  bagel() {
    const THREE = T(), g = new THREE.Group();
    const dough = mesh(new THREE.TorusGeometry(0.38, 0.2, 32, 48), clay(0xe0a560));
    const icing = mesh(new THREE.TorusGeometry(0.38, 0.17, 32, 48), clay(0xff8fb8), 0, 0, 0.06);
    icing.scale.z = 0.7; g.add(dough, icing);
    const rnd = seededRandom(7);
    for (let i = 0; i < 18; i++) {
      const a = rnd() * Math.PI * 2, r = 0.3 + rnd() * 0.16;
      const sp = mesh(new THREE.CapsuleGeometry(0.015, 0.05, 4, 8), clay([0xffffff, 0x3b6be3, 0xffc928, 0x2f9e5b][i % 4]), Math.cos(a) * r, Math.sin(a) * r, 0.19);
      sp.rotation.z = rnd() * 3; g.add(sp);
    }
    g.rotation.x = -0.6;
    return g;
  },
  heart() {
    const g = new (T().Group)();
    g.add(extrude(heartShape(), 0.18, 0.14, clay(0xd9223c)));
    return g;
  },
  bench() {
    const THREE = T(), g = new THREE.Group(), wood = clay(0xb5713f), iron = clay(0x3a3d46);
    [-0.12, 0.04].forEach((z) => { const s = rbox(1.4, 0.07, 0.14, 0.03, wood); s.position.set(0, 0, z); g.add(s); });
    [0.22, 0.38].forEach((y) => { const s = rbox(1.4, 0.12, 0.06, 0.03, wood); s.position.set(0, y, -0.2); g.add(s); });
    [-0.55, 0.55].forEach((x) => {
      const leg = rbox(0.07, 0.42, 0.3, 0.03, iron); leg.position.set(x, -0.22, -0.04); g.add(leg);
      const back = rbox(0.06, 0.5, 0.05, 0.02, iron); back.position.set(x, 0.22, -0.23); g.add(back);
    });
    g.rotation.y = -0.5;
    return g;
  },
  camera() {
    const THREE = T(), g = new THREE.Group();
    g.add(rbox(1.1, 0.72, 0.42, 0.12, clay(0xf5d9c4)));
    const band = rbox(1.12, 0.24, 0.44, 0.05, clay(0x2b2b30)); band.position.y = -0.06; g.add(band);
    const ring = mesh(new THREE.TorusGeometry(0.24, 0.06, 20, 40), clay(0xffc928), 0, 0, 0.24); g.add(ring);
    const lens = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 40), clay(0x1f1f24, { clearcoat: 1, roughness: 0.2 }), 0, 0, 0.24);
    lens.rotation.x = Math.PI / 2; g.add(lens);
    const btn = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 20), clay(0xe33b3b), 0.34, 0.4, 0); g.add(btn);
    const flash = rbox(0.22, 0.12, 0.04, 0.03, clay(0xffffff)); flash.position.set(-0.32, 0.22, 0.21); g.add(flash);
    return g;
  },
  train() {
    const THREE = T(), g = new THREE.Group();
    g.add(rbox(1.5, 0.62, 0.58, 0.16, clay(0xd7dbe3)));
    const stripe = rbox(1.52, 0.1, 0.6, 0.04, clay(0x7a4fd8)); stripe.position.y = -0.12; g.add(stripe);
    for (let i = 0; i < 4; i++) { const w = rbox(0.24, 0.2, 0.04, 0.05, clay(0x253047)); w.position.set(-0.52 + i * 0.35, 0.1, 0.29); g.add(w); }
    const sign = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 32), clay(0x1f9d55), 0.76, 0.12, 0); sign.rotation.z = Math.PI / 2; g.add(sign);
    [-0.45, 0.45].forEach((x) => { const wh = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.62, 24), clay(0x2b2b30), x, -0.33, 0); wh.rotation.x = Math.PI / 2; g.add(wh); });
    g.rotation.y = -0.45;
    return g;
  },
  cab() {
    const THREE = T(), g = new THREE.Group(), yellow = clay(0xffc928);
    g.add(rbox(1.4, 0.42, 0.72, 0.14, yellow));
    const top = rbox(0.78, 0.36, 0.64, 0.12, yellow); top.position.set(-0.05, 0.34, 0); g.add(top);
    const win = rbox(0.66, 0.22, 0.66, 0.06, clay(0x253047)); win.position.set(-0.05, 0.36, 0); g.add(win);
    const sign = rbox(0.28, 0.1, 0.12, 0.03, clay(0xf7f3ee)); sign.position.set(-0.05, 0.57, 0); g.add(sign);
    [[-0.45, 0.36], [0.45, 0.36], [-0.45, -0.36], [0.45, -0.36]].forEach(([x, z]) => {
      const wh = mesh(new THREE.TorusGeometry(0.11, 0.07, 16, 32), clay(0x2b2b30), x, -0.22, z); g.add(wh);
    });
    const check = rbox(1.42, 0.06, 0.74, 0.02, clay(0x2b2b30)); check.position.y = -0.02; g.add(check);
    g.rotation.y = -0.5;
    return g;
  },
  building() {
    const THREE = T(), g = new THREE.Group();
    [[-0.32, 1.25, 0x9fb4d8], [0.12, 1.7, 0xf2b8a2], [0.52, 1.05, 0xd7dbe3]].forEach(([x, h, c], k) => {
      const b = rbox(0.42, h, 0.42, 0.08, clay(c)); b.position.set(x, h / 2 - 0.7, -k * 0.05); g.add(b);
      for (let r = 0; r < Math.floor(h / 0.24) - 1; r++) for (let col = 0; col < 2; col++) {
        const w = rbox(0.09, 0.11, 0.03, 0.02, clay(0xfff2a8, { emissive: 0x332200 }));
        w.position.set(x - 0.09 + col * 0.18, -0.55 + r * 0.24, 0.22 - k * 0.05); g.add(w);
      }
    });
    const spire = mesh(new THREE.ConeGeometry(0.06, 0.35, 16), clay(0xf2b8a2), 0.12, 1.17); g.add(spire);
    return g;
  },
  speaker() {
    const THREE = T(), g = new THREE.Group();
    g.add(rbox(0.9, 1.1, 0.7, 0.16, clay(0xf2f2f2)));
    [[0.2, 0.2], [-0.25, 0.13]].forEach(([y, r]) => {
      const ring = mesh(new THREE.TorusGeometry(r, r * 0.25, 20, 40), clay(0xffc928), 0, y, 0.36); g.add(ring);
      const cone = mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.6, 0.1, 40), clay(0x2b2b30), 0, y, 0.34); cone.rotation.x = Math.PI / 2; g.add(cone);
      g.add(mesh(new THREE.SphereGeometry(r * 0.3, 20, 16), clay(0x1a1a1e), 0, y, 0.4));
    });
    g.rotation.y = -0.35;
    return g;
  },
  umbrella() {
    const THREE = T(), g = new THREE.Group();
    const canopy = mesh(new THREE.SphereGeometry(0.62, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), clay(0x3b6be3, { side: THREE.DoubleSide }), 0, 0.1);
    canopy.scale.y = 0.6; g.add(canopy);
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 12), clay(0x2b2b30), 0, -0.3));
    const hook = mesh(new THREE.TorusGeometry(0.1, 0.035, 12, 24, Math.PI), clay(0x8a5a3b), 0.1, -0.77); hook.rotation.z = Math.PI; g.add(hook);
    g.add(mesh(new THREE.SphereGeometry(0.05, 12, 12), clay(0xffc928), 0, 0.48));
    g.rotation.z = 0.25;
    return g;
  },
  book() {
    const THREE = T(), g = new THREE.Group();
    [[0xd9223c, 0, 0], [0x2f9e5b, 0.24, 0.3]].forEach(([c, y, rot]) => {
      const b = new THREE.Group();
      b.add(rbox(1.0, 0.2, 0.72, 0.05, clay(c)));
      const pages = rbox(0.94, 0.14, 0.66, 0.03, clay(0xfaf6ea)); pages.position.set(0.04, 0, 0.02); b.add(pages);
      b.position.y = y; b.rotation.y = rot; g.add(b);
    });
    g.rotation.x = 0.35;
    return g;
  },
  gift() {
    const THREE = T(), g = new THREE.Group(), red = clay(0xd9223c);
    g.add(rbox(0.8, 0.7, 0.8, 0.08, clay(0x2f9e5b)));
    g.add(rbox(0.18, 0.72, 0.82, 0.03, red));
    g.add(rbox(0.82, 0.72, 0.18, 0.03, red));
    [-1, 1].forEach((s) => { const bow = mesh(new THREE.TorusGeometry(0.13, 0.05, 16, 32), red, s * 0.12, 0.44, 0); bow.rotation.set(0, 0, s * 0.6); g.add(bow); });
    g.rotation.set(0.3, -0.6, 0);
    return g;
  },
  apple() {
    const THREE = T(), g = new THREE.Group();
    const a = mesh(new THREE.SphereGeometry(0.48, 48, 40), clay(0xd9223c)); a.scale.set(1, 0.92, 1); g.add(a);
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.24, 12), clay(0x6b3f24), 0, 0.5));
    const leaf = extrude(leafShape(), 0.02, 0.02, clay(0x2f9e5b)); leaf.scale.setScalar(0.32); leaf.position.set(0.14, 0.56, 0); leaf.rotation.z = -1.1; g.add(leaf);
    return g;
  },
};

// a soft studio light (reflections that make the plastic look soft)
function makeStudio(renderer) {
  const THREE = T();
  const room = new THREE.Scene();
  const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial({ color: 0x302c33, side: THREE.BackSide }));
  room.add(box);
  [[0, 4.9, 0, 6, 6, 2.2], [-4.9, 1, 2, 3, 4, 1.2], [4.9, 0, -1, 3, 4, 0.6], [0, 1, 4.9, 4, 3, 0.8]].forEach(([x, y, z, w, h, k]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); room.add(p);
  });
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(room, 0.04).texture;
}

/**
 * Render the souvenirs for a memory into a PNG data URL.
 * Returns { url, picks } or null if WebGL / Three.js is not available.
 */
function renderSouvenirs(memoryText, width = 680, height = 460) {
  const THREE = T();
  if (!THREE) return null;
  try {
    THREE.ColorManagement.legacyMode = false; // read hex colors as real sRGB colors
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    const studio = makeStudio(renderer);

    const scene = new THREE.Scene();
    scene.environment = studio;
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a8b8, 0.35));

    const rnd = seededRandom(hashString(memoryText));
    const picks = pickSouvenirs(memoryText);
    // a loose pile, like toys tipped out of a box
    const spots = [[-0.72, 0.22, 0], [0.72, 0.3, -0.4], [0.02, -0.4, 0.5]];
    picks.forEach((name, i) => {
      const obj = BUILD[name]();
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      obj.position.sub(center);
      const holder = new THREE.Group();
      holder.add(obj);
      holder.scale.setScalar((1.35 + rnd() * 0.25) / Math.max(size.x, size.y, size.z));
      const [x, y, z] = spots[i];
      holder.position.set(x + (rnd() - 0.5) * 0.25, y + (rnd() - 0.5) * 0.2, z);
      holder.rotation.set((rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.6);
      scene.add(holder);
    });

    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 5.6);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    const url = canvas.toDataURL("image/png");
    studio.dispose();
    renderer.dispose();
    return { url, picks };
  } catch (err) {
    console.warn("[souvenirs] could not render:", err);
    return null;
  }
}
