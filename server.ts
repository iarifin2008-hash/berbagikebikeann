/**
 * Server Express + WebSocket (port 3000) untuk Berbagi Kebikean.
 *
 * Arsitektur Penyimpanan:
 * - Utama: Supabase Postgres (site_content, site_content_history, community_messages,
 *   dev_credentials) + Supabase Storage bucket 'media' menggunakan SUPABASE_SERVICE_ROLE_KEY
 *   khusus di sisi server (TIDAK PERNAH dikirim ke browser).
 * - Cadangan sementara: filesystem lokal (data/) hanya aktif jika Secrets Supabase belum diisi,
 *   supaya aplikasi tetap bisa dipratinjau sambil memberi tahu developer di toolbar.
 *
 * Keamanan:
 * - Autentikasi Mode Developer memakai PIN terverifikasi di server
 *   (process.env.DEVELOPER_PIN atau klaim PIN awal ter-hash scrypt).
 * - Token sesi HMAC-SHA256 (Authorization: Bearer) disimpan hanya di memori browser.
 * - Validasi magic-bytes gambar asli (menolak SVG/HTML/skrip) sebelum unggah.
 * - Rate limiting anti spam pesan & anti brute-force PIN per IP.
 */

import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD =
  process.env.NODE_ENV === 'production' || process.env.npm_lifecycle_event === 'start';

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const MESSAGES_FILE = path.resolve(DATA_DIR, 'community_messages.json');
const CONTENT_FILE = path.resolve(DATA_DIR, 'site_content.json');
const HISTORY_FILE = path.resolve(DATA_DIR, 'site_content_history.json');
const ADMIN_PIN_FILE = path.resolve(DATA_DIR, 'admin_pin.json');

const MAX_STORED_MESSAGES = 200;
const MAX_CLIENT_MESSAGES = 100;
const MAX_HISTORY_ENTRIES = 20;
const MAX_UPLOAD_DECODED_BYTES = 4 * 1024 * 1024; // 4 MB setelah kompresi WebP
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 jam

// Kunci penandatangan token sesi (in-memory random fallback bila DEV_SESSION_SECRET tidak diset)
const SESSION_SECRET: Buffer = (() => {
  const envSecret = (process.env.DEV_SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return crypto.createHash('sha256').update(envSecret).digest();
  }
  return crypto.randomBytes(32);
})();

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const ALLOWED_CATEGORIES = new Set([
  'Titip Salam',
  'Doa & Dukungan',
  'Sapa Relawan',
  'Tanya Donasi',
]);

interface StoredMessage {
  id: string;
  sender: string;
  city: string;
  category: string;
  body: string;
  created_at: string;
}

interface StoredSiteContent {
  id: string;
  data: Record<string, unknown>;
  version: number;
  updated_at: string;
  updated_by: string | null;
}

interface StoredHistoryEntry {
  id: number;
  content_id: string;
  data: Record<string, unknown>;
  version: number;
  saved_at: string;
  saved_by: string | null;
}

interface StoredPinCredential {
  salt: string;
  hash: string;
  createdAt: string;
  updatedAt?: string;
}

type StorageBackend = 'supabase' | 'supabase-readonly' | 'local';

// ============================================================================
// KONEKSI SUPABASE SERVER-SIDE (TERVALIDASI HTTPS)
// ============================================================================
function isSafeHttpsUrl(raw: string): boolean {
  if (!raw || raw.includes('TEMPEL_')) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();

const hasValidUrl = isSafeHttpsUrl(SUPABASE_URL);
const hasServiceKey = SUPABASE_SERVICE_ROLE_KEY.length > 20 && !SUPABASE_SERVICE_ROLE_KEY.includes('TEMPEL_');
const hasAnonKey = SUPABASE_ANON_KEY.length > 20 && !SUPABASE_ANON_KEY.includes('TEMPEL_');

const supabaseAdmin: SupabaseClient | null =
  hasValidUrl && hasServiceKey
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null;

const supabasePublic: SupabaseClient | null =
  supabaseAdmin ??
  (hasValidUrl && hasAnonKey
    ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : null);

function getStorageBackend(): StorageBackend {
  if (supabaseAdmin) return 'supabase';
  if (supabasePublic) return 'supabase-readonly';
  return 'local';
}

function getMissingSupabaseEnvKeys(): string[] {
  const missing: string[] = [];
  if (!hasValidUrl) missing.push('SUPABASE_URL');
  if (!hasServiceKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  return missing;
}

// ============================================================================
// UTILITAS FILESYSTEM AMAN & ATOMIK (CADANGAN SAAT SUPABASE BELUM DISET)
// ============================================================================
function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }
}

function writeJsonAtomic(filePath: string, payload: unknown, mode = 0o600): void {
  ensureDir(path.dirname(filePath));
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), { encoding: 'utf8', mode });
  fs.renameSync(tmpPath, filePath);
}

function resolveInsideDir(baseDir: string, filename: string): string | null {
  const normalizedBase = path.resolve(baseDir);
  const resolved = path.resolve(normalizedBase, filename);
  if (!resolved.startsWith(normalizedBase + path.sep)) {
    return null;
  }
  return resolved;
}

function stripForbiddenKeys(value: unknown, depth = 0): unknown {
  if (depth > 12) return null;
  if (Array.isArray(value)) {
    return value.slice(0, 500).map((item) => stripForbiddenKeys(item, depth + 1));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      out[key] = stripForbiddenKeys(val, depth + 1);
    }
    return out;
  }
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null) {
    return value;
  }
  return null;
}

function isMissingColumnError(err: unknown, col: string): boolean {
  const msg =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
      ? (err as { message: string }).message.toLowerCase()
      : '';
  return msg.includes(col.toLowerCase()) && (msg.includes('column') || msg.includes('schema cache'));
}

function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
  const msg = 'message' in err ? String((err as { message?: unknown }).message ?? '').toLowerCase() : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    msg.includes('does not exist') ||
    msg.includes('could not find the table')
  );
}

