/**
 * Klien autentikasi PIN Developer & manajemen konten/media server-side.
 *
 * Keamanan:
 * - Token sesi Authorization: Bearer HANYA disimpan di memori JS (tidak pernah di localStorage/sessionStorage).
 * - PIN tidak pernah disimpan di kode frontend; seluruh verifikasi & hashing (scrypt) berjalan di server.
 */

import type { HistoryEntry, SiteContent, SiteContentRow } from '../types/content';

export type DevPinMode = 'env' | 'claimed' | 'setup';
export type StorageBackend = 'supabase' | 'supabase-readonly' | 'local';

export type SaveContentResult =
  | { status: 'saved'; version: number; updatedAt: string; storage: StorageBackend }
  | { status: 'conflict'; currentVersion?: number }
  | { status: 'error'; message: string };

// Token sesi disimpan eksklusif di memori runtime browser (hilang otomatis saat tab ditutup/refresh).
let memoryDevToken: string | null = null;
let memoryTokenExpiresAt = 0;

export function getDevBearerToken(): string | null {
  if (!memoryDevToken) return null;
  if (memoryTokenExpiresAt > 0 && Date.now() >= memoryTokenExpiresAt) {
    memoryDevToken = null;
    memoryTokenExpiresAt = 0;
    return null;
  }
  return memoryDevToken;
}

export function clearDevBearerToken(): void {
  memoryDevToken = null;
  memoryTokenExpiresAt = 0;
}

function authHeaders(): Record<string, string> {
  const token = getDevBearerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function getDevAuthStatus(): Promise<{
  mode: DevPinMode;
  authenticated: boolean;
  storage?: StorageBackend;
  missingEnv?: string[];
}> {
  try {
    const res = await fetch('/api/dev/status', {
      cache: 'no-store',
      headers: authHeaders(),
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { mode: 'claimed', authenticated: false };
    }
    const json = (await res.json()) as {
      mode?: DevPinMode;
      authenticated?: boolean;
      storage?: StorageBackend;
      missingEnv?: string[];
    };
    const mode: DevPinMode =
      json.mode === 'env' || json.mode === 'setup' || json.mode === 'claimed'
        ? json.mode
        : 'claimed';
    return {
      mode,
      authenticated: Boolean(json.authenticated),
      storage: json.storage,
      missingEnv: Array.isArray(json.missingEnv) ? json.missingEnv : undefined,
    };
  } catch {
    return { mode: 'claimed', authenticated: false };
  }
}

export async function setupFirstRunPin(
  pin: string
): Promise<
  | { ok: true; mode: DevPinMode; storage: StorageBackend; missingEnv: string[] }
  | { ok: false; message: string }
> {
  try {
    const res = await fetch('/api/dev/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pin.trim() }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      token?: string;
      expiresAt?: number;
      mode?: DevPinMode;
      storage?: StorageBackend;
      missingEnv?: string[];
      error?: string;
    };
    if (!res.ok || !json.token) {
      return { ok: false, message: json.error || 'Gagal menyimpan PIN.' };
    }
    memoryDevToken = json.token;
    memoryTokenExpiresAt = typeof json.expiresAt === 'number' ? json.expiresAt : Date.now() + 12 * 3600 * 1000;
    return {
      ok: true,
      mode: json.mode ?? 'claimed',
      storage: json.storage ?? 'local',
      missingEnv: Array.isArray(json.missingEnv) ? json.missingEnv : [],
    };
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server.' };
  }
}

export async function loginWithPin(
  pin: string
): Promise<
  | { ok: true; mode: DevPinMode; storage: StorageBackend; missingEnv: string[] }
  | { ok: false; message: string }
> {
  try {
    const res = await fetch('/api/dev/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pin.trim() }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      token?: string;
      expiresAt?: number;
      mode?: DevPinMode;
      storage?: StorageBackend;
      missingEnv?: string[];
      error?: string;
    };
    if (!res.ok || !json.token) {
      return { ok: false, message: json.error || 'PIN tidak sesuai.' };
    }
    memoryDevToken = json.token;
    memoryTokenExpiresAt = typeof json.expiresAt === 'number' ? json.expiresAt : Date.now() + 12 * 3600 * 1000;
    return {
      ok: true,
      mode: json.mode ?? 'claimed',
      storage: json.storage ?? 'local',
      missingEnv: Array.isArray(json.missingEnv) ? json.missingEnv : [],
    };
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server.' };
  }
}

export async function logoutDevSession(): Promise<void> {
  const headers = authHeaders();
  clearDevBearerToken();
  try {
    await fetch('/api/dev/logout', { method: 'POST', headers });
  } catch {
    // Abaikan error jaringan saat keluar
  }
}

export async function changeDevPin(
  currentPin: string,
  newPin: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch('/api/dev/change-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ currentPin: currentPin.trim(), newPin: newPin.trim() }),
    });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok) {
      return { ok: false, message: json.error || 'Gagal mengganti PIN.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server.' };
  }
}

