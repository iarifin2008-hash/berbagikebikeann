/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye } from 'lucide-react';
import type {
  ChatCategory,
  CommunityMessage,
  HistoryEntry,
  RealtimeStatus,
  SectionConfig,
  SectionId,
  SiteContent,
  ToastMessage,
} from './types/content';
import { DEFAULT_CONTENT } from './content/defaultContent';
import { createItemId, deepMerge } from './lib/security';
import { applyMetaToDocument, applyThemeToDocument } from './lib/theme';
import {
  connectCommunityChat,
  deleteCommunityMessage,
  sendCommunityMessage,
  type ChatConnectionStatus,
  type ChatTransport,
} from './lib/chatClient';
import {
  changeDevPin,
  fetchServerContent,
  fetchServerHistory,
  getDevAuthStatus,
  loginWithPin,
  logoutDevSession,
  saveServerContent,
  setupFirstRunPin,
  uploadImageToServer,
  type DevPinMode,
  type StorageBackend,
} from './lib/devApi';
import { isSupabaseConfigured, subscribeSiteContent } from './lib/supabase';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/sections/HeroSection';
import { AboutSection } from './components/sections/AboutSection';
import { ImpactSection } from './components/sections/ImpactSection';
import { DonationSection } from './components/sections/DonationSection';
import { EventsSection } from './components/sections/EventsSection';
import { GallerySection } from './components/sections/GallerySection';
import { LiveChatSection } from './components/sections/LiveChatSection';
import { Footer } from './components/Footer';
import { LightboxModal, LoginModal, QrisModal } from './components/PublicModals';
import { ToastContainer } from './components/ToastContainer';
import { DeveloperToolbar } from './components/dev/DeveloperToolbar';
import { ThemeDrawer, type StudioTabId } from './components/dev/ThemeDrawer';
import { ConfirmModal, ConflictModal, HistoryModal } from './components/dev/DevModals';
import { FieldEditorModal, type FieldEditorState } from './components/dev/FieldEditorModal';

const KNOWN_SECTION_IDS: SectionId[] = [
  'hero',
  'tentang',
  'dampak',
  'donasi',
  'kegiatan',
  'pesan',
  'dokumentasi',
];

function normalizeContent(raw: unknown): SiteContent {
  const merged = deepMerge(DEFAULT_CONTENT, raw);

  // Pastikan seluruh seksi bawaan selalu terdaftar & bebas duplikat
  const seen = new Set<SectionId>();
  const normalizedSections: SectionConfig[] = [];
  for (const sec of merged.sections) {
    if (KNOWN_SECTION_IDS.includes(sec.id) && !seen.has(sec.id)) {
      seen.add(sec.id);
      normalizedSections.push({
        id: sec.id,
        label:
          sec.label ||
          DEFAULT_CONTENT.sections.find((d) => d.id === sec.id)?.label ||
          sec.id,
        visible: typeof sec.visible === 'boolean' ? sec.visible : true,
      });
    }
  }
  for (const defSec of DEFAULT_CONTENT.sections) {
    if (!seen.has(defSec.id)) {
      normalizedSections.push({ ...defSec });
    }
  }
  merged.sections = normalizedSections;

  return merged;
}

