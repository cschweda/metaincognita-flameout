# Changelog

All notable changes to Flameout will be documented in this file.

## [Unreleased]

### Added

- **A goal for every session.** On the setup screen you say what you'd like to go home with: a quarter more, half as much again, or double. *No goal* is still there for practice, with re-buys as before
- **The odds of getting there**, for three ways of playing each game: how many people in 100 make it and, right beside it, how many go broke. They come from playing 2,000 people through each plan by the game's own rules, for the house edge and bankroll you chose
- **Your money is the biggest thing on the page**, with how far up or down you are and how far the goal is. Wins roll up. Once you have your goal, auto-bet stops and the bar turns green and offers to let you take it home
- **A real ending.** *Go home* closes the session and shows what you brought, what you left with, your best round, the most you had, and how much was the house edge and how much was luck
- **Trophies**, on their own page at the end of the bottom bar. Eleven of them, all for trying or learning something: the right rung on the Ladder, letting auto-cashout keep your plan, reading the math to the end. None needs a bigger bet, a long session or a big win. They are kept in the browser, and none pops up while a round is in the air
- **Stats, Lab, History and Story for every game**, linked along the bottom of every screen. Stats sets your session against the exact odds and says how much was luck. The Lab plays two plans of your choice for 1,000 sessions on the same luck. Story tells where each game really comes from
- The Ladder and Fountain Pigeon keep a log of their last 500 rounds. Rounds played before this are in the totals but not in the log
- **Fountain Pigeon** (`/pigeon`): fly a small, serious pigeon past ten casino fountains and land before one goes off. Every fountain is a separate draw, so there is no best place to stop, and the gurgling that seems to say when to go means nothing: a scoreboard compares your timing with pure chance. The pigeon only ever gets wet, and always tries again
- **Looks:** the crash games can change their scenery, from the setup screen or the *Look* button in the game, even mid-round. **Neon Arcade** joins the original, now called Deep Space: a synthwave city with lasers, palm trees, a rainbow trail, a pixel jet and marquee bulbs. Its scenery follows the game live: it speeds up and catches fire as the multiplier climbs, the lasers close in as a target nears, a loss cuts the city's power, and a round that made money gets a sunrise and falling coins. **Sugar Rush** is a candy land with a peppermint rocket, a candy-cane trail and a lollipop sun with feelings; a loss melts it all to chocolate. **Vegas Meltdown** is a casino strip with a volcano that heats up with the multiplier and a gold-plated jet; a loss blacks out the strip and melts the lettering. **Dragon's Hoard** flies a jade dragon over a red one asleep on its gold, which stirs as the multiplier climbs and wakes on a loss. Crates, slot triggers and reels match the look. Scenery reacts only to what is already on screen, so it can never hint at a crash. Pictures only: odds, payouts and timing are the same in every look

### Changed

- A session with a goal has no re-buy, and opens with a bet of a twentieth of your money, the bet its odds are worked out for
- Money comes first on the setup screen: the bankroll and the goal are above the house edge and the speed
- On a phone the round's status sits over the sky, which gives the flight more height
- **Fountain Pigeon:** a soaking now puts the amount lost in large type across the scene
- **New social card**, drawn by the game's own artwork code (`docs/og-card`): one flight through Sugar Rush, Neon Arcade and Vegas Meltdown, with the pigeon looking on
- The *Look* choice on the setup screen appears only for the crash games. The Ladder and Fountain Pigeon draw their own scenery, so it did nothing there
- **Predictor is hidden for now:** it is off the setup screen and the Stats, Lab, History and Story lists. A saved Predictor session can still be resumed
- **Analysis is now two pages.** The session figures moved to Stats and the Strategy Lab moved to the Classic Lab. Old `/analysis` links go to Stats
- The engine is rougher: two cylinders out of tune, overdriven, with a sputter and a pulsing exhaust. It climbs through the same notes as before. The casino crowd is slightly quieter
- **Predictor looks like the scam it is about:** a sunburst panel, a blinking signal readout and a gold VIP tier. Each call is stamped CAME TRUE or WRONG, and the scoreboard is there from the first round. The notice that the service is a fake is easier to read than before
- Game sounds are a little louder than the casino crowd, as they are when you stand at the table. The quieter ones (chips, clicks, buttons) no longer get lost in it.

### Fixed

- **Start a new game?** said to use Resume but had no such button. It now names the saved game and can resume it
- **Jackpot:** a pair now lights up only its two matching reels. All three used to light up


## [0.9.0] - 2026-12-23

### Added

- **Sound, with two switches in the top bar.** *Game sound* is the jet taking off, an engine that climbs with the multiplier, the crash, coins and results, the slot reels, crates and Ladder balls. *Casino crowd* is a recorded casino floor around you on the setup screen and in the games. Both start on, work separately and are remembered. Nothing plays before your first click or key press, and Auto-bet makes one sound per result

## [0.8.0] - 2026-12-23

### Added

