import { useEffect, useMemo, useRef, useState, type FormEvent, type TouchEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Loader2,
  X,
} from 'lucide-react';
import type { PhotoItem } from '../types/content';
import { sanitizeImageUrl } from '../lib/security';
import { buildPlaceholderQrMatrix, downloadQrisAsset } from '../lib/qris';

/* ============================================================================
 * 1. MODAL PERBESAR QRIS
 * ========================================================================== */
interface QrisModalProps {
  open: boolean;
  qrisUrl: string;
  caption: string;
  brandName: string;
  onClose: () => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function QrisModal({
  open,
  qrisUrl,
  caption,
  brandName,
  onClose,
  onNotify,
}: QrisModalProps) {
  const safeUrl = sanitizeImageUrl(qrisUrl);
  const matrix = useMemo(() => buildPlaceholderQrMatrix(21), []);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleDownload = async () => {
    const ok = await downloadQrisAsset(qrisUrl, brandName);
    onNotify(
      ok ? 'Gambar QRIS berhasil diunduh.' : 'Gagal mengunduh QRIS. Coba simpan manual.',
      ok ? 'success' : 'warning'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`QRIS ${brandName}`}
    >
      <div className="fixed inset-0 bg-slate-900/65 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-md bg-white bk-card shadow-2xl p-6 text-center">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup modal QRIS"
          className="absolute top-4 right-4 inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <p className="text-xs font-semibold text-brand-700">Pindai melalui aplikasi bank / e-wallet</p>
        <h3 className="text-lg font-bold text-slate-900 mt-1 mb-4">QRIS {brandName}</h3>

        <div className="bg-brand-50/70 border border-brand-100 bk-media p-4 flex items-center justify-center">
          {safeUrl ? (
            <img
              src={safeUrl}
              alt={`QRIS Donasi ${brandName}`}
              referrerPolicy="no-referrer"
              className="max-h-[60vh] w-auto object-contain rounded-lg"
            />
          ) : (
            <div className="py-4 flex flex-col items-center gap-3">
              <span className="text-xs font-bold tracking-wider text-brand-700">PRATINJAU CONTOH QRIS</span>
              <svg viewBox="0 0 21 21" className="w-60 h-60 text-slate-900" aria-hidden="true">
                <rect width="21" height="21" fill="#ffffff" rx="1" />
                {matrix.map((row, y) =>
                  row.map((on, x) =>
                    on ? <rect key={`${x}-${y}`} x={x} y={y} width={0.94} height={0.94} fill="currentColor" /> : null
                  )
                )}
                <rect x="8.3" y="8.3" width="4.4" height="4.4" rx="0.8" fill="rgb(var(--brand-700))" />
                <text x="10.5" y="11.35" textAnchor="middle" fill="#ffffff" fontSize="2.2" fontWeight="700">
                  BK
                </text>
              </svg>
            </div>
          )}
        </div>

        {caption && <p className="mt-3 text-xs text-slate-500 leading-relaxed">{caption}</p>}

        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-brand-700 hover:bg-slate-900 bk-btn transition-colors"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Unduh QRIS</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 bk-btn transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. LIGHTBOX GALERI FOTO (Panah, Esc, Touch Swipe)
 * ========================================================================== */
interface LightboxModalProps {
  photos: PhotoItem[];
  index: number | null;
  onChangeIndex: (next: number) => void;
  onClose: () => void;
}

export function LightboxModal({ photos, index, onChangeIndex, onClose }: LightboxModalProps) {
  const touchStartX = useRef<number | null>(null);
  const isOpen = index !== null && photos.length > 0 && index >= 0 && index < photos.length;

  useEffect(() => {
    if (!isOpen || index === null) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') onChangeIndex((index + 1) % photos.length);
      else if (e.key === 'ArrowLeft') onChangeIndex((index - 1 + photos.length) % photos.length);
    };

    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, index, photos.length, onChangeIndex, onClose]);

  if (!isOpen || index === null) return null;

  const current = photos[index];
  const safeSrc = sanitizeImageUrl(current.url);

  const goPrev = () => onChangeIndex((index - 1 + photos.length) % photos.length);
  const goNext = () => onChangeIndex((index + 1) % photos.length);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 45) {
      if (delta < 0) goNext();
      else goPrev();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center p-4 bg-slate-950/92 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Penampil foto dokumentasi"
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Bar Atas */}
      <div
        className="w-full max-w-5xl flex items-center justify-between text-white/85 pb-3"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-sm font-medium tabular-nums">
          {index + 1} / {photos.length}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup lightbox"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-white/15 transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Area Gambar + Panah */}
      <div
        className="relative w-full max-w-5xl flex-1 flex items-center justify-center min-h-0"
        onClick={(e) => e.stopPropagation()}
      >
        {photos.length > 1 && (
          <button
            type="button"
            onClick={goPrev}
            aria-label="Foto sebelumnya"
            className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white mr-4 shrink-0 transition-colors"
          >
            <ChevronLeft className="w-6 h-6" aria-hidden="true" />
          </button>
        )}

        <div className="flex-1 flex flex-col items-center justify-center min-w-0 max-h-full">
          {safeSrc ? (
            <img
              src={safeSrc}
              alt={current.caption || `Foto ${index + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-[74vh] max-w-full object-contain rounded-xl shadow-2xl select-none"
            />
          ) : (
            <div className="w-80 h-56 rounded-xl bg-slate-800 flex items-center justify-center text-slate-300 text-sm">
              Gambar tidak dapat dimuat
            </div>
          )}
          {current.caption && (
            <p className="mt-4 text-sm text-white/90 text-center max-w-2xl leading-relaxed">
              {current.caption}
            </p>
          )}
        </div>

        {photos.length > 1 && (
          <button
            type="button"
            onClick={goNext}
            aria-label="Foto berikutnya"
            className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white ml-4 shrink-0 transition-colors"
          >
            <ChevronRight className="w-6 h-6" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Navigasi Mobile */}
      {photos.length > 1 && (
        <div
          className="sm:hidden pt-3 flex items-center gap-6 text-white"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={goPrev}
            aria-label="Foto sebelumnya"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/15"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="text-xs text-white/70">Geser foto</span>
          <button
            type="button"
            onClick={goNext}
            aria-label="Foto berikutnya"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-white/15"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
 * 3. MODAL AKSES PIN (Verifikasi server-side + klaim PIN pertama kali bila belum diset)
 * ========================================================================== */
interface LoginModalProps {
  open: boolean;
  pinMode: 'env' | 'claimed' | 'setup' | 'loading';
  onClose: () => void;
  onSubmitPin: (pin: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  onSetupPin: (pin: string) => Promise<{ ok: true } | { ok: false; message: string }>;
}

export function LoginModal({ open, pinMode, onClose, onSubmitPin, onSetupPin }: LoginModalProps) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPin('');
    setConfirmPin('');
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, loading, onClose]);

  if (!open) return null;

  const isSetup = pinMode === 'setup';
  const isChecking = pinMode === 'loading';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = pin.trim();
    if (!cleaned) {
      setError('Masukkan PIN terlebih dahulu.');
      return;
    }

    if (isSetup) {
      if (cleaned.length < 6) {
        setError('PIN minimal terdiri dari 6 karakter.');
        return;
      }
      if (cleaned !== confirmPin.trim()) {
        setError('Konfirmasi PIN tidak sama.');
        return;
      }
    }

    setLoading(true);
    setError(null);
    try {
      const result = isSetup ? await onSetupPin(cleaned) : await onSubmitPin(cleaned);
      if (result.ok) {
        setPin('');
        setConfirmPin('');
        onClose();
      } else {
        setError(result.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="access-pin-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs"
        onClick={() => {
          if (!loading) onClose();
        }}
      />
      <div className="relative z-10 w-full max-w-sm bg-white bk-card shadow-2xl border border-slate-200 p-6 sm:p-7">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Tutup dialog"
          className="absolute top-4 right-4 inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-brand-50 text-brand-700 mb-4">
          <KeyRound className="w-5 h-5" aria-hidden="true" />
        </div>

        <h2 id="access-pin-title" className="text-xl font-extrabold text-ink">
          {isSetup ? 'Atur PIN Awal' : 'Masukkan PIN'}
        </h2>
        <p className="mt-1 text-sm text-slate-600 leading-relaxed">
          {isSetup
            ? 'Tetapkan PIN akses pertama kali. PIN disimpan terenkripsi di server.'
            : 'Masukkan PIN akses yang valid untuk melanjutkan.'}
        </p>

        {isSetup && (
          <div className="mt-4 p-3 rounded-xl bg-brand-50 border border-brand-100 text-xs text-slate-700 flex gap-2.5 leading-relaxed">
            <Info className="w-4 h-4 text-brand-700 shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              Pengaturan ini hanya muncul sekali. Anda juga bisa mengunci PIN lewat{' '}
              <span className="font-semibold">Settings → Secrets</span> (<code className="bg-white px-1 rounded">DEVELOPER_PIN</code>).
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="access-pin-input" className="block text-xs font-bold text-slate-700 mb-1.5">
              {isSetup ? 'PIN Baru' : 'PIN'}
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="access-pin-input"
                type={showPin ? 'text' : 'password'}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                required
                maxLength={64}
                disabled={isChecking || loading}
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 pr-11 text-sm bg-slate-50 border border-slate-200 focus:border-brand-700 focus:bg-white bk-btn focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                disabled={isChecking || loading}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Lihat PIN'}
                className="absolute inset-y-0 right-1 inline-flex items-center justify-center w-9 text-slate-400 hover:text-slate-700"
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {isSetup && (
            <div>
              <label htmlFor="access-pin-confirm" className="block text-xs font-bold text-slate-700 mb-1.5">
                Ulangi PIN Baru
              </label>
              <input
                id="access-pin-confirm"
                type={showPin ? 'text' : 'password'}
                autoComplete="new-password"
                required
                maxLength={64}
                disabled={isChecking || loading}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Ketik ulang PIN"
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 focus:border-brand-700 focus:bg-white bk-btn focus:outline-none disabled:opacity-60"
              />
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg"
            >
              {error}
            </p>
          )}

          <div className="pt-1 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 bk-btn transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isChecking || loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bk-btn-gradient disabled:opacity-50 bk-btn transition-colors"
            >
              {(isChecking || loading) && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {isChecking
                  ? 'Memuat...'
                  : loading
                    ? 'Memeriksa...'
                    : isSetup
                      ? 'Simpan & Masuk'
                      : 'Masuk'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