export default function App() {
  // 1. Seluruh data diambil langsung dari server/Supabase (tanpa menimpa dengan cache localStorage lama)
  const initialContent = useMemo(() => structuredClone(DEFAULT_CONTENT), []);
  const [published, setPublished] = useState<SiteContent>(initialContent);
  const [draft, setDraft] = useState<SiteContent>(initialContent);
  const [localVersion, setLocalVersion] = useState<number | null>(null);
  const [draftBaseVersion, setDraftBaseVersion] = useState<number | null>(null);

  // 2. State Autentikasi PIN & Mode Developer (token sesi hanya di memori JS, diverifikasi di server)
  const [isAdmin, setIsAdmin] = useState(false);
  const [pinMode, setPinMode] = useState<DevPinMode | 'loading'>('loading');
  const [storageBackend, setStorageBackend] = useState<StorageBackend>('local');
  const [missingEnv, setMissingEnv] = useState<string[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>('connecting');

  // 3. State UI Publik & Live Chat Realtime
  const [activeSection, setActiveSection] = useState<string>('hero');
  const [qrisModalOpen, setQrisModalOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [chatMessages, setChatMessages] = useState<CommunityMessage[]>([]);
  const [chatStatus, setChatStatus] = useState<ChatConnectionStatus>('connecting');
  const [chatOnline, setChatOnline] = useState<number>(1);
  const [chatUnread, setChatUnread] = useState<number>(0);
  const [highlightedMsgIds, setHighlightedMsgIds] = useState<Set<string>>(() => new Set());
  const chatTransportRef = useRef<ChatTransport>('websocket');
  const chatRefreshRef = useRef<() => Promise<void>>(async () => {});
  const activeSectionRef = useRef<string>('hero');

  // 4. State UI Developer
  const [themeDrawerOpen, setThemeDrawerOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTabId>('warna');
  const [fieldEditor, setFieldEditor] = useState<FieldEditorState>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [conflictOpen, setConflictOpen] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyItems, setHistoryItems] = useState<HistoryEntry[]>([]);
  const [previewEntry, setPreviewEntry] = useState<HistoryEntry | null>(null);

  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'primary';
    onConfirm: () => void;
  } | null>(null);

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(published),
    [draft, published]
  );

  // Ref agar callback realtime/visibility selalu membaca state terkini tanpa re-subscribe berulang
  const localStampRef = useRef<string | null>(null);
  const isDirtyRef = useRef<boolean>(isDirty);
  const isAdminRef = useRef<boolean>(isAdmin);

  useEffect(() => {
    isDirtyRef.current = isDirty;
  }, [isDirty]);

  useEffect(() => {
    isAdminRef.current = isAdmin;
  }, [isAdmin]);

  useEffect(() => {
    activeSectionRef.current = activeSection;
  }, [activeSection]);

  // Konten yang sedang ditampilkan di layar (mendukung pratinjau riwayat & draf developer)
  const previewContent = useMemo(
    () => (previewEntry ? normalizeContent(previewEntry.data) : null),
    [previewEntry]
  );
  const activeContent = previewContent ?? (isAdmin ? draft : published);
  const editable = isAdmin && editMode && previewEntry === null;

  // ============================================================================
  // TOAST HELPER
  // ============================================================================
  const notify = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      const id = createItemId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // ============================================================================
  // TERAPKAN TEMA (CSS VARIABLES) & SEO META SECARA REALTIME
  // ============================================================================
  useEffect(() => {
    applyThemeToDocument(activeContent.theme);
  }, [activeContent.theme]);

  useEffect(() => {
    applyMetaToDocument(activeContent.meta);
  }, [activeContent.meta]);

  // ============================================================================
  // MUAT KONTEN LANGSUNG DARI SUPABASE (/api/content) & REALTIME LINTAS PERANGKAT
  // ============================================================================
  const fetchAndSyncRemote = useCallback(
    async (showUpdateToast: boolean, allowResetOnEmpty = false) => {
      const { row, error } = await fetchServerContent();
      if (error) return;

      if (!row) {
        if (allowResetOnEmpty && localStampRef.current !== null) {
          const fallback = structuredClone(DEFAULT_CONTENT);
          setPublished(fallback);
          setLocalVersion(null);
          localStampRef.current = null;
          if (!isDirtyRef.current) {
            setDraft(fallback);
            setDraftBaseVersion(null);
            if (showUpdateToast) {
              notify('Konten dikembalikan ke bawaan', 'info');
            }
          }
        }
        return;
      }

      const remoteVer = Number(row.version);
      const remoteStamp = `${remoteVer}:${row.updated_at || ''}`;
      if (localStampRef.current !== null && remoteStamp === localStampRef.current) {
        return;
      }

      const merged = normalizeContent(row.data);
      setPublished(merged);
      setLocalVersion(remoteVer);
      localStampRef.current = remoteStamp;

      if (!isDirtyRef.current) {
        setDraft(merged);
        setDraftBaseVersion(remoteVer);
        if (showUpdateToast) {
          notify('Tampilan & konten diperbarui', 'info');
        }
      } else if (isAdminRef.current && showUpdateToast) {
        notify(
          'Perangkat lain baru saja menyimpan perubahan. Anda akan diminta memilih saat menekan Simpan.',
          'warning'
        );
      }
    },
    [notify]
  );

  useEffect(() => {
    void fetchAndSyncRemote(false);

    // Langganan Supabase Realtime (INSERT / UPDATE / DELETE) lintas perangkat & server
    const unsubSupabase = isSupabaseConfigured
      ? subscribeSiteContent(
          (eventType) => void fetchAndSyncRemote(true, eventType === 'DELETE'),
          (status) => setRealtimeStatus(status)
        )
      : (() => {
          setRealtimeStatus('unconfigured');
          return () => {};
        })();

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void fetchAndSyncRemote(true);
      }
    };
    const onFocus = () => {
      void fetchAndSyncRemote(true);
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      unsubSupabase();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchAndSyncRemote]);

  // ============================================================================
  // LIVE CHAT / PAPAN TITIP SALAM REALTIME (Supabase Realtime / WebSocket)
  // ============================================================================
  const markMessageHighlighted = useCallback((id: string) => {
    setHighlightedMsgIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    window.setTimeout(() => {
      setHighlightedMsgIds((prev) => {
        if (!prev.has(id)) return prev;
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }, 2800);
  }, []);

  useEffect(() => {
    const conn = connectCommunityChat({
      onInit: (list, transport) => {
        chatTransportRef.current = transport;
        // Idempotent deduplication by id
        const seen = new Set<string>();
        const unique: CommunityMessage[] = [];
        for (const item of list) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            unique.push(item);
          }
        }
        setChatMessages(unique);
      },
      onCreated: (message, isRemote) => {
        let added = false;
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          added = true;
          return [message, ...prev].slice(0, 100);
        });
        if (added && isRemote) {
          markMessageHighlighted(message.id);
          if (activeSectionRef.current !== 'pesan') {
            setChatUnread((c) => c + 1);
            notify(`Pesan baru dari ${message.sender}`, 'info');
          }
        }
      },
      onUpdated: (message) => {
        setChatMessages((prev) => prev.map((m) => (m.id === message.id ? message : m)));
      },
      onDeleted: (id) => {
        setChatMessages((prev) => prev.filter((m) => m.id !== id));
      },
      onStatus: (status) => {
        setChatStatus(status);
        if (!isSupabaseConfigured) {
          setRealtimeStatus(status);
        }
      },
      onPresence: (count) => setChatOnline(count),
      onContentUpdated: () => {
        void fetchAndSyncRemote(true);
      },
    });

    chatRefreshRef.current = conn.refresh;
    return () => conn.disconnect();
  }, [fetchAndSyncRemote, markMessageHighlighted, notify]);

  const handleSendChatMessage = useCallback(
    async (payload: { sender: string; city: string; category: ChatCategory; body: string }) => {
      const res = await sendCommunityMessage(chatTransportRef.current, payload);
      if (!res.ok) return res;

      // Tambah segera secara idempoten (jika broadcast WebSocket/Realtime menyusul, akan diabaikan)
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [res.message, ...prev].slice(0, 100);
      });
      markMessageHighlighted(res.message.id);
      notify('Pesan Anda berhasil ditampilkan di dinding pesan!', 'success');
      return { ok: true as const };
    },
    [markMessageHighlighted, notify]
  );

  const handleRequestDeleteMessage = useCallback(
    (msg: CommunityMessage) => {
      if (!isAdmin) return;
      setConfirmState({
        open: true,
        title: 'Hapus pesan ini?',
        message: `Pesan dari "${msg.sender}" akan dihapus secara permanen dari tampilan semua pengunjung.`,
        confirmLabel: 'Hapus Pesan',
        tone: 'danger',
        onConfirm: () => {
          setConfirmState(null);
          void (async () => {
            const res = await deleteCommunityMessage(chatTransportRef.current, msg.id);
            if (res.ok) {
              setChatMessages((prev) => prev.filter((m) => m.id !== msg.id));
              notify('Pesan berhasil dihapus.', 'info');
            } else {
              notify(res.error, 'error');
            }
          })();
        },
      });
    },
    [isAdmin, notify]
  );

  const handleChatVisible = useCallback(() => {
    setChatUnread(0);
  }, []);

  // ============================================================================
  // CEK STATUS PIN SERVER & DENGARKAN URL HASH #admin
  // ============================================================================
  const openPinModal = useCallback(() => {
    setPinMode('loading');
    setLoginOpen(true);
    void getDevAuthStatus().then((status) => {
      setPinMode(status.mode);
    });
  }, []);

  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.toLowerCase() === '#admin' && !isAdminRef.current) {
        openPinModal();
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, [openPinModal]);

  const closeLoginModal = useCallback(() => {
    setLoginOpen(false);
    if (window.location.hash.toLowerCase() === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  // ============================================================================
  // SCROLLSPY NAVBAR
  // ============================================================================
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const visibleIds = activeContent.sections.filter((s) => s.visible).map((s) => s.id);
    const elements = visibleIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const intersecting = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (intersecting[0]?.target?.id) {
          setActiveSection(intersecting[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.1, 0.35, 0.6] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [activeContent.sections]);

  // ============================================================================
  // PENGAMAN BEFOREUNLOAD & SHORTCUT CTRL/CMD + S
  // ============================================================================
  useEffect(() => {
    if (!isAdmin || !isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isAdmin, isDirty]);

  // ============================================================================
  // AKSI AUTENTIKASI PIN, SIMPAN, KONFLIK, RIWAYAT, BACKUP & UPLOAD GAMBAR
  // ============================================================================
  const activateDeveloperSession = useCallback(
    (mode: DevPinMode, storage: StorageBackend, missing: string[], message: string) => {
      setPinMode(mode);
      setStorageBackend(storage);
      setMissingEnv(missing);
      setIsAdmin(true);
      setEditMode(true);
      setDraft(published);
      setDraftBaseVersion(localVersion);
      notify(message, 'success');
      if (window.location.hash.toLowerCase() === '#admin') {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    },
    [localVersion, notify, published]
  );

  const handleSetupPinSubmit = async (pin: string) => {
    const res = await setupFirstRunPin(pin);
    if (!res.ok) return res;
    activateDeveloperSession(res.mode, res.storage, res.missingEnv, 'PIN ditetapkan & Mode Edit aktif.');
    return { ok: true as const };
  };

  const handleLoginPinSubmit = async (pin: string) => {
    const res = await loginWithPin(pin);
    if (!res.ok) return res;
    activateDeveloperSession(
      res.mode,
      res.storage,
      res.missingEnv,
      res.storage === 'supabase'
        ? 'Berhasil masuk. Terhubung ke database Supabase.'
        : 'Berhasil masuk. Anda dapat mengedit seluruh tampilan & isi.'
    );
    return { ok: true as const };
  };

  const performLogout = async () => {
    await logoutDevSession();
    setIsAdmin(false);
    setEditMode(false);
    setThemeDrawerOpen(false);
    setHistoryOpen(false);
    setPreviewEntry(null);
    setFieldEditor(null);
    setDraft(published);
    setDraftBaseVersion(localVersion);
    notify('Sesi editor ditutup.', 'info');
  };

  const handleLogoutClick = () => {
    if (isDirty) {
      setConfirmState({
        open: true,
        title: 'Keluar tanpa menyimpan?',
        message:
          'Masih ada perubahan yang belum disimpan ke database. Jika keluar sekarang, perubahan draf akan dibatalkan.',
        confirmLabel: 'Keluar & Batalkan Draf',
        tone: 'danger',
        onConfirm: () => {
          setConfirmState(null);
          void performLogout();
        },
      });
      return;
    }
    void performLogout();
  };

  const handleSave = useCallback(
    async (forceOverwrite = false, customData?: SiteContent) => {
      if (!isAdmin) return;
      const payload = customData ?? draft;
      setIsSaving(true);
      try {
        const res = await saveServerContent(payload, draftBaseVersion, forceOverwrite);
        if (res.status === 'saved') {
          setPublished(payload);
          setDraft(payload);
          setLocalVersion(res.version);
          localStampRef.current = `${res.version}:${res.updatedAt}`;
          setDraftBaseVersion(res.version);
          setStorageBackend(res.storage);
          setConflictOpen(false);
          setPreviewEntry(null);
          notify(
            res.storage === 'supabase'
              ? 'Tersimpan di Supabase & terkirim ke semua perangkat'
              : 'Tersimpan sementara di server lokal. Atur Secrets Supabase agar permanen lintas perangkat.',
            res.storage === 'supabase' ? 'success' : 'warning'
          );
        } else if (res.status === 'conflict') {
          setConflictOpen(true);
        } else {
          notify(res.message, 'error');
        }
      } finally {
        setIsSaving(false);
      }
    },
    [isAdmin, draft, draftBaseVersion, notify]
  );

  // Shortcut Ctrl/Cmd + S
  useEffect(() => {
    if (!isAdmin) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (isDirty && !isSaving && previewEntry === null) {
          void handleSave(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdmin, isDirty, isSaving, previewEntry, handleSave]);

  const handleDiscardClick = () => {
    setConfirmState({
      open: true,
      title: 'Batalkan perubahan?',
      message: 'Semua suntingan yang belum disimpan akan dikembalikan ke versi aktif terakhir.',
      confirmLabel: 'Batalkan Perubahan',
      tone: 'danger',
      onConfirm: () => {
        setDraft(published);
        setDraftBaseVersion(localVersion);
        setConfirmState(null);
        notify('Perubahan draf dibatalkan.', 'info');
      },
    });
  };

  const handleLoadLatestOnConflict = async () => {
    setIsSaving(true);
    try {
      const { row, error } = await fetchServerContent();
      if (error || !row) {
        notify(error ?? 'Gagal memuat versi terbaru.', 'error');
        return;
      }
      const merged = normalizeContent(row.data);
      const ver = Number(row.version);
      setPublished(merged);
      setDraft(merged);
      setLocalVersion(ver);
      localStampRef.current = `${ver}:${row.updated_at || ''}`;
      setDraftBaseVersion(ver);
      setConflictOpen(false);
      notify(`Versi terbaru (v${ver}) berhasil dimuat.`, 'success');
    } finally {
      setIsSaving(false);
    }
  };

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    const res = await fetchServerHistory();
    setHistoryItems(res.items);
    setHistoryError(res.error);
    setHistoryLoading(false);
  }, []);

  const handleOpenHistory = () => {
    setHistoryOpen(true);
    void fetchHistory();
  };

  const handleRestoreHistoryEntry = (entry: HistoryEntry) => {
    setConfirmState({
      open: true,
      title: `Pulihkan versi v${entry.version}?`,
      message:
        'Data dari versi ini akan disimpan sebagai versi baru di server dan langsung dikirim ke semua perangkat.',
      confirmLabel: `Pulihkan v${entry.version}`,
      tone: 'primary',
      onConfirm: () => {
        setConfirmState(null);
        setHistoryOpen(false);
        const restored = normalizeContent(entry.data);
        void handleSave(true, restored);
      },
    });
  };

  const handleImportJson = useCallback(
    (rawJson: string) => {
      try {
        const parsed: unknown = JSON.parse(rawJson);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          notify('File JSON tidak valid.', 'error');
          return;
        }
        const merged = normalizeContent(parsed);
        setDraft(merged);
        notify('Cadangan JSON dimuat ke draf. Klik Simpan untuk menerbitkan.', 'success');
      } catch {
        notify('Gagal membaca file JSON. Pastikan formatnya benar.', 'error');
      }
    },
    [notify]
  );

  const handleRequestResetAll = useCallback(() => {
    setConfirmState({
      open: true,
      title: 'Reset seluruh website ke bawaan?',
      message:
        'Semua teks, warna, font, dan susunan seksi pada draf akan dikembalikan ke isi bawaan awal. Klik Simpan sesudahnya untuk menerbitkan.',
      confirmLabel: 'Reset Draf',
      tone: 'danger',
      onConfirm: () => {
        setConfirmState(null);
        setDraft(structuredClone(DEFAULT_CONTENT));
        notify('Draf dikembalikan ke bawaan awal. Klik Simpan untuk menerapkan ke publik.', 'info');
      },
    });
  }, [notify]);

  const handleUploadHelper = useCallback(
    async (
      file: File,
      folder: string,
      onProgress: (pct: number) => void,
      onSuccessUrl: (url: string) => void
    ) => {
      const result = await uploadImageToServer(file, folder, onProgress);
      if (result.error || !result.url) {
        notify(result.error ?? 'Gagal mengunggah gambar.', 'error');
        return;
      }
      onSuccessUrl(result.url);
      notify('Gambar dikompres & diunggah ke draf. Klik Simpan untuk menerbitkan.', 'success');
    },
    [notify]
  );

  // Helper mutasi draf bersih
  const updateDraft = useCallback((updater: (prev: SiteContent) => SiteContent) => {
    setDraft((prev) => updater(prev));
  }, []);

  // ============================================================================
  // RENDER SEKSI DINAMIS SESUAI URUTAN & VISIBILITAS
  // ============================================================================
  const renderSection = (sec: SectionConfig) => {
    if (!sec.visible) {
      if (!editable) return null;
      return (
        <div
          key={sec.id}
          className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 my-4"
        >
          <div className="px-4 py-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 flex items-center justify-between gap-3 text-xs text-slate-600">
            <span>
              Seksi <strong>{sec.label}</strong> sedang disembunyikan dari pengunjung.
            </span>
            <button
              type="button"
              onClick={() =>
                updateDraft((prev) => ({
                  ...prev,
                  sections: prev.sections.map((s) =>
                    s.id === sec.id ? { ...s, visible: true } : s
                  ),
                }))
              }
              className="inline-flex items-center gap-1 px-3 py-1 font-semibold text-brand-700 bg-white border border-slate-200 rounded-lg hover:bg-brand-50"
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tampilkan</span>
            </button>
          </div>
        </div>
      );
    }

    switch (sec.id) {
      case 'hero':
        return (
          <HeroSection
            key="hero"
            hero={activeContent.hero}
            leadStat={activeContent.impact.stats[0]}
            layout={activeContent.theme.heroLayout}
            editable={editable}
            onChangeHero={(patch) =>
              updateDraft((prev) => ({ ...prev, hero: { ...prev.hero, ...patch } }))
            }
            onUploadHeroImage={(file, folder, cb) =>
              handleUploadHelper(file, folder, cb, (url) =>
                updateDraft((prev) => ({ ...prev, hero: { ...prev.hero, imageUrl: url } }))
              )
            }
            onOpenHeroLinksEditor={() =>
              setFieldEditor({ type: 'heroLinks', hero: draft.hero })
            }
          />
        );

      case 'tentang':
        return (
          <AboutSection
            key="tentang"
            about={activeContent.about}
            editable={editable}
            onChangeAbout={(patch) =>
              updateDraft((prev) => ({ ...prev, about: { ...prev.about, ...patch } }))
            }
            onEditGoalDetails={(goal) => setFieldEditor({ type: 'goal', goal })}
            onUploadAboutImage={(file, folder, cb) =>
              handleUploadHelper(file, folder, cb, (url) =>
                updateDraft((prev) => ({ ...prev, about: { ...prev.about, imageUrl: url } }))
              )
            }
          />
        );

      case 'dampak':
        return (
          <ImpactSection
            key="dampak"
            impact={activeContent.impact}
            editable={editable}
            onChangeImpact={(patch) =>
              updateDraft((prev) => ({ ...prev, impact: { ...prev.impact, ...patch } }))
            }
            onEditStatDetails={(stat) => setFieldEditor({ type: 'stat', stat })}
          />
        );

      case 'donasi':
        return (
          <DonationSection
            key="donasi"
            donation={activeContent.donation}
            whatsappNumber={activeContent.social.whatsapp}
            brandName={activeContent.brand.name}
            editable={editable}
            onChangeDonation={(patch) =>
              updateDraft((prev) => ({ ...prev, donation: { ...prev.donation, ...patch } }))
            }
            onEditAccountDetails={(account) => setFieldEditor({ type: 'account', account })}
            onOpenDonationSettings={() =>
              setFieldEditor({ type: 'donationSettings', donation: draft.donation })
            }
            onUploadQris={(file, cb) =>
              handleUploadHelper(file, 'qris', cb, (url) =>
                updateDraft((prev) => ({
                  ...prev,
                  donation: { ...prev.donation, qrisUrl: url },
                }))
              )
            }
            onZoomQris={() => setQrisModalOpen(true)}
            onNotify={notify}
          />
        );

      case 'kegiatan':
        return (
          <EventsSection
            key="kegiatan"
            events={activeContent.events}
            whatsappNumber={activeContent.social.whatsapp}
            editable={editable}
            onChangeEvents={(patch) =>
              updateDraft((prev) => ({ ...prev, events: { ...prev.events, ...patch } }))
            }
            onEditEventDetails={(event) => setFieldEditor({ type: 'event', event })}
            onUploadPoster={(eventId, file, folder, cb) =>
              handleUploadHelper(file, folder, cb, (url) =>
                updateDraft((prev) => ({
                  ...prev,
                  events: {
                    ...prev.events,
                    items: prev.events.items.map((it) =>
                      it.id === eventId ? { ...it, posterUrl: url } : it
                    ),
                  },
                }))
              )
            }
          />
        );

      case 'pesan':
        return (
          <LiveChatSection
            key="pesan"
            config={activeContent.chat}
            messages={chatMessages}
            status={chatStatus}
            onlineCount={chatOnline}
            highlightedIds={highlightedMsgIds}
            isAdmin={isAdmin}
            editable={editable}
            onChangeConfig={(patch) =>
              updateDraft((prev) => ({ ...prev, chat: { ...prev.chat, ...patch } }))
            }
            onSendMessage={handleSendChatMessage}
            onDeleteMessage={handleRequestDeleteMessage}
            onRefresh={() => void chatRefreshRef.current()}
            onVisible={handleChatVisible}
          />
        );

      case 'dokumentasi':
        return (
          <GallerySection
            key="dokumentasi"
            gallery={activeContent.gallery}
            editable={editable}
            onChangeGallery={(patch) =>
              updateDraft((prev) => ({ ...prev, gallery: { ...prev.gallery, ...patch } }))
            }
            onOpenLightbox={(idx) => setLightboxIndex(idx)}
            onUploadPhoto={(photoId, file, folder, cb) =>
              handleUploadHelper(file, folder, cb, (url) =>
                updateDraft((prev) => ({
                  ...prev,
                  gallery: {
                    ...prev.gallery,
                    photos: prev.gallery.photos.map((p) =>
                      p.id === photoId ? { ...p, url } : p
                    ),
                  },
                }))
              )
            }
            onEditVideoDetails={(video) => setFieldEditor({ type: 'video', video })}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-slate-900 overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[90] focus:px-4 focus:py-2 focus:bg-brand-700 focus:text-white focus:rounded-lg"
      >
        Lewati ke konten utama
      </a>

      <Navbar
        brand={activeContent.brand}
        navItems={activeContent.nav}
        ctaLabel={activeContent.navCtaLabel}
        ctaTarget={activeContent.navCtaTarget}
        activeSection={activeSection}
        headerStyle={activeContent.theme.headerStyle}
        headerSticky={activeContent.theme.headerSticky}
        editable={editable}
        onUpdateBrandName={(name) =>
          updateDraft((prev) => ({ ...prev, brand: { ...prev.brand, name } }))
        }
        onUpdateCtaLabel={(navCtaLabel) =>
          updateDraft((prev) => ({ ...prev, navCtaLabel }))
        }
        onUploadLogo={(file, cb) =>
          handleUploadHelper(file, 'brand', cb, (url) =>
            updateDraft((prev) => ({ ...prev, brand: { ...prev.brand, logoUrl: url } }))
          )
        }
        onOpenNavEditor={() =>
          setFieldEditor({
            type: 'nav',
            items: draft.nav,
            ctaTarget: draft.navCtaTarget,
          })
        }
      />

      <main id="main-content" className="flex-1">
        {activeContent.sections.map((sec) => renderSection(sec))}
      </main>

      <Footer
        brand={activeContent.brand}
        footer={activeContent.footer}
        navItems={activeContent.nav}
        social={activeContent.social}
        isAdmin={isAdmin}
        editable={editable}
        showChatShortcut={
          activeContent.theme.showFloatingChat &&
          activeContent.sections.some((s) => s.id === 'pesan' && s.visible)
        }
        showFloatingWa={activeContent.theme.showFloatingWa}
        showBackToTop={activeContent.theme.showBackToTop}
        unreadChatCount={chatUnread}
        onChangeBrandTagline={(tagline) =>
          updateDraft((prev) => ({ ...prev, brand: { ...prev.brand, tagline } }))
        }
        onChangeFooter={(patch) =>
          updateDraft((prev) => ({ ...prev, footer: { ...prev.footer, ...patch } }))
        }
        onOpenSocialEditor={() =>
          setFieldEditor({ type: 'social', social: draft.social })
        }
        onOpenAdminLogin={openPinModal}
      />

      {/* Modal Publik */}
      <QrisModal
        open={qrisModalOpen}
        qrisUrl={activeContent.donation.qrisUrl}
        caption={activeContent.donation.qrisCaption}
        brandName={activeContent.brand.name}
        onClose={() => setQrisModalOpen(false)}
        onNotify={notify}
      />

      <LightboxModal
        photos={activeContent.gallery.photos}
        index={lightboxIndex}
        onChangeIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />

      <LoginModal
        open={loginOpen && !isAdmin}
        pinMode={pinMode}
        onClose={closeLoginModal}
        onSubmitPin={handleLoginPinSubmit}
        onSetupPin={handleSetupPinSubmit}
      />

      {/* Elemen Developer — HANYA dirender ke DOM setelah PIN terverifikasi di server */}
      {isAdmin && (
        <>
          <DeveloperToolbar
            adminEmail={
              storageBackend === 'supabase'
                ? 'Supabase Aktif'
                : storageBackend === 'supabase-readonly'
                  ? 'Supabase (Baca saja)'
                  : 'Server Sementara'
            }
            realtimeStatus={realtimeStatus}
            version={localVersion}
            editMode={editMode}
            isDirty={isDirty}
            isSaving={isSaving}
            previewVersion={previewEntry?.version ?? null}
            onToggleEditMode={() => setEditMode((v) => !v)}
            onOpenThemeDrawer={() => {
              setStudioTab('warna');
              setThemeDrawerOpen(true);
            }}
            onOpenContentStudio={() => {
              setStudioTab('konten');
              setThemeDrawerOpen(true);
            }}
            onOpenHistory={handleOpenHistory}
            onSave={() => void handleSave(false)}
            onDiscard={handleDiscardClick}
            onLogout={handleLogoutClick}
            onRestorePreview={() => {
              if (previewEntry) handleRestoreHistoryEntry(previewEntry);
            }}
            onCancelPreview={() => setPreviewEntry(null)}
          />

          <ThemeDrawer
            open={themeDrawerOpen}
            initialTab={studioTab}
            draft={draft}
            pinMode={pinMode === 'loading' ? 'claimed' : pinMode}
            storageBackend={storageBackend}
            missingEnv={missingEnv}
            onClose={() => setThemeDrawerOpen(false)}
            onChangeDraft={updateDraft}
            onChangeTheme={(theme) => updateDraft((prev) => ({ ...prev, theme }))}
            onChangeSections={(sections) => updateDraft((prev) => ({ ...prev, sections }))}
            onChangeMeta={(meta) => updateDraft((prev) => ({ ...prev, meta }))}
            onUploadImage={handleUploadHelper}
            onImportJson={handleImportJson}
            onRequestResetAll={handleRequestResetAll}
            onChangePin={changeDevPin}
          />

          <HistoryModal
            open={historyOpen}
            loading={historyLoading}
            error={historyError}
            items={historyItems}
            currentVersion={localVersion}
            onClose={() => setHistoryOpen(false)}
            onRefresh={() => void fetchHistory()}
            onPreview={(entry) => {
              setPreviewEntry(entry);
              setHistoryOpen(false);
              notify(`Menampilkan pratinjau versi v${entry.version}.`, 'info');
            }}
            onRestore={handleRestoreHistoryEntry}
          />

          <ConflictModal
            open={conflictOpen}
            localVersion={draftBaseVersion}
            busy={isSaving}
            onLoadLatest={() => void handleLoadLatestOnConflict()}
            onForceOverwrite={() => void handleSave(true)}
            onClose={() => setConflictOpen(false)}
          />

          <FieldEditorModal
            editor={fieldEditor}
            onClose={() => setFieldEditor(null)}
            onSaveNav={(items, ctaTarget) =>
              updateDraft((prev) => ({ ...prev, nav: items, navCtaTarget: ctaTarget }))
            }
            onSaveHeroLinks={(patch) =>
              updateDraft((prev) => ({ ...prev, hero: { ...prev.hero, ...patch } }))
            }
            onSaveGoal={(goal) =>
              updateDraft((prev) => ({
                ...prev,
                about: {
                  ...prev.about,
                  goals: prev.about.goals.map((g) => (g.id === goal.id ? goal : g)),
                },
              }))
            }
            onSaveStat={(stat) =>
              updateDraft((prev) => ({
                ...prev,
                impact: {
                  ...prev.impact,
                  stats: prev.impact.stats.map((s) => (s.id === stat.id ? stat : s)),
                },
              }))
            }
            onSaveAccount={(account) =>
              updateDraft((prev) => ({
                ...prev,
                donation: {
                  ...prev.donation,
                  accounts: prev.donation.accounts.map((a) =>
                    a.id === account.id ? account : a
                  ),
                },
              }))
            }
            onSaveDonationSettings={(patch) =>
              updateDraft((prev) => ({
                ...prev,
                donation: { ...prev.donation, ...patch },
              }))
            }
            onSaveEvent={(event) =>
              updateDraft((prev) => ({
                ...prev,
                events: {
                  ...prev.events,
                  items: prev.events.items.map((it) => (it.id === event.id ? event : it)),
                },
              }))
            }
            onSaveVideo={(video) =>
              updateDraft((prev) => ({
                ...prev,
                gallery: {
                  ...prev.gallery,
                  videos: prev.gallery.videos.map((v) => (v.id === video.id ? video : v)),
                },
              }))
            }
            onSaveSocial={(social) => updateDraft((prev) => ({ ...prev, social }))}
          />

          <ConfirmModal
            open={Boolean(confirmState?.open)}
            title={confirmState?.title ?? ''}
            message={confirmState?.message ?? ''}
            confirmLabel={confirmState?.confirmLabel}
            tone={confirmState?.tone}
            onConfirm={() => confirmState?.onConfirm()}
            onCancel={() => setConfirmState(null)}
          />
        </>
      )}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
