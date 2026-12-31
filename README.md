# Becoming Juli

*Build a life you love more than the screen you scroll.*

A mobile-first web app that puts intentional habits before social media. You choose your habits, finish them, earn minutes, and decide how to spend them.

**Status:** Phase 1, foundation. The app opens and navigates, but saves nothing yet.

**Live:** https://julymichy14.github.io/becoming-juli/

## Run it

Needs Node 22.22 or newer.

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run lint` | Checks code style, React rules and accessibility mistakes |
| `npm test` | Runs unit and component tests |
| `npm run build` | Checks types and builds for production |
| `npm run test:e2e` | Runs browser tests against the production build |
| `npm run icons` | Redraws the app icons |

Browser tests need a one-time `npx playwright install webkit chromium`.

## What it cannot do

On iPhone, Apple Shortcuts can send you to Becoming Juli when you open an app you chose. **This is voluntary redirection, not blocking.** You can turn it off, it cannot close another app, and it cannot measure real social media use.

## Documents

[Product spec](PRODUCT_SPEC.md) · [Design system](DESIGN_SYSTEM.md) · [Roadmap](ROADMAP.md) · [Tasks](TASKS.md) · [Test plan](TEST_PLAN.md) · [Working rules](CLAUDE.md)
