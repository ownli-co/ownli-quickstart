import { Router } from 'express';
import { ownliAdminFetch } from '../ownliClient.js';

// Generating a marketplace handoff link is an ADMIN-scope operation, so it must
// run on the server — never expose admin credentials to the browser.
//
// In production you pass the SIGNED-IN user's real identity (email or phone).
// The quickstart can't simulate your auth, so it uses a fixed demo identity,
// overridable via .env. At least one of email or phone is required by Ownli.
const DEMO_USER = {
  email: process.env.OWNLI_USER_EMAIL ?? 'quickstart-demo@ownli.co',
  firstName: process.env.OWNLI_USER_FIRST_NAME ?? 'Quickstart',
  lastName: process.env.OWNLI_USER_LAST_NAME ?? 'Demo',
};

type MarketplaceLink = { url: string };

// POST /api/demo/marketplace-link/:slug
// Proxies POST /api/marketplace/links/category/{slug} (admin scope) and returns
// { url } — a one-time handoff URL the browser opens to enter Ownli's marketplace.
export const marketplaceLinkRouter = Router();

marketplaceLinkRouter.post('/:slug', async (req, res) => {
  const { slug } = req.params;
  try {
    const link = await ownliAdminFetch<MarketplaceLink>(
      `api/marketplace/links/category/${encodeURIComponent(slug)}`,
      { method: 'POST', body: JSON.stringify({ user: DEMO_USER }) },
    );
    res.json(link);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'marketplace link failed';
    const status = (err as { status?: number }).status ?? 500;
    res.status(status).json({ error: message });
  }
});
