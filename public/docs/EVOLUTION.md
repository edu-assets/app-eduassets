# From JavaScript to React — how eduAssets evolved

This document tells how the eduAssets app was built in three phases: the first version in plain JavaScript, the manual move to TypeScript, and the migration to React with the assistance of Claude Code, Anthropic's AI coding tool. Dates, commits and numbers come from the Git history of the repositories.

## Summary

| Phase | Period | App foundation | How it was done |
|---|---|---|---|
| 1. JavaScript | 2026-06-25 to 2026-08-04 | HTML, CSS and plain JavaScript | Written by hand, screen by screen |
| 2. TypeScript | 2026-08-05 to 2026-08-07 | TypeScript and Vite, no framework | Manual migration, module by module |
| 3. React | 2026-12-22 | React 19, Tailwind CSS 4, TypeScript and Vite | With the assistance of Claude Code: plan, tests and review |

Size of the app code at each milestone, tests not included:

| Milestone | Commit | Interface and logic | CSS | `index.html` |
|---|---|---|---|---|
| Before TypeScript | `c4f1260^` | 85 `.js` files, 3.8k lines | 6.5k lines | 2.2k lines |
| TypeScript complete | `b5c5131` | 86 `.ts` files, 4.7k lines | 6.6k lines | — |
| Before React (1.10.0) | `6b79867^` | 177 `.ts` files, 19.6k lines | 14.1k lines | 2.7k lines |
| React complete | `910cc1e` | 191 files (`.ts` and `.tsx`), 18.1k lines | 12.3k lines | 49 lines |

## Phase 1 — The first version in JavaScript

The project was created to replace the paper sheets used to lend laptops and tablets at a state school. The first commit is from 2026-06-25.

- **Interface first.** The sidebar, the loan form and the Returns, Control and Dashboard panels came first, in HTML and CSS, between June 25 and early July.
- **No framework and no build step.** A single `index.html` held every screen, and JavaScript showed and hid panels. External libraries came from CDNs.
- **Then the API.** On July 20 the project was reorganized and gained a backend with Express, Prisma and PostgreSQL. The app was connected to the API on July 22.
- **Organized by feature.** On July 24 and 25 the code moved to one folder per area (loan, return, control, registers), a structure still in use today.
- **Real rules.** By the end of July came the administrator login, guest mode and the block on loans without stock.

**What this phase taught.** It allowed fast delivery, but errors only showed up in the browser. A misspelled field or a null value went unnoticed until someone clicked the screen.

## Phase 2 — The manual move to TypeScript

Between 2026-08-05 and 2026-08-07 the whole app was converted by hand, without stopping development or changing how the screens behaved.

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

- **From the inside out.** Shared functions went first and screens later. `.js` and `.ts` files lived side by side during the change.
- **Domain types.** Loan, item, equipment and incident got their own types, used by every screen.
- **Fewer surprises.** The conversion exposed implicit conversions and elements that might not exist on the page.

On top of this base came RFID card login (August), automated tests with Vitest and texts in Portuguese and English (August 25), a separate documentation repository and version 1.0.0 (October), reservations (November) and teacher accounts (December).

**The limit of this phase.** The code grew fourfold. Each screen still built HTML as text, reattached its events and updated elements by hand. An error in one panel could take the others down.

## Phase 3 — The migration to React with Claude Code

On 2026-12-22 the whole app was rewritten in React 19 and Tailwind CSS 4. Claude Code had already supported the project before, for example when the site was created (October) and in API performance work (November). In this phase it wrote most of the code, following an approved plan.

### Who did what

| Project author | Claude Code |
|---|---|
| Set the scope, the moment to migrate and what could not change | Measured the code base and proposed a step-by-step plan |
| Approved the plan, the business rules and the limits | Rewrote the screens, with agents working in parallel |
| Set the visual standard and critiqued the screens in earlier versions | Wrote and ran the tests, compared screen captures and audited the result |
| Decides when to publish | Recorded each step in its own commit |

### How it was done

1. **Capture first** (`6615ccb`). Browser tests and reference captures of the 1.10.0 screens, for the administrator, teacher and guest profiles, on desktop and phone, in light and dark themes.
2. **Foundation** (`6b79867`). React, shared dialogs, fields and lists, without touching the rules in `src/core`.
3. **Screen by screen.** Home (`070b1eb`), Settings (`4ec4f40`), Export (`74a12f0`), Dashboard (`238ed64`), Returns (`77b19c9`), Registers (`4b51db6`), Incidents (`a1d06dc`) and Lend (`663d52c`). The markup changed first, with the same CSS.
4. **The switch** (`71637f7`). React took over the whole app and the old code was removed.
5. **Tailwind last** (`66b3b7d`). Page layout became utilities, bound to the same colors, spacing and type sizes as before.
6. **Audit** (`28444c1`, `cdef5d1`). Five reviews by area found migration errors and older contrast, clipping and touch defects. The fixes went into two commits of their own.

About two hours passed between the first and the last commit of the migration. Planning, the rules and the unit tests came before and are not in that count.

### What did not change

Business rules, texts, screen addresses and the visual identity stayed the same. Logic that did not depend on the screen was reused as it was: the feature folders and the types from the earlier phases made that possible.

### What got better

- **Isolated failures.** An error in one panel shows a notice only in that place.
- **Less screen code.** `index.html` went from 2.7k to 49 lines.
- **Shortcuts and small screens.** Defects of the previous version were found and fixed along the way.
- **A base for new features.** Loan editing, invitations, activity, usage report and reminders arrived in the same version, already in React (see the [Changelog](CHANGELOG_EN.md)).

## What each phase taught

- **Plain JavaScript** was the right choice to discover what the school needed.
- **TypeScript by hand** taught the system itself: converting each module meant understanding every piece of data that passed through it.
- **AI works better with clear rules.** The plan, the tests and well-separated code gave Claude Code a target that could be checked. Without them, the same speed would only have produced errors faster.
- **Whoever decides stays responsible.** Rules, usage limits, privacy and publishing are decisions made by a person, who answers for them.

## See also

- [Architecture](ARCHITECTURE.md)
- [Development](DEVELOPMENT.md)
- [Changelog](CHANGELOG_EN.md)
