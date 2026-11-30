/* =====================================================================
   souvenirs.js — the objects printed on the service record.
   Language only, no image generation:
     1. the local model (or RiTa, if it is offline) reads the ORIGINAL memory
        and names the concrete things in it ("sandwich", "sun", "coffee")
     2. the code checks each thing really comes from the user's words
     3. each word is matched to a ready-made 3D icon by its name and keywords
        (Microsoft Fluent Emoji 3D, MIT, see souvenir-catalog.js)
   ===================================================================== */

const THINGS_SYSTEM_PROMPT =
  "You find the concrete things in a memory that could be shown as small objects.\n" +
  "List up to 3: food, drinks, weather, plants, animals, objects, vehicles or buildings.\n" +
  'Use the simplest English noun for each, 1 or 2 words, for example "coffee", "sun", "sandwich", "christmas tree".\n' +
  "Only list things that are in the text. Do not list people, names, feelings or body parts.\n" +
  'Reply only as JSON: {"things": ["...", "...", "..."]}';

// everyday words -> the icon that shows them best
const SOUVENIR_SYNONYMS = {
  sunshine: "sun", sunlight: "sun", sunny: "sun", sunrise: "sunrise", sunset: "sunset",
  coffee: "hot beverage", latte: "hot beverage", espresso: "hot beverage", cappuccino: "hot beverage", cafe: "hot beverage",
  tea: "teacup without handle", matcha: "teacup without handle",
  subway: "metro", metro: "metro", cab: "taxi", taxi: "taxi", car: "automobile", bike: "bicycle",
  tree: "deciduous tree", trees: "deciduous tree", park: "deciduous tree", forest: "evergreen tree", pine: "evergreen tree",
  leaf: "fallen leaf", leaves: "fallen leaf", autumn: "fallen leaf", fall: "fallen leaf",
  snow: "snowflake", snowy: "snowflake", winter: "snowflake", cold: "snowflake", ice: "ice", frozen: "snowflake",
  rain: "umbrella with rain drops", rainy: "umbrella with rain drops", raining: "umbrella with rain drops", umbrella: "umbrella",
  wind: "leaf fluttering in wind", windy: "leaf fluttering in wind", cloud: "cloud", cloudy: "cloud", storm: "cloud with lightning and rain",
  night: "night with stars", midnight: "night with stars", moon: "crescent moon", star: "star", stars: "night with stars",
  summer: "sun", beach: "beach with umbrella", ocean: "water wave", sea: "water wave", river: "water wave", water: "droplet",
  love: "red heart", heart: "red heart", kiss: "red heart",
  music: "musical notes", song: "musical note", songs: "musical notes", concert: "microphone", band: "guitar",
  photo: "camera", photos: "camera", picture: "camera with flash", pictures: "camera", selfie: "camera",
  skyline: "cityscape", city: "cityscape", building: "office building", apartment: "house", home: "house with garden", room: "bed",
  bridge: "bridge at night", museum: "classical building", school: "school", library: "books", book: "closed book", books: "books",
  flower: "tulip", flowers: "bouquet", gift: "wrapped gift", present: "wrapped gift", birthday: "birthday cake", party: "party popper",
  pizza: "pizza", bagel: "bagel", bread: "bread", sandwich: "sandwich", donut: "doughnut", doughnut: "doughnut",
  dog: "dog", cat: "cat", pigeon: "dove", bird: "bird", squirrel: "chipmunk",
  christmas: "christmas tree", halloween: "jack-o-lantern", fireworks: "fireworks",
  phone: "mobile phone", letter: "envelope", ticket: "ticket", wine: "wine glass", beer: "beer mug", cocktail: "cocktail glass",
};
const SOUVENIR_STOP = new Set(["i", "me", "my", "it", "thing", "things", "people", "person", "body", "time", "way", "day", "lot",
  "something", "everything", "nothing", "one", "someone", "everyone", "feeling", "memory", "moment", "bit", "kind", "place", "there"]);
// words that match an icon name but mean something else in a memory
const SOUVENIR_DENY = new Set(["machine", "nose", "face", "hand", "hands", "man", "woman", "mark", "sign", "button", "box", "bag", "line", "point", "light", "case", "glass", "card", "smell", "sound", "air", "head", "eye", "eyes", "ear", "ears", "feet", "foot", "leg", "arm", "back", "march", "may", "will"]);
const SOUVENIR_FILL = ["statue of liberty", "red apple", "red heart"]; // when the memory names fewer than three things

const souvenirByName = new Map(SOUVENIR_CATALOG.map((e) => [e[1], e]));

function souvenirSrc(file) {
  return (window.SOUVENIR_URLS && window.SOUVENIR_URLS[file]) || `img/souvenirs/${file}.webp`;
}

