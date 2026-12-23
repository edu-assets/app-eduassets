# eduAssets official documentation

> **Official version 2.0.0, released 2026-12-22.** This document explains the whole system: the problem, how it is used, its rules, how it is built and why. The guides on each subject hold the details, and the links are at the end.

eduAssets manages equipment loans and reservations at a public school in Brazil. Staff can see what is out, who has it, when it is due back and how much is left. The system stops anyone from lending what does not exist, even with several people registering loans at the same time.

| If you are... | Start with |
|---|---|
| School staff or management | Sections 1 to 4 |
| A teacher | Sections 2 and 3 |
| A developer or IT professional | Sections 5 to 13 |
| Curious about how it was made | Sections 14 and 15 |

The screenshots use made-up data.

## 1. What it is and why it exists

I built eduAssets to replace the paper sheets that tracked notebooks, tablets and other equipment. Paper is fine for taking notes, but it does not answer the questions of the day:

| Question | On paper | In eduAssets |
|---|---|---|
| How many notebooks are free right now? | Add up the open lines | A number on screen, updated with every record |
| Who has the equipment? | Look for the line | The Returns list, with the responsible person first |
| Will I have 30 tablets on Thursday at 10:40? | No way to know | Reservation by time, showing the free units |
| Has this unit had problems before? | Whoever was there may remember | A recorded incident |
| Does the shelf match the records? | Recount and compare by hand | Stock count |

The project serves one school. Every rule came from a real need of that place, and I would rather keep it small and reliable than make it generic.

## 2. What you can do

### Lend

![New loan with two items added and the Loan summary beside it](manual/en/03-novo-emprestimo.png)

You choose the equipment, the responsible person and how long it will be used. The due time can be counted in lessons, because that is how a school thinks. If there are not enough units, the system says so before anything is saved and may suggest the next free time.

### Return

![Returns, In progress tab, with a partly returned loan at the top](manual/en/04-devolucoes.png)

A return can be complete or partial. If a unit comes back damaged, the problem is recorded in the same window. A return registered by mistake can be undone.

### Reserve

![Schedules tab with one Expired, one Overdue and one for tomorrow](manual/en/06-agendamentos.png)

A reservation holds units for a future time. On the day, someone confirms the pickup.

### Record problems

An incident can be a note, maintenance or a breakage. The last two take the unit off the shelf until someone resolves it.

### Count the stock

![Stock count with counted models and one difference](manual/en/33-conferencia.png)

Staff count the shelf, and the screen shows only what does not match. An administrator can correct the total right away.

### And also

- **Class times:** the administrator adjusts the lessons of each shift on screen.
- **Export:** lists and a usage report in CSV, Excel or PDF.
- **Notifications:** reservation and return reminders on the teacher's device, and activity alerts for administrators.
- **Activity:** who did what, and when.
- **Appearance and language:** light or dark theme, in Portuguese or English.
- **Mobile:** the same screens work on computers, tablets and phones.

The [User manual](USER_MANUAL.md) walks through every screen.

## 3. Who uses it and what each person sees

| Action | Visitor | Teacher | Operator | Administrator |
|---|---|---|---|---|
| See stock and availability | Yes | Yes | Yes | Yes |
| See loans | Without names | Their own in full, others without names | All | All |
| Lend and reserve | No | In their own name | Yes | Yes |
| Return and confirm pickup | No | Only their own | Yes | Yes |
| Record an incident | No | Yes | Yes | Yes |
| Resolve an incident | No | No | Yes, without write-off | Yes, with write-off |
| Count the stock | No | No | Records | Records and corrects |
| Usage report | No | No | Yes | Yes |
| Records, accounts, class times and activity | No | No | No | Yes |

An operator is the **Editor** level in the system. A teacher is an Editor linked to their own entry in the list of responsible people.

**The server decides on permissions.** The app hides buttons to keep things clear, but the API checks every request. Hidden names never reach the browser: a visitor's response is built only from the allowed fields. A new field in the database therefore cannot show up in public by accident.

## 4. Business rules

### The stock equation

Every unit is in one of these places:

```text
total = on the shelf + on loan + in maintenance + broken
```

**Example.** Out of 20 notebooks, 3 are on loan, 1 is in maintenance and 1 is broken. There should be 15 on the shelf.

### Loans

