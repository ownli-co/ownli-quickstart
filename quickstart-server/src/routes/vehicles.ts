import { Router } from 'express';
import { ownliAdminFetch } from '../ownliClient.js';

// Admin-scope vehicle creation. Used by /api/demo/bootstrap when the test
// user has no vehicle, and also exposed directly as reference.
export const vehiclesRouter = Router();

vehiclesRouter.post('/', async (req, res) => {
  try {
    const created = await ownliAdminFetch('api/vehicles', {
      method: 'POST',
      body: JSON.stringify(req.body),
    });
    res.json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'create vehicle failed';
    res.status(500).json({ error: message });
  }
});
