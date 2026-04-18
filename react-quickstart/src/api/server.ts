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

export function fetchUserToken(): Promise<UserTokenResponse> {
  return post<UserTokenResponse>('/api/ownli/token');
}

export function seedVehicle(): Promise<SeededVehicle> {
  return post<SeededVehicle>('/api/demo/seed-vehicle');
}
