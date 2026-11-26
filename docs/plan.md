# Vocab Header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single HTML file for a two-team, head-tracked vocabulary game with a random question bank and an end-of-round word summary.

**Architecture:** Source is split into small plain-JS files (question bank, pure game logic, tracking, rendering, UI). A Node build script inlines them into one self-contained file `dist/vocab-header.html`. Pure logic is unit-tested with Node's built-in test runner. The built page is smoke-tested in headless Chromium with a fake camera.

**Tech Stack:** Vanilla JS (ES2020, no framework), HTML5 Canvas, MediaPipe Tasks Vision `@mediapipe/tasks-vision@0.10.14` from cdn.jsdelivr.net, Node `node:test`, Playwright (pre-installed).

**Spec:** `docs/vocab-head-game-design.md`

## Global Constraints

- Output is one file: `dist/vocab-header.html`. Opens in Chrome from `file://`.
- Only external fetches: MediaPipe wasm from `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm` and model `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`.
- 10 questions per round. 3 hearts per team. +10 points per correct hit. 3 balls per question (1 correct, 2 wrong).
- Missed balls: no penalty, balls drop again.
- Topics: Sports, Hobbies, Food, Family, School, Daily Routines, Animals, Weather, plus Mixed.
- 12 to 15 questions per topic. CEFR A1 to A2 wording.
- Team A = left half, blue `#2f7de1`. Team B = right half, orange `#f28c28`.
- Ball word text at least 28 px at 1920x1080.
- Keyboard backup: Team A `A`/`D`, Team B `ArrowLeft`/`ArrowRight`.
- Video is mirrored.

## Review Focus

1. Only one face visible, or faces swap sides: each half uses the nearest face whose x is inside that half. A half with no face shows "Step into view" and its balls pause. Test in Task 2.
2. Camera permission denied or model fails to load: page shows a message and a "Play with keyboard" button. Test in Task 5.
3. A topic with fewer than 10 questions: round uses all available questions, never repeats or crashes. Test in Task 1.
4. A head marker touching two balls in the same frame: only the first hit counts, then that team's balls reset. Test in Task 2.
5. Both teams out of hearts or finished at different times: the round ends only when both are done. Test in Task 2.

---

### Task 1: Question bank and random selection

**Files:**
- Create: `src/questions.js`
- Create: `src/select.js`
- Test: `test/questions.test.js`

**Interfaces:**
- Produces: `QUESTIONS: Array<{id:string, topic:string, type:'gap'|'category'|'meaning', prompt:string, answer:string, wrong:[string,string], meaning:string, example:string, context:string}>`
- Produces: `TOPICS: string[]` (8 topics, without Mixed)
- Produces: `pickRound(topic:string, n:number, rng?:()=>number) => Question[]` (topic `'Mixed'` draws from all)
- Produces: `shuffle(arr, rng?) => arr copy`
- Both files assign to `window.VH` in the browser and `module.exports` in Node.

- [ ] **Step 1: Write failing tests**
  - every topic in `TOPICS` has 12 to 15 questions
  - every question has all fields non-empty, `wrong.length === 2`, and `answer` is not in `wrong`
  - all `id` values are unique
  - `pickRound('Sports', 10).length === 10`, no duplicate ids, all topic Sports
  - `pickRound('Mixed', 10)` returns 10 from at least 2 topics (seeded rng)
  - `pickRound('Sports', 50).length` equals the Sports count (Review Focus 3)
  - two calls with different seeds give different orders
- [ ] **Step 2: Run** `node --test test/` and expect FAIL (module missing).
- [ ] **Step 3: Write the bank.** About 110 items. Include the spec examples verbatim: "I have played in a ........ team." (football / sleep / read) and "Select the action that can be done alone." (read / play football / dance with a partner). `context` is a short place label such as "At a café". `example` is one sentence set in that context.
- [ ] **Step 4: Implement** `shuffle` (Fisher-Yates) and `pickRound`.
- [ ] **Step 5: Run** `node --test test/` and expect PASS.

### Task 2: Pure game logic

**Files:**
- Create: `src/logic.js`
- Test: `test/logic.test.js`

**Interfaces:**
- Consumes: `shuffle`, Question type from Task 1.
- Produces:
  - `createGame(questions:Question[]) => Game` where `Game = {questions, teams:[Team,Team], over:boolean}` and `Team = {score:0, hearts:3, qIndex:0, done:false, balls:Ball[], mistakes:Set<string>}`
  - `Ball = {word:string, correct:boolean, x:number, y:number, r:number, vy:number, burst:boolean}`. Coordinates are normalised to the team's half: x and y in 0..1.
  - `spawnBalls(game, teamIdx, rng?)` places 3 balls in 3 lanes (x = 0.2, 0.5, 0.8, shuffled), y = -0.1, `vy` = `0.08 + 0.01 * qIndex` per second.
  - `step(game, dt:number)` moves balls. When all non-burst balls pass y > 1.1, calls `spawnBalls` again (no penalty).
  - `hit(game, teamIdx, hx:number, hy:number) => 'correct'|'wrong'|null`. A hit is distance < ball.r. First ball found wins (Review Focus 4). Correct: +10, `qIndex++`, `done` if `qIndex === questions.length`, else respawn. Wrong: hearts-1, ball.burst = true, add question id to `mistakes`, `done` if hearts === 0.
  - `game.over` is true only when both teams are `done` (Review Focus 5).
  - `assignFaces(points:Array<{x:number,y:number}>) => [point|null, point|null]`. Input x is screen x in 0..1 after mirroring. Left half takes the point with the smallest x below 0.5, right half the point with the largest x at or above 0.5 (Review Focus 1).
  - `winner(game) => 0|1|'tie'`
