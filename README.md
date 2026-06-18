# Ownli Quickstart

A working, minimal integration with the [Ownli API](https://docs.ownli.co) — a React web app paired with a tiny Node proxy. Clone, paste four sandbox values, run two `npm` commands, and you've got a live demo of mileage + condition + proof-of-address check-ins, rewards, and claim.

## What's here

```
ownli-quickstart/
├── quickstart-server/   Node + Express + TS proxy. Holds admin credentials.
└── react-quickstart/    Vite + React + TS UI. Calls Ownli directly with a user token.
```

The React app runs in the browser with a short-lived **user-scope** JWT. It calls the Ownli API directly for everything a real client app would do: list vehicles, submit check-ins (with photo uploads), view rewards, claim. The Node proxy is tiny — it holds your admin credentials, mints the user token for the browser, and seeds a demo vehicle once if the test user doesn't have one.

That split mirrors what a production integration looks like: admin credentials live server-side, the app only sees user-scope tokens.

## Prerequisites

- Node 20+
- Four values from Ownli (email support@ownli.co to get them):
  - `clientId`
  - `clientSecret`
  - `partnerId`
  - A pre-provisioned test `userId`

## Run it

**Terminal 1** — server:

```sh
cd quickstart-server
cp .env.example .env     # paste the four values into .env
npm install
npm run dev              # listens on http://localhost:3001
```

**Terminal 2** — web:

```sh
cd react-quickstart
cp .env.example .env
npm install
npm run dev              # http://localhost:5173
```

Open http://localhost:5173. You should see:

1. **Setup** — user ID + vehicle ID (auto-seeded on first run if needed).
2. **Mileage check-in** — two photos (license plate + odometer).
3. **Condition check-in** — four photos (front, back, driver side, passenger side).
4. **Proof of address** — document photo + address form + optional home photos.
5. **Rewards & claim** — confirmed balance, pending/confirmed activity, products to claim against.
6. **Payouts** — claim history.
7. **Marketplace** — Ownli's marketplace categories; clicking one opens a hosted handoff URL in a new tab (link generated server-side with an admin token).

Each check-in card gates itself on the user's summary, so you'll only see the check-in options that are currently unlocked for your test user.

## Architecture

```
                                   ┌──────────────────────────┐
 list vehicles, summary,     ─────▶│  api.sandbox.ownli.app   │
 photo upload, check-in,            └──────────────────────────┘
 rewards, claim (user-scope)                    ▲
          ▲                                     │
          │        POST /api/ownli/token        │  mint user token,
 ┌────────────────────┐                         │  admin fallback:
 │  react-quickstart  │────────────────────────▶│  seed 1 vehicle
 │     (browser)      │  POST /api/demo/seed-   │
 └────────────────────┘  vehicle (if empty)     │
                                    ┌───────────┴──────────┐
                                    │  quickstart-server   │
                                    │    (holds creds)     │
                                    └──────────────────────┘
```

Steady state: every meaningful API call goes from the browser directly to Ownli with a user-scope JWT. The server is only touched at startup and when a demo vehicle is missing. See the [integration guide](https://docs.ownli.co/docs/api/integration-guide) for the full production pattern.

## Scope note: user creation

The quickstart **doesn't** demo creating a user. In production, your own auth system triggers that — when one of your users signs up in your app, your backend calls `POST /api/users?returnExistingUserIfExists=true` (admin-scope) and stores the `{ yourUserId → ownliUserId }` mapping. A quickstart can't simulate your auth, so Ownli pre-provisions a test user for each prospect.

The server still ships the user-creation route (`quickstart-server/src/routes/users.ts`) as reference code so you can see the exact shape to implement.

## Sandbox only

This setup is for sandbox evaluation. The `quickstart-server` has no authentication on its endpoints and isn't meant for deployment. When you build your real integration, the server disappears — its logic moves into your actual backend next to your existing auth.

## Folder READMEs

- [`quickstart-server/README.md`](./quickstart-server/README.md) — endpoints, env vars, why it exists.
- [`react-quickstart/README.md`](./react-quickstart/README.md) — what each screen does, which endpoints it hits.

## License

MIT — see [LICENSE](./LICENSE).
