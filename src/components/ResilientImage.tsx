import { useEffect, useId, useState, type ChangeEvent } from 'react';
import { Bike, ImagePlus, Loader2 } from 'lucide-react';
import { sanitizeImageUrl } from '../lib/security';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  wrapperClassName?: string;
  fallbackTitle?: string;
  priority?: boolean;
  editable?: boolean;
  uploadFolder?: string;
  onUploadFile?: (file: File, folder: string, onProgress: (pct: number) => void) => Promise<void>;
  onClick?: () => void;
}

/**
 * Gambar tangguh dengan lazy loading, validasi URL aman, fallback pastel SVG bila gagal dimuat,
 * serta tombol "Ganti gambar" khusus saat Mode Edit developer aktif.
 */
export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  wrapperClassName = 'relative overflow-hidden',
  fallbackTitle = 'Berbagi Kebikean',
  priority = false,
  editable = false,
  uploadFolder = 'media',
  onUploadFile,
  onClick,
}: ResilientImageProps) {
  const inputId = useId();
  const safeUrl = sanitizeImageUrl(src);
  const [hasError, setHasError] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    setHasError(false);
  }, [safeUrl]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onUploadFile) return;
    setProgress(8);
    try {
      await onUploadFile(file, uploadFolder, (pct) => setProgress(pct));
    } finally {
      window.setTimeout(() => setProgress(null), 400);
    }
  };

  return (
    <div className={wrapperClassName}>
      {safeUrl && !hasError ? (
        <img
          src={safeUrl}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          onClick={onClick}
          className={className}
        />
      ) : (
        <div
          onClick={onClick}
          className="w-full h-full min-h-[160px] flex flex-col items-center justify-center gap-2.5 p-6 text-center bg-gradient-to-br from-brand-50 via-brand-100/70 to-mint-100/80 text-brand-700"
        >
          <Bike className="w-9 h-9 opacity-75" aria-hidden="true" />
          <span className="text-sm font-medium text-slate-700 max-w-[20ch]">{fallbackTitle}</span>
        </div>
      )}

      {editable && onUploadFile && (
        <div className="absolute inset-x-3 bottom-3 z-20 flex items-center justify-end pointer-events-none">
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="sr-only"
            onChange={handleFileChange}
            disabled={progress !== null}
          />
          <label
            htmlFor={inputId}
            onClick={(e) => e.stopPropagation()}
            className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900/85 hover:bg-slate-900 bk-btn shadow-md cursor-pointer transition-colors whitespace-nowrap"
          >
            {progress !== null ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                <span>Mengunggah {progress}%</span>
              </>
            ) : (
              <>
                <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ganti gambar</span>
              </>
            )}
          </label>
        </div>
      )}
    </div>
  );
}
