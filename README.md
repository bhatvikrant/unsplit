# UnSplit

Split shared expenses with friends, flatmates and travel groups. Every feature
is free: unlimited expenses, every split method, itemized bills, receipt
scanning, currency conversion, charts, search, export, no ads.

Built with React 19, TypeScript, Vite, Tailwind 4, shadcn/ui, Framer Motion
and [Convex](https://convex.dev) (database, functions, realtime, auth, files,
cron). Built with the Replica skill pack; the recon map, architecture and
design tokens are in `replica/`.

## Run it locally

```bash
npm install
npm run auth:setup        # once: generates JWT keys and sets SITE_URL on the dev deployment
npm run dev:all           # Convex local backend + Vite on http://localhost:5173
```

`npm run dev:all` uses an anonymous local Convex deployment: no account needed,
and `.env.local` stays pointed at it. The e2e suite runs against this setup.

To develop against the Convex cloud dev deployment instead:

```bash
npx convex dev --once --env-file .env.cloud.local   # once: logs you in, picks/creates the project
npm run auth:setup -- --cloud                       # keys + SITE_URL on that deployment
npm run dev:cloud                                   # cloud backend + Vite (mode "cloud")
```

`.env.cloud.local` is git-ignored and holds only the deployment name and URLs.
Keeping it separate matters: if `.env.local` ever names a cloud deployment,
`npm run dev:all` silently uses that deployment instead of the local one.

## Offline

The app works without a connection, including after a reload, and syncs
when it is back. Three pieces, all under `src/offline/`:

- **Cache**: the last server result of every query the UI has shown is kept
  in IndexedDB. `useQuery` (from `@/lib/convex`, a drop-in for the one in
  `convex/react`) answers from it whenever the live subscription has nothing.
- **Outbox**: every write goes through `useMutation` (also from
  `@/lib/convex`) into a durable queue. Online it still waits for the server,
  so forms show validation errors inline. Offline it returns at once with a
  temporary id, and `overlay.ts` lays the queued change over the cached
  results: new expenses appear in lists, detail pages and balances; edits,
  deletes, restores, payments, groups, members, friends, comments and
  settings all behave the same way. Rows that haven't synced show a small
  cloud-off icon.
- **Sync**: `sync.ts` drains the queue in order as soon as the socket is up,
  maps temporary ids to real ones (links keep working), and tells the user
  with a toast if the server rejects something. Create-type mutations carry a
  `clientKey`, so a replay after a reload mid-sync cannot duplicate anything
  (`convex/lib/idempotency.ts`).

The service worker (vite-plugin-pwa, production builds only) precaches the
app shell and caches receipts and avatars as they are seen. Things that need
the server say so instead of hanging: receipt scanning, currency conversion,
reminders, exports, file uploads, invite links of groups created offline.

## Install on a phone

UnSplit is a PWA: the manifest and icons come from `vite.config.ts`, the iOS
meta tags from `index.html`. On Android (Chrome, Edge, Samsung Internet) the
browser fires `beforeinstallprompt`; `src/lib/install.ts` keeps that event so
the Install button in the banner and on the Account page can open the
browser's own dialog. iPhones have no such API, so there the same button
shows the Share → Add to Home Screen steps. Once installed the app runs full
screen, starts on `/dashboard`, has an "Add expense" shortcut on the Android
icon (`/dashboard?add=expense`), and a new build is offered with an "Update"
toast rather than reloading under the user.

Icons are rendered from `public/icon.svg` with `npm run icons` (Playwright's
Chromium): rounded ones for browsers, full-bleed maskable ones for Android,
and a 180px `apple-touch-icon.png` with no transparency for iOS.

## From UnMoney

[UnMoney](https://github.com/bhatvikrant/unmoney) can hand entries over to be split here: it opens `/expenses/new#unmoney=…` with them in the URL fragment, the add-expense form starts from them (several entries become an itemised expense), and once saved the browser goes back to UnMoney with the expense's id so its entries can link to it (`src/lib/handoff.ts`). Set `VITE_UNMONEY_URL` to point the way back at a local UnMoney.

The other way, an expense's page you paid for has **Add to UnMoney** beside what you paid: it opens UnMoney's new-entry form (`/t/new?amount=…&date=…&time=…&note=…`) with what you paid, the day and time it was added, and the description filled in, for you to pick the payment method and category and save. The expense's id goes along (`unsplit=…`), so the saved entry links back to it. Deleting such an expense says it is in UnMoney too and, once deleted here, opens UnMoney on that entry's delete question (`/unsplit/deleted?expense=…`); which expenses were sent is remembered on the device.

## Test

```bash
npm test              # unit: split engine, money, offline overlay
npm run test:e2e      # Playwright, with `npm run dev:all` running (see below)
npm run typecheck
```

### Signing in from the e2e suite

The app only has Google sign-in, which a test cannot drive, so the suite signs
up and logs in with email and password through a test-only path that
production never has:

- `convex/auth.ts` adds Convex Auth's `Password` provider only when the
  deployment has `E2E_AUTH=1` **and** is a local one (`npx convex dev` on
  127.0.0.1). Production and preview deployments never get the variable, and
  the URL check means it cannot be switched on in the cloud by mistake.
- `src/pages/Auth.tsx` exposes `window.__e2eSignIn` for the helpers in
  `tests/e2e/helpers.ts`, only in Vite dev builds and in builds made with
  `VITE_E2E_AUTH=1`. Production builds compile it out.

Once per local deployment, with `npm run dev:all` running:

```bash
npx convex env set E2E_AUTH 1
```

The accounts the suite creates (`*@unsplit.test`) exist only in that local
database.

The offline spec also runs against the production build to cover the
service worker (reload with no network); that build needs the hook:

```bash
VITE_E2E_AUTH=1 npm run build && npm run preview     # serves dist/ on :4173
npm run test:e2e:offline
```

## Deploy

Production runs the Convex backend on a cloud deployment and the static `dist/`
on Vercel. The live instance is https://unsplit.vikrantbhat.com (Convex project
`vikrant-bhat/unsplit`, EU West; `unsplit.vercel.app` redirects there). Once the
project is set up, merging to `main` is the release: Vercel builds it and that
build pushes the Convex functions, so backend and frontend go out together (see
"Every release"). `npm run deploy` is only the manual fallback.

