import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import {
  createCategoryLink,
  grantReward,
  seedVehicle,
  type GrantedReward,
} from './api/server';
import {
  CONDITION_PHOTO_TYPES,
  POA_ADDRESS_TYPES,
  POA_DOCUMENT_TYPES,
  claimReward,
  fetchUserSummary,
  getUserId,
  listAllRewards,
  listConfirmedRewards,
  listMarketplaceCategories,
  listMyVehicles,
  listPayouts,
  listProducts,
  submitConditionCheckin,
  submitMileageCheckin,
  submitProofOfAddressCheckin,
  uploadPhoto,
  type ConditionPhotoType,
  type MarketplaceCategory,
  type Payout,
  type PoaAddressType,
  type PoaDocumentType,
  type Product,
  type Reward,
  type UserSummary,
  type Vehicle,
} from './api/ownli';
import {
  clearCachedUrl,
  fileToBase64,
  readCachedUrl,
  sharedStyles,
  writeCachedUrl,
  type Status,
} from './components/common';
import { PhotoPicker } from './components/PhotoPicker';

// ─── Gate helpers ─────────────────────────────────────────────────────────

type Gate = {
  canCheckin: boolean;
  daysToNextCheckin?: number;
  rewardAmount?: number;
};

type VehicleCheckinSummary = {
  checkinUnlocked?: boolean;
  daysToNextCheckin?: number;
  rewardAmountForNextCheckin?: number;
};

type SummaryVehicle = {
  id: string;
  mileageCheckinSummary?: VehicleCheckinSummary;
  conditionCheckinSummary?: VehicleCheckinSummary;
};

function readVehicleGate(
  summary: UserSummary,
  vehicleId: string,
  kind: 'mileageCheckinSummary' | 'conditionCheckinSummary',
): Gate {
  const vehicles = (summary.vehicles as SummaryVehicle[] | undefined) ?? [];
  const match = vehicles.find((v) => v.id === vehicleId);
  const m = match?.[kind];
  return {
    canCheckin: m?.checkinUnlocked === true,
    daysToNextCheckin:
      typeof m?.daysToNextCheckin === 'number' ? m.daysToNextCheckin : undefined,
    rewardAmount:
      typeof m?.rewardAmountForNextCheckin === 'number'
        ? m.rewardAmountForNextCheckin
        : undefined,
  };
}

function readPoaGate(summary: UserSummary): Gate {
  const raw = summary.proofOfAddressCheckins;
  // If the user has never done a proof-of-address check-in, the backend
  // returns the section as null/undefined. Treat that as "allowed".
  if (raw == null) {
    return { canCheckin: true };
  }
  const poa = raw as VehicleCheckinSummary;
  return {
    canCheckin: poa.checkinUnlocked === true,
    daysToNextCheckin:
      typeof poa.daysToNextCheckin === 'number' ? poa.daysToNextCheckin : undefined,
    rewardAmount:
      typeof poa.rewardAmountForNextCheckin === 'number'
        ? poa.rewardAmountForNextCheckin
        : undefined,
  };
}

// ─── Setup state ──────────────────────────────────────────────────────────

type SetupState =
  | { step: 'token' }
  | { step: 'listing' }
  | { step: 'seeding' }
  | { step: 'summary' }
  | { step: 'ready'; userId: string; vehicle: Vehicle; summary: UserSummary }
  | { step: 'error'; message: string };

// ─── Main ─────────────────────────────────────────────────────────────────

