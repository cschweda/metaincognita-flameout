![Flameout: a gold rocket climbing through a candy land, a neon city and a volcano on the Vegas strip, past a small pigeon in goggles](public/og.png)

# Flameout

**A crash game simulator for learning casino mathematics.**

Watch the multiplier climb. Cash out before the crash. Then see why the house always wins.

Flameout is part of the [Metaincognita](https://metaincognita.com) casino simulator suite. No real money is wagered. This is an educational tool designed to demystify the mathematics behind one of the fastest-growing game formats in online gambling.

![A round in flight, with the money and the goal in a bar across the top, the CASH OUT button showing what cashing out now would pay, and the session statistics on the right](docs/screenshots/game.png)

*A round in flight. The multiplier is at 1.94×, the button shows what cashing out now would pay, and the panel on the right tracks the session: balance, win rate, RTP, streaks and crash points.*

---

## What Is a Crash Game?

A crash game is a multiplier-based gambling format where:

1. A multiplier starts at 1.00× and rises continuously in real time
2. At a random, predetermined point, the game "crashes" and the multiplier freezes
3. The player must press a cash-out button before the crash to win
4. If the crash occurs first, the entire bet is lost

Rounds are short: at Flameout's normal speed and a 3% edge, half of them are over within 4.4 seconds.

The format was born in the cryptocurrency casino community in 2014 and has since become one of the largest single-game verticals in online gambling, with the dominant title (Aviator by Spribe) processing an estimated €160 billion in wagers in 2025 alone.

---

## Features

### Core Game
- Single-player crash game with full round lifecycle (WAITING → RUNNING → CRASHED → SETTLING)
- Real-time animated multiplier curve on HTML canvas with jet sprite and afterburner flame trail
- Particle effects: trail particles during flight, explosion burst on crash
- Large, prominent action buttons: green "Place Bet", pulsing amber "CASH OUT"
- Round stops immediately on cashout, showing the profit and where the round would have crashed
- Auto-cashout: set a target multiplier for automatic cashout
- Auto-bet: automatically places the same bet each round (starts immediately, no waiting)
- Configurable house edge: 1% (99% RTP), 3% (97% RTP), 5% (95% RTP), or custom
- Payouts are rounded down to the cent, as a real casino rounds them. Whole-dollar bets always pay exactly; a bet with odd cents can lose a fraction of a cent on each win (a $1.37 bet cashed at 1.37× is owed $1.8769 and paid $1.87), which costs up to about half a point of RTP on bets near the $1 minimum and next to nothing on larger ones
- Adjustable game speed (0.5× to 5×)
- Simulated bankroll with session persistence (localStorage)
- Color-coded crash point history strip with hover tooltips showing round details and payout math
- Sound: the game you are playing and a casino crowd around you, each with its own switch in the top bar. Both start on, and nothing plays until you click or press a key
- "How to Play" modal on first visit, with its own version for each game that changes the bet
- New Game button to reset session

### Games
Seven games on the setup screen. Pick one and the screen plays a short demo of it:

![The setup screen: seven pixel-art game tiles above a demo of the selected game. Beside it, the starting bankroll, four goals, and a table of how many people in 100 make the goal or go broke with each of three plans](docs/screenshots/setup.png)

- **Classic** — The original crash game. Watch the multiplier rise and cash out before the crash. Pure math, pure tension.
- **Two Bets** — Put two bets on the same flight, each with its own stake and auto-cashout, and cash them out separately. It starts at $10 on 1.5× and $10 on 5×, the "safe bet covers the risky one" plan. Both bets carry the same edge, so two cost twice as much as one. With those settings at a 3% edge, 45% of rounds end with the safe bet paid and $5 lost overall, and the round counts as a loss.
- **Short It** — Bet that the round crashes *below* a target. There is nothing to cash out: the bet wins on the crash and is lost the moment the multiplier reaches the target. The payout is `RTP ÷ P(crash below m)`, or 1.88× at a 2× target and a 3% edge, so the house edge is the same as for a bet on the climb (verified by unit test). Paying even money there would hand the player a 3% advantage.
- **Ladder** — Its own game at `/ladder`, with its own saved session. Draw balls from a bag of 20 green and 8 red without putting any back: each green climbs one of 12 rungs, a red ends the run. In a crash game every cash-out has the same expected return, so no choice matters. Here the paytable is uneven on purpose and the choice does matter. At a 3% edge, always stopping on rung 4 returns 96.8%, on rung 1 87.1% and on rung 12 80.5%. After each run the page says what your choices gave up against the best plan, separately from luck.
- **Predictor** *(hidden for now: not on the setup screen or the game lists)* — The classic game with a "signal service" that calls every flight in advance and sells a VIP tier for $25 of play money. It is a fake and says so on screen: the calls are random numbers picked before the crash point exists, and VIP runs the same code with a bigger confidence figure. A scoreboard sets the claimed accuracy beside what came true and what chance alone predicts.
- **Gauntlet** — Steer the jet vertically (arrow keys / W/S, or touch and drag) into **mystery crates**, or around them. Every crate looks the same; what it holds — a coin, star or diamond, a mine or asteroid, or nothing — is rolled by the random number generator at the moment of contact. That is how a real casino "skill" bonus works: steering decides *how many* side bets you take, never *which*, and flying past a crate is declining the bet. Outcomes scale with your bet, and each crate carries a **3% house edge** on what it puts at risk, so the more you open, the more you are expected to lose. "At risk" means the worst hazard a crate can hold ($13 at a $10 bet), so a crate costs about 39¢ at a $10 bet (verified by unit test). That is the gentlest way to state it: the same 39¢ is 3.9% of the crash bet, and because most crates lose far less than the worst case, the house keeps about 12¢ of every dollar that crates take from players. A crate can only be opened while your balance covers the worst thing in it. The result is tracked separately and never counted in the crash game's RTP.
- **Jackpot** — Grab golden slot triggers to stake a 3-reel spin: the trigger's stake is deducted from your bankroll at once, the payout lands when the reels stop, and the reels pay 10× the stake for triple 7s, 5× for other triples, 2× for doubles (EV exactly equals the stake — variance only). Round time **freezes** while the reels roll, so a spin can never carry the round past its predetermined crash point. Stakes grow as the round progresses.
- **Fountain Pigeon** — Its own game at `/pigeon`, with its own saved session. Fly past ten casino fountains, each a separate draw at the same odds (92%, 85% or 70%, set by the weather), and land any time for a payout that keeps the house edge about the same at every stop. The next fountain gurgles as if it could be timed. It can't: the draw never looks, and a scoreboard compares quiet hops, gurgling hops and pure chance. The pigeon is never hurt, only soaked, and comes back in sillier gear

Every game except the Ladder and Fountain Pigeon shares the same underlying crash point math and house edge. Side-game results, and the Predictor's VIP fee, are tracked separately from crash wagering (shown as "Side-Game Net" in the stats), so the empirical RTP you observe always reflects the crash game alone. The Gauntlet and Jackpot mechanics add engagement and distraction — exactly the psychology real casino crash game variants exploit. The two side games are priced differently on purpose: Gauntlet crates carry their own edge, the way a real casino prices a bonus feature, while Jackpot spins are balanced to zero and add variance only.

![The Ladder part-way through a run: twelve rungs with their payouts, Cash out and Climb buttons, the balls left in the bag and the running cost of the player's choices](docs/screenshots/ladder.png)

*The Ladder. The bag shows everything needed to work out the odds.*

![Fountain Pigeon after a soaking: your money and the goal at the top, a red sign over the fountains saying what was lost, and the pigeon in the lake holding up a placard](docs/screenshots/pigeon.png)

*Fountain Pigeon. A soaking says what it cost.*

![Gauntlet mode: the jet flying toward two mystery crates marked with question marks](docs/screenshots/gauntlet.png)

*Gauntlet mode. Each mystery crate is a side bet decided on contact; steer into it or around it.*

### Stats, Lab, History and Story
Four links along the bottom of every screen, each opening on the game you are playing. A row of tiles at the top switches to any other game.

- **Stats** (`/stats`): your session against its odds. What your bets should have cost, what they did, how much of the gap is luck, and whether that much luck is unusual. Below it, the exact math of the game: every rung of the Ladder, every fountain in every weather, what is in a crate, what the reels pay
- **Lab** (`/lab`): two plans play 1,000 sessions each on exactly the same luck. Set the targets, the rung, the weather, which crates to open or whose signal to follow, and how bets are sized. It shows who went bust, who finished ahead, how the money moved, and the average result beside what the exact odds predict. It runs the games' own rules, and unit tests hold all eight games to their odds
- **History** (`/history`): every round, with bets, results and running balance. The crash games keep the last 1,000 rounds, the Ladder and Fountain Pigeon the last 500
- **Story** (`/story`): where each game really comes from, what it does to the person playing, and an experiment to run in the Lab

The crash games share one session, so Stats and History have numbers only for the one being played. The math, Lab and Story work for every game at any time.

### A goal, and the way home
Every session is for something. On the setup screen you say what you'd like to go home with, and see how often people get there:

- The table shows three ways of playing the chosen game, with how many people in 100 make it and how many go broke. At a 3% edge, starting with $1,000 and betting $50, always cashing out at 2× turns it into $1,500 for 45 people in 100. The other 55 lose the lot
- The figures come from playing 2,000 people through each plan by the game's own rules (`app/utils/goal-odds.ts`), for the house edge and bankroll you chose. A test checks them against the exact answer
- Your money, how far up or down you are and how far the goal is stay at the top of every game. Auto-bet stops when you first reach the goal
- *Go home* ends the session and says how much of the result was the house edge and how much was luck. There is no re-buy, except in practice, with no goal

### Trophies
Eleven trophies, on their own page in the bottom bar. Every one is for trying or learning something, never for betting more, playing longer or winning big: play all the games, stop on the Ladder's best rung, see a round fly on without you. They are kept in your browser.

### Analytics & Education
- **Probability Explorer**: Enter any multiplier target and see the exact probability, implied odds, break-even rate, and EV
- **Session Statistics**: Running totals of rounds played, win/loss, total wagered, empirical RTP, streaks, peak balance, max drawdown. Click any figure for what it means and the rounds behind it
- **Crash Point Distribution**: Observed vs. theoretical distribution histogram — converges over many rounds (law of large numbers)
- **Streak Analysis**: Current and historical streak tracking
- **Strategy Lab** (under the Classic Lab): Configure Flat, Martingale, D'Alembert, Fibonacci, or Paroli systems and play 1,000 sessions of up to 100K rounds each. It shows how often each system goes bust, how often it finishes ahead and what it loses on average, then charts one of those sessions round by round. Every system faces the identical seeded crash sequences. Bets in the Lab are limited only by the bankroll: the live game's $1,000 maximum bet does not apply, which flatters systems that double after a loss when the bankroll is large
- **Learn page** (`/learn`): The full mathematics — distribution, EV-invariance proof, variance profiles, gambler's fallacy, provably fair cryptography, and the history of the genre

![The Ladder's Stats page: what the bets should have cost, how lucky the balls were, and each ball against its odds](docs/screenshots/stats.png)

*Stats for the Ladder, with every ball drawn set against its odds.*

![The Sim Lab comparing two Ladder plans over 1,000 sessions](docs/screenshots/lab.png)

*The Sim Lab, with both plans on the same luck.*

![The Strategy Lab after 1,000 sessions of five betting systems: Fibonacci finishes ahead in 73% of them and still loses $117.55 on average](docs/screenshots/strategy-lab.png)

*The Strategy Lab after 1,000 sessions of each betting system. Fibonacci finishes ahead in 73% of them and still loses money on average.*

### UI
- Arcade-style setup screen in pixel art drawn as SVG, so nothing extra is downloaded. Each game has its own color and a demo that plays once and stops
- Dark game and analysis screens (Bloomberg terminal aesthetic)
- **Looks:** swap the scenery of a crash game on the setup screen or with the *Look* button in the game, even mid-round (the Ladder and Fountain Pigeon draw their own). **Deep Space** is the original; **Neon Arcade** is a synthwave city whose sky, sun, lights and speed follow the round live. **Sugar Rush** is a candy land drawn after Sugar Town in Metaincognita Slots, with a peppermint rocket and a lollipop sun that takes every result personally. **Vegas Meltdown** is a casino strip around a volcano that heats up with the multiplier, a gold-plated jet, and a sign whose bulbs fill as a target line gets near. **Dragon's Hoard** steals from a red dragon asleep on its gold, drawn after the slots game of the same name: it stirs as the multiplier climbs, lanterns light one by one toward a target line, and a loss wakes it. Each look also has its own crates, reel symbols and reel cabinet. Scenery only ever reacts to what is already on screen, and a crate's picture is never told what is inside. A look is pictures only and never touches odds, payouts or timing. The choice is remembered, and New Game keeps it
- Deep Space background: parallax starfield, nebula wisps, dynamic gradient sky that shifts with multiplier, horizon glow, vignette, screen shake on crash
- Branded SPA loading screen with animated progress bar (matches Metaincognita suite aesthetic)
- Setup screen with game selector → Game screen with right-hand stats sidebar
- Bottom navigation on every screen: Play, Stats, Lab, History, Story and Learn, with a GitHub link
- Keyboard controls (Space to bet/cashout, arrow keys to steer in variant modes — inputs are never hijacked while typing in a field)
- Accessible modals with screen reader support, live round-result announcements, and `prefers-reduced-motion` support (static starfield, no shake/pulse)
- Demo mode via URL parameter (`?demo=1&mode=classic`)
- Responsive layout

---

## Local-Only by Design

Everything runs in your browser. There is no backend, no serverless functions, no database, and no accounts:

- All game logic, math, and batch simulation run entirely client-side
- Session state lives in `localStorage` and never leaves your machine
- All assets — fonts and icons included — are bundled at build time
- The only third party is [Plausible](https://plausible.io) analytics, which counts page views and a handful of in-app events (a game started and in which mode, a session reaching 10, 50, 100 or 500 rounds, a bust, a Strategy Lab run) without cookies and without collecting personal data. Bets, balances and round history are never sent to it
- The production Content-Security-Policy allows requests to the site itself and to `plausible.io`, and blocks every other external request at runtime
- Netlify serves prebuilt static files only (`netlify_static` preset — no Netlify Functions)

---

## Red/Blue Audit

Last run: **2026-12-21**, against a production build served with its real Content-Security-Policy. The red side tries to cheat the game, break it or attack a visitor; the blue side fixes what works and adds a test where one can hold it.

### Found and fixed

| Severity | Red: what worked | Blue: what changed |
|---|---|---|
| Medium | **Space reached the game behind an open dialog.** Click any text in a stats dialog, press Space, and a $10 bet was placed underneath it. The same key could cash out a live round | Game shortcuts and steering keys are off while a dialog is open |
| Low | **Crates and slot triggers left the screen.** After the first one of a round, about 9–30% were centred past the top or bottom edge, more of them the longer the round ran | Items and the jet are held inside the visible canvas |
| Low | **A saved round with a start time in the future never ended.** It sat at 1.00× with Cash Out locked. An edited save does it, and so does setting the clock back and reloading | The start time is capped at the present on load |
| Low | **The CSP blocked one of the app's own scripts on `/game`.** Nuxt UI injects a small cleanup script at runtime, where the build-time hasher cannot see it | Nuxt UI upgraded to a version that no longer injects it, so the policy needed no exception |
| Low | **The canvas changed height by up to 35px between phases**, going blank for a frame and drawing a new set of stars | The panels around it keep their height; a resize keeps the same sky and repaints at once |
| Low | **Accessibility:** 14 stat rows were under the 24px minimum target size (WCAG 2.5.8), and no page had a `main` landmark | Both fixed; axe reports 0 AA violations on the game page, desktop and mobile |
| Info | **Documentation errors.** The EV proof in this README used the payout where the profit belongs. The Learn page and the Strategy Lab implied every betting system loses the same amount | Proof corrected. The text now says they lose the same *share* of what they wager |
| Info | The CI workflow did not state its permissions | Declared read-only |

### Attacked and held

- **The odds.** 20 million rounds at each of 1% and 3% edge: the return at nine cashout targets from 1.01× to 100×, and the forced-instant rate, match theory within sampling error
- **The round resolver.** 300,000 rounds with irregular frame gaps at five speeds: auto-cashout won exactly when the crash point was at or above the target, every time
- **Payouts.** All 1.7 million combinations of a $1–$30 bet and a 1.01×–7.00× multiplier match exact integer arithmetic
- **The side games.** A crate costs 3% of what it puts at risk at four bet sizes, and a Jackpot spin returns 100.0% of its stake
- **Script injection.** No `v-html`, no `eval`, and the only URL parameters (`demo`, `mode`) are checked against known values. A `?demo` link cannot replace a saved session
- **Headers on the live site.** CSP without `unsafe-inline` scripts, HSTS, `nosniff`, no framing

### Open and accepted

- **Build tooling (mostly fixed).** `pnpm audit` listed 179 advisories, 7 critical. A dependency upgrade the same day brought that to 25 with none critical, and removed `@nuxt/devtools`, whose advisory allowed commands to be run on the machine running `pnpm dev`. The rest are in packages that build and test the app (`tar`, `minimatch`, `glob`) and are not in the site visitors load
- **You can cheat yourself (accepted).** The live crash point and the balance are in your browser's storage, and `Math.random()` is not a cryptographic generator. There is no money, account or leaderboard to protect
- **Plausible's script is trusted (accepted).** It is allowed by origin rather than by content hash, because Plausible updates it in place

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Nuxt 4 |
| UI | Nuxt UI v4 |
| State | Pinia |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Package Manager | pnpm |
| Testing | Vitest |
| Deployment | Netlify (static files only) |

---

## Getting Started

```bash
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Commands

| Command | Description |
|---|---|
| `pnpm dev` | Start development server |
| `pnpm dev:fresh` | Kill any running dev server, then start a fresh one (`PORT=3001` to override) |
| `pnpm build` | Build for production |
| `pnpm preview` | Preview production build |
| `pnpm test` | Run unit tests |
| `pnpm test:watch` | Run tests in watch mode |
| `pnpm lint` | Lint with ESLint |
| `pnpm typecheck` | TypeScript type checking |

---

## Architecture

```
app/
  composables/
    useFlameoutEngine.ts       — Round state machine, cashout, timestamp-based timing, resume
    useFlameoutSound.ts        — Which sound each thing on screen makes
    useVisualTheme.ts          — The chosen look, remembered apart from the session
    useFlameoutAnalytics.ts    — Session stats, distributions, probabilities
    useFlameoutStrategy.ts     — Betting systems, batch simulation
  stores/
    flameout.ts                — Pinia store (single source of truth, versioned persistence)
    ladder.ts                  — The Ladder's own store and saved session
    pigeon.ts                  — Fountain Pigeon's own store and saved session
  types/
    flameout.ts                — All shared interfaces and enums
  utils/
    flameout-math.ts           — Pure math: crash point gen, probability, EV
    flameout-rng.ts            — Seeded PRNG (mulberry32)
    flameout-round.ts          — The one place a round's outcome is decided (cashout, crash, still flying)
    flameout-ladder.ts         — The Ladder's odds, paytable and best plan
    flameout-pigeon.ts         — Fountain Pigeon's odds, payouts and meaningless gurgling
    flameout-predictor.ts      — The fake signal service and its scoreboard
    flameout-variants.ts       — Pure variant logic: item economy, slot reels (EV-tested)
    flameout-stat-details.ts   — What each figure in the stats panel means, and the rounds behind it
    pixel-art.ts               — Sprites, wordmark and each game's color
    canvas-draw.ts             — Pure rendering: background, sprites, slot overlay
    game-math.ts               — Exact odds tables and the luck check
    game-lab.ts                — Simulates whole sessions of any game
    game-stories.ts            — The history behind each game
    crash-inspirations.ts      — The real games named on the Learn and setup pages
    analytics.ts               — Plausible event helper
    casinoAudio.ts             — The sounds themselves, shared by every Metaincognita casino app
    keyboard.ts                — When game shortcuts must stay out of the way
  visual-themes/
    index.ts, types.ts         — The list of looks, and what a look supplies
    deep-space.ts              — The original starfield and jet
    neon-arcade.ts             — Synthwave city, pixel jet, scanlines
    sugar-rush.ts              — Candy land, peppermint rocket, melting icing
    vegas-meltdown.ts          — The strip, the volcano, fountains, gold-plated jet
    dragons-hoard.ts           — The night valley, the sleeping dragon and its gold, jade dragon
    *-pieces.ts                — Their crates, reel symbols and cabinets
    scene-kit.ts               — The mood that makes a scene follow the game, lettering, painting helpers
    pixel-text.ts              — Block capitals for arcade lettering
  fountain-pigeon/
    bird.ts                    — The pigeon, its moods, gear and placard
    flight.ts                  — Where it is at each moment of a hop
    scene.ts                   — The Strip, the lake and the fountains
  components/
    AppHubLink.vue             — The link back to the Metaincognita hub
    SoundSwitches.vue          — The Game sound and Casino crowd switches
  components/flameout/
    Canvas.vue                 — Render loop, collision, variant orchestration
    Controls.vue               — Bets, cash-out buttons, auto-cashout, crash target
    Predictor.vue              — The signal panel and its scoreboard
    GameScene.vue              — The demo on the setup screen
    PigeonScene.vue            — Fountain Pigeon's canvas
    PixelSprite.vue            — One pixel-art sprite
    LookPicker.vue             — One tile per look, each drawn by the look itself
    HistoryStrip.vue           — Color-coded crash point badges
    HowToPlay.vue              — First-visit tutorial modal
    Stats.vue                  — Session/Probability sidebar
    StatDetail.vue             — The dialog behind each figure in the sidebar
    WinRateSparkline.vue       — Running win rate, shown in the Rounds dialog
    StrategyLab.vue            — Batch simulation UI with compare-all chart
    StrategyOdds.vue           — Bust / ahead odds over many sessions
  spa-loading-template.html    — Branded dark loading screen
  pages/
    index.vue                  — Setup screen
    game.vue                   — Main game
    ladder.vue                 — The Ladder
    pigeon.vue                 — Fountain Pigeon
    stats.vue                  — Each game's session and exact odds
    lab.vue                    — Sim Lab, plus the Strategy Lab for Classic
    history.vue                — Each game's round log
    story.vue                  — Where each game comes from
    learn.vue                  — The mathematics, provably fair, and history
  layouts/
    default.vue                — App shell (top bar, bottom bar)
```

The social card at the top of this page is drawn by the same artwork code: `docs/og-card/vite.config.ts` says how to remake it.

The headless engine pattern separates game logic from rendering. All math lives in pure functions (`flameout-math.ts`, `flameout-variants.ts`), all state in the Pinia store, and all UI in Vue components. Round timing derives from wall-clock timestamps rather than the animation loop, so rounds resolve correctly even if the page unmounts mid-flight — navigating away can never freeze a round into a risk-free cashout. The Strategy Lab does not run the engine: it calls the same crash point and payout functions directly, with a seeded generator.

---

## The Mathematics of Crash Games

The mathematical model behind crash games is one of the most elegant in all of casino gaming. The probability structure is fully transparent, the house edge mechanism is simple, and every key property can be demonstrated empirically by running simulated rounds.

### Crash Point Distribution

The crash point for each round is drawn from an inverse distribution. For a game with house edge `h` (e.g., 0.03 for 3%), the Return to Player (RTP) is `r = 1 - h`:

```
P(multiplier ≥ m) = r / m
```

The probability of the multiplier reaching at least `m` before crashing is simply the RTP divided by `m`.

For a 97% RTP game:

| Target | Probability | Implied Odds |
|---|---|---|
| 1.01× | 96.04% | ~24:1 on |
| 1.10× | 88.18% | ~7.4:1 on |
| 1.50× | 64.67% | ~1.8:1 on |
| 2.00× | 48.50% | ~1.06:1 against |
| 3.00× | 32.33% | ~2.1:1 against |
| 5.00× | 19.40% | ~4.2:1 against |
| 10.00× | 9.70% | ~9.3:1 against |
| 20.00× | 4.85% | ~19.6:1 against |
| 50.00× | 1.94% | ~50.5:1 against |
| 100.00× | 0.97% | ~102:1 against |
| 1,000.00× | 0.097% | ~1,030:1 against |

Note the crossover: at 2.00×, the probability drops just below 50%. A "double your money" bet is *slightly worse* than a coin flip — the house edge makes the difference.

### Generating Crash Points

To generate a crash point from a uniform random number `R ∈ [0, 1)`:

```
crashPoint = floor(100 × r / (1 - R)) / 100
```

When `R` is close to 0, the crash point is near 1.00× (instant crash). When `R` is close to 1, the crash point approaches infinity.

**Instant crashes** are the house edge mechanism. A percentage of rounds crash at exactly 1.00×, meaning every player loses regardless of strategy. The frequency of instant crashes equals the house edge: a 3% house edge produces approximately 3% instant crashes. This is the *sole* mechanism by which the casino enforces its edge. Without instant crashes, the expected return would be 100%.

### Expected Value Invariance

This is the most important mathematical property of crash games and the central educational lesson of Flameout:

**The expected value of every bet is identical regardless of the cashout target.**

Proof for a $1 bet at RTP `r`, cashing out at multiplier `m`:

```
EV = P(win) × profit − P(lose) × bet
EV = (r/m) × (m − 1) − (1 − r/m) × 1
EV = r − r/m − 1 + r/m
EV = r − 1
```

The multiplier `m` cancels out completely. For a 97% RTP game, EV = −$0.03 per dollar wagered, whether the player cashes out at 1.10× or 500×.

This means:
- There is **no "optimal" cashout target**
- Conservative strategies (low cashout) and aggressive strategies (high cashout) produce the **same long-run loss rate**
- The only thing that changes is **variance** — how wildly results swing in the short term
- Low targets: frequent small wins, occasional total losses
- High targets: frequent total losses, occasional large wins
- Over thousands of rounds, **all strategies converge to the same house edge**

This property makes crash games "strategy-proof" from a pure EV standpoint. The game is entirely about risk tolerance, bankroll management, and the psychological illusion of control.

### Variance and Volatility

While EV is invariant, variance is not. The standard deviation of returns per round increases dramatically with higher cashout targets:

- **Auto-cashout at 1.10×**: Very low variance. Win ~88% of rounds but only gain 10% per win. Bankroll grinds down slowly.
- **Auto-cashout at 2.00×**: Medium variance. Win ~48.5% of rounds, doubling each time. Feels like a coin flip with a slight house lean.
- **Auto-cashout at 10.00×**: High variance. Win ~9.7% of rounds, but each win is 10× the bet. Long losing streaks are common.
- **Auto-cashout at 100.00×**: Extreme variance. Win ~0.97% of rounds. You might play 200 rounds before hitting one, but it pays 100×.

### The Gambler's Fallacy

Crash games are particularly susceptible to the gambler's fallacy because the round history is prominently displayed. After seeing five consecutive crashes below 2.00×, it *feels* like a high crash is "due." It is not. Each round is an independent random event. The probability of the next round reaching 10.00× is exactly 9.7% (at 97% RTP) regardless of what happened in the previous 5, 50, or 500 rounds.

Flameout exposes this explicitly through its analytics layer — with a probability calculator whose answer for any target never depends on the history strip, and a distribution chart that converges to theory regardless of streaks.

### Betting Systems Don't Work

The Martingale strategy (double your bet after each loss, revert to base after each win) is popular among crash game players. It does not change the expected value. It changes the *distribution* of outcomes: frequent small wins punctuated by catastrophic losses when a long losing streak exhausts the bankroll.

Flameout's Strategy Lab allows you to simulate Martingale, D'Alembert, Fibonacci, Paroli, and flat betting over thousands of rounds, then compare — visually demonstrating that all systems lose the same share of whatever they wager. What differs is how much they wager, and so how much they lose in dollars. It plays 1,000 sessions of each, because a single run misleads: over 1,000 rounds at 2×, with $1 bets and $1,000, Fibonacci finishes ahead about 73% of the time and still loses money on average.

### House Edge in Context

| Game | Typical House Edge |
|---|---|
| Crash (99% RTP) | 1.0% |
| Blackjack (basic strategy) | 0.5% |
| Craps (Pass Line) | 1.41% |
| European Roulette | 2.70% |
| Crash (97% RTP, e.g. Aviator) | 3.0% |
| American Roulette | 5.26% |
| Crash (95% RTP) | 5.0% |
| Slots (average) | 2–10% |

Crash games with 99% RTP are among the lowest house edges in casino gaming. However, rounds come so fast that the hourly cost can still be significant. At 97% RTP and $10 per bet, every 100 rounds cost **$30** in expected losses, and Flameout on auto-bet with a 2× target plays about 690 rounds an hour: about **$206/hour**.

---

## The Provably Fair System

Crash games pioneered the "provably fair" concept in online gambling — using cryptographic hash chains to prove that outcomes were predetermined and unmanipulated. The system is one of the most elegant applications of cryptographic hashing outside of blockchain consensus itself, and it emerged from the same community that built Bitcoin.

### The Problem: Why Can't You Just Trust the Casino?

In a traditional online casino, a Random Number Generator (RNG) runs on the casino's server. The player sends a bet, the server generates a random outcome, and the server tells the player what happened. The player has no way to verify that the outcome was truly random or that the casino didn't manipulate it after seeing the bet.

Third-party auditors (like eCOGRA or GLI) certify that the RNG is fair by testing large samples of outcomes. But the player is still trusting: (a) the casino to actually use the certified RNG, (b) the auditor to be competent and honest, and (c) that no one has tampered with the system between audits.

Provably fair systems eliminate all three trust requirements. The player can verify every single outcome themselves, using nothing but a hash function and the data the casino publishes.

### The Core Insight: Hash Functions Are One-Way

The entire system rests on a single property of cryptographic hash functions like SHA-256:

- Given an input, computing the hash is trivial (nanoseconds).
- Given a hash, finding the input is computationally infeasible (centuries, even with all the world's computing power).
- Any change to the input — even flipping a single bit — produces a completely different hash.

This means a casino can **commit** to an outcome by publishing its hash, without revealing the outcome itself. Later, when the casino reveals the actual outcome, anyone can verify it matches the committed hash. If the casino tried to change the outcome after committing, the hash wouldn't match.

### Step 1: The Hash Chain (Pre-Generating All Outcomes)

Before a single game is played, the casino generates the outcomes for every future round — potentially millions of them — using a **hash chain**:

```
Game 10,000,000:  seed₀ = random 256-bit value
Game  9,999,999:  seed₁ = SHA-256(seed₀)
Game  9,999,998:  seed₂ = SHA-256(seed₁)
...
Game          1:  seed₉,₉₉₉,₉₉₉ = SHA-256(seed₉,₉₉₉,₉₉₈)
```

The chain is generated in reverse: the casino picks a random starting seed, hashes it to get the next game's seed, hashes that to get the one after, and so on for millions of rounds. The games are then **played in reverse order** — Game 1 uses the last seed in the chain, Game 2 uses the second-to-last, and so on.

This reverse ordering is critical. Before Game 1 is played, the casino publishes `SHA-256(seed₉,₉₉₉,₉₉₉)`: the hash of Game 1's seed, not the seed itself, which would give the outcome away. After Game 1 is played, the casino reveals Game 1's actual seed. The player can verify that `SHA-256(revealed_seed) == published_hash`. This proves the seed was determined before the game started.

But here's the key insight: because Game 1's seed is itself the hash of Game 2's seed, revealing it also **commits** the casino to Game 2's outcome. The player knows that Game 2's seed must hash to Game 1's seed. The casino cannot change it.

This cascading commitment means the entire sequence of 10 million games was locked in before the first game was played. The casino cannot manipulate any individual outcome without breaking the chain.

### Step 2: The Client Seed (Preventing Casino Pre-Knowledge)

There's a subtlety: if the casino generated all the outcomes, couldn't they have arranged the sequence to be unfavorable to specific players or betting patterns?

To prevent this, a **client seed** (or public salt) is introduced. This is a value the casino cannot control or predict at the time it generates the hash chain. Common choices:

- **A future Bitcoin block hash**: The casino commits to using the hash of, say, Bitcoin block #850,000 as the client seed. Since no one can predict what that hash will be until the block is mined, the casino cannot tailor its hash chain to that seed.
- **A public random beacon**: Services like NIST's Randomness Beacon or drand provide publicly verifiable random values at scheduled intervals.
- **Player-provided seeds**: Some implementations let each player contribute their own seed, which is combined with the server seed via HMAC.

The final game outcome is derived from `HMAC-SHA256(server_seed, client_seed)`, not from the server seed alone. Since the client seed is unknown when the hash chain is generated, the casino cannot predict which crash points will result — even though it chose the server seeds.

### Step 3: Deriving the Crash Point from a Hash

Given the combined hash (a 64-character hexadecimal string), the crash point is derived mathematically:

```
hash = HMAC-SHA256(server_seed, client_seed)

// Take the first 52 bits (13 hex characters) as an integer
H = parseInt(hash.substring(0, 13), 16)

// Force an instant crash on 1 hash in 101 (about 0.99% of rounds)
if (H % 101 === 0) return 1.00

// Otherwise, map the hash to a crash point
crashPoint = floor((100 × 2^52 - H) / (2^52 - H)) / 100
```

This is the formula from Bustabit's original version. The result is fully deterministic from the hash, and 52 bits (4.5 quadrillion possible values) is enough resolution for crash points from 1.00× to astronomical multipliers.

It is easy to read this as a flat 1% house edge, but it is not one. Working the probability through gives:

```
P(crash ≥ m) = (100 / 101) × 99 / (100m − 1)
```

The divisibility check takes about 1%, and the mapping takes up to another 1%, more of it the higher the target:

| Cashout target | House edge |
|---|---|
| 1.01× | 1.00% |
| 2.00× | 1.49% |
| 10.00× | 1.88% |
| 100.00× | 1.97% |

So the invariance proved above does not hold for this formula: a low target really is cheaper than a high one. Flameout's own formula has no such tilt. With `X = H / 2^52`, `floor(100 × r / (1 − X)) / 100` gives `P(crash ≥ m) = r/m` at every target, and the instant crashes come out of it without a separate check.

### Step 4: Player Verification

After each game, the casino reveals:
- The **server seed** for that game
- The **client seed** that was used

The player verifies:

1. `SHA-256(revealed_server_seed) == previously_published_hash` — This proves the server seed was committed before the game started.
2. `derive_crash_point(HMAC-SHA256(revealed_server_seed, client_seed)) == actual_crash_point` — This proves the crash point was correctly derived from the committed seed.
3. The revealed server seed becomes the expected hash for the *next* game, maintaining the chain.

Any player can run these checks independently. No trust in the casino, the auditor, or anyone else is required. The mathematics are self-verifying.

### Why This Matters Beyond Gambling

The provably fair system is a practical demonstration of several fundamental cryptographic concepts:

- **Commitment schemes**: Committing to a value without revealing it, then proving you didn't change it later. This is the same principle used in sealed-bid auctions, voting protocols, and zero-knowledge proofs.
- **Hash chains**: The same structure underlies blockchain technology, certificate transparency logs, and Git's version control system.
- **HMAC (Hash-based Message Authentication Code)**: Combining a secret key with a message to produce an unforgeable authentication tag — the same primitive used in API authentication, JWT tokens, and TLS.
- **Deterministic randomness**: Deriving apparently random outputs from deterministic inputs in a way that's verifiable — the foundation of deterministic wallets (BIP-32), key derivation functions, and pseudorandom function families.

The provably fair crash game is, in essence, a toy example of the same cryptographic primitives that secure billions of dollars in cryptocurrency and internet infrastructure. It's one of the most accessible demonstrations of why hash functions are useful.

### Limitations

Provably fair systems guarantee that the casino didn't manipulate outcomes *after* committing to the hash chain. They do *not* guarantee:

- That the RNG used to generate the initial seed was truly random (a compromised RNG could produce a subtly biased chain)
- That the casino's implementation is bug-free
- That the casino won't simply shut down and refuse to reveal seeds
- That the house edge is what the casino claims (the player must verify the modulus and formula)

In practice, the open-source community around crypto casinos provides significant oversight. Bustabit's verification code is public, and independent scripts exist to verify entire game histories after the fact.

### Flameout's Approach

Flameout is an educational simulator — no real money is at stake, so a full provably fair implementation would be security theater. Instead, Flameout uses client-side `Math.random()` for live play and a seeded PRNG (mulberry32) for reproducible strategy comparisons. The educational value lies in *explaining* how provably fair works, not in implementing it.

---

## A Brief History of Crash Games

### Origins: MoneyPot and the Bitcointalk Forum (2014)

The crash game was born not on a casino floor or in a game studio, but on the **Bitcointalk forum** — the primordial message board of the cryptocurrency community.

In July 2014, a Canadian developer named **Eric Springer**, posting under the handle "espringe," introduced a game called **MoneyPot**. The concept was deceptively simple: a multiplier starts at 1× and rises until it "crashes." Players bet on when to cash out. If they bail before the crash, they multiply their Bitcoin wager. If they don't, they lose it.

Springer drew his inspiration from the one thing every crypto enthusiast in 2014 understood viscerally: **volatility**. Cryptocurrencies rocket in value until, one day, they go to zero. The people who exit in time get rich. The people who hold too long get wiped out. Springer took that dynamic — a dynamic his audience was already emotionally addicted to — and turned it into a game.

MoneyPot was visually primitive: a bare x/y-axis graph with a single line that went up until it didn't. There was no plane, no rocket, no astronaut. Just a line on a chart — which, for an audience of Bitcoin traders, was exactly the right aesthetic. As one industry observer later noted, it looked more like a STEM assignment than a game.

Within two months of its announcement, MoneyPot had logged over **250,000 plays** and processed more than **180 BTC** in wagers from **1,750 users**. In September 2014, with Bitcoin hovering around $450, that represented roughly $81,000 in total wagering volume.

Two features proved prescient. First, it was a **social game**: all players bet on the same event simultaneously, creating a shared experience of watching the line rise together. Second, it introduced a **provably fair system** based on cryptographic hash chains — both features that would become standard in the genre.

### The Handoffs: From MoneyPot to Bustabit (2015–2018)

Running a real-money gambling platform as a solo developer proved exhausting. In 2015, Springer sold MoneyPot to **Ryan Havar**, a Bitcointalk community member. Havar rebranded the game as **Bustabit** and introduced the "last-longer bonus" — a prize pool funded by taking a 1% cut of every wager and awarding it to the last player to successfully cash out before each crash. This injected a competitive game-theory element into a pure-chance game: players now had an incentive to wait longer than everyone else.

The community's response was mixed. Some loved the competitive twist. Others saw it as an unnecessary additional edge. The debate foreshadowed a persistent tension in crash game design: how much "game" should be layered on top of the core multiplier mechanic?

Havar eventually sold Bustabit to **Daniel Evans**, who still operates the site. Evans removed the last-longer bonus, added non-cryptocurrency payment options, and — unusually for a gambling operator — allowed **third-party investors to bankroll the game** in exchange for profit shares, turning Bustabit into something like a decentralized casino.

Bustabit also supported **user-created gambling scripts** — automated betting strategies written in JavaScript. This attracted a technically sophisticated user base of amateur quants optimizing algorithms against a 1% house edge, generating content and discussion that kept the platform alive.

### The CS:GO Skin Gambling Connection (2015–2017)

While Bustabit evolved in the crypto niche, crash games were spreading through an unexpected vector: **Counter-Strike: Global Offensive skin gambling sites**.

The CS:GO skin economy — where cosmetic weapon finishes could be traded for real money — had given rise to an entire ecosystem of gambling platforms. Crash was a natural fit: fast, simple, visually straightforward, and easy to implement. By 2016–2017, crash had become a staple alongside coinflip and jackpot games on platforms like CSGOCrash, bringing the format to **millions of gamers** — many of them teenagers who might never have encountered cryptocurrency casinos.

The term "crash gambling" solidified as the genre's name during this period. The CS:GO gambling boom eventually attracted regulatory scrutiny and largely collapsed when Valve shut down the Steam API access that enabled skin trading. But its contribution was significant: it proved crash games had mass appeal far beyond Bitcoin enthusiasts.

### Spribe and the Birth of Aviator (2018–2019)

The leap from crypto niche to mainstream casino came courtesy of **Spribe**, a game studio headquartered in Kyiv, Ukraine. Founded in 2018, Spribe set out to modernize casino content for a generation raised on mobile apps and social media.

CEO **David Natroshvili** has always been candid that he did not invent the crash game. What Spribe did was take the raw mechanics of MoneyPot/Bustabit and apply professional game design, polished UX, and aggressive marketing. As Natroshvili has said: Facebook wasn't the first social network; Apple wasn't first to make mobile phones; Amazon didn't invent e-commerce. They all just did it better.

**Aviator** launched in late 2018 and quickly became a phenomenon. The game replaced the bare chart line with a charming **little red plane** that climbed across the screen, trailing a path behind it. When the crash came, the plane flew away. The mechanic was identical to MoneyPot's, but the presentation was warm, intuitive, and — crucially — **performant on low-end mobile devices with limited bandwidth**.

This last point mattered enormously. Aviator's rise was fueled by markets where smartphone penetration was high but data speeds were low: **Africa, Brazil, India, and Southeast Asia**. A crash game requires almost no data to operate — it's a single number rising on a screen. No 3D graphics, no heavy assets, no streaming video. In regions where players accessed casinos on $100 Android phones over 3G connections, Aviator loaded fast and ran smoothly while slot games stuttered and live dealer games were unplayable.

### The Explosion: $160 Billion and 77 Million Monthly Players (2020–2025)

The COVID-19 pandemic accelerated online gambling globally, and crash games — particularly Aviator — rode the wave. By the end of 2020, nearly every cryptocurrency casino offered a proprietary crash title.

Spribe's trajectory from 2020 onward is staggering:

- **90% market share** of the crash game vertical
- Integration with **thousands of operators** worldwide (Spribe reported 4,500 active clients in January 2025)
- More than **77 million monthly players** by the end of 2025, by Spribe's own figures
- Over **$14 billion** in wagers in a single month (December 2024) — one of the largest single-game betting volumes in online casino history. These are company-reported numbers, not audited ones
- Licensing from the UK Gambling Commission, Malta Gaming Authority, and multiple other jurisdictions
- Partnerships with UFC, WWE, and AC Milan, plus ambassadors including UFC fighters Tom Aspinall and Alex Pereira

In Africa, Aviator saw a **53.93% year-on-year rise** in monthly active players in 2024, with the continent accounting for nearly 20% of new global player inflows. In India and Asia-Pacific, monthly active users grew by an astounding **629.67%** in 2024.

Aviator became so popular in Brazil that players developed their own nickname for it: **"Jogo do aviãozinho"** (the little airplane game). It became a grassroots cultural phenomenon, with players searching for the game by name before they even chose which casino to play on — a reversal of the normal acquisition funnel that fundamentally changed the economics of operator-player relationships.

### Why It Caught Fire: The Psychology of the Crash

Several psychological factors converge to make crash games uniquely compelling:

**The illusion of control.** Unlike a slot machine, where you press a button and fate decides, a crash game makes you feel like *you* decided the outcome. You chose when to cash out. You could have waited longer. You could have bailed sooner. This sense of agency — even though the EV math is identical regardless of your choice — is profoundly engaging.

**Real-time shared experience.** Watching the multiplier climb alongside hundreds of other players, seeing who bails at 1.5× and who's still riding at 8×, creates a collective tension that slots and table games rarely match. The live chat amplifies this: players celebrate big wins, mourn crashes, and egg each other on in real time.

**Speed.** Most rounds last seconds. The dopamine cycle — bet, anticipation, resolution — completes in under a minute. This is faster than almost any other casino game. More rounds per hour means more emotional peaks per hour.

**The crypto-native aesthetic.** The rising multiplier line looks exactly like a cryptocurrency price chart. For a generation raised on watching Bitcoin's value spike and crash, the crash game format feels familiar, almost nostalgic. It's a game that mirrors the emotional experience of speculative trading.

**Low barriers.** No rules to learn, no strategy to study, no cards to count, no table etiquette to navigate. Place your bet. Watch the number go up. Click the button. Anyone can play within five seconds of seeing the game.

### The Legal Battles

Success breeds imitation and litigation. By 2024, the crash game space had become contentious enough to produce real legal drama.

A Georgian company called **Aviator LLC** — not affiliated with Spribe — claimed ownership of the Aviator brand name and sued Flutter Entertainment (one of the world's largest gambling operators) for offering Spribe's version. In August 2024, Aviator LLC claimed it had been awarded **€330 million in damages** from Flutter — coincidentally the same amount Flutter reportedly paid to acquire Adjarabet, the Georgian operator founded by Aviator LLC's owner.

Spribe contested the claims in Georgian courts. The dispute highlights the enormous financial stakes now attached to the crash game format.

### Where It Stands Today (2026)

Crash games represent approximately 1.1% of European iCasino gross gaming revenue — a figure that understates their cultural impact and growth trajectory. New entrants continue to iterate: **Aviatrix** offers NFT-based customizable aircraft, Evolution adapted crash mechanics into its live game show format with **Cash or Crash**, and every major game provider now offers at least one crash title.

But the fundamental game — the game Eric Springer built on the Bitcointalk forum in 2014 — remains unchanged. A number goes up. At some point it stops. Your only decision is when to get out.

It's the simplest game in any casino. And twelve years after its invention, it's one of the most popular gambling formats on Earth.

---

## The Name

*Flameout* derives from the aviation term: the failure of a jet engine's combustion, causing sudden loss of thrust. In a crash game, the multiplier is the engine — it climbs, it roars, and at some unpredictable moment, it flames out. The player's only decision is when to bail.

---

## License

MIT — see [LICENSE](LICENSE).

---

*Flameout is part of the Metaincognita casino simulator suite: educational tools for understanding the mathematics of casino games. No real money. No gambling promotion. Just math, probability, and the eternal human impulse to push the button one more time.*
