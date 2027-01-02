# Test plan

| Layer | Tool | Covers | From |
|---|---|---|---|
| Logic and components | Vitest, Testing Library | Dates, timers, forms, empty and error states | Phase 1 |
| Browser | Playwright (iPhone WebKit, Mac Chromium), axe | Main journeys, accessibility | Phase 1 |
| Database | pgTAP on local Supabase | RLS, wallet rules, gate modes | Phase 2 |
| Real devices | Checklist below | What simulators cannot prove | Phase 1 |

## iPhone shortcut checklist (Phase 1)
- [x] App A answers `allow` and stays open
- [x] App B answers `redirect` and Becoming You opens
- [x] Reopening redirects again each time, as designed; no endless loop reported
- [ ] Time before redirect noted
- [ ] Opens in Safari or the installed app: noted
- [x] Wi-Fi and cellular off: the app stays open
- [ ] Locked and unlocked with the app in front: result noted

Setup: four apps. Two answer `redirect` and two answer `allow`; then swap.

Rounds 1 and 2 passed on the owner's iPhone: every app followed its own answer, before and after the swap.

## Notification automation checklist (before Phase 5)
iOS 27 can run a shortcut when a chosen app sends a notification. Unknown: whether it accepts web apps, and whether it can open a page while another app is in front.

Part A, no code, using a Reminders notification (decides the Reminders workaround):
- [ ] A shortcut can add a reminder due in 2 minutes without asking each time
- [x] The pause page opens while Instagram is in front: **yes**. Going back to Instagram did not redirect, as expected with the per-app automations off
- [ ] It runs without asking first
- [ ] Result with the phone locked: noted
- [ ] A notification with different text does nothing
- [x] Becoming You in the trigger's app list: **no**, before it had asked for notification permission

Part B, using a temporary page, since removed:
- [x] The installed app shows a notification on iPhone: **yes**
- [x] After allowing notifications, Becoming You appears in the app list: **no**
- Not possible: a notification from Becoming You cannot be chosen as the trigger

## Install checklist (after deploy)
- [ ] Installs on iPhone and Mac, with the right icon and name
- [x] Opens without a connection on iPhone (automated in Chromium only; Playwright cannot test this in WebKit)
- [x] Content clears the notch and home indicator

## Timer checklist (Phase 4)
- [x] Start a timer, lock the iPhone for a few minutes, unlock: the time is right
- [ ] Start a timer, close the app completely, reopen after the end: the habit is done
- [x] Start on iPhone, pause on Mac: works, with a delay. Now checks every 5 seconds instead of 15
- [ ] Nothing rings at the end

## Wallet checklist (Phase 5)
- [x] Finish a habit: its minutes appear in the wallet
- [x] Start a session, end it early: whole unused minutes come back
- [x] Start on iPhone: the Mac shows the same session
- [ ] The next morning: the balance is at most the carry-over cap, and the daily limit starts over

## Notification checklist (Phase 5)
- [x] Settings in the installed iPhone app: "Tell me when it ends" asks for permission
- [x] Start a 1-minute session, lock the phone: one silent message, within about a minute of the end
- [x] Tapping it opens the pause page
- [x] End a session early: no message
- [ ] Turn it off: no message

## Gate checklist (Phase 6)
- [x] The guide's action names match the iPhone
- [x] Instagram with habits open: redirected, and the page says habits come first
- [x] Habits done, no session: redirected, and the page offers the wallet
- [x] Session running: Instagram stays open, and one reminder with the right time is added
- [x] The reminder opens the pause page while you stay in the app, and no silent message comes as well
- [ ] WhatsApp: waits for its habit, "Open anyway" works for 5 minutes, then it waits again
- [ ] No connection: the app stays open

## Journal and breaks checklist (Phase 7)
- [ ] Session for one app only: it opens, another app shows that the session is for other apps
- [ ] Rest day: WhatsApp opens, Instagram still asks for a session
- [ ] Vacation: every app opens; ending it brings the rules back
- [ ] Journal: type, switch to another app, come back: the words are there
- [ ] Download my data on iPhone: the file can be saved

## Full check (Phase 6)
Session end: with both automations on, stay in Instagram until the session ends → pause page opens → return to Instagram by its icon, the app switcher and the back link → each one redirects.

Strict mode: open app → redirected → finish habit → minutes appear → start session → app opens → end session → redirected. Repeat for each mode, two apps with different modes, and a Creator Mode session.

