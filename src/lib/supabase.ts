/**
 * ============================================================================
 * PANDUAN SINGKAT — KONEKSI SUPABASE & MODE DEVELOPER (BERBAGI KEBIKEAN)
 * ============================================================================
 * 1. Pengaturan Koneksi:
 *    Tambahkan dua variabel environment berikut di Settings -> Secrets (atau file .env):
 *      VITE_SUPABASE_URL="https://xxxxx.supabase.co"
 *      VITE_SUPABASE_ANON_KEY="eyJhbGciOi..."
 *    Catatan: anon/publishable key aman digunakan di browser karena keamanan
 *    sepenuhnya dijaga oleh Row Level Security (RLS) di Postgres Supabase.
 *    JANGAN PERNAH menggunakan service_role key di frontend!
 *
 * 2. Struktur Tabel yang Dipakai:
 *    - public.site_content (id = 'main', data jsonb, version int, updated_at, updated_by)
 *    - public.site_content_history (riwayat otomatis via trigger before update)
 *    - public.admins + fungsi RPC public.is_admin()
 *    - Storage bucket publik 'media' (upload/ubah/hapus khusus developer via RLS)
 *    - Supabase Realtime aktif pada tabel public.site_content
 *
 * 3. Cara Masuk Mode Developer:
 *    Klik tautan samar "Masuk Developer" di bagian footer, atau buka URL #admin.
 *    Login memakai email & password akun yang sudah didaftarkan di tabel public.admins.
 *
 * 4. Cara Mengedit, Unggah Gambar, Ganti Tema & Pulihkan Riwayat:
 *    - Aktifkan "Mode Edit" di toolbar bawah untuk klik-dan-edit teks langsung.
 *    - Klik "Ganti gambar" di atas foto/poster/QRIS/logo untuk kompres otomatis
 *      (WebP maks 1600px, kualitas 0,82) lalu unggah ke bucket 'media'.
 *    - Klik "Tampilan" untuk mengubah warna pastel, font, sudut, urutan & visibilitas seksi, serta SEO.
 *    - Klik "Simpan" (atau Ctrl/Cmd+S). Semua perangkat lain akan berubah realtime tanpa refresh.
 *    - Klik "Riwayat" untuk mempratinjau atau memulihkan hingga 20 versi terakhir.
 * ============================================================================
 */

import { createClient, type RealtimeChannel, type Session, type SupabaseClient } from '@supabase/supabase-js';
import type { HistoryEntry, RealtimeStatus, SiteContent, SiteContentRow } from '../types/content';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

function isValidSupabaseUrl(url: string): boolean {
  if (!url || url.includes('TEMPEL_')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const isSupabaseConfigured =
  isValidSupabaseUrl(SUPABASE_URL) &&
  SUPABASE_ANON_KEY.length > 20 &&
  !SUPABASE_ANON_KEY.includes('TEMPEL_');

if (typeof window !== 'undefined') {
  if (!SUPABASE_URL) {
    console.error(
      'VITE_SUPABASE_URL belum diatur di Environment Variables. Menampilkan DEFAULT_CONTENT sebagai cadangan.'
    );
  } else if (!isValidSupabaseUrl(SUPABASE_URL)) {
    console.error(
      'VITE_SUPABASE_URL tidak valid (harus diawali https://). Menampilkan DEFAULT_CONTENT sebagai cadangan.'
    );
  }
  if (!SUPABASE_ANON_KEY) {
    console.error(
      'VITE_SUPABASE_ANON_KEY belum diatur di Environment Variables. Menampilkan DEFAULT_CONTENT sebagai cadangan.'
    );
  }
}

export function isMissingRpcError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message ?? '').toLowerCase() : '';
  return (
    code === 'PGRST202' ||
    code === '42883' ||
    msg.includes('could not find the function') ||
    (msg.includes('function') && msg.includes('does not exist'))
  );
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 4,
        },
      },
    });
  }
  return cachedClient;
}

/**
 * Terjemahkan pesan error Supabase ke bahasa Indonesia yang ramah tanpa membocorkan detail sensitif.
 */
export function friendlyErrorMessage(err: unknown, fallback = 'Terjadi kendala. Silakan coba lagi.'): string {
  const msg =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
      ? (err as { message: string }).message.toLowerCase()
      : '';

  if (msg.includes('invalid login credentials')) {
    return 'Email atau kata sandi tidak sesuai.';
  }
  if (msg.includes('email not confirmed')) {
    return 'Email akun belum terverifikasi di Supabase.';
  }
  if (msg.includes('too many requests') || msg.includes('rate limit')) {
    return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
  }
  if (msg.includes('row-level security') || msg.includes('permission denied') || msg.includes('42501')) {
    return 'Akses ditolak oleh keamanan database (RLS). Pastikan akun terdaftar sebagai developer.';
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Koneksi internet terputus atau server Supabase tidak dapat dijangkau.';
  }
  if (msg.includes('bucket') && msg.includes('not found')) {
    return 'Bucket penyimpanan "media" belum ditemukan di Supabase Storage.';
  }
  return fallback;
}

/**
 * Ambil baris utama site_content (id = 'main').
 */
