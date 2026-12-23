# From JavaScript to React: how eduAssets evolved

I built the eduAssets app in three phases. I wrote the first version in plain JavaScript, moved everything to TypeScript by hand, and finally migrated to React with the assistance of Claude Code, Anthropic's AI coding tool. Here I tell what I did in each phase and what I learned. I took the dates, commits and numbers from the Git history of the repositories.

## Summary

| Phase | Period | App foundation | How I did it |
|---|---|---|---|
| 1. JavaScript | 2026-06-25 to 2026-08-04 | HTML, CSS and plain JavaScript | I wrote it by hand, screen by screen |
| 2. TypeScript | 2026-08-05 to 2026-08-07 | TypeScript and Vite, no framework | I migrated it by hand, module by module |
| 3. React | 2026-12-22 | React 19, Tailwind CSS 4, TypeScript and Vite | I migrated it with the assistance of Claude Code: plan, tests and review |

Size of the app code at each milestone, tests not included:

| Milestone | Commit | Interface and logic | CSS | `index.html` |
|---|---|---|---|---|
| Before TypeScript | `c4f1260^` | 85 `.js` files, 3.8k lines | 6.5k lines | 2.2k lines |
| TypeScript complete | `b5c5131` | 86 `.ts` files, 4.7k lines | 6.6k lines | 2.2k lines |
| Before React (1.10.0) | `6b79867^` | 177 `.ts` files, 19.6k lines | 14.1k lines | 2.7k lines |
| React complete | `910cc1e` | 191 files (`.ts` and `.tsx`), 18.1k lines | 12.3k lines | 49 lines |

## Phase 1: the first version in JavaScript

I started the project to replace the paper sheets used to lend laptops and tablets at a state school. I made the first commit on 2026-06-25.

- **I started with the interface.** Between June 25 and early July I built the sidebar, the loan form and the Returns, Control and Dashboard panels in HTML and CSS.
- **I used no framework and no build step.** I kept every screen in a single `index.html`, and JavaScript showed and hid panels. External libraries came from CDNs.
- **Then came the API.** On July 20 I reorganized the project and created the backend with Express, Prisma and PostgreSQL. I connected the app to the API on July 22.
- **I organized the code by feature.** On July 24 and 25 I split it into one folder per area (loan, return, control, registers). I still use that structure today.
- **I added the real rules.** By the end of July I had the administrator login, guest mode and the block on loans without stock.

**What I learned.** I could deliver fast, but I only found errors in the browser. A misspelled field or a null value went unnoticed until someone clicked the screen.

## Phase 2: the move to TypeScript, by hand

Between 2026-08-05 and 2026-08-07 I converted the whole app by hand, without stopping development or changing how the screens behaved.

| Step | Commit |
|---|---|
| Vite structure and types folder | `c4f1260` |
| Utility functions | `4bb9c1c`, `00da41f`, `c9c2f14` |
| App start-up | `ccb9649` |
| Loan | `4bc3969` |
| Return | `f200f09` |
| Control | `a3a8d9b` |
| Registers | `bb1d6e7` |
| Remaining screens | `1eba8f7` |
| Old JavaScript removed | `b5c5131` |

- **I worked from the inside out.** I converted the shared functions first and the screens later. `.js` and `.ts` files lived side by side during the change.
- **I created the domain types.** Loan, item, equipment and incident got their own types, which I use on every screen.
- **I found hidden problems.** The compiler showed me implicit conversions and elements that might not exist on the page.

On top of this base I built RFID card login (August), automated tests with Vitest and texts in Portuguese and English (August 25), a separate documentation repository and version 1.0.0 (October), reservations (November) and teacher accounts (December).

**Where it stopped paying off.** The code grew fourfold. On each screen I still built HTML as text, reattached its events and updated elements by hand. An error in one panel could take the others down.

## Phase 3: the migration to React with Claude Code

On 2026-12-22 I migrated the whole app to React 19 and Tailwind CSS 4. I had already used Claude Code before, for example to create the site (October) and in API performance work (November). In this phase it wrote most of the code, following a plan I approved.

### Who did what

| Me | Claude Code |
|---|---|
| I set the scope, the moment to migrate and what could not change | Measured the code base and proposed a step-by-step plan |
| I approved the plan, the business rules and the limits | Rewrote the screens, with agents working in parallel |
| I set the visual standard and critiqued the screens in earlier versions | Wrote and ran the tests, compared screen captures and audited the result |
| I decide when to publish | Recorded each step in its own commit |

### How the migration went

1. **Capture first** (`6615ccb`). Browser tests and reference captures of the 1.10.0 screens, for the administrator, teacher and guest profiles, on desktop and phone, in light and dark themes.
2. **Foundation** (`6b79867`). React, shared dialogs, fields and lists, without touching the rules in `src/core`.
3. **Screen by screen.** Home (`070b1eb`), Settings (`4ec4f40`), Export (`74a12f0`), Dashboard (`238ed64`), Returns (`77b19c9`), Registers (`4b51db6`), Incidents (`a1d06dc`) and Lend (`663d52c`). The markup changed first, with the same CSS.
4. **The switch** (`71637f7`). React took over the whole app and the old code left.
5. **Tailwind last** (`66b3b7d`). Page layout became utilities, bound to the same colors, spacing and type sizes as before.
6. **Audit** (`28444c1`, `cdef5d1`). Five reviews by area found migration errors and older contrast, clipping and touch defects. The fixes went into two commits of their own.

About two hours passed between the first and the last commit of the migration. Planning, the rules and the unit tests came before and are not in that count.

### What I kept

I kept the business rules, the texts, the screen addresses and the visual identity. I reused the logic that did not depend on the screen as it was. That was only possible because I had already organized the code by feature and created the types in the earlier phases.

### What got better

- **Isolated failures.** An error in one panel shows a notice only in that place.
- **Less screen code.** `index.html` went from 2.7k to 49 lines.
- **Shortcuts and small screens.** Defects of the previous version showed up and were fixed along the way.
- **A base for new features.** Loan editing, invitations, activity, usage report and reminders arrived in the same version, already in React (see the [Changelog](CHANGELOG_EN.md)).

## What I take from each phase

- **Plain JavaScript** was the right choice for me to discover what the school needed.
- **TypeScript by hand** taught me my own system: to convert each module, I had to understand every piece of data that passed through it.
- **AI paid off because I gave it clear rules.** The plan, the tests and well-separated code gave Claude Code a target I could check. Without them, the same speed would only have produced errors faster.
- **I am still the one responsible.** Rules, usage limits, privacy and publishing are my decisions, and I answer for them.

## See also

- [Architecture](ARCHITECTURE.md)
- [Development](DEVELOPMENT.md)
- [Changelog](CHANGELOG_EN.md)
