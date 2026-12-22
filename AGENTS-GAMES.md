# AGENTS-GAMES.md

Game module guidance for Bulmacanya. Read root [AGENTS.md](AGENTS.md) first. Product rules are distilled here; check README §2, §3.3, §4, §7.3.2 only when full spec detail is needed.

## Engine

- `@pixi/react` is the main engine.

## Portfolio and status (README §2)

- Existing vanilla JS games to modernize and integrate: Tetris-based image-forming game (vanilla Pixi.js), Reflex, Calculation.
- New games by phase: Memory and Word (idea stage), Maze and Programming (planned). Platformer is out of scope.

## Integration contract (game shell)

- Every game is an independent module plugged into the shared game shell (lazy-loaded); the shell owns score, level completion, hints, saves, and ad triggers (README §3.3).
- Game result → skill coefficient matrix (README §4.3) → skill points formula (§4.4) → profile level → content unlock.
- Respect per-game hint costs (README §7.3.2): 1 coin standard, 1–2 for Word, 2 for Maze, 2–3 for Programming and hard/special daily puzzles.

## Game structure (binding product rule)

- **3 modes × 3 difficulties.** Every game ships exactly 3 selectable modes, and every mode exposes 3 selectable difficulty tiers (names are game-specific; e.g. Düşenin Dostu: Sonsuz / Zamana Karşı / Günlük × Kolay / Orta / Zor). **Difficulty tiers are progression-locked by default: Kolay is open; Orta unlocks after Kolay is completed; Zor unlocks after Orta is completed.** The lock lives in the shell/hub, not in the module (the module only receives the selected difficulty). A dev-only bypass may exist for manual testing (Düşenin Dostu currently uses it temporarily) and must not ship as the default.
- **Dev lock bypass (single source).** Hubs must not hardcode `import.meta.env.DEV` lock overrides. Use the shared `app/src/features/game-shell#devLocksBypassed()`: **in dev builds every mode/tier lock is open, in production the rules apply**; `localStorage["bc.dev.forceLocks"] = "1"` forces the production rule in dev (lock UI/e2e). New games adopt this helper instead of discussing locks per game.
- **Coin-earning bonuses.** Every game includes in-game bonuses that award coins (e.g. Düşenin Dostu: coin +1, chest +5). Earned coins feed the platform wallet (`bc.profile.coins`, carried in the save payload); coins are spent on hints only (README §7.3.2). Free hints/extra attempts are not a substitute for coin rewards.
- **Skill tags (binding, SKILL-SISTEMI K2/K7).** Every game in `GAME_CATALOG` (`apps/app/src/entities/game/model/catalog.ts`) must declare `skills: { id, weight }[]` using one or more of the 6 shared skills (`entities/skill`: `zeka`, `dikkat`, `refleks`, `hafiza`, `hesaplama`, `kelime`), each `0 < weight <= 1`; the catalog contract test fails otherwise. A new skill is added to `SKILLS` + i18n `profile.<id>` first. The hub save layer credits skills (`applySkillGains(skillGains(gameId, tier))` — formula `round(1 × weight × tierMult)`) alongside coins; game modules never write profile/skills. Reward games (skill 100) live only in `SKILL_REWARDS` and are added **only when the developer explicitly names one** — never reserve existing games as rewards on your own.
- **Playability proof.** Generated/level content must be verifiably playable: a deterministic verifier (e.g. a physics bot certificate) plus a test matrix (modes × difficulties × seeds), and an e2e run through the real app UI for each mode × difficulty. The SPEC's acceptance evidence points at these tests; review checks the evidence, not just the diff.
- Existing games (shapetris, game7) are brought into compliance separately; this rule is binding for new work and for any touch on those games.
