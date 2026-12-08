import { ArrowDown, ArrowUp, Copy, Pencil, Trash2 } from 'lucide-react';

interface ListItemControlsProps {
  index: number;
  total: number;
  itemLabel: string;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onEditDetails?: () => void;
  className?: string;
}

/**
 * Bilah aksi kecil untuk mengelola urutan, duplikat, ubah detail, dan hapus item daftar.
 * Hanya dirender saat developer login (isAdmin) dan Mode Edit aktif.
 */
export function ListItemControls({
  index,
  total,
  itemLabel,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onDelete,
  onEditDetails,
  className = '',
}: ListItemControlsProps) {
  return (
    <div
      className={`inline-flex items-center gap-1 p-1 bg-slate-900/90 text-white rounded-lg shadow-sm ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {onEditDetails && (
        <button
          type="button"
          onClick={onEditDetails}
          title={`Atur detail ${itemLabel}`}
          aria-label={`Atur detail ${itemLabel}`}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium hover:bg-white/15 rounded transition-colors whitespace-nowrap"
        >
          <Pencil className="w-3 h-3" aria-hidden="true" />
          <span>Detail</span>
        </button>
      )}
      <button
        type="button"
        onClick={onMoveUp}
        disabled={index === 0}
        title="Pindah ke atas"
        aria-label={`Pindahkan ${itemLabel} ke atas`}
        className="p-1 hover:bg-white/15 disabled:opacity-35 rounded transition-colors"
      >
        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onMoveDown}
        disabled={index === total - 1}
        title="Pindah ke bawah"
        aria-label={`Pindahkan ${itemLabel} ke bawah`}
        className="p-1 hover:bg-white/15 disabled:opacity-35 rounded transition-colors"
      >
        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDuplicate}
        title="Duplikat"
        aria-label={`Duplikat ${itemLabel}`}
        className="p-1 hover:bg-white/15 rounded transition-colors"
      >
        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        title="Hapus"
        aria-label={`Hapus ${itemLabel}`}
        className="p-1 text-rose-300 hover:bg-rose-500/25 rounded transition-colors"
      >
        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}