export function App() {
  const [setup, setSetup] = useState<SetupState>({ step: 'token' });

  const [rewards, setRewards] = useState<Reward[]>([]);
  const [allRewards, setAllRewards] = useState<Reward[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [rewardsStatus, setRewardsStatus] = useState<Status>('idle');
  const [rewardsMsg, setRewardsMsg] = useState<string | null>(null);

  const refreshSummary = useCallback(async (prev: SetupState) => {
    if (prev.step !== 'ready') return;
    try {
      const summary = await fetchUserSummary();
      setSetup({ ...prev, summary });
    } catch {
      /* non-critical */
    }
  }, []);

  const loadRewards = useCallback(async () => {
    setRewardsStatus('loading');
    setRewardsMsg(null);
    try {
      const [rewardsData, allRewardsData, productsData, payoutsData] = await Promise.all([
        listConfirmedRewards(),
        listAllRewards(),
        listProducts(),
        listPayouts(),
      ]);
      setRewards(rewardsData);
      setAllRewards(allRewardsData);
      setProducts(productsData);
      setPayouts(payoutsData);
      setRewardsStatus('ok');
    } catch (err) {
      setRewardsStatus('error');
      setRewardsMsg(err instanceof Error ? err.message : 'Failed to load rewards.');
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        setSetup({ step: 'token' });
        const userId = await getUserId();

        setSetup({ step: 'listing' });
        let vehicles = await listMyVehicles();

        if (vehicles.length === 0) {
          setSetup({ step: 'seeding' });
          const seeded = await seedVehicle();
          vehicles = [seeded];
        }

        const vehicle = vehicles[0];

        setSetup({ step: 'summary' });
        const summary = await fetchUserSummary();

        setSetup({ step: 'ready', userId, vehicle, summary });
        void loadRewards();
      } catch (err) {
        setSetup({
          step: 'error',
          message: err instanceof Error ? err.message : 'Setup failed.',
        });
      }
    })();
  }, [loadRewards]);

  const afterSubmitRefresh = useCallback(() => {
    void loadRewards();
    if (setup.step === 'ready') void refreshSummary(setup);
  }, [loadRewards, refreshSummary, setup]);

  return (
    <main style={styles.main}>
      <header style={styles.header}>
        <h1 style={styles.title}>Ownli Quickstart</h1>
        <p style={styles.subtitle}>
          Mileage, condition, and proof-of-address check-ins → rewards → claim. User-scope calls
          hit Ownli directly; admin work happens in <code>quickstart-server</code>.
        </p>
      </header>

      <SetupCard setup={setup} />

      {setup.step === 'ready' && (
        <>
          <MileageCard
            summary={setup.summary}
            vehicle={setup.vehicle}
            onSubmitted={afterSubmitRefresh}
          />
          <ConditionCard
            summary={setup.summary}
            vehicle={setup.vehicle}
            onSubmitted={afterSubmitRefresh}
          />
          <ProofOfAddressCard
            summary={setup.summary}
            onSubmitted={afterSubmitRefresh}
          />
          <RewardsCard
            status={rewardsStatus}
            message={rewardsMsg}
            rewards={rewards}
            products={products}
            allRewards={allRewards}
            onGranted={afterSubmitRefresh}
            onClaim={async (productId) => {
              try {
                const result = await claimReward(productId);
                if (result.claimUrl) {
                  window.open(result.claimUrl, '_blank', 'noopener,noreferrer');
                }
                void loadRewards();
              } catch (err) {
                alert(err instanceof Error ? err.message : 'Claim failed.');
              }
            }}
          />
          {rewardsStatus === 'ok' && payouts.length > 0 && <PayoutsCard payouts={payouts} />}
          <MarketplaceCard />
        </>
      )}
    </main>
  );
}

// ─── Setup card ───────────────────────────────────────────────────────────

function SetupCard({ setup }: { setup: SetupState }) {
  return (
    <section style={sharedStyles.card}>
      <h2 style={sharedStyles.cardTitle}>1. Setup</h2>
      {setup.step === 'token' && <p style={sharedStyles.note}>Minting user token…</p>}
      {setup.step === 'listing' && (
        <p style={sharedStyles.note}>Listing vehicles for test user…</p>
      )}
      {setup.step === 'seeding' && (
        <p style={sharedStyles.note}>
          No vehicle found — seeding one via server (admin scope)…
        </p>
      )}
      {setup.step === 'summary' && <p style={sharedStyles.note}>Fetching user summary…</p>}
      {setup.step === 'error' && (
        <div>
          <p style={sharedStyles.error}>{setup.message}</p>
          <p style={sharedStyles.hint}>
            Is the server running? Try <code>cd quickstart-server && npm run dev</code> in another
            terminal.
          </p>
        </div>
      )}
      {setup.step === 'ready' && (
        <div>
          <div style={styles.kv}>
            <span style={styles.k}>User</span>
            <code>{setup.userId}</code>
          </div>
          <div style={styles.kv}>
            <span style={styles.k}>Vehicle</span>
            <code>{setup.vehicle.id}</code>
            {(setup.vehicle.make || setup.vehicle.model) && (
              <span style={sharedStyles.hint}>
                {' '}
                ({setup.vehicle.make} {setup.vehicle.model})
              </span>
            )}
          </div>
          <p style={sharedStyles.note}>
            Logged in as a pre-provisioned test user. In production, your own auth system creates
            this user when your user signs up — the quickstart skips that step.
          </p>
          <details style={styles.debug}>
            <summary style={styles.debugSummary}>Debug: raw user summary</summary>
            <pre style={styles.debugPre}>{JSON.stringify(setup.summary, null, 2)}</pre>
          </details>
        </div>
      )}
    </section>
  );
}

// ─── Mileage card ─────────────────────────────────────────────────────────

type SlotState = {
  file: File | null;
  url: string | null;
  uploadState: 'idle' | 'uploading' | 'error';
};

function newSlot(cached?: string | null): SlotState {
  return { file: null, url: cached ?? null, uploadState: 'idle' };
}

