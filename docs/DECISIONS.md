# Logic Lane — Planning Decisions

Simple educational puzzle games for a 5-year-old (coding-style puzzles: arrows to treasure, etc.).
Must work on mobile and desktop. Private-ish use; public URL is acceptable, not advertised.

## Planning parts

1. Hosting & environments — **decided**
2. Workflow (request → production) — **decided**
3. Tech approach — **decided** (D8, D9)
4. Saving progress — **decided** (D7)
5. Home screen & first games — **decided** (D10–D14)

## Decisions

### D1. Public GitHub repo, hosted on GitHub Pages
Free tier requires a public repo for Pages. Only code is visible; saved progress stays on the device.
Re-confirmed after review: a private code repo + public display repo was considered and rejected. The public repo's
write-access check + fork guards (D16) already ensure only the owner can trigger AI runs.

### D1a. Name and URL
Project/repo name: **logic-lane**, under the owner's personal GitHub account `constantinospan`.
Site URL: `https://constantinospan.github.io/logic-lane/`. Chosen to suggest thinking and logic,
not "games" and not literal coding.

### D2. One repo, one long-lived branch (`main`), no separate dev environment
- GitHub Pages serves one site per repo. A `/dev/` path or second display repo was possible but rejected for simplicity.
- Safety comes from: tests gating deploys, AI review on every PR, human merge, and `git revert` as fallback.
- Can add a `/dev/` preview later if testing on the real tablet before merge becomes necessary.

### D3. Every change arrives as a pull request
```
request → agent builds on a short-lived branch → PR
       → automated tests + AI review agent (screenshots + verdict posted on PR)
       → owner merges (possible from phone) → GitHub Actions deploys to Pages
```
- Deploy only happens from `main` and only when tests pass.

### D4. AI review agent covers what tests can't
Runs on GitHub Actions for each PR. Plays the game in a real browser at phone, tablet and desktop sizes,
takes screenshots, checks against a review checklist (to be written: big tap targets, minimal reading,
clear feedback, levels solvable, gentle difficulty curve, …). Final "is it fun" judgement stays with the parent.

### D5. Portable: the agent's "brain" lives in the repo
Agent instructions, review checklist and tests are in the repo, so any entry point behaves the same.
Requests can come from:
| Entry point | Runs on | Laptop needed |
|---|---|---|
| GitHub issue / comment mentioning `@claude` (Claude GitHub Action) | GitHub Actions | No |
| claude.ai/code (web or Claude mobile app) | Anthropic cloud | No |
| Local Claude Code session | Laptop | Yes |
| Remote Control of local session | Laptop | Yes (must stay on) |

One-time setup for claude.ai/code: connect GitHub, install Claude GitHub app on the repo.

### D6. GitHub Action authenticates with the owner's personal Claude Max subscription
One-time: run `claude setup-token`, store the token as repo secret `CLAUDE_CODE_OAUTH_TOKEN`.
Usage counts against Max plan limits; no per-use billing. Never use a work/org account.

### D7. No long-term progress; only crash protection via localStorage with a time limit, no external services
- Every visit is a new start. No profiles, no saved progress between visits.
- Current game state is kept in localStorage with a timestamp. If she comes back within the resume window,
  the game resumes where it was (survives refresh, app swiped away, tablet killing the app); after it, fresh start.
- Resume window: 3 hours from the last save (one setting, easy to change). Saves also happen when the app is
  hidden or closed.
- An installed app always opens at its start page, so on startup, a fresh save from the play screen goes straight
  back into that game. Pressing 🏠 keeps the save for a "Continue" button on that game's picker, but doesn't
  auto-resume on the next start.
- One resume slot: starting a different game replaces it.
- If the browser blocks storage or it's full (e.g. Safari "Block All Cookies"), saving falls back to memory. She
  can always play; only resume after a reload is lost.
- sessionStorage was rejected: lost when an installed app is closed or killed in the background.
- GitHub Pages is static and cannot write files; writing to the repo from the page would expose a token. Rejected.
- External backends (Supabase/Firebase/Cloudflare) rejected for now to avoid external services.
- All save/load goes through one storage module, so cross-device sync or per-account login can be added later
  without touching the games.

### D8. Plain JavaScript (ES modules), no build step
- Shipped files = repo files. No framework. One exception: the deploy job writes `VERSION` in `sw.js` (D16), and
  nothing else.
- Type checking via JSDoc comments checked by TypeScript in CI (no compilation).
- Dev tooling only for checks, pinned exactly: Vitest 4.1.12 (unit), Playwright 1.64.1 (browser), TypeScript 6.0.3
  (`checkJs`; 6.x is the last JS-based compiler), @vitest/coverage-v8 4.1.12 (coverage), @axe-core/playwright
  4.14.0 (accessibility). The owner wants as many tests as possible.
- Coverage minimum: **every file** in the shared core (`js/core/`) stays at 100% of lines, statements and functions,
  and 95% of branches. `npm test` fails below that. `npm run check` runs everything; CI runs the same checks before deploy on Node 24.
- Browser tests: phone (Chromium, 390×844, touch), tablet (**WebKit**, Safari's engine, 820×1180, touch), desktop
  (Chromium, 1280×800). See `docs/TESTING.md`.
- Visual snapshots (Playwright `toHaveScreenshot`) of every screen at all three sizes. Pictures depend on the
  machine's fonts, so they run only with `VISUAL=1`, on one pinned machine (`ubuntu-24.04`, same setup in CI and the
  builder). Missing pictures fail in CI (never written quietly), and a test that only passes on retry fails the run.
  Pictures change only for an intended visual change.
- CI (`.github/workflows/ci.yml`): Node 24, `npm ci`, Playwright browsers, the same checks as `npm run check`,
  split for speed: type check + unit tests on one machine, browser tests in 3 shards, all at once. A final `test`
  job is the required check on `main`, enforced for admins too. It passes only if every part passed, and is never
  skipped (GitHub counts a skipped required check as passed), so on a manual snapshot run it's red on purpose. If CI
  itself breaks, the owner can briefly allow bypassing (README).
- Rejected: Vite+TypeScript, Svelte (build step not worth it at this size), game engines (too heavy for grid puzzles).

### D9. Installable app (PWA)
- Web app manifest + service worker: home-screen icon, full screen (no browser bar), works offline.
- New versions show on next open, with a "new version available" refresh prompt.
- Technical defaults: rendering with HTML/SVG + CSS animations; pointer events so touch and mouse share one input path.

### D10. Language and reading level
- English only. Child (5yo) reads simple, easy English words.
- Icons and pictures first; any text is short, simple words.
- One 🔊 speaker button in the top bar reads the current instruction aloud (browser built-in speech, no audio
  files). It costs no extra space on small screens; using it is optional for her. Games can change what it reads,
  e.g. to a hint. (Owner chose this over one button per instruction, 2026-11-13.)

### D11. Home screen
Big game tiles, tap to play. No profiles, no long-term progress shown.

### D12. Procedurally generated puzzles (all games)
- Difficulty per level is fixed and defined by rules (e.g. grid size, path length, turns, obstacles).
- Layout / positions / answers are random each time, so replaying never repeats the same puzzle.
- Every generated puzzle must be solvable: generate the solution first, then build around it; verify with a solver.
- Seeded randomness: the seed is saved with the game state (D7), so resuming restores the same puzzle, and can be used
  to reproduce a puzzle for bug fixes. Seeds are 6 characters (e.g. `k3x9q2`). A long-press on the level
  indicator shows `level · seed` for 5 seconds, for bug reports.
- Each game has a `version`, which is bumped when its generator changes. Saves from an older version are dropped.
- Tests generate many puzzles per difficulty and assert solvable + within difficulty bounds.

### D13. Game backlog
1. **Arrow path** (first): place arrows to guide a character to the treasure; later levels add loops and debugging.
2. **Pattern train** (was "What comes next?"): spot the pattern and add the next shape. Moved up to second
   (owner, 2026-11-28): the better puzzle to build next.
3. **Word Cards** (was "Word guessing"): one player describes a word, the others guess; no forbidden words. Words
   for 5–9 year olds (was 5–7, owner 2026-11-28), a pool of 500+ words. Design: D29.
