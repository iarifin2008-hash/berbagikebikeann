/**
 * Klien real-time untuk Live Chat / Papan Titip Salam Berbagi Kebikean.
 *
 * Strategi dual-transport otomatis (100% real server-side state, tanpa simulasi):
 * 1. Jika Supabase dikonfigurasi DAN tabel public.community_messages tersedia ->
 *    memakai Supabase Postgres + Supabase Realtime (postgres_changes & presence).
 * 2. Jika Supabase belum dikonfigurasi (atau tabel community_messages belum dibuat) ->
 *    memakai WebSocket real-time /ws/chat + REST API /api/messages dari server Express.
 */

import type { RealtimeChannel } from '@supabase/supabase-js';
import type { ChatCategory, CommunityMessage } from '../types/content';
import {
  friendlyErrorMessage,
  getCurrentSession,
  getSupabaseClient,
  isSupabaseConfigured,
} from './supabase';
import { deleteMessageViaRpc, getDevBearerToken, getDevRpcToken } from './devApi';

export type ChatTransport = 'supabase' | 'websocket';
export type ChatConnectionStatus = 'connecting' | 'connected' | 'disconnected';

export interface ChatSubscriptionHandlers {
  onInit: (messages: CommunityMessage[], transport: ChatTransport) => void;
  onCreated: (message: CommunityMessage, isRemote: boolean) => void;
  onUpdated?: (message: CommunityMessage) => void;
  onDeleted: (id: string) => void;
  onStatus: (status: ChatConnectionStatus) => void;
  onPresence: (onlineCount: number) => void;
  onContentUpdated?: (version: number) => void;
}

const MAX_MESSAGES = 100;

/**
 * Cek apakah tabel public.community_messages sudah tersedia di Supabase.
 */
async function probeSupabaseChatTable(): Promise<{
  available: boolean;
  initial: CommunityMessage[];
}> {
  const client = getSupabaseClient();
  if (!client || !isSupabaseConfigured) {
    return { available: false, initial: [] };
  }

  try {
    const { data, error } = await client
      .from('community_messages')
      .select('id, sender, city, category, body, created_at')
      .order('created_at', { ascending: false })
      .limit(MAX_MESSAGES);

    if (error) {
      // Fallback bila tabel Supabase lama belum punya kolom city
      const retry = await client
        .from('community_messages')
        .select('id, sender, category, body, created_at')
        .order('created_at', { ascending: false })
        .limit(MAX_MESSAGES);
      if (retry.error) {
        return { available: false, initial: [] };
      }
      const list = (retry.data ?? []).map((row) => ({
        id: String(row.id),
        sender: String(row.sender ?? 'Sahabat'),
        city: '',
        category: String(row.category ?? 'Titip Salam'),
        body: String(row.body ?? ''),
        created_at: String(row.created_at ?? new Date().toISOString()),
      }));
      return { available: true, initial: list };
    }

    const normalized = (data ?? []).map((row) => ({
      id: String(row.id),
      sender: String(row.sender ?? 'Sahabat'),
      city: typeof row.city === 'string' ? row.city : '',
      category: String(row.category ?? 'Titip Salam'),
      body: String(row.body ?? ''),
      created_at: String(row.created_at ?? new Date().toISOString()),
    }));

    return { available: true, initial: normalized };
  } catch {
    return { available: false, initial: [] };
  }
}

function normalizeMessage(raw: unknown): CommunityMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!r.id || typeof r.body !== 'string') return null;
  return {
    id: String(r.id),
    sender: typeof r.sender === 'string' && r.sender.trim() ? r.sender : 'Sahabat',
    city: typeof r.city === 'string' ? r.city.trim() : '',
    category: typeof r.category === 'string' && r.category.trim() ? r.category : 'Titip Salam',
    body: r.body,
    created_at: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
  };
}

/**
 * Daftar ID pesan yang baru dikirim dari tab ini agar notifikasi "pesan baru dari orang lain" akurat.
 */
const recentlySentIds = new Set<string>();

function rememberLocalSentId(id: string): void {
  recentlySentIds.add(id);
  window.setTimeout(() => recentlySentIds.delete(id), 15_000);
}

/**
 * Hubungkan langganan live chat (otomatis pilih Supabase Realtime atau WebSocket server).
 */
