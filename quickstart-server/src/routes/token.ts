import { Router } from 'express';
import { mintUserToken } from '../ownliClient.js';

const USER_ID = process.env.OWNLI_USER_ID;
if (!USER_ID) {
  throw new Error(
    'OWNLI_USER_ID must be set in .env. Ownli provides this alongside your client keys.',
  );
}

export const tokenRouter = Router();

tokenRouter.post('/', async (_req, res) => {
  try {
    const { token, expiresIn } = await mintUserToken();
    res.json({
      access_token: token,
      token_type: 'Bearer',
      expires_in: expiresIn,
      userId: USER_ID,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'token mint failed';
    res.status(500).json({ error: message });
  }
});