function friendlyDbError(err: unknown, fallback: string): string {
  const msg =
    err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
      ? (err as { message: string }).message.toLowerCase()
      : '';
  if (isMissingTableError(err)) {
    return 'Tabel di database Supabase belum dibuat. Jalankan skrip SQL Supabase (supabase/schema.sql) terlebih dahulu.';
  }
  if (msg.includes('bucket') && msg.includes('not found')) {
    return 'Bucket Storage "media" belum tersedia di Supabase. Buat bucket publik bernama "media" terlebih dahulu.';
  }
  if (msg.includes('invalid api key') || msg.includes('jwt') || msg.includes('401')) {
    return 'Kunci API Supabase tidak valid. Periksa SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di Settings -> Secrets.';
  }
  if (msg.includes('fetch failed') || msg.includes('network') || msg.includes('enotfound')) {
    return 'Server tidak dapat menjangkau Supabase. Periksa koneksi atau SUPABASE_URL.';
  }
  return fallback;
}

// ============================================================================
// CADANGAN LOKAL (HANYA DIPAKAI BILA SUPABASE BELUM DIHUBUNGKAN)
// ============================================================================
function loadMessagesFromDisk(): StoredMessage[] {
  try {
    ensureDir(DATA_DIR);
    if (!fs.existsSync(MESSAGES_FILE)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is StoredMessage => {
        if (!item || typeof item !== 'object') return false;
        const m = item as Record<string, unknown>;
        return (
          typeof m.id === 'string' &&
          typeof m.sender === 'string' &&
          typeof m.category === 'string' &&
          typeof m.body === 'string' &&
          typeof m.created_at === 'string'
        );
      })
      .map((item) => ({
        ...item,
        city:
          typeof (item as unknown as Record<string, unknown>).city === 'string'
            ? String((item as unknown as Record<string, unknown>).city)
            : '',
      }))
      .slice(0, MAX_STORED_MESSAGES);
  } catch {
    return [];
  }
}

function saveMessagesToDisk(list: StoredMessage[]): void {
  try {
    writeJsonAtomic(MESSAGES_FILE, list.slice(0, MAX_STORED_MESSAGES));
  } catch {
    // Abaikan jika filesystem read-only
  }
}

function loadContentFromDisk(): StoredSiteContent | null {
  try {
    ensureDir(DATA_DIR);
    if (!fs.existsSync(CONTENT_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(CONTENT_FILE, 'utf8')) as Partial<StoredSiteContent>;
    if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
      return null;
    }
    return {
      id: 'main',
      data: stripForbiddenKeys(parsed.data) as Record<string, unknown>,
      version: typeof parsed.version === 'number' && parsed.version >= 1 ? Math.floor(parsed.version) : 1,
      updated_at: typeof parsed.updated_at === 'string' ? parsed.updated_at : new Date().toISOString(),
      updated_by: typeof parsed.updated_by === 'string' ? parsed.updated_by : null,
    };
  } catch {
    return null;
  }
}