| Rule | Value |
|---|---|
| Responsible person | Required. The adult who answers for the equipment |
| Requester | Who will use it. Filled in as "Aluno" (student), because the name is not always needed |
| Registering after the pickup | Operators up to 7 days, teachers up to 24 hours, administrators any time |
| Teacher's due time | Up to the last lesson of the day |
| Teacher's limit | 40 units of each model per loan or reservation |
| Correcting or deleting a wrong record | Up to 24 hours. Administrators, any time |

After 24 hours, an operator cannot reduce the quantity of a loan. Removing units from the record without a return would hide equipment that never came back.

### Loan states

These are the names stored in the database: scheduled, open, returned and not picked up.

```text
AGENDADO ──── confirm pickup ────► ABERTO ──── return everything ────► DEVOLVIDO
    │
    └── time passed and nobody came ──► NAO_RETIRADO
```

The system never cancels an expired reservation by itself. Someone may have taken the equipment without confirming, and only a person knows. An administrator resolves it and writes down what happened.

### Reservations

A reservation can be made up to 15 days ahead and last up to 15 days. Pickup is confirmed from 30 minutes before the start until the end of the period. Teachers reserve within a single day and can hold up to 5 future reservations.

To know whether a request fits, the system finds the **highest number of units in use at any moment of the period**.

**Example.** There are 15 tablets.

| Reservation | Time | Units |
|---|---|---|
| A | 08:40 to 09:30 | 10 |
| B | 09:30 to 10:20 | 12 |
| New request | 09:00 to 10:00 | 4 |

A and B do not add up, because A ends when B starts. The peak is 12, 3 are left, and the request for 4 is refused. An overdue loan counts as in use, with no return date.

### Incidents

| Type | Leaves the shelf? | Counts as broken? |
|---|---|---|
| Note | No | No |
| Maintenance | Yes | No |
| Broken | Yes | Yes |

Once resolved, the unit goes back to the shelf. If it cannot be repaired, the administrator writes it off, and it leaves the total.

### Stock counts

If someone lends or returns equipment while staff are counting, the system notices when the count is saved and asks for that model to be counted again.

## 5. How the system is built

There are four parts, in separate repositories:

| Part | Technology | Role |
|---|---|---|
| App | React 19, TypeScript, Vite, Tailwind CSS 4 | The screens |
| API | Node.js 22, Express 5, Prisma 6, Zod | Rules, permissions and writes |
| Database | PostgreSQL 18 | The data and the last safeguards |
| Website and guides | React with pages generated at build time, Markdown | Presentation and documentation |

```text
Person in a browser
   │
   ├── eduassets.tech        website
   ├── docs.eduassets.tech   guides
   └── app.eduassets.tech    app
          │  HTTPS, JSON and a session cookie
          ▼
       api.eduassets.tech    API
          │  encrypted connection
          ▼
       PostgreSQL
```

One idea organizes everything: **the app helps, the API decides, the database guarantees.** The app warns early that stock is short. The API checks again, because the screen may be out of date. The database refuses an impossible number, even if the API has a bug.

### The path of a loan

1. The app checks the fields and works out whether the units fit in the period.
2. It sends the request with a code unique to that attempt.
3. The API identifies the person and checks the permission and the format.
4. If that code was already served, it returns the same answer without saving again. This protects anyone who clicks twice after losing the connection.
5. It opens a transaction, locks the equipment rows and does the math again.
6. It saves the loan, the items, the stock change and the activity record. Either everything is saved or nothing is.
7. The app shows the confirmation, and the other open screens update.

See [Architecture](ARCHITECTURE.md) for the details.

## 6. The app

It is a single page that switches screens without reloading. The code is organized by feature: everything about returns lives in the same folder.

- **Screens stay mounted.** A half-filled form is still there after you check the stock and come back.
- **An error stays contained.** If one screen fails, only that screen shows the message, and the others keep working.
- **Live updates.** Every 30 seconds the app asks the API whether anything changed and reloads only what did. When nobody is using it, it asks less often and then stops.
- **Personal data does not stay on the device.** School computers are shared, so the lists are not stored in the browser. Only preferences and drafts are.
- **It loads only what is needed.** English, Excel and PDF are downloaded when someone uses them. The icon font holds only the icons in the app.

## 7. The API

Each request goes through layers with one responsibility each:

```text
route ──► who? allowed? format? ──► business rule ──► database
```

### Two people and the last tablet

Both transactions ask for the same database row. The second one waits for the first to finish and only then does the math, already seeing that the tablet is gone. One person succeeds and the other gets a clear message.