export async function loadRemoteContent(): Promise<{ row: SiteContentRow | null; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { row: null, error: null };

  try {
    const { data, error } = await client
      .from('site_content')
      .select('id, data, version, updated_at, updated_by')
      .eq('id', 'main')
      .maybeSingle();

    if (error) {
      return { row: null, error: friendlyErrorMessage(error, 'Gagal memuat konten dari database.') };
    }
    return { row: (data as SiteContentRow | null) ?? null, error: null };
  } catch (err) {
    return { row: null, error: friendlyErrorMessage(err, 'Gagal terhubung ke database.') };
  }
}

export type SaveResult =
  | { status: 'saved'; version: number; updatedAt: string }
  | { status: 'conflict' }
  | { status: 'error'; message: string };

/**
 * Simpan perubahan ke site_content dengan pengecekan versi (optimistic locking).
 * Jika expectedVersion dikirim dan baris yang diperbarui kosong -> berarti terjadi konflik versi.
 */
export async function saveRemoteContent(
  draft: SiteContent,
  expectedVersion: number | null,
  forceOverwrite = false
): Promise<SaveResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { status: 'error', message: 'Supabase belum dikonfigurasi pada environment aplikasi ini.' };
  }

  try {
    let query = client
      .from('site_content')
      .update({ data: draft })
      .eq('id', 'main');

    if (!forceOverwrite && expectedVersion !== null) {
      query = query.eq('version', expectedVersion);
    }

    const { data, error } = await query.select('version, updated_at');

    if (error) {
      return { status: 'error', message: friendlyErrorMessage(error, 'Gagal menyimpan perubahan.') };
    }

    if (!data || data.length === 0) {
      // Cek apakah baris 'main' memang belum ada atau sedang konflik versi
      const { row } = await loadRemoteContent();
      if (!row) {
        const insertRes = await client
          .from('site_content')
          .insert({ id: 'main', data: draft })
          .select('version, updated_at')
          .single();

        if (insertRes.error) {
          return {
            status: 'error',
            message: friendlyErrorMessage(insertRes.error, 'Gagal membuat data awal di database.'),
          };
        }
        return {
          status: 'saved',
          version: Number(insertRes.data.version) || 1,
          updatedAt: String(insertRes.data.updated_at || new Date().toISOString()),
        };
      }
      return { status: 'conflict' };
    }

    const updated = data[0];
    return {
      status: 'saved',
      version: Number(updated.version),
      updatedAt: String(updated.updated_at),
    };
  } catch (err) {
    return { status: 'error', message: friendlyErrorMessage(err, 'Gagal menyimpan perubahan.') };
  }
}

/**
 * Ambil 20 versi riwayat terakhir dari site_content_history (hanya bisa diakses developer via RLS).
 */
export async function loadContentHistory(): Promise<{ items: HistoryEntry[]; error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { items: [], error: 'Supabase belum dikonfigurasi.' };

  try {
    const { data, error } = await client
      .from('site_content_history')
      .select('id, content_id, data, version, saved_at, saved_by')
      .eq('content_id', 'main')
      .order('saved_at', { ascending: false })
      .limit(20);

    if (error) {
      return { items: [], error: friendlyErrorMessage(error, 'Gagal memuat riwayat perubahan.') };
    }
    return { items: (data as HistoryEntry[]) ?? [], error: null };
  } catch (err) {
    return { items: [], error: friendlyErrorMessage(err, 'Gagal memuat riwayat perubahan.') };
  }
}

/**
 * Cek apakah sesi pengguna saat ini terdaftar di tabel public.admins lewat RPC is_admin().
 */
export async function checkIsAdmin(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const { data, error } = await client.rpc('is_admin');
    if (error) return false;
    return data === true;
  } catch {
    return false;
  }
}

export async function getCurrentSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session ?? null;
  } catch {
    return null;
  }
}

export async function signInDeveloper(
  email: string,
  password: string
): Promise<{ ok: true; email: string } | { ok: false; message: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      message: 'Koneksi Supabase belum aktif. Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY terlebih dahulu.',
    };
  }

  try {
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.session) {
      return { ok: false, message: friendlyErrorMessage(error, 'Gagal masuk. Periksa email dan kata sandi.') };
    }

    const isAdmin = await checkIsAdmin();
    if (!isAdmin) {
      await client.auth.signOut();
      return { ok: false, message: 'Akun ini tidak memiliki akses developer' };
    }

    return { ok: true, email: data.user?.email ?? email.trim() };
  } catch (err) {
    return { ok: false, message: friendlyErrorMessage(err, 'Gagal memproses login.') };
  }
}

export async function signOutDeveloper(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.auth.signOut();
  } catch {
    // Abaikan jika sesi sudah kedaluwarsa
  }
}

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB sebelum kompresi

/**
 * Kompres gambar di browser memakai <canvas> (sisi terpanjang maks 1600px, format WebP, kualitas 0.82).
 * Sekaligus menghapus metadata EXIF demi privasi & keamanan.
 */
