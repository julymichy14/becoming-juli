# Test plan

| Layer | Tool | Covers | From |
|---|---|---|---|
| Logic and components | Vitest, Testing Library | Dates, timers, forms, empty and error states | Phase 1 |
| Browser | Playwright (iPhone WebKit, Mac Chromium), axe | Main journeys, accessibility | Phase 1 |
| Database | pgTAP on local Supabase | RLS, wallet rules, gate modes | Phase 2 |
| Real devices | Checklist below | What simulators cannot prove | Phase 1 |

## iPhone shortcut checklist (Phase 1)
- [x] App A answers `allow` and stays open
- [x] App B answers `redirect` and Becoming Juli opens
- [x] Reopening redirects again each time, as designed; no endless loop reported
- [ ] Time before redirect noted
- [ ] Opens in Safari or the installed app: noted
- [x] Wi-Fi and cellular off: the app stays open
- [ ] Locked and unlocked with the app in front: result noted

Setup: four apps. Two answer `redirect` and two answer `allow`; then swap.

Rounds 1 and 2 passed on the owner's iPhone: every app followed its own answer, before and after the swap.

## Notification automation checklist (before Phase 5)
iOS 27 can run a shortcut when a chosen app sends a notification. Unknown: whether it accepts web apps, and whether it can open a page while another app is in front.

Part A, no code, using a Reminders notification:
- [ ] The pause page opens while Instagram is in front
- [ ] It runs without asking first
- [ ] Result with the phone locked: noted
- [ ] A notification with different text does nothing
- [x] Becoming Juli in the trigger's app list: **no**, before it had asked for notification permission

Part B, using the temporary `/#/notification-test` page:
- [ ] After allowing notifications, Becoming Juli appears in the app list
- [ ] A notification from the installed Becoming Juli app triggers it

## Install checklist (after deploy)
- [ ] Installs on iPhone and Mac, with the right icon and name
- [ ] Opens without a connection (automated in Chromium only; Playwright cannot test this in WebKit)
- [ ] Content clears the notch and home indicator

## Full check (Phase 6)
Strict mode: open app → redirected → finish habit → minutes appear → start session → app opens → end session → redirected. Repeat for each mode, two apps with different modes, and a Creator Mode session.
