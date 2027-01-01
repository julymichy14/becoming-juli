# Roadmap

Each phase ends with passing tests, a plain-language explanation and approval.

| Phase | Build | Done when |
|---|---|---|
| **1. Foundation + iPhone test** | Scaffold, design, app shell, PWA, CI | Done |
| **2. Data + login** | Personal Supabase organization, profiles, login, RLS | Done |
| **3. Habits + Today** | Habit forms, schedules, dashboard | Done |
| **4. Focus timers** | Timer screen and storage | Done |
| **5. Wallet + Creator Mode** | Ledger, sessions, limits, rollover, session-end notifications (no alarms) | Done |
| **6. Gate** (current) | Tokens, five modes including Specific Habits, per-app policies, session-end Reminders workaround, setup guide | Every state works on the owner's iPhone |
| 7. Journal + breaks | Journal, rest days, vacation | Breaks affect gate and history correctly |
| 8. Growth + polish | Charts, export, reviews | One week of use without a blocking bug |

If the iPhone test fails, the gate is redesigned before Phase 2. Nothing else depends on it.