function loadHistoryFromDisk(): StoredHistoryEntry[] {
  try {
    ensureDir(DATA_DIR);
    if (!fs.existsSync(HISTORY_FILE)) return [];
    const parsed: unknown = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((e): e is StoredHistoryEntry => {
        if (!e || typeof e !== 'object') return false;
        const r = e as Record<string, unknown>;
        return typeof r.id === 'number' && typeof r.version === 'number' && Boolean(r.data && typeof r.data === 'object');
      })
      .slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

let localMessages: StoredMessage[] = loadMessagesFromDisk();
let localSiteContent: StoredSiteContent | null = loadContentFromDisk();
let localContentHistory: StoredHistoryEntry[] = loadHistoryFromDisk();

// ============================================================================
// ADAPTER PENYIMPANAN: SUPABASE UTAMA -> FALLBACK LOKAL JIKA UNCONFIGURED
// ============================================================================
async function readSiteContent(): Promise<{
  row: StoredSiteContent | null;
  storage: StorageBackend;
  error?: string;
}> {
  if (supabasePublic) {
    try {
      const { data, error } = await supabasePublic
        .from('site_content')
        .select('id, data, version, updated_at, updated_by')
        .eq('id', 'main')
        .maybeSingle();

      if (error) {
        return {
          row: null,
          storage: getStorageBackend(),
          error: friendlyDbError(error, 'Gagal memuat konten dari Supabase.'),
        };
      }
      if (!data) {
        return { row: null, storage: getStorageBackend() };
      }
      const normalized: StoredSiteContent = {
        id: 'main',
        data: (stripForbiddenKeys(data.data) as Record<string, unknown>) || {},
        version: Number(data.version) || 1,
        updated_at: String(data.updated_at || new Date().toISOString()),
        updated_by: data.updated_by ? String(data.updated_by) : null,
      };
      return { row: normalized, storage: getStorageBackend() };
    } catch (err) {
      return {
        row: null,
        storage: getStorageBackend(),
        error: friendlyDbError(err, 'Gagal menghubungi database Supabase.'),
      };
    }
  }

  return { row: localSiteContent, storage: 'local' };
}

async function writeSiteContent(
  cleanData: Record<string, unknown>,
  expectedVersion: number | null,
  force: boolean
): Promise<
  | { ok: true; version: number; updatedAt: string; storage: StorageBackend }
  | { ok: false; status: 409; currentVersion?: number }
  | { ok: false; status: number; error: string }
> {
  const nowIso = new Date().toISOString();

  // Jika URL Supabase sudah ada tapi SERVICE_ROLE key belum dipasang -> beri error jelas, jangan diam-diam simpan lokal!
  if (!supabaseAdmin && supabasePublic) {
    return {
      ok: false,
      status: 503,
      error:
        'SUPABASE_SERVICE_ROLE_KEY belum diatur di Settings -> Secrets sehingga server belum bisa menulis ke Supabase.',
    };
  }

  if (supabaseAdmin) {
    try {
      const existingRes = await supabaseAdmin
        .from('site_content')
        .select('id, data, version, updated_at')
        .eq('id', 'main')
        .maybeSingle();

      if (existingRes.error) {
        return {
          ok: false,
          status: 500,
          error: friendlyDbError(existingRes.error, 'Gagal membaca versi konten di Supabase.'),
        };
      }

      const existing = existingRes.data as
        | { id: string; data: Record<string, unknown>; version: number; updated_at: string }
        | null;

      if (!existing) {
        const insertRes = await supabaseAdmin
          .from('site_content')
          .insert({ id: 'main', data: cleanData, version: 1, updated_at: nowIso })
          .select('version, updated_at')
          .single();

        if (insertRes.error || !insertRes.data) {
          return {
            ok: false,
            status: 500,
            error: friendlyDbError(insertRes.error, 'Gagal menyimpan data awal ke Supabase.'),
          };
        }

        return {
          ok: true,
          version: Number(insertRes.data.version) || 1,
          updatedAt: String(insertRes.data.updated_at || nowIso),
          storage: 'supabase',
        };
      }

      const currentVersion = Number(existing.version) || 1;
      if (!force && expectedVersion !== null && currentVersion !== expectedVersion) {
        return { ok: false, status: 409, currentVersion };
      }

      // Update baris utama; biarkan trigger BEFORE UPDATE Supabase (bila ada) menginkremen version & arsip riwayat
      let query = supabaseAdmin
        .from('site_content')
        .update({ data: cleanData, updated_at: nowIso })
        .eq('id', 'main');

      if (!force && expectedVersion !== null) {
        query = query.eq('version', expectedVersion);
      }

      const updateRes = await query.select('version, updated_at');
      if (updateRes.error) {
        return {
          ok: false,
          status: 500,
          error: friendlyDbError(updateRes.error, 'Gagal menyimpan perubahan ke Supabase.'),
        };
      }

      if (!updateRes.data || updateRes.data.length === 0) {
        return { ok: false, status: 409 };
      }

      let finalVersion = Number(updateRes.data[0].version) || currentVersion;
      const finalUpdatedAt = String(updateRes.data[0].updated_at || nowIso);

      // Jika database Supabase tidak memakai trigger auto-increment version, kita increment & arsipkan riwayat secara manual
      if (finalVersion === currentVersion) {
        const nextVer = currentVersion + 1;
        const bump = await supabaseAdmin
          .from('site_content')
          .update({ version: nextVer, updated_at: nowIso })
          .eq('id', 'main')
          .select('version')
          .single();
        if (!bump.error && bump.data) {
          finalVersion = Number(bump.data.version) || nextVer;
        }
        // Arsipkan versi sebelumnya ke public.site_content_history (opsional jika tabel tersedia)
        await supabaseAdmin.from('site_content_history').insert({
          content_id: 'main',
          data: existing.data,
          version: currentVersion,
          saved_at: nowIso,
        });
      }

      return {
        ok: true,
        version: finalVersion,
        updatedAt: finalUpdatedAt,
        storage: 'supabase',
      };
    } catch (err) {
      return {
        ok: false,
        status: 500,
        error: friendlyDbError(err, 'Gagal menyimpan perubahan ke Supabase.'),
      };
    }
  }

  // Fallback lokal sementara (hanya bila Supabase sama sekali belum dihubungkan)
  if (!force && localSiteContent && expectedVersion !== null && localSiteContent.version !== expectedVersion) {
    return { ok: false, status: 409, currentVersion: localSiteContent.version };
  }

  if (localSiteContent) {
    const nextId = (localContentHistory[0]?.id ?? 0) + 1;
    const archived: StoredHistoryEntry = {
      id: nextId,
      content_id: 'main',
      data: localSiteContent.data,
      version: localSiteContent.version,
      saved_at: nowIso,
      saved_by: 'developer',
    };
    localContentHistory = [archived, ...localContentHistory].slice(0, MAX_HISTORY_ENTRIES);
    try {
      writeJsonAtomic(HISTORY_FILE, localContentHistory);
    } catch {
      // Abaikan jika read-only
    }
  }

  const nextVersion = (localSiteContent?.version ?? 0) + 1;
  const savedRow: StoredSiteContent = {
    id: 'main',
    data: cleanData,
    version: nextVersion,
    updated_at: nowIso,
    updated_by: 'developer',
  };

  localSiteContent = savedRow;
  try {
    writeJsonAtomic(CONTENT_FILE, savedRow);
  } catch {
    return { ok: false, status: 500, error: 'Gagal menyimpan konten ke penyimpanan server.' };
  }

  return {
    ok: true,
    version: savedRow.version,
    updatedAt: savedRow.updated_at,
    storage: 'local',
  };
}

async function readContentHistory(): Promise<{ items: StoredHistoryEntry[]; error?: string }> {
  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from('site_content_history')
        .select('id, content_id, data, version, saved_at, saved_by')
        .eq('content_id', 'main')
        .order('saved_at', { ascending: false })
        .limit(MAX_HISTORY_ENTRIES);

      if (error) {
        return {
          items: [],
          error: friendlyDbError(error, 'Gagal memuat riwayat versi dari Supabase.'),
        };
      }
      const list: StoredHistoryEntry[] = (data ?? []).map((row) => ({
        id: Number(row.id),
        content_id: String(row.content_id ?? 'main'),
        data: (stripForbiddenKeys(row.data) as Record<string, unknown>) || {},
        version: Number(row.version) || 1,
        saved_at: String(row.saved_at || new Date().toISOString()),
        saved_by: row.saved_by ? String(row.saved_by) : null,
      }));
      return { items: list };
    } catch (err) {
      return {
        items: [],
        error: friendlyDbError(err, 'Gagal menghubungi Supabase untuk riwayat versi.'),
      };
    }
  }

  return { items: localContentHistory };
}

