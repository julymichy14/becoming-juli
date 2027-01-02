# Tasks

## Phase 1
- [x] Private commit email and working branch
- [x] Project documents
- [x] Scaffold: Vite, React, TypeScript, lint, tests
- [x] Three visual directions (`design/directions/index.html`)
- [x] Owner chose Herbarium
- [x] Design tokens, app shell, navigation, placeholder pages
- [x] PWA manifest, icons, service worker
- [x] CI and deploy workflow, written but not run
- [x] Shortcut test on iPhone over home Wi-Fi, four apps
- [x] Shortcut details: reopening redirects again; with no connection the app stays open
- [x] Remove `public/gate-test/` after the test
- [x] Accessibility, code and security reviews
- [x] Pre-publish check for secrets and personal information
- [x] Owner approved public repo and deploy; site is live
- [x] Install check on iPhone
- [x] Install check on Mac
- [x] Phase 1 summary, then stop
- [x] Notification from the installed app: works, but Shortcuts cannot react to it
- [x] Temporary notification test page removed
- [x] Reminders workaround test on iPhone: the pause page opens by itself

## Phase 2
- [x] Local database, `profiles` table and access rules
- [x] Database tests: a second user cannot see or change your data
- [x] Sign in, sign out, password reset, timezone
- [x] Works offline with a saved session
- [x] GitHub checks run against a throwaway database
- [x] Code and security review: nine findings, all fixed
- [x] Owner reconnected Supabase to the personal organization
- [x] Hosted project in Frankfurt (eu-central-1), on the free plan, with the `profiles` migration
- [x] Hosted auth settings match `supabase/config.jsonc`: sign-up off, 12-character passwords, site URL
- [x] Security advisor shows no problems
- [x] Owner's account created
- [x] Sign-in checked on iPhone and Mac

## Phase 3
- [x] `habits` and `habit_days` tables, rules and access tests
- [x] Add, edit, pause, resume, archive and delete habits
- [x] Today: finish, undo, write a reflection
- [x] Days away are filled in with the plan as it was
- [x] Code and security review: 13 findings, all fixed
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and matches the tested one; security advisor shows only the intended functions
- [x] Habits checked on iPhone and Mac

## Phase 4
- [x] `focus_timers` table, rules and access tests
- [x] Timer screen: start, pause, resume, stop
- [x] Correct after a reload, with the app closed, on a second device, past midnight, and offline while open
- [x] Code and security review: 10 findings, all fixed
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and compared with the tested one
- [x] Timer checked on iPhone: locked, and paused from another device
- [ ] Timer checked on iPhone: app fully closed until after the end