- [ ] **Step 1: Write failing tests** for: correct hit scores +10 and advances; wrong hit costs 1 heart and bursts only that ball; 3 wrong hits make team done; balls falling off the bottom respawn without heart loss; two overlapping balls give one result; `over` stays false while one team plays; `assignFaces` with one face on the left returns `[p, null]`; two faces both on the left returns `[leftmost, null]`; `winner` for tie.
- [ ] **Step 2: Run** `node --test test/` and expect FAIL.
- [ ] **Step 3: Implement** `src/logic.js`.
- [ ] **Step 4: Run** `node --test test/` and expect PASS.

### Task 3: Build script and page shell

**Files:**
- Create: `src/index.html` (template with `<!--INLINE:path-->` markers)
- Create: `src/style.css`
- Create: `build.js`
- Create: `package.json` (scripts: `test` = `node --test test/`, `build` = `node build.js`)

**Interfaces:**
- Produces: `dist/vocab-header.html`. Screens as `<section>` elements with ids `screen-title`, `screen-topic`, `screen-check`, `screen-game`, `screen-summary`. `VH.show(id)` makes one visible.
- [ ] **Step 1:** `build.js` replaces each marker with the file contents wrapped in `<script>` or `<style>`. The MediaPipe module is loaded with a dynamic `import()` from jsdelivr at runtime.
- [ ] **Step 2:** Title screen: name "Vocab Header", short instructions, "Start" button, mute toggle.
- [ ] **Step 3:** Topic screen: 9 large cards in a 3x3 grid, one icon emoji and name each. Clicking sets `VH.topic` and shows the camera check.
- [ ] **Step 4: Run** `npm run build` and confirm the file exists and contains no `<!--INLINE` text.

### Task 4: Head tracking

**Files:**
- Create: `src/tracking.js`

**Interfaces:**
- Consumes: `assignFaces` (Task 2).
- Produces: `VH.tracking.start(videoEl) => Promise<void>` (rejects on permission or load failure), `VH.tracking.read(now) => [ {x,y}|null, {x,y}|null ]` in screen coordinates 0..1, mirrored, smoothed.
- [ ] **Step 1:** Request camera 1280x720. Create FaceLandmarker with `numFaces: 2`, `runningMode: 'VIDEO'`, GPU delegate with CPU fallback.
- [ ] **Step 2:** Use landmark 1 (nose tip). Mirror with `x = 1 - x`. Smooth each side with factor 0.5.
- [ ] **Step 3:** Camera check screen: mirrored video, blue and orange dots on detected noses, label per side ("Team A ready" / "Step into view"). "Play" button enables when both sides are found. Also show "Play with keyboard" always.

### Task 5: Game screen, keyboard backup and sound

**Files:**
- Create: `src/game.js`
- Create: `src/sound.js`
- Test: `test/smoke.spec.js` (Playwright, run with `node test/smoke.spec.js`)

**Interfaces:**
- Consumes: Tasks 1, 2, 4.
- Produces: `VH.startRound(mode:'camera'|'keyboard')`, `VH.endRound(game)` which calls Task 6.
- [ ] **Step 1:** Canvas fills the screen. Faint mirrored video behind (opacity 0.25) in camera mode. Middle divider. Question banner across the top, font 44 px. Each half: score, hearts as ♥, current question number.
- [ ] **Step 2:** Each frame: `step`, read head positions (tracking or keyboard), convert to half-local 0..1, call `hit`. Draw balls as circles with radius so that the word fits at 30 px or more. Draw head markers as team-coloured rings.
- [ ] **Step 3:** Keyboard mode: marker at y = 0.85, moves 1.2 half-widths per second.
- [ ] **Step 4:** Feedback: green flash and "+10" on correct. Red flash and shake on wrong. A team that is done shows "Finished" or "Out of hearts" in its half.
- [ ] **Step 5:** `sound.js`: WebAudio beeps for correct, wrong and end. Respect mute.
- [ ] **Step 6: Smoke test.** Launch Chromium with `--use-fake-ui-for-media-stream --use-fake-device-for-media-stream`. Open `dist/vocab-header.html`, pick Sports, choose keyboard mode, press keys for 3 s, assert no page errors and the canvas is visible. Second case: launch with camera permission denied and assert the keyboard button is shown with an error message (Review Focus 2).
- [ ] **Step 7: Run** `npm run build && node test/smoke.spec.js` and expect PASS.

### Task 6: Round summary

**Files:**
- Create: `src/summary.js`

**Interfaces:**
- Consumes: `Game` (Task 2), `winner`.
- Produces: `VH.showSummary(game)`.
- [ ] **Step 1:** Header: winner banner in the team colour, or "It's a tie!". Both final scores.
- [ ] **Step 2:** Word cards in a grid for every question shown to either team (union of question ids up to each team's `qIndex`, plus the current one). Each card: word (large), meaning, example sentence, context label with a small icon. A red tag "Team A missed" or "Team B missed" if the id is in that team's `mistakes`.
- [ ] **Step 3:** Buttons: "Play again" (same topic, new `pickRound`) and "Choose topic".
- [ ] **Step 4:** Extend the smoke test: force `game.over` via `VH.endRound` and assert at least one word card with an example sentence appears.
- [ ] **Step 5: Run** `npm test && npm run build && node test/smoke.spec.js` and expect PASS.
- [ ] **Step 6:** Screenshot the topic, game and summary screens at 1920x1080 for a visual check.