4. **Seesaw** ("Science play" on the ideas list): weight and distance on a seesaw. Built before Frog hops because
   the owner asked for it (2026-11-29). Design: D31.
5. **Frog Hops** ("Frog hops" on the ideas list): find the missing start, hop or landing on a number line. Design: D32.
6. **Shape Sorter** ("Shape sorter" on the ideas list): put everyday things into the bin with their 3D shape.
   Design: D33.
7. The rest, by priority: the "Game ideas" list in `PLAN.md`.

### D14. Difficulty: one ladder per game, chosen before every game
- Every game starts with a difficulty picker (shared screen, built once): Easy / Medium / Hard.
- Each game has ONE ladder of levels; Easy/Medium/Hard are starting points on it.
- Long ladders so she can stay in one game a while. Default: ~30 levels; e.g. Easy starts at 1, Medium ~11, Hard ~21
  (tunable per game).
- **1 puzzle per level** (owner, 2026-12-17): she moves up a level after every solved puzzle, in every game with a
  ladder, including future ones. It was 3 per level, and the harder puzzles came too slowly to keep it fun. A
  contract test checks every game. No skip-ahead on a first-try win (the owner chose this option only).
- Arrow path v1 ships with the full ~30-level ladder (no smaller pilot).
- Above the top level: endless fresh puzzles at max difficulty.

### D15. AI implementation details (from review against claude-code-action docs)
- Builder = Claude GitHub Action (`.github/workflows/claude.yml`), triggered by `@claude` from users with write
  access only (bots blocked by default). Our workflow adds a stricter guard: only `constantinospan`, and only on
  issues and PRs `constantinospan` opened, so Claude never reads a stranger's issue text. One run per issue or PR
  at a time. Pinned to an action release at least 2 weeks old (full commit SHA), like every other action.
- Builder settings: `include_comments_by_actor: constantinospan`; full history (for revert); same machine and
  browsers as CI (`VISUAL=1`); `actions: read` so it can read failed CI logs; an allow-list of shell commands (the
  checks, `npx playwright test`, `git revert`, read-only git). Anything not on the list is denied (the action runs
  without a way to ask), so widen the list if the builder gets stuck. Owner-only triggering is the main boundary.
- Install via the Claude GitHub App (`/install-github-app`). Its pushes trigger other workflows; the default
  GITHUB_TOKEN would NOT, so never rely on GITHUB_TOKEN for pushes that must trigger review/deploy.
- The action pushes a branch and posts a "Create PR" link (one tap); it does not open PRs itself by default. The
  one exception: the rule-fix workflow's script (not an AI) opens rule-fix PRs as the Claude app (D27).
- The action cannot edit `.github/workflows/*`. Pipeline changes go through a local session, or by hand
  (claude.ai/code may share the same limit; untested).
- On PR runs the action restores `CLAUDE.md` and `.claude/` from the base branch; PR versions go to `.claude-pr/`.
- Screenshots: no native PR image upload. The review workflow (not the AI) commits them to a dedicated
  `review-screenshots` branch, in `pr-<n>/<sha7>/`, kept for good (owner, 2026-11-14), and embeds them in the verdict
  comment, linked by commit so caches never show old pictures. That branch has no CI and is never merged.
- Public-repo hygiene: keep `show_full_output` off (logs are public); limit comments Claude reads to the owner
  (`include_comments_by_actor`); only `@claude` on the owner's own issues.
- Branch protection on `main`: tests must pass before merge.
- Squash merges only (merge commits and rebase merging are off): one commit per PR, so reverting is always one step.
- Reviewer is a separate run with a strict, critical prompt and checklist; the parent is the final judge.
- Reviewers run in `.github/workflows/review.yml`, started by `workflow_run` when CI passes (decided 2026-11-14, step
  6b). GitHub always runs `main`'s copy of a `workflow_run` workflow, so a PR can't change the review that judges it.
  For the same reason the workflow checks out `main` at the workspace root (rules, prompts, scripts in
  `tools/review/`) and the PR's code in `pr/`. The action doesn't restore the agent files from `main` on
  `workflow_run`, so the fix job does it itself, the same way.
  - Runs only for same-repo PRs opened by `constantinospan` and pushed by them or the Claude app (`allowed_bots:
    claude`, so re-reviews after a fix push work).
  - Reviewer jobs use the read-only job token and can't write to GitHub. Secrets are hidden from the commands Claude
    runs (`CLAUDE_CODE_SUBPROCESS_ENV_SCRUB`). What they read is collected for them first (`review-input/`).
    The scrub needs bubblewrap (Ubuntu's own package), which the workflow installs before each Claude step; without
    it Claude Code refuses to start (found in the first proof run, 2026-11-14).
  - Only the verdict job writes (comment, labels, the `ai-review` commit status, the screenshots branch). It has no
    AI and never runs the PR's code.
  - Known leftover risk, accepted because only the owner's own PRs are reviewed: the play reviewer can run Node
    scripts it writes, with network access, in a job where the Claude token exists in the parent process. Text in a
    PR that steered it could in theory leak that token. If PRs from anyone else are ever reviewed, sandbox those
    scripts first.
  - Switches (repo variables): `AI_REVIEW=on` runs reviews, `AI_FIX=on` runs fix rounds. Anything else is off.
  - Proof exception (owner, 2026-11-14): a `workflow_run` workflow only runs once it's on `main`, so it can't be
    proven on GitHub before merge, as "Changing CI" in `CLAUDE.md` asks. It merges switched off, then is proven with
    throwaway PRs (at least 3 green runs, plus planted problems), and step 6b is ticked only after that. It can't
    block merges or deploys: the required `test` check doesn't depend on it.
- Quota: runs share the owner's Max limits. Reviewers run only after tests pass. What runs when is set by D19.
  `CLAUDE.md`, `docs/REVIEW-CHECKLIST.md`, `docs/DECISIONS.md` and `.claude/` never count as docs-only: they're always reviewed.

### D16. Second review round
- Only the owner can trigger the builder (write access required; no collaborators; bots blocked).
- Fork PRs: review workflow runs only when PR author is the owner; repo setting requires approval for all
  outside contributors' workflow runs. Never use `pull_request_target`. Forks don't get repo secrets.
- PWA cache version = a hash of the shipped files, written into `sw.js` `VERSION` by the deploy job
  (`tools/build-site.mjs`: copies only the shipped files to the Pages artifact, stamps the hash, nothing else; a
  live check after deploy confirms the new `sw.js` is served). It's
  `dev` in the repo. Never edit it by hand. A docs-only change keeps the same hash (no update prompt). A revert
  goes back to the earlier hash (the files are identical again). That still differs from what's installed, so
  devices that had the reverted version see the update banner.
- Every shipped file is listed in `PRECACHE` in `sw.js`, which a test checks.
- All this account's `*.github.io` sites share one origin, so every storage key and cache name is prefixed
  `logic-lane:`. Nothing clears storage or caches it didn't create.
- The "⬆️ New!" banner updates the app (resume brings her back to the same puzzle).
- Emergency reset is parent-only: hold the home title for 3 s, then hold "Reset" for 3 s. It works online only,
  clears only `logic-lane:` data and caches, and reloads.
- Site lives under `/logic-lane/`: relative paths only; tests run under the same base path.
- Max OAuth token expires (~1 year): renewal reminder in README; failures are loud.
- Quota exhausted → run fails; re-run later.
- One open request per game at a time to avoid conflicts.
- Rollback: "Revert" button on the merged PR, or `@claude revert` (documented in README).
- Checklist includes child safety: no external links, no ads, no data collection, age-appropriate content.
- When the owner rejects something the reviewer passed, the reason is added to the checklist.

### D17. Automatic fix loop on reviewer ❌
- Not via bot comments (builder ignores bots by default). The review workflow itself starts a fix run when it
  returns ❌, pushing to the same PR branch, which re-triggers tests + review.
- Max 2 automatic fix rounds per PR; then stop, add label `needs-you`, owner gets notified.
- Rounds are counted by labels `ai-fix-1` and `ai-fix-2`, added by the workflow before the AI starts, so the limit
  never depends on what the AI writes. A fix run that pushes nothing adds `needs-you` (also done by the workflow).
- The fix run pushes with the Claude app token, so its push starts CI. "Require approval for all outside
  contributors" is kept (owner, 2026-11-14). In step 7 GitHub held the app's pushes for an Approve tap; in the 6b
  proof (2026-11-14) it didn't. The fix comment says to tap Approve only if GitHub asks.
- If a fix run skips an item on purpose (e.g. it would undo what the owner asked for), the workflow adds `needs-you`
  and uses up the remaining rounds, because another round would only skip it again (owner, 2026-11-14). The fix run
  reports the count in `review-input/skipped-count`.
- A review that didn't finish (a reviewer crashed or timed out) is never ✅ and never starts a fix: it's posted as
  ⚠️ with `needs-you`.
- The fix loop is optional (owner, 2026-11-14): `AI_FIX` is **off** by default after the 6b proof. A ❌ verdict then
  ends with "comment `@claude fix the Blocking items`", and the owner switches `AI_FIX` on when they want fixes to
  start by themselves. Reason: plan usage.
- The fix run gets the owner's own words (the PR description and the owner's comments), so it can skip an item that
  would undo something the owner asked for.