### First time

1. **Convex project**: `npx convex dev --once --env-file .env.cloud.local`.
   It logs you in, asks for a region, creates the project and a dev deployment,
   and writes `.env.cloud.local`.
2. **Production backend**: `npx convex deploy -y --env-file .env.cloud.local`
   creates the production deployment and pushes the functions. Note the
   `https://<name>.convex.cloud` URL it prints: `<name>.convex.site` is the
   `CONVEX_SITE_URL` used below.
3. **Vercel project**: `npm i -g vercel`, `vercel login`, `vercel link --yes`
   (creates the project, Vite preset). `vercel.json` sets the build command to
   `npx convex deploy -y --cmd 'npm run build' && node scripts/convex-preview-env.mjs`
   (the second part only does something on previews) and the SPA rewrite.
4. **First deploy**: `npm run deploy`. It builds locally with the Vercel CLI (which
   runs the Convex deploy and `vite build` against the production URL) and
   uploads the prebuilt output to production. The first run prints the public
   URL (`https://<project>.vercel.app`). Later releases go out from `main`
   (step 9); this manual path only works on a machine with `.env.cloud.local`,
   the Vercel CLI and the linked project.
5. **Auth keys and site URL**: `SITE_URL=https://<your public url> ./scripts/setup-auth-env.sh --prod`.
   Check `https://<CONVEX_SITE_URL>/.well-known/jwks.json` returns 200.
