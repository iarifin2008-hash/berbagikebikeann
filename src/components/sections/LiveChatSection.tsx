import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Loader2, MessageCircleHeart, RefreshCw, Send, Trash2 } from 'lucide-react';
import type { ChatCategory, ChatConfig, CommunityMessage } from '../../types/content';
import type { ChatConnectionStatus } from '../../lib/chatClient';
import { formatDateTimeId } from '../../lib/security';
import { EditableText } from '../EditableText';
import { FadeIn } from '../FadeIn';

interface LiveChatSectionProps {
  config: ChatConfig;
  messages: CommunityMessage[];
  status: ChatConnectionStatus;
  onlineCount: number;
  highlightedIds: Set<string>;
  isAdmin: boolean;
  editable: boolean;
  onChangeConfig: (patch: Partial<ChatConfig>) => void;
  onSendMessage: (payload: {
    sender: string;
    city: string;
    category: ChatCategory;
    body: string;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  onDeleteMessage: (message: CommunityMessage) => void;
  onRefresh: () => void;
  onVisible: () => void;
}

const CATEGORIES: ChatCategory[] = [
  'Titip Salam',
  'Doa & Dukungan',
  'Sapa Relawan',
  'Tanya Donasi',
];

const SENDER_STORAGE_KEY = 'bk_chat_sender_v1';
const CITY_STORAGE_KEY = 'bk_chat_city_v1';

function getAvatarLetter(name: string): string {
  const clean = name.trim();
  if (!clean) return 'S';
  return clean[0].toUpperCase();
}

/**
 * Format waktu ramah persis seperti referensi:
 * "Baru saja", "Hari ini, 08:15", "Kemarin, 19:40", atau tanggal singkat id-ID.
 */
function formatWallTimestamp(iso: string, nowMs: number): string {
  const d = new Date(iso);
  const ts = d.getTime();
  if (Number.isNaN(ts)) return '';

  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 120) return 'Baru saja';

  const timeStr = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
    .format(d)
    .replace('.', ':');

  const nowDate = new Date(nowMs);
  const startOfToday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
  const startOfMsg = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfMsg) / 86_400_000);

  if (diffDays === 0) return `Hari ini, ${timeStr}`;
  if (diffDays === 1) return `Kemarin, ${timeStr}`;
  return formatDateTimeId(iso);
}

