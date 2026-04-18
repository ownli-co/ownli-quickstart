import { useEffect, useRef, type CSSProperties } from 'react';

type Props = {
  label: string;
  /** In-memory file picked by the user. Null if not picked (or already submitted). */
  file: File | null;
  /** Remote URL returned by the upload endpoint, if we've already uploaded. */
  uploadedUrl?: string | null;
  /** Upload state driven by the parent during submit. */
  uploadState?: 'idle' | 'uploading' | 'error';
  disabled?: boolean;
  onFileChange: (file: File | null) => void;
};

export function PhotoPicker({
  label,
  file,
  uploadedUrl,
  uploadState = 'idle',
  disabled,
  onFileChange,
}: Props) {
  const blobRef = useRef<string | null>(null);
  const blobUrl = file ? getOrCreateBlob(file, blobRef) : null;

  useEffect(() => {
    return () => {
      if (blobRef.current) URL.revokeObjectURL(blobRef.current);
    };
  }, []);

  const previewSrc = blobUrl ?? uploadedUrl ?? null;

  return (
    <div style={styles.box}>
      <div style={styles.header}>
        <span style={styles.label}>{label}</span>
        {uploadState === 'uploading' && <span style={styles.pillBusy}>uploading…</span>}
        {uploadState === 'error' && <span style={styles.pillErr}>error</span>}
        {uploadState === 'idle' && uploadedUrl && !file && (
          <span style={styles.pillOk}>cached</span>
        )}
        {uploadState === 'idle' && uploadedUrl && file && (
          <span style={styles.pillOk}>uploaded</span>
        )}
      </div>

      <label style={styles.dropzone}>
        {previewSrc ? (
          <img src={previewSrc} alt={label} style={styles.preview} />
        ) : (
          <div style={styles.empty}>Tap to pick / take photo</div>
        )}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          disabled={disabled || uploadState === 'uploading'}
          style={{ display: 'none' }}
          onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
        />
      </label>

      {uploadedUrl && (
        <div style={styles.urlWrap} title={uploadedUrl}>
          <span style={styles.urlLabel}>Uploaded URL</span>
          <code style={styles.url}>{uploadedUrl}</code>
        </div>
      )}

      {(file || uploadedUrl) && (
        <button
          type="button"
          onClick={() => onFileChange(null)}
          disabled={disabled || uploadState === 'uploading'}
          style={styles.clear}
        >
          clear
        </button>
      )}
    </div>
  );
}

function getOrCreateBlob(file: File, ref: React.MutableRefObject<string | null>): string {
  // Revoke stale blob if the file reference changed
  if (ref.current && (ref as unknown as { _file?: File })._file !== file) {
    URL.revokeObjectURL(ref.current);
    ref.current = null;
  }
  if (!ref.current) {
    ref.current = URL.createObjectURL(file);
    (ref as unknown as { _file?: File })._file = file;
  }
  return ref.current;
}

const styles: Record<string, CSSProperties> = {
  box: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    border: '1px solid #e5e7eb',
    borderRadius: 10,
    padding: 10,
    background: '#fff',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  label: { fontSize: 12, fontWeight: 600, color: '#374151' },
  dropzone: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'stretch',
    borderRadius: 8,
    cursor: 'pointer',
    background: '#fafafa',
    minHeight: 140,
    overflow: 'hidden',
    border: '1px dashed #d1d5db',
  },
  empty: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#9ca3af',
    fontSize: 13,
    textAlign: 'center',
    padding: '20px 8px',
  },
  preview: { width: '100%', maxHeight: 200, objectFit: 'cover', display: 'block' },
  urlWrap: {
    marginTop: 8,
    padding: '6px 8px',
    background: '#f3f4f6',
    borderRadius: 6,
    fontSize: 10.5,
    lineHeight: 1.35,
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  urlLabel: {
    fontSize: 9,
    fontWeight: 700,
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  url: {
    fontSize: 10.5,
    color: '#374151',
    wordBreak: 'break-all',
    background: 'transparent',
    padding: 0,
  },
  pillOk: {
    fontSize: 10,
    fontWeight: 700,
    padding: '2px 6px',
    borderRadius: 999,
    background: '#dcfce7',
    color: '#15803d',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  pillBusy: {
    fontSize: 10,
    fontWeight: 700,
    padding: '2px 6px',
    borderRadius: 999,
    background: '#dbeafe',
    color: '#1e40af',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  pillErr: {
    fontSize: 10,
    fontWeight: 700,
    padding: '2px 6px',
    borderRadius: 999,
    background: '#fee2e2',
    color: '#b91c1c',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  clear: {
    marginTop: 8,
    alignSelf: 'flex-start',
    background: 'transparent',
    color: '#6b7280',
    border: '1px solid #e5e7eb',
    borderRadius: 6,
    padding: '4px 10px',
    fontSize: 11,
    cursor: 'pointer',
  },
};
