import { useId, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  EventStatus,
  IconKey,
  SiteContent,
} from '../../types/content';
import { createItemId, extractYouTubeId } from '../../lib/security';

interface ContentStudioTabProps {
  draft: SiteContent;
  onChangeDraft: (updater: (prev: SiteContent) => SiteContent) => void;
  onUploadImage: (
    file: File,
    folder: string,
    onProgress: (pct: number) => void,
    onSuccessUrl: (url: string) => void
  ) => Promise<void>;
}

type GroupKey =
  | 'brand'
  | 'hero'
  | 'dampak'
  | 'tentang'
  | 'donasi'
  | 'kegiatan'
  | 'galeri'
  | 'pesan'
  | 'footer';

const GROUPS: { id: GroupKey; label: string }[] = [
  { id: 'brand', label: 'Brand & Header' },
  { id: 'hero', label: 'Beranda (Hero)' },
  { id: 'dampak', label: 'Dampak & Statistik' },
  { id: 'tentang', label: 'Tentang Kami' },
  { id: 'donasi', label: 'Donasi & QRIS' },
  { id: 'kegiatan', label: 'Agenda Aksi' },
  { id: 'galeri', label: 'Galeri & Video' },
  { id: 'pesan', label: 'Dinding Pesan' },
  { id: 'footer', label: 'Footer & Sosmed' },
];

const ICON_KEYS: IconKey[] = [
  'bike',
  'heart',
  'utensils',
  'users',
  'map-pin',
  'shield',
  'sun',
  'calendar',
  'award',
  'clock',
  'smile',
  'compass',
  'globe',
  'youtube',
  'mail',
];

const EVENT_STATUSES: EventStatus[] = ['Segera', 'Berlangsung', 'Selesai'];

const inputCls =
  'w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-brand-700 focus:outline-none text-slate-800';
const labelCls = 'block text-[11px] font-bold text-slate-700 mb-1';

function Field({
  label,
  value,
  onChange,
  multiline = false,
  rows = 3,
  placeholder = '',
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  type?: 'text' | 'number' | 'email';
}) {
  return (
    <div>
      <label className={labelCls}>{label}</label>
      {multiline ? (
        <textarea
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={`${inputCls} resize-y leading-relaxed`}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputCls}
        />
      )}
    </div>
  );
}

