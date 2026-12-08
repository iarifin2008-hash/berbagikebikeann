import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import type {
  BankAccount,
  DonationConfig,
  EventItem,
  EventStatus,
  GoalItem,
  HeroConfig,
  IconKey,
  NavItem,
  SocialConfig,
  SocialLink,
  StatItem,
  VideoItem,
} from '../../types/content';
import {
  createItemId,
  extractYouTubeId,
  sanitizeHref,
  sanitizeWhatsAppNumber,
} from '../../lib/security';
import { ICON_OPTIONS } from '../Icons';

export type FieldEditorState =
  | null
  | { type: 'nav'; items: NavItem[]; ctaTarget: string }
  | { type: 'heroLinks'; hero: HeroConfig }
  | { type: 'goal'; goal: GoalItem }
  | { type: 'stat'; stat: StatItem }
  | { type: 'account'; account: BankAccount }
  | { type: 'donationSettings'; donation: DonationConfig }
  | { type: 'event'; event: EventItem }
  | { type: 'video'; video: VideoItem }
  | { type: 'social'; social: SocialConfig };

interface FieldEditorModalProps {
  editor: FieldEditorState;
  onClose: () => void;
  onSaveNav: (items: NavItem[], ctaTarget: string) => void;
  onSaveHeroLinks: (patch: Partial<HeroConfig>) => void;
  onSaveGoal: (goal: GoalItem) => void;
  onSaveStat: (stat: StatItem) => void;
  onSaveAccount: (account: BankAccount) => void;
  onSaveDonationSettings: (patch: Partial<DonationConfig>) => void;
  onSaveEvent: (event: EventItem) => void;
  onSaveVideo: (video: VideoItem) => void;
  onSaveSocial: (social: SocialConfig) => void;
}