async function readCommunityMessages(): Promise<{ messages: StoredMessage[]; storage: StorageBackend }> {
  if (supabasePublic) {
    try {
      const first = await supabasePublic
        .from('community_messages')
        .select('id, sender, city, category, body, created_at')
        .order('created_at', { ascending: false })
        .limit(MAX_CLIENT_MESSAGES);

      if (!first.error && first.data) {
        return {
          storage: getStorageBackend(),
          messages: first.data.map((r) => ({
            id: String(r.id),
            sender: String(r.sender ?? 'Sahabat'),
            city: typeof r.city === 'string' ? r.city : '',
            category: String(r.category ?? 'Titip Salam'),
            body: String(r.body ?? ''),
            created_at: String(r.created_at ?? new Date().toISOString()),
          })),
        };
      }

      if (isMissingColumnError(first.error, 'city')) {
        const retry = await supabasePublic
          .from('community_messages')
          .select('id, sender, category, body, created_at')
          .order('created_at', { ascending: false })
          .limit(MAX_CLIENT_MESSAGES);
        if (!retry.error && retry.data) {
          return {
            storage: getStorageBackend(),
            messages: retry.data.map((r) => ({
              id: String(r.id),
              sender: String(r.sender ?? 'Sahabat'),
              city: '',
              category: String(r.category ?? 'Titip Salam'),
              body: String(r.body ?? ''),
              created_at: String(r.created_at ?? new Date().toISOString()),
            })),
          };
        }
      }

      if (!isMissingTableError(first.error)) {
        return { messages: [], storage: getStorageBackend() };
      }
    } catch {
      // Lanjut fallback jika tabel belum tersedia
    }
  }

  return { messages: localMessages.slice(0, MAX_CLIENT_MESSAGES), storage: 'local' };
}

async function insertCommunityMessage(
  entry: StoredMessage
): Promise<{ ok: true; message: StoredMessage } | { ok: false; error: string }> {
  const writer = supabaseAdmin ?? supabasePublic;
  if (writer) {
    try {
      const attempt = await writer
        .from('community_messages')
        .insert({
          id: entry.id,
          sender: entry.sender,
          city: entry.city,
          category: entry.category,
          body: entry.body,
          created_at: entry.created_at,
        })
        .select('id, sender, city, category, body, created_at')
        .single();

      if (!attempt.error && attempt.data) {
        return {
          ok: true,
          message: {
            id: String(attempt.data.id),
            sender: String(attempt.data.sender),
            city: typeof attempt.data.city === 'string' ? attempt.data.city : entry.city,
            category: String(attempt.data.category ?? entry.category),
            body: String(attempt.data.body),
            created_at: String(attempt.data.created_at),
          },
        };
      }

      // Fallback bila kolom city belum ada atau kolom id bertipe identity/uuid
      if (attempt.error && isMissingColumnError(attempt.error, 'city')) {
        const retry = await writer
          .from('community_messages')
          .insert({
            sender: entry.sender,
            category: entry.category,
            body: entry.body,
          })
          .select('id, sender, category, body, created_at')
          .single();
        if (!retry.error && retry.data) {
          return {
            ok: true,
            message: {
              id: String(retry.data.id),
              sender: String(retry.data.sender),
              city: entry.city,
              category: String(retry.data.category ?? entry.category),
              body: String(retry.data.body),
              created_at: String(retry.data.created_at),
            },
          };
        }
      } else if (
        attempt.error &&
        String(attempt.error.message || '').toLowerCase().includes('invalid input syntax')
      ) {
        // Jika kolom id di tabel user bertipe uuid/bigint auto-generated
        const retryNoId = await writer
          .from('community_messages')
          .insert({
            sender: entry.sender,
            city: entry.city,
            category: entry.category,
            body: entry.body,
          })
          .select('id, sender, city, category, body, created_at')
          .single();
        if (!retryNoId.error && retryNoId.data) {
          return {
            ok: true,
            message: {
              id: String(retryNoId.data.id),
              sender: String(retryNoId.data.sender),
              city: typeof retryNoId.data.city === 'string' ? retryNoId.data.city : entry.city,
              category: String(retryNoId.data.category ?? entry.category),
              body: String(retryNoId.data.body),
              created_at: String(retryNoId.data.created_at),
            },
          };
        }
      }

      if (attempt.error && !isMissingTableError(attempt.error)) {
        return {
          ok: false,
          error: friendlyDbError(attempt.error, 'Gagal menyimpan pesan ke database Supabase.'),
        };
      }
    } catch (err) {
      return {
        ok: false,
        error: friendlyDbError(err, 'Gagal mengirim pesan ke database.'),
      };
    }
  }

  localMessages = [entry, ...localMessages].slice(0, MAX_STORED_MESSAGES);
  saveMessagesToDisk(localMessages);
  return { ok: true, message: entry };
}

async function removeCommunityMessage(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (supabaseAdmin) {
    try {
      const { error } = await supabaseAdmin.from('community_messages').delete().eq('id', id);
      if (error && !isMissingTableError(error)) {
        return { ok: false, error: friendlyDbError(error, 'Gagal menghapus pesan di Supabase.') };
      }
      if (!error) return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyDbError(err, 'Gagal menghapus pesan di Supabase.') };
    }
  }

  const beforeLen = localMessages.length;
  localMessages = localMessages.filter((m) => m.id !== id);
  if (localMessages.length !== beforeLen) {
    saveMessagesToDisk(localMessages);
  }
  return { ok: true };
}

// ============================================================================
// AUTENTIKASI PIN DEVELOPER (SERVER-ONLY, SCRYPT + TIMING-SAFE + HMAC TOKEN)
// Hash PIN disimpan di tabel privat public.dev_credentials (RLS terkunci) bila
// tersedia di Supabase, atau cadangan data/admin_pin.json.
// ============================================================================
function getEnvDeveloperPin(): string {
  return (process.env.DEVELOPER_PIN || '').trim();
}

