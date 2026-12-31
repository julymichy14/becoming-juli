# Roadmap

Each phase ends with passing tests, a plain-language explanation and approval.

| Phase | Build | Done when |
|---|---|---|
| **1. Foundation + iPhone test** (current) | Scaffold, design, app shell, PWA, CI | Installed on both devices; redirect tested on iPhone with two apps |
| 2. Data + login | Personal Supabase organization, profiles, login, RLS | Sign-in works on both devices; a second test user sees nothing |
| 3. Habits + Today | Habit forms, schedules, dashboard | Full habit lifecycle works; edits leave history intact |
| 4. Focus timers | Timer screen and storage | Correct after lock, force-quit and device switch |
| 5. Wallet + Creator Mode | Ledger, sessions, limits, rollover, session-end notifications (no alarms) | Double-spend and midnight tests pass; a session-end notification reaches the owner's iPhone |
| 6. Gate | Tokens, five modes including Specific Habits, per-app policies, session-end Reminders workaround, setup guide | Every state works on the owner's iPhone |
| 7. Journal + breaks | Journal, rest days, vacation | Breaks affect gate and history correctly |
| 8. Growth + polish | Charts, export, reviews | One week of use without a blocking bug |

If the iPhone test fails, the gate is redesigned before Phase 2. Nothing else depends on it.
