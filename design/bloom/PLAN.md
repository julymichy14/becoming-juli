# A Life in Bloom: redesign plan

Previews: open `index.html` and `desktop.html` in this folder. The owner chose "My suggestion: 1 + 2" in `desktop.html`. Steps 8A and 8B are built; `DESIGN_SYSTEM.md` describes the result.

## What stays exactly as it is
Sign-in, habit rules, wallet accounting, sessions, the pause page and the iPhone shortcut. `gate_status` and its answers are not touched. Free hosting, no new paid service, still installable.

## What we can reuse, and what is missing

| Feature | Already there | Needs a database change |
|---|---|---|
| Garden and growth stages | Completions and the timer's saved times | No |
| Flowers | `habits.plant`, copied to each day | Yes: allow 17 more flower names |
| Greeting with your name, verse on or off | Nothing | Yes: two settings on your profile |
| Vouchers and history | Sessions and minutes | No |
| Weekly bouquet and letter | Completions per day | Yes: a table for finished weeks |
| Progress by category | Category on the habit, not on each day | Yes: copy it to each day too |
| Calendar and milestones | Completions per day | No |

**Why finished weeks need their own table.** Today, deleting a habit also deletes its past days. A saved week keeps its own copy, so an old bouquet stays the same. It has one row per person per week, so duplicates are impossible.

## Design system
- **Color:** every page opens with a sheet of colored paper with a torn edge. Pink is Today, sage is Habits, lavender is Wallet, butter is Growth, beige is Journal. Text is always forest green or plum, because the soft colors are too pale to read.
- **Type:** Sorts Mill Goudy for headings, Figtree for reading, La Belle Aurore for short handwritten notes only. All free and served from the app.
- **Drawings:** ink line over an offset color wash, drawn by code. 21 flowers in 4 stages.
- **New components:** `PaperSheet`, `Garden`, `Flower`, `FlowerPicker`, `Voucher`, `Bouquet`, `ScrapbookPage`, `PaperSlip`.
- **Motion:** one moment, when a habit blooms. It is off when the phone asks for reduced motion.

## Growth stages
| Habit | Stages |
|---|---|
| With a timer | Seed, then sprout when it starts, bud from half the time, bloom when done. Stopping the timer without finishing returns it to seed |
| Check or reflection | Seed, then bloom |

Only one timer can be open at a time, so at most one plant is a sprout or bud.

## Sunday Letter rules
- Opens Sunday at 18:00 in your timezone. It can still change until midnight, then the week is saved for good.
- There is no scheduled job. The week is saved the next time the app is used, and before a habit is deleted.
- Rest days, vacations and paused habits are left out of "completed of scheduled".
- "Time invested" counts only completed timer habits. Nothing is guessed about checks.
- The letter is made from fixed sentences and your numbers. It never says how you felt.
- A comparison appears only when the week before has at least three days with habits.

## Steps
Each step ends with all tests and your approval.

| Step | What you get | Database |
|---|---|---|
| **8A. New look + flowers** | New paper design on every page, all 21 flowers and the picker | Flower names, name and verse settings |
| **8B. Garden + vouchers** | Living Today garden, blooming, voucher Wallet | None |
| **9. Sunday Letter** | Bouquet, letter, save as picture | Finished weeks, category per day |
| **10. Herbarium** | Bouquet collection, calendar, months, milestones, habit history | None expected |
| **Later, optional** | Year in Bloom, letters to my future self, seasonal themes, photo memories, story pictures, vision board | Decided then |

## Limits and privacy
- Notifications for the letter are possible but not included. You would open the app on Sunday.
- "Save as a picture" uses the iPhone share sheet. It must be tested on your real phone.
- The picture is made on your device and never uploaded. It shows flowers, numbers and dates, not habit names, unless you choose to add them.
- Finished weeks hold private data. They get the same protection as the journal: only you can read them, and only database functions can write them.
- Photos in the journal would need file storage and its own privacy rules, so they wait.
