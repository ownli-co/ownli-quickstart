import 'dotenv/config';

const BASE_URL = (process.env.OWNLI_BASE_URL ?? 'https://api.sandbox.ownli.app').replace(/\/$/, '');
const CLIENT_ID = required('OWNLI_CLIENT_ID');
const CLIENT_SECRET = required('OWNLI_CLIENT_SECRET');
const PARTNER_ID = required('OWNLI_PARTNER_ID');

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    throw new Error(
      `${name} is not set. Copy .env.example to .env and fill in the values Ownli gave you.`,
    );
  }
  return v;
}

function preview(secret: string): string {
  if (!secret) return '<empty>';
  if (secret.length <= 8) return `${secret[0]}***${secret.slice(-1)}`;
  return `${secret.slice(0, 4)}…${secret.slice(-4)} (len=${secret.length})`;
}

console.log('[ownli-client] config');
console.log(`  OWNLI_BASE_URL   = ${BASE_URL}`);
console.log(`  OWNLI_CLIENT_ID  = ${preview(CLIENT_ID)}`);
console.log(`  OWNLI_PARTNER_ID = ${preview(PARTNER_ID)}`);
console.log(`  OWNLI_CLIENT_SECRET = ${preview(CLIENT_SECRET)}`);

type CachedToken = { token: string; expiresAt: number };

async function mintToken(scope: 'admin' | 'user'): Promise<{ token: string; expiresIn: number }> {
  const url = `${BASE_URL}/api/auth/token`;
  const body = {
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    partnerId: PARTNER_ID,
    scope,
  };

  console.log(`[ownli-client] → POST ${url}`);
  console.log(`[ownli-client]   body: { clientId: ${preview(CLIENT_ID)}, partnerId: ${preview(PARTNER_ID)}, clientSecret: ${preview(CLIENT_SECRET)}, scope: "${scope}" }`);

  const startedAt = Date.now();
  let resp: Response;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[ownli-client] ✗ network error reaching ${url}: ${message}`);
    throw new Error(`Cannot reach ${url}. Is OWNLI_BASE_URL correct and the service running? Details: ${message}`);
  }
  const elapsed = Date.now() - startedAt;
  console.log(`[ownli-client]   ← ${resp.status} ${resp.statusText} (${elapsed}ms)`);

  if (!resp.ok) {
    const text = await resp.text();
    console.error(`[ownli-client]   response body: ${text}`);
    throw new Error(`Token mint failed (scope=${scope}, status=${resp.status}): ${text}`);
  }

  const data = (await resp.json()) as { access_token?: string; expires_in?: number };
  if (!data.access_token || !data.expires_in) {
    console.error(`[ownli-client]   unexpected response shape: ${JSON.stringify(data)}`);
    throw new Error(`Token response missing access_token or expires_in. Got: ${JSON.stringify(data)}`);
  }
  console.log(`[ownli-client]   ✓ minted ${scope} token (expires in ${data.expires_in}s, preview=${preview(data.access_token)})`);
  return { token: data.access_token, expiresIn: data.expires_in };
}

let adminCache: CachedToken | null = null;

async function getAdminToken(): Promise<string> {
  if (adminCache && Date.now() < adminCache.expiresAt) {
    console.log('[ownli-client] using cached admin token');
    return adminCache.token;
  }
  const { token, expiresIn } = await mintToken('admin');
  adminCache = { token, expiresAt: Date.now() + Math.max(60, expiresIn - 300) * 1000 };
  return adminCache.token;
}

export async function mintUserToken(): Promise<{ token: string; expiresIn: number }> {
  return mintToken('user');
}

export type OwnliRequestInit = Omit<RequestInit, 'headers'> & {
  headers?: Record<string, string>;
};

export async function ownliAdminFetch<T = unknown>(
  path: string,
  init: OwnliRequestInit = {},
): Promise<T> {
  const method = init.method ?? 'GET';

  const doFetch = async (): Promise<Response> => {
    const token = await getAdminToken();
    const url = path.startsWith('http') ? path : `${BASE_URL}/${path.replace(/^\//, '')}`;
    console.log(`[ownli-client] → ${method} ${url}`);
    if (init.body) {
      console.log(`[ownli-client]   body: ${typeof init.body === 'string' ? init.body : '<non-string>'}`);
    }
    const started = Date.now();
    const r = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...(init.headers ?? {}),
      },
    });
    console.log(`[ownli-client]   ← ${r.status} ${r.statusText} (${Date.now() - started}ms)`);
    return r;
  };

  let resp = await doFetch();
  if (resp.status === 401) {
    console.warn('[ownli-client] 401 on admin call — flushing cache and retrying once');
    adminCache = null;
    resp = await doFetch();
  }
  if (!resp.ok) {
    const body = await resp.text();
    console.error(`[ownli-client]   response body: ${body}`);
    const err = new Error(
      `Ownli ${method} ${path} failed: ${resp.status} ${body}`,
    );
    (err as Error & { status?: number }).status = resp.status;
    throw err;
  }
  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}
