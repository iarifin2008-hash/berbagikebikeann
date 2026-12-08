import { useEffect } from 'react';
import { AlertTriangle, Eye, History, Loader2, RotateCcw, X } from 'lucide-react';
import type { HistoryEntry } from '../../types/content';
import { formatDateTimeId } from '../../lib/security';

/* ============================================================================
 * 1. MODAL KONFIRMASI UMUM (pengganti window.confirm)
 * ========================================================================== */
interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Lanjutkan',
  cancelLabel = 'Batal',
  tone = 'primary',
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs" onClick={onCancel} />
      <div className="relative z-10 w-full max-w-md bg-white bk-card shadow-2xl border border-slate-200 p-6">
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 bk-btn transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-semibold text-white bk-btn transition-colors ${
              tone === 'danger' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-brand-700 hover:bg-slate-900'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. MODAL KONFLIK VERSI (Optimistic Locking)
 * ========================================================================== */
interface ConflictModalProps {
  open: boolean;
  localVersion: number | null;
  busy: boolean;
  onLoadLatest: () => void;
  onForceOverwrite: () => void;
  onClose: () => void;
}

export function ConflictModal({
  open,
  localVersion,
  busy,
  onLoadLatest,
  onForceOverwrite,
  onClose,
}: ConflictModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" onClick={() => !busy && onClose()} />
      <div className="relative z-10 w-full max-w-md bg-white bk-card shadow-2xl border border-amber-200 p-6">
        <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-amber-100 text-amber-800 mb-4">
          <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        </div>
        <h3 className="text-lg font-bold text-slate-900">Konflik Versi Terdeteksi</h3>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          Konten di database sudah diperbarui dari perangkat lain sejak Anda mulai mengedit
          {localVersion !== null ? ` (versi lokal Anda: v${localVersion})` : ''}. Pilih tindakan yang diinginkan:
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onLoadLatest}
            disabled={busy}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-brand-700 hover:bg-slate-900 disabled:opacity-50 bk-btn transition-colors"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            <span>Muat versi terbaru</span>
          </button>
          <button
            type="button"
            onClick={onForceOverwrite}
            disabled={busy}
            className="w-full px-4 py-2.5 text-sm font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 bk-btn transition-colors"
          >
            Timpa dengan versi saya
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="w-full px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            Kembali ke editor
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. MODAL RIWAYAT PERUBAHAN (20 Versi Terakhir dari site_content_history)
 * ========================================================================== */
interface HistoryModalProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  items: HistoryEntry[];
  currentVersion: number | null;
  onClose: () => void;
  onRefresh: () => void;
  onPreview: (entry: HistoryEntry) => void;
  onRestore: (entry: HistoryEntry) => void;
}

export function HistoryModal({
  open,
  loading,
  error,
  items,
  currentVersion,
  onClose,
  onRefresh,
  onPreview,
  onRestore,
}: HistoryModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl bg-white bk-card shadow-2xl border border-slate-200 flex flex-col max-h-[82vh]">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-brand-700" aria-hidden="true" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Riwayat Perubahan</h3>
              <p className="text-xs text-slate-500">
                Menampilkan maksimal 20 versi sebelum versi aktif
                {currentVersion !== null ? ` (v${currentVersion})` : ''}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal riwayat"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-brand-700" aria-hidden="true" />
              <span>Memuat riwayat versi...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 text-center">
              <p>{error}</p>
              <button
                type="button"
                onClick={onRefresh}
                className="mt-3 text-xs font-semibold underline"
              >
                Coba muat ulang
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Belum ada riwayat versi tersimpan. Riwayat otomatis dibuat setiap kali Anda menyimpan perubahan.
            </div>
          ) : (
            <ul className="divide-y divide-slate-200/80 border border-slate-200/80 rounded-xl overflow-hidden">
              {items.map((entry) => (
                <li
                  key={entry.id}
                  className="p-4 bg-white hover:bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900 tabular-nums">
                      Versi v{entry.version}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Diarsipkan {formatDateTimeId(entry.saved_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreview(entry)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pratinjau</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRestore(entry)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-brand-700 hover:bg-slate-900 rounded-lg transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pulihkan</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
