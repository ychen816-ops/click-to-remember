/* =====================================================================
   CLICK to Remember!  — One-Click Memory Service
   Three operations on one memory, each in its own column:
     remember more      -> ADD      (local model: Qwen2.5-1.5B in Llama App)
     remember forever   -> SUBTRACT (RiTa part-of-speech tags, rule-based)
     make it relatable  -> REPLACE  (RiTa grammar + part-of-speech tags)
   Nothing is stored: no backend, no localStorage, no cookies.
   ===================================================================== */

// ---------- CONFIG ---------------------------------------------------
// Check the address shown in Llama App. Override with ?api=http://host:port/v1
const API_BASE = new URLSearchParams(location.search).get("api") || "http://127.0.0.1:9931/v1";

const MORE_SYSTEM_PROMPT =
  'You help a person "remember more" of a memory. Invent ONE new sensory detail that is NOT in the text.\n' +
  "Use ONLY the sense you are given: sound, smell, touch, sight or temperature.\n" +
  "The detail must be something that could really be found in this place.\n" +
  "The detail must be physically realistic.\n" +
  "Do not reuse the sentence structure of the details already added: no same opening, no same ending.\n" +
  "Write it as one short first-person sentence in the past tense, at most 14 words, in the same voice as the memory.\n" +
  "Do not repeat anything already in the text. Do not explain.\n" +
  'Reply only as JSON: {"detail": "..."}';

// each click uses the next sense, in this order
const SENSES = ["sound", "smell", "touch", "sight", "temperature"];

// Backup grammar for "remember more" when the local model is offline:
// one rule per kind of place and sense, each line built differently.
// (Choices live in their own rules: inline (a | b) broke in testing.)
const BACKUP_DETAIL_RULES = {
  indoor_sound: "A spoon kept clinking against a cup somewhere. | The door creaked every time someone came in. | A radio was playing quietly in the back.",
  indoor_smell: "The air smelled like warm milk and sugar. | Someone's perfume drifted past the table. | There was a faint smell of dish soap.",
  indoor_touch: "The table was a little sticky under my elbows. | My chair wobbled whenever I leaned back. | The paper napkin was rough against my lips.",
  indoor_sight: "A small handwritten sign was taped to the window. | There was a chipped blue mug on the shelf. | Dust floated in the light from the window.",
  indoor_temperature: "A cold draft came in each time the door opened. | The radiator made the room almost too warm. | My cup was still warm when I held it.",
  outdoor_sound: "A dog barked twice somewhere behind me. | A bus hissed as it pulled away. | Someone was laughing on the next bench.",
  outdoor_smell: "The air smelled like roasted nuts from a cart. | It smelled like cut grass and warm pavement. | Smoke from a grill drifted over.",
  outdoor_touch: "The railing was rough and warm under my hand. | Grit from the sidewalk stuck to my shoes. | A leaf brushed against my arm.",
  outdoor_sight: "A red balloon was caught in a tree. | Someone had chalked a hopscotch grid on the ground. | A pigeon walked in circles near my feet.",
  outdoor_temperature: "The sun was hot on the back of my neck. | A cool breeze came and went. | The ground was still warm from the day.",
};
const INDOOR_KINDS = new Set(["cafe", "bar", "pizza place", "deli", "bodega", "bakery", "restaurant", "diner", "museum", "gallery",
  "library", "little shop", "bookstore", "apartment", "hall", "theater", "subway station"]);

// "make it relatable": the local model chooses WHAT to replace...
const RELATABLE_SYSTEM_PROMPT =
  "You find personal details in a memory.\n" +
  'Choose the ONE most personal detail that is not in the "already replaced" list.\n' +
  'Copy the exact words from the text, as a complete phrase (for example "Rockefeller Center", "a cold winter night", "frozen and tired").\n' +
  "Choose names of places and people first.\n" +
  'Never choose "I", "my", "the", or a verb on its own.\n' +
  "Each category can only be chosen once.\n" +
  'If there is no personal detail left, reply {"phrase": "", "category": ""}.\n' +
  'Reply only as JSON: {"phrase": "...", "category": "place | person | time | detail | body | feeling"}';

// ...and RiTa writes a cliché OF THE SAME CATEGORY that fits the scene.
// Placeholders are filled in after expanding: KIND (what kind of place),
// W / SEASON / DAYPART (from the user's own time phrase, so sunny never becomes rainy).
// (Choices live in their own rules: inline (a | b) broke in testing.)
const CLICHE_RULES = {
  place: "a $placeAdj KIND in $area | the kind of KIND you see in every movie | one of those $placeAdj KINDS in $area",
  placeAdj: "cozy | charming | tiny | bustling | hidden",
  area: "the West Village | Brooklyn | SoHo | the East Village | Williamsburg",
  person: "a good friend | an old friend | my best friend",
  family: "family",
  partner: "someone I loved",
  time: "one of those W SEASON DAYPARTS in the city | a W SEASON DAYPART in New York | the kind of W SEASON DAYPART everyone waits for",
  sunny: "golden | sun-drenched | picture-perfect",
  rainy: "gray, drizzly | moody, rainy",
  snowy: "snowy | snow-globe",
  cold: "crisp | freezing",
  windy: "breezy | blustery",
  cloudy: "gray | overcast",
  hot: "sticky | sweltering",
  plainW: "perfect | classic | picture-perfect",
  flair: "iconic | classic | famous | perfect",
  bodyCalm: "completely at ease | calm and cozy",
  bodyHappy: "light and carefree | full of life",
  bodyCold: "chilled to the bone | frozen through",
  bodyTired: "worn out in the best way | tired in that good way",
  bodyWet: "soaked through | dripping wet",
  bodyWarm: "warm all over | sun-kissed",
  bodyNervous: "full of nervous energy | jittery and wide awake",
  bodyAny: "completely alive | wide awake",
  feelingGood: "like the main character | exactly where I belonged | like I was in a movie",
  feelingBad: "a little lost, like everyone here | lonely in the way only this city does",
  ending: "Only in New York. | That's New York for you. | Just another day in the city.",
};
const KIND_WORDS = { park: "park", garden: "park", center: "plaza", plaza: "plaza", square: "square", cafe: "cafe", café: "cafe", coffee: "cafe",
  bar: "bar", pub: "bar", pizza: "pizza place", deli: "deli", bodega: "bodega", bakery: "bakery", restaurant: "restaurant", diner: "diner",
  street: "street", st: "street", avenue: "street", ave: "street", bridge: "bridge", museum: "museum", gallery: "gallery", library: "library",
  station: "subway station", pier: "pier", beach: "beach", market: "market", shop: "little shop", store: "little shop", bookstore: "bookstore",
  rooftop: "rooftop", roof: "rooftop", apartment: "apartment", school: "campus", university: "campus", hall: "hall", theater: "theater", theatre: "theater" };
const FAMILY_WORDS = /\b(sister|brother|mom|mother|dad|father|parents|family|aunt|uncle|cousin|grandma|grandpa)\b/i;
const PARTNER_WORDS = /\b(boyfriend|girlfriend|partner|husband|wife|crush|date|lover)\b/i;
// the user's things, said the way everyone says them (the thing itself stays the same)
const NOUN_CLICHES = {
  "coffee bean": "freshly ground coffee", "coffee beans": "freshly ground coffee", coffee: "freshly brewed coffee",
  latte: "a perfect latte", espresso: "a strong espresso", tea: "a cup of tea", sandwich: "a classic deli sandwich",
  bagel: "a warm New York bagel", pizza: "a classic dollar slice", bread: "fresh bread", croissant: "a buttery croissant",
  pastry: "fresh pastries", pastries: "fresh pastries", cake: "a slice of cake", donut: "a fresh donut", doughnut: "a fresh donut",
  "christmas tree": "the famous Christmas tree", tree: "the famous tree", trees: "the old trees", people: "the usual crowds",
  crowd: "the usual crowds", crowds: "the usual crowds", music: "live jazz", song: "a song everyone knows", rain: "the familiar rain",
  flower: "fresh flowers", flowers: "fresh flowers", light: "the city lights", lights: "the city lights", leaf: "the falling leaves",
  leaves: "the falling leaves", snow: "fresh snow", wind: "the city breeze", subway: "the subway rumble", cab: "a yellow cab",
  taxi: "a yellow cab", dog: "a dog in a tiny sweater", book: "a well-worn paperback", books: "well-worn paperbacks",
  window: "a big window", bench: "a park bench", skyline: "the skyline", river: "the river", traffic: "honking cabs",
};
const SENSE_WORDS = { smell: "smell", scent: "smell", aroma: "smell", sound: "sound", noise: "sound", taste: "taste",
  sight: "sight", color: "color", colour: "color", feel: "feel", touch: "feel" };
