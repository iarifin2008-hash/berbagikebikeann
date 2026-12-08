import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  FileText,
  History,
  Loader2,
  LogOut,
  Palette,
  Pencil,
  RotateCcw,
  Save,
  Undo2,
} from 'lucide-react';
import type { RealtimeStatus } from '../../types/content';

interface DeveloperToolbarProps {
  adminEmail: string;
  realtimeStatus: RealtimeStatus;
  version: number | null;
  editMode: boolean;
  isDirty: boolean;
  isSaving: boolean;
  previewVersion: number | null;
  onToggleEditMode: () => void;
  onOpenThemeDrawer: () => void;
  onOpenContentStudio: () => void;
  onOpenHistory: () => void;
  onSave: () => void;
  onDiscard: () => void;
  onLogout: () => void;
  onRestorePreview: () => void;
  onCancelPreview: () => void;
}

/**
 * Toolbar melayang khusus developer yang sudah terverifikasi lewat rpc('is_admin').
 * Tidak pernah dirender di DOM untuk pengunjung biasa.
 */
export function DeveloperToolbar({
  adminEmail,
  realtimeStatus,
  version,
  editMode,
  isDirty,
  isSaving,
  previewVersion,
  onToggleEditMode,
  onOpenThemeDrawer,
  onOpenContentStudio,
  onOpenHistory,
  onSave,
  onDiscard,
  onLogout,
  onRestorePreview,
  onCancelPreview,
}: DeveloperToolbarProps) {
  const [collapsed, setCollapsed] = useState(false);

  const statusMeta =
    realtimeStatus === 'connected'
      ? { dot: 'bg-emerald-400', label: 'Tersambung' }
      : realtimeStatus === 'connecting'
        ? { dot: 'bg-amber-400', label: 'Menyambungkan...' }
        : realtimeStatus === 'unconfigured'
          ? { dot: 'bg-slate-400', label: 'Supabase belum diatur' }
          : { dot: 'bg-rose-400', label: 'Terputus' };

  if (collapsed) {
    return (
      <div className="fixed bottom-4 left-4 z-40">
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          className="inline-flex items-center gap-2.5 px-4 py-2.5 bg-slate-900/95 hover:bg-slate-900 text-white text-xs font-semibold rounded-full shadow-2xl border border-white/15 backdrop-blur-md"
        >
          <span className={`w-2 h-2 rounded-full ${statusMeta.dot}`} aria-hidden="true" />
          <span>Mode Developer</span>
          {isDirty && <span className="text-amber-300">· Belum disimpan</span>}
          <ChevronUp className="w-4 h-4 text-slate-300" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label="Toolbar Developer"
      className="fixed inset-x-0 bottom-3 z-40 px-3 sm:px-4 pointer-events-none"
    >
      <div className="max-w-5xl mx-auto pointer-events-auto flex flex-col gap-2">
        {/* Banner khusus saat mempratinjau versi riwayat lama */}
        {previewVersion !== null && (
          <div className="px-4 py-2.5 bg-amber-950 text-amber-50 border border-amber-700/80 rounded-xl shadow-xl flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
            <p>
              Sedang mempratinjau riwayat <strong>versi v{previewVersion}</strong>. Perubahan belum disimpan ke publik.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRestorePreview}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-lg transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pulihkan versi ini</span>
              </button>
              <button
                type="button"
                onClick={onCancelPreview}
                disabled={isSaving}
                className="px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors"
              >
                Tutup pratinjau
              </button>
            </div>
          </div>
        )}

        {/* Dock Utama Developer */}
        <div className="bg-slate-900/95 text-white border border-white/12 rounded-2xl shadow-2xl backdrop-blur-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Status Realtime & Info Sesi */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="inline-flex items-center gap-2 text-xs text-slate-200 whitespace-nowrap">
              <span className={`w-2 h-2 rounded-full shrink-0 ${statusMeta.dot}`} aria-hidden="true" />
              <span className="font-medium">{statusMeta.label}</span>
              {version !== null && (
                <span className="text-slate-400 tabular-nums">· v{version}</span>
              )}
            </div>

            {isDirty && previewVersion === null && (
              <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                · Ada perubahan belum disimpan
              </span>
            )}

            <span className="hidden lg:inline text-[11px] text-slate-400 truncate max-w-[180px]" title={adminEmail}>
              {adminEmail}
            </span>
          </div>

          {/* Tombol Aksi */}
          <div className="flex items-center gap-1.5 overflow-x-auto max-w-full py-0.5">
            <button
              type="button"
              onClick={onToggleEditMode}
              disabled={previewVersion !== null}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 ${
                editMode
                  ? 'bg-brand-500 text-white'
                  : 'bg-white/10 hover:bg-white/18 text-slate-100'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editMode ? 'Mode Edit: Aktif' : 'Mode Edit'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenThemeDrawer}
              disabled={previewVersion !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/18 text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Palette className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit UI</span>
            </button>

            <button
              type="button"
              onClick={onOpenContentStudio}
              disabled={previewVersion !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/18 text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Edit Semua Isi</span>
            </button>

            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/18 text-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Riwayat</span>
            </button>

            {isDirty && previewVersion === null && (
              <button
                type="button"
                onClick={onDiscard}
                disabled={isSaving}
                title="Batalkan semua perubahan yang belum disimpan"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-rose-500/25 text-rose-200 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Batalkan</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSave}
              disabled={!isDirty || isSaving || previewVersion !== null}
              title="Simpan ke Supabase (Ctrl/Cmd + S)"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-400 text-slate-950 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              disabled={isSaving}
              title="Keluar dari Mode Developer"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-white/8 hover:bg-white/18 text-slate-300 hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>

            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Ciutkan toolbar developer"
              title="Ciutkan toolbar"
              className="inline-flex items-center justify-center w-7 h-7 text-slate-400 hover:text-white hover:bg-white/12 rounded-lg shrink-0"
            >
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