function MileageCard({
  summary,
  vehicle,
  onSubmitted,
}: {
  summary: UserSummary;
  vehicle: Vehicle;
  onSubmitted: () => void;
}) {
  const gate = readVehicleGate(summary, vehicle.id, 'mileageCheckinSummary');
  const licenseKey = `mileage:${vehicle.id}:license`;
  const odometerKey = `mileage:${vehicle.id}:odometer`;

  const [license, setLicense] = useState<SlotState>(() => newSlot(readCachedUrl(licenseKey)));
  const [odometer, setOdometer] = useState<SlotState>(() => newSlot(readCachedUrl(odometerKey)));
  const [status, setStatus] = useState<Status>('idle');
  const [msg, setMsg] = useState<string | null>(null);

  const onPick = (
    setter: React.Dispatch<React.SetStateAction<SlotState>>,
    storageKey: string,
  ) => (file: File | null) => {
    // A new file invalidates any previously uploaded URL for this slot.
    clearCachedUrl(storageKey);
    setter({ file, url: null, uploadState: 'idle' });
  };

  const ensureUrl = async (
    slot: SlotState,
    setter: React.Dispatch<React.SetStateAction<SlotState>>,
    storageKey: string,
  ): Promise<string> => {
    if (slot.url) return slot.url;
    if (!slot.file) throw new Error('Nothing to upload for this slot.');
    setter((prev) => ({ ...prev, uploadState: 'uploading' }));
    try {
      const base64 = await fileToBase64(slot.file);
      const up = await uploadPhoto({ name: slot.file.name, base64 });
      writeCachedUrl(storageKey, up.photoUrl);
      setter({ file: slot.file, url: up.photoUrl, uploadState: 'idle' });
      return up.photoUrl;
    } catch (err) {
      setter((prev) => ({ ...prev, uploadState: 'error' }));
      throw err;
    }
  };

  const resetAll = () => {
    clearCachedUrl(licenseKey);
    clearCachedUrl(odometerKey);
    setLicense({ file: null, url: null, uploadState: 'idle' });
    setOdometer({ file: null, url: null, uploadState: 'idle' });
  };

  const ready = Boolean((license.file || license.url) && (odometer.file || odometer.url));

  const submit = async () => {
    if (!ready) return;
    setStatus('loading');
    setMsg('Uploading photos…');
    try {
      const licUrl = await ensureUrl(license, setLicense, licenseKey);
      const odoUrl = await ensureUrl(odometer, setOdometer, odometerKey);

      setMsg('Submitting check-in…');
      const result = await submitMileageCheckin({
        vehicleId: vehicle.id,
        licensePhotoUrl: licUrl,
        odometerPhotoUrl: odoUrl,
      });
      setStatus('ok');
      setMsg(`Submitted — status: ${result.checkInStatus}.`);
      resetAll();
      onSubmitted();
    } catch (err) {
      setStatus('error');
      setMsg(err instanceof Error ? err.message : 'Check-in failed.');
    }
  };

  return (
    <section style={sharedStyles.card}>
      <h2 style={sharedStyles.cardTitle}>2. Mileage check-in</h2>
      {!gate.canCheckin ? (
        <LockedMessage gate={gate} />
      ) : (
        <>
          <p style={sharedStyles.note}>
            Pick two photos (license plate + odometer), then submit. Upload + check-in happen
            during submit. Uploaded URLs are cached across refreshes.
          </p>
          <div style={styles.photoRow2}>
            <PhotoPicker
              label="License plate"
              file={license.file}
              uploadedUrl={license.url}
              uploadState={license.uploadState}
              onFileChange={onPick(setLicense, licenseKey)}
              disabled={status === 'loading'}
            />
            <PhotoPicker
              label="Odometer"
              file={odometer.file}
              uploadedUrl={odometer.url}
              uploadState={odometer.uploadState}
              onFileChange={onPick(setOdometer, odometerKey)}
              disabled={status === 'loading'}
            />
          </div>
          <button
            onClick={submit}
            disabled={status === 'loading' || !ready}
            style={{ ...sharedStyles.button, marginTop: 12, width: '100%' }}
          >
            {status === 'loading' ? 'Working…' : 'Submit check-in'}
          </button>
          {msg && (
            <p style={status === 'error' ? sharedStyles.error : sharedStyles.success}>{msg}</p>
          )}
          <p style={sharedStyles.hint}>
            <code>POST api/photo/upload</code> ×2, then{' '}
            <code>POST api/vehicles/checkin/mileage</code>. Already-uploaded URLs are reused on
            retry.
          </p>
        </>
      )}
    </section>
  );
}

// ─── Condition card ───────────────────────────────────────────────────────