// match one word or short phrase to an icon, or null
function matchSouvenir(raw) {
  let p = String(raw || "").toLowerCase().replace(/[^a-z' -]/g, " ").replace(/\s+/g, " ").trim()
    .replace(/^(a|an|the|some|my|our|his|her|their)\s+/, "");
  if (!p) return null;
  const sing = p.split(" ").map((w) => RiTa.singularize(w)).join(" ");
  for (const k of [p, sing]) if (SOUVENIR_SYNONYMS[k] && souvenirByName.get(SOUVENIR_SYNONYMS[k])) return souvenirByName.get(SOUVENIR_SYNONYMS[k]);
  if (souvenirByName.get(p)) return souvenirByName.get(p);
  if (souvenirByName.get(sing)) return souvenirByName.get(sing);
  // a multi-word phrase: try each of its words through the synonym list ("espresso machine" -> espresso)
  const words = sing.split(" ");
  for (const w of words) if (SOUVENIR_SYNONYMS[w] && souvenirByName.get(SOUVENIR_SYNONYMS[w])) return souvenirByName.get(SOUVENIR_SYNONYMS[w]);
  // one plain word that is part of an icon's name: "tulip" -> tulip, "bus" -> bus
  // (no loose keyword guesses: "machine" must not become a slot machine)
  if (words.length > 1) return null;
  const w = words[0];
  if (SOUVENIR_STOP.has(w) || SOUVENIR_DENY.has(w) || w.length < 3) return null;
  let best = null;
  for (const e of SOUVENIR_CATALOG) {
    const nameWords = e[1].split(" ");
    if (nameWords[nameWords.length - 1] === w && nameWords.length <= 2 && (!best || nameWords.length < best[1].split(" ").length)) best = e;
  }
  return best;
}

// does this thing come from the user's own words?
function inMemory(thing, text) {
  const words = new Set((text.toLowerCase().match(/[a-z']+/g) || []).flatMap((w) => [w, RiTa.singularize(w)]));
  return String(thing).toLowerCase().split(/\s+/).some((w) => w.length > 2 && (words.has(w) || words.has(RiTa.singularize(w))));
}

async function askModelForThings(text) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const content = await chatCompletion({
      model: MODEL_ID,
      messages: [
        { role: "system", content: THINGS_SYSTEM_PROMPT },
        { role: "user", content: "Memory: " + text },
      ],
      max_tokens: 96,
      temperature: 0.2,
      thinking_budget_tokens: 0,
      response_format: { type: "json_object" },
    }, ctrl.signal);
    console.log("[souvenirs] model said:", content);
    let things = [];
    try { things = JSON.parse(content).things || []; } catch (_) {
      things = [...content.matchAll(/"([^"]{2,30})"/g)].map((m) => m[1]).filter((t) => t !== "things");
    }
    return Array.isArray(things) ? things.map(String) : [];
  } catch (err) {
    console.warn("[souvenirs] model error:", err);
    return [];
  } finally {
    clearTimeout(timer);
  }
}

// offline: the nouns (and weather words) of the memory, most frequent first
function thingsFromWords(text) {
  const toks = RiTa.tokenize(text), tags = RiTa.pos(toks);
  const seen = new Map();
  toks.forEach((t, i) => {
    const w = t.toLowerCase();
    if (!(/^nns?$/.test(tags[i]) || SOUVENIR_SYNONYMS[w])) return;
    const prev = (toks[i - 1] || "").toLowerCase();
    const phrase = /^nn/.test(tags[i - 1] || "") ? `${prev} ${w}` : w; // "christmas tree"
    for (const p of [phrase, w]) {
      if (!seen.has(p)) seen.set(p, { p, n: 0, first: i });
      seen.get(p).n++;
    }
  });
  return [...seen.values()].sort((a, b) => b.n - a.n || a.first - b.first).map((x) => x.p);
}

/** Pick 3 icons for a memory: [{file, name, from}] */
async function pickSouvenirIcons(text) {
  const picks = [];
  const add = (thing, from) => {
    const e = matchSouvenir(thing);
    if (e && !picks.some((p) => p.file === e[0]) && picks.length < 3) picks.push({ file: e[0], name: e[1], from });
  };
  if (typeof modelOnline !== "undefined" && modelOnline) {
    const things = await askModelForThings(text);
    things.filter((t) => inMemory(t, text)).forEach((t) => add(t, "model"));
  }
  thingsFromWords(text).forEach((t) => add(t, "words"));
  SOUVENIR_FILL.forEach((t) => add(t, "fill"));
  console.log("[souvenirs] picked:", picks);
  return picks;
}

// three icons in a loose pile, like toys tipped out of a box
function souvenirPileHTML(icons, seedText) {
  const rnd = seededRandom(hashString(seedText));
  const spots = [{ l: 4, t: 16, s: 37 }, { l: 60, t: 2, s: 35 }, { l: 31, t: 30, s: 38 }]; // percent of the art box (kept above the title)
  return `<div class="r-art r-pile">${icons.map((ic, i) => {
    const sp = spots[i];
    const rot = Math.round((rnd() - 0.5) * 34);
    return `<img class="r-icon" src="${souvenirSrc(ic.file)}" alt="${esc(ic.name)}"
      style="left:${sp.l}%;top:${sp.t}%;width:${sp.s}%;transform:rotate(${rot}deg);z-index:${i === 2 ? 3 : 1}">`;
  }).join("")}</div>`;
}