export async function fetchServerContent(): Promise<{
  row: SiteContentRow | null;
  error: string | null;
}> {
  try {
    const res = await fetch('/api/content', { cache: 'no-store' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      return { row: null, error: 'Gagal memuat konten dari server.' };
    }
    const json = (await res.json()) as { row?: SiteContentRow | null };
    return { row: json.row ?? null, error: null };
  } catch {
    return { row: null, error: 'Koneksi ke server terputus.' };
  }
}

export async function saveServerContent(
  draft: SiteContent,
  expectedVersion: number | null,
  force = false
): Promise<SaveContentResult> {
  try {
    const res = await fetch('/api/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ data: draft, expectedVersion, force }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      status?: string;
      version?: number;
      currentVersion?: number;
      updatedAt?: string;
      storage?: StorageBackend;
      error?: string;
    };

    if (res.status === 409 && json.status === 'conflict') {
      return { status: 'conflict', currentVersion: json.currentVersion };
    }
    if (!res.ok) {
      return { status: 'error', message: json.error || 'Gagal menyimpan perubahan ke server.' };
    }
    return {
      status: 'saved',
      version: Number(json.version) || 1,
      updatedAt: String(json.updatedAt || new Date().toISOString()),
      storage: json.storage ?? 'local',
    };
  } catch {
    return { status: 'error', message: 'Koneksi terputus. Perubahan belum tersimpan.' };
  }
}

export async function fetchServerHistory(): Promise<{
  items: HistoryEntry[];
  error: string | null;
}> {
  try {
    const res = await fetch('/api/content/history', {
      cache: 'no-store',
      headers: authHeaders(),
    });
    const json = (await res.json().catch(() => ({}))) as {
      items?: HistoryEntry[];
      error?: string;
    };
    if (!res.ok) {
      return { items: [], error: json.error || 'Gagal memuat riwayat perubahan.' };
    }
    return { items: Array.isArray(json.items) ? json.items : [], error: null };
  } catch {
    return { items: [], error: 'Koneksi ke server terputus.' };
  }
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

function compressImageToWebPDataUrl(file: File, maxDimension = 1600, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (w <= 0 || h <= 0) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Dimensi gambar tidak valid.'));
          return;
        }
        if (w > maxDimension || h > maxDimension) {
          if (w >= h) {
            h = Math.round((h * maxDimension) / w);
            w = maxDimension;
          } else {
            w = Math.round((w * maxDimension) / h);
            h = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/webp', quality);
        URL.revokeObjectURL(objectUrl);
        if (!dataUrl || !dataUrl.startsWith('data:image/')) {
          reject(new Error('Gagal mengompres gambar.'));
          return;
        }
        resolve(dataUrl);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File bukan gambar yang valid atau rusak.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Kompres gambar di browser (WebP maks 1600px, hapus EXIF) lalu unggah ke server (/api/uploads).
 */
export async function uploadImageToServer(
  file: File,
  folder = 'uploads',
  onProgress?: (pct: number) => void
): Promise<{ url: string; error: null } | { url: null; error: string }> {
  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    return { url: null, error: 'Format gambar harus JPG, PNG, WebP, atau GIF.' };
  }
  if (file.size > MAX_INPUT_BYTES) {
    return { url: null, error: 'Ukuran file maksimal 15 MB.' };
  }

  try {
    onProgress?.(20);
    const dataUrl = await compressImageToWebPDataUrl(file, 1600, 0.82);
    onProgress?.(60);

    const res = await fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ base64: dataUrl, folder }),
    });
    onProgress?.(90);

    const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !json.url) {
      return { url: null, error: json.error || 'Gagal mengunggah gambar ke server.' };
    }
    onProgress?.(100);
    return { url: json.url, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal mengunggah gambar.';
    return { url: null, error: msg };
  }
}
