import { Router } from 'express';
import { ownliAdminFetch } from '../ownliClient.js';

// Reference endpoint. The demo flow does NOT call this — user creation is
// triggered by your own auth system when your user signs up. Shipped here
// so integrators can see the exact shape to implement on their backend.
export const usersRouter = Router();

usersRouter.post('/', async (req, res) => {
  try {
    const created = await ownliAdminFetch('api/users?returnExistingUserIfExists=true', {
      method: 'POST',
      body: JSON.stringify(req.body),
    });
    res.json(created);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'create user failed';
    res.status(500).json({ error: message });
  }
});