### D18. Child privacy in a public repo
- Never put the child's name, photos, school or other identifying details in the repo, issues, PRs or screenshots.
- Added to the agent rules and the review checklist.

### D19. Two AI reviewers on GitHub: play and code (decided 2026-11-13, built in plan step 6b)
- **Play reviewer:** opens the PR's site in a browser at phone, tablet and desktop sizes, plays the changed game and
  posts screenshots. Owns checklist §1, §2, the *(play)* items of §3, and §4. Runs only when shipped files changed
  (`tests/shipped-files.js`).
- **Code reviewer:** reads the PR's changes, no browser. Looks for bugs, edge cases, offline/update logic and rule
  breaks. Owns the *(code)* items of §3, §5 and §6. Runs on every PR except docs-only ones (rule files always count).
- Why both: PR #2's review found 4 code-level bugs (e.g. an update could cache old files) that neither tests nor
  playing would catch.
- Both write into one ✅/❌ verdict. The automatic fix loop works from the combined Blocking list (max 2 rounds, D17).
- Until 6b exists, a fresh agent reviews each PR by hand before it's handed to the owner.
- Fixed checks don't depend on the AI: `tools/review/shots.mjs` takes the standard screenshots (home, and each
  affected game's picker and first Easy puzzle, at all three sizes) and logs console errors and requests to other
  sites. Those two are Blocking automatically. They're saved before the AI starts, so it can't change them. The play reviewer drives the browser with the repo's existing
  Playwright (no new package).
- The verdict is built by a plain script (`tools/review/verdict.mjs`) from both reviewers' structured answers. It
  also sets the `ai-review` commit status on the PR (not a required check).

### D20. Keeping CI short as games are added (decided 2026-11-14)
Goal: CI stays around 2 minutes however many games there are. Each game adds roughly 45 browser tests; without
these rules that's about +17 s per game (10 games: about 4.5 min).
1. **Heavy checks are unit tests.** Solvability and difficulty over many puzzles run in Node (milliseconds), not in
   a browser. Each game's browser tests stay few: play, mistake, solve, its screens' pictures. Applies from the
   first game (step 8).
