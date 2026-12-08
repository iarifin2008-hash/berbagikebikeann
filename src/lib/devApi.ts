/**
 * Klien autentikasi PIN Developer & manajemen konten/media (AI Studio + Vercel).
 *
 * Arsitektur Ganda Otomatis (satu database Supabase untuk AI Studio & Vercel):
 * 1. Utama (Vercel & AI Studio): Postgres SECURITY DEFINER RPC (setup.sql)
 *    - `dev_pin_status`, `setup_dev_pin`, `verify_dev_pin`, `revoke_dev_session`,
 *      `change_dev_pin`, `save_content`, `get_content_history`, `delete_community_message`.
 *    - PIN diverifikasi di sisi database memakai hash bcrypt (`pgcrypto`).
 * 2. Fallback otomatis (AI Studio / server Node bila setup.sql belum dijalankan):
 *    - REST API Express `/api/dev/*`, `/api/content`, `/api/uploads`.
 *
 * Keamanan:
 * - Token sesi HANYA disimpan di memori JS runtime (TIDAK PERNAH di localStorage/sessionStorage).
 * - PIN mentah TIDAK pernah disimpan di kode frontend maupun di memori setelah login.
 */

import type { HistoryEntry, SiteContent, SiteContentRow } from '../types/content';
import {
  friendlyErrorMessage,
  getSupabaseClient,
  isMissingRpcError,
  isSupabaseConfigured,
  loadRemoteContent,
} from './supabase';

export type DevPinMode = 'env' | 'claimed' | 'setup';
export type StorageBackend = 'supabase' | 'supabase-readonly' | 'local';

export type SaveContentResult =
  | { status: 'saved'; version: number; updatedAt: string; storage: StorageBackend }
  | { status: 'conflict'; currentVersion?: number }
  | { status: 'error'; message: string };

// Token sesi disimpan eksklusif di memori runtime browser (hilang saat tab ditutup/refresh).
let memoryDevToken: string | null = null;
let memoryTokenExpiresAt = 0;

let memoryRpcToken: string | null = null;
let memoryRpcTokenExpiresAt = 0;

export function getDevBearerToken(): string | null {
  if (!memoryDevToken) return null;
  if (memoryTokenExpiresAt > 0 && Date.now() >= memoryTokenExpiresAt) {
    memoryDevToken = null;
    memoryTokenExpiresAt = 0;
    return null;
  }
  return memoryDevToken;
}

export function getDevRpcToken(): string | null {
  if (!memoryRpcToken) return null;
  if (memoryRpcTokenExpiresAt > 0 && Date.now() >= memoryRpcTokenExpiresAt) {
    memoryRpcToken = null;
    memoryRpcTokenExpiresAt = 0;
    return null;
  }
  return memoryRpcToken;
}

export function clearDevBearerToken(): void {
  memoryDevToken = null;
  memoryTokenExpiresAt = 0;
  memoryRpcToken = null;
  memoryRpcTokenExpiresAt = 0;
}

function authHeaders(): Record<string, string> {
  const token = getDevBearerToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function isJsonResponse(res: Response): boolean {
  return (res.headers.get('content-type') || '').includes('application/json');
}

async function probeSupabasePinRpc(): Promise<
  | { installed: true; configured: boolean }
  | { installed: false }
> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) return { installed: false };
  try {
    const { data, error } = await client.rpc('dev_pin_status');
    if (error) {
      if (isMissingRpcError(error)) return { installed: false };
      return { installed: false };
    }
    const obj = data && typeof data === 'object' ? (data as { configured?: unknown }) : {};
    return { installed: true, configured: obj.configured === true };
  } catch {
    return { installed: false };
  }
}