const BODY_CLASSES = [
  ["bodyCalm", /\b(relaxed|calm|peaceful|lazy|sleepy|still|rested|cozy)\b/i],
  ["bodyHappy", /\b(joyful|happy|light|excited|alive|energetic|giddy|free)\b/i],
  ["bodyCold", /\b(cold|frozen|freezing|chilly|numb|shivering)\b/i],
  ["bodyTired", /\b(tired|exhausted|sore|heavy|worn|drained)\b/i],
  ["bodyWet", /\b(wet|soaked|damp|sweaty)\b/i],
  ["bodyWarm", /\b(warm|hot|sunburned|flushed)\b/i],
  ["bodyNervous", /\b(nervous|anxious|tense|shaky|jittery|restless)\b/i],
];
const SAD_WORDS = /\b(sad|lonely|lost|scared|afraid|anxious|homesick|angry|upset|hurt|empty|alone|nervous)\b/i;
const STOPWORDS = new Set(("a an the of in on at to and or but with for from by is was were it its i me my we our you your " +
  "that this those these there one every all like as so just").split(" "));
// cliché words that may appear only once in the whole memory
const FLAIR_WORDS = new Set(["golden", "cozy", "charming", "iconic", "classic", "famous", "perfect", "picture-perfect", "tiny",
  "bustling", "hidden", "crisp", "magical", "sun-drenched", "usual", "fresh", "warm", "city", "york", "village", "movie"]);

// ---------- STATE (lives only in this tab) -----------------------------
const state = {
  original: "",
  more: { sentences: [], clicks: 0, added: 0 },
  forever: { tokens: [], clicks: 0 },
  relatable: { segments: [], used: [], usedCliches: [], clicks: 0, ending: null },
};
let MODEL_ID = null;
let modelOnline = false;

const $ = (id) => document.getElementById(id);
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const isPunct = (t) => /^[^\w]+$/.test(t);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- NAVIGATION -------------------------------------------------
function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
  window.scrollTo(0, 0);
  if (id === "landing") buildRings();
  document.body.classList.toggle("on-record", id === "record");
}
document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => show(b.dataset.go)));

// ---------- COVER: text ring around the statue ------------------------
// Two copies of the same ring: one behind the statue, one in front.
// Letters are placed around a circle in 3D; the ring spins with CSS.
const RING_ROWS = [
  "CLICK TO REMEMBER! / ",
  "LEAVING NEW YORK? / ",
];
function buildRings() {
  const lib = $("liberty");
  if (!lib) return;
  const h = lib.querySelector(".statue").getBoundingClientRect().height || lib.clientHeight;
  if (!h) return;
  const R = h * 0.27;                    // ring radius
  const fs = Math.max(18, h * 0.068);    // letter size
  lib.querySelectorAll("[data-ring]").forEach((ring) => {
    ring.innerHTML = "";
    ring.style.fontSize = fs + "px";
    RING_ROWS.forEach((phrase, row) => {
      const reps = Math.max(1, Math.round((2 * Math.PI * R) / (phrase.length * fs * 0.45)));
      const chars = [...phrase.repeat(reps)];
      const step = 360 / chars.length;
      chars.forEach((c, i) => {
        const s = document.createElement("span");
        s.className = "ch";
        s.textContent = c;
        s.style.transform = `translateY(${row * 1.08 - 0.6}em) rotateY(${i * step + row * 9}deg) translateZ(${R}px)`;
        ring.appendChild(s);
      });
    });
  });
}
(() => {
  const img = document.querySelector("#liberty .statue");
  if (!img) return;
  if (img.complete) buildRings();
  img.addEventListener("load", buildRings);
  if (document.fonts) document.fonts.ready.then(buildRings);
  let t;
  window.addEventListener("resize", () => { clearTimeout(t); t = setTimeout(buildRings, 150); });
})();

// ---------- GUIDED WRITING --------------------------------------------
function clean(s) {
  return s.trim().replace(/\s+/g, " ").replace(/[.!?,;\s]+$/, "");
}

function composeMemory() {
  const when = clean($("b-when").value);
  const where = clean($("b-where").value).replace(/^(at|in)\s+/i, "");
  const who = clean($("b-who").value);
  const notice = clean($("b-notice").value);
  const body = clean($("b-body").value);

  const parts = [];
  if (when) parts.push(`It was ${when}.`);
  if (where) parts.push(`I was at ${where}.`);
  if (who) parts.push(`${cap(who)} ${/\band\b|,/.test(who) ? "were" : "was"} there.`);
  if (notice) parts.push(`I still remember ${notice}.`);
  if (body) parts.push(`My body felt ${body}.`);
  return { text: parts.join(" "), filled: parts.length, where, notice };
}

$("blanks").addEventListener("submit", (e) => {
  e.preventDefault();
  const m = composeMemory();
  if (!m.where || !m.notice) {
    $("write-error").textContent = "Oops! We need at least WHERE you were and ONE small thing you remember!";
    return;
  }
  $("write-error").textContent = "";
  state.blanks = { where: m.where, when: clean($("b-when").value), who: clean($("b-who").value) };
  $("memory-edit").value = m.text;
  show("check");
});

$("confirm").addEventListener("click", () => {
  const text = $("memory-edit").value.trim().replace(/\s+/g, " ");
  if (RiTa.tokenize(text).filter((t) => !isPunct(t)).length < 4) {
    $("check-error").textContent = "That's a little short! Give us a few more words to work with!";
    return;
  }
  $("check-error").textContent = "";
  startService(/[.!?]$/.test(text) ? text : text + ".");
});

// ---------- SERVICE PAGE ----------------------------------------------
function startService(text) {
  state.original = text;
  $("original-text").textContent = text;

  // ADD column: a list of sentences, some of them invented
  state.more = { sentences: RiTa.sentences(text).map((t) => ({ text: t, invented: false })), clicks: 0, added: 0, senses: [], details: [] };
  // SUBTRACT column: tagged tokens that can be forgotten
  const toks = RiTa.tokenize(text);
  const tags = RiTa.pos(toks);
  state.forever = { tokens: toks.map((t, i) => ({ text: t, tag: tags[i], alive: true })), clicks: 0 };
  markFormWords(state.forever.tokens);
  // REPLACE column: tagged tokens that can be struck and covered
  state.relatable = { segments: [{ kind: "plain", text }], used: [], usedCliches: [], clicks: 0, ending: null };

  ["more", "forever", "relatable"].forEach((k) => {
    $("n-" + k).textContent = "0";
    $("st-" + k).textContent = "";
    const b = $("btn-" + k);
    b.disabled = false;
    b.classList.remove("used");
  });
  $("btn-forever").innerHTML = "<span>CLICK</span> to remember forever!";
  $("btn-relatable").innerHTML = "<span>CLICK</span> to make it relatable!";
  $("out-forever").classList.remove("last-word");

  renderMore();
  renderForever();
  renderRelatable();
  show("service");
}

function bump(key) {
  state[key].clicks++;
  $("n-" + key).textContent = state[key].clicks;
  $("btn-" + key).classList.add("used");
}

