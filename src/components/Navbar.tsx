import { useEffect, useId, useState, type ChangeEvent } from 'react';
import { Heart, ImagePlus, Loader2, Menu, Pencil, X } from 'lucide-react';
import type { BrandConfig, HeaderStyleOption, NavItem } from '../types/content';
import { sanitizeHref, sanitizeImageUrl } from '../lib/security';
import { BrandLogoMark } from './Icons';
import { EditableText } from './EditableText';

interface NavbarProps {
  brand: BrandConfig;
  navItems: NavItem[];
  ctaLabel: string;
  ctaTarget: string;
  activeSection: string;
  headerStyle?: HeaderStyleOption;
  headerSticky?: boolean;
  editable: boolean;
  onUpdateBrandName: (name: string) => void;
  onUpdateCtaLabel: (label: string) => void;
  onUploadLogo: (file: File, onProgress: (pct: number) => void) => Promise<void>;
  onOpenNavEditor: () => void;
}

export function Navbar({
  brand,
  navItems,
  ctaLabel,
  ctaTarget,
  activeSection,
  headerStyle = 'putih',
  headerSticky = true,
  editable,
  onUpdateBrandName,
  onUpdateCtaLabel,
  onUploadLogo,
  onOpenNavEditor,
}: NavbarProps) {
  const logoInputId = useId();
  const [scrolled, setScrolled] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [logoProgress, setLogoProgress] = useState<number | null>(null);

  const safeLogo = sanitizeImageUrl(brand.logoUrl);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const handleLogoFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLogoProgress(12);
    try {
      await onUploadLogo(file, (pct) => setLogoProgress(pct));
    } finally {
      window.setTimeout(() => setLogoProgress(null), 350);
    }
  };

  return (
    <>
      <header
        className={`${headerSticky ? 'sticky top-0' : 'relative'} z-40 transition-all duration-200 ${
          headerStyle === 'berwarna'
            ? 'bg-brand-50/95 backdrop-blur-md border-b border-brand-100'
            : headerStyle === 'kaca'
              ? 'bg-surface/75 backdrop-blur-lg border-b border-brand-100/70'
              : scrolled
                ? 'bg-surface/95 backdrop-blur-md border-b border-brand-100 shadow-[0_4px_24px_-12px_rgba(11,19,36,0.08)]'
                : 'bg-surface border-b border-brand-100/70'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-6">
          {/* Zona 1: Logo sepeda biru cerah + Wordmark satu baris */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="#hero"
              className="flex items-center gap-3 text-ink hover:text-brand-700 transition-colors whitespace-nowrap shrink-0"
              onClick={(e) => {
                if (editable) e.preventDefault();
              }}
            >
              {safeLogo ? (
                <img
                  src={safeLogo}
                  alt={`Logo ${brand.name}`}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-2xl object-cover shrink-0 shadow-xs"
                />
              ) : (
                <BrandLogoMark className="w-10 h-10" />
              )}
              <EditableText
                as="span"
                value={brand.name}
                dataPath="brand.name"
                editable={editable}
                onChange={onUpdateBrandName}
                className="text-base sm:text-lg font-extrabold tracking-tight text-ink whitespace-nowrap shrink-0"
              />
            </a>

            {editable && (
              <>
                <input
                  id={logoInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  onChange={handleLogoFile}
                  disabled={logoProgress !== null}
                />
                <label
                  htmlFor={logoInputId}
                  title="Ganti logo"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-slate-900/90 hover:bg-slate-900 rounded cursor-pointer whitespace-nowrap"
                >
                  {logoProgress !== null ? (
                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <ImagePlus className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">Logo</span>
                </label>
              </>
            )}
          </div>

          {/* Zona 2: Navigasi rapi satu baris tanpa patah */}
          <nav aria-label="Navigasi utama" className="hidden lg:flex items-center gap-6 min-w-0">
            {navItems.map((item) => {
              const safeTarget = sanitizeHref(item.target, '#hero');
              const sectionKey = safeTarget.startsWith('#') ? safeTarget.slice(1) : '';
              const isActive = sectionKey !== '' && activeSection === sectionKey;
              return (
                <a
                  key={item.id}
                  href={safeTarget}
                  className={`relative py-1.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive ? 'text-brand-700' : 'text-slate-600 hover:text-ink'
                  }`}
                >
                  {item.label}
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-0.5 h-0.5 bg-brand-500 rounded-full transition-transform duration-200 origin-left ${
                      isActive ? 'scale-x-100' : 'scale-x-0'
                    }`}
                  />
                </a>
              );
            })}
            {editable && (
              <button
                type="button"
                onClick={onOpenNavEditor}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-slate-900/90 hover:bg-slate-900 rounded whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3 h-3" aria-hidden="true" />
                <span>Menu</span>
              </button>
            )}
          </nav>

          {/* Zona 3: 1 tombol aksi utama gradasi biru + hamburger mobile */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={sanitizeHref(ctaTarget, '#donasi')}
              onClick={(e) => {
                if (editable) e.preventDefault();
              }}
              className="hidden sm:inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold text-white bk-btn-gradient bk-btn whitespace-nowrap shrink-0"
            >
              <Heart className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              <EditableText
                as="span"
                value={ctaLabel}
                dataPath="navCtaLabel"
                editable={editable}
                onChange={onUpdateCtaLabel}
                className="whitespace-nowrap"
              />
            </a>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Buka menu navigasi"
              aria-expanded={drawerOpen}
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 text-slate-700 hover:text-ink hover:bg-brand-50 bk-btn transition-colors"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Drawer Navigasi Mobile / Tablet */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu navigasi">
          <div
            className="fixed inset-0 bg-ink/45 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="fixed inset-y-0 right-0 w-[min(84vw,320px)] bg-white shadow-2xl border-l border-slate-100 flex flex-col p-6">
            <div className="flex items-center justify-between pb-5 border-b border-slate-100">
              <div className="flex items-center gap-2.5 min-w-0">
                {safeLogo ? (
                  <img
                    src={safeLogo}
                    alt={`Logo ${brand.name}`}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-xl object-cover shrink-0"
                  />
                ) : (
                  <BrandLogoMark className="w-8 h-8" />
                )}
                <span className="text-base font-extrabold text-ink truncate">{brand.name}</span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup menu navigasi"
                className="inline-flex items-center justify-center w-10 h-10 text-slate-600 hover:text-ink hover:bg-slate-100 bk-btn"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Navigasi mobile" className="flex flex-col gap-1 py-6 flex-1 overflow-y-auto">
              {navItems.map((item) => {
                const safeTarget = sanitizeHref(item.target, '#hero');
                const sectionKey = safeTarget.startsWith('#') ? safeTarget.slice(1) : '';
                const isActive = sectionKey !== '' && activeSection === sectionKey;
                return (
                  <a
                    key={item.id}
                    href={safeTarget}
                    onClick={() => setDrawerOpen(false)}
                    className={`px-3.5 py-3 text-base font-semibold bk-btn transition-colors ${
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
              {editable && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenNavEditor();
                  }}
                  className="mt-2 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 bk-btn"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                  <span>Kelola Menu</span>
                </button>
              )}
            </nav>

            <a
              href={sanitizeHref(ctaTarget, '#donasi')}
              onClick={() => setDrawerOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bk-btn-gradient bk-btn"
            >
              <Heart className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
              <span>{ctaLabel}</span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
