# Habit Hero Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A single-user Arabic PWA habit tracker whose 3D game-style character (and the room around it) grows with the user's habits, with push reminders, challenges, scars/badges, a private slip flow and an urge "emergency" timer.

**Architecture:** Pure, fully unit-tested game engine (`src/core`, no DOM) over a versioned JSON state in `localStorage`. Preact UI (`src/ui`) calls engine functions and re-renders. three.js scene (`src/three`) reads derived `Visuals` only. Service worker for offline + push; a tiny Cloudflare Worker (`push/`) stores subscriptions + reminder schedule and sends Web Push.

**Tech Stack:** Vite, TypeScript (strict), Preact, three.js (GLTFLoader, OrbitControls), Vitest, Playwright (smoke), Cloudflare Workers + KV + Cron (push), `@block65/webcrypto-web-push` (or equivalent workers-compatible web-push lib).

**Spec:** `docs/design.md` (Arabic). Read it fully before any task.

## Global Constraints

- UI language Arabic, `dir="rtl"`, dark theme, mobile-first (iPhone, iOS 26.5, installed to Home Screen).
- The bad habit's display name defaults to "الحصن"; the words "العادة السرية" never appear anywhere in code strings shown to the user, notifications, or the push server.
- Push server receives only: subscription, reminder ids + times + neutral text, per-day "done" flags by reminder id. Never habit progress, stats, slips, triggers.
- Fortress reminder text is fixed: "لحظة ثبات 🛡️".
- All 3D assets CC0 by Quaternius, copied into `public/models/` with `public/models/LICENSE.md` listing pack + source URL.
- A slip never lowers level, XP, badges, or `bestStreak`.
- No stat ever drops below its floor (`floor(peak * 0.6)`).
- Day boundary: `settings.dayStartHour` (default 0; user may set e.g. 4).
- Late logging allowed for yesterday only.

## Review Focus

1. Day boundary around `dayStartHour` and DST/timezone: logging at 01:30 with `dayStartHour=4` must count for the previous day — test in Task 2.
2. User opens the app after 10+ days away: decay applied once (not per open), challenges frozen not failed, welcome-back shown once — test in Task 4.
3. Corrupt/old `localStorage` JSON or a bad import file: app must start with defaults and keep a copy of the raw data, never crash — test in Task 5.
4. Double-tap on a habit button logs once (toggle semantics, idempotent) — test in Task 3.
5. Editing/deleting a habit that has history: past logs stay, stats unaffected retroactively — test in Task 3.

---

## File Structure

```
habit-hero/
  index.html, vite.config.ts, tsconfig.json, package.json
  public/manifest.webmanifest, public/icons/*, public/sw.js, public/models/**
  src/main.tsx
  src/core/types.ts        state & domain types
  src/core/defaults.ts     default habits, stats, challenge templates, numbers
  src/core/dates.ts        dayKey, addDays, weekKey
  src/core/engine.ts       logging, xp/levels/stages, streaks, decay, slips, yesterday prompt
  src/core/challenges.ts   challenge state machine
  src/core/visuals.ts      state -> Visuals (what 3D shows)
  src/core/storage.ts      load/save/migrate/export/import
  src/three/scene.ts       renderer/camera/controls/lights, mount(el), update(visuals)
  src/three/character.ts   load stage model, muscle scaling, procedural idle/celebrate, aura, scars, badges
  src/three/room.ts        prop tiers per stat
  src/ui/App.tsx + screens/{Today,Hero,Habits,Settings}.tsx
  src/ui/dialogs/{Emergency,Slip,Yesterday,Welcome,Onboarding,InstallHelp}.tsx
  src/ui/store.ts          useGame() hook wrapping engine + storage
  src/push/client.ts       subscribe, sync schedule, send done-flags
  push/src/index.ts, push/wrangler.toml   Cloudflare Worker
  tests/core/*.test.ts, tests/e2e/smoke.spec.ts
```