- **Two Bets:** two stakes on one flight, each with its own auto-cashout and cash-out button. A round counts as won only if the two together made money
- **Short It:** bet that the round crashes below a target. The payout keeps the same house edge as every other bet
- **Ladder** (`/ladder`): draw balls without replacement to climb 12 rungs. The first game here where when you stop changes your odds, and it tells you what your choices cost
- **Predictor:** the classic game with a fake signal service, a VIP upsell and a scoreboard that shows the calls are worth nothing

- **After a cashout, the game shows where the round would have crashed**, under the profit. Screen readers hear it too. It appears only once the bet is settled

### Changed

- **The setup screen is an arcade game select**: pixel art, a color and a short demo for each game, and settings that say what they mean in play. Demos stop after a few seconds and stay still under reduced motion
- How to Play explains each new game the first time it is opened

### Fixed

- **Round History was cut off on phones**: Profit was clipped and Balance could not be reached. The table now fits, and scrolls if it has to
- **Max Drawdown counted the bet in flight** as a loss, then shrank after a win. It now moves only when a round settles
- **The flight curve is smooth.** It was drawn from the two-decimal multiplier, so it climbed in steps
- **Every page links to the game**, and Back no longer leaves the site for a visitor who arrived on History, Analysis or Learn directly
- Screen readers hear which mode, preset, tab or toggle is selected
- "1 rounds played"
- The Learn page and README no longer quote 80–120 rounds an hour, which had no source, and give Flameout's own measured pace instead
- **The Learn page and README said Bustabit's original formula gives a flat 1% house edge. It does not**: the edge runs from 1.00% at 1.01× to 1.97% at 100×. Both now show the real figures
- The README said the casino publishes Game 1's seed before Game 1 is played. It publishes that seed's hash
- The README says that the Strategy Lab has no maximum bet, and its architecture section lists the files it was missing and no longer claims that the Lab runs the game engine

## [0.7.0] - 2026-12-21

### Added

- **The Strategy Lab plays 1,000 sessions of each system**, not one, and leads with the odds: how often a system goes bust, how often it finishes ahead, its median ending balance and its average result. Over 1,000 rounds Fibonacci finishes ahead about 73% of the time and still loses money on average, which a single run could not show. The run can be stopped early and keeps what it has. The balance chart is now labelled as one of those sessions

### Changed

- The Strategy Lab starts at 1,000 rounds per session instead of 10,000, closer to a real session
- Major upgrades: Pinia 4 (with `@pinia/nuxt` 1), Vitest 5 and happy-dom 21. No source changes were needed. `pnpm audit` is down to 25 advisories, none critical. TypeScript stays on 6.0 until `typescript-eslint` supports 7

### Fixed

- On a phone, the Strategy Lab's results table could not be scrolled with a keyboard

## [0.6.0] - 2026-12-21

### Added

- **Plausible analytics** on every page, including the client-only game shell. Cookieless, no personal data. The Content-Security-Policy allows `https://plausible.io` in `script-src` and `connect-src` and nothing else off-site; the inline stub is allowed by hash like the other inline scripts
- **Ten Plausible events**: Game Started (mode, edge, speed), First Bet, Session Milestone at 10 / 50 / 100 / 500 rounds, Busted, Rebuy, Strategy Lab Run (strategy, rounds), Stat Detail Opened (stat), How To Play Shown, Auto Cashout Set and Auto Bet Enabled. Nothing is sent per round, and no bet, balance or payout is ever sent

- **Search and AI metadata.** Every page has a canonical URL, and `og:url` follows it instead of always naming the home page. A JSON-LD block describes the site, the app and the page, with the publisher (Metaincognita), the first-published date and the build date. `robots.txt`, `sitemap.xml` and `llms.txt` are served from the site root
- **The games that inspired Flameout** are named on the Learn page (MoneyPot, Bustabit, Aviator, JetX, Spaceman, Cash or Crash, Aviatrix, DraftKings Rocket), in a line on the setup page, and in the description, keywords and `llms.txt`, with a note that Flameout is not affiliated with any of them

- **Screenshots in the README**: a round in flight, the setup screen, Gauntlet mode, Session Analysis and the Strategy Lab (`docs/screenshots/`)

### Changed

- **The Learn page explains the gambler's fallacy from scratch**, for a reader with no background in maths or gambling: a coin that has no memory, why the feeling is so convincing, the 1913 Monte Carlo roulette run, and what it means for a crash game
- **The social card is 1200×630**, up from 1072×561, the size the large-card platforms recommend. Same artwork

- **The RTP modal and the README say that payouts are rounded down to the cent.** Whole-dollar bets pay exactly; a bet with odd cents can lose a fraction of a cent on each win, which is worth up to about half a point of RTP near the $1 minimum. The rounding itself is unchanged
- **The README spells out what the Gauntlet's 3% is 3% of**: the worst hazard a crate can hold, which is 3.9% of the crash bet per crate and about 12% of what crates take from players

### Security

Red/blue audit, 2026-12-21. The full report, including what was attacked and held, is in the README.

