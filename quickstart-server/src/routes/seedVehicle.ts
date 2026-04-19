import { Router } from 'express';
import { ownliAdminFetch } from '../ownliClient.js';

const USER_ID = process.env.OWNLI_USER_ID;
if (!USER_ID) {
  throw new Error('OWNLI_USER_ID must be set in .env.');
}

// POST /api/demo/seed-vehicle
// Admin-scope fallback. The UI calls this only when its user-scope vehicle
// list returns empty. Non-idempotent: every call creates a new vehicle.
export const seedVehicleRouter = Router();

seedVehicleRouter.post('/', async (_req, res) => {
  try {
    const created = await ownliAdminFetch('api/vehicles/create/by-vin', {
      method: 'POST',
      body: JSON.stringify({
        userId: USER_ID,
        licensePlate: 'DEMO-001',
        make: 'Demo',
        model: 'Quickstart',
        year: '2024',
        state: 'CA',
        vin: 'DEMO00000000000001',
      }),
    });
    res.json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'seed vehicle failed';
    res.status(500).json({ error: message });
  }
});
