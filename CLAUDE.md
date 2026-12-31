# Working rules for Becoming Juli

The owner is a Computer Science student who wants to understand the code. Explain decisions in plain language and prefer simple code over clever code.

## Hard limits
- **Zero added cost.** No paid services, paid APIs or Apple Developer Program.
- **Never use an existing Supabase organization.** Work only in the separate personal organization created for this app in Phase 2.
- **Ask before** creating a GitHub repo, pushing, deploying, or creating any external resource.
- **One phase at a time.** Stop at the end of each phase for approval.
- Use only connectors this project needs (Supabase, from Phase 2). Do not open email, social or other personal accounts.
- Never commit secrets, device tokens, personal information or real journal entries. Commit with the GitHub `noreply` address already set in this repo.

## Product truths
- Habits are fully customizable. Examples are for demos only and are never added to an account automatically.
- Redirection is voluntary. Never write copy that says the app blocks, closes, tracks or measures other apps.
- Creator Mode records an intention. It cannot tell creating from scrolling.
- Use official Shortcuts actions only, with no undocumented URL schemes.

## Code
- React, TypeScript, Vite, CSS Modules. TypeScript stays on 6.0 and ESLint on 9 until the lint plugins support newer versions.
- Organize by feature: `src/features/<name>/`. Shared UI goes in `src/components/`.
- From Phase 2, database functions own the rules for habits, wallet and gate. The browser only asks.
- Every database change is a new file in `supabase/migrations/`. Never edit one that has been applied online. Then run `npm run db:reset` and `npm run db:types`.
- New tables: enable RLS, add policies, grant only the needed columns, and add tests proving a second user is kept out.
- Store timestamps, not ticking counters, for anything timed.

## Before calling work done
Run `npm run lint`, `npm test`, `npm run test:db`, `npm run build` and `npm run test:e2e`. Look at the result at 390px and 1280px wide. Update `TASKS.md` and any document the change affects.
