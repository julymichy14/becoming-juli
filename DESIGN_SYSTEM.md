# Design system: Herbarium

A page from a botanist's notebook. Each habit has a plant: a line drawing until the habit is done, then colored in. That change is the reward, so there are no badges, points or confetti.

The other directions considered are in `design/directions/index.html`.

## Color
Defined once, in `src/styles/tokens.css`.

| Token | Use |
|---|---|
| `--cream` | Page background |
| `--cream-deep` | Selected and pressed areas |
| `--rule` | Thin dividing lines |
| `--ink`, `--ink-soft` | Main and secondary text |
| `--sage-deep`, `--on-sage` | Main button and its text; links |
| `--leaf`, `--petal`, `--mauve`, `--pollen` and light versions | Drawings only, **never text** |

## Type
- **Sorts Mill Goudy** for headings and habit names. **Figtree** for everything else.
- Both are free (SIL Open Font License) and served from the app, so no font company sees visits.

## Layout
- Thin lines separate content. No cards, shadows or gradients.
- iPhone: four bottom tabs, settings gear at the top. From 800px wide: a sidebar with all six sections.
- 24px side margins; text no wider than 62 characters.

## Components
| Component | Use |
|---|---|
| `Page` | Top bar, heading and browser tab title |
| `Plant` | `olive`, `fern`, `cosmos`, `lavender`; `colored` when done, `progress` while a timer runs |
| `EmptyState` | Uncolored plant and what will appear there |
| `RowLink` | Full-width link to another page |
| `Button` | `main` for the one main action, `quiet` for the rest |
| `Field`, `TextArea` | Text input with its label and optional hint |
| `QueryNotice` | Loading, offline or failed, when there is nothing else to show |
| `Icon` | Interface icons, always with a text label |

## Rules
- Text contrast at least 4.5:1. Touch targets at least 44px. Visible keyboard focus.
- Never show status by color alone: a colored plant also says "Done".
- Hover styles only for a mouse; every control has a pressed style.
- Light theme only for now.
- Copy is calm and plain. No guilt, no exclamation marks, no claims to block or measure other apps.