function ConditionCard({
  summary,
  vehicle,
  onSubmitted,
}: {
  summary: UserSummary;
  vehicle: Vehicle;
  onSubmitted: () => void;
}) {
  const gate = readVehicleGate(summary, vehicle.id, 'conditionCheckinSummary');
  const slotKey = (t: ConditionPhotoType) => `condition:${vehicle.id}:${t}`;

  const [slots, setSlots] = useState<Record<ConditionPhotoType, SlotState>>(() => {
    const init = {} as Record<ConditionPhotoType, SlotState>;
    for (const t of CONDITION_PHOTO_TYPES) init[t] = newSlot(readCachedUrl(slotKey(t)));
    return init;
  });
  const [status, setStatus] = useState<Status>('idle');
  const [msg, setMsg] = useState<string | null>(null);

  const onPick = (t: ConditionPhotoType) => (file: File | null) => {
    clearCachedUrl(slotKey(t));
    setSlots((prev) => ({ ...prev, [t]: { file, url: null, uploadState: 'idle' } }));
  };

  const allReady = CONDITION_PHOTO_TYPES.every((t) => slots[t].file || slots[t].url);

  const resetAll = () => {
    for (const t of CONDITION_PHOTO_TYPES) clearCachedUrl(slotKey(t));
    const cleared = {} as Record<ConditionPhotoType, SlotState>;
    for (const t of CONDITION_PHOTO_TYPES) cleared[t] = { file: null, url: null, uploadState: 'idle' };
    setSlots(cleared);
  };

  const submit = async () => {
    if (!allReady) return;
    setStatus('loading');
    try {
      const photos: { url: string; type: ConditionPhotoType }[] = [];
      for (const t of CONDITION_PHOTO_TYPES) {
        const slot = slots[t];
        if (slot.url) {
          photos.push({ url: slot.url, type: t });
          continue;
        }
        setMsg(`Uploading ${t}…`);
        setSlots((prev) => ({ ...prev, [t]: { ...prev[t], uploadState: 'uploading' } }));
        const base64 = await fileToBase64(slot.file!);
        const up = await uploadPhoto({ name: `${t}-${slot.file!.name}`, base64 });
        writeCachedUrl(slotKey(t), up.photoUrl);
        setSlots((prev) => ({
          ...prev,
          [t]: { file: slot.file, url: up.photoUrl, uploadState: 'idle' },
        }));
        photos.push({ url: up.photoUrl, type: t });
      }

      setMsg('Submitting check-in…');
      const result = await submitConditionCheckin({ vehicleId: vehicle.id, photos });
      setStatus('ok');
      setMsg(`Submitted — status: ${result.checkInStatus}.`);
      resetAll();
      onSubmitted();
    } catch (err) {
      setStatus('error');
      setMsg(err instanceof Error ? err.message : 'Condition check-in failed.');
    }
  };

  return (
    <section style={sharedStyles.card}>
      <h2 style={sharedStyles.cardTitle}>3. Condition check-in</h2>
      {!gate.canCheckin ? (
        <LockedMessage gate={gate} />
      ) : (
        <>
          <p style={sharedStyles.note}>
            Four photos of the vehicle: front, back, driver side, passenger side.
          </p>
          <div style={styles.photoGrid4}>
            {CONDITION_PHOTO_TYPES.map((t) => (
              <PhotoPicker
                key={t}
                label={t}
                file={slots[t].file}
                uploadedUrl={slots[t].url}
                uploadState={slots[t].uploadState}
                onFileChange={onPick(t)}
                disabled={status === 'loading'}
              />
            ))}
          </div>
          <button
            onClick={submit}
            disabled={status === 'loading' || !allReady}
            style={{ ...sharedStyles.button, marginTop: 12, width: '100%' }}
          >
            {status === 'loading' ? 'Working…' : 'Submit condition check-in'}
          </button>
          {msg && (
            <p style={status === 'error' ? sharedStyles.error : sharedStyles.success}>{msg}</p>
          )}
          <p style={sharedStyles.hint}>
            <code>POST api/photo/upload</code> ×4, then{' '}
            <code>POST api/vehicles/checkin/condition</code>.
          </p>
        </>
      )}
    </section>
  );
}

// ─── Proof-of-Address card ───────────────────────────────────────────────