## Pinned numbers (designer's calls, from spec §14 — put in `defaults.ts`)

- XP per full log 10, per minimum log 4, fortress "held" day 12, emergency win +5 XP and +2 focus.
- Stat gain: full +3, minimum +1, fortress held +3 focus.
- Level n→n+1 needs `50 * n` XP (cumulative). Stage by level: 1–4 مبتدئ (Casual), 5–9 محارب (Adventurer), 10–16 فارس (Knight), 17–24 قائد (King), 25+ أسطورة (King + golden aura).
- Decay: a stat whose habits had no log for ≥2 consecutive days loses 1/day from day 3, floor `floor(peak*0.6)`.
- Visual tiers per stat: 0: <10, 1: 10–24, 2: 25–49, 3: 50–99, 4: ≥100.
- Muscle scale (fitness): `1 + min(fitness,150)/150 * 0.35` on UpperArm/LowerArm/Chest/Torso bones (x,z only).
- Freeze challenges when absent ≥3 days. Welcome-back when absent ≥3 days.
- Slip: focus −5 (respect floor), fortress streak → 0, open fortress challenge → failed (+scar), open "رجوع" 3-day challenge.

---

### Task 1: Scaffold + types + defaults

**Files:** Create project config files, `src/core/types.ts`, `src/core/defaults.ts`, `tests/core/defaults.test.ts`

**Interfaces — Produces:**
```ts
type StatId = 'faith'|'fitness'|'knowledge'|'language'|'focus';
type HabitKind = 'build'|'quit';
interface Habit { id:string; name:string; icon:string; stat:StatId; kind:HabitKind; weeklyTarget:number; minimumLabel:string; reminderTime?:string /*HH:MM*/; archived?:boolean }
type LogValue = 'full'|'min'|'held'|'slip'|'unknown';
interface GameState { version:1; createdAt:string; habits:Habit[]; logs:Record<string/*dayKey*/,Record<string/*habitId*/,LogValue>>;
  xp:number; stats:Record<StatId,{value:number;peak:number}>; streaks:Record<string,{current:number;best:number;lastDay?:string}>;
  challenges:Challenge[]; badges:Badge[]; scars:Scar[]; wins:{day:string}[]; slips:{day:string;trigger?:string;nextStep?:string}[];
  lastSeenDay?:string; lastDecayDay?:string; welcomePending?:boolean;
  settings:{dayStartHour:number; lastChanceTime:string; reason:string; triggers:string[]; emergencyActions:string[]; appearance:{skin:string;preset:string}; onboarded:boolean} }
interface Challenge { id:string; stat:StatId; title:string; kind:'days'|'count'|'return'; target:number; progress:number; status:'open'|'frozen'|'passed'|'failed'; openedDay:string; deadlineDay:string }
interface Badge { id:string; stat:StatId; title:string; day:string }
interface Scar { id:string; stat:StatId; day:string; healed:boolean }
function defaultState(now:Date): GameState
const CHALLENGE_TEMPLATES: Record<StatId, Array<{title:string;kind:'days'|'count';target:number;durationDays:number}>>
```

- [ ] Step 1: `npm create vite` (preact-ts), add three, vitest, @playwright/test; strict TS; `index.html` with `lang="ar" dir="rtl"`.
- [ ] Step 2: Test `defaultState` has the 6 habits from spec §5 (fortress `kind:'quit'`, name "الحصن", stat focus), every stat value 0, `version 1`, one open challenge per stat after `defaultState`.
- [ ] Step 3: Implement; run `npx vitest run` → PASS. Commit.

### Task 2: Dates

**Files:** `src/core/dates.ts`, `tests/core/dates.test.ts`
**Produces:** `dayKey(d:Date, dayStartHour:number):string /*YYYY-MM-DD local*/`, `addDays(key:string,n:number):string`, `diffDays(a:string,b:string):number`, `weekKey(key:string):string /*Saturday-start week*/`.