export function LiveChatSection({
  config,
  messages,
  status,
  onlineCount,
  highlightedIds,
  isAdmin,
  editable,
  onChangeConfig,
  onSendMessage,
  onDeleteMessage,
  onRefresh,
  onVisible,
}: LiveChatSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);

  const [sender, setSender] = useState<string>(() => {
    try {
      return window.localStorage.getItem(SENDER_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [city, setCity] = useState<string>(() => {
    try {
      return window.localStorage.getItem(CITY_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [category, setCategory] = useState<ChatCategory>('Titip Salam');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | ChatCategory>('all');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showJumpTop, setShowJumpTop] = useState(false);
  const prevTopIdRef = useRef<string | null>(messages[0]?.id ?? null);

  // Perbarui label waktu ("Baru saja" -> "Hari ini, HH:MM") setiap 30 detik
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Reset penghitung pesan belum dibaca saat pengunjung melihat seksi ini
  useEffect(() => {
    const node = sectionRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onVisible();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [onVisible]);

  // Tampilkan tombol lompat ke atas saat pesan baru datang ketika user sedang scroll di bawah
  useEffect(() => {
    const newestId = messages[0]?.id ?? null;
    if (newestId && prevTopIdRef.current && newestId !== prevTopIdRef.current) {
      const feedEl = feedRef.current;
      if (feedEl && feedEl.scrollTop > 80) {
        setShowJumpTop(true);
      }
    }
    prevTopIdRef.current = newestId;
  }, [messages]);

  const filteredMessages = useMemo(() => {
    if (filter === 'all') return messages;
    return messages.filter((m) => m.category === filter);
  }, [messages, filter]);

  const submitMessage = async () => {
    setFormError(null);
    const trimmedSender = sender.trim();
    const trimmedCity = city.trim();
    const trimmedBody = body.trim();
    if (!trimmedSender) {
      setFormError('Silakan isi nama Anda (atau klik "Hamba Allah").');
      return;
    }
    if (!trimmedBody) {
      setFormError('Silakan tuliskan doa, saran, atau kata semangat terlebih dahulu.');
      return;
    }

    setSending(true);
    try {
      const res = await onSendMessage({
        sender: trimmedSender,
        city: trimmedCity,
        category,
        body: trimmedBody,
      });
      if (res.ok) {
        try {
          window.localStorage.setItem(SENDER_STORAGE_KEY, trimmedSender);
          window.localStorage.setItem(CITY_STORAGE_KEY, trimmedCity);
        } catch {
          // Abaikan jika penyimpanan dibatasi
        }
        setBody('');
        setFilter('all');
        feedRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        setShowJumpTop(false);
      } else {
        setFormError(res.error);
      }
    } finally {
      setSending(false);
    }
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitMessage();
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !sending) {
      e.preventDefault();
      void submitMessage();
    }
  };

  const statusInfo =
    status === 'connected'
      ? { dot: 'bg-emerald-500', label: 'Live tersambung' }
      : status === 'connecting'
        ? { dot: 'bg-amber-400', label: 'Menyambung...' }
        : { dot: 'bg-rose-400', label: 'Terputus' };

  return (
    <section
      id="pesan"
      ref={sectionRef}
      className="py-20 sm:py-28 bg-canvas border-t border-slate-100"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Kolom Kiri (5): Judul Tebal + Subtitle + Kartu Form Putih Bersih */}
          <FadeIn className="lg:col-span-5">
            <EditableText
              as="p"
              value={config.kicker}
              dataPath="chat.kicker"
              editable={editable}
              onChange={(kicker) => onChangeConfig({ kicker })}
              className="text-xs sm:text-[13px] font-extrabold tracking-wider uppercase text-brand-700 mb-3"
            />
            <EditableText
              as="h2"
              value={config.title}
              dataPath="chat.title"
              editable={editable}
              onChange={(title) => onChangeConfig({ title })}
              className="text-3xl sm:text-[2.5rem] font-extrabold tracking-tight text-ink leading-[1.12] [text-wrap:balance]"
            />
            <EditableText
              as="p"
              value={config.subtitle}
              dataPath="chat.subtitle"
              editable={editable}
              multiline
              onChange={(subtitle) => onChangeConfig({ subtitle })}
              className="mt-4 text-sm sm:text-base text-slate-600 leading-relaxed"
            />

            <form
              onSubmit={handleFormSubmit}
              className="mt-7 p-6 sm:p-7 bk-card bk-card-elevated space-y-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="chat-sender" className="text-xs sm:text-sm font-bold text-ink">
                    Nama Anda <span className="text-brand-700">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setSender('Hamba Allah')}
                    className="text-xs font-semibold text-brand-700 hover:underline cursor-pointer"
                  >
                    Hamba Allah
                  </button>
                </div>
                <input
                  id="chat-sender"
                  type="text"
                  maxLength={40}
                  value={sender}
                  onChange={(e) => setSender(e.target.value)}
                  disabled={sending}
                  placeholder="Contoh: Rahmat / Hamba Allah"
                  className="w-full px-4 py-3 text-sm bg-white border border-slate-200 focus:border-brand-500 rounded-xl focus:outline-none transition-colors placeholder:text-slate-400 disabled:opacity-60"
                />
              </div>

              <div>
                <label htmlFor="chat-city" className="block text-xs sm:text-sm font-bold text-ink mb-1.5">
                  Kota / Wilayah Domisili
                </label>
                <input
                  id="chat-city"
                  type="text"
                  maxLength={40}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  disabled={sending}
                  placeholder="Contoh: Jakarta / Surabaya / Bandung"
                  className="w-full px-4 py-3 text-sm bg-white border border-slate-200 focus:border-brand-500 rounded-xl focus:outline-none transition-colors placeholder:text-slate-400 disabled:opacity-60"
                />
              </div>

              <div>
                <span className="block text-xs sm:text-sm font-bold text-ink mb-1.5">
                  Topik Pesan
                </span>
                <div
                  role="group"
                  aria-label="Pilih topik pesan"
                  className="grid grid-cols-2 gap-1.5"
                >
                  {CATEGORIES.map((cat) => {
                    const active = category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        disabled={sending}
                        className={`px-2.5 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap truncate ${
                          active
                            ? 'bg-brand-700 text-white'
                            : 'bg-brand-50 text-slate-700 hover:bg-brand-100'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="chat-body" className="text-xs sm:text-sm font-bold text-ink">
                    Pesan Semangat / Doa Kebaikan <span className="text-brand-700">*</span>
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">{body.length}/400</span>
                </div>
                <textarea
                  id="chat-body"
                  rows={4}
                  maxLength={400}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={handleTextareaKeyDown}
                  disabled={sending}
                  placeholder={config.placeholder}
                  className="w-full px-4 py-3 text-sm bg-white border border-slate-200 focus:border-brand-500 rounded-xl focus:outline-none leading-relaxed placeholder:text-slate-400 transition-colors disabled:opacity-60"
                />
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg"
                >
                  {formError}
                </p>
              )}

              <button
                type="submit"
                disabled={sending || !sender.trim() || !body.trim()}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-bold text-white bk-btn-gradient rounded-xl disabled:opacity-50 disabled:shadow-none"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{sending ? 'Mengirim Pesan...' : 'Kirim Pesan Sekarang'}</span>
              </button>

              <EditableText
                as="p"
                value={config.helperNote}
                dataPath="chat.helperNote"
                editable={editable}
                multiline
                onChange={(helperNote) => onChangeConfig({ helperNote })}
                className="text-[11px] text-slate-500 leading-relaxed text-center"
              />
            </form>
          </FadeIn>

          {/* Kolom Kanan (7): Tumpukan Kartu Pesan Putih Individual (Real-Time) */}
          <FadeIn delayMs={80} className="lg:col-span-7">
            {/* Bar Status Live + Filter Ringkas */}
            <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dot}`}
                    aria-hidden="true"
                  />
                  <span>{statusInfo.label}</span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="tabular-nums">{Math.max(1, onlineCount)} aktif</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span className="tabular-nums">{messages.length} pesan</span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto">
                <div
                  role="tablist"
                  aria-label="Filter topik pesan"
                  className="inline-flex items-center gap-0.5 p-0.5 bg-white border border-sky-100 rounded-lg"
                >
                  {(['all', ...CATEGORIES] as const).map((opt) => {
                    const active = filter === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setFilter(opt)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-brand-700 text-white'
                            : 'text-slate-600 hover:text-ink'
                        }`}
                      >
                        {opt === 'all' ? 'Semua' : opt}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onRefresh}
                  aria-label="Segarkan dinding pesan"
                  title="Segarkan"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-sky-100 text-slate-500 hover:text-brand-700 hover:bg-brand-50 transition-colors shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {showJumpTop && (
              <div className="mb-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    feedRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                    setShowJumpTop(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-brand-700 text-white text-xs font-semibold shadow-md hover:bg-slate-900 transition-colors"
                >
                  <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pesan baru masuk — lihat di atas</span>
                </button>
              </div>
            )}

            {/* Stack Kartu Pesan Putih */}
            <div
              ref={feedRef}
              onScroll={() => {
                if (feedRef.current && feedRef.current.scrollTop < 40 && showJumpTop) {
                  setShowJumpTop(false);
                }
              }}
              aria-live="polite"
              className="bk-scroll max-h-[600px] overflow-y-auto space-y-4 pr-1 pb-2"
            >
              {filteredMessages.length > 0 ? (
                filteredMessages.map((msg) => {
                  const isFresh = highlightedIds.has(msg.id);
                  const subLine = msg.city ? msg.city : msg.category;
                  return (
                    <article
                      key={msg.id}
                      className={`rounded-2xl p-5 sm:p-6 border transition-all duration-700 ${
                        isFresh
                          ? 'bg-brand-50/90 border-brand-300 shadow-[0_10px_28px_-14px_rgba(0,115,255,0.28)]'
                          : 'bg-white border-sky-100/95 shadow-[0_8px_28px_-18px_rgba(11,19,36,0.12)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            aria-hidden="true"
                            className="w-10 h-10 rounded-full bg-brand-100 text-brand-700 font-extrabold text-sm flex items-center justify-center shrink-0"
                          >
                            {getAvatarLetter(msg.sender)}
                          </span>
                          <div className="min-w-0">
                            <h3 className="text-sm sm:text-[15px] font-extrabold text-ink leading-tight truncate">
                              {msg.sender}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              {subLine}
                              {msg.city && msg.category ? ` · ${msg.category}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <time
                            dateTime={msg.created_at}
                            title={formatDateTimeId(msg.created_at)}
                            className="text-xs text-slate-400 tabular-nums whitespace-nowrap"
                          >
                            {formatWallTimestamp(msg.created_at, nowMs)}
                          </time>

                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onDeleteMessage(msg)}
                              aria-label={`Hapus pesan dari ${msg.sender}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="mt-4 text-sm sm:text-[15px] text-slate-700 leading-relaxed whitespace-pre-line break-words">
                        &ldquo;{msg.body}&rdquo;
                      </p>
                    </article>
                  );
                })
              ) : (
                <div className="rounded-3xl bg-white border border-sky-100 shadow-[0_8px_28px_-18px_rgba(11,19,36,0.08)] px-6 py-16 flex flex-col items-center justify-center text-center gap-3">
                  <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-50 text-brand-700">
                    <MessageCircleHeart className="w-6 h-6" aria-hidden="true" />
                  </span>
                  {filter === 'all' ? (
                    <EditableText
                      as="p"
                      value={config.emptyText}
                      dataPath="chat.emptyText"
                      editable={editable}
                      multiline
                      onChange={(emptyText) => onChangeConfig({ emptyText })}
                      className="text-sm text-slate-500 max-w-sm leading-relaxed"
                    />
                  ) : (
                    <div>
                      <p className="text-sm text-slate-500">
                        Belum ada pesan untuk topik <strong className="text-ink">{filter}</strong>.
                      </p>
                      <button
                        type="button"
                        onClick={() => setFilter('all')}
                        className="mt-2 text-xs font-bold text-brand-700 hover:underline"
                      >
                        Tampilkan semua pesan
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </FadeIn>
        </div>
      </div>
    </section>
  );
}