function ProofOfAddressCard({
  summary,
  onSubmitted,
}: {
  summary: UserSummary;
  onSubmitted: () => void;
}) {
  const gate = readPoaGate(summary);
  const [docType, setDocType] = useState<PoaDocumentType>('UtilityBill');
  const [addressType, setAddressType] = useState<PoaAddressType>('StandaloneHome');
  const [addressLine1, setAddressLine1] = useState('1234 Test Street');
  const [city, setCity] = useState('Santa Clara');
  const [state, setState] = useState('CA');
  const [zip, setZip] = useState('95054');

  const docKey = 'poa:document';
  const photo1Key = 'poa:photo1';
  const photo2Key = 'poa:photo2';

  const [doc, setDoc] = useState<SlotState>(() => newSlot(readCachedUrl(docKey)));
  const [photo1, setPhoto1] = useState<SlotState>(() => newSlot(readCachedUrl(photo1Key)));
  const [photo2, setPhoto2] = useState<SlotState>(() => newSlot(readCachedUrl(photo2Key)));
  const [status, setStatus] = useState<Status>('idle');
  const [msg, setMsg] = useState<string | null>(null);

  const onPick =
    (setter: React.Dispatch<React.SetStateAction<SlotState>>, key: string) =>
    (file: File | null) => {
      clearCachedUrl(key);
      setter({ file, url: null, uploadState: 'idle' });
    };

  const ensureUrl = async (
    slot: SlotState,
    setter: React.Dispatch<React.SetStateAction<SlotState>>,
    key: string,
  ): Promise<string> => {
    if (slot.url) return slot.url;
    if (!slot.file) throw new Error('Nothing to upload.');
    setter((prev) => ({ ...prev, uploadState: 'uploading' }));
    try {
      const base64 = await fileToBase64(slot.file);
      const up = await uploadPhoto({ name: slot.file.name, base64 });
      writeCachedUrl(key, up.photoUrl);
      setter({ file: slot.file, url: up.photoUrl, uploadState: 'idle' });
      return up.photoUrl;
    } catch (err) {
      setter((prev) => ({ ...prev, uploadState: 'error' }));
      throw err;
    }
  };

  const resetAll = () => {
    [docKey, photo1Key, photo2Key].forEach(clearCachedUrl);
    setDoc({ file: null, url: null, uploadState: 'idle' });
    setPhoto1({ file: null, url: null, uploadState: 'idle' });
    setPhoto2({ file: null, url: null, uploadState: 'idle' });
  };

  const docReady = doc.file || doc.url;

  const submit = async () => {
    if (!docReady) {
      setStatus('error');
      setMsg('Please pick a document photo.');
      return;
    }
    setStatus('loading');
    setMsg('Uploading…');
    try {
      const docUrl = await ensureUrl(doc, setDoc, docKey);

      const photos: { url: string; type: 'FrontView' | 'AlternateView' }[] = [];
      if (photo1.file || photo1.url) {
        const u = await ensureUrl(photo1, setPhoto1, photo1Key);
        photos.push({ url: u, type: 'FrontView' });
      }
      if (photo2.file || photo2.url) {
        const u = await ensureUrl(photo2, setPhoto2, photo2Key);
        photos.push({ url: u, type: 'AlternateView' });
      }

      setMsg('Submitting check-in…');
      const result = await submitProofOfAddressCheckin({
        documentType: docType,
        addressType,
        address: { addressLine1, city, state, zip, country: 'US' },
        documents: [{ url: docUrl, type: 'DOCUMENT', ordinal: 0 }],
        photos: photos.length > 0 ? photos : undefined,
      });

      setStatus('ok');
      setMsg(`Submitted — status: ${result.checkInStatus}.`);
      resetAll();
      onSubmitted();
    } catch (err) {
      setStatus('error');
      setMsg(err instanceof Error ? err.message : 'Proof-of-address check-in failed.');
    }
  };

  return (
    <section style={sharedStyles.card}>
      <h2 style={sharedStyles.cardTitle}>4. Proof of address</h2>
      {!gate.canCheckin ? (
        <LockedMessage gate={gate} />
      ) : (
        <>
          <p style={sharedStyles.note}>
            Photo of a proof-of-address document (required) plus optional home photos.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12 }}>
            <label>
              <span style={sharedStyles.label}>Document type</span>
              <select
                value={docType}
                onChange={(e) => setDocType(e.target.value as PoaDocumentType)}
                style={sharedStyles.input}
              >
                {POA_DOCUMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span style={sharedStyles.label}>Residence type</span>
              <select
                value={addressType}
                onChange={(e) => setAddressType(e.target.value as PoaAddressType)}
                style={sharedStyles.input}
              >
                {POA_ADDRESS_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10, marginTop: 10 }}>
            <label>
              <span style={sharedStyles.label}>Street</span>
              <input
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                style={sharedStyles.input}
              />
            </label>
            <label>
              <span style={sharedStyles.label}>City</span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                style={sharedStyles.input}
              />
            </label>
            <label>
              <span style={sharedStyles.label}>State</span>
              <input
                value={state}
                onChange={(e) => setState(e.target.value)}
                style={sharedStyles.input}
                maxLength={2}
              />
            </label>
          </div>
          <div style={{ marginTop: 10 }}>
            <label>
              <span style={sharedStyles.label}>Zip</span>
              <input
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                style={sharedStyles.input}
              />
            </label>
          </div>

          <div style={{ marginTop: 14 }}>
            <span style={sharedStyles.label}>Document photo (required)</span>
            <PhotoPicker
              label={`${docType} photo`}
              file={doc.file}
              uploadedUrl={doc.url}
              uploadState={doc.uploadState}
              onFileChange={onPick(setDoc, docKey)}
              disabled={status === 'loading'}
            />
          </div>

          <div style={{ marginTop: 14 }}>
            <span style={sharedStyles.label}>Home photos (optional)</span>
            <div style={styles.photoRow2}>
              <PhotoPicker
                label="Front view"
                file={photo1.file}
                uploadedUrl={photo1.url}
                uploadState={photo1.uploadState}
                onFileChange={onPick(setPhoto1, photo1Key)}
                disabled={status === 'loading'}
              />
              <PhotoPicker
                label="Alternate view"
                file={photo2.file}
                uploadedUrl={photo2.url}
                uploadState={photo2.uploadState}
                onFileChange={onPick(setPhoto2, photo2Key)}
                disabled={status === 'loading'}
              />
            </div>
          </div>

          <button
            onClick={submit}
            disabled={status === 'loading' || !docReady}
            style={{ ...sharedStyles.button, marginTop: 12, width: '100%' }}
          >
            {status === 'loading' ? 'Working…' : 'Submit proof of address'}
          </button>
          {msg && (
            <p style={status === 'error' ? sharedStyles.error : sharedStyles.success}>{msg}</p>
          )}
          <p style={sharedStyles.hint}>
            <code>POST api/photo/upload</code> (for doc + optional home photos), then{' '}
            <code>POST api/users/checkin/proof-of-address</code>.
          </p>
        </>
      )}
    </section>
  );
}