2. **A PR runs what it could have broken.** A PR that only changes `games/<id>/` (and that game's tests) runs the
   shared tests plus that game's tests. Anything outside `games/<id>/` counts as shared and runs everything, so new
   folders are safe by default. Docs-only PRs run the quick checks. Merges to `main` always run everything
   before deploy, so a miss blocks the deploy and the live site keeps the last good version. A test enforces
   that games never import another game's files, so one game's change can't break another.
3. **Machines grow with the tests.** CI counts the browser tests and starts about one shard per 50 (public repos:
   free minutes, up to 20 machines at once).
- **When:** rules 2 and 3 were due when `main`'s CI passed 2m30s, or at the third game (PLAN step 10). Rule 1 is
  part of every game.
- **Built (step 10, 2026-11-28, owner chose D20 as written over a simpler first step):**
  - A first CI job, `scope` (`tools/ci/scope.mjs`, plain rules, unit-tested), reads the PR's merge commit against its
    parent on `main` (renames count as delete + add, so a file moved out of a game counts for both). Only Markdown →
    type check and unit tests. Only one game's files → everything except other games' browser tests. Anything else,
    `main`, manual runs → everything. Unit tests always all run (they take seconds).
  - "Other games' tests" are found by Playwright tags (`@game:<id>`), not by names: names differ between files. The
    shared test fixtures fail any test that opens a game without its tag, so a game's test can't slip past the filter.
  - Machines: the scope job counts the selected browser tests (`playwright test --list`, under 2 s) and starts
    `max(3, ceil(count / 50))`, never more than the tests. 315 tests today → 7 machines.
  - The required `test` check needs the scope job to succeed. Browser tests may be skipped only when it said
    "docs". A crash in the scope job turns `test` red, never quietly green.
  - **Known gap:** every game's `game.js` is loaded when the app starts (`js/core/games.js`). A game's top-level code
    (a page-wide listener, a style, a storage write) could affect another game without importing it, and a PR that
    changes only that game wouldn't run the other game's tests. The full run on `main` catches it and blocks the
    deploy, so the live site keeps the last good version. The import test makes the common case safe, not every case.
  - Measured before (5 runs on `main`, 2026-11-21 to 28): the slowest browser machine took 130–147 s, of which
    25–52 s installs the browsers' system libraries on every machine. That setup cost wasn't changed here.
  - **Proven on GitHub (2026-11-28):** on PR #67, 4 green runs ("everything", 7 machines) and a planted break that
    turned `test` red. After merge, throwaway PRs #68–#71: docs-only ran no browser tests (green); one game with a
    planted failure ran only that game's and the shared tests (225 on 5 machines, red); an untagged game test failed
    the tag check (red); a clean one-game PR left the other game out (246 on 5 machines, green). `main` ran
    everything (315 on 7 machines) and deployed.
  - **Timing, honestly:** in "everything" mode 7 machines are no faster than 3 were. The slowest machine took
    113–132 s, plus 8–23 s for the scope job, against 130–147 s before, because every machine repeats the 25–52 s
    setup. The time saved comes from leaving tests out: docs-only PRs skip the browser tests (about 2 minutes), and
    one-game PRs run 20–30% fewer. The setup cost is the next thing to look at if CI needs to be faster.
  - **Lesson:** re-running CI on a PR also re-runs the AI review (plan usage). Prove CI changes with throwaway
    commits, not re-runs.

### D21. Idea gate: every request is reviewed before any code (agreed 2026-11-14, built in plan step 6c)
- **Every request, big or small**, goes to an idea reviewer before any code is written. Skipped: "revert PR #N"
  requests and "CI is red, fix it" requests.
- **Build:** the flow carries on as usual. No extra PR, no approval step.
  **Ask or stop:** the owner gets questions or the rule it breaks. They can answer, or reply "go anyway".
- **"Go anyway" (2026-11-15, after proof #41, where the builder guessed a whole game):** the owner overrules the
  problems, never the "Never do" rules. An open question that changes what gets built a lot (which game, which
  screen) is still asked once by the builder; a second "go anyway" means the builder picks. Smaller gaps get a
  default. The builder lists its own choices in the PR as its own, never as the idea check's.
- **Nothing to see (2026-11-15, after proof #40, which styled only a hidden game's tile):** a request that would
  change nothing she can see today is a problem, unless it says it's prep work on purpose.
- **One reviewer for every path:** `.claude/agents/idea-reviewer.md` plus `docs/IDEA-CHECKLIST.md`. A `CLAUDE.md`
  rule makes local and claude.ai/code sessions run it before coding.
- **On GitHub:** a separate, read-only review job in `claude.yml`; the builder job runs only on a build. The builder
  gets only the reviewer's short final report (so the owner's answers make sense), never its reasoning.
- **Rules, not a score (owner chose option "a+", 2026-11-14).** The reviewer labels each finding: blocker,
  question (with options), problem (clashes with a decision, already exists, can't work, or another open request on
  the same game), assumption (with a default) or note. A tested script (`tools/idea/decide.mjs`) decides:
  any blocker → **stop**; any question or problem, or more than `maxAssumptions` assumptions (default 3) → **ask**
  (too many assumptions are all asked as questions); otherwise → **build**. The AI never decides.
  - Why: the first version scored 100 minus points per finding with a pass mark of 75. In the 6c proof, "Add a new
    game" (#38) passed at 85 with "Which game?" still open, because one question cost only 10 points. The builder
    then started only to ask the same question.
  - **The brief:** the reviewer writes 3–5 lines of what will be built. Anything in it the request doesn't say must
    be an assumption. The ✅ comment shows the brief and the numbered assumptions; the owner corrects one with
    `@claude 2: …`. Questions have lettered options for quick replies (`@claude 1a 2b`).
  - **The brief follows the work:** the builder copies it into the PR. The AI code reviewer checks the PR against
    the idea check's own comments (from the PR and the issues it closes, plus the owner's PR comments), never the
    builder's copy. A mismatch is Blocking. Session PRs have no idea comment on GitHub, so they get no brief check
    (the owner was in the session).
  - Corrections before a PR exists rebuild on a new branch (the builder makes one per run); once the PR is open,
    corrections go on the PR.
- **Settings file:** `tools/idea/settings.json` holds `enabled` and `maxAssumptions` (owner chose a file over a repo
  variable), so they can be changed from anywhere through an issue. Reviews read `main`'s copy, so a PR can't loosen
  its own rules. That file counts as a rule file (never docs-only).
- Order (owner, 2026-11-14): 6b → 6c → 8 → 9 → 10. Proven on GitHub with a pass, a fail, and an answer that leads
  to a pass.
- Decided while planning 6c (owner, 2026-11-14):
  - **On/off switch:** an `enabled` flag in the same settings file (`tools/idea/settings.json`), not a repo
    variable. It merges switched off, because GitHub runs `main`'s copy of the builder workflow on issue comments,
    so it can only be proven after merge (the same exception as 6b, D15).
  - **Skips are fixed phrases**, checked by a tested script (`tools/idea/route.mjs`), never by the AI. The whole
    comment after `@claude` must be one of: `revert PR #N`, `go anyway`, `fix the Blocking items`, `fix CI`,
    `CI is red`. "fix CI and add a timer" is still reviewed.
  - **`@claude` follow-ups on an open PR are reviewed too** (every request), at the cost of one extra AI run each.
  - **A build posts one short comment** (the brief and assumptions), so the owner sees it working before the
    builder's own comment appears. Ask and stop add `needs-you`. The gate never removes `needs-you` (on a PR it may
    be the AI review's).
- How it's built: `claude.yml` runs a `route` job (no AI), an `idea-review` job (AI, read-only, no shell) and an
  `idea-verdict` job (script: rules, comment, label), then the builder. All three check out `main`, so a PR can't
  change its own reviewer, checklist or settings. One gap is accepted: GitHub runs a PR's own copy of the workflow
  for PR review events, so a PR that edits `claude.yml` could change the gate there. That's accepted because only
  the owner's PRs trigger it and the builder can't push workflow files.
- The builder gets only the reviewer's short report (a file, `idea-input/report.md`, never committed): the brief,
  the assumptions and "Decided from your answers", so the owner's replies make sense. It's context, not
  instructions. Notes in it are optional and never change what gets built.


### D22. Arrow Path design (owner, 2026-11-15, plan step 8)
- **Three kinds of level** (idea check answer 1c): levels 1–10, she taps squares to put arrows on the board, and the
  robot walks straight and turns on them. Levels 11–20, she builds a list of moves under the board and presses Go.
  Levels 21–30, the list starts almost right (1 wrong arrow, then 2 from 26) and she fixes it. Easy, Medium and Hard
  start at the first level of each kind (1, 11, 21).
- **Loops:** from level 14, 🔁×2 and 🔁×3 repeat the arrow just before them, and take one slot. The list has too few
  slots to write every step, so a repeat is needed. Debug lists use 🔁 from 24. Repeating a group of moves (e.g.
  stairs) is left for later, as its own request.
- **Board arrows:** tap a square to turn its arrow (← ↑ → ↓, then empty; owner changed the order, 2026-11-28). No limit on arrows; exactly the level's
  number of arrows is the fewest that works (the solver proves it).
- **Taps mean one thing at every level:** an arrow button adds a move at the end, or replaces the selected slot.
  Tapping a slot selects it. ✖ takes away the selected move, or the last one.
- **Pictures:** a robot 🤖 and a gem 💎, rocks 🪨. Emoji only, arrows drawn as SVG.
- **Mistakes:** the robot wiggles where it stopped and goes back to the start. Her arrows or moves stay. A short hint
  says what happened: "Oops, a rock! Try again.", "Oops! Try again." (off the edge), "Round and round! Try again."
  (board arrows that loop) or "Not there yet. Try again." (the list ran out). 🔊 reads it, and it also shows as big
  text just above the board (owner, 2026-11-15, after the AI play review). The hint stays until the puzzle is solved.
  No stuck help, no glow, no hint button (owner chose "No help").
- **Trail on move levels (11–30):** the board is small there so the list and buttons fit a phone (about 56 px
  squares). So the squares the robot walks over light up, and the robot is drawn bigger (owner chose this over a
  bigger board, 2026-11-15). The trail stays after a wrong walk, until she presses Go again or changes the list.
- **Generator:** the route comes first, then the puzzle around it, checked by solvers. If 500 tries all fail (never
  seen in tests), a fixed simple puzzle is used, so endless play never breaks.

### D23. Python for offline tools only (owner, 2026-11-21)
- Python may be used for tools that run outside the site: collecting data, evals, reports. It's never shipped, never
  loaded by the site and never part of the site's build (D8, D9 are unchanged: the site stays plain JS, HTML, CSS).
- E1's collector uses only Python's built-in library, with `unittest` for tests. No packages.
- E2 may add **pytest**, pinned with **uv** (owner approved, 2026-11-15). Any other package needs the owner's OK, as
  for npm.
- **In this repo's workflows (owner, 2026-11-21, E2c):** the eval's scripts may run in GitHub Actions, with Python's
  built-in library only (D26). CI runs the eval's tests with pytest, installed by pip from exact versions and
  hashes (`tools/eval/requirements-dev.txt`, made from `uv.lock`), ready-built only. No new action for Python.
- Why: the owner is learning Python with these tools (learning mode: Claude writes most of it and explains it, the
  owner writes small pieces).

### D24. Private archive of the AI pipeline's history (owner, 2026-11-16 to 2026-11-21, plan item E1)
- **Where:** a private repo, `constantinospan/logic-lane-archive`. It holds the raw copy and the collector that
  makes it, never the game's code, so D1 is unchanged. GitHub user names and full logs stay in the raw data because
  it's private; nothing from it is ever published or copied into this repo (D18).
- **What:** every Actions run of this repo (all workflows, every attempt) with its full log, and every issue and PR
  with comments, events, labels, commits, files, reviews and review comments. Not artifacts (screenshots, test
  reports), which GitHub deletes after 14 days.
- **How:** a scheduled workflow in the private repo, plus a manual button. Daily for now, weekly after 2026-12-20
  (owner chose weekly over monthly, 2026-11-21: a log that fails to download gets several more tries before GitHub
  deletes it at 90 days). It saves first, then goes red (GitHub emails the owner) if a log GitHub should still have
  is missing, or something failed to download. Its bot commits straight to the private repo's `main` (data only, no
  review needed there; CLAUDE.md's "never push to `main`" rule is about this repo).
- **Nothing new in this repo:** no cross-repo trigger, no GitHub App, no `repository_dispatch`. Rule and agent
  changes come in bursts and nothing reacts in real time, so a schedule within the 90 days is enough.
- **Token:** reading logs needs sign-in, and the private repo's own token can't read another repo. So it uses a
  fine-grained personal token, limited to this repo, read-only (Actions, Issues, Pull requests), renewed yearly,
  stored only as a secret in the private repo. Not publishing anything was chosen after a review found that a public
  copy of raw logs would need a write key here, would grow by about 1 GB a year, and couldn't be proven free of
  personal details.

### D25. Eval of the AI code reviewer (owner, 2026-11-15 to 2026-11-21, plan items E2a and E2b)
- **What:** a fixed set of small changes (cases) on one base commit, some with a planted bug and some clean. A
  Python tool runs the real code reviewer on each case 3 times and scores bugs caught, false alarms and cost. Code
  reviewer only for now; the play reviewer may come later.
- **Same as GitHub:** each run gets the same folders, inputs, prompt, result format and tool limits as the
  `code-review` job in `review.yml` (read from that file, so they can't drift apart). It runs without the owner's
  personal Claude settings, and records the model and Claude Code version, since the review job doesn't pin a model.
- **Realistic cases:** every case passes `npm run check`, because the real review only runs after CI is green. Cases
  only plant what the code reviewer owns (checklist §3 code items, §5, §6, bugs), and change nothing visible.
  They're stored as data (`tools/eval/cases/`), never as live site files.
- **Hidden cases** (`tools/eval/cases-hidden/`): kept out of the rule-fix agent's working folder, so it can't
  teach to the test. How: D27 (a copy without `tools/eval/` and git history). Reports show hidden cases as counts
  only.
- **No answers for the reviewer:** the reviewer never sees any case's expected answer, hidden or not.
- **Scoring:** caught = a Blocking finding about the planted bug. Only a Suggestion counts as missed, because the PR
  would still pass. A run that crashes or doesn't finish is an error, not a miss (like D17's ⚠️). The headline false
  alarm number is Blocking findings on clean cases. The owner can relabel any result by hand.
- **Where it runs:** on the owner's Mac, by hand, with results kept locally (not committed). It also runs by itself
  on GitHub (D26).
- **Rule-fix PRs (E2d, owner 2026-11-21):** the rule-fix agent never writes to GitHub. A plain script step in the
  workflow, not the AI, pushes its change and opens the PR, with an @mention of the owner and a `rule-fix` label. The AI never gets
  permission to open PRs, and the owner always merges by hand. This is the one exception to D15's "Create PR link"
  (D27).
- **Packages:** pytest only (D23), plus the few packages pytest itself needs, all pinned exactly in
  `tools/eval/uv.lock`. uv ignores releases newer than a fixed
  date in `pyproject.toml`, the same "at least 2 weeks old" rule as for GitHub actions.

### D26. The eval runs by itself on GitHub (owner, 2026-11-21, plan item E2c)
- **Where:** a workflow, `.github/workflows/eval.yml`. Each review runs through the same pinned action, settings,
  prompt, tools and token limits as the code-review job, on a fresh machine (owner chose GitHub over a Mac timer).
- **When:**
  - daily, but only if something that decides the result changed: the agent rules, the code-review job, the
    eval's cases, or the model;
  - after the AI review on the owner's PRs that change what the code reviewer reads (after, so it never
    competes with the real review for the Claude plan's limits; skipped when a ❌ starts a fix round, since the
    fix commit gets its own eval);
  - and by hand.
  A "fingerprint" of the files' content and the model stands for "what changed"; a clean, complete eval is
  saved under it for 90 days.
