# eduAssets User Manual

## 1. Overview

I created eduAssets to manage school-equipment inventory and loans. The interface covers **Home**, **New loan**, **Returns**, **Dashboard**, **Incidents**, **Records**, **Export**, **Settings** and **My account**.

I took the screenshots in this manual with fictitious data.

The current data model tracks quantities by **category/model**. It does not provide per-serial-number tracking; the **Number** field in Incidents is an identifier you enter when you register the issue.

**Forms and actions:** required fields left empty or filled in an invalid format are highlighted, with the message right below the field (instead of the browser's bubble); the cursor moves to the first field to fix and the message disappears as soon as the field is valid. While an action is processed, its button shows a loading indicator, keeps its size and ignores repeated clicks.

## 2. Access levels and security boundaries

| Role | Operational capabilities | Restricted actions |
| --- | --- | --- |
| **Guest** | View anonymized stock, categories, loan summaries and issue summaries; use searches/exports derived from those views. | Cannot create, update, resolve, return, or delete records. Requester/responsible identities, notes and issue details are omitted/masked. Responsible-party listing, **Records** and **My account** require authentication. |
| **Editor** | Sign in, register loans and schedules, edit items in open loans, correct a loan's details (up to 24 hours after registration), confirm returns (also with a problem) and scheduled pickups, edit and delete schedules, delete in-progress loans registered by mistake (up to 24 hours after registration), create/edit/resolve **Incidents** records, count the stock, and change the account's own password. | Cannot use **Records** (including the **Activity** log), provision/revoke RFID, delete issues, write off equipment, or resolve expired schedules. Can backdate a pickup by at most 7 days. |
| **Administrator** | Everything an Editor can do, plus **Records**, the class times, correcting the total in a stock count, the **Activity** log, user and RFID-card management, writing off equipment, correcting details at any time, deleting **Incidents** records, deleting in-progress loans at any time, and resolving expired schedules (section 5). | Still subject to stock, format, and required-field validation. |
| **Teacher** (Editor linked to a responsible party) | Register loans and schedules in their own name, choose how long to keep the equipment in lessons (**Return by**), extend the time, return, edit and delete their own loans, record incidents, and get reminders. | Cannot pick another responsible party or requester, and has reservation limits (section 4). Other people's loans and incidents appear without names and without actions. Cannot resolve incidents or use **Records**. |

> **Important:** menus, indicators, and UI guards improve usability, but **they are not the security control**. The backend is the security boundary: it requires authentication/JWTs and enforces permissions on its routes. Do not treat a hidden button as proof of authorization.

### Teacher account

A teacher account is an **Editor** user linked to a **Responsible Party** record (the **Linked teacher** field under **Records → Users**, section 8). With it, the teacher picks up equipment on their own, without anyone else registering the loan:

- **New loan** shows only **Date and time**, the items, **Return by** and the **Note**. The responsible party and the requester are always the teacher; the server enforces this even when the request comes from somewhere else.
- **Return by** counts the time in lessons, using the school timetable (section 4).
- In **Returns**, other people's loans and schedules appear as **In use** or **Reserved**, with **Not visible** in place of the names, without actions and without overdue marks. The teacher's own loans have every Editor action, plus **Extend time** (section 5).
- In **Incidents**, the teacher records problems and edits only the ones they recorded; resolving and putting the unit back in stock stay with the staff.

### Log in and Guest Mode

![Entry screen with login, password and Continue as guest](manual/en/01-entrada.png)

1. On the entry screen, enter **E-mail or username** and **Password**; for limited read-only access, choose **Continue as guest**. Switch the language at the top right, with **PT** or **EN**.
2. Click **Sign in**. After sign-in, the user menu shows the account avatar, name and role (each user always gets the same avatar; Guest Mode shows the guest avatar). In Guest Mode, the menu footer shows **Guest** and **Read-only** with a **Sign in** button (on phones, **Sign in** sits at the top of the screen); **New loan** shows the notice "Sign in to save changes." and unavailable actions are announced as such.
3. To end the session, open the user menu and click **Log out**. The session ends on this device, its notification subscription is removed (if any) and the login screen returns. To end it everywhere, use **Sign out of all devices** under **My account** (section 12).

**Privacy and cookies:** the entry screen links to the **Terms of use** and the **Privacy policy**, which explains which data eduAssets processes, who it is shared with, how long it is kept and how to exercise your rights. On the first visit, a card in the bottom-right corner asks whether you accept **statistics cookies** (Google Analytics); choose **Accept** or **Decline**. Without consent, nothing from Google is loaded and the system works normally. To change your choice, open the Privacy Policy and click **Cookie preferences**.

**Password recovery:** if you forgot your password and your login is an email address, click **Forgot my password** on the entry screen, enter the email and select **Send link**. For security, the same message is shown whether or not the account exists. The email comes from `nao-responda@eduassets.tech` with the subject **Reset your eduAssets password** (check the spam folder if it does not arrive within a few minutes) and contains a **Set a new password** button, the full link and the request details; the link is valid for 30 minutes and a single use, and only the most recent request is valid. On the screen opened by the link, fill in **New password** and **Confirm new password** (12+ characters with uppercase, lowercase, number and symbol) and click **Save new password**: every open session of the account is ended and you sign in with the new password. If you did not request the reset, ignore the email: your current password keeps working. If the link is not shown on the entry screen (installation without email configured) or your login is not an email address, ask an **Administrator** to reset it in **Records → Users** (section 8).

The browser uses cookie-only sessions with an `HttpOnly` cookie and a JWT lifetime of up to 8 hours; page JavaScript cannot read that cookie. On production HTTPS, the cookie is also `Secure`. If the API cannot confirm cookie support, login fails closed without a Bearer fallback or a JWT written to `localStorage`. **Administrator** sessions expire after 30 minutes of inactivity and **teacher** sessions after 60 minutes; 2 minutes before, a warning with a countdown offers **Stay signed in** or **Sign out now**. Activity in one tab counts for all open tabs. After expiry you return to the login screen and, after signing in again, to the panel you were on. Other **Editor** sessions do not expire by default; Editors can turn on an optional limit in **Settings → Session** (section 10). Backend activity state is process-local and assumes a single instance; horizontal scaling requires shared state.

**Panel addresses:** each panel has its own address (for example, `#app/devolucoes` or `#app/dashboard/historico`). Reloading keeps the panel open, the browser back and forward buttons work and the tab title shows the current panel. Administrator-only panels (such as **Records**) redirect users without access. After an explicit **Sign out**, the next user starts at **Home** and other tabs are signed out too.

**Security note:** **Log out** ends only this device's session; **Sign out of all devices** (section 12) ends the others. A password change also revokes the other sessions while keeping this browser signed in. When the password or the login email changes, the account gets a short email notice. If the API is unavailable during logout, the browser records the logout as pending: the session is not restored when the app is reopened, and server-side revocation is retried when connectivity returns. Use trusted devices and contact the installation administrator if you suspect the account was exposed. The current browser app has no Bearer fallback.

### RFID (optional)

RFID is an alternative login path, not a system requirement or a replacement for password login.

1. An **Administrator** opens **Records → Users**, opens the account's **⋯** menu and chooses **Access card** (the RFID card).
2. On the **Access card** screen (opened in place of the **Records** list, with **Back**), use **Generate token and link card**. The backend sends the credential to the bridge for writing and returns confirmation only; the API response does not expose the RFID token.
3. With the bridge and reader ready, follow the README procedure and tap the card within the next 30 seconds to write it.
4. Once linked, the screen shows **Card linked**. **Generate new token** replaces the current token; **Revoke card** invalidates that card for automatic login.
5. For browser-side tap login, the installation must also enable the RFID listener. While in Guest Mode, tap the card; the bridge sends a one-time code that the browser exchanges for an `HttpOnly` session cookie, without receiving a raw JWT.

The flow works only when configuration, networking, the local bridge, dependencies, and compatible hardware are correct. The backend requires loopback communication for `/auth/rfid` and `/ws/rfid`; a Raspberry Pi on the same LAN is not automatically sufficient. If it fails, use **Log in** with **E-mail or username** and **Password**.

## 3. Home

On **Home**, the **New loan** button at the top opens the loan form. **Quick actions** leads to **New loan**, **Returns**, **Dashboard**, and **Incidents** (on phones, in a 2×2 grid).

![Home with Quick actions and the four Operations now cards](manual/en/02-inicio.png)

**Operations now:** four cards; each one opens the related panel.

- **Open:** loans not yet returned, with **Oldest** (time of the oldest loan) and **Scheduled today** (today's schedules that have not expired). When a schedule's window ended without a pickup, **Expired schedules** also appears, in orange: these are pending items for an administrator to resolve in **Returns → Schedules** (section 5). Schedules are not counted in the main number. Opens **Returns**.
- **Available:** available units out of the total, with **On loan now**. Equipment deactivated in **Records** is not counted. Opens the **Dashboard**.
- **Incidents:** open incidents, split into **Broken**, **In maintenance**, and **Notes**. Opens **Incidents**.
- **Stock:** models on alert (**Out of stock** or with few units available), using the same rules as the **Dashboard**; shows **All good** when there are none. Opens the **Dashboard**.

Numbers in red mean broken units or missing stock; in orange, something that needs attention. **Updated at** shows when the numbers were last refreshed; they follow the automatic updates below.

**Automatic updates:** the screen refreshes itself while it is open (every 30 seconds when there are changes, with longer intervals, up to 5 minutes, when nothing changes), as soon as you return to the app or tab and, for administrators, when a notification arrives. After 10 minutes without use (no mouse, keyboard or touch), updates pause to save resources and resume as soon as you interact with the screen. There is no need to reload the page.

## 4. New loan

The sidebar item is **Lend**; the panel title is **New loan**. It requires an **Editor** or **Administrator** session; guests see the notice "Sign in to save changes." before the form.

![New loan with two items added and the Loan summary beside it](manual/en/03-novo-emprestimo.png)

1. Under **Loan details**, select the **Responsible** person and check the **Requester** (it starts as **Aluno**, the default for a student; replace it with the student's name if you know it; for signed-in users the field suggests names already used).
2. Check **Date and time** (the start of the pickup). It is filled automatically; click it to choose a different date or time when needed.
3. Under **Loan items**, choose **Equipment**, enter **Qty.**, and click **Add**. Repeat for each model; items appear under **Added items** as compact chips with the equipment icon and only the model name on one line (the category appears on hover and for screen readers).
4. Optionally fill in **Note**.

The **Loan summary**, beside the form (on phones, with the register button fixed at the bottom of the screen), shows what is already filled in; anything still missing appears in orange with an icon (for example, **Not chosen yet** for the responsible person).
5. Click **Register loan** (or Ctrl+Enter). When **Date and time** is in the future, the button reads **Schedule**.

**Shortcuts:** **/** jumps to the search of the open screen (on a computer the search field shows the **/** key); Ctrl+Enter registers the loan (reminder below the button). The full list is in **Help › Keyboard shortcuts**. **Add** is enabled only after choosing the equipment, and Enter also adds.

**Schedules:** a pickup more than 5 minutes in the future becomes a **schedule** (status **Scheduled**), up to 15 days ahead. When you submit a future date, the scheduling window **Would you like to schedule the use of this equipment?** opens, with a notice that the equipment will be reserved and the fields **Schedule start** (the chosen date) and **Expected return** (start plus 1 hour, after the start, window of up to 15 days). **Schedule** confirms; **Cancel** returns to the form without saving anything. Immediate loans do not ask for an expected return: the system uses the end of the current day. On a teacher account, the expected return comes from **Return by** (see below).

**No units available now:** if the request does not fit the stock available right now, but fits the model's total capacity, the same scheduling window opens with the title **The requested number of equipment is not available. Would you like to make a schedule?**, already prefilled with the next free time slot in **Schedule start**. Above total capacity, the usual insufficient-stock error appears.

Equipment deactivated in **Records** does not appear in the list. In the **Equipment** list each model shows "(N available)" at this moment; a model is disabled only when its whole capacity is already in use. **Qty.** can go up to the model's capacity (total, minus broken units and open maintenance); when it exceeds what is free right now, an inline warning "only X available now" appears in the field. **Note** has a character counter (0/250).

At least one item is required. The UI and backend check availability in a transaction; if the quantity does not fit the requested window, the record is not created. When an immediate pickup succeeds, available quantity is reduced.

**Reservations by time window:** each schedule reserves units between the pickup and the expected return. Schedules that do not overlap share the same units: with 20 notebooks, 15 reserved from 10:30 to 11:20 and another 15 from 14:00 to 15:00 fit together. Open loans occupy units until their expected return; overdue loans, or older loans without an expected return, keep occupying units until they are returned. Reserved units cannot be lent immediately to someone else. A schedule does not change the **Available** stock counter; only confirming the pickup does.

While **Date and time** is untouched, the field follows the server clock and the record uses the server time at the moment of saving. If you change the field, your chosen time is kept. Dates more than 5 minutes in the future become schedules, as long as they fall within the 15-day limit.

### Loans from a teacher account

On a teacher account, **Responsible** and **Requester** are not shown: the loan is registered in the teacher's name. In their place, **Return by** asks until when the equipment will be used:

![New loan on a teacher account, with Return by set to 2 lessons and the Loan summary](manual/en/16-professor-emprestimo.png)

- **1 lesson**, **2 lessons** (default) or **3 lessons**: each button shows the return time ("until 15:30"). The count follows the shift's lessons from the pickup: the lesson in progress is the first one, and the break does not count as a lesson.
- **Other time**: opens the calendar to pick the time. The limit is the last lesson of the day of the loan or reservation.
- When the shift does not have enough lessons left, the options that do not fit are disabled; with no lessons left in the day, the form says "No lessons left today: choose another time."

The **Loan summary** shows the chosen return. With **Date and time** in the future, the loan becomes a schedule and the lessons count from the chosen start. The timetable (initially morning 07:00–12:20, afternoon 13:00–18:20 and evening 19:00–22:40, with their breaks) is the one the Administrator keeps under **Records → Class times** (section 8). Lessons follow the school's time zone, even on a device set to another one.

### Teacher reservation limits

- A reservation starts and ends on the same school day.
- At most 5 future reservations per account.
- At most 40 units of each model at a time. This also applies to a loan picked up right away and to editing its items.

Need more? Ask the staff.

## 5. Returns

1. Open **Returns**. The screen has two tabs, each with its own count: **In progress** (open loans) and **Schedules** (see the subsection below).
![Returns, In progress tab, with a partial return at the top](manual/en/04-devolucoes.png)

2. On the **In progress** tab, click a row/card to open **Loan details**. Review **Responsible**, **Requester**, items, and any note.
3. To correct items before returning, use **Edit items** (the pencil next to **Items on loan**). Select **Equipment**, enter **Quantity**, click **Add**, remove items when necessary, and finish with **Save changes**. At least one item must remain. More than 24 hours after registration, only an Administrator can lower quantities; everyone else uses a partial return.
4. Click **Return** in the list or **Confirm return** in the detail panel.
5. Review the **Confirm return** window, adjust **Items returned** if only part came back, and click **Confirm return**; **Cancel** closes it without completing the return.

![Loan details open beside the list, with the items and the Confirm return, Extend time, Return with a problem and Delete loan buttons](manual/en/05-detalhe-emprestimo.png)

Each loan card has a **Details** button (also keyboard accessible). Signed-in users see in **Details** who registered and who returned the loan. Use the search box (requester, responsible, equipment and who registered it) and the sort control, two buttons **Oldest** / **Newest**, to find a loan. On mobile, the search field ("Search requester, equipment…") takes the full width. With no results the screen says "No results for x" and offers **Clear search** or **Clear filters**.

**Return several at once:** tick the box next to each loan's **Return** button. A bar shows how many are selected, with **Clear selection** and **Return selected**; after you confirm, everything still pending on those loans goes back to stock.

Items become available again after confirmation. **Return date and time** is filled automatically and can be edited; on confirmation the UI sends the selected offset-aware ISO timestamp, which the backend validates and persists. Older clients that omit the field continue to use server-current time.

If **Return date and time** is untouched, the record uses the server time at the moment of confirmation. A return cannot be earlier than the loan's checkout, and dates more than 5 minutes in the future are not accepted.

### Other people's loans and Extend time

On a teacher account, the list shows all equipment in use, but only the teacher's own loans have names and actions. Other people's loans show **Not visible** in place of the names and the state **In use** (or **Reserved**, on the **Schedules** tab), without buttons. The teacher sees what is taken without seeing who took it.

![Returns on a teacher account: someone else's loan as Not visible and In use, and the details of the teacher's own loan with Extend time](manual/en/17-professor-devolucoes.png)

In **Loan details**, the "return by" line shows the expected return. **Extend time** opens a dialog with **+1 lesson**, **+2 lessons**, **+3 lessons** and **Other time**, counted from the current deadline; **Extend** confirms. The button appears for whoever can change the loan (teachers on their own loans; staff on all of them).

![Extend time dialog with the lesson options counted from the expected return](manual/en/18-estender-prazo.png)

The system refuses an extension when the new time runs into a reservation of the same equipment ("Can't extend to that time: these items are reserved.") and, on a teacher account, when it goes past the last lesson of the day ("The return must be by the last lesson of the day."). Only loans in progress can be extended.

### Deleting a loan registered by mistake

In the **Loan details** panel, **Delete loan** removes an in-progress loan that was registered by mistake. Its units go back to the **Available** count and the loan leaves the history. If the equipment came back, use **Return**: a return keeps the history.

- **Editor:** up to 24 hours after registration (or after pickup, for a picked-up schedule). After that, the button is not shown.
- **Administrator:** at any time.

Loans that were already returned cannot be deleted.

### Schedules

On the **Schedules** tab, the sort becomes **Soonest first** / **Latest first**. Each row shows the responsible person, the items and, under **When**, the day (**Today** or the date) and the scheduled window. Below the time, a badge shows the situation:

- **No badge:** the pickup has not started yet. While it cannot be confirmed, the row reads **Pickup available from** and the time.
- **Overdue** (red): the start time has passed and the pickup has not been confirmed, but the window is still open.
- **Expired** (orange): the window ended without a confirmed pickup. The system never closes a schedule on its own, because the equipment may have left without a confirmation; it stays as a pending item until an administrator resolves it. The units of an expired schedule are not held.

![Schedules tab with one Expired, one Overdue and one schedule for tomorrow](manual/en/06-agendamentos.png)

Actions (the row's main button; the others in the **⋯** menu):

1. **Confirm pickup:** enabled from 30 minutes before the start until the end of the window. It records the actual pickup time; the history shows, for example, "Scheduled for 10:30 · Picked up at 10:50". The schedule becomes an open loan and its units leave the **Available** counter. If some units have not been returned yet, the confirmation fails and the message lists the pending loans. An early pickup is also refused when another reservation uses those units before your start time.
2. **Resolve** (**Administrator** only, expired schedules): opens **Resolve expired schedule**. Choose what happened and write the **Note** (required, 5 to 500 characters):
   - **Not picked up:** nobody took the equipment. The schedule is closed with the **Not picked up** status and stays in the history, with the note.
   - **Picked up without confirmation:** the equipment left. Enter the **Real pickup time** (from 30 minutes before the start up to now); the schedule becomes an open loan from that time and the units leave **Available**. If some unit has not come back from another loan yet, the system refuses and lists the pending loans.

   For Editors, **Resolve** is shown disabled, with the notice "Only administrators can resolve expired schedules."

   ![Resolve expired schedule window with Not picked up chosen and the note filled in](manual/en/07-resolver-expirado.png)
3. **Delete schedule** (**⋯** menu): only for a schedule registered by mistake; it removes the record permanently. When the person did not come, use **Resolve → Not picked up**, which keeps the record. A **Not picked up** schedule cannot be deleted.

A schedule cannot be returned; its pickup must be confirmed first. To change the time or the items, use **Edit schedule** (below).

### Editing a loan or a schedule

**Edit details** (the pencil next to **Responsible**, in the details) corrects **Responsible**, **Requester** and **Note** without deleting the record. Editors have 24 hours after registration; Administrators, any time. On a teacher account the button works only on the teacher's own loans and changes just the note (**Edit note**).

![Edit details window with Responsible, Requester and Note](manual/en/20-editar-dados.png)

**Edit schedule** (in the details of a schedule that has not expired) changes **Schedule start**, **Expected return**, the quantities and the items (**Add equipment**). Each item shows how many are free at that time, for example "19 of 57 free". Click **Save changes**. The reservation keeps its place: availability is checked without counting the reservation itself.

![Edit schedule window with the times, the items and the free units](manual/en/21-editar-agendamento.png)

### Returning with a problem

When equipment comes back damaged, the return and the issue are recorded together.

1. In the loan details, click **Return with a problem** (or, inside the return window, **Report a problem**).
2. Under **Unit with a problem**, choose **Equipment**, **Number** (optional), **Type**, **Issue** and **Description**.
3. For more than one unit, click **Another unit with a problem**.
4. Click **Confirm return**.

Units with a problem stay out of stock until the issue is resolved (section 7), and the issue shows who had the equipment. While it is open, the return cannot be undone.

![Confirm return window with a unit with a problem filled in](manual/en/22-devolver-problema.png)

### Backdated pickups

A pickup can be registered with a past date: up to 24 hours for a teacher, 7 days for an Editor, and without limit for an Administrator.

## 6. Dashboard

The **Dashboard** shows **Total**, **Available**, **On Loan**, **In maintenance**, and **Broken** summary cards, without percentage text. On phones the cards are narrower: **Total** sits on its own row and the others in a 2×2 grid.

![Dashboard, Stock tab, with one model out of stock and one deactivated](manual/en/08-dashboard-estoque.png)

- In **Stock**, review per model the **Total**, **Available**, **On Loan**, **In maintenance** and **Broken** columns (on phones, as a grid inside each card); the **Out of stock** badge appears when no unit is available and **Low stock** when 10% or less of the total (at least 1 unit) is available. Deactivated equipment is dimmed, with the **Deactivated** badge, and is not counted in the cards. Click a row for the category's read-only details.
- In **History**, review loan dates, items, and status. Schedules appear with the **Scheduled** badge; those past their window without a pickup appear as **Expired** (orange), and those resolved as not picked up as **Not picked up**. The detail shows the scheduled and actual pickup times, the expected return and, when there is one, the resolution note. Guest Mode masks/unavailable requester/responsible identities and notes; authenticated users see fields permitted by their authorization. Signed-in users also see authorship (who registered and who returned); Guests never receive this data. Records that existed before authorship was recorded show no authorship line (instead of "Registered by —"). Stock details show who created and changed the equipment. On phones the History cards have a clearer hierarchy (title, status and details separated, like the **Stock** cards). On first load the Dashboard shows loading skeletons and "—" counters; if loading fails, an in-panel error with **Try again** appears. Click **Details** when available.
![Dashboard, History tab, with the status and period filters](manual/en/09-dashboard-historico.png)

- **Shortcuts:** in a record's details, the **↑** and **↓** arrows move to the previous or next record, and **/** jumps to the search.
- Use **Search by information...**. In **Stock**, it searches the category; in **History**, it searches number, requester, and responsible party.
- **History filters:** History loads 50 loans at a time; use **Load more** and follow **Showing N loans** (guests too). The status chips (**All**, **Open**, **Scheduled**, **Returned**, **Not picked up**) and period chips (**Today**, **7 days**, **This month**, **All time**) combine with search, which for signed-in users runs on the server over the whole history. **Clear filters** returns to the full view.
- In **Stock**, **Export** immediately downloads a CSV of the current stock. In **History**, **Export** takes you to the **Export** panel for more options.

### Stock count

The **Stock count** tab compares what the system says with what is on the shelf. Editors and Administrators see it; teachers and guests do not.

1. Click **Count stock**. Pick a category or keep **All categories**.
2. Count only what is on the shelf and type the number for each model. When it matches **In the system**, use the check button next to it. Under the name, the screen shows how many units are on loan, under repair or broken, to help explain a difference.
3. Click **Review**. The screen lists only the differences ("2 missing", "1 extra").
4. An Administrator can tick **Correct the total** on each difference; without it, the difference is only recorded. An Editor records without correcting.
5. Click **Save count**.

![Stock count with counted models and one difference](manual/en/33-conferencia.png)

- You do not have to count everything at once: **Continue later** keeps the count on this device.
- If someone lends or returns items during the count, the model shows "The stock changed. Count it again.", and nothing is saved until you count that model again.
- A correction respects the reservations already made: a total that cannot serve them is refused, with the model's name.
- Previous counts stay in the same tab, with date, author and differences, and can be exported (section 9).

Displayed stock is derived from open loans and maintenance/broken issues; schedules only count once their pickup is confirmed. Check **Incidents** before interpreting a count affected by an issue.

## 7. Incidents

**Incidents** separates records into **Observation**, **Maintenance**, **Broken**, and **Resolved** tabs. Summary cards show open records. The record cards separate title, status and details, like the **Stock** cards. Signed-in users see who created, changed and resolved each record. **Learn more** opens this manual. If loading fails, the panel shows an error with **Try again**.

![Incidents, Note tab, with the open records](manual/en/10-ocorrencias.png)

### Create or edit a record

1. Click **Register incident** and choose **Observation**, **Maintenance**, or **Broken**.
2. In the form, select **Category** and **Model**, enter **Number**, choose the **Issue**, and optionally fill in **Description**; an empty description is stored as “—”. Available issue choices include **Screen**, **Audio**, **Battery**, **Cable**, **Touchscreen**, **Keyboard**, **Button**, **Casing**, and **Other**.
3. Click **Save**. For an existing row, select it, click **Edit**, change the fields, and save. Required fields show the error inline, and save, resolve and delete ignore double clicks.

Choosing the **Model** fills in the **Category**, and the **Number** field suggests numbers already recorded for that model. Clicking a row opens its menu (**Resolve**, **Edit**, **Delete**). A problem found at return time is recorded in the return itself, with **Return with a problem** (section 5).

The **Incidents** tabs and menus work with the keyboard: arrows and Home/End to navigate and Esc to close.

The same **Number** cannot have two open **Maintenance** or **Broken** issues for one model, and deactivated equipment cannot receive them. When editing a record, the **Type** field lets you change, for example, an Observation into Maintenance. An issue opened at return time shows **Came back from** and the name of who had the equipment.

**Observation** is a note and does not change stock. **Maintenance** removes the affected quantity from available stock until resolution. **Broken** also removes it from available stock and increments the broken count. Registering a **Maintenance** or **Broken** issue never fails because of schedules: if the affected units are needed by future schedules, the system shows a warning listing the schedules that no longer fit.

### Resolve and delete

1. Select an issue in **Maintenance** or **Broken** and click **Resolve**.
2. An **Administrator** chooses what happened: **Fixed** (the unit becomes available again) or **Write off** (beyond repair: the unit leaves the total stock). For **Editors**, the issue is always resolved as fixed. Fill in **Measures taken** and click **Confirm resolution** (or **Write off**). The record moves to **Resolved**; a written-off one shows the **Written off** badge.

   To resolve several at once, tick the box on each row and use **Resolve selected** in the bar that appears; the **Measures taken** apply to all of them.
3. To permanently remove an issue, open the row's menu, click **Delete**, and confirm. This is irreversible and restricted to **Administrator**.

![Resolve record window with Write off chosen](manual/en/23-resolver-baixa.png)

Creating, editing, and resolving require authentication (**Editor** or **Administrator**). The backend enforces these rules too; the UI must not be used as a security mechanism.

## 8. Records (Administrator)

**Records** is administrative. The screen has six tabs, **Equipment**, **Responsible Parties**, **Users**, **Categories**, **Class times**, and **Activity**, and each has its own address (for example, `#app/cadastros/categorias`). The first four show the search, the **New …** button and the list. Each row has **Edit** and **Deactivate** (or **Reactivate**) on the right; rarer actions sit in the **⋯** menu. Deactivated items are dimmed, with the **Deactivated** badge (or **Inactive**, for people). Nothing is deleted: deactivating keeps the history.

![Records, Equipment tab, with Edit and Deactivate on each row and one deactivated model](manual/en/11-cadastros-equipamentos.png)

**Edit** and **New …** open the form in place of the list, with **Back**, a title and the record name; **Save** stays fixed at the bottom (above the phone keyboard). **Back**, Esc or saving return to the list, keeping the search and scroll position. Each row shows the icon or avatar, the name with its badges, a secondary line (category and availability, role, or email) and authorship (**Created by**, **Registered by**, **Updated by**, only when an author is recorded). The list does not scroll sideways on phones.

- **Equipment:** **Category**, **Model**, and **Quantity**. **Edit** changes the **Model** (the name) and the **New total**. The total cannot go below the units in use, nor leave future schedules without enough units. The name cannot repeat another model's in the same category (ignoring upper/lower case and spaces). The new name also shows on past loans, which is meant for fixing a typo; if the model was replaced by another, register a new one and deactivate the old one.

  ![Edit equipment with the Model and New total fields](manual/en/12-editar-equipamento.png)

  **Deactivate** removes the model from **New loan**, from schedules and from the **Dashboard** and **Home** totals; the history stays the same and **Reactivate** brings it back. Deactivation is refused while units are on loan or scheduled (including expired schedules not yet resolved) or while **Maintenance** or **Broken** incidents are open.
- **Responsible Parties:** **Name** and **Role**. A name cannot repeat another person's. They can be edited, deactivated and reactivated; inactive people do not appear in **New loan**, but older loans stay in the history. The system refuses to deactivate someone with a pending loan or schedule, and warns when the person still has an active account.
- **Users:** **Name**, **E-mail or username**, **Password (optional)**, and **Access level** (**Administrator** or **Editor**). With the password left blank, the person gets an email invitation (see the subsection below). Name, access level and login can be edited, and the user can be deactivated or reactivated (with confirmation); deactivated users show an **Inactive** badge, and logins that are not valid emails show the orange **No e-mail** badge (without an email, password recovery does not work). **Resend invitation**, **Reset password** and **Access card** sit in the row's **⋯** menu; the **Card linked** badge appears when there is a card. You cannot deactivate or demote your own account, nor remove the last active administrator.

  **Linked teacher** turns the user into a teacher account (section 2): choose the teacher's **Responsible Party** record, with the **Editor** **Access level**. **None (staff account)** keeps a regular account. Each responsible party is linked to one account only, and the system refuses the combination with **Administrator** ("A teacher account must have the Editor level."). In the list, the account shows the **Teacher** badge.

  ![Edit user with the Editor level and the Linked teacher field filled in](manual/en/19-usuario-professor.png)
- **Categories:** **Category name**, with the icon of that category's equipment. **Edit** renames it (the name cannot repeat another's, ignoring case and spaces). **Deactivate** removes the category from the **Category** field when registering equipment and is only possible when it has no active equipment.

In a user's **⋯** menu, **Access card** opens the linking screen. After linking, use **Generate new token** (replaces the current one), **Copy token** when available, or **Revoke card**. Treat the token as sensitive; do not publish it or include it in reports.

### Email invitation and teacher list

When a user is created without a password, eduAssets sends an invitation to the email. The person opens the link and creates their own password; the link is valid for 7 days and stops working if the account is deactivated. Meanwhile the list shows **Invitation pending**, and the **⋯** menu offers **Resend invitation**. Invitations need email configured on the installation; without it, type a password.

![New user with the Password (optional) field blank](manual/en/25-novo-usuario.png)

![Users tab with a pending invitation and the menu with Resend invitation](manual/en/24-usuarios-convite.png)

To create several teacher accounts at once:

1. On the **Users** tab, click **Add a list of teachers**.
2. Type one teacher per line, with name and email (you can paste from a spreadsheet; up to 60 at a time).
3. Click **Create accounts and invite**.
4. Check the result. If a line failed, click **Fix the ones left out**, adjust and send again.

Each line creates the **Responsible Party** record, the teacher account and the invitation.

![Add a list of teachers with three lines filled in](manual/en/26-lista-professores.png)

![List result: two accounts created and one refused, with the Fix the ones left out button](manual/en/27-lista-resultado.png)

### Class times

The **Class times** tab holds the start and end of each lesson, per shift. These times define the **1 lesson**, **2 lessons** and **3 lessons** buttons of teacher accounts, the end-of-day limit and the time of the end-of-shift summary.

![Records, Class times tab, with the morning, afternoon and evening lessons](manual/en/32-horarios.png)

- Type only the digits: `0750` becomes `07:50`. A break is the gap between the end of one lesson and the start of the next.
- Use **Add lesson** or the **X** on the row to change how many there are (up to 12 per shift), and the switch next to the name to turn a shift off. At least one shift stays on.
- **Save class times** applies to new loans. Existing ones keep their return time. If a teacher reservation would end after the new last lesson, the screen says how many there are and asks for confirmation; none is cancelled.
- **Restore default times** brings back the original times; you still have to save.

The timetable is the same from Monday to Friday. Only Administrators see the tab, and every change is recorded in **Activity**.

### Activity

The **Activity** tab shows who did what and when, newest first: loans, returns, issues, records, stock counts, class times and sign-ins, with what changed (quantities, dates and status). Typed text, such as notes, is not stored in this log. Filter by **Type**, **Done by** and **Period**, and use **Load more**. Only Administrators see the tab.

![Records, Activity tab, with the Type, Done by and Period filters](manual/en/28-atividade.png)

**Reset password**, in each user's **⋯** menu, opens the screen to set a temporary password. Fill in **New password** and **Confirm new password**: at least 12 characters with an uppercase letter, a lowercase letter, a number and a symbol are required (72 bytes maximum). On confirmation, all of the user's open sessions are ended, the account gets an email notice and the action is recorded in the audit log. Hand over the temporary password through a secure channel and ask the user to change it under **My account**. For your own account, use **My account**.

**Records** lists have search and, for signed-in users, show who created each record.

## 9. Export

Open **Export** and choose one of the cards:

![Export with Data type, Period, Format and the Export summary](manual/en/13-exportar.png)

| UI data type | Confirmed workflow |
| --- | --- |
| **Loans and returns** | Set **Start date** and **End date**; the current month is selected by default. The period filters records by the loan checkout date, and the export includes every loan in the period, even if there are more than 50. |
| **Equipment** | The report reflects the current inventory. Use **Select all** or choose equipment individually; at least one must be selected. |
| **Stock counts** | Set **Start date** and **End date**. Each row has the date, who counted, the model, the expected and counted quantities, the difference, and the total before and after a correction. Shown to Editors and Administrators. |
| **Usage report** | Summary of a period (see the subsection below). Shown to Editors and Administrators, not to teachers or guests. |

Then:

1. Under **Export format**, choose **CSV**, **Excel**, or **PDF**.
2. Optionally add a note in **Note**; it appears in the report.
3. Review **Export summary** and click **Export data**.

When signed in, exports include **Registered by** and **Returned by** (loans) and **Created by** (occurrences).

The **Loans and returns** export includes the **Scheduled for** and **Expected return** columns. Titles, columns and status follow the language of the screen.

Confirmed formats are `.csv`, `.xlsx` (Excel), and `.pdf`. CSV and Excel contain the main table and, when applicable, issue sections; PDF produces the equivalent report. If no record matches the filters, the application refuses the export instead of creating an empty file.

### Usage report

Choose **Usage report**, set **Start date** and **End date** (up to one year) and the **Excel** or **PDF** format; then click **Export data**. The file has the totals (loans, units, late returns, not picked up, average duration), issues and write-offs, and use by model, by person in charge and by hour. It helps justify purchases and maintenance. With no loans in the period, no file is generated.

![Export with Usage report chosen](manual/en/29-relatorio-uso.png)

## 10. Settings

In **Settings**:

![Settings with Appearance, Language and Notifications](manual/en/14-configuracoes.png)

- **Appearance → Theme:** choose **Light**, **Dark**, or **System**.
- **Language:** choose **Português** or **English**; the interface switches immediately.
- **Notifications:** per-device activation, for administrators and teachers (see the subsection below).

Theme and language apply immediately and are saved as preferences in this browser; there is no save button.

### Session (Editors)

In **Settings → Session**, an Editor can turn on **Sign out after inactivity** and choose the idle time (15, 30 or 60 minutes). It is off by default, applies to this browser only and, before signing out, a warning lets you **Stay signed in**. For Administrators (30 minutes) and teachers (60 minutes) the limit always applies; a teacher can choose a shorter time.

### Push notifications

Administrators and teachers can receive system notifications, on the computer or the phone, even with the app closed. **Editor** accounts that are not teacher accounts do not get them. Each device is turned on separately.

**Administrators** are told when someone else registers a **loan**, a **schedule**, a **return** or an **Issue** (schedules follow the **loans** preference), and get the **Shift summary**: at the end of each shift, Monday to Friday, what is still in use or overdue (only when something is out).

**Teachers** get **Schedule and return reminders** for their own loans: 15 minutes before a reservation starts, 10 minutes before the time to return, and when the return is overdue.

![Teacher settings with the Schedule and return reminders switch](manual/en/30-professor-lembretes.png)

To enable it:

1. Click **Turn on notifications** in the banner at the top of the app or, in **Settings**, on the **Notifications** card, **Turn on notifications on this device**. **Not now** hides the banner for 7 days on that device.
2. When the browser asks, click **Allow**.
3. Click **Send test notification** to confirm that it arrives.
4. Use the switches to choose what reaches this device. An administrator has loans, returns, issues and **Shift summary**; a teacher has **Schedule and return reminders**. They apply immediately.

To turn it off on this device, click **Turn off on this device**.

- **Android:** Chrome works directly.
- **iPhone and iPad:** require iOS 16.4 or later and the app installed on the home screen. In Safari, tap **Share → Add to Home Screen**, open the app from its icon, sign in to your account and then enable notifications.
- **Permission prompt does not appear:** click the icon next to the site address (crossed-out bell, padlock or site settings) › **Notifications** › **Allow**. The app finishes the activation by itself, provided you asked for it in this session or the banner is showing. If you allow the permission after the prompt disappeared, the activation finishes on its own and the banner goes away.
- **Activation error messages:** only one activation runs at a time (also across tabs and the installed app) and a transient failure is retried once automatically. If the message says the browser's notification service did not respond, check your connection and try again in a moment. If it says the browser rejected the server's notification key, try again and, if it persists, tell the administrator of the installation. If the permission prompt was closed without an answer, tap **Turn on notifications** and choose **Allow**. Subscriptions created with an old server key are replaced automatically.
- **Blocked by the browser:** in the same place, change it to **Allow** and reload the page.
- **Brave:** turn on **Use Google services for push messaging** in `brave://settings/privacy`.
- **Only appears inside the app:** the notification is a system notification and appears even with the eduAssets tab in the background, another program in front, or the tab closed (browser open). If it only appears inside the app, check the operating system: on Windows, **Settings › System › Notifications** (notifications on, the browser allowed and **Do not disturb** off); on macOS, **System Settings › Notifications › the browser**.

**Content:** the title is **Novo empréstimo**, **Novo agendamento**, **Devolução registrada** or **Nova ocorrência** (Portuguese in this version). Loan and return notifications show the requester, the equipment and who registered the operation, for example: *João Silva · Notebook Dell ×2, Projetor Epson ×1 · por Ana Souza*. Issue notifications show the equipment, the type (**Observação**, **Manutenção** or **Quebrado**) and who registered it. Equipment appears as "Category Model", up to three items and then "e mais N" ("and N more"). A notification never shows notes, descriptions, problem text, measures taken or patrimony numbers, and one issue request produces a single notification even when it has several patrimony numbers. The notification can appear on the lock screen. Tapping a loan or return notification opens the **Dashboard** on the **History** tab; tapping a schedule notification opens the **Returns** panel; tapping an issue notification opens the **Incidents** panel.

**Sound and alerts:** the system notification uses the device's default sound and vibration, because browsers do not allow a custom sound. With the app open and visible, it also shows a highlighted toast and plays its own short sound, which can be turned off with the **Sound inside the app** switch. On desktop the notification stays until dismissed; on Android it vibrates.

**Subscriptions:** clicking **Log out** removes that device's subscription, so a shared computer stops receiving alerts; expiry by inactivity does not remove it. Changing the password, or having it reset by an administrator, removes all of the account's subscriptions: enable notifications again afterwards.

## 11. Account Security

Open **My account** from the user menu and, on the **Password** card, click **Change password**. Fill in **Current password**, **New password**, and **Confirm new password**; the new password must contain at least 12 characters with an uppercase letter, a lowercase letter, a number and a symbol (maximum 72 bytes), must differ from the current password, and the confirmation must match. Password fields have a button to show or hide the text and a checklist that ticks off the requirements as you type; the form also submits with Enter. Click **Update password** or **Cancel**. **Last change** shows the date of the last change (**No record** if none). The account gets an email notice when the password changes.

Changing a password is available only to the authenticated account and requires the current password. If the password is lost, use **Forgot my password** on the entry screen (section 2) or **Contact the administrator**: an administrator can reset it in **Records → Users** (section 8).

**On-screen notifications:** app notifications are announced to screen readers, have a close button, pause briefly on hover and sit at the bottom center on mobile. All of them close on their own, including errors (after 8 seconds). Identical messages are not stacked (a repeated one refreshes the one already shown) and at most 3 are visible at once.

## 12. My account

In the user menu, open **My account**; while it is open, your name in the sidebar is highlighted as the active screen. The panel shows the avatar, name, access level and login of the account, the **Log out** button, **Your activity** (open loans, open and resolved incidents, and your most recent loans), the password change (section 11) and **Connected devices**. In Guest Mode, blocked actions show "Sign in to save changes."

![My account with the account details and Your activity](manual/en/15-minha-conta.png)

**Connected devices → Sign out of all devices** ends the session on this device and on every other one where the account is open, after a confirmation. Use it when you left the account open somewhere else.

![My account with the Password and Connected devices cards](manual/en/31-sair-todos.png)

## 13. Data and installation reference

The current schema relates:

- **Category** and **Equipment** (model, total, available, and broken quantities, active or deactivated);
- **Responsible Party**;
- **User**, with **Administrator** or **Editor** access, an optional RFID token and, for a teacher account, the link to a **Responsible Party**;
- **Loan** and its items, with scheduled/open/returned/not-picked-up status and the resolution note of an expired schedule;
- **Issue**, with observation/maintenance/broken type and open/resolved status.

The timetable used by **Return by** and **Extend time** (shifts, lessons and breaks, in the `America/Sao_Paulo` time zone) lives in the database and is edited under **Records → Class times** (section 8). Until someone edits it, the API's default timetable applies.

Anyone preparing an installation should follow the README and provide local values in `.env`: PostgreSQL in `DATABASE_URL`, `DIRECT_URL` when needed, a strong `JWT_SECRET` (at least 32 characters), `CORS_ORIGIN` outside local mode, and `VITE_API_BASE_URL` for a build that does not use the Vite proxy. Never put real passwords, tokens, or secrets in this manual or in the repository.

## 14. Confirmed limitations

- **Return date:** the selected offset-aware timestamp is persisted; older clients may omit it and use server time. Changing the field does not rewrite existing historical records.
- **Schedules:** can be edited until they expire, cannot be returned before the pickup is confirmed, and are accepted only up to 15 days ahead. An expired schedule never closes on its own: an administrator resolves it (section 5).
- **Teacher account:** loans and reservations end on the same school day, with at most 5 future reservations per account and 40 units of each model at a time. The timetable is the same for the whole school, from Monday to Friday, without holidays.
- **Records:** nothing is deleted; equipment, categories, responsible parties and users are deactivated. Renaming equipment or a category also changes the name on past records.
- **RFID:** optional and dependent on configuration (`RFID_BRIDGE_ENABLED`/`VITE_RFID_BRIDGE_ENABLED`), network/loopback reachability, bridge, dependencies, and compatible hardware. The same LAN alone does not guarantee operation.
- **Deployment:** I run the official instance at `app.eduassets.tech`, with the API at `api.eduassets.tech`. In the [Hosting Guide](Hosting.md) I describe the daily encrypted backup with retention, the external monitoring and the restore drill, and I record when I enabled each item on the VM.
- **Password:** each user changes their own under **My account** and can recover it by email through **Forgot my password** (when the installation has email configured); administrators can also reset passwords in **Records → Users**. Invitations also depend on configured email.
- **UI security:** guestGate, permissions, and `data-requires-*` attributes guide the interface. Effective authorization is enforced by backend routes/controllers.
- **Push notifications:** the text is shown in Portuguese in this version, and the sound is the device default because browsers do not allow a custom sound.
- **Inventory granularity:** the system tracks quantities by model/category, not individual serial numbers.
- **Data:** this manual contains no real data; use only accounts, people, equipment, and tokens authorized by your installation.

- **Student names:** 12 months after closing, a loan loses the requester's name (it becomes "Aluno", unless it is the responsible person), the note and the resolution note. Dates, equipment and counts stay; that record can no longer be edited. The installation can change the period.

## 15. Quick troubleshooting

**I cannot create, edit, or return anything.** Check the role under **My account**, confirm that the session is still active, and try again. **Guest Mode** is read-only.

**The loan is rejected.** Check **Available** on the **Dashboard**; items already on loan or in **Maintenance** cannot be checked out right now. If the request does not fit the free stock at this moment, the form offers to schedule it at the next free time; if it exceeds the model's total capacity, the loan is rejected for insufficient stock. Confirm that at least one item is in the form.

**On a teacher account, the loan, the reservation or the extension is refused.** "The return must be by the last lesson of the day.": choose fewer lessons. A reservation must start and end on the same school day; an account can hold 5 future reservations; a teacher can take up to 40 units of each model at a time. Shorten it, ask for fewer units or talk to the staff. "Can't extend to that time: these items are reserved.": choose an earlier time or return the equipment before the reservation. "You can only change your own loans.": the loan belongs to someone else; ask the staff.

**The connection dropped while registering a loan.** Try again with the form as it is: if the loan had already been saved, the system recognizes the same submission and does not create another one.

**A message says a part of the app could not be opened.** The app was updated while the tab was open. Finish what you are typing and click **Reload**.

**The RFID card does not work.** Check both flags, the shared secret, bridge process, loopback connection, reader, and card link. Use password login while troubleshooting.

**The export is not generated.** Review the type, period, selected equipment, and format. The application does not create a file when no record matches the filters.

**I do not receive push notifications.** Only **Administrator** and teacher accounts get them. Confirm that notifications are enabled on this device under **Settings → Notifications**; use **Send test notification**. On iPhone or iPad, the app must be installed on the home screen (iOS 16.4 or later). If the browser blocked the prompt, allow notifications in the site settings and reload the page. If a message says the browser's notification service did not respond or that the browser rejected the server key, try again in a moment; if the **server key** message persists, contact the administrator of the installation.