- **The Content-Security-Policy no longer blocks a script on `/game`.** Nuxt UI injected a color cleanup script at runtime, where `write-csp.mjs` could not see it to hash it. The upgraded Nuxt UI does not inject it, so the policy stays as strict as it was
- **A saved round whose start time is in the future can end.** It used to hold at 1.00× with Cash Out locked until the clock caught up
- **`write-csp.mjs` hashes import maps and speculation rules.** It skipped them as data, but browsers hold them to `script-src`. Nuxt 4.7 puts an import map on every page, and without its hash the whole site renders blank
- CI declares read-only permissions
- **Dependencies upgraded within their major versions** (Nuxt 4.7.1, Nuxt UI 4.13.3, Vue 3.5.48, Vite 8.4.5) and the lockfile rebuilt. `pnpm audit` went from 179 advisories, 7 critical, to 27, none critical. The remaining ones are in build and test tooling

### Fixed

- **Space no longer bets or cashes out behind an open dialog.** Clicking text in a stats dialog and pressing Space placed a real bet underneath it. Steering keys are off there too, so the arrows can scroll the dialog
- **Crates and slot triggers stay on screen.** After the first of a round, about 9–30% were centred past the top or bottom of the canvas. The jet stays on screen too
- **The canvas keeps its size from one phase to the next.** It changed height by up to 35px, went blank for a frame and drew a new set of stars each time
- Stat rows are at least 24px tall (WCAG 2.5.8), and every page has a `main` landmark
- The EV proof in the README used the gross payout where the profit belongs, the same mistake fixed on the Learn page in 0.5.0
- The Learn page and Strategy Lab no longer imply that every betting system loses the same amount. They lose the same share of what they wager, and over short runs Martingale and Fibonacci often finish ahead
- The README no longer says both side games are balanced to zero. Jackpot spins are; Gauntlet crates have carried a 3% edge since 0.5.0

## [0.5.0] - 2026-12-19

### Added

- **Every stat in the Session panel opens a detail modal.** Each row and tile is a button; the modal says what the figure means, shows the numbers it is worked out from, and lists the actual rounds behind it where the history still holds them: the rounds of a streak, the stretch from high point to low point of the max drawdown, the round that set the peak, each forced instant crash. When the rounds can't be reconstructed (trimmed from the 1,000-round history, or a drawdown that involved a side game or re-buy) it says so instead of listing rounds that don't add up
- **The Rounds modal lists every round of the session with a win-rate sparkline**: the running win rate after each round, and under it one tick per round, up and green for a win, down and red for a loss. Hover or the arrow keys read any round; both update live as rounds settle
- **Biggest Win and Biggest Loss** rows in the Session panel: the largest single-round result in dollars, with the round behind it
- **Dollar amounts on Cash Out and on the round result.** The button shows what cashing out now would pay, beside the multiplier, from the same function the store pays with. The result box shows the amount paid and the profit on a win, and the amount lost on a crash
- **Log-scale toggle and y-axis anchors on the Strategy Lab chart.** On a linear axis one Martingale spike flattens every other curve into the floor; `log y` shows the grind underneath. The chart now also labels its top value and the starting-bankroll line, so the curves have a readable scale
- **The hub exit** (`AppHubLink`): a gold `METAINCOGNITA` wordmark pinned to the far left of the top bar, on every route, linking out to `https://metaincognita.com` — the floor the whole suite hangs off. Flameout previously had no way home: once you were inside the simulator, the only way back to the other games was the browser's back button. It is a real `<a href>` (it leaves the SPA), opens in the same tab, is never gated or hidden, and — unlike the **Back** button beside it, which still confirms because it really does end a live round — it never confirms. It destroys nothing, and a player must always be able to get out. Suite chrome, so it stays gold in every app (guidelines §5)
- **Social preview card**: `public/og.png` (source: `docs/og-card.html`, rendered at 1072×561) plus `og:`/`twitter:` meta — shared links now unfurl with a branded card instead of nothing
- Per-page titles and descriptions for the History and Analysis pages

### Changed