6. **Google sign-in**: in [Google Cloud Console → APIs & Services → Credentials](https://console.cloud.google.com/apis/credentials)
   create an OAuth client ID of type *Web application* with the authorised
   redirect URI `https://<CONVEX_SITE_URL>/api/auth/callback/google` (configure
   the consent screen first if asked; External, with your email as test user
   until you publish it). Then:
   `npm run env:prod -- set AUTH_GOOGLE_ID <client id>` and
   `npm run env:prod -- set AUTH_GOOGLE_SECRET <client secret>`.
7. **Email** (Resend, through the `@convex-dev/resend` component; see `convex/lib/email.ts`):
   - In [Resend](https://resend.com) add the sending domain (production uses
     `unsplit.vikrantbhat.com`, region Tokyo) and add the DKIM TXT and the two
     `rsend`/`send` CNAMEs it shows, *DNS only* in Cloudflare, plus a `_dmarc` TXT
     if the zone has none. Then *Verify DNS records*.
   - Create a *Sending access* API key limited to that domain, copy it, and
     `pbpaste | npm run env:prod -- set RESEND_API_KEY` (stdin keeps it out of
     your shell history). `npm run env:prod -- set EMAIL_FROM "UnSplit <notifications@unsplit.vikrantbhat.com>"`.
   - Add a Resend webhook to `https://<CONVEX_SITE_URL>/resend-webhook` with the
     `email.sent`, `delivered`, `delivery_delayed`, `bounced`, `complained` and
     `failed` events, copy its signing secret and
     `pbpaste | npm run env:prod -- set RESEND_WEBHOOK_SECRET`. Hard bounces and
     spam complaints then land in the `emailSuppressions` table and those
     addresses are never emailed again.
   - Resend's free plan sends 100 emails a day. The app stops itself at
     `EMAIL_DAILY_CAP` (default 95) and gives activity emails only three quarters
     of that, so invites and reminders still go out. Raise it after upgrading.
   - `RESEND_TEST_MODE=1` on a deployment limits it to Resend's test addresses
     (`delivered@resend.dev` and friends). Without `RESEND_API_KEY`, emails are
     only logged.
8. **Receipt scanning**: create a key in the [Claude Console](https://console.anthropic.com/settings/keys)
   and `npm run env:prod -- set ANTHROPIC_API_KEY sk-ant-...`.
9. **Builds on Vercel's side**: the Vercel project is connected to
   [github.com/bhatvikrant/unsplit](https://github.com/bhatvikrant/unsplit)
   (`vercel git connect`), with `main` as the production branch. Vercel needs a
   *Production* deploy key from the Convex dashboard → Settings → Deploy keys:
   `vercel env add CONVEX_DEPLOY_KEY production` and paste it. Every push to
   `main` then runs the same build command on Vercel and deploys to production;
   other branches get preview deployments (see below).

Each `npm run env:prod -- set` takes effect immediately; no redeploy needed. The
helper scripts read the project from `.env.cloud.local`, so `.env.local` can stay
on the anonymous local deployment.
Custom domain: production runs on `https://unsplit.vikrantbhat.com` (a *DNS
only* CNAME in Cloudflare to the target Vercel shows under Project → Domains),
and `unsplit.vercel.app` 308-redirects there, keeping the path. After changing
the domain, `npm run env:prod -- set SITE_URL https://<new domain>`, or Google
sign-in sends people back to the old one.

### Preview deployments

Every push to a branch other than `main` gets a Vercel preview build, and that
build gets its own Convex preview deployment (`preview/<branch>` in the Convex
dashboard) with its own empty database, so a PR can be tried without touching
production data. What makes that work:

1. **Preview deploy key**: in the Convex dashboard → project `unsplit` →
   Settings → Deploy keys, generate a *preview* deploy key (the CLI can only
   make production and dev keys), then `vercel env add CONVEX_DEPLOY_KEY preview`
   and paste it. With it, `npx convex deploy` on Vercel creates or updates the
   branch's preview deployment instead of production. Without it, preview builds
   fail with "Vercel build environment detected but no Convex deployment
   configuration found".
2. **Env vars on the preview backend**: a fresh Convex preview deployment has no
   env vars, so after the deploy `scripts/convex-preview-env.mjs` sets
   `SITE_URL` to the branch's Vercel URL, generates `JWT_PRIVATE_KEY` and `JWKS`
   once per preview (kept across redeploys so sessions survive), and copies
   `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`,
   `ANTHROPIC_API_KEY` and `ANTHROPIC_MODEL` from Vercel's *Preview* env vars
   when they are set there (`vercel env add <NAME> preview`). Missing ones are
   listed in the build log and the feature stays off on that preview. Google
   sign-in on a preview also needs that preview's
   `https://<preview deployment>.convex.site/api/auth/callback/google` added as
   an authorised redirect URI in Google Cloud, since every preview deployment
   has its own `convex.site` host.
3. **Cleanup**: Convex only garbage-collects preview deployments days later, so
   `.github/workflows/delete-convex-preview.yml` deletes the merged branch's one
   as soon as its PR merges. It needs a `CONVEX_ACCESS_TOKEN` repo secret: in the
   Convex dashboard go to Team settings → Access tokens, create one, then
   `gh secret set CONVEX_ACCESS_TOKEN`. To clean up by hand (uses your
   `npx convex login` token):

   ```bash
   node scripts/delete-convex-preview.mjs feat/some-branch     # add --dry-run to only list
   git branch -r --merged main | sed 's#.*origin/##' | grep -v '^main$' | xargs node scripts/delete-convex-preview.mjs
   ```

Production env vars are never read or written by any of this: the production
deploy key is only in Vercel's *Production* env, and the script exits at once
unless `VERCEL_ENV` is `preview`.

### Every release

Open a PR. CI (`.github/workflows/ci.yml`) runs the typecheck, lint and unit
tests on it, and Vercel builds a preview with its own Convex preview deployment.
Merging to `main` is the deploy: Vercel builds `main` with the command in
`vercel.json`, which runs `npx convex deploy` first and then publishes the
frontend, so the functions and the app that calls them always change together.

To confirm a release landed:

```bash
gh api repos/bhatvikrant/unsplit/commits/<sha>/status --jq '.statuses[] | "\(.context): \(.state)"'   # "Vercel: success"
curl -sI https://unsplit.vikrantbhat.com/ | grep -i x-frame-options                                  # the headers from vercel.json
CONVEX_DEPLOYMENT=prod:<production deployment> npx convex function-spec                              # what is live on the backend
```

(The production deployment's name is `PROD_DEPLOYMENT` in `scripts/delete-convex-preview.mjs`.)

Fallback, when Vercel's build fails or the Git integration is off:
`npm run typecheck && npm test && npm run deploy`, from a machine with
`.env.cloud.local`, the Vercel CLI and the linked project (steps 1 and 3 above).

### Smoke test after deploying

Sign in with Google on the public URL, add a friend by email
and check the invite arrives, scan a receipt, convert a group to another currency.

## Layout

```
convex/            backend: schema, functions, cron, auth
convex/lib/        pure modules shared with the client: split engine, money, categories, currencies
src/               Vite app: pages, dialogs, components, hooks
replica/           recon map, feature matrix, architecture, design tokens, build log, test plan
tests/unit         vitest
tests/e2e          Playwright
scripts/           auth key generation, deploy
```
