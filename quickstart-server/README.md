# quickstart-server

Tiny Node + Express proxy for the Ownli React quickstart. Holds your admin credentials server-side and exposes the minimum surface the web UI needs.

**Sandbox-only.** This is a local-dev convenience, not a production backend. No auth on the proxy itself.

## Setup

```sh
cp .env.example .env        # fill in the four values Ownli gave you
npm install
npm run dev
```

Expect: `quickstart-server listening on http://localhost:3001`.

## Environment

| Var | Source |
|-----|--------|
| `OWNLI_CLIENT_ID`, `OWNLI_CLIENT_SECRET`, `OWNLI_PARTNER_ID` | Ownli onboarding (support@ownli.co) |
| `OWNLI_USER_ID` | Pre-provisioned test user, also from onboarding |
| `OWNLI_BASE_URL` | `https://api.sandbox.ownli.app` (default) |
| `PORT` | `3001` (default) |
| `CORS_ORIGIN` | `http://localhost:5173` (default — Vite) |

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/ownli/token` | Mints a user-scope JWT. Returns `{ access_token, token_type, expires_in, userId }`. The UI calls this on page load and uses the token directly against Ownli. |
| `POST` | `/api/demo/seed-vehicle` | Admin-scope fallback. Creates a demo vehicle for `OWNLI_USER_ID`. The UI calls this **only** if its user-scope vehicle list comes back empty. Non-idempotent — every call creates a new vehicle. |
| `POST` | `/api/users` | **Reference only.** Proxies `POST /api/users?returnExistingUserIfExists=true` (admin scope). The demo flow does not call this — user creation is triggered by your own auth system in production. |
| `POST` | `/api/vehicles` | **Reference only.** Admin vehicle creation. The seed-vehicle route is how the demo actually uses this; this one is exposed for integrators to see the raw shape. |

## Why is this here at all?

The Ownli integration guide requires admin credentials to stay server-side: mobile/web apps call a backend relay for user-scope tokens. This server is the prefab version of that relay so a prospect can try the API in 10 minutes without writing their own.

In a real integration you'll replace this with your actual backend. See `routes/users.ts` for the exact shape to implement when your user signs up.