- **The setup page is two columns on wide screens**, with the game modes and Start Game on the left and the settings, now marked optional, on the right, so Start Game is on screen without scrolling. Players had reported not knowing how to start. Narrow screens stay one column with Start Game pinned to the bottom; the resume banner sits above both columns
- **"Best Win" and "Worst Loss" are now "Longest Win" and "Longest Loss".** They were streak lengths that read as amounts
- **"Instant (house edge)" is now "Forced instant crashes"**, and its modal explains that a round can also crash naturally between 1.00× and 1.01× and display as 1.00× without being one. The old label read 0.0% on a short session and looked like a claim that the edge was zero
- The round-result box is green when the round was won; it was red for every outcome
- **The first Gauntlet crate and the first Jackpot trigger arrive 1.2–2.0 seconds into the round**, instead of 3.9–5.9 and 5.0–7.0. About three rounds in four are still flying at that point; on the old schedule roughly half had crashed before any crate reached the jet
- **Gauntlet items are mystery crates with a 3% house edge.** Every crate looks the same, and what it holds is rolled at the moment of contact, so steering decides how many side bets you take and never which ones — the way a real casino "skill" bonus works. The outcome table is unchanged and still balanced to zero; the edge is taken by a share of would-be bonuses coming up empty, sized so a crate costs 3% of what it puts at risk (39¢ at a $10 bet). Gauntlet used to pay anyone who steered well, which contradicted the simulator's own lesson
- **P&L is split into crash game and side game** in the game header, the stats sidebar and the Analysis page, whenever a side game is in play. A good run in the Gauntlet can no longer hide what the house edge is doing to the crash bets underneath
- **The game page works on a phone.** The stats sidebar was a fixed 320px column that opened by default and left about 70px for the game at 390px wide. Below 1024px it now starts closed and opens as an overlay; the header drops its round and edge labels on narrow screens
- **Gauntlet and Jackpot can be steered by touch**: hold and drag on the canvas and the jet flies toward your finger, at the same speed the arrow keys give. They were keyboard-only
- **WCAG AA contrast.** Muted text moved from `neutral-500`/`600` to `neutral-400`; gradient buttons are a shade darker; Cash Out uses dark text on amber; the LIVE badge no longer pulses its own text below the threshold
- Space is left alone on a button or link reached with the keyboard, so a keyboard user's Space presses that control instead of placing a bet. A button that only kept focus from a mouse click no longer fires a second time on key-up
- Sessions saved under the old $0.10 minimum bet now take the $1.00 minimum; one left with less than that is offered the re-buy
- Cash Out is disabled for the instant before 1.01× shows
- A typed auto-cashout target is shown as rounded (2.456 becomes 2.46)
- Aviator's figures on the Learn page and README are the ones Spribe has published, and say so
- **A manual cashout now wins an exact tie with the crash point, the same as auto-cashout.** The round ends once the multiplier moves *past* the crash point, so a cashout at m wins exactly when the crash point is at least m, however it was triggered. Manual play used to lose the tie, which cost about 0.01/m of unadvertised edge (96.1% measured at a 1.10× cashout against the advertised 97%)
- **Nothing cashes out below 1.01×.** A 1.00× cashout was a refund that also counted as a win; a forced-instant round stays unwinnable
- **One round resolver** (`utils/flameout-round.ts`). The live loop, manual cashout, re-entering the game page and settling from another page each carried their own copy of "auto-cashout first, then the crash" — which is how the tie rule drifted apart
- **Minimum bet is $1.00** (was $0.10), in the game and the Strategy Lab. Payouts floor to the cent, and on a ten-cent bet that floor is most of the profit: 10¢ at 1.05× paid 10¢, an RTP of 92% against the advertised 97%. Sessions saved earlier keep their old minimum
- **Gauntlet outcomes scale with the bet** (a coin is 10–50% of it). They were fixed at $1–$20 whatever the stake, so a ten-cent bet earned dollars per round
- **A Gauntlet crate can only be opened while the balance covers the worst hazard at that bet.** A hazard the balance could not cover used to be trimmed to whatever was left, so betting the whole bankroll made mines free while coins still paid
- **A Jackpot spin pays when the reels stop**, not when the trigger is collected — the header balance used to give the result away. The spin is held by the store and persisted, so leaving or reloading mid-spin keeps both the payout and the full time freeze
- Cashout targets are rounded to two decimals wherever they are typed
- Strategy Lab results show the bankroll, edge and seed they were run with; editing a field after a run no longer rewrites the P/L column
- How to Play quotes the configured house edge instead of a fixed 3%
- **The crash point is drawn when the bet is placed**, not staged while the player is still deciding. The staged outcome used to sit in the store — and in localStorage as soon as anything saved — where it could be read before betting
- **Auto-bet resumes when you return to the game page** instead of waiting for a click
- **Place Bet says why it is disabled** (below the minimum, above the balance, above the maximum)
- **One session, one active tab.** Two tabs used to play their own stale copies and overwrite each other's saves. A tab now adopts what another tab saved, and the game page pauses behind a "Continue here" prompt until it is chosen again
- **Re-buying no longer wipes the loss from P&L.** `initialBalance` is now the total bought in (starting bankroll plus re-buys); a busted-and-rebought session used to read `+$0.00`
- **"Max Drawdown" is the worst peak-to-trough drop of the session.** It was the current distance below the peak, which snapped back to zero on every new high
- **Content-Security-Policy drops `script-src 'unsafe-inline'`.** `scripts/write-csp.mjs` runs after `nuxt build`, hashes every inline script in the generated HTML, and writes the policy to `dist/_headers` (one of the scripts embeds the build id, so the hashes cannot live in `netlify.toml`). Also adds `base-uri 'self'`, `form-action 'self'`, `object-src 'none'`
- Node 22 everywhere (`.nvmrc`, Netlify, CI) — Node 20 reached end of life in April 2026
- **Auto-cashout ties now win — in the live engine AND the Strategy Lab.** The engine required `target < crashPoint` (tie lost) while the Lab used `crashPoint >= target` (tie won). Exact ties aren't rare with two-decimal crash points (~0.24% of rounds at a 2× target), so live auto-cashout play converged ~0.5pp *below* the advertised RTP — 96.58% measured vs the Lab's 97.07% at a 3% edge over 5M simulated rounds — and identical strategies produced different numbers live vs simulated. Tie-wins is the convention under which the published table and the EV proof are exact: P(win at m) = P(crash ≥ m) = rtp/m
- **"Instant crashes" now measures the house-edge mechanism, not the displayed 1.00×.** Each round carries an `instant` flag set only by the forced-crash branch. The displayed 1.00× rate is inherently higher (~3.96% at a 3% edge, = 1 − rtp/1.01) because the two-decimal floor rounds organic crashes in [1.00, 1.01) down to 1.00× — so the old stat sat a full point above the "~3%" the copy promised, forever. The Forced Instant stat now converges to the edge; the distribution chart's 1.00× marker uses the floored-distribution probability (1 − rtp/1.01) so its observed bar and theory marker actually converge (the old marker used the bare edge and the bar overshot it by ~30% no matter how many rounds you played — the opposite of the law-of-large-numbers lesson the chart teaches). Legacy records without the flag fall back to the displayed value
- **Fibonacci follows the classic system**: advance one position per loss, retreat two per win — previously any win reset to base, which is a different (and gentler) system than the one the label promised
- **History, Analysis, and the setup screen settle interrupted rounds on mount** (via the new `resolveInterrupted()`, which never starts a follow-up round) — a round that crashed while the app was closed now shows up in those numbers instead of waiting for the game page to be visited
- The canvas steers per-millisecond instead of per-frame (a 120Hz display steered twice as fast as a 60Hz one), re-reads `devicePixelRatio` on every resize (dragging to a different-density monitor kept the old ratio), and under reduced motion draws idle scenes once instead of repainting an identical frame at 60fps
- The sans font stack is now explicitly the system stack. `--font-sans` named `'Public Sans'`, but no webfont ships (local-only build, CSP `connect-src 'self'`), so every browser silently fell back to its default — now the fallback is the design
- CI tests on Node 20, matching `.nvmrc` and the Netlify build image — CI was validating a different major (22) than the one that builds production
- The Analysis page explains why the sample average crash point never settles (the distribution's true mean is infinite — the median is the stable statistic)
- The top bar's "Session active" label is `sr-only` below 640px so the hub exit always fits at 390px. The pulsing dot still carries it visually, and the text stays in the accessibility tree
- **Full static generation (`ssr: true`)**: every route is prerendered to real HTML at build time. Previously the deploy shipped an empty SPA shell — no `<title>`, no meta description, no content — so the entire Learn page was invisible without JavaScript. Now titles, meta, and all Learn content are in the HTML. The game page stays client-only via a route rule (`/game`: `ssr: false`), and the site remains a zero-server static deploy on Netlify
- Bottom-nav items are real links (`NuxtLink`) instead of programmatic buttons — crawlable by the prerenderer and search engines, middle-clickable, and they still park the live session before navigating
- Unknown URLs return a real 404 (`/404.html`) instead of soft-404ing to the home page with a 200

### Fixed

- **"Next round..." no longer shows under the Place Bet button.** The bet-problem message sat inside the button's `v-if` chain and became its head
- The setup page's custom edge and bankroll fields, and the game's bet, auto-cashout and probability fields, have accessible names
- `/game` has a `<title>` and `lang` before JavaScript runs (its client-only shell had neither)
- The stats sidebar can be scrolled from the keyboard
- Average and median crash show a dash before the first round instead of 0.00×
- **Payouts no longer lose a cent to floating point.** `Math.floor(bet × multiplier)` paid one cent short on about 3% of bet/multiplier pairs ($1 at 1.15× paid $1.14). Payouts are computed in integer hundredths, in one function
- **The bet and auto-cashout fields show the saved session after a reload of `/game`.** They copied the defaults before the session loaded, so they read $10 and "off" while the engine used the saved bet and a still-active target
- **Paroli restarts its cycle after three wins** (1, 2, 4, 1, 2, 4). It stayed at the base bet until the next loss
- **The EV proof on the Learn page** used the gross payout where the profit belongs; the algebra shown did not equal r − 1
- Steering keys no longer stick when the window loses focus mid-flight
- A cleared bet field says "Enter a bet amount" instead of disabling Place Bet without a reason
- **A manual cashout could win a round that had already crashed.** It paid the last painted frame's multiplier; when frames stop (hidden or occluded tab) that value goes stale while the round keeps running. Cashout now resolves against the wall clock in game-time order, and the store refuses any multiplier above the crash point
- **A `?demo=1` link silently replaced a saved session** on a fresh page load. Demo mode now only starts when there is no session to lose
- **Persisted round history is rebuilt row by row on load.** Only `crashPoint` was checked, so a non-numeric `id` turned the round counter into `NaN` for the rest of the session. Balance, pending bet and in-flight bet are coerced to whole non-negative cents, and fractional-cent bets are rejected
- **Betless "ghost rounds" can no longer start.** `placeBet` silently rejected invalid bets but the engine started the run anyway: Space with a cleared bet input launched a spectator round the player couldn't join or cash out, and auto-bet with an invalid pending bet looped empty rounds forever. `placeBet` now reports success and nothing starts without it; it also rejects non-finite amounts explicitly (NaN passed every guard comparison and would have poisoned the balance)
- **Editing auto-cashout mid-flight can't fire on a partially typed value.** The watcher applied every keystroke and the engine reads the target every frame — typing "2" on the way to "25" with the multiplier at 3.1× cashed out instantly at 2.00×, below the on-screen price. The field now commits on blur/Enter and locks while a bet is at risk
- **Side-game money survives a reload.** Gauntlet collections and jackpot stakes/payouts only reached localStorage at the next cashout/settle, so a reload mid-round rolled them back — and the jackpot time-freeze (`shiftRoundStart`) was never persisted, so a reload after a spin resolved the round on a timeline where the freeze never happened. `applySideGameDelta` persists immediately and spin-end persists the shifted clock (`endJackpotSpin`)
- **Arrow keys and W/S no longer steer — or `preventDefault` — while typing in a field** during Gauntlet/Jackpot rounds. The canvas key handler now uses the same editable-target guard as the Space handler (`isEditableTarget`), so arrows inside the auto-cashout input step the number again instead of flying the jet
- **Persisted settings are sanitized on load**, with the same clamps `initializeGame` applies — the bankroll and in-flight round already got this treatment, but a hand-edited payload could still smuggle in a negative house edge, an absurd speed factor, or an unknown game mode
- **Start Game on the setup screen now confirms before destroying a resumable session** — it sat right next to Resume with no warning, while the in-game New Game button already asked
- The probability explorer clamps its input — clearing the field showed "P(reaching) = 100.00%, ~1 in 1.0"
- How to Play guards its localStorage access — strict privacy modes could throw on mount
- The stats-sidebar toggle and the seed-randomize button have `aria-label`s (they were icon-only)
- **The modal close button had no × on the deployed site.** `lucide:x` is Nuxt UI's default `ui.icons.close`, and every `UModal` renders it — but it is named inside `node_modules`, never in our templates, and @nuxt/icon's scanner is configured to skip exactly that. So it missed the client bundle 0.4.1 built, @nuxt/icon fell back to fetching it from `api.iconify.design`, and the CSP's `connect-src 'self'` blocked the request. The close button shipped as an empty gap on all three modals — **How to Play**, **Leave Game?**, and **Start New Game?** — with nothing but a `[Icon] failed to load icon 'lucide:x'` console warning to show for it. Same class of bug as 0.4.1, and the half it missed: 0.4.1 bundled every icon *we* name; this is the one Nuxt UI names *for* us
- Also pins `lucide:loader-circle` (`ui.icons.loading` — the `UButton`/`UInput` spinner). It was already in the bundle, but only by luck: a `UIcon` in the bet controls happens to name the same icon. Bundle: 19 → 20 icons, 5.90 → 6.08KB
- `nuxt.config.test.ts` now re-derives every icon the app can render and fails if one would miss the bundle — including the Nuxt UI defaults, found by walking out from the `<U…>` components our templates use into the ones those render internally. A green build, a passing suite, and `nuxt preview` could all miss this, because none of them apply the production CSP
- **Auto-cashout now pays exactly the target multiplier.** Previously it paid whatever multiplier the triggering animation frame landed on — a small overshoot every time, and a large windfall if the tab had been in the background (target 2.00×, paid wherever the round was on return). It now matches `resumeFromInterruption`: paid at the target, to the cent
- **Auto-cashout and crash resolve in game-time order.** A frame gap spanning both the target and the crash point (background tab) previously counted as a loss because the crash was checked first; now a target at or below the crash point wins regardless of frame timing (ties win — see the tie-rule entry under Changed)
- **Jackpot spin economics settle at collection, not when the reels stop.** Leaving the game page mid-spin used to keep the deducted stake but forfeit a winning payout — the payout only applied when the canvas-local animation reached its result phase. Money now moves the moment the trigger is collected; the reel animation is pure presentation (the HUD and floating text still reveal the outcome only when the reels stop)
- **In-flight rounds persist (storage v3), so closing the tab is never an undo.** The session is saved when a bet starts and when a cashout lands — including `currentRound` and the real phase — and a reload resolves the round from the wall clock via the existing resume machinery. Previously the last save was at the prior settle, so closing the tab within ~1.5s of a crash rolled the loss back, "Leave & Save" mid-round silently ate the bet, and browser-Back right after starting a game wiped the session (setup now saves immediately too)
- **Custom setup inputs are clamped to their documented ranges** (house edge 0.5–10%, bankroll $1–$1M, speed 0.25–10×, known game modes). Typed values bypass HTML min/max, so a negative edge could silently produce a player-favorable game and a $0 bankroll started a session stuck at the betting screen. Strategy Lab inputs are clamped the same way (a cashout target below 1.01× "won" every round at a nonsense RTP)
- **Holding Space no longer places a bet and instantly cashes out** — key repeat is ignored

### Removed

- Unused code: `conditionalProbability`, `getHourlyCost` / `hourlyCostCents`, `streakStats`, `lastCrashPoints`, `centsToDollars`, the `useFlameoutStrategy()` wrapper
- The Learn page and README no longer promise a conditional-probability display that was never built

## [0.4.1] - 2026-06-11

### Fixed

- **Icons missing on the deployed site**: @nuxt/icon was fetching icon data from `api.iconify.design` at runtime (static hosting has no server icon endpoint), which the CSP's `connect-src 'self'` blocked — every icon failed to load in production. All 18 icons used by the app are now bundled into the client build (`icon.clientBundle`, ~5.7KB uncompressed), so there are zero runtime icon requests. Pre-existing bug, not a 0.4.0 regression — `connect-src 'self'` has been in the CSP since the first Netlify config

## [0.4.0] - 2026-06-11

### Added

- **Strategy Lab UI** on the Analysis page: simulate Flat, Martingale, D'Alembert, Fibonacci, and Paroli over 1K–100K rounds, with a compare-all mode that runs every system against the identical seeded crash sequence and overlays the bankroll curves (SVG chart, results table, expected-loss summary)
- **Learn page** (`/learn`): the full crash-game mathematics — inverse distribution with probability table, crash point generation and the instant-crash house edge mechanism, the EV-invariance proof, variance profiles, gambler's fallacy, betting systems, house edge comparison, provably fair cryptography explainer, and a history timeline — linked from the bottom nav and setup screen
- **Side-game accounting**: variant results (gauntlet items, jackpot spins) are tracked in a new `sideGameNet` field, shown in the stats sidebar and Analysis page, and excluded from `totalReturned` so empirical RTP always reflects the crash game alone
- **Session resume after navigation**: leaving the game page mid-round no longer freezes the round — on return, the engine resolves whatever happened in the meantime (crash or auto-cashout) from wall-clock timestamps, and the canvas backfills the curve
- **Reduced-motion support**: `prefers-reduced-motion` stills the starfield/wisp drift, disables particles, screen shake, and pulsing buttons
- **Screen reader announcements**: round results (cashed out / crashed / busted) are announced via an `aria-live` region; the canvas has an accessible label
- Versioned localStorage persistence (v2) with sanitization and automatic migration of v1 sessions
- Unit tests for the store (round ids, side-game accounting, persistence migration) and the variant economy (EV neutrality, reel distribution) — 63 tests total
- CI now runs the test suite and a production build in addition to lint and typecheck
- `pnpm dev:fresh` (`start-dev-server.sh`): kills anything on the dev port plus any stray dev server from this project, then starts a fresh one (`PORT=3001` to override the port)

### Changed


- **Gauntlet item economy rebalanced to exactly zero EV** (weights × midpoint values sum to 0, verified by unit test) — the side game adds variance and skill, not free money
- **Jackpot spins are now staked**: collecting a trigger deducts its stake; reels pay 10×/5×/2× the stake for triple-7s/triples/doubles (EV = stake, variance only). Triggers you can't afford are skipped
- **Jackpot spins freeze round time** instead of letting the multiplier climb past the crash point; manual cashout is locked while reels roll (previously a spin could carry the round beyond its predetermined crash point — strictly +EV)
- Crash is now checked before auto-cashout within a frame: reaching the crash point and the target simultaneously is a loss (also removes a double-settle race)
- Engine timing is derived from `startedAt` timestamps instead of an animation-loop accumulator; engine state is module-scoped so all components share one loop and `cleanup()` cancels every pending timer
- Canvas performance: canvas buffer is sized once via `ResizeObserver` instead of every frame (per-frame `getBoundingClientRect` + buffer reallocation removed), hot-loop state uses plain arrays instead of reactive refs, long-round curves are decimated
- Variant item spawn offsets and steering range now scale with canvas height — Gauntlet/Jackpot items no longer spawn off-screen on small displays
- Arrow-key handling is scoped to variant modes during a running round (no more hijacked page scrolling in Classic)
- Pure rendering extracted to `utils/canvas-draw.ts` and variant game logic to `utils/flameout-variants.ts` (Canvas.vue: 1,524 → ~700 lines)
- `formatCents` renders negative amounts as `-$3.00` instead of `$-3.00`
- Content-Security-Policy: removed `unsafe-eval` from `script-src`

### Fixed

- **Risk-free cashout exploit**: navigating away mid-round froze the multiplier while keeping cashout armed, guaranteeing a win on return
- **Background auto-bet**: orphaned settle timers could keep playing rounds (and burning bankroll) after leaving the game page with auto-bet enabled; "Leave & Save" now also cancels in-flight round timers
- Spacebar no longer places bets / cashes out while typing in the bet or auto-cashout inputs
- Round ids no longer collide after the 1000-round history trim (monotonic counter, persisted) — fixes duplicate row keys in the History table
- Crash explosion burst now uses the same vertical scale as the curve (it could render at the wrong height when an auto-cashout target was set)
- Corrupt or partially missing localStorage payloads no longer poison the session (NaN balances); fields are validated and defaulted on load
- Canvas resize listener and reduced-motion media listener are removed on unmount (previously leaked)

## [0.3.0] - 2026-04-06

### Added

- **Game variant system**: selectable game modes on setup screen (Classic, Gauntlet, Jackpot)
- **Gauntlet mode**: steer the jet vertically (arrow keys / W/S) to collect bonuses and dodge obstacles as the multiplier climbs
  - 5 item types: Coin (+$1–5), Star (+$5–15), Diamond (+$10–25), Mine (-$3–10), Asteroid (-$5–15)
  - Weighted spawn rates with increasing frequency and value over time
  - Collision detection, screen shake on obstacle hits, floating +/- text popups
  - Running bonus total displayed on canvas
  - Jet stays level (Scramble/Zaxxon style) — only translates vertically, no tilting
- **Jackpot mode**: collect golden slot triggers to spin a 3-reel slot machine mini-game
  - 5 slot symbols: 7, Cherry, Diamond, Bar, Star
  - Triple 7s = 25× base value, triple match = 10×, double match = 3×, no match = nothing
  - Crash mechanics suspended during active spin — multiplier keeps climbing but won't crash until reels finish
  - Animated reel-stop sequence (left → middle → right) with result glow
  - Base values increase as the game progresses
- **Animated canvas background**: dynamic gradient sky, 140-star parallax starfield, nebula wisps, horizon glow, vignette
  - Sky color shifts from deep blue to purple/warm as multiplier climbs
  - Stars drift during flight, twinkle, and gain glow halos at high multipliers
  - Crash = red tint, cashout = green tint
  - Screen shake on crash
  - Curve glow effect (soft wider line behind main curve)
- **SPA loading screen**: dark branded splash with jet icon, gold title, "Metaincognita Casino Simulator Suite" subtitle, feature tags, animated progress bar, twinkling starfield (matches pachinko project aesthetic)
- **Demo mode**: `?demo=1&mode=classic|gauntlet|jackpot` URL parameter auto-starts a game session without localStorage, skipping How to Play modal

### Changed


- Variant modes position jet at 28% canvas width (left side) for item reaction time
- Canvas render loop now runs continuously (background animates even during WAITING phase)
- Grid lines glow intensity scales with multiplier

### Fixed

- Jet no longer tilts when steering vertically in variant modes (fixed horizontal angle)

## [0.2.0] - 2026-04-05

### Added

- Jet sprite with afterburner flame trail replacing the plain dot at the curve tip
- Particle system: trail particles during flight, 24-particle radial burst on crash
- "How to Play" modal shown on first visit explaining the three-step game flow
- "New Game" button in game header with confirmation modal to reset session
- Hover tooltips on history strip badges showing round details, payout math, and dollar explanations
- Win/loss indicators (checkmark/X) on history strip badges
- Spacebar keyboard hint in controls bar
- GitHub link in bottom status bar

### Changed


- Cash-out button is now a large, full-width, pulsing amber button during RUNNING phase (previously a small generic button)
- Place Bet button is now a large green gradient button
- Round stops immediately on cashout instead of continuing to the crash point
- Multiplier display shows profit/loss amount after round ends (green for wins, red for losses)
- Phase badge shows green "Cashed out at X.XX×" on successful cashout instead of red crash message
- Auto-bet now places bet and starts round immediately instead of waiting for betting window timer
- History strip label changed from "History" to "Crash points" for clarity
- Start Game button on setup screen enlarged with gradient styling

### Fixed

- Phantom rounds no longer fill history strip when player isn't betting (removed 5-second auto-loop)
- Rounds with no bet placed are no longer recorded to history
- Modal accessibility warnings resolved: all UModal instances now use title/description props for screen reader support
- History strip tooltips now render correctly (switched from clipped custom div to Nuxt UI UTooltip portal)

## [0.1.0] - 2026-04-05

### Added

- Project scaffolding: Nuxt 4 + Nuxt UI v4 + Pinia + Tailwind CSS v4
- Headless core engine (`useFlameoutEngine`) with full round state machine (WAITING → RUNNING → CRASHED → SETTLING → BUSTED)
- Crash point RNG using inverse distribution with configurable house edge (0.5%–10%)
- Seeded PRNG (mulberry32) for reproducible strategy simulations
- Math utilities: crash point generation, probability calculations, EV invariance, payout math
- Pinia store with bankroll management, round history, and localStorage persistence
- Strategy engine with five betting systems: Flat, Martingale, D'Alembert, Fibonacci, Paroli
- Batch simulation runner for Strategy Lab (supports 100K+ rounds)
- Analytics composable: session stats, distribution tracking, streak analysis, probability explorer
- Setup screen with house edge presets (1%, 3%, 5%), bankroll selection, and speed control
- Game screen with canvas multiplier curve, real-time controls, and auto-cashout
- Stats sidebar with Session and Probability tabs
- Round history strip with color-coded crash point badges
- History page with full round-by-round table
- Analysis page with session stats, financial breakdown, streak tracking, and crash point distribution
- Layout shell matching Metaincognita suite pattern: top bar, bottom bar (History/Analysis), dark mode
- Keyboard controls: Space to place bet / cash out
- Netlify deployment config with SPA redirects and security headers
- Unit tests (41 passing): RNG distribution verification, crash point math, probability calculations, strategy bet progressions, batch simulation
- Session resume: reload page without losing progress