// Join tokens with sensible spacing (no space before punctuation / contractions).
function needsSpace(tok, prev) {
  if (prev == null) return false;
  if (/^[.,!?;:%)\]}…]+$/.test(tok)) return false;
  if (/^('s|'re|'ve|'ll|'d|'m|n't|’s)$/i.test(tok)) return false;
  if (/^[(\[{$]$/.test(prev)) return false;
  return true;
}
function joinTokens(list) {
  let out = "";
  let prev = null;
  for (const t of list) {
    out += (needsSpace(t, prev) ? " " : "") + t;
    prev = t;
  }
  return out;
}

/* =====================================================================
   1. CLICK to remember more!  (ADD — local model)
   ===================================================================== */
function renderMore() {
  const box = $("out-more");
  box.innerHTML = "";
  state.more.sentences.forEach((s) => box.appendChild(sentenceSpan(s.text)));
}
function sentenceSpan(text) {
  const span = document.createElement("span");
  span.className = "sent";
  span.textContent = text + " ";
  return span;
}

function currentMoreText() {
  return state.more.sentences.map((s) => s.text).join(" ");
}

const normWords = (s) => s.toLowerCase().replace(/[^a-z ]/g, "").trim();

// is this new detail built like one already added? (same opening, same ending, same shape)
function sameStructure(a, b) {
  const wa = normWords(a).split(" "), wb = normWords(b).split(" ");
  if (wa.slice(0, 2).join(" ") === wb.slice(0, 2).join(" ")) return true;
  if (wa.slice(-2).join(" ") === wb.slice(-2).join(" ")) return true;
  const shape = (s) => RiTa.pos(RiTa.tokenize(s)).map((t) => t.replace(/\$/, "").slice(0, 2)).join(" ");
  return shape(a) === shape(b);
}

function normalizeDetail(raw, existing) {
  if (!raw || typeof raw !== "string") return null;
  let d = raw.replace(/^["'\s]+|["'\s]+$/g, "").replace(/\s+/g, " ");
  d = RiTa.sentences(d)[0] || d; // only ONE sentence
  d = d.trim();
  if (!d) return null;
  if (!/[.!?]$/.test(d)) d += ".";
  d = cap(d);
  const words = d.split(" ").length;
  if (words < 3 || words > 20) return null;
  if (normWords(existing).includes(normWords(d))) return null; // repeated something already there
  const opening = (s) => normWords(s).split(" ").slice(0, 3).join(" ");
  if (RiTa.sentences(existing).some((s) => opening(s) === opening(d))) return null;
  if (state.more.details.some((prev) => sameStructure(prev, d))) return null; // never the same structure twice
  return d;
}

function parseDetail(content) {
  try {
    const obj = JSON.parse(content);
    if (obj && obj.detail) return obj.detail;
  } catch (_) {}
  const m = content.match(/"detail"\s*:\s*"([^"]+)"/);
  if (m) return m[1];
  return content.split("\n").find((l) => l.trim()) || "";
}

// where the memory happens: the sentence that names the place, and what kind of place it is
function memoryPlace() {
  const sents = state.more.sentences;
  const where = (state.blanks && state.blanks.where) || "";
  let idx = sents.findIndex((s) => !s.invented && /\bI was (?:at|in|on)\b/i.test(s.text));
  if (idx < 0 && where) idx = sents.findIndex((s) => s.text.toLowerCase().includes(where.toLowerCase()));
  const name = where || (idx >= 0 ? (sents[idx].text.match(/\bI was (?:at|in|on) ([^.,;!?]+)/i) || [])[1] || "" : "");
  let kind = "";
  for (const w of name.toLowerCase().match(/[a-zé]+/g) || []) if (KIND_WORDS[w]) kind = KIND_WORDS[w];
  return { idx, name, kind, scene: INDOOR_KINDS.has(kind) ? "indoor" : "outdoor" };
}

async function askModel(text, sense, place) {
  const M = state.more;
  const user =
    `Memory: ${text}\n` +
    `Place: ${place.name || "unknown"}\n` +
    `Sense to use: ${sense}\n` +
    `Senses already used: ${M.senses.length ? M.senses.join(", ") : "none"}\n` +
    `Details already added (do not reuse their structure): ${M.details.length ? M.details.map((d) => `"${d}"`).join(" ") : "none"}`;
  const content = await chatCompletion({
      model: MODEL_ID,
      messages: [
        { role: "system", content: MORE_SYSTEM_PROMPT },
        { role: "user", content: user },
      ],
      max_tokens: 192,
      temperature: 0.9,
      thinking_budget_tokens: 0,
      response_format: { type: "json_object" },
    });
  console.log(`[remember more] (${sense}) model said:`, content);
  return parseDetail(content);
}

const backupGrammar = RiTa.grammar(BACKUP_DETAIL_RULES);

async function rememberMore() {
  const btn = $("btn-more");
  const M = state.more;
  btn.disabled = true;
  $("st-more").textContent = "Remembering…";
  const existing = currentMoreText();
  const sense = SENSES[M.added % SENSES.length]; // rotate: sound, smell, touch, sight, temperature
  const place = memoryPlace();
  let detail = null;

  if (modelOnline) {
    for (let attempt = 0; attempt < 3 && !detail; attempt++) {
      try {
        detail = normalizeDetail(await askModel(existing, sense, place), existing);
      } catch (err) {
        console.warn("[remember more] model error:", err);
        break;
      }
    }
  }
  for (let i = 0; i < 12 && !detail; i++) {
    detail = normalizeDetail(backupGrammar.expand({ start: `${place.scene}_${sense}` }), existing);
  }
  if (!detail) {
    $("st-more").textContent = "We remembered everything already!";
    btn.disabled = false;
    return;
  }

  // insert AFTER the sentence that names the place, never before it
  const n = M.sentences.length;
  const first = place.idx >= 0 ? place.idx : 0;
  const after = first + Math.floor(Math.random() * (n - first));
  M.sentences.splice(after + 1, 0, { text: detail, invented: true });
  M.added++;
  M.senses.push(sense);
  M.details.push(detail);

  const box = $("out-more");
  const span = sentenceSpan(detail);
  span.classList.add("fresh");
  box.insertBefore(span, box.children[after + 1] || null);
  // highlight, then let it fade until it looks like your own words
  setTimeout(() => span.classList.remove("fresh"), 1200);

  bump("more");
  $("st-more").textContent = "";
  btn.disabled = false;
}

/* =====================================================================
   2. CLICK to remember forever!  (SUBTRACT — RiTa POS, rule-based)
   Least important first; nouns last. Each click forgets ~half.
   ===================================================================== */
// the guided form's own words belong to the form, not to the user
const FORM_PHRASES = [["it", "was"], ["i", "was", "at"], ["i", "was", "in"], ["was", "there"], ["were", "there"],
  ["i", "still", "remember"], ["my", "body", "felt"]];
function markFormWords(tokens) {
  const low = tokens.map((t) => t.text.toLowerCase());
  for (let i = 0; i < low.length; i++) {
    for (const seq of FORM_PHRASES) {
      if (seq.every((w, k) => low[i + k] === w)) seq.forEach((_, k) => (tokens[i + k].form = true));
    }
  }
  // the user's own names: from the "where" and "who" blanks, written by them
  const own = [state.blanks && state.blanks.where, state.blanks && state.blanks.who].filter(Boolean).join(" ").toLowerCase();
  tokens.forEach((t) => {
    const w = t.text.toLowerCase();
    t.own = (own && own.split(/\s+/).includes(w) && (/'s$/.test(w) || /^nnp/.test(t.tag) || /^[A-Z]/.test(t.text))) ||
      (/^nnp/.test(t.tag) && t.text !== "I") || (/'s$/i.test(t.text) && t.text.length > 2);
  });
}
// words that are nouns but say nothing only you could say
const GENERIC_NOUNS = new Set(["smell", "sound", "body", "thing", "things", "day", "time", "way", "people", "feeling", "moment",
  "place", "afternoon", "morning", "evening", "night", "summer", "winter", "spring", "autumn", "fall", "week", "year", "bit",
  "lot", "kind", "side", "air", "light", "weather", "taste", "sight"]);
function forgetRank(t) {
  const { tag, text: tok } = t;
  if (isPunct(tok)) return 0;                                   // punctuation
  if (t.own) return 8;                                          // the user's own names: kept longest
  if (/^(dt|pdt|wdt|cc|in|to|ex|uh|pos|rp)$/.test(tag)) return 1; // articles, prepositions, conjunctions
  if (/^(rb|rbr|rbs|wrb)$/.test(tag)) return 2;                  // adverbs
  if (/^(prp|prp\$|wp|wp\$|md)$/.test(tag)) return 3;            // pronouns, modals
  if (/^vb/.test(tag)) return 4;                                 // verbs
  if (/^(jj|jjr|jjs|cd)$/.test(tag)) return 5;                   // adjectives, numbers
  if (/^nn/.test(tag) && GENERIC_NOUNS.has(tok.toLowerCase())) return 5.5; // "smell", "body": go early
  if (/^nnp/.test(tag)) return 8;                                // proper nouns
  if (/^nn/.test(tag)) return 7;                                 // concrete nouns: "coffee", "sandwich"
  return 3;
}

function renderForever() {
  const box = $("out-forever");
  box.innerHTML = "";
  const alive = state.forever.tokens.filter((t) => t.alive);
  let prev = null;
  alive.forEach((t) => {
    const span = document.createElement("span");
    span.className = "w";
    span.textContent = (needsSpace(t.text, prev) ? " " : "") + t.text;
    t.el = span;
    box.appendChild(span);
    prev = t.text;
  });
}

let forgetting = false;
async function rememberForever() {
  if (forgetting) return;
  const alive = state.forever.tokens.filter((t) => t.alive);
  if (alive.length <= 2) return; // two words are kept forever
  forgetting = true;
  $("btn-forever").disabled = true;

  // first click: the form's words go ("It was", "I was at", "was there", "I still remember", "My body felt")
  let toForget = alive.filter((t) => t.form);
  if (!toForget.length || alive.length - toForget.length < 2) {
    // then: lowest rank first; ties broken randomly
    const ranked = alive
      .map((t) => ({ t, r: forgetRank(t) + Math.random() * 0.5 }))
      .sort((a, b) => a.r - b.r);
    const n = Math.max(1, Math.min(Math.floor(alive.length / 2), alive.length - 2));
    toForget = ranked.slice(0, n).map((x) => x.t);
  }

  toForget.forEach((t) => t.el.classList.add("forgetting"));
  bump("forever");
  $("st-forever").textContent = "Saving forever…";
  await sleep(2500);
  toForget.forEach((t) => (t.alive = false));
  renderForever();

  const left = state.forever.tokens.filter((t) => t.alive);
  if (left.length <= 2) {
    $("out-forever").classList.add("last-word");
    $("btn-forever").innerHTML = "Saved <span>FOREVER</span>!";
    $("st-forever").textContent = "Your memory is now 100% permanent!";
  } else {
    $("btn-forever").disabled = false;
    $("st-forever").textContent = "";
  }
  forgetting = false;
}

/* =====================================================================
   3. CLICK to make it relatable!  (REPLACE — local model + RiTa grammar)
   Each click:
     1. the local model chooses ONE personal phrase and its category
     2. the code checks the phrase really is in the text, and the category is unused
     3. RiTa grammar writes a New York cliché of the SAME category
     4. the whole phrase is struck through as one unit, the cliché follows it
   One replacement per category (6 max), then a closing line, then it stops.
   ===================================================================== */
const CATEGORIES = ["place", "person", "time", "detail", "body", "feeling"];
const MONTH_RE = /^(january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|christmas|thanksgiving|halloween)$/i;

// The memory is a list of segments:
//   { kind: "plain", text }                      untouched words
//   { kind: "swap", old, new, category, fresh }  struck phrase + its cliché
function relatableText() {
  return state.relatable.segments.map((s) => (s.kind === "plain" ? s.text : s.new)).join("") +
    (state.relatable.ending ? " " + state.relatable.ending : "");
}
const relatableFinal = relatableText; // used by the service record

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Tidy a phrase so it fits the slot: drop "I was", "there were", a leading preposition, etc.
function trimPhrase(p) {
  p = String(p || "").trim().replace(/^["'“”‘’]+|["'“”‘’.,!?;:]+$/g, "").trim();
  p = p.replace(/^(i|we)\s+(was|were|felt|feel|am)\s+/i, "");
  p = p.replace(/^(my|our)\s+body\s+(felt|was)\s+/i, "");
  p = p.replace(/^there\s+(was|were)\s+/i, "");
  p = p.replace(/^(was|were|felt)\s+/i, "");
  p = p.replace(/^(at|in|on|near|by|to|from|with|during|around|inside|outside)\s+/i, "");
  return p.trim();
}

// Find the phrase inside ONE untouched segment (never inside a cliché we already wrote).
function locate(phrase) {
  const re = new RegExp(`(?<![\\w'])${escRe(phrase)}(?![\\w'])`, "i");
  const segs = state.relatable.segments;
  for (let i = 0; i < segs.length; i++) {
    if (segs[i].kind !== "plain") continue;
    const m = re.exec(segs[i].text);
    if (m) return { seg: i, start: m.index, end: m.index + m[0].length };
  }
  return null;
}

// STEP 2: validate the model's answer in code.
function checkPick(pick) {
  const R = state.relatable;
  if (!pick || typeof pick !== "object") return { ok: false, why: "no JSON" };
  const rawPhrase = String(pick.phrase || "").trim();
  const category = String(pick.category || "").toLowerCase().trim();
  if (!rawPhrase || /^none$/i.test(rawPhrase)) return { none: true };
  if (!CATEGORIES.includes(category)) return { ok: false, why: `unknown category "${category}"` };
  if (R.used.includes(category)) return { ok: false, why: `category "${category}" already used` };
  const phrase = trimPhrase(rawPhrase);
  if (!phrase || /^(i|me|my|we|our|the|a|an|it|there|was|were|felt)$/i.test(phrase)) return { ok: false, why: `"${rawPhrase}" is not a detail` };
  const loc = locate(phrase);
  if (!loc) return { ok: false, why: `"${phrase}" is not in the text` };
  return { ok: true, phrase, category, loc };
}

// STEP 1: ask the local model what to replace.
async function askModelForDetail() {
  const R = state.relatable;
  const replaced = R.segments.filter((s) => s.kind === "swap").flatMap((s) => [s.old, s.new]);
  const user =
    `Memory: ${relatableText()}\n` +
    `Already replaced: ${replaced.length ? replaced.map((p) => `"${p}"`).join(", ") : "none"}\n` +
    `Categories already used: ${R.used.length ? R.used.join(", ") : "none"}\n` +
    `Categories still left: ${CATEGORIES.filter((c) => !R.used.includes(c)).join(", ")}`;
  const content = await chatCompletion({
      model: MODEL_ID,
      messages: [
        { role: "system", content: RELATABLE_SYSTEM_PROMPT },
        { role: "user", content: user },
      ],
      max_tokens: 192,
      temperature: 0.3,
      thinking_budget_tokens: 0,
      response_format: { type: "json_object" },
    });
  console.log("[make it relatable] model said:", content);
  try {
    return JSON.parse(content);
  } catch (_) {
    const p = content.match(/"phrase"\s*:\s*"([^"]*)"/);
    const c = content.match(/"category"\s*:\s*"([^"]*)"/);
    return p ? { phrase: p[1], category: c ? c[1] : "" } : null;
  }
}

// Offline backup only (Llama App not running): simple rules find one detail per category.
function fallbackPick(cats = CATEGORIES) {
  const R = state.relatable;
  const text = relatableText();
  const tries = [];
  // the guided sentences name the place and the person
  const at = text.match(/\bI was (?:at|in) ([^.!?,;]+?)(?=\s+(?:with|and|for|when|while|because)\b|[.!?,;]|$)/i);
  if (at) tries.push({ category: "place", phrase: at[1] });
  const there = text.match(/(?:^|[.!?]\s+)([^.!?]+?) (?:was|were) there\b/i);
  if (there) tries.push({ category: "person", phrase: there[1] });
  const withWho = text.match(/\bwith ((?:my |our )?[A-Za-z][\w']+(?: (?:and|&) [A-Z][\w']+)?)/);
  if (withWho) tries.push({ category: "person", phrase: withWho[1] });
  const plain = R.segments.filter((s) => s.kind === "plain").map((s) => s.text);

  // proper-name runs, with what comes before and after them
  const runs = [];
  plain.forEach((seg) => {
    const toks = RiTa.tokenize(seg);
    const tags = RiTa.pos(toks);
    for (let i = 0; i < toks.length; i++) {
      if (!/^nnp/.test(tags[i]) || toks[i] === "I") continue;
      let j = i;
      while (j + 1 < toks.length && /^nnp/.test(tags[j + 1])) j++;
      runs.push({ phrase: toks.slice(i, j + 1).join(" "), prev: toks[i - 1] || "", prevTag: tags[i - 1] || "", nextTag: tags[j + 1] || "" });
      i = j;
    }
  });
  const nameRuns = runs.filter((r) => !MONTH_RE.test(r.phrase) && !/^(dt|prp\$)$/.test(r.prevTag) && !/^nn/.test(r.nextTag));
  nameRuns.filter((r) => /^(at|in|on|near|to|from|around|outside|inside)$/i.test(r.prev)).forEach((r) => tries.push({ category: "place", phrase: r.phrase }));
  nameRuns.filter((r) => !/^(at|in|on|near|to|from|around|outside|inside)$/i.test(r.prev)).forEach((r) => tries.push({ category: "person", phrase: r.phrase }));

  const itWas = text.match(/\bIt was ([^.!?]+)/i);
  if (itWas) tries.push({ category: "time", phrase: itWas[1] });
  const when = text.match(/\b(?:a|an|one|that)\s+(?:\w+\s+){0,2}?(?:night|evening|morning|afternoon|day)\b/i);
  if (when) tries.push({ category: "time", phrase: when[0] });

  const rem = text.match(/\bI still remember ([^.!?]+)/i);
  if (rem) {
    const clauses = rem[1].split(/,|;/).map((c) => c.trim()).filter(Boolean);
    const there = clauses.find((c) => /^there\s+(was|were)\s+/i.test(c));
    tries.push({ category: "detail", phrase: there || clauses[clauses.length - 1] });
  }

  const body = text.match(/\bbody felt\s+([^,.;!?]+?)(?=\s*(?:,|;|\.|!|\?|\bbut\b|$))/i);
  if (body) tries.push({ category: "body", phrase: body[1] });

  const feelings = [...text.matchAll(/\b(?:I|we)\s+(?:was|were|felt|am)\s+((?:so\s+|very\s+|really\s+)?([a-z]+))\b/gi)]
    .filter((m) => /^(jj|vbn)/.test(RiTa.pos(m[2])[0] || ""));
  if (feelings.length) tries.push({ category: "feeling", phrase: feelings[feelings.length - 1][1] });

  for (const cat of cats) {
    for (const t of tries.filter((x) => x.category === cat)) {
      const c = checkPick(t);
      if (c.ok) return c;
    }
  }
  return null;
}

// would this cliché repeat a phrase or a cliché word already in the memory?
function reusesText(candidate, phrase) {
  const rest = (" " + relatableText().replace(phrase, " ") + " ").toLowerCase();
  const words = candidate.toLowerCase().match(/[a-z'-]+/g) || [];
  for (let i = 0; i < words.length - 1; i++) {
    if (STOPWORDS.has(words[i]) && STOPWORDS.has(words[i + 1])) continue;
    if (new RegExp(`[^a-z]${escRe(words[i] + " " + words[i + 1])}[^a-z]`).test(rest)) return true;
  }
  return words.some((w) => FLAIR_WORDS.has(w) && new RegExp(`[^a-z]${escRe(w)}[^a-z]`).test(rest));
}

// "the coffee bean" -> "freshly ground coffee": the same thing, said the way everyone says it
function clicheNoun(item, g) {
  const words = item.toLowerCase().replace(/^(the|a|an|some|my|our|his|her|their)\s+/, "").replace(/[^a-z' -]/g, "").trim();
  if (!words) return null;
  if (NOUN_CLICHES[words]) return NOUN_CLICHES[words];
  const toks = RiTa.tokenize(words), tags = RiTa.pos(toks);
  const nouns = toks.filter((t, i) => /^nn/.test(tags[i]));
  for (const n of [...nouns].reverse()) if (NOUN_CLICHES[n]) return NOUN_CLICHES[n];
  for (const n of [...nouns].reverse()) if (NOUN_CLICHES[RiTa.singularize(n)]) return NOUN_CLICHES[RiTa.singularize(n)];
  const head = nouns[nouns.length - 1];
  return head ? `the ${g.expand({ start: "flair" })} ${head}` : null;
}

// STEP 3: a cliché of the same category that fits the scene; never repeats the text
function clicheFor(pick) {
  const { category, phrase } = pick;
  const R = state.relatable;
  const g = RiTa.grammar(CLICHE_RULES);
  const lower = phrase.toLowerCase();
  let make; // a function that writes one candidate

  if (category === "place") {
    let kind = "spot";
    for (const w of lower.match(/[a-zé]+/g) || []) if (KIND_WORDS[w]) kind = KIND_WORDS[w];
    make = () => g.expand({ start: "place" }).replace(/KINDS/g, pluralOf(kind)).replace(/KIND/g, kind);
  } else if (category === "person") {
    const rule = FAMILY_WORDS.test(phrase) ? "family" : PARTNER_WORDS.test(phrase) ? "partner" : "person";
    make = () => g.expand({ start: rule });
  } else if (category === "time") {
    // keep the user's weather, season and part of day: sunny stays sunny
    const w = /\b(sunny|sun|bright|clear|sunlit)\b/.test(lower) ? "sunny" : /\b(rain|rainy|drizzly|stormy|wet)\b/.test(lower) ? "rainy"
      : /\b(snow|snowy)\b/.test(lower) ? "snowy" : /\b(cold|chilly|freezing|frozen|icy|crisp)\b/.test(lower) ? "cold"
      : /\b(windy|breezy)\b/.test(lower) ? "windy" : /\b(cloudy|gray|grey|foggy|overcast)\b/.test(lower) ? "cloudy"
      : /\b(hot|humid|sweltering)\b/.test(lower) ? "hot" : "plainW";
    const MONTH_SEASON = { december: "winter", january: "winter", february: "winter", march: "spring", april: "spring", may: "spring",
      june: "summer", july: "summer", august: "summer", september: "fall", october: "fall", november: "fall" };
    const sm = lower.match(/\b(spring|summer|autumn|fall|winter)\b/) || [];
    const mm = lower.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/) || [];
    const season = sm[1] || MONTH_SEASON[mm[1]] || "";
    const dm = lower.match(/\b(morning|afternoon|evening|night|day|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
    const daypart = dm ? (/day$/.test(dm[1]) && dm[1] !== "day" ? cap(dm[1]) : dm[1]) : "day";
    make = () => g.expand({ start: "time" }).replace(/\bW\b/, g.expand({ start: w }))
      .replace(/SEASON /, season ? season + " " : "").replace(/DAYPARTS/, pluralOf(daypart)).replace(/DAYPART/, daypart);
  } else if (category === "detail") {
    // "the smell of the coffee bean and the sandwich" -> "the smell of freshly ground coffee and a classic deli sandwich"
    const m = phrase.match(/^(?:the\s+)?(smell|scent|aroma|sound|noise|taste|sight|color|colour|feel|touch)s?\s+of\s+(.+)$/i);
    const body = m ? m[2] : phrase;
    const tail = (body.match(/\s+((?:all )?around me|nearby|everywhere|behind me|next to me)$/i) || [])[0] || "";
    const items = body.slice(0, body.length - tail.length).split(/\s*,\s*|\s+and\s+/).filter(Boolean);
    make = () => {
      const parts = items.map((it) => clicheNoun(it, g));
      if (parts.some((p) => !p)) return null;
      const list = parts.join(" and ");
      return (m ? `the ${SENSE_WORDS[m[1].toLowerCase()]} of ${list}` : list) + tail;
    };
  } else if (category === "body") {
    const cls = (BODY_CLASSES.find(([, re]) => re.test(lower)) || ["bodyAny"])[0];
    make = () => g.expand({ start: cls });
  } else if (category === "feeling") {
    make = () => g.expand({ start: SAD_WORDS.test(lower) ? "feelingBad" : "feelingGood" });
  }

  let text = null;
  for (let i = 0; i < 60; i++) {
    const c = make();
    if (!c) return null;
    if (R.usedCliches.includes(c)) continue;
    text = c;
    if (!reusesText(c, phrase)) break; // never reuse a word or phrase already in the text
  }
  return text;
}
// RiTa turns "cafe" into "caves"; fix the -fe words
function pluralOf(phrase) {
  const ws = phrase.split(" ");
  const last = ws.pop();
  return [...ws, /fe$/i.test(last) ? last + "s" : RiTa.pluralize(last)].join(" ");
}
function article(word) {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

// STEP 4: replace the whole phrase as one unit.
function applySwap(pick, cliche) {
  const segs = state.relatable.segments;
  const { seg, start, end } = pick.loc;
  const src = segs[seg].text;
  let before = src.slice(0, start);
  let old = src.slice(start, end);
  let after = src.slice(end);

  // a place takes its address with it: "Joe's Coffee on Bedford Ave" is all personal
  if (pick.category === "place") {
    const addr = after.match(/^\s+(?:on|at|off|near)\s+[A-Z0-9][\w']*(?: [A-Z0-9][\w']*)*/); // stops at the period
    if (addr) { old += addr[0]; after = after.slice(addr[0].length); }
  }
  // an article right in front belongs to the phrase when the cliché brings its own
  const art = before.match(/(?<![\w'])(a|an|the|my|our|some)\s+$/i);
  if (art && /^(a|an|the|my|one|someone|some|just|family|freshly|fresh|live)\b/i.test(cliche)) {
    old = art[0] + old;
    before = before.slice(0, art.index);
  }

  // match capitalization at the start of a sentence
  const prefix = segs.slice(0, seg).map((s) => (s.kind === "plain" ? s.text : s.new)).join("") + before;
  if (/(^|[.!?]["')]?)\s*$/.test(prefix)) cliche = cap(cliche);

  const parts = [];
  if (before) parts.push({ kind: "plain", text: before });
  parts.push({ kind: "swap", old, new: cliche, category: pick.category, fresh: true });
  if (after) parts.push({ kind: "plain", text: after });
  segs.splice(seg, 1, ...parts);
}

let relating = false;
async function makeRelatable() {
  const R = state.relatable;
  const btn = $("btn-relatable");
  if (relating || R.ending) return;
  relating = true;
  btn.disabled = true;
  $("st-relatable").textContent = "Finding something personal…";

  try {
    let pick = null;
    let none = R.used.length >= CATEGORIES.length;
    const left = CATEGORIES.filter((c) => !R.used.includes(c));
    const namesLeft = () => fallbackPick(["place", "person"].filter((c) => !R.used.includes(c)));

    if (!none && modelOnline) {
      for (let attempt = 0; attempt < 2 && !pick; attempt++) {
        let answer = null;
        try {
          answer = await askModelForDetail();
        } catch (err) {
          console.warn("[make it relatable] model error:", err);
        }
        const c = checkPick(answer);
        if (c.ok) pick = c;
        else if (c.none) break;
        else console.log("[make it relatable] rejected:", c.why);
      }
    }
    // place and people names always go first
    const names = !none && namesLeft();
    if (names && (!pick || !["place", "person"].includes(pick.category))) {
      if (pick) console.log("[make it relatable] names first: using", names.phrase, "instead of", pick.phrase);
      pick = names;
    }
    // the model found nothing (or is offline): look for what is left before ending
    if (!none && !pick) pick = fallbackPick(left);
    if (!pick) none = true;

    if (none) {
      // STEP 5: nothing personal left -> the closing line, then stop
      const g = RiTa.grammar(CLICHE_RULES);
      let ending = "";
      for (let i = 0; i < 30; i++) {
        ending = g.expand({ start: "ending" });
        if (!reusesText(ending, "")) break; // checked before it joins the text
      }
      R.ending = ending;
    } else {
      const cliche = clicheFor(pick);
      if (!cliche) {
        // nothing of the user's own words left in that phrase: skip it, don't count the click
        R.used.push(pick.category);
        $("st-relatable").textContent = "Our service is busy. Please click again!";
        return;
      }
      applySwap(pick, cliche);
      R.used.push(pick.category);
      R.usedCliches.push(cliche);
    }
    bump("relatable");
    renderRelatable();
    $("st-relatable").textContent = R.ending ? "" : `${R.used.length} of ${CATEGORIES.length} details made relatable!`;
  } finally {
    relating = false;
    if (R.ending) {
      btn.disabled = true;
      btn.innerHTML = "Your memory is now <span>fully relatable</span>!";
    } else {
      btn.disabled = false;
    }
  }
}

function renderRelatable() {
  const R = state.relatable;
  const box = $("out-relatable");
  box.innerHTML = "";
  R.segments.forEach((s) => {
    if (s.kind === "plain") {
      box.appendChild(document.createTextNode(s.text));
      return;
    }
    const del = document.createElement("s");
    del.textContent = s.old;
    const ins = document.createElement("ins");
    ins.textContent = s.new;
    if (s.fresh) {
      ins.classList.add("new");
      s.fresh = false;
    }
    box.append(del, " ", ins);
  });
  if (R.ending) {
    const e = document.createElement("ins");
    e.className = "ending new";
    e.textContent = R.ending;
    box.append(" ", e);
  }
}

$("btn-more").addEventListener("click", rememberMore);
$("btn-forever").addEventListener("click", rememberForever);
$("btn-relatable").addEventListener("click", makeRelatable);

/* =====================================================================
   CHECKOUT: the service record, printed out of a little printer.
   Personal for every memory:
     - 3D souvenirs chosen from the words of the ORIGINAL memory (receipt3d.js)
     - a rubber stamp with the user's own place and time
     - an ink color and a barcode made from the memory itself
   ===================================================================== */
function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

const INKS = ["#d8262f", "#2340c9", "#13804a", "#c4410f", "#b0237a", "#5b2bbf"];

// the user's own place and time, for the stamp
function placeAndTime(text) {
  const b = state.blanks || {};
  let where = b.where || (text.match(/\bI was (?:at|in) ([^.,;!?]+)/i) || [])[1] || "";
  let when = b.when || (text.match(/\bIt was ([^.,;!?]+)/i) || [])[1] || "";
  if (!where) {
    const toks = RiTa.tokenize(text), tags = RiTa.pos(toks);
    const i = tags.findIndex((t, k) => /^nnp/.test(t) && toks[k] !== "I");
    if (i >= 0) where = toks[i];
  }
  const cut = (s) => s.split(/\s+(?:with|and|for|to|when|while|because|but)\s+/i)[0];
  where = cut(where); when = cut(when);
  const short = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + "…" : s);
  return {
    where: short((where || "New York").replace(/^(the|a|an)\s+/i, "").toUpperCase(), 16),
    when: short((when || "once").replace(/^(a|an|the|one)\s+/i, "").toUpperCase(), 22),
  };
}

function stampSVG(top, bottom, ink, dateText) {
  const id = "s" + Math.random().toString(36).slice(2, 7);
  return `<svg class="r-stamp" viewBox="0 0 200 200" style="color:${ink}" aria-hidden="true">
    <defs>
      <path id="${id}t" d="M 24,100 A 76,76 0 0 1 176,100"/>
      <path id="${id}b" d="M 16,100 A 84,84 0 0 0 184,100"/>
      <filter id="${id}f"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${hashString(top + bottom) % 97}"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -0.7 1.15"/>
        <feComposite in="SourceGraphic" operator="in"/></filter>
    </defs>
    <g filter="url(#${id}f)">
      <circle cx="100" cy="100" r="95" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="100" cy="100" r="64" fill="none" stroke="currentColor" stroke-width="2"/>
      <text fill="currentColor" font-size="14" font-weight="700" letter-spacing="1.5"><textPath href="#${id}t" startOffset="50%" text-anchor="middle">★ ${esc(top)} ★</textPath></text>
      <text fill="currentColor" font-size="12" font-weight="700" letter-spacing="1.5"><textPath href="#${id}b" startOffset="50%" text-anchor="middle">· ${esc(bottom)} ·</textPath></text>
      <text x="100" y="80" fill="currentColor" font-size="11" font-weight="700" text-anchor="middle" letter-spacing="2.5">ORIGINAL</text>
      <line x1="66" y1="88" x2="134" y2="88" stroke="currentColor" stroke-width="1.5"/>
      <text x="100" y="111" fill="currentColor" font-size="20" font-weight="900" text-anchor="middle">${esc(dateText)}</text>
      <line x1="66" y1="119" x2="134" y2="119" stroke="currentColor" stroke-width="1.5"/>
      <text x="100" y="133" fill="currentColor" font-size="9" font-weight="700" text-anchor="middle" letter-spacing="1.5">NOT STORED</text>
    </g>
  </svg>`;
}

function barcodeSVG(seedText) {
  const rnd = seededRandom(hashString(seedText));
  let x = 0, bars = "";
  while (x < 300) {
    const w = 1 + Math.floor(rnd() * 3.2);
    if (rnd() > 0.42) bars += `<rect x="${x}" y="0" width="${w}" height="46"/>`;
    x += w + 1;
  }
  return `<svg class="r-barcode" viewBox="0 0 300 46" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
}

function buildRecord(icons) {
  const now = new Date();
  const order = String(100000 + (hashString(state.original + now.getTime()) % 900000));
  const more = currentMoreText();
  const foreverWords = state.forever.tokens.filter((t) => t.alive).map((t) => t.text);
  const forever = joinTokens(foreverWords);
  const relatable = relatableFinal();
  const c = { m: state.more.clicks, f: state.forever.clicks, r: state.relatable.clicks };
  const ink = INKS[hashString(state.original) % INKS.length];
  const { where, when } = placeAndTime(state.original);
  const dd = (n) => String(n).padStart(2, "0");
  const dateText = `${dd(now.getDate())}.${dd(now.getMonth() + 1)}.${String(now.getFullYear()).slice(2)}`;

  icons = icons || [];
  const bigLen = forever.replace(/\s/g, "").length + foreverWords.length;
  const bigSize = Math.max(18, Math.min(40, Math.floor(300 / (bigLen * 0.95))));
  const rot = -14 + (hashString(order) % 12);

  const record = {
    order,
    date: now.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }),
    original: state.original,
    items: [
      { label: "Remember more!", clicks: c.m, text: more, note: state.more.added ? `+${state.more.added} details added (we forgot which)` : "" },
      { label: "Remember forever!", clicks: c.f, text: forever, note: "" },
      { label: "Make it relatable!", clicks: c.r, text: relatable, note: "" },
    ],
    total: c.m + c.f + c.r,
    souvenirs: icons.map((i) => i.name),
  };

  $("receipt").style.setProperty("--ink", ink);
  $("receipt").innerHTML = `
    ${icons.length ? souvenirPileHTML(icons, state.original) : ""}
    <div class="r-kicker">ONE-CLICK MEMORY SERVICE™</div>
    <div class="r-title">SERVICE<br>RECORD</div>
    <div class="r-meta"><span>No.${order}</span><span>${esc(record.date)}</span></div>

    <div class="r-original">
      <div class="r-bar">WRITTEN BY YOU</div>
      <p class="r-orig">${esc(record.original)}</p>
      ${stampSVG(where, when, ink, dateText)}
    </div>

    <div class="r-rule"><span>REMEMBERED FOREVER</span><b>×${c.f}</b></div>
    <div class="r-big" style="font-size:${bigSize}px">${esc(forever.toUpperCase())}</div>

    <div class="r-rule"><span>REMEMBERED MORE</span><b>×${c.m}</b></div>
    <p class="r-out">${esc(more)}</p>
    ${record.items[0].note ? `<p class="r-note">${esc(record.items[0].note)}</p>` : ""}

    <div class="r-rule"><span>MADE RELATABLE</span><b>×${c.r}</b></div>
    <p class="r-out">${esc(relatable)}</p>

    <div class="r-totals">
      <div><span>TOTAL CLICKS</span><span>${record.total}</span></div>
      <div><span>MEMORIES STORED</span><span>0</span></div>
      ${icons.length ? `<div><span>SOUVENIRS</span><span>${esc(icons.map((i) => i.name).join(" · ").toUpperCase())}</span></div>` : ""}
      <div class="r-due"><span>AMOUNT DUE</span><span>$0.00</span></div>
    </div>

    <div class="r-bar">THANK YOU FOR LEAVING NEW YORK WITH US!</div>
    <p class="r-foot">Nothing was stored. Close this page and it is gone.</p>
    ${barcodeSVG(record.original + order)}
    <div class="r-code">${order.split("").join(" ")}</div>`;
  $("receipt").querySelector(".r-stamp").style.transform = `rotate(${rot}deg)`;
  // if the icon files are missing, draw the 3D souvenirs instead (receipt3d.js)
  const pile = $("receipt").querySelector(".r-pile");
  if (pile) pile.querySelectorAll("img").forEach((img) => img.addEventListener("error", () => {
    if (!pile.isConnected || pile.dataset.fallback) return;
    pile.dataset.fallback = "1";
    const art = typeof renderSouvenirs === "function" ? renderSouvenirs(state.original) : null;
    pile.innerHTML = art ? `<img class="r-fallback" src="${art.url}" alt="">` : "";
  }, { once: true }));
  return record;
}

/* ---------- printer sound (made with Web Audio, no files) ---------- */
let soundOn = true;
let audioCtx = null;
let soundOut = null;
function getAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}
function noiseBuffer(ctx) {
  const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
// thermal print head ticks + stepper motor whine + a "ding" at the end
function playPrintSound(steps, stepMs, delay) {
  const ctx = getAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay / 1000, step = stepMs / 1000, dur = steps * step;
  const out = ctx.createGain();
  out.gain.value = soundOn ? 1 : 0;
  out.connect(ctx.destination);
  soundOut = out;

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(ctx);
  noise.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 3400; bp.Q.value = 0.9;
  const head = ctx.createGain(); head.gain.value = 0;
  noise.connect(bp).connect(head).connect(out);
  for (let i = 0; i < steps; i++) {
    const t = t0 + i * step, peak = 0.16 + Math.random() * 0.08;
    head.gain.setValueAtTime(0.0001, t);
    head.gain.linearRampToValueAtTime(peak, t + 0.004);
    head.gain.exponentialRampToValueAtTime(0.0001, t + step * 0.75);
  }

  const motor = ctx.createOscillator(); motor.type = "square"; motor.frequency.value = 190;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700;
  const mg = ctx.createGain(); mg.gain.value = 0;
  motor.connect(lp).connect(mg).connect(out);
  mg.gain.setValueAtTime(0, t0);
  mg.gain.linearRampToValueAtTime(0.03, t0 + 0.06);
  mg.gain.setValueAtTime(0.03, t0 + dur);
  mg.gain.linearRampToValueAtTime(0, t0 + dur + 0.08);

  noise.start(t0); motor.start(t0);
  noise.stop(t0 + dur + 0.2); motor.stop(t0 + dur + 0.2);

  [1318.5, 1975.5].forEach((f, k) => {
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f;
    const g = ctx.createGain(), td = t0 + dur + 0.3;
    g.gain.setValueAtTime(0, td);
    g.gain.linearRampToValueAtTime(0.14 / (k + 1), td + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, td + 1.5);
    o.connect(g).connect(out); o.start(td); o.stop(td + 1.6);
  });
}
$("sound").addEventListener("click", () => {
  soundOn = !soundOn;
  $("sound").textContent = soundOn ? "♪ SOUND: ON" : "♪ SOUND: OFF";
  $("sound").setAttribute("aria-pressed", String(soundOn));
  if (soundOut) soundOut.gain.value = soundOn ? 1 : 0;
});

/* ---------- the printer ---------- */
// The record screen fills exactly one window. The printer sits at the bottom;
// the paper grows up out of it, and once it is torn off, the paper scrolls (not the page).
function fitRecordScreen() {
  const rec = $("record");
  if (!rec.classList.contains("active")) return;
  const top = rec.getBoundingClientRect().top;
  const foot = document.querySelector("footer").offsetHeight;
  rec.style.height = Math.max(420, window.innerHeight - top - foot - 6) + "px";
  fitMachine();
}
const PRINTER_H = 230 - 34; // printer height below the slot
let machineScale = 1;
function fitMachine() {
  const stage = $("print-stage");
  machineScale = Math.min(1, (stage.clientWidth - 16) / 500);
  $("machine").style.setProperty("--s", machineScale.toFixed(4));
  const torn = stage.classList.contains("torn");
  // how much paper fits on screen (in unscaled pixels)
  const padTop = parseFloat(getComputedStyle(stage).paddingTop) || 0; // room for the sound button on phones
  const room = (stage.clientHeight - padTop - 8) / machineScale - (torn ? 24 : PRINTER_H);
  $("paper-window").style.maxHeight = Math.max(120, room) + "px";
}
// keep the paper inside the stage when the space changes (buttons appear, window resizes)
function refitPaper() {
  fitMachine();
  const win = $("paper-window");
  const max = parseFloat(win.style.maxHeight);
  if ($("print-stage").classList.contains("gone")) {
    win.style.height = Math.min($("receipt").offsetHeight + 10, max) + "px";
  } else if (win.offsetHeight > max) {
    win.style.height = max + "px";
    win.scrollTop = win.scrollHeight; // the newest line stays at the slot
  }
}
window.addEventListener("resize", () => { fitRecordScreen(); refitPaper(); });

let printJob = null;
function resetPrinter() {
  if (printJob) cancelAnimationFrame(printJob);
  printJob = null;
  $("print-stage").classList.remove("torn", "gone");
  const win = $("paper-window");
  win.style.height = "0px";
  win.scrollTop = 0;
  $("p-screen").textContent = "READY";
  $("tear").hidden = true;
  $("scroll-hint").hidden = true;
  $("record-buttons").hidden = true;
}
function startPrinting() {
  const win = $("paper-window");
  const H = $("receipt").offsetHeight;
  fitMachine();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stepPx = reduce ? 40 : 10;
  const stepMs = reduce ? 30 : 48;
  const steps = Math.ceil(H / stepPx);
  const delay = 350;
  playPrintSound(steps, stepMs, delay);
  const t0 = performance.now() + delay;
  const frame = (now) => {
    const i = Math.max(0, Math.min(steps, Math.floor((now - t0) / stepMs)));
    const printed = Math.min(H, i * stepPx);
    const room = parseFloat(win.style.maxHeight) || H;
    win.style.height = Math.min(printed, room) + "px";
    // the newest line is always at the slot; older lines rise up and out of view
    win.scrollTop = Math.max(0, printed - room);
    $("p-screen").textContent = i < steps ? `PRINT ${String(Math.round((i / steps) * 100)).padStart(2, "0")}%` : "DONE ✓";
    if (i < steps) printJob = requestAnimationFrame(frame);
    else {
      printJob = null;
      $("tear").hidden = false;
      refitPaper();
    }
  };
  printJob = requestAnimationFrame(frame);
}

function playTearSound() {
  const ctx = getAudio();
  if (!ctx || !soundOn) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx);
  const hp = ctx.createBiquadFilter(); hp.type = "highpass";
  hp.frequency.setValueAtTime(900, t); hp.frequency.linearRampToValueAtTime(4200, t + 0.35);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  src.connect(hp).connect(g).connect(ctx.destination);
  src.start(t); src.stop(t + 0.45);
}

// tear it off: the printer drops away, the paper gets a torn edge and becomes scrollable
$("tear").addEventListener("click", () => {
  playTearSound();
  $("tear").hidden = true;
  const stage = $("print-stage"), win = $("paper-window");
  stage.classList.add("torn");
  setTimeout(() => {
    stage.classList.add("gone");
    $("record-buttons").hidden = false;
    $("scroll-hint").hidden = false;
    refitPaper();
    $("scroll-hint").hidden = $("receipt").offsetHeight + 10 <= parseFloat(win.style.maxHeight);
    refitPaper();
    win.scrollTo({ top: 0, behavior: "smooth" });
    win.focus({ preventScroll: true });
  }, 700);
});

let lastRecord = null;
let checkingOut = false;
$("checkout").addEventListener("click", async () => {
  if (checkingOut) return;
  checkingOut = true;
  getAudio(); // sound needs a click to start
  resetPrinter();
  $("receipt").innerHTML = "";
  show("record");
  fitRecordScreen();
  $("p-screen").textContent = "READING…";
  try {
    if (window.loadSouvenirData) await window.loadSouvenirData();
    const icons = await pickSouvenirIcons(state.original);
    lastRecord = buildRecord(icons);
    // wait for the pictures, so the paper has its final height before printing
    await Promise.all([...$("receipt").querySelectorAll("img")].map((img) =>
      img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; })));
    await new Promise((r) => requestAnimationFrame(r));
    startPrinting();
  } finally {
    checkingOut = false;
  }
});

$("print").addEventListener("click", () => window.print());

$("download").addEventListener("click", () => {
  if (!lastRecord) return;
  const r = lastRecord;
  const line = "-".repeat(40);
  const txt = [
    "ONE-CLICK MEMORY SERVICE(tm)",
    "*** SERVICE RECORD ***",
    `No.${r.order}   ${r.date}`,
    line,
    "WRITTEN BY YOU",
    r.original,
    line,
    ...r.items.flatMap((it) => [`${it.label.toUpperCase()}  x${it.clicks}`, it.text, ...(it.note ? [it.note] : []), line]),
    `Total clicks: ${r.total}   Amount due: $0.00   Memories stored: 0`,
    ...(r.souvenirs.length ? [`Souvenirs: ${r.souvenirs.join(", ")}`] : []),
    line,
    "Nothing was stored. Close this page and it is gone.",
    "Thank you for leaving New York with us!",
  ].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain" }));
  a.download = `service-record-${r.order}.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$("restart").addEventListener("click", () => {
  document.querySelectorAll("#blanks input").forEach((i) => (i.value = ""));
  $("memory-edit").value = "";
  state.original = "";
  state.blanks = null;
  lastRecord = null;
  resetPrinter();
  $("receipt").innerHTML = "";
  show("landing");
});

/* =====================================================================
   The memory engine (the language model), two ways:
   1. Llama App on this computer (Qwen2.5-1.5B), found at API_BASE
   2. WebLLM: the same Qwen2.5-1.5B downloaded into the visitor's browser
      and run there with WebGPU. The memory never leaves their computer.
   Without either, the buttons use their backup rules.
   ===================================================================== */
const WEBLLM_URL = "https://esm.run/@mlc-ai/web-llm@0.2.79";
const WEBLLM_MODEL = "Qwen2.5-1.5B-Instruct-q4f16_1-MLC";
let engineMode = "none"; // "llama" | "webllm" | "none"
let webllmEngine = null;

// one call for both engines, OpenAI-style: returns the reply text
async function chatCompletion(body, signal) {
  if (engineMode === "llama") {
    const res = await fetch(API_BASE + "/chat/completions", {
      method: "POST",
      signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    return data.choices[0].message.content || "";
  }
  if (engineMode === "webllm" && webllmEngine) {
    const { model, thinking_budget_tokens, ...rest } = body; // WebLLM knows its model already
    const reply = await webllmEngine.chat.completions.create(rest);
    return reply.choices[0].message.content || "";
  }
  throw new Error("no memory engine");
}

function setEngineStatus(kind, html) {
  const el = $("engine-status");
  el.className = "engine " + kind;
  el.innerHTML = html;
}

async function loadBrowserEngine() {
  const btn = $("load-engine");
  if (btn) btn.disabled = true;
  setEngineStatus("off", "○ loading the memory engine… 0%");
  try {
    const webllm = await import(WEBLLM_URL);
    webllmEngine = await webllm.CreateMLCEngine(WEBLLM_MODEL, {
      initProgressCallback: (r) => {
        const pct = Math.round((r.progress || 0) * 100);
        setEngineStatus("off", `○ loading the memory engine… ${pct}%`);
      },
    });
    engineMode = "webllm";
    modelOnline = true;
    MODEL_ID = WEBLLM_MODEL;
    setEngineStatus("on", "● memory engine online (Qwen, running in your browser)");
  } catch (err) {
    console.warn("[engine] WebLLM could not start:", err);
    webllmEngine = null;
    setEngineStatus("off", '○ the memory engine could not start in this browser: using backup memories. <button id="load-engine" class="engine-btn">try again</button>');
    $("load-engine").addEventListener("click", loadBrowserEngine);
  }
}

/* =====================================================================
   Is the local model running?
   ===================================================================== */
async function checkEngine() {
  // 1. Llama App on this computer?
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(API_BASE + "/models", { signal: ctrl.signal });
    clearTimeout(timer);
    const data = await res.json();
    MODEL_ID = data.data && data.data[0] && data.data[0].id;
    if (MODEL_ID) {
      engineMode = "llama";
      modelOnline = true;
      setEngineStatus("on", `● memory engine online (${esc(MODEL_ID)})`);
      return;
    }
  } catch (_) {}
  // 2. Can this browser run the model itself? Ask first: it is a big download.
  if (navigator.gpu) {
    setEngineStatus("off", '○ memory engine asleep: using backup memories. <button id="load-engine" class="engine-btn"><b>CLICK</b> to wake it up! (about 1 GB, downloads once)</button>');
    $("load-engine").addEventListener("click", loadBrowserEngine);
  } else {
    setEngineStatus("off", "○ memory engine offline: this browser can't run it (try desktop Chrome or Edge). Using backup memories.");
  }
}
checkEngine();