- [ ] Test: `dayKey(new Date(2026,11,16,1,30),4) === '2026-12-15'`; `dayKey(new Date(2026,11,16,4,0),4) === '2026-12-16'`; `diffDays('2026-12-01','2026-12-11')===10`; weekKey of a Friday equals weekKey of preceding Saturday.
- [ ] Implement with local-time arithmetic on date parts (no UTC conversion). PASS. Commit.

### Task 3: Engine — logging, XP, levels, stages, streaks

**Files:** `src/core/engine.ts`, `tests/core/engine.test.ts`
**Produces:** `logHabit(s,habitId,value:'full'|'min'|'held',day):GameState` (toggle: same value again removes it and reverts gains), `levelOf(xp):number`, `stageOf(level):{id:'novice'|'warrior'|'knight'|'leader'|'legend';name:string}`, `weekProgress(s,habitId,day):{done:number;target:number}`, `missState(s,habitId,day):'ok'|'missed-once'|'missed-twice'` (counts misses only when remaining days in week can no longer reach target without that day), `editHabit(s,habit)`, `archiveHabit(s,id)`.

- [ ] Tests: full log gives +10 XP and +3 stat and updates peak; logging the same value twice = net zero; min gives +4/+1; `levelOf(0)=1`, `levelOf(50)=2`, `levelOf(150)=3`; `stageOf(10).id==='knight'`; streak counts consecutive weeks meeting target; archiving a habit keeps its logs and does not change stats.
- [ ] Implement; PASS; commit.

### Task 4: Engine — day rollover, decay, welcome back, yesterday prompt, slip

**Files:** `src/core/engine.ts` (extend), `tests/core/rollover.test.ts`
**Produces:** `rollover(s,today):GameState` (idempotent per day: applies decay for each day since `lastDecayDay`, freezes challenges if absent ≥3, sets `welcomePending`, updates `lastSeenDay`), `yesterdayQuestions(s,today):string[] /*habitIds unlogged yesterday*/`, `answerYesterday(s,habitId,value:LogValue,today)`, `logSlip(s,day,{trigger?,nextStep?})`, `logEmergencyWin(s,day)`.

- [ ] Tests: 10 days absent → stat 40 (peak 40) decays to 32 (8 decay days; floor `floor(40*0.6)=24` not reached) exactly once even if `rollover` called 3 times; open challenges become `frozen`; `welcomePending` true. Slip: fortress current streak 0, best unchanged, XP unchanged, focus −5 not below floor, a `return` challenge (target 3) opened, open fortress challenge failed and one unhealed scar added. `answerYesterday('unknown')` gives no XP and does not break streak.
- [ ] Implement; PASS; commit.

### Task 5: Challenges + visuals + storage

**Files:** `src/core/challenges.ts`, `src/core/visuals.ts`, `src/core/storage.ts`, tests for each.
**Produces:** `progressChallenges(s,day)`, `resumeFrozen(s, choice:'resume'|'return')`, passing → badge + heal oldest unhealed scar of same stat (any stat for `return`) + XP 40 + next template opened; deadline passed while present → failed + scar + next template. `deriveVisuals(s):Visuals` where `Visuals={stage:string; model:'Casual'|'Adventurer'|'KnightCharacter'|'King'; tiers:Record<StatId,0|1|2|3|4>; muscle:number; aura:number /*0..1 from faith*/; badges:number; scars:number; skin:string}`. `load():GameState`, `save(s)`, `exportJson(s):string`, `importJson(txt):GameState` (throws on invalid), corrupt data → defaults and raw copy saved under `habit-hero:corrupt:<ts>`.
- [ ] Tests incl. Review Focus #3; PASS; commit.

### Task 6: 3D scene, character, room