export function connectCommunityChat(handlers: ChatSubscriptionHandlers): {
  disconnect: () => void;
  getTransport: () => ChatTransport;
  refresh: () => Promise<void>;
} {
  let active = true;
  let transport: ChatTransport = 'websocket';
  let ws: WebSocket | null = null;
  let reconnectTimer: number | null = null;
  let reconnectAttempt = 0;
  let sbChannel: RealtimeChannel | null = null;
  let sbReconnectTimer: number | null = null;
  let sbReconnectAttempt = 0;
  let sbHadConnectedOnce = false;
  let sbIsConnected = false;

  const fetchViaRest = async () => {
    try {
      const res = await fetch('/api/messages', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as { messages?: unknown[]; online?: number };
      if (!active) return;
      const list = (json.messages ?? [])
        .map(normalizeMessage)
        .filter((m): m is CommunityMessage => m !== null);
      handlers.onInit(list, 'websocket');
      if (typeof json.online === 'number') {
        handlers.onPresence(Math.max(1, json.online));
      }
    } catch {
      // Abaikan saat offline sementara
    }
  };

  const fetchViaSupabase = async () => {
    const probe = await probeSupabaseChatTable();
    if (active && probe.available) {
      handlers.onInit(probe.initial, 'supabase');
    }
  };

  const connectWebSocket = () => {
    if (!active) return;
    if (reconnectTimer !== null) {
      window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (ws) {
      try {
        ws.close();
      } catch {
        // noop
      }
      ws = null;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/chat`;

    handlers.onStatus('connecting');
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      handlers.onStatus('disconnected');
      scheduleWsReconnect();
      return;
    }

    ws.onopen = () => {
      if (!active) return;
      reconnectAttempt = 0;
      handlers.onStatus('connected');
    };

    ws.onmessage = (event) => {
      if (!active) return;
      try {
        const payload = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (payload.type === 'message:init' && Array.isArray(payload.messages)) {
          const list = payload.messages
            .map(normalizeMessage)
            .filter((m): m is CommunityMessage => m !== null);
          handlers.onInit(list, 'websocket');
          if (typeof payload.online === 'number') {
            handlers.onPresence(Math.max(1, payload.online));
          }
        } else if (payload.type === 'message:created') {
          const msg = normalizeMessage(payload.message);
          if (msg) {
            const isRemote = !recentlySentIds.has(msg.id);
            handlers.onCreated(msg, isRemote);
          }
        } else if (payload.type === 'message:deleted' && typeof payload.id === 'string') {
          handlers.onDeleted(payload.id);
        } else if (payload.type === 'presence:count' && typeof payload.count === 'number') {
          handlers.onPresence(Math.max(1, payload.count));
        } else if (payload.type === 'content:updated' && typeof payload.version === 'number') {
          handlers.onContentUpdated?.(payload.version);
        }
      } catch {
        // Abaikan pesan yang tidak terformat JSON
      }
    };

    ws.onclose = () => {
      if (!active) return;
      handlers.onStatus('disconnected');
      scheduleWsReconnect();
    };

    ws.onerror = () => {
      if (!active) return;
      handlers.onStatus('disconnected');
    };
  };

  const scheduleWsReconnect = () => {
    if (!active || reconnectTimer !== null) return;
    if (!navigator.onLine) return;
    const delay = Math.min(1000 * Math.pow(1.6, reconnectAttempt), 12_000);
    reconnectAttempt += 1;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connectWebSocket();
    }, delay);
  };

  const teardownSupabaseChannel = () => {
    if (sbReconnectTimer !== null) {
      window.clearTimeout(sbReconnectTimer);
      sbReconnectTimer = null;
    }
    if (sbChannel) {
      const client = getSupabaseClient();
      const ch = sbChannel;
      sbChannel = null;
      if (client) void client.removeChannel(ch);
    }
    sbIsConnected = false;
  };

  const scheduleSupabaseReconnect = () => {
    if (!active || sbReconnectTimer !== null || !navigator.onLine) return;
    const delay = Math.min(1500 * Math.pow(1.6, sbReconnectAttempt), 15_000);
    sbReconnectAttempt += 1;
    sbReconnectTimer = window.setTimeout(() => {
      sbReconnectTimer = null;
      connectSupabaseRealtime();
    }, delay);
  };

  const connectSupabaseRealtime = () => {
    const client = getSupabaseClient();
    if (!client || !active) return;
    teardownSupabaseChannel();
    handlers.onStatus('connecting');

    const presenceKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `visitor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const ch = client
      .channel('community-messages-live', {
        config: { presence: { key: presenceKey } },
      })
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'community_messages' },
        (payload) => {
          if (!active) return;
          const msg = normalizeMessage(payload.new);
          if (msg) {
            const isRemote = !recentlySentIds.has(msg.id);
            handlers.onCreated(msg, isRemote);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'community_messages' },
        (payload) => {
          if (!active) return;
          const msg = normalizeMessage(payload.new);
          if (msg) {
            if (handlers.onUpdated) handlers.onUpdated(msg);
            else void fetchViaSupabase();
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'community_messages' },
        (payload) => {
          if (!active) return;
          const oldId = (payload.old as Record<string, unknown> | null)?.id;
          if (oldId !== undefined && oldId !== null) {
            handlers.onDeleted(String(oldId));
          } else {
            void fetchViaSupabase();
          }
        }
      )
      .on('presence', { event: 'sync' }, () => {
        if (!active || sbChannel !== ch) return;
        const state = ch.presenceState();
        handlers.onPresence(Math.max(1, Object.keys(state).length));
      })
      .subscribe(async (status) => {
        if (!active || sbChannel !== ch) return;
        if (status === 'SUBSCRIBED') {
          const wasReconnect = sbHadConnectedOnce || sbReconnectAttempt > 0;
          sbHadConnectedOnce = true;
          sbIsConnected = true;
          sbReconnectAttempt = 0;
          handlers.onStatus('connected');
          if (wasReconnect) {
            void fetchViaSupabase();
          }
          try {
            await ch.track({ joined_at: new Date().toISOString() });
          } catch {
            // Presence opsional
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          sbIsConnected = false;
          handlers.onStatus('disconnected');
          scheduleSupabaseReconnect();
        }
      });

    sbChannel = ch;
  };

  const handleOnline = () => {
    if (!active) return;
    if (transport === 'supabase') {
      sbReconnectAttempt = 0;
      void fetchViaSupabase();
      connectSupabaseRealtime();
    } else {
      void fetchViaRest();
      connectWebSocket();
    }
  };

  const handleOffline = () => {
    if (!active) return;
    sbIsConnected = false;
    handlers.onStatus('disconnected');
  };

  const handleVisibility = () => {
    if (!active || document.visibilityState !== 'visible') return;
    if (transport === 'supabase') {
      void fetchViaSupabase();
      if (!sbIsConnected && navigator.onLine) {
        sbReconnectAttempt = 0;
        connectSupabaseRealtime();
      }
    } else {
      void fetchViaRest();
      if (!ws || ws.readyState === WebSocket.CLOSED) {
        connectWebSocket();
      }
    }
  };

  window.addEventListener('online', handleOnline);
  window.addEventListener('offline', handleOffline);
  document.addEventListener('visibilitychange', handleVisibility);

  // Boot: deteksi Supabase community_messages terlebih dahulu, fallback ke WebSocket Express
  void (async () => {
    const probe = await probeSupabaseChatTable();
    if (!active) return;
    if (probe.available) {
      transport = 'supabase';
      handlers.onInit(probe.initial, 'supabase');
      connectSupabaseRealtime();
    } else {
      transport = 'websocket';
      await fetchViaRest();
      if (active) connectWebSocket();
    }
  })();

  return {
    getTransport: () => transport,
    refresh: async () => {
      if (transport === 'supabase') await fetchViaSupabase();
      else await fetchViaRest();
    },
    disconnect: () => {
      active = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (ws) {
        try {
          ws.close();
        } catch {
          // noop
        }
        ws = null;
      }
      teardownSupabaseChannel();
    },
  };
}

/**
 * Kirim pesan baru ke server (Supabase atau REST Express -> WebSocket broadcast).
 */
export async function sendCommunityMessage(
  transport: ChatTransport,
  payload: { sender: string; city?: string; category: ChatCategory; body: string }
): Promise<{ ok: true; message: CommunityMessage } | { ok: false; error: string }> {
  const sender = payload.sender.trim().slice(0, 40);
  const city = (payload.city ?? '').trim().slice(0, 40);
  const body = payload.body.trim().slice(0, 400);
  if (!sender) return { ok: false, error: 'Nama Anda wajib diisi.' };
  if (!body) return { ok: false, error: 'Tuliskan pesan atau doa terlebih dahulu.' };

  if (transport === 'supabase') {
    const client = getSupabaseClient();
    if (!client) return { ok: false, error: 'Koneksi Supabase tidak tersedia.' };

    const generatedId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `msg_${crypto.randomUUID()}`
        : `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

    const isAutoIdError = (err: { code?: string; message?: string } | null): boolean => {
      if (!err) return false;
      const code = String(err.code ?? '');
      const msg = String(err.message ?? '').toLowerCase();
      return (
        code === '22P02' ||
        code === '428C9' ||
        msg.includes('invalid input syntax') ||
        msg.includes('non-default value') ||
        msg.includes('generated column')
      );
    };

    const isMissingCityError = (err: { code?: string; message?: string } | null): boolean => {
      if (!err) return false;
      const msg = String(err.message ?? '').toLowerCase();
      return msg.includes('city') && (msg.includes('column') || msg.includes('schema cache'));
    };

    try {
      const attempt1 = await client
        .from('community_messages')
        .insert({ id: generatedId, sender, city, category: payload.category, body })
        .select('id, sender, city, category, body, created_at')
        .single();

      let data: Record<string, unknown> | null = attempt1.data as Record<string, unknown> | null;
      let error = attempt1.error;

      if (error && isMissingCityError(error)) {
        const retryNoCity = await client
          .from('community_messages')
          .insert({ id: generatedId, sender, category: payload.category, body })
          .select('id, sender, category, body, created_at')
          .single();
        data = retryNoCity.data as Record<string, unknown> | null;
        error = retryNoCity.error;
      }

      if (error && isAutoIdError(error)) {
        const retryAutoId = await client
          .from('community_messages')
          .insert({ sender, city, category: payload.category, body })
          .select('id, sender, city, category, body, created_at')
          .single();
        data = retryAutoId.data as Record<string, unknown> | null;
        error = retryAutoId.error;

        if (error && isMissingCityError(error)) {
          const retryAutoIdNoCity = await client
            .from('community_messages')
            .insert({ sender, category: payload.category, body })
            .select('id, sender, category, body, created_at')
            .single();
          data = retryAutoIdNoCity.data as Record<string, unknown> | null;
          error = retryAutoIdNoCity.error;
        }
      }

      if (error || !data) {
        return {
          ok: false,
          error: friendlyErrorMessage(error, 'Gagal mengirim pesan. Coba lagi sebentar.'),
        };
      }
      const msg: CommunityMessage = {
        id: String(data.id),
        sender: String(data.sender),
        city: typeof data.city === 'string' ? data.city : city,
        category: String(data.category ?? payload.category),
        body: String(data.body),
        created_at: String(data.created_at),
      };
      rememberLocalSentId(msg.id);
      return { ok: true, message: msg };
    } catch (err) {
      return { ok: false, error: friendlyErrorMessage(err, 'Gagal mengirim pesan.') };
    }
  }

  // Transport Express REST -> broadcast WebSocket ke semua perangkat
  try {
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender, city, category: payload.category, body }),
    });
    const ct = res.headers.get('content-type') || '';
    const json = ct.includes('application/json')
      ? ((await res.json().catch(() => ({}))) as { message?: unknown; error?: string })
      : {};
    if (!res.ok) {
      return { ok: false, error: json.error || 'Gagal mengirim pesan. Silakan coba lagi.' };
    }
    const msg = normalizeMessage(json.message);
    if (!msg) return { ok: false, error: 'Respons server tidak valid.' };
    rememberLocalSentId(msg.id);
    return { ok: true, message: msg };
  } catch {
    return { ok: false, error: 'Koneksi terputus. Pesan belum terkirim.' };
  }
}

/**
 * Hapus pesan (khusus pengelola/developer yang terverifikasi lewat is_admin()).
 */
export async function deleteCommunityMessage(
  transport: ChatTransport,
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  // 1. Jika login via Supabase RPC (bekerja identik di Vercel & AI Studio)
  if (getDevRpcToken() && isSupabaseConfigured) {
    return deleteMessageViaRpc(id);
  }

  const devToken = getDevBearerToken();

  // 2. Jika sesi Supabase Auth (tanpa PIN)
  if (transport === 'supabase' && !devToken) {
    const client = getSupabaseClient();
    if (!client) return { ok: false, error: 'Koneksi Supabase tidak tersedia.' };
    try {
      const { error } = await client.from('community_messages').delete().eq('id', id);
      if (error) {
        return { ok: false, error: friendlyErrorMessage(error, 'Gagal menghapus pesan.') };
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: friendlyErrorMessage(err, 'Gagal menghapus pesan.') };
    }
  }

  // 3. Fallback Express server (/api/messages/:id)
  try {
    const session = devToken ? null : await getCurrentSession();
    const token = devToken ?? session?.access_token;
    const res = await fetch(`/api/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: json.error || 'Tidak memiliki izin untuk menghapus pesan.' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Gagal menghubungi server untuk menghapus pesan.' };
  }
}