export async function getDevAuthStatus(): Promise<{
  mode: DevPinMode;
  authenticated: boolean;
  storage?: StorageBackend;
  missingEnv?: string[];
}> {
  // 1. Cek Postgres RPC (bekerja di Vercel maupun AI Studio)
  const rpcProbe = await probeSupabasePinRpc();
  if (rpcProbe.installed) {
    const authenticated = getDevRpcToken() !== null || getDevBearerToken() !== null;
    return {
      mode: rpcProbe.configured ? 'claimed' : 'setup',
      authenticated,
      storage: authenticated ? 'supabase' : undefined,
      missingEnv: authenticated ? [] : undefined,
    };
  }

  // 2. Fallback Express /api/dev/status (saat setup.sql belum dijalankan di AI Studio)
  try {
    const res = await fetch('/api/dev/status', {
      cache: 'no-store',
      headers: authHeaders(),
    });
    if (!res.ok || !isJsonResponse(res)) {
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
  const cleanPin = pin.trim();
  const client = getSupabaseClient();

  // 1. Utamakan Supabase Postgres RPC setup_dev_pin (atomik, hash bcrypt pgcrypto)
  if (client && isSupabaseConfigured) {
    try {
      const { data, error } = await client.rpc('setup_dev_pin', { p_pin: cleanPin });
      if (!error && data && typeof data === 'object') {
        const res = data as {
          ok?: boolean;
          token?: string;
          expires_at?: number;
          error?: string;
        };
        if (res.ok && res.token) {
          memoryRpcToken = res.token;
          memoryRpcTokenExpiresAt =
            typeof res.expires_at === 'number' ? res.expires_at : Date.now() + 12 * 3600 * 1000;
          // Sinkron opsional sesi Express jika tersedia (untuk unggah file di AI Studio)
          void trySilentExpressLogin(cleanPin);
          return { ok: true, mode: 'claimed', storage: 'supabase', missingEnv: [] };
        }
        return { ok: false, message: res.error || 'Gagal menetapkan PIN.' };
      }
      if (error && !isMissingRpcError(error)) {
        return { ok: false, message: friendlyErrorMessage(error, 'Gagal menetapkan PIN di database.') };
      }
    } catch {
      // Lanjut fallback Express
    }
  }

  // 2. Fallback Express /api/dev/setup
  try {
    const res = await fetch('/api/dev/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: cleanPin }),
    });
    if (!isJsonResponse(res)) {
      return {
        ok: false,
        message: 'Jalankan file supabase/setup.sql di Supabase SQL Editor terlebih dahulu untuk mengatur PIN.',
      };
    }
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
    memoryTokenExpiresAt =
      typeof json.expiresAt === 'number' ? json.expiresAt : Date.now() + 12 * 3600 * 1000;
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

async function trySilentExpressLogin(pin: string): Promise<void> {
  try {
    const res = await fetch('/api/dev/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    if (!res.ok || !isJsonResponse(res)) return;
    const json = (await res.json().catch(() => ({}))) as { token?: string; expiresAt?: number };
    if (json.token) {
      memoryDevToken = json.token;
      memoryTokenExpiresAt =
        typeof json.expiresAt === 'number' ? json.expiresAt : Date.now() + 12 * 3600 * 1000;
    }
  } catch {
    // Abaikan di hosting statis (Vercel)
  }
}

export async function loginWithPin(
  pin: string
): Promise<
  | { ok: true; mode: DevPinMode; storage: StorageBackend; missingEnv: string[] }
  | { ok: false; message: string }
> {
  const cleanPin = pin.trim();
  const client = getSupabaseClient();

  // 1. Utamakan Supabase Postgres RPC verify_dev_pin (identik di Vercel & AI Studio)
  if (client && isSupabaseConfigured) {
    try {
      const { data, error } = await client.rpc('verify_dev_pin', { p_pin: cleanPin });
      if (!error && data && typeof data === 'object') {
        const res = data as {
          ok?: boolean;
          token?: string;
          expires_at?: number;
          reason?: string;
          error?: string;
        };
        if (res.ok && res.token) {
          memoryRpcToken = res.token;
          memoryRpcTokenExpiresAt =
            typeof res.expires_at === 'number' ? res.expires_at : Date.now() + 12 * 3600 * 1000;
          // Best-effort auth Express agar unggah file (/api/uploads) tetap aktif di AI Studio
          void trySilentExpressLogin(cleanPin);
          return { ok: true, mode: 'claimed', storage: 'supabase', missingEnv: [] };
        }
        if (res.reason === 'invalid_pin' || res.reason === 'rate_limited') {
          return { ok: false, message: res.error || 'PIN salah.' };
        }
        if (res.reason === 'not_configured') {
          return {
            ok: false,
            message: 'PIN belum diatur di Supabase. Muat ulang modal untuk membuat PIN awal.',
          };
        }
      }
      if (error && !isMissingRpcError(error)) {
        return { ok: false, message: friendlyErrorMessage(error, 'Gagal memverifikasi PIN.') };
      }
    } catch {
      // Lanjut fallback Express
    }
  }

  // 2. Fallback Express /api/dev/login (AI Studio sebelum setup.sql dijalankan)
  try {
    const res = await fetch('/api/dev/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: cleanPin }),
    });
    if (!isJsonResponse(res)) {
      return {
        ok: false,
        message: isSupabaseConfigured
          ? 'Jalankan supabase/setup.sql di Supabase SQL Editor terlebih dahulu agar Mode Developer aktif di Vercel.'
          : 'VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY belum diatur di Environment Variables.',
      };
    }
    const json = (await res.json().catch(() => ({}))) as {
      token?: string;
      expiresAt?: number;
      mode?: DevPinMode;
      storage?: StorageBackend;
      missingEnv?: string[];
      error?: string;
    };
    if (!res.ok || !json.token) {
      return { ok: false, message: json.error || 'PIN salah.' };
    }
    memoryDevToken = json.token;
    memoryTokenExpiresAt =
      typeof json.expiresAt === 'number' ? json.expiresAt : Date.now() + 12 * 3600 * 1000;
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
  const rpcToken = getDevRpcToken();
  const expressHeaders = authHeaders();
  const hadExpress = Boolean(getDevBearerToken());
  clearDevBearerToken();

  if (rpcToken && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        await client.rpc('revoke_dev_session', { p_token: rpcToken });
      } catch {
        // Abaikan error jaringan saat keluar
      }
    }
  }

  if (hadExpress) {
    try {
      await fetch('/api/dev/logout', { method: 'POST', headers: expressHeaders });
    } catch {
      // Abaikan error jaringan saat keluar
    }
  }
}

export async function changeDevPin(
  currentPin: string,
  newPin: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const cleanCurrent = currentPin.trim();
  const cleanNew = newPin.trim();

  // 1. Jika login via Supabase RPC
  if (getDevRpcToken() && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client.rpc('change_dev_pin', {
          p_current_pin: cleanCurrent,
          p_new_pin: cleanNew,
        });
        if (error) {
          return { ok: false, message: friendlyErrorMessage(error, 'Gagal mengganti PIN.') };
        }
        const res = data && typeof data === 'object'
          ? (data as { ok?: boolean; token?: string; expires_at?: number; error?: string })
          : {};
        if (!res.ok) {
          return { ok: false, message: res.error || 'Gagal mengganti PIN.' };
        }
        if (res.token) {
          memoryRpcToken = res.token;
          memoryRpcTokenExpiresAt =
            typeof res.expires_at === 'number' ? res.expires_at : Date.now() + 12 * 3600 * 1000;
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, message: friendlyErrorMessage(err, 'Gagal mengganti PIN.') };
      }
    }
  }

  // 2. Fallback Express /api/dev/change-pin
  try {
    const res = await fetch('/api/dev/change-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ currentPin: cleanCurrent, newPin: cleanNew }),
    });
    if (!isJsonResponse(res)) {
      return { ok: false, message: 'Server penggantian PIN tidak tersedia.' };
    }
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (!res.ok) {
      return { ok: false, message: json.error || 'Gagal mengganti PIN.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: 'Tidak dapat terhubung ke server.' };
  }
}

/**
 * Ambil baris konten utama langsung dari Supabase (sumber tunggal untuk AI Studio & Vercel).
 * Fallback ke /api/content hanya jika VITE_SUPABASE_* belum diset.
 */
export async function fetchServerContent(): Promise<{
  row: SiteContentRow | null;
  error: string | null;
}> {
  if (isSupabaseConfigured) {
    const direct = await loadRemoteContent();
    if (!direct.error) {
      return direct;
    }
  }

  try {
    const res = await fetch('/api/content', { cache: 'no-store' });
    if (!res.ok || !isJsonResponse(res)) {
      return { row: null, error: 'Gagal memuat konten dari server.' };
    }
    const json = (await res.json()) as { row?: SiteContentRow | null };
    return { row: json.row ?? null, error: null };
  } catch {
    return { row: null, error: 'Koneksi ke server terputus.' };
  }
}

/**
 * Simpan perubahan konten & tema ke Supabase (via RPC save_content atau Express fallback).
 * Setelah tersimpan, Supabase Realtime otomatis menyiarkan ke semua perangkat.
 */
export async function saveServerContent(
  draft: SiteContent,
  expectedVersion: number | null,
  force = false
): Promise<SaveContentResult> {
  // 1. Jalur utama: Postgres RPC save_content (bekerja identik di Vercel & AI Studio)
  const rpcToken = getDevRpcToken();
  if (rpcToken && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (!client) {
      return { status: 'error', message: 'Koneksi Supabase tidak tersedia.' };
    }
    try {
      const { data, error } = await client.rpc('save_content', {
        pin: rpcToken,
        content: draft,
        expected_version: expectedVersion,
        force_overwrite: force,
      });
      if (error) {
        return {
          status: 'error',
          message: friendlyErrorMessage(error, 'Gagal menyimpan perubahan ke Supabase.'),
        };
      }
      const res = data && typeof data === 'object'
        ? (data as {
            status?: string;
            version?: number;
            current_version?: number;
            updated_at?: string;
            error?: string;
          })
        : {};
      if (res.status === 'conflict') {
        return { status: 'conflict', currentVersion: res.current_version };
      }
      if (res.status !== 'saved') {
        return { status: 'error', message: res.error || 'Gagal menyimpan perubahan.' };
      }
      return {
        status: 'saved',
        version: Number(res.version) || 1,
        updatedAt: String(res.updated_at || new Date().toISOString()),
        storage: 'supabase',
      };
    } catch (err) {
      return {
        status: 'error',
        message: friendlyErrorMessage(err, 'Koneksi terputus. Perubahan belum tersimpan.'),
      };
    }
  }

  // 2. Fallback Express PUT /api/content (saat login via Express di AI Studio)
  try {
    const res = await fetch('/api/content', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ data: draft, expectedVersion, force }),
    });
    if (!isJsonResponse(res)) {
      return {
        status: 'error',
        message: 'Sesi developer belum tersambung ke database. Silakan masuk ulang dengan PIN.',
      };
    }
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
  const rpcToken = getDevRpcToken();
  if (rpcToken && isSupabaseConfigured) {
    const client = getSupabaseClient();
    if (client) {
      try {
        const { data, error } = await client.rpc('get_content_history', { p_auth: rpcToken });
        if (error) {
          return { items: [], error: friendlyErrorMessage(error, 'Gagal memuat riwayat perubahan.') };
        }
        const res = data && typeof data === 'object'
          ? (data as { ok?: boolean; items?: HistoryEntry[]; error?: string })
          : {};
        if (!res.ok) {
          return { items: [], error: res.error || 'Gagal memuat riwayat perubahan.' };
        }
        return { items: Array.isArray(res.items) ? res.items : [], error: null };
      } catch (err) {
        return { items: [], error: friendlyErrorMessage(err, 'Gagal memuat riwayat perubahan.') };
      }
    }
  }

  try {
    const res = await fetch('/api/content/history', {
      cache: 'no-store',
      headers: authHeaders(),
    });
    if (!isJsonResponse(res)) {
      return { items: [], error: 'Riwayat versi belum tersedia. Jalankan supabase/setup.sql.' };
    }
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

export async function deleteMessageViaRpc(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const rpcToken = getDevRpcToken();
  const client = getSupabaseClient();
  if (!rpcToken || !client) {
    return { ok: false, error: 'Sesi developer tidak aktif.' };
  }
  try {
    const { data, error } = await client.rpc('delete_community_message', {
      p_auth: rpcToken,
      p_id: id,
    });
    if (error) {
      return { ok: false, error: friendlyErrorMessage(error, 'Gagal menghapus pesan.') };
    }
    const res = data && typeof data === 'object'
      ? (data as { ok?: boolean; error?: string })
      : {};
    if (!res.ok) {
      return { ok: false, error: res.error || 'Gagal menghapus pesan.' };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: friendlyErrorMessage(err, 'Gagal menghapus pesan.') };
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
 * Di hosting statis (Vercel), Storage tetap dikunci demi keamanan — arahkan untuk tempel URL gambar HTTPS.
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

    if (!isJsonResponse(res)) {
      return {
        url: null,
        error:
          'Unggah file langsung hanya aktif di preview AI Studio / server Node. Di Vercel statis, tempelkan URL gambar HTTPS (mis. dari Supabase Storage bucket "media").',
      };
    }

    const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
    if (!res.ok || !json.url) {
      return { url: null, error: json.error || 'Gagal mengunggah gambar ke server.' };
    }
    onProgress?.(100);
    return { url: json.url, error: null };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gagal memproses atau mengunggah gambar.';
    return { url: null, error: msg };
  }
}