function loadClaimedPinFromDisk(): StoredPinCredential | null {
  try {
    if (!fs.existsSync(ADMIN_PIN_FILE)) return null;
    const raw = JSON.parse(fs.readFileSync(ADMIN_PIN_FILE, 'utf8')) as Partial<StoredPinCredential>;
    if (
      typeof raw?.salt === 'string' &&
      typeof raw?.hash === 'string' &&
      raw.salt.length >= 16 &&
      raw.hash.length >= 64
    ) {
      return {
        salt: raw.salt,
        hash: raw.hash,
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

async function loadClaimedPin(): Promise<StoredPinCredential | null> {
  if (supabaseAdmin) {
    try {
      const { data, error } = await supabaseAdmin
        .from('dev_credentials')
        .select('salt, hash, created_at, updated_at')
        .eq('id', 'developer_pin')
        .maybeSingle();

      if (!error && data && typeof data.salt === 'string' && typeof data.hash === 'string') {
        return {
          salt: data.salt,
          hash: data.hash,
          createdAt: String(data.created_at || new Date().toISOString()),
          updatedAt: data.updated_at ? String(data.updated_at) : undefined,
        };
      }
      if (!error && !data) {
        return loadClaimedPinFromDisk();
      }
    } catch {
      // Abaikan bila tabel opsional dev_credentials belum dibuat
    }
  }
  return loadClaimedPinFromDisk();
}

async function claimPinAtomically(
  cred: StoredPinCredential
): Promise<{ ok: true } | { ok: false; conflict: boolean; error: string }> {
  if (supabaseAdmin) {
    try {
      const { error } = await supabaseAdmin.from('dev_credentials').insert({
        id: 'developer_pin',
        salt: cred.salt,
        hash: cred.hash,
        created_at: cred.createdAt,
        updated_at: cred.createdAt,
      });
      if (!error) return { ok: true };
      const code = 'code' in error ? String(error.code ?? '') : '';
      if (code === '23505') {
        return {
          ok: false,
          conflict: true,
          error: 'PIN sudah pernah ditetapkan. Silakan masuk menggunakan PIN Anda.',
        };
      }
      if (!isMissingTableError(error)) {
        return {
          ok: false,
          conflict: false,
          error: 'Gagal menyimpan konfigurasi PIN di database.',
        };
      }
    } catch {
      // Lanjut fallback file jika tabel opsional belum dibuat
    }
  }

  try {
    ensureDir(DATA_DIR);
    fs.writeFileSync(ADMIN_PIN_FILE, JSON.stringify(cred, null, 2), {
      encoding: 'utf8',
      mode: 0o600,
      flag: 'wx',
    });
    return { ok: true };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EEXIST') {
      return {
        ok: false,
        conflict: true,
        error: 'PIN sudah pernah ditetapkan. Silakan masuk menggunakan PIN Anda.',
      };
    }
    return { ok: false, conflict: false, error: 'Gagal menyimpan konfigurasi PIN di server.' };
  }
}

async function updateClaimedPin(cred: StoredPinCredential): Promise<boolean> {
  let savedToSupabase = false;
  if (supabaseAdmin) {
    try {
      const { error } = await supabaseAdmin.from('dev_credentials').upsert(
        {
          id: 'developer_pin',
          salt: cred.salt,
          hash: cred.hash,
          created_at: cred.createdAt,
          updated_at: cred.updatedAt ?? new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (!error) savedToSupabase = true;
    } catch {
      // Abaikan bila tabel opsional belum dibuat
    }
  }
  if (savedToSupabase) return true;
  try {
    writeJsonAtomic(ADMIN_PIN_FILE, cred);
    return true;
  } catch {
    return false;
  }
}

async function getPinAuthMode(): Promise<'env' | 'claimed' | 'setup'> {
  if (getEnvDeveloperPin().length > 0) return 'env';
  const stored = await loadClaimedPin();
  if (stored !== null) return 'claimed';
  return 'setup';
}

function hashPinScrypt(pin: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 64, { N: 16384, r: 8, p: 1 });
  return { salt, hash: derived.toString('hex') };
}

async function verifyPinAgainstServer(candidate: string): Promise<boolean> {
  const envPin = getEnvDeveloperPin();
  if (envPin.length > 0) {
    const a = crypto.createHash('sha256').update(candidate).digest();
    const b = crypto.createHash('sha256').update(envPin).digest();
    return crypto.timingSafeEqual(a, b);
  }

  const stored = await loadClaimedPin();
  if (!stored) return false;
  try {
    const derived = crypto.scryptSync(candidate, stored.salt, 64, { N: 16384, r: 8, p: 1 });
    const expected = Buffer.from(stored.hash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

interface DevTokenPayload {
  role: 'developer';
  jti: string;
  iat: number;
  exp: number;
}

const revokedTokens = new Map<string, number>();

function cleanupRevokedTokens(): void {
  const now = Date.now();
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= now) revokedTokens.delete(jti);
  }
}

function signDevToken(): { token: string; expiresAt: number } {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const payload: DevTokenPayload = {
    role: 'developer',
    jti: crypto.randomUUID(),
    iat: now,
    exp: expiresAt,
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return { token: `bkd.${body}.${sig}`, expiresAt };
}

function verifyDevToken(authHeader: string | undefined): DevTokenPayload | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const raw = authHeader.slice(7).trim();
  if (!raw.startsWith('bkd.')) return null;

  const parts = raw.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  if (!body || !sig) return null;

  try {
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as Partial<DevTokenPayload>;
    if (
      payload.role !== 'developer' ||
      typeof payload.jti !== 'string' ||
      typeof payload.exp !== 'number' ||
      payload.exp <= Date.now()
    ) {
      return null;
    }

    if (revokedTokens.has(payload.jti)) return null;
    return payload as DevTokenPayload;
  } catch {
    return null;
  }
}

// ============================================================================
// SANITASI & RATE LIMITING PER IP
// ============================================================================
function sanitizeSingleLine(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeMultiline(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/\r\n/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

const ipHits = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;
const MIN_INTERVAL_MS = 2_500;

const authFailHits = new Map<string, number[]>();
const AUTH_WINDOW_MS = 10 * 60_000;
const AUTH_MAX_FAILS = 6;

function getClientIp(req: express.Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const prev = (ipHits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);

  if (prev.length > 0) {
    const last = prev[prev.length - 1];
    if (now - last < MIN_INTERVAL_MS) {
      return { allowed: false, retryAfterSec: Math.ceil((MIN_INTERVAL_MS - (now - last)) / 1000) };
    }
  }

  if (prev.length >= MAX_PER_WINDOW) {
    const oldest = prev[0];
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000)) };
  }

  prev.push(now);
  ipHits.set(ip, prev);

  if (ipHits.size > 1000) {
    for (const [k, list] of ipHits.entries()) {
      const fresh = list.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) ipHits.delete(k);
      else ipHits.set(k, fresh);
    }
  }

  return { allowed: true };
}

function checkAuthLockout(ip: string): { locked: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const fails = (authFailHits.get(ip) ?? []).filter((t) => now - t < AUTH_WINDOW_MS);
  if (fails.length >= AUTH_MAX_FAILS) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((AUTH_WINDOW_MS - (now - fails[0])) / 1000)),
    };
  }
  return { locked: false };
}