export function FieldEditorModal({
  editor,
  onClose,
  onSaveNav,
  onSaveHeroLinks,
  onSaveGoal,
  onSaveStat,
  onSaveAccount,
  onSaveDonationSettings,
  onSaveEvent,
  onSaveVideo,
  onSaveSocial,
}: FieldEditorModalProps) {
  const [error, setError] = useState<string | null>(null);

  // State form lokal disesuaikan dengan tipe editor aktif
  const [navList, setNavList] = useState<NavItem[]>([]);
  const [navCtaTarget, setNavCtaTarget] = useState('#donasi');

  const [heroPrimaryTarget, setHeroPrimaryTarget] = useState('#donasi');
  const [heroSecondaryTarget, setHeroSecondaryTarget] = useState('#kegiatan');
  const [heroAlt, setHeroAlt] = useState('');

  const [goalIcon, setGoalIcon] = useState<IconKey>('heart');

  const [statValue, setStatValue] = useState('0');
  const [statSuffix, setStatSuffix] = useState('');
  const [statIcon, setStatIcon] = useState<IconKey>('utensils');
  const [statLabel, setStatLabel] = useState('');
  const [statDescription, setStatDescription] = useState('');

  const [accBank, setAccBank] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [accHolder, setAccHolder] = useState('');

  const [pricePerPortion, setPricePerPortion] = useState('15000');
  const [quickAmountsText, setQuickAmountsText] = useState('15000, 30000, 75000, 150000, 300000');
  const [waTemplate, setWaTemplate] = useState('');

  const [evtStatus, setEvtStatus] = useState<EventStatus>('Segera');
  const [evtDate, setEvtDate] = useState('');
  const [evtLocation, setEvtLocation] = useState('');
  const [evtMeeting, setEvtMeeting] = useState('');
  const [evtCtaText, setEvtCtaText] = useState('');
  const [evtCtaUrl, setEvtCtaUrl] = useState('');

  const [vidInput, setVidInput] = useState('');
  const [vidTitle, setVidTitle] = useState('');

  const [socIg, setSocIg] = useState('');
  const [socTiktok, setSocTiktok] = useState('');
  const [socWa, setSocWa] = useState('');
  const [socExtra, setSocExtra] = useState<SocialLink[]>([]);

  useEffect(() => {
    setError(null);
    if (!editor) return;
    switch (editor.type) {
      case 'nav':
        setNavList(structuredClone(editor.items));
        setNavCtaTarget(editor.ctaTarget);
        break;
      case 'heroLinks':
        setHeroPrimaryTarget(editor.hero.primaryCtaTarget);
        setHeroSecondaryTarget(editor.hero.secondaryCtaTarget);
        setHeroAlt(editor.hero.imageAlt);
        break;
      case 'goal':
        setGoalIcon(editor.goal.icon);
        break;
      case 'stat':
        setStatValue(String(editor.stat.value));
        setStatSuffix(editor.stat.suffix);
        setStatIcon(editor.stat.icon);
        setStatLabel(editor.stat.label);
        setStatDescription(editor.stat.description || '');
        break;
      case 'account':
        setAccBank(editor.account.bank);
        setAccNumber(editor.account.number);
        setAccHolder(editor.account.holder);
        break;
      case 'donationSettings':
        setPricePerPortion(String(editor.donation.pricePerPortion));
        setQuickAmountsText(editor.donation.quickAmounts.join(', '));
        setWaTemplate(editor.donation.whatsappTemplate);
        break;
      case 'event':
        setEvtStatus(editor.event.status);
        setEvtDate(editor.event.date);
        setEvtLocation(editor.event.location);
        setEvtMeeting(editor.event.meetingPoint);
        setEvtCtaText(editor.event.ctaText);
        setEvtCtaUrl(editor.event.ctaUrl);
        break;
      case 'video':
        setVidInput(editor.video.youtubeId);
        setVidTitle(editor.video.title);
        break;
      case 'social':
        setSocIg(editor.social.instagram);
        setSocTiktok(editor.social.tiktok);
        setSocWa(editor.social.whatsapp);
        setSocExtra(structuredClone(editor.social.extra));
        break;
    }
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editor, onClose]);

  if (!editor) return null;

  const isUrlAcceptable = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed) return true;
    return sanitizeHref(trimmed, '__INVALID__') !== '__INVALID__';
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    switch (editor.type) {
      case 'nav': {
        for (const item of navList) {
          if (!item.label.trim()) {
            setError('Setiap item menu harus memiliki label.');
            return;
          }
          if (!isUrlAcceptable(item.target)) {
            setError(`Target menu "${item.label}" harus berupa #seksi atau tautan https:// yang valid.`);
            return;
          }
        }
        if (!isUrlAcceptable(navCtaTarget)) {
          setError('Target tombol utama harus berupa #seksi atau tautan https://.');
          return;
        }
        onSaveNav(
          navList.map((n) => ({ ...n, label: n.label.trim(), target: sanitizeHref(n.target, '#hero') })),
          sanitizeHref(navCtaTarget, '#donasi')
        );
        onClose();
        break;
      }

      case 'heroLinks': {
        if (!isUrlAcceptable(heroPrimaryTarget) || !isUrlAcceptable(heroSecondaryTarget)) {
          setError('Tautan CTA harus berupa #seksi, https://, mailto:, atau wa.me.');
          return;
        }
        onSaveHeroLinks({
          primaryCtaTarget: sanitizeHref(heroPrimaryTarget, '#donasi'),
          secondaryCtaTarget: sanitizeHref(heroSecondaryTarget, '#kegiatan'),
          imageAlt: heroAlt.trim() || 'Dokumentasi Berbagi Kebikean',
        });
        onClose();
        break;
      }

      case 'goal': {
        onSaveGoal({ ...editor.goal, icon: goalIcon });
        onClose();
        break;
      }

      case 'stat': {
        const parsed = Number(statValue.replace(/\D/g, ''));
        if (!Number.isFinite(parsed) || parsed < 0) {
          setError('Angka statistik harus berupa bilangan bulat positif.');
          return;
        }
        onSaveStat({
          ...editor.stat,
          value: parsed,
          suffix: statSuffix,
          icon: statIcon,
          label: statLabel.trim() || editor.stat.label,
          description: statDescription.trim(),
        });
        onClose();
        break;
      }

      case 'account': {
        if (!accBank.trim() || !accNumber.trim() || !accHolder.trim()) {
          setError('Nama bank, nomor rekening, dan atas nama wajib diisi.');
          return;
        }
        if (!/^[0-9\s-]+$/.test(accNumber.trim())) {
          setError('Nomor rekening hanya boleh berisi angka, spasi, atau tanda hubung.');
          return;
        }
        onSaveAccount({
          ...editor.account,
          bank: accBank.trim(),
          number: accNumber.trim(),
          holder: accHolder.trim(),
        });
        onClose();
        break;
      }

      case 'donationSettings': {
        const price = Number(pricePerPortion.replace(/\D/g, ''));
        if (!Number.isFinite(price) || price < 1000) {
          setError('Harga per porsi minimal Rp 1.000.');
          return;
        }
        const amounts = quickAmountsText
          .split(',')
          .map((s) => Number(s.replace(/\D/g, '')))
          .filter((n) => Number.isFinite(n) && n >= 1000);
        if (amounts.length === 0) {
          setError('Masukkan minimal 1 pilihan nominal cepat (pisahkan dengan koma).');
          return;
        }
        onSaveDonationSettings({
          pricePerPortion: price,
          quickAmounts: Array.from(new Set(amounts)).sort((a, b) => a - b),
          whatsappTemplate: waTemplate.trim() || editor.donation.whatsappTemplate,
        });
        onClose();
        break;
      }

      case 'event': {
        if (!evtDate.trim() || !evtLocation.trim()) {
          setError('Tanggal dan rute/lokasi agenda wajib diisi.');
          return;
        }
        if (!isUrlAcceptable(evtCtaUrl)) {
          setError('Tautan tombol agenda harus berupa #seksi, https://, atau wa.me.');
          return;
        }
        onSaveEvent({
          ...editor.event,
          status: evtStatus,
          date: evtDate.trim(),
          location: evtLocation.trim(),
          meetingPoint: evtMeeting.trim(),
          ctaText: evtCtaText.trim() || 'Daftar Relawan',
          ctaUrl: sanitizeHref(evtCtaUrl, '#donasi'),
        });
        onClose();
        break;
      }

      case 'video': {
        const extracted = extractYouTubeId(vidInput);
        if (!extracted) {
          setError('ID atau tautan YouTube tidak valid. Contoh ID: dQw4w9WgXcQ (11 karakter).');
          return;
        }
        onSaveVideo({
          ...editor.video,
          youtubeId: extracted,
          title: vidTitle.trim() || 'Video Dokumentasi',
        });
        onClose();
        break;
      }

      case 'social': {
        if (socIg.trim() && !isUrlAcceptable(socIg)) {
          setError('URL Instagram harus diawali https://');
          return;
        }
        if (socTiktok.trim() && !isUrlAcceptable(socTiktok)) {
          setError('URL TikTok harus diawali https://');
          return;
        }
        for (const item of socExtra) {
          if (!item.label.trim() || !item.url.trim() || !isUrlAcceptable(item.url)) {
            setError(`Tautan tambahan "${item.label || 'Tanpa nama'}" harus memiliki label dan URL https:// / mailto: valid.`);
            return;
          }
        }
        onSaveSocial({
          instagram: socIg.trim() ? sanitizeHref(socIg, '') : '',
          tiktok: socTiktok.trim() ? sanitizeHref(socTiktok, '') : '',
          whatsapp: sanitizeWhatsAppNumber(socWa),
          extra: socExtra.map((x) => ({
            ...x,
            label: x.label.trim(),
            url: sanitizeHref(x.url, '#'),
          })),
        });
        onClose();
        break;
      }
    }
  };

  const modalTitle: Record<Exclude<FieldEditorState, null>['type'], string> = {
    nav: 'Kelola Menu Navigasi',
    heroLinks: 'Tautan CTA & Alt Gambar Hero',
    goal: 'Pilih Ikon Kartu Tujuan',
    stat: 'Atur Detail Statistik',
    account: 'Atur Rekening Donasi',
    donationSettings: 'Pengaturan Donasi & WhatsApp',
    event: 'Atur Detail Agenda',
    video: 'Atur Video YouTube',
    social: 'Atur Media Sosial',
  };

  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs" onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg bg-white bk-card shadow-2xl border border-slate-200 flex flex-col max-h-[85vh]"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{modalTitle[editor.type]}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4 text-sm">
          {editor.type === 'nav' && (
            <>
              <div className="space-y-2.5">
                {navList.map((item, idx) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.label}
                      placeholder="Label"
                      onChange={(e) =>
                        setNavList((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                        )
                      }
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                    />
                    <input
                      type="text"
                      value={item.target}
                      placeholder="#seksi"
                      onChange={(e) =>
                        setNavList((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, target: e.target.value } : x))
                        )
                      }
                      className="w-32 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setNavList((prev) => {
                          const c = [...prev];
                          [c[idx - 1], c[idx]] = [c[idx], c[idx - 1]];
                          return c;
                        })
                      }
                      className="p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 rounded"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === navList.length - 1}
                      onClick={() =>
                        setNavList((prev) => {
                          const c = [...prev];
                          [c[idx + 1], c[idx]] = [c[idx], c[idx + 1]];
                          return c;
                        })
                      }
                      className="p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 rounded"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setNavList((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setNavList((prev) => [
                    ...prev,
                    { id: createItemId('nav'), label: 'Menu Baru', target: '#tentang' },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah menu</span>
              </button>
              <div className="pt-3 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Target Tombol CTA Navbar
                </label>
                <input
                  type="text"
                  value={navCtaTarget}
                  onChange={(e) => setNavCtaTarget(e.target.value)}
                  placeholder="#donasi"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                />
              </div>
            </>
          )}

          {editor.type === 'heroLinks' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Tombol Utama</label>
                <input
                  type="text"
                  value={heroPrimaryTarget}
                  onChange={(e) => setHeroPrimaryTarget(e.target.value)}
                  placeholder="#donasi atau https://..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target Tombol Sekunder</label>
                <input
                  type="text"
                  value={heroSecondaryTarget}
                  onChange={(e) => setHeroSecondaryTarget(e.target.value)}
                  placeholder="#kegiatan atau https://..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Teks Alt Gambar (Aksesibilitas)</label>
                <input
                  type="text"
                  value={heroAlt}
                  onChange={(e) => setHeroAlt(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </>
          )}

          {editor.type === 'goal' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">Ikon</label>
              <select
                value={goalIcon}
                onChange={(e) => setGoalIcon(e.target.value as IconKey)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
              >
                {ICON_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {editor.type === 'stat' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Label Statistik</label>
                <input
                  type="text"
                  value={statLabel}
                  onChange={(e) => setStatLabel(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Deskripsi Singkat</label>
                <input
                  type="text"
                  value={statDescription}
                  onChange={(e) => setStatDescription(e.target.value)}
                  placeholder="Contoh: Menu bergizi & higienis siap santap"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Angka (numerik)</label>
                  <input
                    type="number"
                    min={0}
                    value={statValue}
                    onChange={(e) => setStatValue(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Sufiks (+, x, km)</label>
                  <input
                    type="text"
                    value={statSuffix}
                    onChange={(e) => setStatSuffix(e.target.value)}
                    placeholder="+"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Ikon</label>
                <select
                  value={statIcon}
                  onChange={(e) => setStatIcon(e.target.value as IconKey)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                >
                  {ICON_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {editor.type === 'account' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Bank / E-Wallet</label>
                <input
                  type="text"
                  value={accBank}
                  onChange={(e) => setAccBank(e.target.value)}
                  placeholder="Bank BCA"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nomor Rekening (boleh pakai spasi untuk keterbacaan)
                </label>
                <input
                  type="text"
                  value={accNumber}
                  onChange={(e) => setAccNumber(e.target.value)}
                  placeholder="1234 5678 90"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm tabular-nums font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Saat pengunjung menekan "Salin", spasi otomatis dihapus.
                </p>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Atas Nama</label>
                <input
                  type="text"
                  value={accHolder}
                  onChange={(e) => setAccHolder(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
            </>
          )}

          {editor.type === 'donationSettings' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Harga per 1 Porsi (Rp)</label>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={pricePerPortion}
                  onChange={(e) => setPricePerPortion(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Pilihan Nominal Cepat (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={quickAmountsText}
                  onChange={(e) => setQuickAmountsText(e.target.value)}
                  placeholder="15000, 30000, 75000, 150000, 300000"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Template Pesan Konfirmasi WhatsApp
                </label>
                <textarea
                  rows={4}
                  value={waTemplate}
                  onChange={(e) => setWaTemplate(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm resize-none"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Gunakan <code className="bg-slate-100 px-1 rounded">{'{nominal}'}</code> dan{' '}
                  <code className="bg-slate-100 px-1 rounded">{'{porsi}'}</code> untuk sisipan otomatis.
                </p>
              </div>
            </>
          )}

          {editor.type === 'event' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Status Agenda</label>
                <select
                  value={evtStatus}
                  onChange={(e) => setEvtStatus(e.target.value as EventStatus)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="Segera">Segera</option>
                  <option value="Berlangsung">Berlangsung</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal &amp; Jam</label>
                <input
                  type="text"
                  value={evtDate}
                  onChange={(e) => setEvtDate(e.target.value)}
                  placeholder="Minggu, 13 Desember 2026 · 05.30 WIB"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Rute / Lokasi</label>
                <input
                  type="text"
                  value={evtLocation}
                  onChange={(e) => setEvtLocation(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Titik Kumpul</label>
                <input
                  type="text"
                  value={evtMeeting}
                  onChange={(e) => setEvtMeeting(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Teks Tombol</label>
                  <input
                    type="text"
                    value={evtCtaText}
                    onChange={(e) => setEvtCtaText(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tautan Tombol</label>
                  <input
                    type="text"
                    value={evtCtaUrl}
                    onChange={(e) => setEvtCtaUrl(e.target.value)}
                    placeholder="https://wa.me/..."
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
              </div>
            </>
          )}

          {editor.type === 'video' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Judul Video</label>
                <input
                  type="text"
                  value={vidTitle}
                  onChange={(e) => setVidTitle(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ID Video YouTube (atau tempel tautan YouTube)
                </label>
                <input
                  type="text"
                  value={vidInput}
                  onChange={(e) => setVidInput(e.target.value)}
                  placeholder="Contoh: dQw4w9WgXcQ atau https://youtu.be/..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Demi keamanan, sistem hanya menyimpan ID YouTube 11 karakter yang valid (tanpa autoplay).
                </p>
              </div>
            </>
          )}

          {editor.type === 'social' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nomor WhatsApp Admin (format 62...)</label>
                <input
                  type="text"
                  value={socWa}
                  onChange={(e) => setSocWa(e.target.value)}
                  placeholder="6288216419059"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">URL Instagram</label>
                <input
                  type="url"
                  value={socIg}
                  onChange={(e) => setSocIg(e.target.value)}
                  placeholder="https://instagram.com/berbagikebikean"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">URL TikTok</label>
                <input
                  type="url"
                  value={socTiktok}
                  onChange={(e) => setSocTiktok(e.target.value)}
                  placeholder="https://tiktok.com/@berbagikebikean"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
              </div>

              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700">Tautan Tambahan</span>
                  <button
                    type="button"
                    onClick={() =>
                      setSocExtra((prev) => [
                        ...prev,
                        { id: createItemId('soc'), label: 'YouTube', url: 'https://', icon: 'youtube' },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Tambah</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {socExtra.map((link, idx) => (
                    <div key={link.id} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        type="text"
                        value={link.label}
                        placeholder="Label"
                        onChange={(e) =>
                          setSocExtra((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                          )
                        }
                        className="col-span-3 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs"
                      />
                      <input
                        type="text"
                        value={link.url}
                        placeholder="https://..."
                        onChange={(e) =>
                          setSocExtra((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, url: e.target.value } : x))
                          )
                        }
                        className="col-span-5 px-2 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs"
                      />
                      <select
                        value={link.icon}
                        onChange={(e) =>
                          setSocExtra((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, icon: e.target.value as IconKey } : x))
                          )
                        }
                        className="col-span-3 px-1.5 py-1.5 bg-slate-50 border border-slate-200 rounded text-xs"
                      >
                        {ICON_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setSocExtra((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 p-1 text-rose-500 hover:bg-rose-50 rounded flex justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 bk-btn"
          >
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 text-sm font-semibold text-white bg-brand-700 hover:bg-slate-900 bk-btn"
          >
            Terapkan ke Draf
          </button>
        </div>
      </form>
    </div>
  );
}
