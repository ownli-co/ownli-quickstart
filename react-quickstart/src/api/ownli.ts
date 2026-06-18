import { fetchUserToken } from './server';

const BASE = (import.meta.env.VITE_OWNLI_BASE_URL ?? 'https://api.sandbox.ownli.app').replace(
  /\/$/,
  '',
);

type Cache = { token: string; expiresAt: number; userId: string };
let cache: Cache | null = null;

async function getSession(): Promise<Cache> {
  if (cache && Date.now() < cache.expiresAt) return cache;
  const { access_token, expires_in, userId } = await fetchUserToken();
  cache = {
    token: access_token,
    expiresAt: Date.now() + Math.max(60, expires_in - 300) * 1000,
    userId,
  };
  return cache;
}

function clearSession() {
  cache = null;
}

async function authedFetch<T>(
  path: string,
  init: RequestInit = {},
  retried = false,
): Promise<T> {
  const { token } = await getSession();
  const resp = await fetch(`${BASE}/${path.replace(/^\//, '')}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'x-user-token': token,
      ...(init.headers ?? {}),
    },
  });

  if (resp.status === 401 && !retried) {
    clearSession();
    return authedFetch<T>(path, init, true);
  }

  if (!resp.ok) {
    const body = await resp.text().catch(() => '');
    let message = `Ownli ${init.method ?? 'GET'} ${path} failed: ${resp.status} ${body}`;
    if (resp.status === 403 && body.includes('INSUFFICIENT_SCOPE')) {
      message =
        'This endpoint requires admin scope. Proxy it through your backend (see quickstart-server).';
    }
    const err = new Error(message);
    (err as Error & { status?: number }).status = resp.status;
    throw err;
  }

  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}

export type Vehicle = {
  id: string;
  userId?: string;
  license?: string;
  licensePlate?: string;
  make?: string;
  model?: string;
  year?: string;
  state?: string;
  vin?: string;
};

export type UserSummary = {
  checkinUnlocked?: boolean;
  daysToNextCheckin?: number;
  rewardAmountForNextCheckin?: number;
  // Plus a lot more (mileageCheckinSummary, vehicles, rewards, etc.) — not typed here
  // because the quickstart only reads the three fields above. See docs for full shape:
  // https://docs.ownli.co/docs/api/get-user-summary
  [key: string]: unknown;
};

export type MileageCheckin = {
  id: string;
  mileage?: number;
  checkInStatus: string;
  checkedInAt?: string;
  nextCheckInDate?: string;
};

export type Reward = {
  id: string;
  amount: number;
  status: string;
  dateRewarded: string;
  description?: string;
  type?: string;
  vehicleId?: string;
  payoutId?: string;
};

export type Payout = {
  id: string;
  dateClaimed: string;
  paymentReferenceId?: string;
  paymentReferenceLink?: string;
  amount: number;
  rewards?: Reward[];
};

export type Product = {
  id: string;
  name: string;
  description?: string;
  category?: string;
};

export type UploadedPhoto = {
  photoUrl: string;
  userId?: string;
  takenOn?: string;
  latitude?: number;
  longitude?: number;
};

export async function getUserId(): Promise<string> {
  const { userId } = await getSession();
  return userId;
}

export async function listMyVehicles(): Promise<Vehicle[]> {
  const { userId } = await getSession();
  return authedFetch<Vehicle[]>(`api/users/by-id/${userId}/vehicles`);
}

export async function fetchUserSummary(): Promise<UserSummary> {
  const { userId } = await getSession();
  return authedFetch<UserSummary>(`api/users/${userId}/summary`);
}

export async function uploadPhoto(args: {
  name: string;
  base64: string;
  takenOn?: string;
  latitude?: number;
  longitude?: number;
}): Promise<UploadedPhoto> {
  const { userId } = await getSession();
  return authedFetch<UploadedPhoto>('api/photo/upload', {
    method: 'POST',
    body: JSON.stringify({
      userId,
      name: args.name,
      photo: args.base64,
      takenOn: args.takenOn ?? new Date().toISOString(),
      latitude: args.latitude ?? 0,
      longitude: args.longitude ?? 0,
    }),
  });
}

export function submitMileageCheckin(args: {
  vehicleId: string;
  licensePhotoUrl: string;
  odometerPhotoUrl: string;
}): Promise<MileageCheckin> {
  return authedFetch<MileageCheckin>('api/vehicles/checkin/mileage', {
    method: 'POST',
    body: JSON.stringify({
      vehicleId: args.vehicleId,
      licensePhotos: [{ url: args.licensePhotoUrl }],
      odometerPhotos: [{ url: args.odometerPhotoUrl }],
    }),
  });
}

// ---------- Condition check-in ----------

export const CONDITION_PHOTO_TYPES = [
  'Front',
  'Back',
  'DriverSide',
  'PassengerSide',
] as const;

export type ConditionPhotoType = (typeof CONDITION_PHOTO_TYPES)[number];

export type ConditionCheckin = {
  id: string;
  checkedInAt?: string;
  checkInStatus: string;
  photos?: Array<{ photoUrl: string; type: ConditionPhotoType }>;
};

export function submitConditionCheckin(args: {
  vehicleId: string;
  photos: { url: string; type: ConditionPhotoType }[];
}): Promise<ConditionCheckin> {
  return authedFetch<ConditionCheckin>('api/vehicles/checkin/condition', {
    method: 'POST',
    body: JSON.stringify({
      vehicleId: args.vehicleId,
      photos: args.photos,
    }),
  });
}

// ---------- Proof-of-Address check-in ----------

export const POA_DOCUMENT_TYPES = [
  'UtilityBill',
  'Paycheck',
  'FinancialStatement',
  'SaleDeed',
  'LeaseAgreement',
  'PhoneBill',
] as const;

export type PoaDocumentType = (typeof POA_DOCUMENT_TYPES)[number];

export const POA_ADDRESS_TYPES = [
  'StandaloneHome',
  'Apartment',
  'Condominium',
  'Duplex',
  'Other',
] as const;

export type PoaAddressType = (typeof POA_ADDRESS_TYPES)[number];

export type PoaAddress = {
  addressLine1: string;
  city: string;
  state: string;
  country?: string;
  zip: string;
  latitude?: number;
  longitude?: number;
};

export type PoaCheckin = {
  id: string;
  checkInStatus: string;
  checkedInAt?: string;
};

// Per-document source enum (how the file was obtained), distinct from the
// top-level documentType (UtilityBill / Paycheck / …).
export type PoaDocumentSource = 'DOCUMENT' | 'GALLERY' | 'CAMERA';

export async function submitProofOfAddressCheckin(args: {
  documentType: PoaDocumentType;
  latitude?: number;
  longitude?: number;
  addressType?: PoaAddressType;
  address?: PoaAddress;
  photos?: Array<{ url: string; type: 'FrontView' | 'AlternateView' }>;
  documents?: Array<{ url: string; type?: PoaDocumentSource; ordinal?: number }>;
}): Promise<PoaCheckin> {
  const { userId } = await getSession();
  return authedFetch<PoaCheckin>('api/users/checkin/proof-of-address', {
    method: 'POST',
    body: JSON.stringify({
      userId,
      documentType: args.documentType,
      latitude: args.latitude ?? 0,
      longitude: args.longitude ?? 0,
      addressType: args.addressType,
      address: args.address,
      photos: args.photos,
      documents: args.documents,
    }),
  });
}

export async function listConfirmedRewards(): Promise<Reward[]> {
  const { userId } = await getSession();
  return authedFetch<Reward[]>(`api/users/by-id/${userId}/rewards/confirmed`);
}

export async function listAllRewards(): Promise<Reward[]> {
  const { userId } = await getSession();
  return authedFetch<Reward[]>(`api/users/by-id/${userId}/rewards`);
}

export async function listPayouts(): Promise<Payout[]> {
  const { userId } = await getSession();
  return authedFetch<Payout[]>(`api/users/by-id/${userId}/payouts`);
}

export function listProducts(): Promise<Product[]> {
  return authedFetch<Product[]>('api/rewards/products');
}

// ---------- Marketplace ----------

export type MarketplaceCategory = {
  id: string;
  slug: string;
  name: string;
  description?: string;
  logo?: string;
};

// User-scope, so the browser can call it directly (like the other reads above).
// Generating the per-category handoff link, however, is admin-scope and runs on
// the server — see createCategoryLink in api/server.ts.
export function listMarketplaceCategories(): Promise<MarketplaceCategory[]> {
  return authedFetch<MarketplaceCategory[]>('api/marketplace/categories');
}

export async function claimReward(productId: string): Promise<{ claimUrl?: string }> {
  const { userId } = await getSession();
  return authedFetch<{ claimUrl?: string }>(
    `api/users/by-id/${userId}/rewards/claim?product=${encodeURIComponent(productId)}&language=en`,
    { method: 'POST', body: '{}' },
  );
}
