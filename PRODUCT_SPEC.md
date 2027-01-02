# Product spec

## Purpose
Help one person choose intentional growth before scrolling. The first version has one user; the data model supports more later.

## Habits
- Create, edit, pause, archive and delete. None are required by the app or added for you.
- Fields: name, plant, category, description, duration, weekdays, verification, required or optional, minute reward.
- Verification: check it off, finish a focus timer, or write a short reflection.
- A day runs from midnight to midnight in the timezone in Settings. Only today can be finished or undone.
- Editing changes today, unless the habit is already done today. It never changes past days.
- Days when the app was not opened are filled in on the next visit, using the plan as it was. Paused days are not recorded, so they never count as missed.
- Written words are never deleted by undoing, pausing or a new day. Only deleting the habit removes them.
- Archiving keeps history. Deleting removes it after confirmation.

### Focus timers
- One timer at a time, for a habit planned today. It can be paused, resumed and stopped from any device.
- It keeps counting while the phone is locked or the app is closed. When the time is up, the habit is done, even if the app was not open.
- A timer that runs past midnight counts for the day it was started.
- Stopping early keeps nothing. Pausing, archiving or deleting the habit also ends its timer.
- **No alarm.** Nothing rings or vibrates at the end; the page changes quietly.
- With no connection, an open timer keeps counting and is saved on return. A closed app needs a connection to show it again.

## Social Media Wallet
- Completed habits earn minutes. Starting a session spends them, up to the balance and the daily limit.
- Ending early refunds unused whole minutes. Unused balance carries over up to a cap, applied when a new day begins. Minutes that arrive late for an earlier day, such as a refund after midnight, follow the same cap.
- The balance is never stored. Every change is a line, like a bank statement, and the balance is their sum.
- The wallet starts at zero: habits finished before it existed earn nothing.
- Undoing a habit takes its minutes back. If they are already spent, it stays done.
- One session at a time, on all devices together.
- **Every session is for the apps you choose** (owner's choice). They open until it ends, whatever their rule. Apps you leave out keep following their own rule. To change the apps, end the session and start another.
- **No session starts before today's required habits are done** (owner's choice), for social media and for creating. With no required habits today, sessions are open. A required habit that holds things back from a time of day counts only from that time on (Phase 20), so a required Evening Debrief from 21:30 leaves the day free.
- Editable starting values: 60-minute daily limit, 60-minute rollover cap, 10-minute reward.
- Minutes are "minutes you set aside", never a measurement of use.

### When a session ends (Phase 5)
- The installed app sends one quiet notification: your minutes are up. **No alarms**, sounds that repeat, or timers in the Clock app.
- It is optional. iPhone asks for permission only after you tap a button in the installed app.
- The message is sent empty, so Apple or Google learn only that one was sent. The words are in the app.
- Ending a session yourself sends nothing, and neither does one you already followed with a new session. Signing out makes the device quiet.
- It is sent by a scheduled job in Supabase, so it needs a connection and may arrive up to about a minute late.
- **Tapping it opens the pause page.** It cannot open by itself: on the owner's iPhone the installed app sent a notification, but Shortcuts did not offer web apps as a notification trigger.
- **Reminders workaround (owner's choice, proven on the owner's iPhone; Phase 6, with the gate shortcut):** when an app is allowed to open during a session, the shortcut adds a reminder for the session's end. An automation reacts to that Reminders notification and opens the pause page. Uses official actions only.
  - It works together with the per-app automations: the reminder opens the pause page once, and the app's own automation redirects any later open, because the session is over.
  - Only one reminder per session, even if apps are opened several times.
  - The automation asks the gate first. A reminder left over from a session you ended early, or one that goes off during the next session, does nothing.
  - Never two messages: a session that got a reminder sends no notification. The shortcut confirms each reminder it adds. Without that confirmation, the notification comes instead.
  - This automation is a separate step of the setup. Without it, an app you are already in stays open when the session ends, because the other automations run only when an app is opened.
- Either way it is voluntary: nothing closes the other app.