// ─── Shared locked message ────────────────────────────────────────────────

function LockedMessage({ gate }: { gate: Gate }) {
  return (
    <div>
      <p style={sharedStyles.balance}>
        {typeof gate.daysToNextCheckin === 'number' ? (
          gate.daysToNextCheckin > 0 ? (
            <>
              Next check-in available in{' '}
              <strong>
                {gate.daysToNextCheckin} day{gate.daysToNextCheckin === 1 ? '' : 's'}
              </strong>
              .
            </>
          ) : (
            <>Check-in not currently available.</>
          )
        ) : (
          <>Check-in not currently available.</>
        )}
      </p>
      {typeof gate.rewardAmount === 'number' && (
        <p style={sharedStyles.note}>
          Reward on next submission: <strong>${gate.rewardAmount.toFixed(2)}</strong>
        </p>
      )}
    </div>
  );
}

// ─── Rewards + Payouts ───────────────────────────────────────────────────

function GrantRewardForm({ onGranted }: { onGranted: () => void }) {
  const [amount, setAmount] = useState('5');
  const [actionCode, setActionCode] = useState('demo.partner_action');
  const [clientRef, setClientRef] = useState<string>(() => crypto.randomUUID());
  const [status, setStatus] = useState<Status>('idle');
  const [msg, setMsg] = useState<string | null>(null);
  const [last, setLast] = useState<GrantedReward | null>(null);

  const submit = async () => {
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1 || numericAmount > 100) {
      setStatus('error');
      setMsg('Amount must be a number between 1 and 100.');
      return;
    }
    setStatus('loading');
    setMsg('Granting reward…');
    try {
      const result = await grantReward({
        amount: numericAmount,
        actionCode,
        clientReference: clientRef,
      });
      setLast(result);
      setStatus('ok');
      setMsg(
        result.idempotentReplay
          ? `Idempotent replay — returned existing reward ${result.id}.`
          : `Granted ${result.id} for $${result.amount.toFixed(2)}.`,
      );
      onGranted();
    } catch (err) {
      setStatus('error');
      setMsg(err instanceof Error ? err.message : 'Grant failed.');
    }
  };

  return (
    <div style={styles.grantWrap}>
      <div style={styles.grantHead}>
        <span style={styles.activityTitle}>Grant a reward (from your own system)</span>
        <span style={sharedStyles.hint}>admin scope · proxied via server</span>
      </div>
      <div style={styles.grantGrid}>
        <label>
          <span style={sharedStyles.label}>Amount (USD)</span>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={sharedStyles.input}
            inputMode="decimal"
            disabled={status === 'loading'}
          />
        </label>
        <label>
          <span style={sharedStyles.label}>Action code</span>
          <input
            value={actionCode}
            onChange={(e) => setActionCode(e.target.value)}
            style={sharedStyles.input}
            maxLength={64}
            disabled={status === 'loading'}
          />
        </label>
        <label style={styles.grantClientRef}>
          <span style={styles.grantLabelRow}>
            <span style={sharedStyles.label}>Client reference</span>
            <button
              type="button"
              onClick={() => setClientRef(crypto.randomUUID())}
              style={styles.regenButton}
              disabled={status === 'loading'}
            >
              Regenerate
            </button>
          </span>
          <input
            value={clientRef}
            onChange={(e) => setClientRef(e.target.value)}
            style={sharedStyles.input}
            maxLength={128}
            disabled={status === 'loading'}
          />
        </label>
      </div>
      <button
        onClick={submit}
        disabled={status === 'loading'}
        style={{ ...sharedStyles.button, marginTop: 10, width: '100%' }}
      >
        {status === 'loading' ? 'Working…' : 'Grant reward'}
      </button>
      {msg && (
        <p style={status === 'error' ? sharedStyles.error : sharedStyles.success}>{msg}</p>
      )}
      <p style={sharedStyles.hint}>
        <code>POST api/rewards/grant</code> · idempotent on <code>clientReference</code>. Re-send
        with the same reference for an idempotent replay; change the amount with the same reference
        to see a 409.
      </p>
      {last && (
        <details style={styles.debug}>
          <summary style={styles.debugSummary}>Debug: last grant response</summary>
          <pre style={styles.debugPre}>{JSON.stringify(last, null, 2)}</pre>
        </details>
      )}
    </div>
  );
}

