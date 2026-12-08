import { useEffect, useId, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  ImagePlus,
  KeyRound,
  Layers,
  Loader2,
  Palette,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type {
  ButtonStyleOption,
  CardShadowOption,
  DensityOption,
  FontOption,
  FontScaleOption,
  HeaderStyleOption,
  HeroLayoutOption,
  MetaConfig,
  RadiusOption,
  SectionConfig,
  SiteContent,
  ThemeConfig,
} from '../../types/content';
import { DEFAULT_THEME, THEME_PRESETS } from '../../content/defaultContent';
import { isValidHex } from '../../lib/security';
import type { DevPinMode, StorageBackend } from '../../lib/devApi';
import { ContentStudioTab } from './ContentStudioTab';

export type StudioTabId = 'warna' | 'seksi' | 'konten' | 'seo' | 'keamanan';

interface ThemeDrawerProps {
  open: boolean;
  initialTab?: StudioTabId;
  draft: SiteContent;
  pinMode: DevPinMode;
  storageBackend: StorageBackend;
  missingEnv: string[];
  onClose: () => void;
  onChangeDraft: (updater: (prev: SiteContent) => SiteContent) => void;
  onChangeTheme: (next: ThemeConfig) => void;
  onChangeSections: (next: SectionConfig[]) => void;
  onChangeMeta: (next: MetaConfig) => void;
  onUploadImage: (
    file: File,
    folder: string,
    onProgress: (pct: number) => void,
    onSuccessUrl: (url: string) => void
  ) => Promise<void>;
  onImportJson: (rawJson: string) => void;
  onRequestResetAll: () => void;
  onChangePin: (
    currentPin: string,
    newPin: string
  ) => Promise<{ ok: true } | { ok: false; message: string }>;
}

type ColorKey = keyof Pick<
  ThemeConfig,
  | 'brand50'
  | 'brand100'
  | 'brand300'
  | 'brand500'
  | 'brand700'
  | 'mint100'
  | 'mint300'
  | 'canvasBg'
  | 'surfaceBg'
  | 'inkColor'
  | 'mutedColor'
  | 'footerBg'
  | 'footerText'
>;

const BRAND_COLORS: { key: ColorKey; label: string; hint: string }[] = [
  { key: 'brand50', label: 'Brand 50', hint: 'Latar pastel paling lembut' },
  { key: 'brand100', label: 'Brand 100', hint: 'Garis tepi & aksen halus' },
  { key: 'brand300', label: 'Brand 300', hint: 'Sorotan & cahaya latar' },
  { key: 'brand500', label: 'Brand 500', hint: 'Warna utama terang' },
  { key: 'brand700', label: 'Brand 700', hint: 'Tombol CTA & aksen tegas' },
  { key: 'mint100', label: 'Mint 100', hint: 'Latar kalkulator & badge' },
  { key: 'mint300', label: 'Mint 300', hint: 'Aksen sekunder' },
];

const SURFACE_COLORS: { key: ColorKey; label: string; hint: string }[] = [
  { key: 'canvasBg', label: 'Latar Halaman', hint: 'Warna dasar body website' },
  { key: 'surfaceBg', label: 'Latar Kartu', hint: 'Permukaan kartu & header' },
  { key: 'inkColor', label: 'Teks Judul', hint: 'Warna heading & teks utama' },
  { key: 'mutedColor', label: 'Teks Sekunder', hint: 'Warna deskripsi' },
  { key: 'footerBg', label: 'Latar Footer', hint: 'Bagian bawah website' },
  { key: 'footerText', label: 'Teks Footer', hint: 'Warna teks di footer' },
];

const FONT_OPTIONS: FontOption[] = [
  'Plus Jakarta Sans',
  'Poppins',
  'Nunito',
  'Inter',
  'DM Sans',
  'Outfit',
];

const FONT_SCALE_OPTIONS: { value: FontScaleOption; label: string }[] = [
  { value: 'kecil', label: 'Ringkas' },
  { value: 'normal', label: 'Normal' },
  { value: 'besar', label: 'Besar' },
];

const RADIUS_OPTIONS: { value: RadiusOption; label: string }[] = [
  { value: 'tajam', label: 'Tajam' },
  { value: 'kecil', label: 'Kecil' },
  { value: 'sedang', label: 'Sedang' },
  { value: 'besar', label: 'Besar' },
  { value: 'bulat', label: 'Bulat' },
];

const BUTTON_STYLE_OPTIONS: { value: ButtonStyleOption; label: string }[] = [
  { value: 'gradasi', label: 'Gradasi' },
  { value: 'solid', label: 'Solid' },
  { value: 'outline', label: 'Outline' },
];

const SHADOW_OPTIONS: { value: CardShadowOption; label: string }[] = [
  { value: 'datar', label: 'Datar' },
  { value: 'halus', label: 'Halus' },
  { value: 'tegas', label: 'Tegas' },
];

const DENSITY_OPTIONS: { value: DensityOption; label: string }[] = [
  { value: 'ringkas', label: 'Rapat' },
  { value: 'normal', label: 'Normal' },
  { value: 'lega', label: 'Lega' },
];

const HEADER_STYLE_OPTIONS: { value: HeaderStyleOption; label: string }[] = [
  { value: 'putih', label: 'Putih Bersih' },
  { value: 'kaca', label: 'Kaca (Glass)' },
  { value: 'berwarna', label: 'Pastel Brand' },
];

const HERO_LAYOUT_OPTIONS: { value: HeroLayoutOption; label: string }[] = [
  { value: 'kiri-kanan', label: 'Teks Kiri' },
  { value: 'kanan-kiri', label: 'Foto Kiri' },
  { value: 'tengah', label: 'Tengah' },
];

export function ThemeDrawer({
  open,
  initialTab = 'warna',
  draft,
  pinMode,
  storageBackend,
  missingEnv,
  onClose,
  onChangeDraft,
  onChangeTheme,
  onChangeSections,
  onChangeMeta,
  onUploadImage,
  onImportJson,
  onRequestResetAll,
  onChangePin,
}: ThemeDrawerProps) {
  const ogInputId = useId();
  const importInputId = useId();
  const [tab, setTab] = useState<StudioTabId>(initialTab);
  const [ogProgress, setOgProgress] = useState<number | null>(null);

  // State ganti PIN
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');
  const [pinBusy, setPinBusy] = useState(false);
  const [pinFeedback, setPinFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { theme, sections, meta } = draft;

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setPinFeedback(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeSections(next);
  };

  const toggleSection = (index: number) => {
    const next = sections.map((s, i) => (i === index ? { ...s, visible: !s.visible } : s));
    onChangeSections(next);
  };

  const handleOgFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOgProgress(12);
    try {
      await onUploadImage(file, 'seo', (pct) => setOgProgress(pct), (url) =>
        onChangeMeta({ ...meta, ogImage: url })
      );
    } finally {
      window.setTimeout(() => setOgProgress(null), 350);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `berbagi-kebikean-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) return;
    const text = await file.text();
    onImportJson(text);
  };

  const handlePinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);
    if (newPin.trim().length < 6) {
      setPinFeedback({ type: 'err', text: 'PIN baru minimal 6 karakter.' });
      return;
    }
    if (newPin.trim() !== confirmNewPin.trim()) {
      setPinFeedback({ type: 'err', text: 'Konfirmasi PIN baru tidak sama.' });
      return;
    }
    setPinBusy(true);
    try {
      const res = await onChangePin(currentPin.trim(), newPin.trim());
      if (res.ok) {
        setCurrentPin('');
        setNewPin('');
        setConfirmNewPin('');
        setPinFeedback({ type: 'ok', text: 'PIN berhasil diperbarui di server.' });
      } else {
        setPinFeedback({ type: 'err', text: res.message });
      }
    } finally {
      setPinBusy(false);
    }
  };

  const renderColorList = (fields: { key: ColorKey; label: string; hint: string }[]) => (
    <div className="space-y-2">
      {fields.map(({ key, label, hint }) => {
        const currentVal = theme[key];
        return (
          <div
            key={key}
            className="flex items-center justify-between gap-2.5 p-2 rounded-lg bg-slate-50 border border-slate-200/80"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-800">{label}</p>
              <p className="text-[10px] text-slate-500 truncate">{hint}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <input
                type="text"
                value={currentVal}
                aria-label={`Kode hex ${label}`}
                onChange={(e) => {
                  const v = e.target.value;
                  if (v.length <= 7) onChangeTheme({ ...theme, [key]: v });
                }}
                onBlur={() => {
                  if (!isValidHex(currentVal)) {
                    onChangeTheme({ ...theme, [key]: DEFAULT_THEME[key] });
                  }
                }}
                className="w-[74px] px-1.5 py-1 text-[11px] font-mono uppercase bg-white border border-slate-200 rounded text-slate-800"
              />
              <input
                type="color"
                value={isValidHex(currentVal) ? currentVal : DEFAULT_THEME[key]}
                aria-label={`Pilih warna ${label}`}
                onChange={(e) => onChangeTheme({ ...theme, [key]: e.target.value.toUpperCase() })}
                className="w-7 h-7 rounded cursor-pointer border border-slate-200 bg-transparent p-0"
              />
            </div>
          </div>
        );
      })}
    </div>
  );

  const TABS: { id: StudioTabId; label: string; icon: typeof Palette }[] = [
    { id: 'warna', label: 'UI', icon: Palette },
    { id: 'konten', label: 'Isi', icon: FileText },
    { id: 'seksi', label: 'Seksi', icon: Layers },
    { id: 'seo', label: 'SEO', icon: Globe },
    { id: 'keamanan', label: 'PIN', icon: KeyRound },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Studio Editor Website"
    >
      <div className="fixed inset-0 bg-slate-900/35" onClick={onClose} />
      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Studio Editor Website</h2>
            <p className="text-[11px] text-slate-500">
              Ubah seluruh tampilan &amp; isi. Tekan <strong>Simpan</strong> di bawah untuk terbitkan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel studio"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Tab Navigasi 5 Bagian */}
        <div className="px-4 pt-3 pb-2.5 border-b border-slate-100">
          <div className="grid grid-cols-5 gap-1 p-1 bg-slate-100 rounded-xl text-[11px] font-bold">
            {TABS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`py-1.5 px-1 rounded-lg flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  tab === id
                    ? 'bg-white text-brand-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Konten Panel */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 bk-scroll">
          {/* TAB 1: TAMPILAN UI LENGKAP */}
          {tab === 'warna' && (
            <>
              {/* Preset 1-Klik */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <h3 className="text-xs font-extrabold text-slate-900">Preset Tema Cepat</h3>
                  <button
                    type="button"
                    onClick={() => onChangeTheme({ ...DEFAULT_THEME })}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:underline"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset UI</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeTheme({ ...theme, ...preset.colors })}
                      className="flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 hover:border-brand-500 bg-white text-left transition-colors"
                    >
                      <span className="flex -space-x-1 shrink-0">
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: preset.colors.brand500 }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: preset.colors.brand700 }}
                        />
                        <span
                          className="w-4 h-4 rounded-full border border-white shadow-xs"
                          style={{ backgroundColor: preset.colors.footerBg }}
                        />
                      </span>
                      <span className="text-[11px] font-bold text-slate-800 truncate">
                        {preset.name}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Warna Utama Brand */}
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 mb-2">Warna Brand &amp; Aksen</h3>
                {renderColorList(BRAND_COLORS)}
              </div>

              {/* Warna Permukaan, Teks & Footer */}
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 mb-2">
                  Warna Latar, Teks &amp; Footer
                </h3>
                {renderColorList(SURFACE_COLORS)}
              </div>

              {/* Tipografi */}
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 mb-2">Jenis Huruf (Font)</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {FONT_OPTIONS.map((font) => {
                    const active = theme.font === font;
                    return (
                      <button
                        key={font}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, font })}
                        style={{ fontFamily: `"${font}", sans-serif` }}
                        className={`px-3 py-2 text-left text-xs rounded-lg border transition-colors ${
                          active
                            ? 'bg-brand-50 border-brand-500 text-brand-700 font-bold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {font}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3">
                  <p className="text-[11px] font-bold text-slate-700 mb-1.5">Ukuran Huruf Global</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {FONT_SCALE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, fontScale: opt.value })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          theme.fontScale === opt.value
                            ? 'bg-brand-700 border-brand-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Sudut, Tombol & Bayangan */}
              <div className="space-y-3.5">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 mb-1.5">Kelengkungan Sudut</h3>
                  <div className="grid grid-cols-5 gap-1">
                    {RADIUS_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, radius: opt.value })}
                        className={`py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                          theme.radius === opt.value
                            ? 'bg-brand-700 border-brand-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 mb-1.5">Gaya Tombol Utama</h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {BUTTON_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, buttonStyle: opt.value })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          theme.buttonStyle === opt.value
                            ? 'bg-brand-700 border-brand-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 mb-1.5">Bayangan Kartu</h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {SHADOW_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, cardShadow: opt.value })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          theme.cardShadow === opt.value
                            ? 'bg-brand-700 border-brand-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 mb-1.5">Jarak Antar Seksi</h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DENSITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, density: opt.value })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          theme.density === opt.value
                            ? 'bg-brand-700 border-brand-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Header, Hero & Tombol Melayang */}
              <div className="space-y-3.5 pt-2 border-t border-slate-100">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 mb-1.5">Gaya Header / Navbar</h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HEADER_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, headerStyle: opt.value })}
                        className={`py-1.5 text-[11px] font-semibold rounded-lg border transition-colors ${
                          theme.headerStyle === opt.value
                            ? 'bg-brand-700 border-brand-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 mb-1.5">Tata Letak Hero</h3>
                  <div className="grid grid-cols-3 gap-1.5">
                    {HERO_LAYOUT_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => onChangeTheme({ ...theme, heroLayout: opt.value })}
                        className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          theme.heroLayout === opt.value
                            ? 'bg-brand-700 border-brand-700 text-white'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold text-slate-900">Elemen Interaktif</h3>
                  {(
                    [
                      { key: 'headerSticky', label: 'Header menempel saat digulir (Sticky)' },
                      { key: 'showFloatingWa', label: 'Tombol melayang WhatsApp' },
                      { key: 'showFloatingChat', label: 'Tombol pintasan Dinding Pesan' },
                      { key: 'showBackToTop', label: 'Tombol kembali ke atas' },
                    ] as const
                  ).map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 cursor-pointer"
                    >
                      <span className="text-xs font-medium text-slate-700">{item.label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(theme[item.key])}
                        onChange={(e) => onChangeTheme({ ...theme, [item.key]: e.target.checked })}
                        className="w-4 h-4 accent-brand-700 rounded cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: SEMUA ISI WEBSITE */}
          {tab === 'konten' && (
            <ContentStudioTab
              draft={draft}
              onChangeDraft={onChangeDraft}
              onUploadImage={onUploadImage}
            />
          )}

          {/* TAB 3: URUTAN & VISIBILITAS SEKSI */}
          {tab === 'seksi' && (
            <div>
              <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                Geser urutan seksi dari atas ke bawah, ganti nama labelnya, atau sembunyikan sementara dari pengunjung.
              </p>
              <div className="space-y-2">
                {sections.map((section, idx) => (
                  <div
                    key={section.id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-lg border ${
                      section.visible
                        ? 'bg-white border-slate-200'
                        : 'bg-slate-50 border-slate-200/70 opacity-70'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <input
                        type="text"
                        value={section.label}
                        aria-label={`Nama seksi ${section.id}`}
                        onChange={(e) =>
                          onChangeSections(
                            sections.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s))
                          )
                        }
                        className="w-full text-xs font-bold text-slate-800 bg-transparent border-b border-transparent focus:border-brand-500 focus:outline-none py-0.5"
                      />
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        #{section.id} · {section.visible ? 'Ditampilkan' : 'Disembunyikan'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        aria-label={`Naikkan seksi ${section.label}`}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 rounded"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === sections.length - 1}
                        aria-label={`Turunkan seksi ${section.label}`}
                        className="p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30 rounded"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSection(idx)}
                        aria-label={
                          section.visible
                            ? `Sembunyikan seksi ${section.label}`
                            : `Tampilkan seksi ${section.label}`
                        }
                        className={`p-1.5 rounded ${
                          section.visible
                            ? 'text-brand-700 hover:bg-brand-50'
                            : 'text-slate-500 hover:bg-slate-200'
                        }`}
                      >
                        {section.visible ? (
                          <Eye className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: SEO & BACKUP JSON */}
          {tab === 'seo' && (
            <div className="space-y-5">
              <div className="space-y-4">
                <div>
                  <label htmlFor="seo-title" className="block text-xs font-bold text-slate-800 mb-1.5">
                    Judul Tab Browser &amp; SEO
                  </label>
                  <input
                    id="seo-title"
                    type="text"
                    value={meta.title}
                    onChange={(e) => onChangeMeta({ ...meta, title: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-brand-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="seo-desc" className="block text-xs font-bold text-slate-800 mb-1.5">
                    Deskripsi SEO &amp; Pratinjau Tautan
                  </label>
                  <textarea
                    id="seo-desc"
                    rows={4}
                    value={meta.description}
                    onChange={(e) => onChangeMeta({ ...meta, description: e.target.value })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-brand-700 focus:outline-none resize-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                    {meta.description.length} karakter (ideal 120–160 karakter).
                  </p>
                </div>

                <div>
                  <label htmlFor="seo-og" className="block text-xs font-bold text-slate-800 mb-1.5">
                    Gambar Open Graph (URL atau Unggah)
                  </label>
                  <input
                    id="seo-og"
                    type="text"
                    value={meta.ogImage}
                    onChange={(e) => onChangeMeta({ ...meta, ogImage: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-brand-700 focus:outline-none"
                  />
                  <div className="mt-2">
                    <input
                      id={ogInputId}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      onChange={handleOgFile}
                      disabled={ogProgress !== null}
                    />
                    <label
                      htmlFor={ogInputId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg cursor-pointer"
                    >
                      {ogProgress !== null ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Mengunggah {ogProgress}%</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Unggah gambar OG</span>
                        </>
                      )}
                    </label>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 space-y-2.5">
                <h3 className="text-xs font-extrabold text-slate-900">Cadangan &amp; Pemulihan Data</h3>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Unduh seluruh pengaturan tampilan &amp; isi website sebagai file JSON, atau impor dari cadangan sebelumnya.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ekspor JSON</span>
                  </button>
                  <div>
                    <input
                      id={importInputId}
                      type="file"
                      accept="application/json,.json"
                      className="sr-only"
                      onChange={handleImportFile}
                    />
                    <label
                      htmlFor={importInputId}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg cursor-pointer transition-colors"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Impor JSON</span>
                    </label>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onRequestResetAll}
                  className="w-full mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kembalikan Semua Isi ke Bawaan</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 5: KEAMANAN PIN & STATUS DATABASE SUPABASE */}
          {tab === 'keamanan' && (
            <div className="space-y-4">
              <div
                className={`p-3.5 rounded-xl border text-xs space-y-1.5 leading-relaxed ${
                  storageBackend === 'supabase'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-950'
                }`}
              >
                <p className="font-bold">
                  {storageBackend === 'supabase'
                    ? 'Database: Supabase Terhubung'
                    : storageBackend === 'supabase-readonly'
                      ? 'Database: Supabase (Hanya Baca)'
                      : 'Database: Penyimpanan Server Sementara'}
                </p>
                {storageBackend === 'supabase' ? (
                  <p>
                    Seluruh tampilan, isi website, riwayat versi, gambar (bucket <code>media</code>), dan
                    dinding pesan langsung dibaca serta disimpan ke database Supabase Anda dan otomatis
                    tampil sama di semua perangkat.
                  </p>
                ) : (
                  <>
                    <p>
                      Supabase belum terhubung penuh sehingga data belum tersimpan ke database Supabase Anda.
                      Tambahkan variabel berikut di <strong>Settings → Secrets</strong> lalu jalankan skrip SQL
                      Supabase:
                    </p>
                    <ul className="list-disc pl-4 space-y-0.5 font-mono text-[11px]">
                      {(missingEnv.length > 0
                        ? missingEnv
                        : ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
                      ).map((k) => (
                        <li key={k}>{k}</li>
                      ))}
                      <li>VITE_SUPABASE_URL (opsional, realtime lintas server)</li>
                      <li>VITE_SUPABASE_ANON_KEY (opsional, realtime lintas server)</li>
                    </ul>
                  </>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-brand-50 border border-brand-100 text-xs text-slate-700 space-y-1 leading-relaxed">
                <p className="font-bold text-slate-900">Status Perlindungan PIN</p>
                <p>
                  {pinMode === 'env'
                    ? 'PIN aktif dikunci melalui pengaturan server (DEVELOPER_PIN di Settings → Secrets).'
                    : 'PIN aktif tersimpan terenkripsi (scrypt) di server. Untuk produksi permanen, Anda juga dapat menetapkan DEVELOPER_PIN di Settings → Secrets.'}
                </p>
                <p className="text-[11px] text-slate-500 pt-1">
                  Sesi login hanya disimpan di memori tab ini dan otomatis berakhir saat halaman dimuat ulang atau ditutup.
                </p>
              </div>

              {pinMode !== 'env' && (
                <form onSubmit={handlePinSubmit} className="space-y-3 pt-2 border-t border-slate-100">
                  <h3 className="text-xs font-extrabold text-slate-900">Ganti PIN Developer</h3>
                  <div>
                    <label htmlFor="pin-old" className="block text-[11px] font-bold text-slate-700 mb-1">
                      PIN Saat Ini
                    </label>
                    <input
                      id="pin-old"
                      type="password"
                      required
                      maxLength={64}
                      value={currentPin}
                      onChange={(e) => setCurrentPin(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-brand-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="pin-new" className="block text-[11px] font-bold text-slate-700 mb-1">
                      PIN Baru (minimal 6 karakter)
                    </label>
                    <input
                      id="pin-new"
                      type="password"
                      required
                      maxLength={64}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-brand-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="pin-confirm" className="block text-[11px] font-bold text-slate-700 mb-1">
                      Ulangi PIN Baru
                    </label>
                    <input
                      id="pin-confirm"
                      type="password"
                      required
                      maxLength={64}
                      value={confirmNewPin}
                      onChange={(e) => setConfirmNewPin(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-brand-700 focus:outline-none"
                    />
                  </div>
                  {pinFeedback && (
                    <p
                      className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                        pinFeedback.type === 'ok'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-rose-50 border-rose-200 text-rose-700'
                      }`}
                    >
                      {pinFeedback.text}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={pinBusy}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors"
                  >
                    {pinBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{pinBusy ? 'Menyimpan...' : 'Perbarui PIN'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