async function compressImageToWebP(file: File, maxDimension = 1600, quality = 0.82): Promise<Blob> {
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
          reject(new Error('Browser tidak mendukung pemrosesan gambar canvas.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Gagal mengompres gambar ke WebP.'));
              return;
            }
            resolve(blob);
          },
          'image/webp',
          quality
        );
      } catch (e) {
        URL.revokeObjectURL(objectUrl);
        reject(e);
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
 * Validasi, kompres WebP, lalu unggah gambar ke bucket publik "media" di Supabase Storage.
 */
export async function uploadCompressedImage(
  file: File,
  folder: string,
  onProgress?: (pct: number) => void
): Promise<{ url: string; error: null } | { url: null; error: string }> {
  const client = getSupabaseClient();
  if (!client) {
    return { url: null, error: 'Supabase belum dikonfigurasi.' };
  }

  if (!ALLOWED_IMAGE_MIMES.has(file.type)) {
    return { url: null, error: 'Format gambar harus JPG, PNG, WebP, atau GIF.' };
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return { url: null, error: 'Ukuran file maksimal 15 MB.' };
  }

  try {
    onProgress?.(18);
    const compressedBlob = await compressImageToWebP(file, 1600, 0.82);
    onProgress?.(55);

    const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '') || 'uploads';
    const uniqueName =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const storagePath = `${safeFolder}/${uniqueName}.webp`;

    const { error: uploadError } = await client.storage.from('media').upload(storagePath, compressedBlob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });

    if (uploadError) {
      return { url: null, error: friendlyErrorMessage(uploadError, 'Gagal mengunggah gambar.') };
    }

    onProgress?.(90);
    const { data: publicData } = client.storage.from('media').getPublicUrl(storagePath);
    onProgress?.(100);

    if (!publicData?.publicUrl) {
      return { url: null, error: 'Gagal mendapatkan tautan publik gambar.' };
    }
    return { url: publicData.publicUrl, error: null };
  } catch (err) {
    return { url: null, error: friendlyErrorMessage(err, 'Gagal mengompres atau mengunggah gambar.') };
  }
}

/**
 * Berlangganan Supabase Realtime (INSERT, UPDATE, DELETE) untuk baris id='main' pada public.site_content.
 * Saat event diterima atau setelah reconnect, panggil onRemoteUpdate() untuk menyinkronkan data penuh.
 */
export function subscribeSiteContent(
  onRemoteUpdate: (eventType?: 'INSERT' | 'UPDATE' | 'DELETE' | 'RECONNECT') => void,
  onStatusChange: (status: RealtimeStatus) => void
): () => void {
  const client = getSupabaseClient();
  if (!client) {
    onStatusChange('unconfigured');
    return () => {};
  }

  let active = true;
  let reconnectTimer: number | null = null;
  let reconnectAttempt = 0;
  let hadConnectedOnce = false;
  let isCurrentlyConnected = false;
  let channel: RealtimeChannel | null = null;

  const teardown = () => {
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (channel) {
      const ch = channel;
      channel = null;
      void client.removeChannel(ch);
    }
    isCurrentlyConnected = false;
  };

  const scheduleReconnect = () => {
    if (!active || reconnectTimer !== null || !navigator.onLine) return;
    const delay = Math.min(1500 * Math.pow(1.6, reconnectAttempt), 15_000);
    reconnectAttempt += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  };

  const connect = () => {
    if (!active) return;
    teardown();
    onStatusChange('connecting');

    const ch = client
      .channel('site-content-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'site_content',
          filter: 'id=eq.main',
        },
        (payload) => {
          if (!active) return;
          const ev = payload.eventType;
          if (ev === 'INSERT' || ev === 'UPDATE' || ev === 'DELETE') {
            onRemoteUpdate(ev);
          } else {
            onRemoteUpdate();
          }
        }
      )
      .subscribe((status) => {
        if (!active || channel !== ch) return;
        if (status === 'SUBSCRIBED') {
          const wasReconnect = hadConnectedOnce || reconnectAttempt > 0;
          hadConnectedOnce = true;
          isCurrentlyConnected = true;
          reconnectAttempt = 0;
          onStatusChange('connected');
          if (wasReconnect) {
            onRemoteUpdate('RECONNECT');
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          isCurrentlyConnected = false;
          onStatusChange('disconnected');
          scheduleReconnect();
        }
      });

    channel = ch;
  };

  const handleOnline = () => {
    if (!active) return;
    reconnectAttempt = 0;
    onRemoteUpdate('RECONNECT');
    connect();
  };

  const handleOffline = () => {
    if (!active) return;
    isCurrentlyConnected = false;
    onStatusChange('disconnected');
  };

  const handleVisibility = () => {
    if (!active || document.visibilityState !== 'visible') return;
    onRemoteUpdate('RECONNECT');
    if (!isCurrentlyConnected && navigator.onLine) {
      reconnectAttempt = 0;
      connect();
    }
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  document.addEventListener('visibilitychange', handleVisibility);

  connect();

  return () => {
    active = false;
    window.removeEventListener('online', handleOnline);
    window.removeEventListener('offline', handleOffline);
    document.removeEventListener('visibilitychange', handleVisibility);
    teardown();
  };
}
