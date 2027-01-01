# Design system: A Life in Bloom

A personal botanical journal. Each habit has a flower that grows from seed to bloom with real progress. That growth is the reward, so there are no badges, points or confetti.

Previews the owner chose from: `design/bloom/index.html` and `design/bloom/desktop.html` ("My suggestion: 1 + 2"). Older directions: `design/directions/index.html`.

## Color
Defined once, in `src/styles/tokens.css`. `tokens.test.ts` checks that every text color is readable on every paper.

| Token | Use |
|---|---|
| `--cream`, `--page`, `--cream-deep` | Page, lighter paper for fields, pressed areas |
| `--desk` | The paper behind the book, with watercolor stains and flowers looking over its edge. The book fills the rest of the window |
| `--today`, `--habits`, `--wallet`, `--growth`, `--journal`, `--settings` | The colored paper and tab of each section: pink, sage, lavender, butter, beige, parchment |
| `--rule` | Dashed dividing lines |
| `--ink`, `--ink-soft`, `--plum` | Main text, secondary text, handwriting |
| `--sage-deep`, `--on-sage` | Main button and its text; links |
| `--olive`, `--rose`, `--voucher` | Decoration only, **never text** |
| `--grain` | Faint paper texture |

`Layout` sets `--section` to the color of the open section.

The watercolor (`src/assets/watercolor-*.webp`) is painted by `node design/watercolor.mjs`. On the pages it is only a shape, and `--section` is the paint. So no spot is darker than the section's own color, and all text stays readable.

## Type
- **Sorts Mill Goudy** for headings and habit names. **Figtree** for reading and controls. **La Belle Aurore** for a few handwritten words, never for instructions.
- All are free (SIL Open Font License) and served from the app, so no font company sees visits.

## Layout
| Width | Layout |
|---|---|
| Under 700px (iPhone) | Five bottom tabs, settings at the top, colored sheet with a torn edge |
| 700 to 999px (iPad upright) | A journal with five divider tabs, one page |
| From 1000px (iPad sideways, Mac) | The open book, always as tall as the window: colored page on the left, content on the right, cut into pages to turn |
| From 1000px but under 600px tall | The open book, scrolling |

## Components
| Component | Use |
|---|---|
| `Page` | Both pages of the book: heading, handwritten `note`, `lead` or `flower` on the left, `children` on the right |
| `Leaves` | The right page of the book. CSS columns cut the content into pages; buttons, arrow keys, trackpad and swipes turn them |
| `SectionMenu` | The pages inside the open tab, at the top of `Page`. Swiped sideways on a phone, on two lines if needed on a Mac. `src/app/sections.ts` lists the pages and says where each back button goes |
| `Plant` | One of 21 flowers as `seed`, `sprout`, `bud` or `bloom`. Drawings are in `src/lib/flora.ts` |
| `Garden` | All of today's habits as plants |
| `Bouquet` | One stem for every bloom of a week, drawn by `drawBouquet` in `src/lib/flora.ts` |
| `Calendar` | A month of five-petal flowers that grow with the number of blooms |
| `YearGrid` | A square for every day. The six mood colors in `src/features/color/moods.ts` stay different with color blindness; the list beside it says the same in words |
| `UsageChart` | One color for all bars, the newest darker and bold, a number on each |
| `EmptyState` | A plant and what will appear there |
| `RowLink` | Full-width link to another page |
| `Button` | `main` for the one main action, `pill` in a list, `quiet` for the rest |
| `Field`, `TextArea` | Text input with its label and optional hint |
| `QueryNotice` | Loading, offline or failed, when there is nothing else to show |
| `Icon` | Interface icons, with a text label or a name for screen readers |

## Motion
A flower grows when you finish a habit, and a page turns between sections in the open book. On a computer, moving the cursor makes a small breeze that bends the flowers near it (`src/features/garden/breeze.ts`). On Today a hedgehog, a rabbit and two butterflies come by (`Visitors.tsx`); they are only decoration. All of this is off when the device asks for reduced motion. Settings also has a switch for the breeze and the animals, kept on that device.

## Rules
- Text contrast at least 4.5:1. Touch targets at least 44px. Visible keyboard focus.
- Never show status by color or drawing alone: a blooming habit also says "Done".
- Flower meanings are suggestions. Any flower can belong to any habit.
- Hover styles only for a mouse; every control has a pressed style.
- Light theme only for now.
- Copy is calm and plain. No guilt, no exclamation marks, no claims to block or measure other apps.
