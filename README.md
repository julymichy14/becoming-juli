# Becoming Juli

*Build a life you love more than the screen you scroll.*

A mobile-first web app that puts intentional habits before social media. You choose your habits, finish them, earn minutes, and decide how to spend them.

**Status:** Phase 4, focus timers. You can plan habits and finish them on Today, with a timer if you like. The wallet arrives in Phase 5.

**Live:** https://julymichy14.github.io/becoming-juli/

## Run it

Needs Node 22.22 or newer, and Docker Desktop running for the local database.

```sh
npm install
npm run db:start          # the first run takes a few minutes and uses about 5.5 GB of disk
cp .env.example .env.local # then paste the publishable key that db:start printed
npm run dev
```

There is no sign-up page. Add a local account at http://127.0.0.1:54323 under Authentication.

| Command | What it does |
|---|---|
| `npm run lint` | Checks code style, React rules and accessibility mistakes |
| `npm test` | Runs unit and component tests |
| `npm run build` | Checks types and builds for production |
| `npm run test:db` | Tests the database rules, including who can see what |
| `npm run test:e2e` | Runs browser tests against the production build and local database |
| `npm run db:reset` | Rebuilds the local database from the migrations, deleting local data |
| `npm run db:types` | Updates the TypeScript types after a database change |
| `npm run db:stop` | Stops the local database |
| `npm run icons` | Redraws the app icons |

Browser tests need a one-time `npx playwright install webkit chromium`.

## What it cannot do

On iPhone, Apple Shortcuts can send you to Becoming Juli when you open an app you chose. **This is voluntary redirection, not blocking.** You can turn it off, it cannot close another app, and it cannot measure real social media use.

## Documents

[Product spec](PRODUCT_SPEC.md) · [Design system](DESIGN_SYSTEM.md) · [Roadmap](ROADMAP.md) · [Tasks](TASKS.md) · [Test plan](TEST_PLAN.md) · [Working rules](CLAUDE.md)