function ImageField({
  label,
  value,
  folder,
  onChangeUrl,
  onUploadImage,
  allowClear = false,
}: {
  label: string;
  value: string;
  folder: string;
  onChangeUrl: (url: string) => void;
  onUploadImage: ContentStudioTabProps['onUploadImage'];
  allowClear?: boolean;
}) {
  const inputId = useId();
  const [progress, setProgress] = useState<number | null>(null);

  const handleFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProgress(15);
    try {
      await onUploadImage(file, folder, (pct) => setProgress(pct), (url) => onChangeUrl(url));
    } finally {
      window.setTimeout(() => setProgress(null), 300);
    }
  };

  return (
    <div>
      <label className={labelCls}>{label}</label>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChangeUrl(e.target.value)}
          placeholder="https://... atau unggah gambar"
          className={inputCls}
        />
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={handleFile}
          disabled={progress !== null}
        />
        <label
          htmlFor={inputId}
          title="Unggah gambar (otomatis dikompres WebP)"
          className="inline-flex items-center gap-1 px-2.5 py-2 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg cursor-pointer shrink-0 whitespace-nowrap"
        >
          {progress !== null ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>{progress}%</span>
            </>
          ) : (
            <>
              <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unggah</span>
            </>
          )}
        </label>
        {allowClear && value && (
          <button
            type="button"
            onClick={() => onChangeUrl('')}
            title="Hapus gambar"
            className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Editor CMS lengkap untuk mengubah SELURUH isi website dari satu tempat.
 * Selain edit teks langsung di halaman, developer dapat mengatur setiap field, tautan, gambar, dan daftar item di sini.
 */
export function ContentStudioTab({
  draft,
  onChangeDraft,
  onUploadImage,
}: ContentStudioTabProps) {
  const [group, setGroup] = useState<GroupKey>('brand');

  const moveItem = <T,>(arr: T[], idx: number, delta: -1 | 1): T[] => {
    const target = idx + delta;
    if (target < 0 || target >= arr.length) return arr;
    const next = [...arr];
    [next[idx], next[target]] = [next[target], next[idx]];
    return next;
  };

  return (
    <div className="space-y-4">
      {/* Pemilih Bagian Website */}
      <div>
        <label htmlFor="studio-group-select" className={labelCls}>
          Pilih Bagian yang Ingin Diedit
        </label>
        <select
          id="studio-group-select"
          value={group}
          onChange={(e) => setGroup(e.target.value as GroupKey)}
          className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-brand-700 focus:outline-none"
        >
          {GROUPS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.label}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[11px] text-slate-500">
          Tips: Anda juga bisa klik langsung teks di halaman saat <strong>Mode Edit</strong> aktif.
        </p>
      </div>

      {/* 1. BRAND & HEADER */}
      {group === 'brand' && (
        <div className="space-y-3.5 pt-2 border-t border-slate-100">
          <Field
            label="Nama Brand / Komunitas"
            value={draft.brand.name}
            onChange={(name) => onChangeDraft((p) => ({ ...p, brand: { ...p.brand, name } }))}
          />
          <Field
            label="Tagline / Slogan"
            value={draft.brand.tagline}
            onChange={(tagline) => onChangeDraft((p) => ({ ...p, brand: { ...p.brand, tagline } }))}
          />
          <ImageField
            label="Logo Kustom (kosongkan untuk ikon sepeda bawaan)"
            value={draft.brand.logoUrl}
            folder="brand"
            allowClear
            onChangeUrl={(logoUrl) => onChangeDraft((p) => ({ ...p, brand: { ...p.brand, logoUrl } }))}
            onUploadImage={onUploadImage}
          />
          <div className="grid grid-cols-2 gap-2">
            <Field
              label="Teks Tombol Header"
              value={draft.navCtaLabel}
              onChange={(navCtaLabel) => onChangeDraft((p) => ({ ...p, navCtaLabel }))}
            />
            <Field
              label="Target Tombol Header"
              value={draft.navCtaTarget}
              placeholder="#donasi atau https://..."
              onChange={(navCtaTarget) => onChangeDraft((p) => ({ ...p, navCtaTarget }))}
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">Menu Navigasi ({draft.nav.length})</span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    nav: [...p.nav, { id: createItemId('nav'), label: 'Menu Baru', target: '#hero' }],
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah
              </button>
            </div>
            <div className="space-y-2">
              {draft.nav.map((item, idx) => (
                <div key={item.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={item.label}
                      placeholder="Label menu"
                      onChange={(e) =>
                        onChangeDraft((p) => ({
                          ...p,
                          nav: p.nav.map((n) => (n.id === item.id ? { ...n, label: e.target.value } : n)),
                        }))
                      }
                      className={inputCls}
                    />
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onChangeDraft((p) => ({ ...p, nav: moveItem(p.nav, idx, -1) }))}
                      className="p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 rounded"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === draft.nav.length - 1}
                      onClick={() => onChangeDraft((p) => ({ ...p, nav: moveItem(p.nav, idx, 1) }))}
                      className="p-1.5 text-slate-500 hover:bg-slate-200 disabled:opacity-30 rounded"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((p) => ({ ...p, nav: p.nav.filter((n) => n.id !== item.id) }))
                      }
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={item.target}
                    placeholder="#tentang / https://..."
                    onChange={(e) =>
                      onChangeDraft((p) => ({
                        ...p,
                        nav: p.nav.map((n) => (n.id === item.id ? { ...n, target: e.target.value } : n)),
                      }))
                    }
                    className={inputCls}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 2. HERO */}
      {group === 'hero' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Badge / Kicker Atas"
            value={draft.hero.badge}
            onChange={(badge) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, badge } }))}
          />
          <Field
            label="Judul Baris 1"
            value={draft.hero.titlePrefix}
            onChange={(titlePrefix) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, titlePrefix } }))}
          />
          <Field
            label="Kata Sorotan (Gradasi Warna)"
            value={draft.hero.titleHighlight}
            onChange={(titleHighlight) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, titleHighlight } }))}
          />
          <Field
            label="Lanjutan Judul"
            value={draft.hero.titleSuffix}
            onChange={(titleSuffix) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, titleSuffix } }))}
          />
          <Field
            label="Subjudul / Deskripsi"
            value={draft.hero.subtitle}
            multiline
            rows={4}
            onChange={(subtitle) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, subtitle } }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Field
              label="Teks Tombol Utama"
              value={draft.hero.primaryCtaText}
              onChange={(primaryCtaText) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, primaryCtaText } }))}
            />
            <Field
              label="Link Tombol Utama"
              value={draft.hero.primaryCtaTarget}
              onChange={(primaryCtaTarget) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, primaryCtaTarget } }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field
              label="Teks Tombol Kedua"
              value={draft.hero.secondaryCtaText}
              onChange={(secondaryCtaText) =>
                onChangeDraft((p) => ({ ...p, hero: { ...p.hero, secondaryCtaText } }))
              }
            />
            <Field
              label="Link Tombol Kedua"
              value={draft.hero.secondaryCtaTarget}
              onChange={(secondaryCtaTarget) =>
                onChangeDraft((p) => ({ ...p, hero: { ...p.hero, secondaryCtaTarget } }))
              }
            />
          </div>
          <ImageField
            label="Foto Utama Hero"
            value={draft.hero.imageUrl}
            folder="hero"
            onChangeUrl={(imageUrl) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, imageUrl } }))}
            onUploadImage={onUploadImage}
          />
          <Field
            label="Teks Alternatif Foto (Alt)"
            value={draft.hero.imageAlt}
            onChange={(imageAlt) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, imageAlt } }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Field
              label="Label Kartu Overlay Foto"
              value={draft.hero.cardLabel}
              onChange={(cardLabel) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, cardLabel } }))}
            />
            <Field
              label="Tag Kartu Overlay Foto"
              value={draft.hero.cardTag}
              onChange={(cardTag) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, cardTag } }))}
            />
          </div>
          <Field
            label="Poin Kepercayaan 1"
            value={draft.hero.trustOne}
            onChange={(trustOne) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, trustOne } }))}
          />
          <Field
            label="Poin Kepercayaan 2"
            value={draft.hero.trustTwo}
            onChange={(trustTwo) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, trustTwo } }))}
          />
          <Field
            label="Poin Kepercayaan 3"
            value={draft.hero.trustThree}
            onChange={(trustThree) => onChangeDraft((p) => ({ ...p, hero: { ...p.hero, trustThree } }))}
          />
        </div>
      )}

      {/* 3. DAMPAK & STATISTIK */}
      {group === 'dampak' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Label Kecil (Kicker)"
            value={draft.impact.kicker}
            onChange={(kicker) => onChangeDraft((p) => ({ ...p, impact: { ...p.impact, kicker } }))}
          />
          <Field
            label="Judul Seksi"
            value={draft.impact.title}
            onChange={(title) => onChangeDraft((p) => ({ ...p, impact: { ...p.impact, title } }))}
          />
          <Field
            label="Subjudul"
            value={draft.impact.subtitle}
            multiline
            rows={2}
            onChange={(subtitle) => onChangeDraft((p) => ({ ...p, impact: { ...p.impact, subtitle } }))}
          />
          <Field
            label="Catatan Pembaruan"
            value={draft.impact.updatedAt}
            onChange={(updatedAt) => onChangeDraft((p) => ({ ...p, impact: { ...p.impact, updatedAt } }))}
          />
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">Kartu Statistik ({draft.impact.stats.length})</span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    impact: {
                      ...p.impact,
                      stats: [
                        ...p.impact.stats,
                        {
                          id: createItemId('stat'),
                          label: 'Capaian Baru',
                          description: 'Keterangan singkat capaian',
                          value: 100,
                          suffix: '+',
                          icon: 'heart',
                        },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah
              </button>
            </div>
            <div className="space-y-2.5">
              {draft.impact.stats.map((st) => (
                <div key={st.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-600 truncate">{st.label}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((p) => ({
                          ...p,
                          impact: { ...p.impact, stats: p.impact.stats.filter((s) => s.id !== st.id) },
                        }))
                      }
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <Field
                      label="Angka"
                      type="number"
                      value={String(st.value)}
                      onChange={(v) =>
                        onChangeDraft((p) => ({
                          ...p,
                          impact: {
                            ...p.impact,
                            stats: p.impact.stats.map((s) =>
                              s.id === st.id ? { ...s, value: Math.max(0, Number(v) || 0) } : s
                            ),
                          },
                        }))
                      }
                    />
                    <Field
                      label="Akhiran"
                      value={st.suffix}
                      placeholder="+"
                      onChange={(suffix) =>
                        onChangeDraft((p) => ({
                          ...p,
                          impact: {
                            ...p.impact,
                            stats: p.impact.stats.map((s) => (s.id === st.id ? { ...s, suffix } : s)),
                          },
                        }))
                      }
                    />
                    <div>
                      <label className={labelCls}>Ikon</label>
                      <select
                        value={st.icon}
                        onChange={(e) =>
                          onChangeDraft((p) => ({
                            ...p,
                            impact: {
                              ...p.impact,
                              stats: p.impact.stats.map((s) =>
                                s.id === st.id ? { ...s, icon: e.target.value as IconKey } : s
                              ),
                            },
                          }))
                        }
                        className={inputCls}
                      >
                        {ICON_KEYS.map((ic) => (
                          <option key={ic} value={ic}>
                            {ic}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <Field
                    label="Judul Kartu"
                    value={st.label}
                    onChange={(label) =>
                      onChangeDraft((p) => ({
                        ...p,
                        impact: {
                          ...p.impact,
                          stats: p.impact.stats.map((s) => (s.id === st.id ? { ...s, label } : s)),
                        },
                      }))
                    }
                  />
                  <Field
                    label="Deskripsi Singkat"
                    value={st.description}
                    onChange={(description) =>
                      onChangeDraft((p) => ({
                        ...p,
                        impact: {
                          ...p.impact,
                          stats: p.impact.stats.map((s) => (s.id === st.id ? { ...s, description } : s)),
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. TENTANG KAMI */}
      {group === 'tentang' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Label Kecil (Kicker)"
            value={draft.about.kicker}
            onChange={(kicker) => onChangeDraft((p) => ({ ...p, about: { ...p.about, kicker } }))}
          />
          <Field
            label="Judul Seksi"
            value={draft.about.title}
            onChange={(title) => onChangeDraft((p) => ({ ...p, about: { ...p.about, title } }))}
          />
          <Field
            label="Paragraf Latar Belakang"
            value={draft.about.background}
            multiline
            rows={4}
            onChange={(background) => onChangeDraft((p) => ({ ...p, about: { ...p.about, background } }))}
          />
          <ImageField
            label="Foto Tentang Kami"
            value={draft.about.imageUrl}
            folder="about"
            onChangeUrl={(imageUrl) => onChangeDraft((p) => ({ ...p, about: { ...p.about, imageUrl } }))}
            onUploadImage={onUploadImage}
          />
          <Field
            label="Judul Kartu Kutipan"
            value={draft.about.philosophyTitle}
            onChange={(philosophyTitle) =>
              onChangeDraft((p) => ({ ...p, about: { ...p.about, philosophyTitle } }))
            }
          />
          <Field
            label="Isi Kutipan Filosofi"
            value={draft.about.philosophyQuote}
            multiline
            rows={3}
            onChange={(philosophyQuote) =>
              onChangeDraft((p) => ({ ...p, about: { ...p.about, philosophyQuote } }))
            }
          />
          <Field
            label="Judul Visi"
            value={draft.about.visionTitle}
            onChange={(visionTitle) => onChangeDraft((p) => ({ ...p, about: { ...p.about, visionTitle } }))}
          />
          <Field
            label="Isi Visi"
            value={draft.about.vision}
            multiline
            rows={2}
            onChange={(vision) => onChangeDraft((p) => ({ ...p, about: { ...p.about, vision } }))}
          />
          <Field
            label="Judul Misi"
            value={draft.about.missionTitle}
            onChange={(missionTitle) => onChangeDraft((p) => ({ ...p, about: { ...p.about, missionTitle } }))}
          />
          <Field
            label="Isi Misi"
            value={draft.about.mission}
            multiline
            rows={2}
            onChange={(mission) => onChangeDraft((p) => ({ ...p, about: { ...p.about, mission } }))}
          />

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">Poin Keunggulan ({draft.about.goals.length})</span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    about: {
                      ...p.about,
                      goals: [
                        ...p.about.goals,
                        {
                          id: createItemId('goal'),
                          icon: 'bike',
                          title: 'Poin Baru',
                          description: 'Deskripsi singkat keunggulan gerakan.',
                        },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah
              </button>
            </div>
            <div className="space-y-2">
              {draft.about.goals.map((g, idx) => (
                <div key={g.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-brand-700">#{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((p) => ({
                          ...p,
                          about: { ...p.about, goals: p.about.goals.filter((it) => it.id !== g.id) },
                        }))
                      }
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <Field
                    label="Judul"
                    value={g.title}
                    onChange={(title) =>
                      onChangeDraft((p) => ({
                        ...p,
                        about: {
                          ...p.about,
                          goals: p.about.goals.map((it) => (it.id === g.id ? { ...it, title } : it)),
                        },
                      }))
                    }
                  />
                  <Field
                    label="Deskripsi"
                    value={g.description}
                    multiline
                    rows={2}
                    onChange={(description) =>
                      onChangeDraft((p) => ({
                        ...p,
                        about: {
                          ...p.about,
                          goals: p.about.goals.map((it) => (it.id === g.id ? { ...it, description } : it)),
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. DONASI & QRIS */}
      {group === 'donasi' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Label Kecil (Kicker)"
            value={draft.donation.kicker}
            onChange={(kicker) => onChangeDraft((p) => ({ ...p, donation: { ...p.donation, kicker } }))}
          />
          <Field
            label="Judul Seksi"
            value={draft.donation.title}
            onChange={(title) => onChangeDraft((p) => ({ ...p, donation: { ...p.donation, title } }))}
          />
          <Field
            label="Subjudul"
            value={draft.donation.subtitle}
            multiline
            rows={3}
            onChange={(subtitle) => onChangeDraft((p) => ({ ...p, donation: { ...p.donation, subtitle } }))}
          />
          <Field
            label="Harga per 1 Porsi (Rupiah)"
            type="number"
            value={String(draft.donation.pricePerPortion)}
            onChange={(v) =>
              onChangeDraft((p) => ({
                ...p,
                donation: { ...p.donation, pricePerPortion: Math.max(1000, Number(v) || 15000) },
              }))
            }
          />
          <Field
            label="Nominal Cepat (pisahkan dengan koma)"
            value={draft.donation.quickAmounts.join(', ')}
            onChange={(raw) => {
              const nums = raw
                .split(',')
                .map((s) => Number(s.replace(/\D/g, '')))
                .filter((n) => Number.isFinite(n) && n >= 1000)
                .slice(0, 8);
              if (nums.length > 0) {
                onChangeDraft((p) => ({ ...p, donation: { ...p.donation, quickAmounts: nums } }));
              }
            }}
          />
          <ImageField
            label="Gambar QRIS"
            value={draft.donation.qrisUrl}
            folder="qris"
            allowClear
            onChangeUrl={(qrisUrl) => onChangeDraft((p) => ({ ...p, donation: { ...p.donation, qrisUrl } }))}
            onUploadImage={onUploadImage}
          />
          <Field
            label="Keterangan QRIS"
            value={draft.donation.qrisCaption}
            onChange={(qrisCaption) =>
              onChangeDraft((p) => ({ ...p, donation: { ...p.donation, qrisCaption } }))
            }
          />
          <Field
            label="Template Pesan WhatsApp ({nominal}, {porsi})"
            value={draft.donation.whatsappTemplate}
            multiline
            rows={3}
            onChange={(whatsappTemplate) =>
              onChangeDraft((p) => ({ ...p, donation: { ...p.donation, whatsappTemplate } }))
            }
          />
          <Field
            label="Catatan Transparansi"
            value={draft.donation.transparencyNote}
            multiline
            rows={3}
            onChange={(transparencyNote) =>
              onChangeDraft((p) => ({ ...p, donation: { ...p.donation, transparencyNote } }))
            }
          />

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">
                Rekening Bank ({draft.donation.accounts.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    donation: {
                      ...p.donation,
                      accounts: [
                        ...p.donation.accounts,
                        { id: createItemId('acc'), bank: 'Bank Mandiri', number: '0000 0000 00', holder: p.brand.name },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah
              </button>
            </div>
            <div className="space-y-2">
              {draft.donation.accounts.map((acc) => (
                <div key={acc.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700">{acc.bank}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((p) => ({
                          ...p,
                          donation: {
                            ...p.donation,
                            accounts: p.donation.accounts.filter((a) => a.id !== acc.id),
                          },
                        }))
                      }
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <Field
                    label="Nama Bank / E-Wallet"
                    value={acc.bank}
                    onChange={(bank) =>
                      onChangeDraft((p) => ({
                        ...p,
                        donation: {
                          ...p.donation,
                          accounts: p.donation.accounts.map((a) => (a.id === acc.id ? { ...a, bank } : a)),
                        },
                      }))
                    }
                  />
                  <Field
                    label="Nomor Rekening"
                    value={acc.number}
                    onChange={(number) =>
                      onChangeDraft((p) => ({
                        ...p,
                        donation: {
                          ...p.donation,
                          accounts: p.donation.accounts.map((a) => (a.id === acc.id ? { ...a, number } : a)),
                        },
                      }))
                    }
                  />
                  <Field
                    label="Atas Nama"
                    value={acc.holder}
                    onChange={(holder) =>
                      onChangeDraft((p) => ({
                        ...p,
                        donation: {
                          ...p.donation,
                          accounts: p.donation.accounts.map((a) => (a.id === acc.id ? { ...a, holder } : a)),
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 6. AGENDA AKSI */}
      {group === 'kegiatan' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Label Kecil (Kicker)"
            value={draft.events.kicker}
            onChange={(kicker) => onChangeDraft((p) => ({ ...p, events: { ...p.events, kicker } }))}
          />
          <Field
            label="Judul Seksi"
            value={draft.events.title}
            onChange={(title) => onChangeDraft((p) => ({ ...p, events: { ...p.events, title } }))}
          />
          <Field
            label="Subjudul"
            value={draft.events.subtitle}
            multiline
            rows={2}
            onChange={(subtitle) => onChangeDraft((p) => ({ ...p, events: { ...p.events, subtitle } }))}
          />

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">Daftar Agenda ({draft.events.items.length})</span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    events: {
                      ...p.events,
                      items: [
                        {
                          id: createItemId('evt'),
                          posterUrl: '/src/assets/images/event_gowes_subuh_1796739032363.jpg',
                          title: 'Gowes Berbagi Baru',
                          date: 'Minggu · 05.30 WIB',
                          location: 'Area Pusat Kota',
                          meetingPoint: 'Taman Kota',
                          description: 'Tuliskan detail rute, target porsi, dan perlengkapan relawan.',
                          status: 'Segera',
                          ctaText: 'Daftar Relawan',
                          ctaUrl: '#kontak',
                        },
                        ...p.events.items,
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah
              </button>
            </div>
            <div className="space-y-3">
              {draft.events.items.map((ev) => (
                <div key={ev.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-800 truncate">{ev.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((p) => ({
                          ...p,
                          events: { ...p.events, items: p.events.items.filter((i) => i.id !== ev.id) },
                        }))
                      }
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ImageField
                    label="Poster Agenda"
                    value={ev.posterUrl}
                    folder="events"
                    onChangeUrl={(posterUrl) =>
                      onChangeDraft((p) => ({
                        ...p,
                        events: {
                          ...p.events,
                          items: p.events.items.map((i) => (i.id === ev.id ? { ...i, posterUrl } : i)),
                        },
                      }))
                    }
                    onUploadImage={onUploadImage}
                  />
                  <Field
                    label="Judul Agenda"
                    value={ev.title}
                    onChange={(title) =>
                      onChangeDraft((p) => ({
                        ...p,
                        events: {
                          ...p.events,
                          items: p.events.items.map((i) => (i.id === ev.id ? { ...i, title } : i)),
                        },
                      }))
                    }
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <Field
                      label="Tanggal & Jam"
                      value={ev.date}
                      onChange={(date) =>
                        onChangeDraft((p) => ({
                          ...p,
                          events: {
                            ...p.events,
                            items: p.events.items.map((i) => (i.id === ev.id ? { ...i, date } : i)),
                          },
                        }))
                      }
                    />
                    <div>
                      <label className={labelCls}>Status</label>
                      <select
                        value={ev.status}
                        onChange={(e) =>
                          onChangeDraft((p) => ({
                            ...p,
                            events: {
                              ...p.events,
                              items: p.events.items.map((i) =>
                                i.id === ev.id ? { ...i, status: e.target.value as EventStatus } : i
                              ),
                            },
                          }))
                        }
                        className={inputCls}
                      >
                        {EVENT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <Field
                    label="Lokasi Rute"
                    value={ev.location}
                    onChange={(location) =>
                      onChangeDraft((p) => ({
                        ...p,
                        events: {
                          ...p.events,
                          items: p.events.items.map((i) => (i.id === ev.id ? { ...i, location } : i)),
                        },
                      }))
                    }
                  />
                  <Field
                    label="Titik Kumpul"
                    value={ev.meetingPoint}
                    onChange={(meetingPoint) =>
                      onChangeDraft((p) => ({
                        ...p,
                        events: {
                          ...p.events,
                          items: p.events.items.map((i) => (i.id === ev.id ? { ...i, meetingPoint } : i)),
                        },
                      }))
                    }
                  />
                  <Field
                    label="Deskripsi"
                    value={ev.description}
                    multiline
                    rows={2}
                    onChange={(description) =>
                      onChangeDraft((p) => ({
                        ...p,
                        events: {
                          ...p.events,
                          items: p.events.items.map((i) => (i.id === ev.id ? { ...i, description } : i)),
                        },
                      }))
                    }
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <Field
                      label="Teks Tombol"
                      value={ev.ctaText}
                      onChange={(ctaText) =>
                        onChangeDraft((p) => ({
                          ...p,
                          events: {
                            ...p.events,
                            items: p.events.items.map((i) => (i.id === ev.id ? { ...i, ctaText } : i)),
                          },
                        }))
                      }
                    />
                    <Field
                      label="Link Tombol"
                      value={ev.ctaUrl}
                      onChange={(ctaUrl) =>
                        onChangeDraft((p) => ({
                          ...p,
                          events: {
                            ...p.events,
                            items: p.events.items.map((i) => (i.id === ev.id ? { ...i, ctaUrl } : i)),
                          },
                        }))
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. GALERI & VIDEO */}
      {group === 'galeri' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Label Kecil (Kicker)"
            value={draft.gallery.kicker}
            onChange={(kicker) => onChangeDraft((p) => ({ ...p, gallery: { ...p.gallery, kicker } }))}
          />
          <Field
            label="Judul Seksi"
            value={draft.gallery.title}
            onChange={(title) => onChangeDraft((p) => ({ ...p, gallery: { ...p.gallery, title } }))}
          />
          <Field
            label="Subjudul"
            value={draft.gallery.subtitle}
            multiline
            rows={2}
            onChange={(subtitle) => onChangeDraft((p) => ({ ...p, gallery: { ...p.gallery, subtitle } }))}
          />

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">Foto ({draft.gallery.photos.length})</span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    gallery: {
                      ...p.gallery,
                      photos: [
                        ...p.gallery.photos,
                        { id: createItemId('photo'), url: '', caption: 'Keterangan foto baru' },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah Foto
              </button>
            </div>
            <div className="space-y-2">
              {draft.gallery.photos.map((ph, idx) => (
                <div key={ph.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-600">Foto #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((p) => ({
                          ...p,
                          gallery: { ...p.gallery, photos: p.gallery.photos.filter((x) => x.id !== ph.id) },
                        }))
                      }
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <ImageField
                    label="File / URL Foto"
                    value={ph.url}
                    folder="gallery"
                    onChangeUrl={(url) =>
                      onChangeDraft((p) => ({
                        ...p,
                        gallery: {
                          ...p.gallery,
                          photos: p.gallery.photos.map((x) => (x.id === ph.id ? { ...x, url } : x)),
                        },
                      }))
                    }
                    onUploadImage={onUploadImage}
                  />
                  <Field
                    label="Keterangan (Caption)"
                    value={ph.caption}
                    onChange={(caption) =>
                      onChangeDraft((p) => ({
                        ...p,
                        gallery: {
                          ...p.gallery,
                          photos: p.gallery.photos.map((x) => (x.id === ph.id ? { ...x, caption } : x)),
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <Field
              label="Judul Sub-seksi Video"
              value={draft.gallery.videosTitle}
              onChange={(videosTitle) =>
                onChangeDraft((p) => ({ ...p, gallery: { ...p.gallery, videosTitle } }))
              }
            />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Video YouTube ({draft.gallery.videos.length})</span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    gallery: {
                      ...p.gallery,
                      videos: [...p.gallery.videos, { id: createItemId('vid'), youtubeId: '', title: 'Video Baru' }],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah Video
              </button>
            </div>
            {draft.gallery.videos.map((v) => (
              <div key={v.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeDraft((p) => ({
                        ...p,
                        gallery: { ...p.gallery, videos: p.gallery.videos.filter((x) => x.id !== v.id) },
                      }))
                    }
                    className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <Field
                  label="Judul Video"
                  value={v.title}
                  onChange={(title) =>
                    onChangeDraft((p) => ({
                      ...p,
                      gallery: {
                        ...p.gallery,
                        videos: p.gallery.videos.map((x) => (x.id === v.id ? { ...x, title } : x)),
                      },
                    }))
                  }
                />
                <Field
                  label="URL atau ID YouTube"
                  value={v.youtubeId}
                  placeholder="https://youtube.com/watch?v=..."
                  onChange={(raw) => {
                    const extracted = extractYouTubeId(raw) || raw.trim();
                    onChangeDraft((p) => ({
                      ...p,
                      gallery: {
                        ...p.gallery,
                        videos: p.gallery.videos.map((x) =>
                          x.id === v.id ? { ...x, youtubeId: extracted } : x
                        ),
                      },
                    }));
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. DINDING PESAN */}
      {group === 'pesan' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Label Kecil (Kicker)"
            value={draft.chat.kicker}
            onChange={(kicker) => onChangeDraft((p) => ({ ...p, chat: { ...p.chat, kicker } }))}
          />
          <Field
            label="Judul Seksi"
            value={draft.chat.title}
            onChange={(title) => onChangeDraft((p) => ({ ...p, chat: { ...p.chat, title } }))}
          />
          <Field
            label="Subjudul"
            value={draft.chat.subtitle}
            multiline
            rows={3}
            onChange={(subtitle) => onChangeDraft((p) => ({ ...p, chat: { ...p.chat, subtitle } }))}
          />
          <Field
            label="Judul Form Pesan"
            value={draft.chat.formTitle}
            onChange={(formTitle) => onChangeDraft((p) => ({ ...p, chat: { ...p.chat, formTitle } }))}
          />
          <Field
            label="Placeholder Input Pesan"
            value={draft.chat.placeholder}
            multiline
            rows={2}
            onChange={(placeholder) => onChangeDraft((p) => ({ ...p, chat: { ...p.chat, placeholder } }))}
          />
          <Field
            label="Teks Saat Belum Ada Pesan"
            value={draft.chat.emptyText}
            multiline
            rows={2}
            onChange={(emptyText) => onChangeDraft((p) => ({ ...p, chat: { ...p.chat, emptyText } }))}
          />
          <Field
            label="Catatan Panduan"
            value={draft.chat.helperNote}
            multiline
            rows={2}
            onChange={(helperNote) => onChangeDraft((p) => ({ ...p, chat: { ...p.chat, helperNote } }))}
          />
        </div>
      )}

      {/* 9. FOOTER & SOSIAL MEDIA */}
      {group === 'footer' && (
        <div className="space-y-3 pt-2 border-t border-slate-100">
          <Field
            label="Deskripsi Footer"
            value={draft.footer.description}
            multiline
            rows={3}
            onChange={(description) => onChangeDraft((p) => ({ ...p, footer: { ...p.footer, description } }))}
          />
          <Field
            label="Label Slogan"
            value={draft.footer.sloganLabel}
            onChange={(sloganLabel) => onChangeDraft((p) => ({ ...p, footer: { ...p.footer, sloganLabel } }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Field
              label="Judul Kolom Navigasi"
              value={draft.footer.navHeading}
              onChange={(navHeading) => onChangeDraft((p) => ({ ...p, footer: { ...p.footer, navHeading } }))}
            />
            <Field
              label="Judul Kolom Kontak"
              value={draft.footer.contactHeading}
              onChange={(contactHeading) =>
                onChangeDraft((p) => ({ ...p, footer: { ...p.footer, contactHeading } }))
              }
            />
          </div>
          <Field
            label="Nomor WhatsApp (628...)"
            value={draft.social.whatsapp}
            onChange={(whatsapp) => onChangeDraft((p) => ({ ...p, social: { ...p.social, whatsapp } }))}
          />
          <Field
            label="Email Resmi"
            type="email"
            value={draft.footer.email}
            onChange={(email) => onChangeDraft((p) => ({ ...p, footer: { ...p.footer, email } }))}
          />
          <Field
            label="Alamat / Basecamp"
            value={draft.footer.address}
            multiline
            rows={2}
            onChange={(address) => onChangeDraft((p) => ({ ...p, footer: { ...p.footer, address } }))}
          />
          <Field
            label="Judul Kolom Media Sosial"
            value={draft.footer.socialHeading}
            onChange={(socialHeading) =>
              onChangeDraft((p) => ({ ...p, footer: { ...p.footer, socialHeading } }))
            }
          />
          <Field
            label="Teks Pengantar Media Sosial"
            value={draft.footer.socialIntro}
            multiline
            rows={2}
            onChange={(socialIntro) => onChangeDraft((p) => ({ ...p, footer: { ...p.footer, socialIntro } }))}
          />
          <Field
            label="URL Instagram"
            value={draft.social.instagram}
            onChange={(instagram) => onChangeDraft((p) => ({ ...p, social: { ...p.social, instagram } }))}
          />
          <Field
            label="URL TikTok"
            value={draft.social.tiktok}
            onChange={(tiktok) => onChangeDraft((p) => ({ ...p, social: { ...p.social, tiktok } }))}
          />
          <Field
            label="Teks Hak Cipta (setelah tahun)"
            value={draft.footer.copyrightText}
            onChange={(copyrightText) =>
              onChangeDraft((p) => ({ ...p, footer: { ...p.footer, copyrightText } }))
            }
          />
          <div className="grid grid-cols-2 gap-2">
            <Field
              label="Awalan Penutup"
              value={draft.footer.closingPrefix}
              onChange={(closingPrefix) =>
                onChangeDraft((p) => ({ ...p, footer: { ...p.footer, closingPrefix } }))
              }
            />
            <Field
              label="Catatan Penutup"
              value={draft.footer.closingNote}
              onChange={(closingNote) =>
                onChangeDraft((p) => ({ ...p, footer: { ...p.footer, closingNote } }))
              }
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-800">
                Tautan Sosial Tambahan ({draft.social.extra.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeDraft((p) => ({
                    ...p,
                    social: {
                      ...p.social,
                      extra: [
                        ...p.social.extra,
                        { id: createItemId('soc'), label: 'YouTube Resmi', url: 'https://youtube.com', icon: 'youtube' },
                      ],
                    },
                  }))
                }
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded"
              >
                <Plus className="w-3 h-3" /> Tambah
              </button>
            </div>
            <div className="space-y-2">
              {draft.social.extra.map((link) => (
                <div key={link.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDraft((p) => ({
                          ...p,
                          social: { ...p.social, extra: p.social.extra.filter((x) => x.id !== link.id) },
                        }))
                      }
                      className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <Field
                    label="Label Tombol"
                    value={link.label}
                    onChange={(label) =>
                      onChangeDraft((p) => ({
                        ...p,
                        social: {
                          ...p.social,
                          extra: p.social.extra.map((x) => (x.id === link.id ? { ...x, label } : x)),
                        },
                      }))
                    }
                  />
                  <Field
                    label="URL (https://...)"
                    value={link.url}
                    onChange={(url) =>
                      onChangeDraft((p) => ({
                        ...p,
                        social: {
                          ...p.social,
                          extra: p.social.extra.map((x) => (x.id === link.id ? { ...x, url } : x)),
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
