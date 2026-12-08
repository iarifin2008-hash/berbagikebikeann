import { Bike, ChevronRight, Heart, Pencil, ShieldCheck, Users, Utensils } from 'lucide-react';
import type { HeroConfig, HeroLayoutOption, StatItem } from '../../types/content';
import { sanitizeHref } from '../../lib/security';
import { EditableText } from '../EditableText';
import { ResilientImage } from '../ResilientImage';
import { FadeIn } from '../FadeIn';

interface HeroSectionProps {
  hero: HeroConfig;
  leadStat?: StatItem;
  layout?: HeroLayoutOption;
  editable: boolean;
  onChangeHero: (patch: Partial<HeroConfig>) => void;
  onUploadHeroImage: (file: File, folder: string, onProgress: (pct: number) => void) => Promise<void>;
  onOpenHeroLinksEditor: () => void;
}

export function HeroSection({
  hero,
  leadStat,
  layout = 'kiri-kanan',
  editable,
  onChangeHero,
  onUploadHeroImage,
  onOpenHeroLinksEditor,
}: HeroSectionProps) {
  const safePrimary = sanitizeHref(hero.primaryCtaTarget, '#donasi');
  const safeSecondary = sanitizeHref(hero.secondaryCtaTarget, '#kegiatan');
  const isExternalPrimary = safePrimary.startsWith('https://');
  const isExternalSecondary = safeSecondary.startsWith('https://');

  const statDisplay = leadStat
    ? `${leadStat.value.toLocaleString('id-ID')}${leadStat.suffix} Tersalurkan`
    : 'Aksi Berjalan';

  return (
    <section
      id="hero"
      className="relative overflow-hidden bk-hero-bg pt-12 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28"
    >
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div
          className={`grid grid-cols-1 ${
            layout === 'tengah' ? 'max-w-4xl mx-auto gap-10' : 'lg:grid-cols-12 gap-12 lg:gap-10 items-center'
          }`}
        >
          {/* Kolom Teks: Kicker, Judul Gradasi Tebal, Paragraf, 2 CTA, Trust Bar */}
          <div
            className={`flex flex-col justify-center ${
              layout === 'tengah'
                ? 'items-center text-center'
                : layout === 'kanan-kiri'
                  ? 'lg:col-span-7 lg:order-2'
                  : 'lg:col-span-7'
            }`}
          >
            <FadeIn>
              <div
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-100/75 text-brand-700 text-xs sm:text-[13px] font-semibold mb-6 w-fit max-w-full ${
                  layout === 'tengah' ? 'mx-auto' : ''
                }`}
              >
                <Bike className="w-4 h-4 shrink-0" aria-hidden="true" />
                <EditableText
                  as="span"
                  value={hero.badge}
                  dataPath="hero.badge"
                  editable={editable}
                  onChange={(badge) => onChangeHero({ badge })}
                  className="leading-snug"
                />
              </div>

              <h1 className="text-[clamp(2.35rem,4.7vw,4rem)] font-extrabold leading-[1.08] tracking-tight text-ink [text-wrap:balance] max-w-2xl">
                <EditableText
                  as="span"
                  value={hero.titlePrefix}
                  dataPath="hero.titlePrefix"
                  editable={editable}
                  onChange={(titlePrefix) => onChangeHero({ titlePrefix })}
                  className="block"
                />
                <span>
                  <EditableText
                    as="span"
                    value={hero.titleHighlight}
                    dataPath="hero.titleHighlight"
                    editable={editable}
                    onChange={(titleHighlight) => onChangeHero({ titleHighlight })}
                    className="bk-text-gradient"
                  />{' '}
                  <EditableText
                    as="span"
                    value={hero.titleSuffix}
                    dataPath="hero.titleSuffix"
                    editable={editable}
                    onChange={(titleSuffix) => onChangeHero({ titleSuffix })}
                  />
                </span>
              </h1>

              <EditableText
                as="p"
                value={hero.subtitle}
                dataPath="hero.subtitle"
                editable={editable}
                multiline
                onChange={(subtitle) => onChangeHero({ subtitle })}
                className={`mt-6 text-base sm:text-lg leading-[1.7] text-slate-600 max-w-[54ch] ${
                  layout === 'tengah' ? 'mx-auto' : ''
                }`}
              />

              {/* Tombol CTA Utama & Sekunder */}
              <div
                className={`mt-8 flex flex-wrap items-center gap-3.5 ${
                  layout === 'tengah' ? 'justify-center' : ''
                }`}
              >
                <a
                  href={safePrimary}
                  target={isExternalPrimary ? '_blank' : undefined}
                  rel={isExternalPrimary ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (editable) e.preventDefault();
                  }}
                  className="inline-flex items-center justify-center gap-2.5 px-7 py-4 text-sm sm:text-base font-bold text-white bk-btn-gradient bk-btn whitespace-nowrap"
                >
                  <Heart className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                  <EditableText
                    as="span"
                    value={hero.primaryCtaText}
                    dataPath="hero.primaryCtaText"
                    editable={editable}
                    onChange={(primaryCtaText) => onChangeHero({ primaryCtaText })}
                  />
                  <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </a>

                <a
                  href={safeSecondary}
                  target={isExternalSecondary ? '_blank' : undefined}
                  rel={isExternalSecondary ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (editable) e.preventDefault();
                  }}
                  className="inline-flex items-center justify-center gap-2.5 px-6 py-4 text-sm sm:text-base font-bold text-ink bg-white hover:bg-brand-50/70 border border-slate-200 bk-btn shadow-[0_4px_16px_-10px_rgba(11,19,36,0.12)] transition-colors whitespace-nowrap"
                >
                  <Users className="w-4 h-4 text-brand-500 shrink-0" aria-hidden="true" />
                  <EditableText
                    as="span"
                    value={hero.secondaryCtaText}
                    dataPath="hero.secondaryCtaText"
                    editable={editable}
                    onChange={(secondaryCtaText) => onChangeHero({ secondaryCtaText })}
                  />
                </a>

                {editable && (
                  <button
                    type="button"
                    onClick={onOpenHeroLinksEditor}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900/90 hover:bg-slate-900 rounded-lg"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Atur tautan CTA</span>
                  </button>
                )}
              </div>

              {/* Baris Kepercayaan Bawah */}
              <div
                className={`mt-9 pt-6 border-t border-slate-200/80 flex flex-wrap items-center gap-x-7 gap-y-3 text-xs sm:text-[13px] font-semibold text-slate-700 ${
                  layout === 'tengah' ? 'justify-center' : ''
                }`}
              >
                <div className="inline-flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                  <EditableText
                    as="span"
                    value={hero.trustOne}
                    dataPath="hero.trustOne"
                    editable={editable}
                    onChange={(trustOne) => onChangeHero({ trustOne })}
                  />
                </div>
                <div className="inline-flex items-center gap-2">
                  <Utensils className="w-4 h-4 text-brand-500 shrink-0" aria-hidden="true" />
                  <EditableText
                    as="span"
                    value={hero.trustTwo}
                    dataPath="hero.trustTwo"
                    editable={editable}
                    onChange={(trustTwo) => onChangeHero({ trustTwo })}
                  />
                </div>
                <div className="inline-flex items-center gap-2">
                  <Bike className="w-4 h-4 text-brand-700 shrink-0" aria-hidden="true" />
                  <EditableText
                    as="span"
                    value={hero.trustThree}
                    dataPath="hero.trustThree"
                    editable={editable}
                    onChange={(trustThree) => onChangeHero({ trustThree })}
                  />
                </div>
              </div>
            </FadeIn>
          </div>

          {/* Kolom Media: Foto Berbingkai Putih + Glow Biru + Kartu Stat Melayang Bawah */}
          <div
            className={
              layout === 'tengah'
                ? 'w-full max-w-2xl mx-auto'
                : layout === 'kanan-kiri'
                  ? 'lg:col-span-5 lg:order-1'
                  : 'lg:col-span-5'
            }
          >
            <FadeIn delayMs={90}>
              <div className="relative rounded-[1.75rem] border-[5px] border-white bg-brand-100/70 bk-hero-frame-glow overflow-hidden aspect-[4/3.6]">
                <ResilientImage
                  src={hero.imageUrl}
                  alt={hero.imageAlt || 'Dokumentasi kegiatan Berbagi Kebikean'}
                  fallbackTitle="Berbagi Kebikean"
                  priority
                  editable={editable}
                  uploadFolder="hero"
                  onUploadFile={onUploadHeroImage}
                  wrapperClassName="w-full h-full relative"
                  className="w-full h-full object-cover object-center"
                />

                {/* Kartu Overlay Ringkasan Porsi Tersalurkan */}
                <div
                  className={`absolute inset-x-4 ${
                    editable ? 'bottom-14' : 'bottom-4'
                  } z-10 bk-glass rounded-2xl px-4 py-3.5 border border-white/90 shadow-[0_12px_28px_-12px_rgba(11,19,36,0.22)] flex items-center justify-between gap-3`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{
                        backgroundImage:
                          'linear-gradient(135deg, rgb(var(--brand-500)) 0%, rgb(var(--brand-700)) 100%)',
                      }}
                    >
                      <Utensils className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <EditableText
                        as="p"
                        value={hero.cardLabel}
                        dataPath="hero.cardLabel"
                        editable={editable}
                        onChange={(cardLabel) => onChangeHero({ cardLabel })}
                        className="text-xs font-medium text-slate-500 truncate"
                      />
                      <p className="text-sm sm:text-base font-extrabold text-ink tabular-nums truncate">
                        {statDisplay}
                      </p>
                    </div>
                  </div>

                  <EditableText
                    as="span"
                    value={hero.cardTag}
                    dataPath="hero.cardTag"
                    editable={editable}
                    onChange={(cardTag) => onChangeHero({ cardTag })}
                    className="px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 text-xs font-bold whitespace-nowrap shrink-0"
                  />
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  );
}