function recordAuthFailure(ip: string): void {
  const now = Date.now();
  const fails = (authFailHits.get(ip) ?? []).filter((t) => now - t < AUTH_WINDOW_MS);
  fails.push(now);
  authFailHits.set(ip, fails);
}

function clearAuthFailures(ip: string): void {
  authFailHits.delete(ip);
}

async function verifySupabaseAdminToken(authHeader: string | undefined): Promise<boolean> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  if (!token || token.startsWith('bkd.') || token.length < 20) return false;
  if (!hasValidUrl || !hasAnonKey) return false;

  try {
    const scopedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data, error } = await scopedClient.rpc('is_admin');
    return !error && data === true;
  } catch {
    return false;
  }
}

async function verifyAdminRequest(req: express.Request): Promise<boolean> {
  const auth = req.headers.authorization;
  if (verifyDevToken(auth) !== null) return true;
  return verifySupabaseAdminToken(auth);
}

function detectImageSignature(buf: Buffer): { ext: 'webp' | 'png' | 'jpg' | 'gif'; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  const gifHead = buf.subarray(0, 6).toString('ascii');
  if (gifHead === 'GIF87a' || gifHead === 'GIF89a') {
    return { ext: 'gif', mime: 'image/gif' };
  }
  return null;
}

const MIME_BY_EXT: Record<string, string> = {
  webp: 'image/webp',
  png: 'image/png',
  jpg: 'image/jpeg',
  gif: 'image/gif',
};

