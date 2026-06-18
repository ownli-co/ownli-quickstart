import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { tokenRouter } from './routes/token.js';
import { seedVehicleRouter } from './routes/seedVehicle.js';
import { grantRewardRouter } from './routes/grantReward.js';
import { marketplaceLinkRouter } from './routes/marketplaceLink.js';
import { usersRouter } from './routes/users.js';
import { vehiclesRouter } from './routes/vehicles.js';

const PORT = Number(process.env.PORT ?? 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

app.use((req, _res, next) => {
  console.log(`[server] ← ${req.method} ${req.path}`);
  next();
});

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.use('/api/ownli/token', tokenRouter);
app.use('/api/demo/seed-vehicle', seedVehicleRouter);
app.use('/api/demo/grant-reward', grantRewardRouter);
app.use('/api/demo/marketplace-link', marketplaceLinkRouter);
app.use('/api/users', usersRouter);
app.use('/api/vehicles', vehiclesRouter);

app.listen(PORT, () => {
  console.log(`quickstart-server listening on http://localhost:${PORT}`);
  console.log(`CORS origin allowed: ${CORS_ORIGIN}`);
});
