import type { MetaConfig, ThemeConfig } from '../types/content';
import { hexToRgbChannels, isValidHex, sanitizeImageUrl } from './security';
import { DEFAULT_THEME } from '../content/defaultContent';

const FONT_STACKS: Record<ThemeConfig['font'], string> = {
  'Plus Jakarta Sans': '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif',
  Poppins: '"Poppins", ui-sans-serif, system-ui, sans-serif',
  Nunito: '"Nunito", ui-sans-serif, system-ui, sans-serif',
  Inter: '"Inter", ui-sans-serif, system-ui, sans-serif',
  'DM Sans': '"DM Sans", ui-sans-serif, system-ui, sans-serif',
  Outfit: '"Outfit", ui-sans-serif, system-ui, sans-serif',
};

const FONT_SCALES: Record<ThemeConfig['fontScale'], string> = {
  kecil: '15px',
  normal: '16px',
  besar: '17px',
};

const RADIUS_TOKENS: Record<ThemeConfig['radius'], { card: string; btn: string; media: string }> = {
  tajam: { card: '0.25rem', btn: '0.25rem', media: '0.25rem' },
  kecil: { card: '0.625rem', btn: '0.375rem', media: '0.5rem' },
  sedang: { card: '1.25rem', btn: '0.75rem', media: '1rem' },
  besar: { card: '1.75rem', btn: '1.05rem', media: '1.35rem' },
  bulat: { card: '2.25rem', btn: '9999px', media: '1.75rem' },
};

function safeHex(val: string | undefined, fallback: string): string {
  return val && isValidHex(val) ? val.trim() : fallback;
}

/**
 * Terapkan seluruh variabel tema & antarmuka ke :root secara langsung (realtime tanpa reload).
 * Hanya menerima nilai tervalidasi (hex 6-digit & token enum) tanpa injeksi CSS mentah.
 */
export function applyThemeToDocument(theme: ThemeConfig): void {
  const root = document.documentElement;
  root.style.setProperty('--brand-50', hexToRgbChannels(theme.brand50, hexToRgbChannels(DEFAULT_THEME.brand50)));
  root.style.setProperty('--brand-100', hexToRgbChannels(theme.brand100, hexToRgbChannels(DEFAULT_THEME.brand100)));
  root.style.setProperty('--brand-300', hexToRgbChannels(theme.brand300, hexToRgbChannels(DEFAULT_THEME.brand300)));
  root.style.setProperty('--brand-500', hexToRgbChannels(theme.brand500, hexToRgbChannels(DEFAULT_THEME.brand500)));
  root.style.setProperty('--brand-700', hexToRgbChannels(theme.brand700, hexToRgbChannels(DEFAULT_THEME.brand700)));
  root.style.setProperty('--mint-100', hexToRgbChannels(theme.mint100, hexToRgbChannels(DEFAULT_THEME.mint100)));
  root.style.setProperty('--mint-300', hexToRgbChannels(theme.mint300, hexToRgbChannels(DEFAULT_THEME.mint300)));

  root.style.setProperty('--canvas-bg', safeHex(theme.canvasBg, DEFAULT_THEME.canvasBg));
  root.style.setProperty('--surface-bg', safeHex(theme.surfaceBg, DEFAULT_THEME.surfaceBg));
  root.style.setProperty('--ink-color', safeHex(theme.inkColor, DEFAULT_THEME.inkColor));
  root.style.setProperty('--muted-color', safeHex(theme.mutedColor, DEFAULT_THEME.mutedColor));
  root.style.setProperty('--footer-bg', safeHex(theme.footerBg, DEFAULT_THEME.footerBg));
  root.style.setProperty('--footer-text', safeHex(theme.footerText, DEFAULT_THEME.footerText));

  const fontStack = FONT_STACKS[theme.font] ?? FONT_STACKS['Plus Jakarta Sans'];
  root.style.setProperty('--font-brand', fontStack);
  root.style.fontSize = FONT_SCALES[theme.fontScale] ?? FONT_SCALES.normal;

  const radius = RADIUS_TOKENS[theme.radius] ?? RADIUS_TOKENS.besar;
  root.style.setProperty('--radius-card', radius.card);
  root.style.setProperty('--radius-btn', radius.btn);
  root.style.setProperty('--radius-media', radius.media);

  root.dataset.btnStyle = theme.buttonStyle ?? 'gradasi';
  root.dataset.cardShadow = theme.cardShadow ?? 'halus';
  root.dataset.density = theme.density ?? 'normal';
}

function setMetaTag(selector: string, attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

/**
 * Perbarui judul tab, meta deskripsi SEO, dan Open Graph secara aman.
 */
export function applyMetaToDocument(meta: MetaConfig): void {
  if (meta.title) {
    document.title = meta.title;
    setMetaTag('meta[property="og:title"]', 'property', 'og:title', meta.title);
  }
  if (meta.description) {
    setMetaTag('meta[name="description"]', 'name', 'description', meta.description);
    setMetaTag('meta[property="og:description"]', 'property', 'og:description', meta.description);
  }
  const safeOg = sanitizeImageUrl(meta.ogImage);
  if (safeOg) {
    const absoluteUrl = safeOg.startsWith('/') ? `${window.location.origin}${safeOg}` : safeOg;
    setMetaTag('meta[property="og:image"]', 'property', 'og:image', absoluteUrl);
  }
}