Equipment is always locked in the same order. Without that, two loans with the same items in different orders could wait for each other forever.

### Lists in memory

For a few minutes, the API keeps the lists that every screen shows, and it drops them on every write. In the automated tests, opening the app takes 16 database queries in the first tab and none in the next ten. This memory is only for display: stock, due times and permissions are always checked in the database.

### Activity record

Every change records who did it, what and when, in the same transaction. If the record fails, the change does not happen either. Names and free text are left out.

The routes are in the [API reference](API_REFERENCE.md).

## 8. The database

The tables fall into four groups:

| Group | Contents |
|---|---|
| Catalog | Categories, equipment, responsible people |
| Movement | Loans, items, incidents |
| Accounts | Users, password recovery, notifications, closed sessions |
| Support | Activity, timetable, stock counts |

The database itself refuses negative quantities, a sum above the total, returning more than was taken, a due time before the start and two users with the same login.

Equipment, responsible people and accounts are deactivated, not deleted, so the history stays readable. Structural changes are versioned and, as a rule, only add: the previous version of the API keeps working with the new database.

The fields are in the [Data model](DATA_MODEL.md).

## 9. Security

- **Passwords** go through bcrypt. Nobody can read them, not even me.
- **The session** lives in a cookie that the page's JavaScript cannot reach, travels only over HTTPS and lasts up to 8 hours.
- **Signing out** ends the session on the server. Changing the password ends the sessions on other devices.
- **Inactivity** ends the session of administrators and teachers.
- **Repeated attempts** to sign in or recover a password are limited.
- **Every request** is validated on the server, with checks on permission and on who owns the record. An automated test calls every route with every role.
- **The browser** only accepts scripts from authorized sources.
- **Dependencies** with known flaws are checked every week.