## Gate modes
A default mode applies to every app, and each app can override it.

| Mode | The app opens when |
|---|---|
| Strict | Required habits are done and a wallet session is active. A running session stays enough past midnight |
| Habit First | Required habits are done |
| Earn Your Time | A wallet session is active |
| Specific Habits | The habits you picked for that app are done |
| Free | Always |

**Owner's setup for Phase 6:** Instagram, TikTok, Pinterest and YouTube use Strict. Snapchat, added in Phase 19, follows the default mode, which is Strict unless it was changed. WhatsApp uses Specific Habits with one chosen habit, and needs no minutes.

**Specific Habits** is chosen per app and ignores the wallet. Example: a messaging app opens once a habit you picked is done.
- If none of the picked habits is scheduled today, the app opens.
- If a picked habit is paused, archived or deleted, it no longer counts. If none are left, the app opens.

**Open anyway for 5 minutes (owner's choice):** the pause page offers it for WhatsApp only, so messages stay reachable. Each page can be used once, within ten minutes. The other apps stay firm.

## Creator Mode
Start a session with a purpose, a duration and the apps you need. From Phase 6, those apps open until it ends. Sessions also have their own list on the wallet page.

**Owner's choice:** like every session, it waits for today's required habits. It costs minutes and counts toward the daily limit like any session.

It records an intention. The app says plainly that it cannot tell creating from scrolling.

## Breaks
- **Rest day:** one day on which no habits are required. Modes that need a wallet session still do, and apps that wait for a chosen habit open.
- **Vacation:** no habits are required and every app opens, from the first day to the last.
- Both can start today or later, never in the past, and two cannot overlap. Neither counts as a missed day.
- Habits stay on Today as optional, and still earn minutes.
- Ending a break early makes today a normal day again. Days of it that have passed stay a break.

## Journal
- Optional, and never costs minutes. As many entries as you like, each with the day it was written. A question to start from is offered, never required.
- Leaving with unsaved words asks first. Putting the app away saves them, because an iPhone may close it.
- An entry changed on another device is never overwritten; your words stay on the screen to copy.
- **German earns minutes (owner's choice).** "Check my German" in an entry counts 1 minute for every correct sentence and takes 1 away for every mistake, never below zero. Other languages earn nothing.
  - At most two entries and 10 minutes a day, and only entries of today. The first check of an entry decides; checking again is for learning. Deleting an entry never takes minutes back or makes room for another.
  - Sentences need at least three words, and repeated ones count once. The same mistake counts once. Double spaces and quotation marks are not mistakes. A name written once in quotation marks, like "Milena", is never a spelling mistake in that entry.
  - The entry goes to LanguageTool, a free checker outside the app, only when the button is pressed. It misses some mistakes. Whether its free version keeps texts could not be confirmed.
  - The check runs on the server (`supabase/functions/check-german`), so the browser cannot claim minutes.
- **A key, if you want one:** 4 to 8 numbers. While the journal is closed, the database gives out no entries, also not in the download. It closes when you lock it or ten minutes after it was last used, and it is open on one device at a time.
  - Five wrong tries mean waiting five minutes. A forgotten key is taken off with the account password; entries stay.
  - Words you are writing when it closes can still be saved.
- Private to the account, but not end-to-end encrypted, also with a key. The app says so.

## My Year in Color
One color and a few words for every day, seen as a whole year. It is off until you start it.
- Six colors: joyful, loved, calm, tired, sad, stressed. The color, a few words and one thing to be grateful for are all needed (owner's choice).
- A short test always comes before a new color: twelve sentences, two for each color, answered from "Not at all" to "A lot". It suggests the strongest color and shows the points. A tie gives both, and a day where nothing stood out gives none. The owner always decides.
- The test was made for this app and is not a medical test. Its answers never leave the page and are not stored.
- The month and the year in Growth count what you were grateful for and show it again. Days from before this have none, and nothing counts them as missing.
- A day opens at 21:00 in your timezone, never earlier.
- **Owner's rule:** from 21:00 until it is done, the wallet shows 0 minutes, no session can start and every connected app is redirected. That includes WhatsApp without "Open anyway", apps that are always free, running sessions, rest days and vacations. After midnight it keeps waiting for the day before.
- The minutes are only hidden, never written off, so all of them are back at once.
- Only the newest day locks. Older gaps can be filled in later, back to the day it began.
- It can be stopped, but not while a day is missing. The colors stay.
- An automation at 21:01 that sends `evening` to the shortcut opens the page by itself. It does nothing when the day has its color.
- As with all redirection, it is a pause you set up: Shortcuts can be turned off, and phone calls are never affected.
- The journal key does not cover these words.

## Minutes used
The wallet shows the minutes of each day of a week, or of the last eight weeks. This week is compared with the same days of the week before. It counts sessions, and says that it cannot see real screen time. Latest changes are grouped by day.

## Herbarium
Growth looks back without keeping score. Only the statistics page, which the owner asked for, has percentages and streaks.
- **Month:** a calendar whose flowers are bigger when more bloomed. A day shows its habits, its color and what you wrote when you finished. Then a bouquet, numbers and the letters of that month.
- **Year:** the same for a whole year, beginning with the month of the first bloom. A bouquet holds about 48 stems; above that, the stems are shared out in proportion, and the page says so.
- **Statistics:** the best and hardest week, month and weekday, by the share of planned habits that were finished; the longest streak and the longest time without a bloom; how often each color came, with its strongest week and month; the months with the most minutes. They fill in during the year.
  - Only weeks and months that are over are compared, with at least 3 or 7 days that had habits. Breaks never count. Today is not judged yet.
- **Habit story:** done and planned, week by week. Breaks and pauses do not count.
- **Milestones:** the date of the first, 10th, 25th bloom and so on, also for colors and journal pages. Only what was written down.
- The journal shows only its number of pages here, so a closed journal stays closed.
- Deleting a habit deletes its days and reflections. Its name, plant and planned or finished days are kept. Habits deleted before Phase 12 keep only their weekly bouquets.
- Month and year bouquets can be saved as a picture, without habit names.

## Your data
Settings can save one file (JSON) with habits, history, wallet, breaks, colors, journal and app rules. It holds no tokens or device addresses. The app cannot load it back in.

## How redirection works on iPhone
1. You add one Shortcuts automation per app, each passing that app's name to one shared shortcut.
2. When the app opens, the shortcut asks Becoming You: allow or redirect.
3. Allow does nothing. Redirect opens the gate page, which says what is still missing.

The shortcut carries a token that can only ask this question. It is shown once, only its fingerprint is stored, and it can be removed in the app. An unknown token, an unknown app or any error leaves the app open, so a fault never locks you out.

Limits, stated in the app too:
- It is voluntary and easy to turn off.
- The app may appear briefly first.
- It runs only on opening, so it cannot end a session inside another app.
- With no connection, the app simply opens.
- The link may open in Safari instead of the installed app.

**Tested on the owner's iPhone:** four apps each followed their own allow or redirect answer. With no connection, the app stayed open and usable. Opening a redirected app again redirects again, so the gate page needs its own way through (see "Open anyway"). Speed was not measured.

## Navigation
- iPhone tabs: Today, Habits, Wallet, Growth, Journal.
- Today also links to the Journal. Settings is a gear in the header.
- Today, Growth and Settings have a small menu of their own pages at the top. Every page below the first has a back button to the page above it.
- iPad and Mac: a journal with five divider tabs, including Journal. Settings is an icon at the top right.
- Today greets you by the time of day, with your name if you give one. A daily Bible verse (New International Version, with its notice in Settings) is off until you turn it on.
- Each habit has one of 21 flowers: a seed, a sprout when its timer starts, a bud from half the time, and a bloom when done. Habits without a timer go from seed to bloom.

## Later
Offline sync, other notifications such as habit reminders, "X times a week" schedules, photo verification, end-to-end encrypted journal, public sign-up, Mac redirection, native app.

## Sunday Letter
- Opens every Sunday at 18:00 in your timezone, and can change until midnight. Growth keeps the last twelve.
- One stem for every time a habit was done. Days on a break and paused habits are not counted, unless you did the habit anyway.
- Time comes only from focus timers, because nothing else is measured.
- The letter is made from fixed sentences and your numbers. It never says how you felt.
- The week before is mentioned only when both weeks have at least three days with habits.
- A finished week is saved the next time the app opens, from Monday 12:00 UTC, and never changes again, even if you edit or delete a habit. It waits for a timer or session of that week that is not over.
- A habit deleted during the week keeps its blooms in that week's bouquet.
- The picture is made on your device. It has flowers, a number and dates, but no habit names.

## Habits that hold, and the briefs (Phase 13)
- Any habit can hold things back from a time of day until it is done: chosen apps, chosen habits and the minutes. Only on days it is planned, and on breaks only if asked. Two habits can never wait for each other.
- Order at the gate: My Year in Color, then a habit that holds the app, then a vacation, a session and the app's own rule. A held WhatsApp has no "Open anyway". A session from before midnight goes on.
- If a day ends without the habit, the hold ends with that day.
- "Plan the day" is finished with at least one priority, and "Look back on the day" with a few words. What is still open can move to tomorrow, and today keeps its own list.
- The pause page shows how many priorities are open and never their words, and only where you are signed in.
- The pause page names the habits that are still open (owner's wish), also where you are signed out. The link carries a random code instead of the names; the database answers it for one hour, and a finished habit leaves the list.
- The shortcut's question `evening` also answers for habits that hold apps, at any time of day.

## Briefs with Claude (Phase 14)
- This app never talks to Claude and sends it nothing. It shows a message, copies it when you ask, and links to Claude.
- The morning message has the priorities you already wrote. The evening message has what is done and open, and your notes only if you tick them. The journal, color notes and wallet are never in it.
- A pasted answer becomes one priority for each line. You see the list and choose before anything is added. A day has room for 10.

## How often a habit comes back (Phase 16)
- Every week on chosen days; every month on a weekday (first to fourth, or last) or on a date; once a year; or every few days, weeks or months counted from a first day.
- The 29th, 30th and 31st fall on the last day of a shorter month, so no month is skipped.
- "Only for a while" gives a habit a first and a last day. Afterwards it stays in the list as "Over", with its history.
- A habit belongs to its day. If that day ends without it, it comes back on the next planned day and is not carried over.
- On other days it is not in Today, holds nothing and counts nowhere.

## Church time (Phase 17)
- You start it yourself, before 18:00. Until 18:00 of that day every connected app is redirected, also apps that are always free, and also on rest days and vacations. Then the usual rules are back.
- A running session ends and its whole minutes go back to the wallet. No session can start.
- It can be undone for 5 minutes. After that it stays until 18:00.
- WhatsApp: "Open anyway" for 5 minutes, then 10 minutes of waiting, as often as needed. The pause page says from when.
- Redirection happens when an app opens. For WhatsApp left open, the shortcut adds the same reminder as for a session, rounded up to a whole minute, and it opens the pause page.
- Order at the gate: My Year in Color, then a habit that holds the app, then church time. So a missing color or a held WhatsApp still has no "Open anyway".
- As with all redirection, it is a pause you chose: Shortcuts can be turned off, and phone calls are never affected.

## Mercy hour (Phase 18)
- **Owner's rule:** from 23:00 to midnight in your timezone every connected app opens, also when habits, My Year in Color or a hold are missing. This changes the earlier rule that the color has no exceptions.
- No session is needed and no minutes are used. The wallet, the habits and the color keep their own rules.
- At midnight everything waits again, also for a color that is still missing. An app that is still open is left too (owner's choice): the shortcut adds a reminder for 00:00, as it does for a session, and that opens the pause page once. It does nothing if the app may stay open, such as on a vacation.
- Limits: the reminder is added when an app is opened after 23:00, or when a session ends in that hour. It can make a sound, and a locked iPhone may not open the page until it is unlocked.
