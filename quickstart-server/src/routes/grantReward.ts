import { Router } from 'express';
import { ownliAdminFetch } from '../ownliClient.js';

const USER_ID = process.env.OWNLI_USER_ID;
if (!USER_ID) {
  throw new Error('OWNLI_USER_ID must be set in .env.');
}

type GrantBody = {
  amount: number;
  actionCode: string;
  clientReference: string;
};

// POST /api/demo/grant-reward
// Admin-scope. Forces userId from env so the proxy cannot be used to grant
// rewards to arbitrary users. The UI provides amount, actionCode, and
// clientReference; the server stamps userId and forwards to Ownli.
export const grantRewardRouter = Router();

grantRewardRouter.post('/', async (req, res) => {
  const { amount, actionCode, clientReference } = (req.body ?? {}) as Partial<GrantBody>;
  if (typeof amount !== 'number' || !actionCode || !clientReference) {
    res
      .status(400)
      .json({ error: 'amount (number), actionCode, and clientReference are required.' });
    return;
  }
  try {
    const result = await ownliAdminFetch('api/rewards/grant', {
      method: 'POST',
      body: JSON.stringify({ userId: USER_ID, amount, actionCode, clientReference }),
    });
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'grant reward failed';
    const status = (err as { status?: number }).status ?? 500;
    res.status(status).json({ error: message });
  }
});
