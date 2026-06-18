# react-quickstart

React + Vite web UI that demonstrates the Ownli API. Pairs with `../quickstart-server`.

## Setup

```sh
cp .env.example .env        # defaults work if server is on :3001
npm install
npm run dev
```

Then open http://localhost:5173.

Start `../quickstart-server` in another terminal first — this app fetches its user token from there.

## What it does

1. **Token** — server mints a user-scope JWT. Response includes `userId`. Cached with expiry tracking.
2. **List vehicles** — `GET api/users/by-id/{userId}/vehicles`. Picks the first for the demo.
3. **Seed (only if needed)** — if step 2 is empty, calls `/api/demo/seed-vehicle` on the server (admin scope).
4. **User summary** — `GET api/users/{userId}/summary`. Reads the per-vehicle `mileageCheckinSummary.checkinUnlocked` / `conditionCheckinSummary.checkinUnlocked` and top-level `proofOfAddressCheckins.checkinUnlocked` to gate each check-in card.
5. **Mileage check-in** — 2 photos (license plate + odometer). `POST api/photo/upload` ×2, then `POST api/vehicles/checkin/mileage`.
6. **Condition check-in** — 4 photos (Front, Back, DriverSide, PassengerSide). `POST api/photo/upload` ×4, then `POST api/vehicles/checkin/condition`.
7. **Proof of address** — document photo + address form + optional home photos. `POST api/photo/upload` ×(1–3), then `POST api/users/checkin/proof-of-address`.
8. **Rewards** — `GET api/users/by-id/{userId}/rewards/confirmed` + `GET api/rewards/products` + `GET api/users/by-id/{userId}/rewards` (activity), then `POST api/users/by-id/{userId}/rewards/claim` to claim.
9. **Payouts** — `GET api/users/by-id/{userId}/payouts` shows claim history.
10. **Marketplace** — `GET api/marketplace/categories` (user scope) lists categories; clicking one calls `/api/demo/marketplace-link/{slug}` on the server, which proxies `POST api/marketplace/links/category/{slug}` (admin scope) and returns a one-time handoff URL the browser opens in a new tab.

Everything from step 2 onward runs user-scope direct from the browser, except the marketplace handoff-link generation (step 10). Only step 1 (token), step 3 (seed), and step 10's link call involve the server.

## Environment

| Var | Default |
|-----|---------|
| `VITE_SERVER_URL` | `http://localhost:3001` |
| `VITE_OWNLI_BASE_URL` | `https://api.sandbox.ownli.app` |

## Files worth reading

- `src/api/ownli.ts` — user-token manager + the three capability calls (mileage, rewards, claim). This is the copy-pasteable reference for your own integration.
- `src/api/server.ts` — trivial client for the local proxy.
- `src/App.tsx` — UI only; no business logic beyond error surfacing.
