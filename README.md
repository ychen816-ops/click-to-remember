# CLICK to Remember!

A one-click memory service for people leaving New York. Graduate Studio: Technology B, Project 3 (to give).

## Run it

The site looks for a language model in two places. Without one, every button still works with its backup rules.

### Online (GitHub Pages): the model runs in the visitor's browser
Open the site in desktop Chrome or Edge, which support WebGPU. The footer says `○ memory engine asleep`. Click **"CLICK to wake it up!"**. [WebLLM](https://github.com/mlc-ai/web-llm) (`@mlc-ai/web-llm@0.2.79`) then downloads **Qwen2.5-1.5B-Instruct** (`Qwen2.5-1.5B-Instruct-q4f16_1-MLC`, about 1 GB) and runs it on the visitor's own graphics card. The download happens once; the browser caches it for later visits. The model runs entirely on the visitor's computer, so their memory is never sent anywhere. Browsers without WebGPU (most phones, Firefox, older Safari) use the backup rules.

### Locally (Open Studios): Llama App
1. Open Llama App, load **Qwen2.5-1.5B-Instruct**, and start the server. Check the address it shows (default `http://127.0.0.1:9931/v1`).
2. Open this folder in VS Code and run **Live Preview** on `index.html`.
3. The footer should read `● memory engine online (…)`. If the app runs on a different port, add it to the URL: `index.html?api=http://127.0.0.1:XXXX/v1`.

Llama App is used whenever it is found, even on the GitHub Pages site. Some browsers block a public https site from talking to `127.0.0.1`, so for Llama App the local Live Preview is the reliable way.

RiTa, Three.js, WebLLM and the fonts load from CDNs, so the site needs internet.

Files: `index.html` (screens), `style.css` (early-web look, printer and print styles), `sketch.js` (all logic and the model connection), `souvenirs.js` + `souvenir-catalog.js` + `img/souvenirs/` (icons picked from the memory's words), `receipt3d.js` (3D fallback souvenirs), `img/liberty.png` (cover statue), `INTRO.md` (project introduction in English and Chinese). Nothing is stored. The site uses no backend, localStorage or cookies.

## Prototype 1 (late submission): Markov chain
`prototypes/prototype-1-markov.html` is a standalone page made after Week 12 to cover the Markov-chain tool. A word-level Markov chain (order 1 or 2) learns from the visitor's memory and from a small hand-written collection of New York postcard language. A slider sets how often it continues from "everyone's New York". Words from the visitor's memory print in black, words from the postcard text in blue. The page holds its rules, real sample outputs, the full code and a reflection. Its finding (random recombination breaks grammar and changes details at random) is why the final site uses grammar rules and a local model instead.

## Week 12: three prototypes, one per button

### 1. CLICK to remember more! (adding): local model
- **Tool:** Qwen2.5-1.5B-Instruct via Llama App, `POST /v1/chat/completions`, `max_tokens: 192`, `temperature: 0.9`, `thinking_budget_tokens: 0`, `response_format: {type: "json_object"}`.
- **System prompt:** see `MORE_SYSTEM_PROMPT` in `sketch.js` (your draft, unchanged). The user message is `Memory: <current text>`.
- **Senses rotate:** sound → smell → touch → sight → temperature, one per click. The model is told which sense to use, which senses were already used, the place, and the details already added. The system message requires the detail to be something that could really be found in this place and to be physically realistic.
- **Guard rails:** keep only the first sentence. Reject replies over 20 words, replies that repeat existing text, and replies built like an earlier detail (same first two words, same last two words, or the same part-of-speech shape). Retry up to 3 times. After that, `BACKUP_DETAIL_RULES` supplies a line for the same sense, chosen for an indoor or outdoor place depending on the kind of place.
- **Display:** the new sentence is inserted at a random spot *after* the sentence that names the place, never before it. It is highlighted yellow, then fades over about 3.5 s until it matches the rest.
- **Raw model replies** are logged in the browser console (`[remember more] model said: …`). Collect real sample outputs there.

### 2. CLICK to remember forever! (subtracting): RiTa POS, rule-based
- **Tool:** `RiTa.tokenize` and `RiTa.pos`.
- **First click:** removes the form's own words ("It was", "I was at", "was there", "I still remember", "My body felt"). They belong to the form, not to the user.
- **Rank** (forgotten first → kept last): punctuation → articles/prepositions/conjunctions → adverbs → pronouns/modals → verbs → adjectives/numbers → generic nouns ("smell", "body", "afternoon") → concrete nouns ("coffee", "sandwich") → the user's own names (proper nouns, possessives like "ruby's", and names from the where/who blanks). Ties are broken at random.
- Each later click forgets about half of the remaining words (at least 1). They fade out over 2.4 s before they disappear. The column ends on the **two** most specific words, e.g. *ruby's Milly*.

### 3. CLICK to make it relatable! (replacing): local model + RiTa grammar
Each click makes ONE replacement, for one category, and the text stays fluent.
1. **The model chooses what to replace.** It gets the current text, the phrases already replaced and the categories already used, with `RELATABLE_SYSTEM_PROMPT` (in `sketch.js`) at `temperature: 0.3` and JSON output. It replies `{"phrase": "...", "category": "place | person | time | detail | body | feeling"}`. Place and people names always go first: if the model picks anything else while a name is left, the code takes the name from the guided sentences instead.
2. **The code checks the answer.** The phrase must appear in an untouched part of the text (case-insensitive), and the category must be one of the six and not used yet. Leading "I was", "there were", "at" and similar words are trimmed so the phrase fits the slot. If the answer fails, the code asks once more. If it fails again, the click is skipped and shows "Our service is busy. Please click again!"
3. **RiTa writes the *shared* version of the same detail.** It does not swap in a different one. `coreOf()` keeps the user's own words and drops what only they would have: names, "my", possessives, numbers, and trailing specifics such as "from the old espresso machine" or "on Bedford Ave". The core is then set inside a "what everyone says" template from `CLICHE_RULES`, so rainy stays rainy and coffee stays coffee. The loss is in the specifics, not in the facts. A place becomes its kind (Joe's Coffee → "a cozy cafe in Brooklyn"), and a person becomes a friend, family or "someone I loved". A template is never used twice.
4. **The whole phrase is replaced as one unit.** It is struck through and the cliché follows it. If the cliché brings its own article, the original article goes with the phrase. A replacement at the start of a sentence is capitalized.

   The clichés fit the scene: a place stays the same *kind* of place (ruby's cafe → "a charming cafe in Williamsburg"), and a time keeps its weather, season and part of day (sunny summer afternoon → "one of those golden summer afternoons in the city"). A detail keeps its sense and its things (the coffee bean and the sandwich → "freshly ground coffee and a classic deli sandwich"). Body and feeling clichés match the user's mood and never name another location. A candidate is rejected if it repeats a two-word phrase or a cliché word ("golden", "cozy", "New York") already in the text.
5. **It stops.** The ending line comes only when nothing personal is left: all six categories are used, or neither the model nor the rules find another detail. The ending is also checked for repeats. The button then reads "Your memory is now fully relatable!" and is disabled.

If Llama App is not running, simple rules pick one detail per category instead (`fallbackPick`). They work best with the guided-writing sentences.

### Sample run (from testing)

Original:
> It was a windy October afternoon. I was at Prospect Park. Mina was there. I still remember a peeling green bench where we took photos. My body felt cold and a little tired.

- **Forever** ×5, same original → *a sunny summer afternoon. ruby's cafe. Milly. the smell of the coffee bean and the sandwich. relaxed and joyful.* → … → *ruby's cafe Milly coffee bean sandwich* → *ruby's Milly bean* → `ruby's Milly`
- **Relatable** ×6, with this original: *It was a sunny summer afternoon. I was at ruby's cafe. Milly was there. I still remember the smell of the coffee bean and the sandwich. My body felt relaxed and joyful.*
  → *It was one of those golden summer afternoons in the city. I was at the kind of cafe you see in every movie. My best friend was there. I still remember the smell of freshly ground coffee and a classic deli sandwich. My body felt calm and cozy. Only in New York.*
- **More** ×5 (backup grammar, offline, indoor place) → one per sense: *A radio was playing quietly in the back.* (sound) / *Someone's perfume drifted past the table.* (smell) / *My chair wobbled whenever I leaned back.* (touch) / *There was a chipped blue mug on the shelf.* (sight) / *A cold draft came in each time the door opened.* (temperature)

### Where each falls short (notes for the reflection)
- **Model:** a 1.5B model drifts from the instructions. It writes two sentences, repeats the text, or explains itself, so the code filters its replies. Its "inventions" are often generic, which is a small version of typification.
- **POS rules:** RiTa mis-tags some words (e.g. names as `nnps`, *Joe's* as one token). Erosion is deterministic in kind but random in ties, so two runs end on different words.
- **Model as chooser:** the model only decides *what* is personal. Every answer is checked against the text, because a small model sometimes invents a phrase or reuses a category.
- **Grammar:** the cliché list is hand-written, so it is *my* idea of everyone's New York. The Week 13 retrieval idea would replace it with real tourism copy.

## The service record
- **Printing:** on checkout, the receipt rises line by line out of a CSS printer while Web Audio plays print-head ticks, a stepper-motor whine and a "ding" at the end. There are no sound files, and a button turns the sound off. The printer stays at the bottom of the screen and the paper keeps rising, so its top leaves the screen. "CLICK to tear it off!" plays a tear sound, drops the printer away and gives the paper a torn edge. After that the paper scrolls; the page never does. Printing uses only the receipt.
- **Personal to each memory:**
  - **Souvenir icons:** the receipt shows the things the user actually wrote about, for example a sandwich, the sun and coffee. This uses language only, with no image generation:
    1. **Local model:** Qwen reads the *original* memory with `THINGS_SYSTEM_PROMPT` (in `souvenirs.js`) and names up to three concrete things as JSON. The code keeps a thing only if its word appears in the user's text.
    2. **RiTa:** fills any remaining places with the memory's nouns and weather words. This also covers the case where Llama App is off.
    3. **Icon match:** each word is matched by name, keyword or a small synonym list (`SOUVENIR_SYNONYMS`, e.g. sunshine → sun, latte → hot beverage) to one of 874 ready-made 3D icons in `img/souvenirs/`. The icons are Microsoft Fluent Emoji 3D (MIT), taken from the `@lobehub/fluent-emoji-3d` package, and the names and keywords come from `emojibase-data` (MIT).
    4. **Fallback:** if the icon files are missing, `receipt3d.js` draws Three.js souvenirs instead.
  - **Rubber stamp:** "★ PLACE ★" on top and "· TIME ·" below (from the user's own blanks), with ORIGINAL, the date and NOT STORED in the middle, separated by rules. It sits on its own line under the original text, so nothing overlaps.
  - **Ink color and barcode:** both are generated from the memory itself.
  - **Headline:** the two words that "remember forever" kept are printed large.

## Week 13 hooks
- **Retrieval:** swap `CLICHE_RULES` values for phrases pulled from a corpus of postcard and tourism text.
- **Memory:** `state.forever.tokens` is the erosion state. Carrying it between visits would break "nothing is stored", so decide how that fits the concept. One option is to encode it in the printed record, e.g. a code the user re-enters.
