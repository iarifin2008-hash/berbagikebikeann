/**
 * Utilitas keamanan, sanitasi URL, deepMerge tahan prototype-pollution,
 * dan pemformatan angka/tanggal bahasa Indonesia.
 */

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Validasi tautan keluar/navigasi agar aman dari XSS (hanya #anchor, https:, mailto:, atau wa.me).
 */
export function sanitizeHref(raw: string | undefined | null, fallback = '#'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  // Anchor internal seksi (#donasi, #tentang, dll.)
  if (/^#[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }

  // Izinkan tautan wa.me tanpa protokol -> normalisasi ke https://
  if (/^wa\.me\/[0-9]+(\?.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }

  return fallback;
}

/**
 * Validasi URL gambar agar hanya menerima https: atau aset lokal /src/assets/images/.
 */
export function sanitizeImageUrl(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Aset lokal bawaan yang aman (tanpa path traversal)
  if (
    trimmed.startsWith('/src/assets/images/') &&
    !trimmed.includes('..') &&
    /^\/src\/assets\/images\/[a-zA-Z0-9._-]+$/.test(trimmed)
  ) {
    return trimmed;
  }

  // Gambar hasil unggahan developer di server sendiri (UUID + ekstensi aman)
  if (/^\/api\/uploads\/[a-f0-9-]{36}\.(webp|png|jpg|gif)$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }

  return '';
}

/**
 * Ekstrak & validasi ID video YouTube (tepat 11 karakter [A-Za-z0-9_-]).
 */
export function extractYouTubeId(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
      return /^[A-Za-z0-9_-]{11}$/.test(seg) ? seg : '';
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live');
      if (markerIdx >= 0 && parts[markerIdx + 1] && /^[A-Za-z0-9_-]{11}$/.test(parts[markerIdx + 1])) {
        return parts[markerIdx + 1];
      }
    }
  } catch {
    return '';
  }

  return '';
}

/**
 * Bersihkan nomor WhatsApp menjadi digit murni format internasional (contoh: 6288216419059).
 */
export function sanitizeWhatsAppNumber(raw: string | undefined | null): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

/**
 * Buat URL WhatsApp aman dengan pesan yang di-encode.
 */
export function buildWhatsAppUrl(phoneRaw: string, message?: string): string {
  const phone = sanitizeWhatsAppNumber(phoneRaw);
  if (!phone) return '#donasi';
  const base = `https://wa.me/${phone}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

/**
 * Bersihkan nomor rekening dari spasi/tanda hubung saat disalin.
 */
export function stripAccountSpaces(raw: string): string {
  return String(raw ?? '').replace(/[\s-]+/g, '');
}

/**
 * Validasi kode warna hex 6 digit (#RRGGBB).
 */
export function isValidHex(hex: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

/**
 * Konversi #RRGGBB menjadi kanal RGB "R G B" untuk CSS variable Tailwind.
 */
export function hexToRgbChannels(hex: string, fallback = '58 155 240'): string {
  const clean = hex.trim();
  if (!isValidHex(clean)) return fallback;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return `${r} ${g} ${b}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Deep-merge aman: menimpa objek bawaan dengan data dari database.
 * Array dari override langsung menggantikan array bawaan agar penghapusan item tetap terjaga.
 * Melindungi dari prototype pollution.
 */
export function deepMerge<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) {
    return structuredClone(base);
  }

  if (Array.isArray(base)) {
    if (Array.isArray(override)) {
      return structuredClone(override) as unknown as T;
    }
    return structuredClone(base);
  }

  if (isPlainObject(base) && isPlainObject(override)) {
    const result: Record<string, unknown> = {};
    const baseKeys = Object.keys(base);
    for (const key of baseKeys) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      const baseVal = base[key];
      if (Object.prototype.hasOwnProperty.call(override, key) && override[key] !== undefined) {
        result[key] = deepMerge(baseVal, override[key]);
      } else {
        result[key] = structuredClone(baseVal);
      }
    }
    return result as T;
  }

  if (typeof override === typeof base) {
    return override as T;
  }

  return structuredClone(base);
}

/**
 * Format angka Rupiah sesuai standar Indonesia (id-ID).
 */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) && amount >= 0 ? Math.round(amount) : 0;
  return `Rp ${safe.toLocaleString('id-ID')}`;
}

/**
 * Format timestamp ISO menjadi tanggal & jam ramah bahasa Indonesia.
 */
export function formatDateTimeId(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

/**
 * Buat ID unik ringan untuk item daftar baru.
 */
export function createItemId(prefix = 'item'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Helper salin teks ke clipboard dengan fallback execCommand untuk browser lama.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Lanjut ke fallback execCommand
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