function RewardsCard({
  status,
  message,
  rewards,
  products,
  allRewards,
  onClaim,
  onGranted,
}: {
  status: Status;
  message: string | null;
  rewards: Reward[];
  products: Product[];
  allRewards: Reward[];
  onClaim: (productId: string) => void;
  onGranted: () => void;
}) {
  const totalReward = rewards.reduce((s, r) => s + r.amount, 0);
  return (
    <section style={sharedStyles.card}>
      <h2 style={sharedStyles.cardTitle}>5. Rewards &amp; claim</h2>
      <GrantRewardForm onGranted={onGranted} />
      {status === 'loading' && <p style={sharedStyles.note}>Loading…</p>}
      {status === 'error' && <p style={sharedStyles.error}>{message}</p>}
      {status === 'ok' && (
        <>
          <p style={sharedStyles.balance}>
            Confirmed balance: <strong>${totalReward.toFixed(2)}</strong>{' '}
            <span style={sharedStyles.hint}>
              ({rewards.length} confirmed reward{rewards.length === 1 ? '' : 's'})
            </span>
          </p>
          {totalReward === 0 && (
            <p style={sharedStyles.note}>
              No confirmed rewards yet — submit a check-in to earn one.
            </p>
          )}
          {products.length === 0 ? (
            <p style={sharedStyles.note}>No products available to claim right now.</p>
          ) : (
            <ul style={styles.list}>
              {products.map((p) => (
                <li key={p.id} style={styles.listItem}>
                  <div style={{ flex: 1 }}>
                    <div style={styles.itemName}>{p.name}</div>
                    {p.description && <div style={sharedStyles.note}>{p.description}</div>}
                  </div>
                  <button
                    style={sharedStyles.button}
                    onClick={() => onClaim(p.id)}
                    disabled={totalReward === 0}
                  >
                    Claim
                  </button>
                </li>
              ))}
            </ul>
          )}
          <RewardActivity rewards={allRewards} />
        </>
      )}
    </section>
  );
}

function RewardActivity({ rewards }: { rewards: Reward[] }) {
  const relevant = rewards.filter((r) => r.status === 'Confirmed' || r.status === 'Pending');
  if (relevant.length === 0) return null;

  const confirmed = relevant.filter((r) => r.status === 'Confirmed');
  const pending = relevant.filter((r) => r.status === 'Pending');
  const confirmedSum = confirmed.reduce((s, r) => s + r.amount, 0);
  const pendingSum = pending.reduce((s, r) => s + r.amount, 0);

  return (
    <div style={styles.activityWrap}>
      <div style={styles.activityHead}>
        <span style={styles.activityTitle}>Reward activity</span>
        <span style={sharedStyles.hint}>
          ${confirmedSum.toFixed(2)} confirmed · ${pendingSum.toFixed(2)} pending
        </span>
      </div>
      <ul style={styles.list}>
        {relevant.map((r) => (
          <li key={r.id} style={styles.listItem}>
            <div style={{ flex: 1 }}>
              <div style={styles.itemName}>
                ${r.amount.toFixed(2)}
                {r.type && <span style={styles.typePill}> {r.type}</span>}
              </div>
              <div style={sharedStyles.note}>
                {new Date(r.dateRewarded).toLocaleDateString()}
                {r.description && ` • ${r.description}`}
              </div>
            </div>
            <span
              style={{
                ...styles.statusPill,
                ...(r.status === 'Confirmed' ? styles.statusConfirmed : styles.statusPending),
              }}
            >
              {r.status}
            </span>
          </li>
        ))}
      </ul>
      <p style={sharedStyles.hint}>
        <code>GET api/users/by-id/{'{id}'}/rewards</code>
      </p>
    </div>
  );
}

function PayoutsCard({ payouts }: { payouts: Payout[] }) {
  return (
    <section style={sharedStyles.card}>
      <h2 style={sharedStyles.cardTitle}>6. Payouts</h2>
      <p style={sharedStyles.note}>
        Rewards you've already claimed. {payouts.length} payout
        {payouts.length === 1 ? '' : 's'} on record.
      </p>
      <ul style={styles.list}>
        {payouts.map((po) => (
          <li key={po.id} style={styles.listItem}>
            <div style={{ flex: 1 }}>
              <div style={styles.itemName}>${po.amount.toFixed(2)}</div>
              <div style={sharedStyles.note}>
                Claimed {new Date(po.dateClaimed).toLocaleDateString()}
                {po.paymentReferenceId && ` • ref ${po.paymentReferenceId}`}
              </div>
            </div>
            {po.paymentReferenceLink && (
              <a
                href={po.paymentReferenceLink}
                target="_blank"
                rel="noopener noreferrer"
                style={styles.linkButton}
              >
                View
              </a>
            )}
          </li>
        ))}
      </ul>
      <p style={sharedStyles.hint}>
        <code>GET api/users/by-id/{'{id}'}/payouts</code>
      </p>
    </section>
  );
}

