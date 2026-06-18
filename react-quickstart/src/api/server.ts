const SERVER_URL = (import.meta.env.VITE_SERVER_URL ?? 'http://localhost:3001').replace(/\/$/, '');

export type UserTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  userId: string;
};

export type SeededVehicle = {
  id: string;
  licensePlate?: string;
  make?: string;
  model?: string;
};

async function post<T>(path: string): Promise<T> {
  const resp = await fetch(`${SERVER_URL}${path}`, { method: 'POST' });
  if (!resp.ok) {
    const body = await resp.text().catch(() => '');
    throw new Error(`${path} failed (${resp.status}): ${body || resp.statusText}`);
  }
  return resp.json() as Promise<T>;
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const resp = await fetch(`${SERVER_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    let message = `${path} failed (${resp.status}): ${text || resp.statusText}`;
    try {
      const parsed = JSON.parse(text) as { error?: string };
      if (parsed.error) message = parsed.error;
    } catch {
      /* not JSON, keep default */
    }
    throw new Error(message);
  }
  return resp.json() as Promise<T>;
}

export function fetchUserToken(): Promise<UserTokenResponse> {
  return post<UserTokenResponse>('/api/ownli/token');
}

export function seedVehicle(): Promise<SeededVehicle> {
  return post<SeededVehicle>('/api/demo/seed-vehicle');
}

export type GrantedReward = {
  id: string;
  userId: string;
  amount: number;
  type: 'Custom';
  actionCode: string;
  clientReference: string;
  status: 'Confirmed';
  dateRewarded: string;
  idempotentReplay: boolean;
};

export function grantReward(args: {
  amount: number;
  actionCode: string;
  clientReference: string;
}): Promise<GrantedReward> {
  return postJson<GrantedReward>('/api/demo/grant-reward', args);
}

export type MarketplaceLink = {
  url: string;
};

// Admin-scope on Ownli, so it's proxied through the server. Returns a one-time
// handoff URL the browser opens to enter Ownli's hosted marketplace.
export function createCategoryLink(slug: string): Promise<MarketplaceLink> {
  return post<MarketplaceLink>(`/api/demo/marketplace-link/${encodeURIComponent(slug)}`);
}