- **Model:** the review job doesn't pin one, so a tiny daily probe through the same action asks which model
  answers (owner's choice). review.yml is unchanged.
- **Switch:** `AI_EVAL=on` (repo variable), like `AI_FIX` (D17). The owner chose on from the start: it's set once the first
  run by hand passes on main, because the workflow can't run before it's merged. Runs by hand work even when it's off. A full eval is 36 reviews.
- **No answers on the reviewer's machine:** a job without Claude builds the run folders. The review jobs never
  check out this repo. `.claude/` settings, hooks and `.mcp.json` always come from main, never from the rules
  being tested, because they run next to the login token. So do the review's allowed tools, turn limit and env:
  only its prompt comes from the rules being tested. Changes to those aren't evaluated.
- **Results:**
  - On a PR, one comment with the PR's numbers and main's for comparison.
  - Daily and by-hand runs show the report on the run's page and keep it as a run file (90 days).
  - Nothing is committed. Hidden cases only appear as combined numbers: job and file names use anonymous slots,
    and the per-run files and the slot map are deleted as soon as they're scored.
- **Information only:** never a required check, and a low score never turns a run red. A run goes red only when
  reviews error or give no result, so GitHub emails the owner.
- **60-day switch-off:** GitHub pauses scheduled workflows in a public repo after 60 days without activity. No
  keep-alive (that would push to main); the owner switches it back on (README).

### D27. Rule fixes: the eval improves the reviewer's rules (owner, 2026-11-22, plan item E2d)
- **What:** when the eval on main misses the same visible case twice in a row (two full evals, each with at least
  one run where the planted problem was only a Suggestion or not raised), an AI drafts a change to the code
  reviewer's instructions. A script opens the PR, the eval re-runs on it, and the owner decides. The owner can also
  start one by hand for a case (Actions → Rule fix).
- **Where:** all on GitHub Actions (`.github/workflows/rule-fix.yml`), never the owner's laptop.
- **Hidden cases (owner's choice, 1a):** they stay in this repo. The AI gets only a copy without `tools/eval/`,
  `.github/` and git history, built by a job without AI and checked for leaks. Its job never checks out the repo.
  It has no shell, no web and no GitHub access, so it can't fetch them either. Feedback on a failed try never
  gives hidden numbers.
- **What it may change:** only `docs/REVIEW-CHECKLIST.md` and `tools/review/prompts/code.md`. A job without AI
  checks every file it hands back (only those two, plain files, no secrets, at most 200 changed lines) before
  anything is pushed. New empty files are ignored and never pushed (Claude Code's sandbox leaves placeholders
  such as `.env`; first proof run, 2026-11-24). If the AI changes nothing, that's its answer: nothing is pushed,
  and its reason goes into the run's summary.
- **No writing to the test (owner's choice, 2026-11-28):** the same check refuses a change whose new lines use a
  word taken from the case (what its PR added, its title, body or what was planted) that the rule files don't use
  yet and that at most one other file of the AI's copy uses. Such a word names this test, not the problem. Practice
  PR #61 showed the gap: its new line named what its case plants, and both the AI review and the judge passed it;
  this check would have refused it. A refused try is used up, like any other refusal: the run goes red and lists
  the words, and nothing is pushed. A general rule that happens to need a rare word from the case is refused too;
  the owner can still write that rule by hand. Docs never quote the words it flags (that would make them common).
- **Practice runs (owner's choice, 2026-11-24):** a by-hand run can be marked practice, for a case main already
  catches. The AI is asked for one small general improvement, so the whole loop (app token, PR, review, eval,
  judge) can be proven while no visible case is missed. Its PR gets the `rule-fix-practice` label and never a
  try 2: if it doesn't look better, it goes to the owner. `CLAUDE.md`, settings, its own instructions
  (`tools/review/prompts/rule-fix.md`) always come from main.
- **Who writes to GitHub:** never the AI. A job without AI pushes a `rule-fix/<case>-<run>` branch and opens the
  PR as the Claude app (so CI and the review start, D15), with the `rule-fix` label and an @mention of the owner.
  It gets the app token the same way the pinned action does (an OIDC token exchanged at Anthropic), masked and
  revoked after use. If that exchange ever stops working, the fallback is the owner's own GitHub App with
  `actions/create-github-app-token` (a new action: needs the owner's OK).
- **Reviewed like other PRs:** review.yml and eval.yml accept the owner's PRs and, as the one exception, PRs by
  the Claude app on a `rule-fix/` branch with the `rule-fix` label. Those never get automatic code fix rounds
  (D17); a ❌ goes to the owner (`needs-you`). `@claude` doesn't work on them (claude.yml stays owner-PR only), so
  the owner changes them by hand or closes them.
- **When a try passes:** on the PR's eval, the missed case is caught in every run, the other bug cases (hidden
  ones too) aren't caught less often than on main, there are no more false alarms and no errors. 3 runs per case
  is a small sample, so the comment says "looks better", never "fixed".
- **Tries:** at most 2 per PR (labels `rule-fix-try-1`, `rule-fix-try-2`, set before the AI runs), then
  `needs-you`. One rule-fix PR at a time. Each try is recorded before the AI starts, so a case is tried at most
  once for main as it is (closed PRs aren't reopened; the marker is kept 90 days, so after that the same case may
  be tried once more). No eval within 4 hours, or main's rules moved on since the
  branch was made: `needs-you`.
- **Works from the repo's state:** the workflow runs after every eval, plus daily, and decides from the open
  rule-fix PRs, the saved eval results and the markers, never from one event. So a lost or repeated event can't
  skip or double a step.
- **Switch:** `AI_RULE_FIX=on` (repo variable), like `AI_EVAL`. Runs by hand work even when it's off.
- **Quota:** each try is about 40 reviews on the owner's plan (the eval plus the AI review). Tries only happen when
  a miss repeats.

### D28. Pattern Train design (2026-11-28, idea check: build)
- **The game:** a train of carriages, each carrying a shape. One carriage is empty; she taps the choice that fits.
  The choice drops into the carriage and the train toots. This follows the idea check's three assumptions: tap one
  of 3 big choices (4 from level 23); a simple SVG train; about 4 levels per step in the plan's order.
- **Ladder (30 levels, Easy 1 / Medium 11 / Hard 21):** colour AB (1–4), size AB (5–8), turned shapes (9–12),
  AAB/ABB then ABC in colour or shape (13–16), a gap in the middle (17–20), 3D shapes (21–24), then two things
  changing at once: together (25–28), then each with its own pattern, one AB and one ABC (29–30). Trains have 5 to 8
  carriages, so they fit in one row on a 360 px phone. Up to level 16 the unit starts at the front of the train;
  from 17 it can start part-way in.
- **Fair puzzles:** the whole train is built first. A solver that doesn't know how it was made reads it from the
  screen: for each thing (shape, colour, size, turn), every repeat length shown at least twice must agree on the
  empty carriage. Then exactly one choice must match. A search of every train up to 8 carriages found none that
  can be read two ways under this rule.
- **Wrong choices** are always wrong on something that changes along the train. The hint names what that choice got
  wrong ("Not that one. Look at the colours."), so it never points at the wrong thing. The tried choice fades but
  can still be tapped. Nothing is lost.
- **Pictures:** our own SVG. Flat shapes: circle, square, triangle, star, heart. 3D (levels 21–24): cube, ball,
  cone, tube, with a light top and a dark side. Only triangles and hearts are turned, because a turn shows on them.
  Flat and 3D shapes are never mixed in one puzzle.
- **Colours:** the colour-blind-friendly Okabe–Ito set: orange, blue, yellow, green, pink. Red was dropped because the
  set's red-orange reads as orange. Every shape has a dark outline.
- **Colour on its own (an exception to the checklist's "nothing important by colour alone"):** on colour levels the
  colour is the puzzle itself. The colours are picked so red-green colour blindness can still tell them apart, and
  every carriage and choice has its colour in its name for screen readers.

### D29. Word Cards design (owner, 2026-11-28, idea check: build)
- **The game:** one player reads the word on the card and describes it; the others guess. No forbidden words, no
  scores, no teams, no winners, no cheer. The card shows only the word. A button on the card turns it over to show a
  picture of the word, with the word small under it, for words she finds hard to describe. Each new card starts word
  side up. The top-bar 🔊 reads the word aloud (owner chose this, knowing the guessers hear it too).
- **Buttons:** only **← Previous** and **Next →**. On desktop, and on tablets and phones held sideways, both sit under
  the card, Previous on the left and Next on the right, far apart so a slip doesn't hit the wrong one. On phones and
  tablets held upright, Previous is above the card and Next below it. Previous is greyed out on the first card.
- **No levels (an exception to D12 and D14):** one mixed deck of the whole word list, no ladder, no Easy/Medium/Hard,
  and no solver, because there's nothing to solve or make harder. A game without a ladder skips the picker: it goes
  straight in, or shows Continue and New game when there's a game to resume (D7 unchanged). Opening it from the home
  tile saves nothing until Start, so it keeps another game's save (owner, 2026-11-29). No level indicator, so no
  long-press seed; the seed is still saved and fixes the deck for bug reports.
- **No repeats within a game:** every Start shuffles the whole list from a new seed and plays through it. After the
  last card, "All done!" and Play again shuffle it again (the same timer). Words may repeat from one game to the next
  (owner: fine, the pool is big). Changing the word list changes the deck for a seed, so it needs a version bump (a
  test pins the list to the version).
- **Timer (an exception to "no timers", owner asked):** off unless chosen, and chosen only before the game starts:
  Off, 30, 60 or 90 seconds per card. A thin bar on the card runs down. At zero the card shows a big, bold "Time!" and
  waits: no sound, no animation, nothing lost, nothing moves on by itself. Next or Previous starts it again.
- **Words:** 571 words a 5 to 9 year old can describe: animals, food, home things, tools, school, toys, clothes,
  sport, things people do, music, make-believe, vehicles, weather and space, plants, body, jobs, places and
  feelings. Left out: weapons, alcohol, smoking, needles, death, religion, flags and anything a picture could make
  look like another word. Fewer good words beat padding (owner wanted a big pool so it stays fresh).
- **Pictures:** Twemoji (CC BY 4.0, by Twitter, Inc and other contributors, jdecked/twemoji v17.0.3), not drawn by
  us: our own drawings would cap the pool at about 150. Only the used ones are combined into one file,
  `games/word-cards/pictures.svg`, by a dev tool (`tools/word-cards/pictures.mjs`) that renames their inner ids and
  refuses anything that isn't drawing. One file keeps offline install to one request. Credit in plain text, with no
  link: inside the picture file and in the README. Every picture was checked by eye; the owner checks a picture sheet
  (`tools/word-cards/sheet.mjs`) before merging.
- **Rejected:** the phone's own emoji (they look different on every device, and the owner said no emojis), a card
  hidden until "Show my word" (owner: no), Got it / Skip buttons (owner: just Previous and Next).

### D30. Make 10 design (2026-11-28, idea check: build after the owner's answers)
- **The game:** a ten-frame (2 rows of 5) with some counters, and the question "How many more make 10?". A right
  answer fills the empty spaces with counters of another colour and goes in the dashed `?` box. Our own SVG frame:
  blue counters, orange for the ones that make it up (Okabe–Ito colours), dark outlines.
- **How she answers (owner):** our own big on-screen pad, 0 to 10 (1–5 over 6–10, like the frame, then 0), on every
  device. A tap answers straight away. Not the device's own keypad: it covers the puzzle, iPad shows the full
  keyboard, it needs a tap to open, and its keys are under 64 px. On desktop the real keyboard works too: digits
  show in the `?` box, Enter answers, Backspace clears. The first dots-only levels (1–3) use 3 big answer boxes
  instead (owner), each within 2 of the answer so she has to count.
- **Ladder (30 levels, 6 per step, Easy 1 / Medium 11 / Hard 21):** dots only (1–6: boxes, then the pad), dots plus
  the sum (7–12: `6 + ? = 10`, then `? + 6 = 10` too), the number only (13–18), the `10 = 6 + ?` form (19–21, then all
  four forms mixed 22–24), then make 5 to make 9 on one ten-frame (owner: no totals up to 20): make 5 (25–26), make 6
  to 9 (27–28) with dots and the sum, then the number only (29–30). Counters fill the frame in reading order; on
  levels 6, 9, 11, 12, 26 and 28 they sit anywhere. The frame shows only the spaces of the total (make 7 has 7
  spaces), so "count the empty spaces" still works. Answers are 1 to 9; the pad keeps 0 and 10 so the pad isn't a
  hint.
- **Fair puzzles:** the answer is picked first and the frame and sum are built around it. A solver reads the puzzle
  from the screen alone (it counts the empty spaces, or takes the given number from the total, and both must agree
  when both show), and must find that answer and exactly one box holding it.
- **Mistakes:** the wrong number shows softly in the `?` box, wiggles, then clears. That key turns pale grey with a dashed
  edge but can still be tapped; its number stays sharp (owner, 2026-11-28, after the AI review: fading the whole key
  was hard to read). The hint: "Count the empty spaces." when the frame shows, otherwise "Try again. How many
  more make 10?" (with the puzzle's total). Wrong answers are saved, so a reload keeps the hint and the grey keys. The frame's screen-reader
  label says only how many dots there are, not how many spaces are empty (that is the answer).
- **Fits every screen without scrolling:** the frame shrinks to fit the height (cells never under 28 px), the keys
  never go under 64 px. Landscape screens up to 820 px tall (sideways phones, tablets, desktop) put the frame and the
  sum beside the pad; sideways phones under 370 px tall get the pad in 2 rows with a tall 0 at the end. Make 5 shows
  one row of 5. Tested at 12 screen sizes, from 360x560 and 640x300 to tablets.
- **🔊:** "How many more make 10?" (or the puzzle's own total).

### D31. Seesaw design (owner, 2026-11-29, design talk, then idea check: build after one answer)
- **Why a seesaw:** the owner asked for "science play" that gives her real experience of how things behave. Of the
  ideas talked through (sink or float, ramps and balls, a balance, water and pipes, shadows, magnets), the seesaw is a
  real puzzle with a right answer, its physics is exactly true in a few lines of our own code (each side pushes
  with weight × distance from the middle), and it's cheap to test well. Sink or float and magnets can't be simulated
  truthfully (we'd need a list of facts, and some objects are "it depends"); ramps need real motion maths to avoid
  balls that stop dead or fall straight down. Balance only: other experiments come later as their own games.
- **The game:** a wooden seesaw on a triangle, 3 pegs each side (1, 2 and 3 steps from the middle). Props under the
  ends hold it level. She taps **Go!**, the props slide away, and it tips until one end touches the ground, or stays
  level. The plank is balanced on its middle, so its own weight doesn't count (true of a real seesaw). Two kinds of
  puzzle: **Which way?** (the blocks are on; she taps Left, Level or Right, then Go) and **Make it level** (some
  blocks are fixed with a pin; she drags the others from the tray). Any balance wins; there's no "fewest blocks"
  goal.
- **Ladder (30 levels, Easy 1 / Medium 11 / Hard 21):** which way, one plain block each side (1–4; the end or next to
  the middle first, then any peg). "Level" is sometimes the answer from level 1: both blocks at the same distance
  (owner's answer to the idea check). Make it level with one block (5–8: copy a block, then one each side already).
  Heavier blocks of 2 or 3 dots at the same distance, so the dots decide (9–12). Weight and distance together (13–20),
  with 1 spare block in the tray, then 2; about half the "which way?" puzzles fool a child who only counts dots.
  Mystery bags (21–30): a sack with "?" and a new weight from 1 to 6 every puzzle; she balances it with blocks and
  it says "The bag weighs 3!". First weighed at the same distance with blocks 1, 2 and 3 (21–23), then anywhere
  (24–25), then a bag far out that blocks at its own distance can't balance (26–28), then a bag with a fixed block
  (29–30). About half the puzzles on 9–20 are each kind. The bag's weight is random, so the game never claims a
  real object weighs something.
- **Pieces:** a block with 2 dots is 2 squares stuck together and weighs exactly 2 plain ones. Blocks on one peg
  stack. The bag is the same size whatever it weighs. Blocks she can move are blue; fixed ones are orange with a red
  pin (so not by colour alone). On "which way?" nothing moves, so those blocks are plain blue with no pin. Our own
  SVG; the guess buttons show a small tipped seesaw and a word.
- **Moving blocks:** drag with pointer events. Let go anywhere over the seesaw and the block snaps to the nearest
  peg (a dashed column shows where); anywhere else puts it back in the tray. A tap without a drag says "Drag it up to
  the seesaw." Pegs are about 30 to 50 px apart on phones (less on short sideways ones): the snap means she never
  has to hit one exactly. Tray blocks and buttons are at least 64 px. Go pressed while another finger still holds a
  block puts that block back first, so the seesaw always tips for what's really on it. Dragging is touch and mouse
  only, not keyboard (the rules don't ask for keyboard play).
- **Mistakes:** it does what a real seesaw would, and the hint says what happened: "Left side goes down. Try
  again." (or right), with a red arrow over that side while it's down, or "It stays level. Try again." The hint
  names the side, so it still makes sense once the props are back. Never "is heavier": a block far out pushes harder
  without being heavier. (The idea check's default said "This side is heavier"; changed for that reason.) Then the props come back; her blocks stay, and a tried guess is marked (pale,
  dashed edge) but can still be tapped. Blocks, their order and tried guesses are saved for a reload.
- **Fair puzzles (D12):** "which way?" picks the answer first (each of the three about a third of the time) and
  places blocks until the seesaw really does that. "Make it level" builds a balanced seesaw first (the fixed blocks
  and the generator's own answer), then puts the answer's blocks in the tray with the spares; for bags, the answer's
  blocks come first and the bag gets the weight that balances them. A solver tries every way to place the tray
  blocks (at most 4 blocks, 7 spots each: 2,401 ways) and must find one; no puzzle starts level. A puzzle that
  doesn't read back is never shown (the generator tries again, then uses a fixed puzzle). The unit tests check every
  puzzle with their own copy of the physics.
- **🔊:** "Which way will it tip?", "Make it level.", "How heavy is the bag?", and the hints. Home tile: "Seesaw" ⚖️.

### D32. Frog Hops design (owner, 2026-12-21, idea check: build after the owner's answers)
- **The game:** a frog 🐸 sits on a number line, with dashed arcs for its hops, and the sum under the line with a `?`:
  `start + hop = landing` when it hops forward, `start − hop = landing` when it hops back. She finds the missing
  start, hop or landing. A right answer fills the `?` in the sum and on the line, the arcs turn solid, and the frog
  hops along them to the landing, then the shell celebrates. Home tile: "Frog Hops" 🐸. Our own HTML and SVG; the
  frog is the system emoji.
- **How she answers (owner, 2026-12-21, answer 1a):** our own big on-screen pad, 0 to 20, on every device, with keys
  of at least 64 px. A tap answers straight away. On desktop the real keyboard works too, as in Make 10 (D30): digits
  show in the `?` box (`2` then `0` is 20; a digit that would go past 20 starts again), Enter answers, Backspace
  clears.
- **Hops (owner, 2026-12-21, answer 2c):** small hops of 1 on the first levels, one arc each, so she counts them. Later
  levels show one big jump arc with its size on it (`+4`, `−4`, or `?` when the hop is missing).
- **The line:** a tick for every number, a longer one every 5. Only the numbers she's given are written on it; the
  missing one is a `?` box, so the line never gives the answer away, but she can count along it. The screen-reader
  label says only "Number line from 0 to 10. The frog hops forward." (or back, or 20).
- **Ladder (30 levels, 1 puzzle each, Easy 1 / Medium 11 / Hard 21):** three bands of 10 levels. Small hops of 1 with
  numbers up to 10 (1–10, hops of 1 to 5), then one big jump up to 10 (11–20, jumps of 2 to 9), then one big jump up
  to 20 (21–30, jumps of 3 to 12, with the start or the landing 11 or more). In each band the missing landing comes
  first (4 levels: forward with small jumps, forward, back, both), then the hop (3: forward, back, both), then the
  start (3: forward, back, both). The table is `LEVELS` in `games/frog-hops/levels.js`. Above 30: level 30's rules,
  endless.
- **Fair puzzles (D12):** the answer is picked first (every answer the level can give is equally likely), then a sum
  around it inside the level's rules. A solver reads the puzzle from the screen alone: it tries every number on the
  pad in the `?` and must find exactly one that makes the sum true with both ends on the line, and the arcs drawn
  must match the sum. The unit tests check it again with their own brute force over 300 seeds per level.
- **Mistakes:** the wrong number shows softly in the `?` box, wiggles, then clears. That key turns pale grey with a
  dashed edge but can still be tapped, as in Make 10. The hint: "Try again. Count the hops." with small hops,
  "Try again. Count along the line." with a big jump. Wrong answers are saved, so a reload keeps the hint and the grey
  keys.
- **🔊:** "Where does the frog land?", "How many hops?" (small hops) or "How far does the frog jump?" (big jump),
  "Where did the frog start?". After a mistake 🔊 still reads the question; the hint shows on screen only (owner,
  2026-12-24, after PR #81's review: she needs to hear the question again, and the hint is already on screen).
  The other games still switch 🔊 to their hint.
- **Fits the screen:** upright, the pad is 1 to 20 in rows of 5 with 0 under the middle (narrow phones), or 0 to 20 in
  3 rows of 7 (tablets, desktop), under the line and the sum. Sideways phones (landscape, under 520 px tall) put the
  line and the sum on the left and the 3 rows of 7 on the right, and show a closer look at the line around the
  frog's hop (at least 3 numbers wide), so small hops don't squash together. On the narrowest (640 px) the left
  column is about 128 px, so the sum and the labels get smaller there. The line shrinks to fit the height; the
  keys never go under 64 px. Tested at 13 sizes from 360×640 and 640×360 to tablets and desktop. 21 keys of 64 px
  can't fit the smallest screens: upright phones under about 630 px of height (e.g. 360×560) and sideways ones under
  about 330 px (e.g. 640×300) scroll up and down.
- **Small hops on phones (owner, 2026-12-21, after PR #81's review):** a small hop is only about 30 px wide on a phone,
  and the frog hid half of it. On phones (upright, and sideways ones) the frog stands beside its number, on the side
  away from the hops (left when it hops forward, right when it hops back), and the small hops are taller (56 px), so
  every hop shows whole. The line has extra room at the end on the frog's side, so beside 0 (or beside the top,
  hopping back) the frog stays on screen; on sideways phones the frog is also a little smaller there.
  Tablets, desktop and the big jump are as before.
- **Assumptions from the idea check (2026-12-21), built as stated:**
  1. Both directions: the frog hops forward (adding) and back (taking away).
  2. Ladder order: small hops up to 10 first, then one big jump up to 10, then up to 20. Within each band the missing
     landing comes first, then the hop, then the start.
  3. The number line is always shown, with the sum (like `7 − ? = 5`) under it.

### D33. Shape Sorter design (owner, 2026-12-24, idea check: build after the owner's answers)
- **The game:** everyday things in a row on top, shape bins under them. She drags a thing onto the bin with its 3D
  shape, or taps the thing (it lifts, with a blue ring) and then the bin. The right bin keeps it: a small copy shows
  at the bottom of the bin, and its place in the row stays empty, so nothing moves. When every thing is in, the shell
  celebrates. Home tile: "Shape Sorter" 📦. Our own SVG for every thing and every bin, no emoji in the game.
- **Shapes and names (owner's answer):** ball, tube, box, cone and cube up to level 20; sphere, cylinder, cuboid, cone
  and cube from level 21, where Hard starts (idea check assumption 3). A bin shows a plain drawing of its shape, all
  bins the same pale blue, with no words (assumption 2), so a thing's colour is never a clue.
- **Things (19), each truly one shape:** first ones (one per shape, levels 1 and 2): beach ball, tin, cereal box, ice
  cream cone, dice. More from level 3: tennis ball, globe, drum, battery, book, parcel, traffic cone, toy block.
  Look-alikes, only from level 24: orange, candle, toilet roll, brick, party hat, ice cube. No plain shapes (no
  giveaways: an ice cream cone, not a cone; a dice, not a cube). Nothing that would teach something false: no egg
  as a ball, no tent or pyramid. **Cube and cuboid are two groups (owner, 2026-12-26):** a cube ("all sides match")
  only goes in the cube bin, and a cuboid ("it has long sides") in the cuboid bin, as early-years sorting usually
  does, though in strict maths a cube is also a cuboid. The owner chose this over never showing both bins together
  or accepting a cube in either bin, and will ask for a change if she can't learn it. The ice cream cone is drawn filled to the brim with no scoop, and the party hat has no
  pompom, because a ball on top would make them two shapes. The ice cube is clear ice (near-white, see-through faces,
  a grey-blue outline, air bubbles, a crack and a drip), seen from the other side from the cube bin, so it never looks
  like the bin. The unit tests check the list against their own copy of each thing's shape, and that no thing is drawn
  the same as a bin.
- **Ladder (30 levels, 1 puzzle each, Easy 1 / Medium 11 / Hard 21, owner's answer: all three ways to grow):**

  | Levels | Bins | Things | Look-alikes | Names |
  |--------|------|--------|-------------|-------|
  | 1–2    | 2    | 2      | 0           | simple, first things only |
  | 3–4    | 2    | 3      | 0           | simple |
  | 5–8    | 3    | 3, then 4 | 0        | simple |
  | 9–12   | 4    | 4, then 5 | 0        | simple |
  | 13–20  | 5    | 5, 6, then 7 | 0     | simple |
  | 21–23  | 5    | 6, then 7 | 0        | real (a step back to 6 things while the names are new) |
  | 24–30  | 5    | 7, then 8 | 1, 2, then 3 | real |

  At most 2 things per bin. The table is `LEVELS` in `games/shape-sorter/levels.js`. Above 30: level 30's rules,
  endless. Which shapes the bins are, and their order, is random per puzzle.
- **Fair puzzles (D12):** the answer first: the bins, then how many things each bin gets (at least 1, so every bin
  matters), then the look-alikes, then the other things. A solver reads the puzzle from the screen (the bins and the
  things) and must find exactly one bin for every thing, every bin used, no bin or thing twice. The unit tests check
  it again over 300 seeds per level, with their own list of shapes.
- **Mistakes:** the wrong bin wiggles and the thing goes back to its place (it flies back after a drag, and wiggles).
  A hint shows on screen, about the thing's own shape, without naming the bin: "Try again." and then "It's round all
  over." (ball), "Round, with flat ends." (tube), "It has long sides." (box), "It has a point." (cone) or "All sides
  match." (cube). Nothing is lost. A tap on a bin with nothing picked says "Tap a picture first." That replaces a
  mistake's hint, on screen and in the save.
- **🔊:** says what to do, then the bins' names in their order on screen: "Put each one in its shape. Ball or box?"
  up to "… Sphere, cylinder, cuboid, cone or cube?" (two sentences of 6 words at most). After a mistake 🔊 still reads
  the same; the hint shows on screen only, as in Frog Hops (D32). Nothing is spoken by itself (no auto speech).
- **Saved (D7):** which things are sorted, the wrong tries (each thing and bin once) and the hint on screen, so a
  reload puts the things back in their bins and shows the same hint.
- **Drag:** pointer events only (touch and mouse share one path), with pointer capture. A press becomes a drag after
  8 px; a copy of the thing follows the finger, just above it, and the bin under it lights up (12 px to spare round
  each bin). Let go away from the bins and it goes back. Grabbing or tapping a thing while it still flies back lands
  it at once. Things can't scroll the page (`touch-action: none`); the
  rest of the screen can. Reduced motion: no wiggle, no fly-back, no pop.
- **Fits the screen:** wide screens show the things in one row and the bins in one row. Narrow upright phones (under
  520 px wide) use two even rows of each (8 things in 4 + 4, 5 bins in 3 + 2). Sideways phones (under 520 px tall)
  use one row each, a little smaller (things 64 px, bins 88 × 92), with a one-line hint. Tablets and desktop (700 px
  or more both ways) are bigger. Things and bins are never under 64 px, with at least 8 px between them. Tested at 12
  sizes from 360×640 and 640×360 to tablets and desktop. The smallest screens scroll up and down: upright phones under
  about 575 px of height (e.g. 360×560), and sideways ones under about 345 px (e.g. 640×300) or narrower than 600 px
  (e.g. 568×320, where 8 things take two rows).
- **Assumptions from the idea check (2026-12-24), built as stated:**
  1. How she sorts: drag the thing onto a bin. Tapping the thing and then the bin also works.
  2. How bins look: each bin shows a plain drawing of its shape, with no words. 🔊 reads the shape names.
  3. When real names start: real names from level 21, where Hard starts.