// ─── Marketplace ─────────────────────────────────────────────────────────

function MarketplaceCard() {
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [openingSlug, setOpeningSlug] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    listMarketplaceCategories()
      .then((data) => {
        if (!active) return;
        setCategories(data);
        setStatus('ok');
      })
      .catch((err) => {
        if (!active) return;
        setMessage(err instanceof Error ? err.message : 'Failed to load categories.');
        setStatus('error');
      });
    return () => {
      active = false;
    };
  }, []);

  const openCategory = async (slug: string) => {
    setOpeningSlug(slug);
    try {
      const { url } = await createCategoryLink(slug);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not open marketplace.');
    } finally {
      setOpeningSlug(null);
    }
  };

  return (
    <section style={sharedStyles.card}>
      <h2 style={sharedStyles.cardTitle}>7. Marketplace</h2>
      <p style={sharedStyles.note}>
        Hand the user off to Ownli's hosted marketplace for a category. The link is generated with
        an admin token in <code>quickstart-server</code>, then opened in a new tab.
      </p>
      {status === 'loading' && <p style={sharedStyles.note}>Loading categories…</p>}
      {status === 'error' && <p style={sharedStyles.error}>{message}</p>}
      {status === 'ok' &&
        (categories.length === 0 ? (
          <p style={sharedStyles.note}>No marketplace categories available right now.</p>
        ) : (
          <ul style={styles.list}>
            {categories.map((c) => (
              <li key={c.id} style={styles.listItem}>
                <div style={{ flex: 1 }}>
                  <div style={styles.itemName}>{c.name}</div>
                  {c.description && <div style={sharedStyles.note}>{c.description}</div>}
                </div>
                <button
                  style={sharedStyles.button}
                  onClick={() => void openCategory(c.slug)}
                  disabled={openingSlug !== null}
                >
                  {openingSlug === c.slug ? 'Opening…' : 'Open'}
                </button>
              </li>
            ))}
          </ul>
        ))}
      <p style={sharedStyles.hint}>
        <code>GET api/marketplace/categories</code> ·{' '}
        <code>POST api/marketplace/links/category/{'{slug}'}</code> (admin)
      </p>
    </section>
  );
}

// ─── Styles specific to App.tsx ──────────────────────────────────────────

const styles: Record<string, CSSProperties> = {
  main: { maxWidth: 720, margin: '0 auto', padding: '24px 16px 64px' },
  header: { marginBottom: 20 },
  title: { margin: 0, fontSize: 24, fontWeight: 700 },
  subtitle: { marginTop: 6, color: '#6b7280', fontSize: 14, lineHeight: 1.5 },
  kv: { display: 'flex', gap: 10, alignItems: 'baseline', marginBottom: 6, fontSize: 14 },
  k: {
    width: 80,
    color: '#6b7280',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: 600,
  },
  photoRow2: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 10,
    marginTop: 8,
  },
  photoGrid4: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: 10,
    marginTop: 8,
  },
  list: { listStyle: 'none', padding: 0, margin: 0 },
  listItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    padding: '12px 0',
    borderBottom: '1px solid #f3f4f6',
  },
  itemName: { fontWeight: 600, fontSize: 14 },
  linkButton: {
    padding: '8px 14px',
    borderRadius: 8,
    background: '#fff',
    color: '#4f46e5',
    border: '1px solid #4f46e5',
    fontSize: 13,
    fontWeight: 600,
    textDecoration: 'none',
  },
  activityWrap: { marginTop: 16, paddingTop: 14, borderTop: '1px solid #f3f4f6' },
  grantWrap: { marginTop: 8, marginBottom: 16, paddingBottom: 16, borderBottom: '1px solid #f3f4f6' },
  grantHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  grantGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 10,
  },
  grantClientRef: { gridColumn: '1 / -1' },
  grantLabelRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  regenButton: {
    background: 'none',
    border: 'none',
    color: '#4f46e5',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
    padding: 0,
  },
  activityHead: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 6,
  },
  activityTitle: { fontSize: 13, fontWeight: 600, color: '#374151' },
  typePill: { marginLeft: 8, fontSize: 11, fontWeight: 500, color: '#6b7280' },
  statusPill: {
    fontSize: 11,
    fontWeight: 600,
    padding: '3px 8px',
    borderRadius: 999,
    whiteSpace: 'nowrap',
  },
  statusConfirmed: { background: '#dcfce7', color: '#15803d' },
  statusPending: { background: '#fef3c7', color: '#92400e' },
  debug: { marginTop: 14, fontSize: 12, color: '#6b7280' },
  debugSummary: { cursor: 'pointer', userSelect: 'none' },
  debugPre: {
    marginTop: 6,
    padding: 10,
    background: '#f3f4f6',
    border: '1px solid #e5e7eb',
    borderRadius: 8,
    overflow: 'auto',
    maxHeight: 300,
    fontSize: 11,
    lineHeight: 1.4,
  },
};