Found a vulnerability? The contact is in [security.txt](https://eduassets.tech/.well-known/security.txt). Please write there before opening a public report.

## 10. Privacy

I followed the principles of the LGPD, Brazil's data protection law, from the design stage:

| Principle | In practice |
|---|---|
| Store little | I do not ask for ID or phone numbers. The requester is already filled in as "Aluno" (student) |
| Show little | Visitors see no names. Teachers see only their own records in full |
| Keep for a limited time | 12 months after a loan is closed, the requester's name and the notes are erased. The numbers stay for the reports |
| Ask first | Google Analytics loads only after consent |

The responsible person stays identified, because that is part of the school's own records.

## 11. Hosting and operations

| Part | Where |
|---|---|
| App, website and guides | Cloudflare, as static files |
| API | A Docker container on a 1 GB virtual machine |
| Database | Neon, a managed PostgreSQL |

- **Automatic, gated releases.** The API is updated only after the tests pass for that exact version. If the new one does not respond, the previous one comes back by itself.
- **Daily backup**, encrypted before it leaves the server, with an external copy. An extra backup runs before any database change.
- **Monitoring** from inside and outside the server.
- **Made for a small machine.** The database lives elsewhere, the API uses less than 50 MB at rest and has a memory cap.

To install and operate it: [Hosting](Hosting.md), [Deployment](DEPLOYMENT.md) and [Operations and recovery](OPERATIONS_AND_RECOVERY.md).

## 12. Quality

| Type of test | What it catches |
|---|---|
| Unit | Errors in an isolated rule: due times, delays, unit counts |
| Integration | Errors between the API and a real PostgreSQL |
| Browser | Errors along the path a person takes on screen |
| Visual | Changes in appearance that nobody asked for |
| Accessibility | Low contrast and unnamed fields, in both themes |

All unit and integration tests run on every push.

My favorite test draws 120 rounds of simultaneous operations (lend, return, undo, break, repair, count) and checks after each one that the stock equation still holds. It tries combinations I would never think of.

## 13. Design and accessibility

- **Made for people with a queue in front of them.** Little text, values already filled in and the most likely option first.
- **Colors with a job.** Red is an error, orange asks for attention, green is success and blue informs. Text or an icon always comes with the color.
- **A guarded standard.** A test refuses colors and sizes outside the design system.
- **Keyboard and small screens.** There is visible focus, a shortcut to the content and screens tested from 320 px up, with no sideways scrolling.

The accessibility check is automated. I have not yet tested with people who use a screen reader.

## 14. How the project evolved

| When (2026) | What |
|---|---|
| June 25 | First version of the screens, in plain JavaScript |
| July 20 | API and database |
| August 5 to 7 | App converted to TypeScript, by hand |
| October 28 | Version 1.0.0 |
| November 23 | Reservations by time |
| December 16 | Teacher accounts |
| December 22 | App in React, with the assistance of Claude Code |

**About the use of AI.** The idea, the rules and the decisions are mine, and I wrote the first two phases by hand. Claude Code, Anthropic's programming tool, wrote most of the React migration and of the most recent features, following plans I approved and with tests to check the result. It also helped write this document from the code. What goes live is my decision and my responsibility.

The full story is in [From JavaScript to React](EVOLUTION.md), and the changes in each version are in the [Changelog](CHANGELOG_EN.md).

## 15. Technical decisions

| Decision | Alternative | Why I chose it | What I give up |
|---|---|---|---|
| App separate from the API | Everything on one server | The app's files come from a CDN, and the small machine only handles data | Two releases, in the right order |
| PostgreSQL | A document database | Relations, transactions and constraints protect the stock | More care when changing the structure |
| Counting by model | One record per unit | Fast registration at the counter | I do not know which unit is with whom |
| Locking the row in the database | Checking first, saving later | Prevents two loans of the same unit | A short wait when people compete |
| Asking for changes | An always-open connection (WebSocket) | Simpler and lighter | Up to 30 seconds of delay on other screens |
| The API's own memory | Redis | One less piece to maintain | Works with a single process |
| A protected cookie | A token in browser storage | Page scripts cannot reach the session | Needs protection against requests from other sites |
| State in my own modules | Redux | Little data, code already tested | No ready-made inspection tools |

## 16. Known limits

- It counts by model, not by unit. Tracking by number is the next big feature.
- It needs internet to register anything.
- It serves one school.
- It uses one timetable for every weekday, without holidays.
- It has no two-step verification.
- The API runs as a single process.
- One person maintains it.
- I have not yet measured the time saved compared with paper.

What comes next is in the [Roadmap](ROADMAP_EN.md).

## 17. Frequently asked questions

**Do I need an account to see whether equipment is available?**
No. Guest mode shows availability, without names.

**Do I need to install anything?**
No. It runs in the browser. You can install it as an app on your phone, which helps with notifications.

**Does a reservation set the equipment aside on the shelf?**
Not physically. It stops the system from promising the same units to someone else. If an earlier loan runs late, the pickup screen says so.

**Wouldn't a spreadsheet do?**
A spreadsheet stores data, but it does not prevent two loans of the same unit, does not work out reservations by time and shows everything to everyone.

**What if the connection drops halfway through a record?**
Just send it again. The system recognizes the attempt and does not create a second loan.

**Can I use it at another school?**
The code is public, and the API and the website are under the MIT license. The system was designed for one school per installation, so each would need its own hosting and someone to look after it.

**How do I contribute or report an error?**
Open an issue in the matching repository. For security flaws, use the contact in section 9.

## 18. Glossary

| Term | Meaning |
|---|---|
| API | The program that receives requests and applies the rules |
| CDN | A network that delivers files from a point near the person |
| Container | A program packaged with everything it needs to run |
| Cookie | Data that the browser stores and sends back to the server |
| Incident | The record of a problem with a piece of equipment |
| Requester | Who will use the equipment |
| Responsible person | The adult who answers for the loan |
| Transaction | A set of writes that happens in full or not at all |
| Window | The period of a reservation, from start to end |
| Write-off | Removing a unit from the total for good |

## 19. Guides and code

| To | Read |
|---|---|
| Use the system | [User manual](USER_MANUAL.md) |
| Understand the technical design | [Architecture](ARCHITECTURE.md) · [Data model](DATA_MODEL.md) · [API reference](API_REFERENCE.md) |
| Run it on your computer | [Development](DEVELOPMENT.md) |
| Release and operate it | [Deployment](DEPLOYMENT.md) · [Hosting](Hosting.md) · [Operations and recovery](OPERATIONS_AND_RECOVERY.md) |
| Follow the project | [Changelog](CHANGELOG_EN.md) · [Roadmap](ROADMAP_EN.md) · [Evolution](EVOLUTION.md) |

Code: [app](https://github.com/edu-assets/app-eduassets) · [API](https://github.com/edu-assets/api-eduassets) · [website](https://github.com/edu-assets/site-eduAssets) · [guides](https://github.com/edu-assets/docs-eduassets).