**Files:** `src/three/*.ts`, `public/models/**` (copy from Quaternius showcase repo `trebeljahr/quaternius-showcase` `public/glb/`: modular_men/{Casual,Adventurer,King}.glb, single_knight_pack/KnightCharacter.glb, house_interior_pack/{Bookshelf,Carpet_Round,Light_Desk,Houseplant_1}.glb, rpg_items_pack/{Book1_Closed,Book2_Closed,Book3_Open,Parchment}.glb, modular_dungeon_pack/Candle.glb, medieval_weapons_pack/{Shield_Round,Shield_Celtic_Golden}.glb, modular_dungeon_1/Banner.glb, survival_pack/Compass_Open.glb), `public/models/LICENSE.md`.
**Produces:** `createScene(el:HTMLElement):{update(v:Visuals):void; celebrate():void; evolve():void; dispose():void}`.

- Dumbbells/weights and globe: built from three primitives (no asset exists).
- Animation: procedural bone motion (breathing on Chest/Torso, idle sway, celebrate = both UpperArm raise 0.8s) — modular_men files have no clips; Knight clips may be used when present.
- Aura: additive-blended sprite/ring around character, opacity = `aura`. Scars: small dark-red decals/lines on torso count = `scars` (max 3 shown). Badges: small gold medals on a shelf.
- Room props per tier (faith: carpet→candle→desk light→golden glow; fitness: 1→2 dumbbells→weight rack→barbell; knowledge: 1 book→stack→bookshelf→2 shelves; language: compass→parchment map→globe→banner; focus: shield round→celtic shield).
- OrbitControls: rotate only, no pan, limited zoom. DPR ≤2. Render on demand + idle loop at 30fps.
- [ ] Verify with a Playwright screenshot script at tiers 0 and 4 (iPhone 15 emulation) — view both images. Commit.

### Task 7: UI screens

**Files:** `src/ui/**`, `src/main.tsx`
- Today: hero canvas (top ~45%), level/stage/XP bar, stat bars, current challenges, habit buttons (tap = full, long-press = minimum; done state visible; fortress card shows "صمدت اليوم" + small "زلّيت" link), floating shield button → Emergency.
- Hero: full stats chart (radar via SVG), badges, scars, stage ladder, best streaks, wins count.
- Habits: edit name/icon/stat/target/minimum/reminder time, add, archive.
- Settings: day start hour, last-chance time, reason, triggers, emergency actions, appearance, export/import, install help, notifications toggle.
- Dialogs: Onboarding (appearance + reminder times + reason), Yesterday (on first open when `yesterdayQuestions` non-empty), Welcome (when `welcomePending`), Slip (trigger pick + next step), Emergency (10:00 countdown, actions list, reason, "صمدت" button → `logEmergencyWin`), InstallHelp (iOS Share → Add to Home Screen).
- Celebrate animation on every log; evolve animation on stage change.
- [ ] Playwright smoke `tests/e2e/smoke.spec.ts`: onboarding → log Quran → XP shows 10 → reload persists → slip flow opens return challenge. PASS. Commit.

### Task 8: PWA + push

**Files:** `public/manifest.webmanifest`, `public/icons/*`, `public/sw.js`, `src/push/client.ts`, `push/**`
- SW: cache app shell + models (cache-first), `push` event shows notification, `notificationclick` opens `/`.
- Worker routes: `POST /subscribe {subscription, tz, reminders:[{id,time,text}], lastChance:{time,text}}`, `POST /done {id, day, reminderIds:string[]}`; cron every 5 min sends due reminders not flagged done for the user's local day; last-chance sent only if any reminder for today not done; second missed day → text prefixed "⚡ لا تفوّتها مرتين: ". Subscription id = random UUID kept on device. VAPID keys as Worker secrets.
- Client: after each log/unlog, POST done flags (best effort, queued offline).
- [ ] Worker unit test with miniflare/vitest for "due & not done → send; done → skip". Commit.

### Task 9: Deploy (needs user's accounts)

- Static site → GitHub Pages (or Cloudflare Pages); Worker → `wrangler deploy`. Requires the user to provide/authorize accounts. Write `README.md` (Arabic) with install steps on iPhone.