## Phase 5
- [x] `wallet_entries` and `wallet_sessions` tables, rules and access tests
- [x] Wallet page: balance, sessions, ending early, latest changes
- [x] Creator Mode: after required habits, costs minutes (owner's choice)
- [x] Daily limit and carry-over cap in Settings
- [x] Code and security review of the wallet: 6 findings, all fixed
- [x] Session-end notification built and tested locally: optional and quiet
- [x] Code and security review of the notification: 9 findings, all fixed
- [x] Owner approved putting the notification online
- [x] Function, database changes and address set online and compared
- [x] Owner added the private key in Supabase; the function accepts it
- [x] Notification arrives on the owner's iPhone, opens the pause page, and stays away after ending early
- [x] Owner approved updating the online database and the live site with the wallet
- [x] Migration applied online and compared with the tested one
- [x] Wallet checked by the owner: everything asked for worked
- [x] Social media sessions also wait for required habits (owner's choice)
- [x] Owner approved publishing that change; applied online and compared

## Phase 6
- [x] App rules, devices, passes and `gate_status`, with access tests
- [x] Your apps: what comes before each app
- [x] Connect your iPhone: token and step-by-step setup
- [x] Pause page says what is missing; "Open anyway" for WhatsApp only (owner's choice)
- [x] The reminder replaces the notification for a session, never both
- [x] Code and security review: 5 findings, all fixed
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and compared with the tested one
- [x] Shortcut and automations set up on the owner's iPhone: all five apps and a session work

## Phase 7
- [x] Every session opens only the chosen apps (owner's choice)
- [x] Rest days and vacations, with access tests
- [x] Journal: write, change, delete, with protection against losing words
- [x] Download my data, moved up from Phase 8
- [x] Code and security review: 9 findings, all handled
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and compared with the tested one
- [x] Owner fully closes and reopens the installed app, because the old version cannot start a session any more
- [x] Owner checks it on iPhone

## Phase 8
- [x] Previews, and the owner's choice: an open journal with divider tabs
- [x] 21 flowers in four stages, and a picker with a preview
- [x] New look on every page: iPhone, iPad and Mac
- [x] Today garden that follows real progress
- [x] Wallet as vouchers, same accounting rules
- [x] Optional name and daily verse (King James Version), with access tests
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and compared with the tested one, before the site is updated
- [x] Owner checked it on iPhone and Mac

## Phase 9
- [x] Finished weeks are kept in their own tables, with access tests
- [x] Sunday Letter: bouquet, letter, habits, categories, minutes
- [x] Save the bouquet as a picture, made on the device
- [x] Link on Today from Sunday 18:00 through Monday
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and compared with the tested one
- [ ] Owner reads the first real letter, and saves its picture on iPhone

## Phase 10
- [x] Setup guide: the session-end automation is its own clear step, found missing by the owner
- [x] Journal key, kept by the database, with tests
- [x] Journal has its own tab on iPhone, and left Growth
- [x] "Check my German": minutes for correct sentences, at most two entries a day
- [x] Removed two test pictures that Phase 9 had published by mistake
- [x] Names in quotation marks are never spelling mistakes (owner's idea)
- [x] Owner approved updating the online database and the live site
- [x] First publish was stopped by a test that was too quick; the test was corrected
- [x] Owner checked German on the live app, and the minutes arrived
- [ ] Owner tries the journal key on iPhone

## Phase 11
- [x] My Year in Color: a color and a few words every evening, kept by the database, with tests
- [x] From 21:00 until it is done: wallet at zero and every connected app waits (owner's rule)
- [x] Wallet: latest changes grouped by day, and a chart of the minutes used by day and by week
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and matches the tested one
- [x] Owner added the 21:01 automation on iPhone
- [ ] Owner checks it in the evening

## Phase 12
- [x] Herbarium: month calendar, month and year pages with bouquets to save, habit stories, milestones
- [x] A menu of subpages in Today, Growth and Settings, and a back button on every subpage
- [x] Year statistics: best and hardest weeks, streaks, most joyful and stressed times (owner's idea)
- [x] Flowers of a deleted habit are kept; its reflections are deleted
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and matches the tested one

## New name
- [x] The app is called Becoming You. The web address and the shortcut keep their old names, so nothing has to be set up again
- [x] Owner approved updating the live site

## The book on a computer
- [x] The book fits the window and its pages turn, instead of growing down (owner's wish)
- [x] The book fills the whole screen, with flowers behind it, and a group is never cut if it fits on a page (owner's wishes)
- [x] Watercolor behind the tabs and on the pages, instead of dark green (owner's wish)
- [x] Each page of the book scrolls a little, and the phone has watercolor too (owner's wishes)
- [x] One continuous scroll on the right page instead of pages to turn: the owner tried both and chose this
- [x] The year in color lies down on the wide left page
- [x] Owner approved updating the live site

## A living garden
- [x] On a computer, the cursor makes a breeze that bends the flowers (owner's idea)
- [x] A hedgehog, a rabbit and butterflies visit Today (owner's idea)
- [x] A switch in Settings to keep the garden still
- [x] The pause and sign-in pages are painted from top to bottom (owner's wish)
- [x] Owner approved updating the live site

## Phase 13: briefs and habits that hold (approved, being built)
Decided with the owner:
- Any habit can hold: from its own time of day, the apps chosen for it, and other chosen habits, wait until it is done. A habit that is never chosen never waits.
- Each holding habit also says whether the minutes wait, and whether it holds on rest days and vacations.
- Morning Brief: a few priorities for the day. Evening Debrief, from 21:30: what was done, and what moves to tomorrow. Saving the words finishes the habit.
- The priorities appear in Today, before a session, above the day's notes and in the Evening Debrief.
- The pause page shows only how many priorities are open, never their words, and links to the app to read and check them.
- Day notes: one free sheet for each day.
- [x] Database rules with tests, also for a second user
- [x] Habit form, My day, Look back, Today, Wallet and the pause page
- [x] Owner tried it, and it works
- [x] Owner approves updating the online database and the live site
- [ ] Owner adds an automation at 21:30, a copy of the one at 21:01

## Phase 14: Claude prepares the briefs (approved, being built)
Mail and calendars are connected in Claude and never in this app. No paid API, no new tables.
- [x] My day: "Prepare it with Claude" copies a message and opens Claude
- [x] My day: "Paste from Claude" turns lines into priorities. You see and choose them before they are added
- [x] Look back: "Talk it through with Claude" shows what it will copy (priorities, and notes only if you tick them), then copies it
- [x] Never in the message: the journal, color notes or anything from the wallet
- [x] The briefs in Claude end with short lines that can be pasted
- [x] The color of the day lives only in this app, and only the top three tasks are copied into it (owner's choices)
- [x] Owner tries it
- [x] Owner approves updating the live site
- [x] Owner schedules both briefs in Claude: ready at 7:00, and shortly before 21:30

Why copy and paste: Claude documents links that fill in a message only for its Code tab on a phone. Text in a link would also stay in the browser history.
Later, if pasting is annoying: a private connector, so Claude can add priorities by itself. That needs its own security review.

## Phase 15: A small test for the color, and gratitude (online)
- [x] Twelve short sentences before every new color, two for each color, each answered from "not at all" to "a lot". The strongest one is suggested, and the owner always decides
- [x] A tie shows both colors, and a day without strong answers suggests none. The answers are not stored
- [x] My Year in Color also needs one thing to be grateful for, so everything waits for both (owner's choice)
- [x] The month and the year count them and show the words again. An empty day is never counted against anyone
- [x] New column with database tests, also for a second user, and in the data export
- [x] The result is called a suggestion, and the product spec says it is not a medical test
- [ ] Owner tries it
- [x] Owner approves updating the online database and the live site

## Phase 16: How often a habit comes back (online)
- [x] Every week, every month (by weekday or by date), once a year, or every few days, weeks or months
- [x] A first and a last day, for a challenge or a course
- [x] One database function decides if a day is planned, so Today, the gate, letters and statistics agree
- [x] The list of habits shows the next day
- [x] "Monthly Review" as a start to fill in, on the first Monday of the month
- [ ] Owner tries it
- [x] Owner approves updating the online database and the live site

## Phase 17: Church time (online)
- [x] One button: every connected app waits until 18:00 of that day, and a running session ends with its whole minutes back
- [x] WhatsApp opens for 5 minutes when something is urgent, then waits 10 minutes before the next time
- [x] The reminder that ends a session also ends those 5 minutes, with the same shortcut
- [x] A tap by mistake can be undone for 5 minutes
- [x] Fixed on the way: a second priority written quickly in My day was lost while the first was being saved
- [ ] Owner tries it
- [x] Owner approves updating the online database and the live site

## Phase 18: Mercy hour, and the NIV (online)
- [x] From 23:00 to midnight every app opens without minutes, whatever is missing. At midnight all rules are back
- [x] Today and the wallet say so, and reminders from sessions stay quiet in that hour
- [x] At midnight a reminder takes you out of an app that is still open, with the same shortcut
- [x] Daily verses from the New International Version, checked word for word, with the notice its publisher asks for
- [x] Church time stands first on Today on Saturdays
- [ ] Owner tries it
- [x] Owner approves updating the online database and the live site

## Phase 19: The pause page says what is missing, and Snapchat (online)
- [x] The pause page names the habits that are still open, also where you are signed out (owner's wish)
- [x] The names are never in the link. It carries a code that is good for one hour and only for this question
- [x] Butterflies that sit still around the fern (owner's wish)
- [x] Snapchat is one of the apps. Habits that already hold the other four entertainment apps hold it too
- [x] Database tests, also for a second user
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and matches the tested one
- [ ] Owner adds the Snapchat automation on iPhone, with the text `snapchat`

## Phase 20: Required, but only from its time (online)
- [x] Found by the owner: a required Evening Debrief from 21:30 kept the minutes waiting all day
- [x] A required habit that holds things from a time of day counts as required only from that time on
- [x] One database function decides it for the gate, the wallet, new sessions and the pause page, with tests
- [x] An info button in the habit form explains required and holding back, with an example (owner's wish)
- [x] Fixed on the way: a mercy hour test failed every day between 11:00 and 12:00 UTC
- [x] Owner approved updating the online database and the live site
- [x] Migration applied online and matches the tested one

## Next
- Ideas to choose from: vision board, letters to my future self, seasonal themes, photo memories