## New look checklist (Phase 8)
Automatic: `e2e/bloom.spec.ts` (name, verse, new flower, five screen sizes) and `src/styles/tokens.test.ts` (readable colors).

On the real devices:
- [x] iPhone: the color at the top matches the page, and nothing hides under the clock or the home bar
- [x] iPhone: finishing a habit makes its flower bloom
- [x] Mac: the page turns between tabs, and not when reduced motion is on
- [x] An app opened from Shortcuts still shows the pause page

## Sunday Letter checklist (Phase 9)
Automatic: `supabase/tests/weeks.test.sql` (when it opens, what is counted, kept weeks never change, privacy), `src/features/growth/letter.test.ts` (the sentences) and `e2e/letter.spec.ts`.

On the iPhone:
- [ ] On Sunday after 18:00, Today shows "Your Sunday Letter"
- [ ] "Save as a picture" opens the share sheet, and "Save Image" puts it in Photos

## Journal key checklist (Phase 10)
Automatic: `supabase/tests/journal_key.test.sql` (closed means no entries, guessing, forgotten key, German minutes), `supabase/functions/check-german/german.test.ts` (counting) and `e2e/journal.spec.ts`.

On the iPhone:
- [ ] The key field shows the number pad
- [ ] "Check my German" answers, and its minutes are in the Wallet
- [ ] After "Lock my journal", closing and opening the app still asks for the key

## My Year in Color checklist (Phase 11)
Automatic: `supabase/tests/color.test.sql` (when it locks, what it locks, nothing is lost, privacy), `src/features/wallet/usage.test.ts` (comparing weeks) and `e2e/color.spec.ts`.

On the iPhone:
- [ ] After 21:00, Instagram and WhatsApp both open the pause page, and WhatsApp has no "Open anyway"
- [ ] The automation at 21:01 opens the page by itself, also from inside an app
- [ ] After saving the color, the minutes are back and the apps follow their own rules again

## Herbarium checklist (Phase 12)
Automatic: `supabase/tests/herbarium.test.sql` (counts, deleted habits, closed journal, privacy), `src/features/growth/blooms.test.ts` and `e2e/herbarium.spec.ts`.

On the iPhone:
- [ ] A month and a year can be saved to Photos

## Briefs checklist (Phase 13)
- [ ] iPhone: before the Morning Brief, Instagram opens the pause page. After it, Instagram follows its own rule
- [ ] iPhone: Time with God can be done before the brief
- [ ] iPhone: the pause page shows how many priorities are open, where you are signed in
- [ ] iPhone: the automation at 21:30 opens the pause page while the Evening Debrief is open, and does nothing after it
- [ ] What you moved in the evening is in My day the next morning
- [ ] A note written on the iPhone is on the Mac after opening My day again

## Briefs with Claude checklist (Phase 14)
- [x] iPhone: "Copy the message", then "Open Claude": the message can be pasted there
- [ ] iPhone: the block "For the app" from the brief can be pasted in My day, and becomes one priority for each line
- [ ] The evening message has your notes only when they are ticked
- [ ] A scheduled brief is ready in Claude at 7:00 while the Mac is off

## Color test and gratitude checklist (Phase 15)
- [ ] iPhone: the twelve sentences are easy to answer with one thumb
- [ ] iPhone: apps stay closed until the color, the words and the gratitude are saved, and then come back
- [ ] Growth shows this month's gratitude, with the right number

## How often checklist (Phase 16)
- [ ] iPhone: the menus and date fields are easy to use
- [ ] The Monthly Review is in Today on the first Monday, and not on the day before or after

## Church time checklist (Phase 17)
- [ ] iPhone: after starting it, Instagram and WhatsApp open the pause page
- [ ] WhatsApp opens for 5 minutes. Left open, the reminder brings the pause page
- [ ] Right after that, the pause page says from when it can be opened again
- [ ] After 18:00 the usual rules are back

## Mercy hour checklist (Phase 18)
- [ ] iPhone after 23:00: a locked app opens
- [ ] iPhone: open an app after 23:00 and stay. At 00:00 the pause page opens
- [ ] iPhone after midnight: opening it again brings the pause page

## Pause page and Snapchat checklist (Phase 19)
- [ ] iPhone: opening Snapchat opens the pause page
- [ ] iPhone: the pause page names the habits that are still open, and one you finish is gone the next time

## Required from its time checklist (Phase 20)
- [ ] On the day of the Monthly Review, minutes can be used before 20:00, and wait for it after that
- [ ] iPhone: the info button in the habit form opens and closes the explanation