// ============================================================================
// INISIALISASI EXPRESS + HTTP + WEBSOCKET SERVER
// ============================================================================
async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);

  // Header keamanan dasar (tanpa X-Frame-Options agar tetap tampil di iframe preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const smallJson = express.json({ limit: '16kb' });
  const contentJson = express.json({ limit: '600kb' });
  const uploadJson = express.json({ limit: '6mb' });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 4096,
  });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath === '/ws/chat') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  const aliveMap = new WeakMap<WebSocket, boolean>();

  function broadcast(payload: Record<string, unknown>): void {
    const raw = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(raw);
      }
    }
  }

  function broadcastPresence(): void {
    let onlineCount = 0;
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) onlineCount += 1;
    }
    broadcast({ type: 'presence:count', count: onlineCount });
  }

  wss.on('connection', (ws) => {
    aliveMap.set(ws, true);
    ws.on('pong', () => aliveMap.set(ws, true));

    void readCommunityMessages().then((res) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'message:init',
            messages: res.messages,
            online: wss.clients.size,
          })
        );
      }
    });
    broadcastPresence();

    ws.on('message', (data) => {
      try {
        const parsed: unknown = JSON.parse(String(data));
        if (parsed && typeof parsed === 'object' && (parsed as { type?: unknown }).type === 'ping') {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'pong' }));
          }
        }
      } catch {
        // Abaikan frame tidak valid
      }
    });

    ws.on('close', () => broadcastPresence());
    ws.on('error', () => broadcastPresence());
  });

  const heartbeat = setInterval(() => {
    cleanupRevokedTokens();
    for (const ws of wss.clients) {
      if (aliveMap.get(ws) === false) {
        ws.terminate();
        continue;
      }
      aliveMap.set(ws, false);
      ws.ping();
    }
  }, 30_000);

  wss.on('close', () => clearInterval(heartbeat));

  // ============================================================================
  // REST API AUTENTIKASI PIN DEVELOPER
  // ============================================================================
  app.get('/api/dev/status', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authenticated = verifyDevToken(req.headers.authorization) !== null;
    const mode = await getPinAuthMode();
    res.json({
      mode,
      authenticated,
      storage: authenticated ? getStorageBackend() : undefined,
      missingEnv: authenticated ? getMissingSupabaseEnvKeys() : undefined,
    });
  });

  app.post('/api/dev/setup', smallJson, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (getEnvDeveloperPin().length > 0) {
      res.status(409).json({ error: 'PIN sudah dikonfigurasi melalui pengaturan server.' });
      return;
    }

    const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const pin = typeof bodyObj.pin === 'string' ? bodyObj.pin.trim() : '';
    if (pin.length < 6 || pin.length > 64) {
      res.status(400).json({ error: 'PIN harus terdiri dari 6 hingga 64 karakter.' });
      return;
    }

    const { salt, hash } = hashPinScrypt(pin);
    const cred: StoredPinCredential = {
      salt,
      hash,
      createdAt: new Date().toISOString(),
    };

    const claim = await claimPinAtomically(cred);
    if (!claim.ok) {
      res.status(claim.conflict ? 409 : 500).json({ error: claim.error });
      return;
    }

    const session = signDevToken();
    res.status(201).json({
      token: session.token,
      expiresAt: session.expiresAt,
      mode: 'claimed',
      storage: getStorageBackend(),
      missingEnv: getMissingSupabaseEnvKeys(),
    });
  });

  app.post('/api/dev/login', smallJson, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const mode = await getPinAuthMode();
    if (mode === 'setup') {
      res.status(409).json({ error: 'PIN belum ditetapkan. Silakan atur PIN terlebih dahulu.' });
      return;
    }

    const ip = getClientIp(req);
    const lockout = checkAuthLockout(ip);
    if (lockout.locked) {
      res.setHeader('Retry-After', String(lockout.retryAfterSec ?? 60));
      res.status(429).json({
        error: `Terlalu banyak percobaan salah. Coba lagi dalam ${Math.ceil((lockout.retryAfterSec ?? 60) / 60)} menit.`,
      });
      return;
    }

    const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const pin = typeof bodyObj.pin === 'string' ? bodyObj.pin.trim() : '';
    if (!pin || pin.length > 64) {
      res.status(400).json({ error: 'Masukkan PIN yang valid.' });
      return;
    }

    const matched = await verifyPinAgainstServer(pin);
    if (!matched) {
      recordAuthFailure(ip);
      res.status(401).json({ error: 'PIN tidak sesuai.' });
      return;
    }

    clearAuthFailures(ip);
    const session = signDevToken();
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      mode,
      storage: getStorageBackend(),
      missingEnv: getMissingSupabaseEnvKeys(),
    });
  });

  app.post('/api/dev/logout', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const payload = verifyDevToken(req.headers.authorization);
    if (payload) {
      revokedTokens.set(payload.jti, payload.exp);
    }
    res.json({ ok: true });
  });

  app.post('/api/dev/change-pin', smallJson, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const payload = verifyDevToken(req.headers.authorization);
    if (!payload) {
      res.status(403).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
      return;
    }
    if (getEnvDeveloperPin().length > 0) {
      res.status(409).json({
        error: 'PIN dikunci melalui variabel environment DEVELOPER_PIN. Ubah langsung di Settings -> Secrets.',
      });
      return;
    }

    const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const currentPin = typeof bodyObj.currentPin === 'string' ? bodyObj.currentPin.trim() : '';
    const newPin = typeof bodyObj.newPin === 'string' ? bodyObj.newPin.trim() : '';

    if (!currentPin || !(await verifyPinAgainstServer(currentPin))) {
      res.status(401).json({ error: 'PIN saat ini tidak sesuai.' });
      return;
    }
    if (newPin.length < 6 || newPin.length > 64) {
      res.status(400).json({ error: 'PIN baru harus terdiri dari 6 hingga 64 karakter.' });
      return;
    }

    const existing = await loadClaimedPin();
    const { salt, hash } = hashPinScrypt(newPin);
    const ok = await updateClaimedPin({
      salt,
      hash,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    if (!ok) {
      res.status(500).json({ error: 'Gagal memperbarui PIN.' });
      return;
    }

    res.json({ ok: true });
  });

  // ============================================================================
  // REST API KONTEN & TAMPILAN WEBSITE (SUPABASE UTAMA + REALTIME BROADCAST)
  // ============================================================================
  app.get('/api/content', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await readSiteContent();
    if (result.error) {
      const authorized = await verifyAdminRequest(req);
      if (authorized) {
        res.status(502).json({ row: null, error: result.error });
        return;
      }
      res.status(200).json({ row: null });
      return;
    }
    res.json({ row: result.row });
  });

  app.put('/api/content', contentJson, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authorized = await verifyAdminRequest(req);
    if (!authorized) {
      res.status(403).json({ error: 'Akses ditolak. Silakan masuk terlebih dahulu.' });
      return;
    }

    const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const rawData = bodyObj.data;
    if (!rawData || typeof rawData !== 'object' || Array.isArray(rawData)) {
      res.status(400).json({ error: 'Format data konten tidak valid.' });
      return;
    }

    const force = bodyObj.force === true;
    const expectedVersion =
      typeof bodyObj.expectedVersion === 'number' && Number.isFinite(bodyObj.expectedVersion)
        ? Math.floor(bodyObj.expectedVersion)
        : null;

    const cleanData = stripForbiddenKeys(rawData) as Record<string, unknown>;
    const saved = await writeSiteContent(cleanData, expectedVersion, force);

    if (!saved.ok) {
      if (saved.status === 409) {
        res.status(409).json({
          status: 'conflict',
          currentVersion: 'currentVersion' in saved ? saved.currentVersion : undefined,
        });
        return;
      }
      const errorMessage = 'error' in saved ? saved.error : 'Gagal menyimpan konten.';
      res.status(saved.status).json({ error: errorMessage });
      return;
    }

    broadcast({
      type: 'content:updated',
      version: saved.version,
      updated_at: saved.updatedAt,
    });

    res.json({
      status: 'saved',
      version: saved.version,
      updatedAt: saved.updatedAt,
      storage: saved.storage,
    });
  });

  app.get('/api/content/history', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authorized = await verifyAdminRequest(req);
    if (!authorized) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }
    const result = await readContentHistory();
    if (result.error) {
      res.status(502).json({ items: [], error: result.error });
      return;
    }
    res.json({ items: result.items });
  });

  // ============================================================================
  // REST API UNGGAH GAMBAR (SUPABASE STORAGE BUCKET 'media' + MAGIC-BYTES CHECK)
  // ============================================================================
  app.post('/api/uploads', uploadJson, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const authorized = await verifyAdminRequest(req);
    if (!authorized) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }

    const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const base64Raw = typeof bodyObj.base64 === 'string' ? bodyObj.base64.trim() : '';
    const rawFolder = typeof bodyObj.folder === 'string' ? bodyObj.folder : 'uploads';
    const safeFolder = rawFolder.replace(/[^a-z0-9_-]/gi, '').slice(0, 24) || 'uploads';

    if (!base64Raw || base64Raw.length > 5_800_000) {
      res.status(400).json({ error: 'Ukuran gambar terlalu besar (maksimal 4 MB setelah kompresi).' });
      return;
    }

    const cleanBase64 = base64Raw.replace(/^data:image\/[a-z0-9+.-]+;base64,/i, '');
    let buf: Buffer;
    try {
      buf = Buffer.from(cleanBase64, 'base64');
    } catch {
      res.status(400).json({ error: 'Data gambar tidak valid.' });
      return;
    }

    if (buf.length === 0 || buf.length > MAX_UPLOAD_DECODED_BYTES) {
      res.status(400).json({ error: 'Ukuran gambar melebihi batas 4 MB.' });
      return;
    }

    const sig = detectImageSignature(buf);
    if (!sig) {
      res.status(400).json({ error: 'Format file tidak diizinkan. Gunakan JPG, PNG, WebP, atau GIF asli.' });
      return;
    }

    const safeName = `${crypto.randomUUID()}.${sig.ext}`;

    // Jika Supabase aktif -> unggah permanen ke Supabase Storage bucket 'media'
    if (supabaseAdmin) {
      try {
        const storagePath = `${safeFolder}/${safeName}`;
        const { error: uploadErr } = await supabaseAdmin.storage.from('media').upload(storagePath, buf, {
          contentType: sig.mime,
          cacheControl: '31536000',
          upsert: false,
        });
        if (uploadErr) {
          res.status(500).json({ error: friendlyDbError(uploadErr, 'Gagal mengunggah gambar ke Supabase Storage.') });
          return;
        }
        const { data: pub } = supabaseAdmin.storage.from('media').getPublicUrl(storagePath);
        if (!pub?.publicUrl) {
          res.status(500).json({ error: 'Gagal memperoleh URL publik gambar dari Supabase.' });
          return;
        }
        res.status(201).json({ url: pub.publicUrl, storage: 'supabase' });
        return;
      } catch (err) {
        res.status(500).json({ error: friendlyDbError(err, 'Gagal mengunggah gambar ke Supabase Storage.') });
        return;
      }
    }

    if (supabasePublic && !supabaseAdmin) {
      res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY belum diatur di Settings -> Secrets untuk mengunggah ke Supabase Storage.',
      });
      return;
    }

    // Fallback lokal sementara bila Supabase belum dihubungkan
    const targetPath = resolveInsideDir(UPLOADS_DIR, safeName);
    if (!targetPath) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }

    try {
      ensureDir(UPLOADS_DIR);
      const tmpPath = `${targetPath}.tmp`;
      fs.writeFileSync(tmpPath, buf, { mode: 0o644 });
      fs.renameSync(tmpPath, targetPath);
    } catch {
      res.status(500).json({ error: 'Gagal menyimpan file gambar di server.' });
      return;
    }

    res.status(201).json({ url: `/api/uploads/${safeName}`, storage: 'local' });
  });

  app.get('/api/uploads/:filename', (req, res) => {
    const filename = req.params.filename;
    if (!/^[a-f0-9-]{36}\.(webp|png|jpg|gif)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolved = resolveInsideDir(UPLOADS_DIR, filename);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    const ext = filename.split('.').pop() || 'webp';
    res.setHeader('Content-Type', MIME_BY_EXT[ext] || 'application/octet-stream');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(resolved);
  });

  // ============================================================================
  // REST API LIVE CHAT / TITIP SALAM (SUPABASE UTAMA + WEBSOCKET BROADCAST)
  // ============================================================================
  app.get('/api/messages', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await readCommunityMessages();
    res.json({
      messages: result.messages,
      online: wss.clients.size,
    });
  });

  app.post('/api/messages', smallJson, async (req, res) => {
    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Mohon tunggu ${rate.retryAfterSec ?? 3} detik sebelum mengirim pesan berikutnya.`,
      });
      return;
    }

    const bodyObj = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
    const sender = sanitizeSingleLine(bodyObj.sender, 40);
    const city = sanitizeSingleLine(bodyObj.city, 40);
    const body = sanitizeMultiline(bodyObj.body, 400);
    const rawCategory = sanitizeSingleLine(bodyObj.category, 30);
    const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'Titip Salam';

    if (!sender) {
      res.status(400).json({ error: 'Nama Anda wajib diisi (maksimal 40 karakter).' });
      return;
    }
    if (!body) {
      res.status(400).json({ error: 'Pesan semangat atau doa tidak boleh kosong (maksimal 400 karakter).' });
      return;
    }

    const candidate: StoredMessage = {
      id: `msg_${crypto.randomUUID()}`,
      sender,
      city,
      category,
      body,
      created_at: new Date().toISOString(),
    };

    const inserted = await insertCommunityMessage(candidate);
    if (!inserted.ok) {
      res.status(502).json({ error: inserted.error });
      return;
    }

    broadcast({ type: 'message:created', message: inserted.message });
    res.status(201).json({ message: inserted.message });
  });

  app.delete('/api/messages/:id', async (req, res) => {
    const id = req.params.id;
    if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) {
      res.status(400).json({ error: 'ID pesan tidak valid.' });
      return;
    }

    const authorized = await verifyAdminRequest(req);
    if (!authorized) {
      res.status(403).json({ error: 'Hanya pengelola resmi yang dapat menghapus pesan.' });
      return;
    }

    const removed = await removeCommunityMessage(id);
    if (!removed.ok) {
      res.status(502).json({ error: removed.error });
      return;
    }

    broadcast({ type: 'message:deleted', id });
    res.json({ ok: true, id });
  });

  // ============================================================================
  // VITE MIDDLEWARE (DEV) ATAU STATIC DIST (PROD)
  // ============================================================================
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    const backend = getStorageBackend();
    console.log(`Berbagi Kebikean server aktif di http://0.0.0.0:${PORT} (storage: ${backend})`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
