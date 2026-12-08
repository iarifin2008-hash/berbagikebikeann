import { useEffect, useState } from 'react';
import {
  ArrowUp,
  Heart,
  KeyRound,
  Mail,
  MapPin,
  MessageCircleHeart,
  Pencil,
  Phone,
} from 'lucide-react';
import type { BrandConfig, FooterConfig, NavItem, SocialConfig } from '../types/content';
import {
  buildWhatsAppUrl,
  sanitizeHref,
  sanitizeImageUrl,
  sanitizeWhatsAppNumber,
} from '../lib/security';
import { BrandLogoMark, CommunityIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from './Icons';
import { EditableText } from './EditableText';

interface FooterProps {
  brand: BrandConfig;
  footer: FooterConfig;
  navItems: NavItem[];
  social: SocialConfig;
  isAdmin: boolean;
  editable: boolean;
  showChatShortcut: boolean;
  showFloatingWa?: boolean;
  showBackToTop?: boolean;
  unreadChatCount: number;
  onChangeBrandTagline: (tagline: string) => void;
  onChangeFooter: (patch: Partial<FooterConfig>) => void;
  onOpenSocialEditor: () => void;
  onOpenAdminLogin: () => void;
}

function formatDisplayPhone(raw: string): string {
  const digits = sanitizeWhatsAppNumber(raw);
  if (!digits) return '';
  if (digits.startsWith('62') && digits.length >= 11) {
    const rest = digits.slice(2);
    return `+62 ${rest.slice(0, 3)}-${rest.slice(3, 7)}-${rest.slice(7)}`;
  }
  return `+${digits}`;
}

function extractHandle(url: string, fallback: string): string {
  try {
    const parsed = new URL(url);
    const seg = parsed.pathname.split('/').filter(Boolean)[0];
    if (!seg) return fallback;
    return seg.startsWith('@') ? seg : `@${seg}`;
  } catch {
    return fallback;
  }
}

export function Footer({
  brand,
  footer,
  navItems,
  social,
  isAdmin,
  editable,
  showChatShortcut,
  showFloatingWa = true,
  showBackToTop = true,
  unreadChatCount,
  onChangeBrandTagline,
  onChangeFooter,
  onOpenSocialEditor,
  onOpenAdminLogin,
}: FooterProps) {
  const [showTop, setShowTop] = useState(false);
  const currentYear = new Date().getFullYear();
  const safeLogo = sanitizeImageUrl(brand.logoUrl);
  const safeIg = sanitizeHref(social.instagram, '');
  const safeTiktok = sanitizeHref(social.tiktok, '');
  const safeWa = buildWhatsAppUrl(
    social.whatsapp,
    `Halo admin ${brand.name}, saya ingin bertanya mengenai kegiatan atau donasi.`
  );
  const displayPhone = formatDisplayPhone(social.whatsapp);
  const igHandle = extractHandle(social.instagram, '@berbagikebikean');
  const tiktokHandle = extractHandle(social.tiktok, '@berbagikebikean');

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 460);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const floatingBottomClass = isAdmin ? 'bottom-24' : 'bottom-5';

  return (
    <>
      <footer
        id="kontak"
        className={`bk-footer-surface pt-16 ${isAdmin ? 'pb-28' : 'pb-10'}`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-12 border-b border-slate-800/90">
            {/* Kolom 1: Brand & Slogan Gerakan */}
            <div className="lg:col-span-4">
              <div className="flex items-center gap-3">
                {safeLogo ? (
                  <img
                    src={safeLogo}
                    alt={`Logo ${brand.name}`}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-2xl object-cover shrink-0"
                  />
                ) : (
                  <BrandLogoMark className="w-10 h-10" />
                )}
                <span className="text-xl font-extrabold text-white tracking-tight">
                  {brand.name}
                </span>
              </div>

              <EditableText
                as="p"
                value={footer.description}
                dataPath="footer.description"
                editable={editable}
                multiline
                onChange={(description) => onChangeFooter({ description })}
                className="mt-5 text-sm text-slate-400 leading-relaxed max-w-sm"
              />

              <div className="mt-5">
                <EditableText
                  as="p"
                  value={footer.sloganLabel}
                  dataPath="footer.sloganLabel"
                  editable={editable}
                  onChange={(sloganLabel) => onChangeFooter({ sloganLabel })}
                  className="text-xs font-bold text-white"
                />
                <p className="mt-1 text-sm italic text-sky-400">
                  &ldquo;
                  <EditableText
                    as="span"
                    value={brand.tagline}
                    dataPath="brand.tagline"
                    editable={editable}
                    onChange={onChangeBrandTagline}
                  />
                  &rdquo;
                </p>
              </div>
            </div>

            {/* Kolom 2: Navigasi Cepat */}
            <div className="lg:col-span-2">
              <EditableText
                as="h3"
                value={footer.navHeading}
                dataPath="footer.navHeading"
                editable={editable}
                onChange={(navHeading) => onChangeFooter({ navHeading })}
                className="text-xs font-extrabold tracking-wider uppercase text-white mb-4"
              />
              <ul className="space-y-2.5 text-sm text-slate-400">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <a
                      href={sanitizeHref(item.target, '#hero')}
                      className="hover:text-sky-400 transition-colors"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Kolom 3: Kontak & Narahubung */}
            <div className="lg:col-span-3">
              <EditableText
                as="h3"
                value={footer.contactHeading}
                dataPath="footer.contactHeading"
                editable={editable}
                onChange={(contactHeading) => onChangeFooter({ contactHeading })}
                className="text-xs font-extrabold tracking-wider uppercase text-white mb-4"
              />
              <ul className="space-y-4 text-sm">
                {displayPhone && (
                  <li className="flex items-start gap-3">
                    <Phone className="w-4 h-4 text-sky-400 shrink-0 mt-1" aria-hidden="true" />
                    <div>
                      <EditableText
                        as="p"
                        value={footer.whatsappLabel}
                        dataPath="footer.whatsappLabel"
                        editable={editable}
                        onChange={(whatsappLabel) => onChangeFooter({ whatsappLabel })}
                        className="text-xs font-bold text-white"
                      />
                      <a
                        href={safeWa}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-400 hover:text-sky-400 tabular-nums transition-colors"
                      >
                        {displayPhone}
                      </a>
                    </div>
                  </li>
                )}

                <li className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-sky-400 shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0">
                    <EditableText
                      as="p"
                      value={footer.emailLabel}
                      dataPath="footer.emailLabel"
                      editable={editable}
                      onChange={(emailLabel) => onChangeFooter({ emailLabel })}
                      className="text-xs font-bold text-white"
                    />
                    <EditableText
                      as="p"
                      value={footer.email}
                      dataPath="footer.email"
                      editable={editable}
                      onChange={(email) => onChangeFooter({ email })}
                      className="text-slate-400 break-all"
                    />
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-sky-400 shrink-0 mt-1" aria-hidden="true" />
                  <div className="min-w-0">
                    <EditableText
                      as="p"
                      value={footer.addressLabel}
                      dataPath="footer.addressLabel"
                      editable={editable}
                      onChange={(addressLabel) => onChangeFooter({ addressLabel })}
                      className="text-xs font-bold text-white"
                    />
                    <EditableText
                      as="p"
                      value={footer.address}
                      dataPath="footer.address"
                      editable={editable}
                      multiline
                      onChange={(address) => onChangeFooter({ address })}
                      className="text-slate-400 leading-relaxed"
                    />
                  </div>
                </li>
              </ul>
            </div>

            {/* Kolom 4: Media Sosial Resmi (tombol gelap memanjang seperti referensi) */}
            <div className="lg:col-span-3">
              <div className="flex items-center justify-between gap-2 mb-4">
                <EditableText
                  as="h3"
                  value={footer.socialHeading}
                  dataPath="footer.socialHeading"
                  editable={editable}
                  onChange={(socialHeading) => onChangeFooter({ socialHeading })}
                  className="text-xs font-extrabold tracking-wider uppercase text-white"
                />
                {editable && (
                  <button
                    type="button"
                    onClick={onOpenSocialEditor}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>Atur</span>
                  </button>
                )}
              </div>

              <EditableText
                as="p"
                value={footer.socialIntro}
                dataPath="footer.socialIntro"
                editable={editable}
                multiline
                onChange={(socialIntro) => onChangeFooter({ socialIntro })}
                className="text-xs text-slate-400 leading-relaxed mb-4"
              />

              <div className="space-y-2.5">
                {safeIg && safeIg !== '#' && (
                  <a
                    href={safeIg}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Instagram ${brand.name}`}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-[#152036] hover:bg-[#1C2A46] border border-slate-700/60 text-sm font-medium text-slate-200 transition-colors"
                  >
                    <InstagramIcon className="w-4 h-4 text-pink-400 shrink-0" />
                    <span className="truncate">Instagram: {igHandle}</span>
                  </a>
                )}

                {safeTiktok && safeTiktok !== '#' && (
                  <a
                    href={safeTiktok}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`TikTok ${brand.name}`}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-[#152036] hover:bg-[#1C2A46] border border-slate-700/60 text-sm font-medium text-slate-200 transition-colors"
                  >
                    <TikTokIcon className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="truncate">TikTok: {tiktokHandle}</span>
                  </a>
                )}

                {social.whatsapp && (
                  <a
                    href={safeWa}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Chat WhatsApp Admin ${brand.name}`}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-[#152036] hover:bg-[#1C2A46] border border-slate-700/60 text-sm font-medium text-slate-200 transition-colors"
                  >
                    <WhatsAppIcon className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">Chat WhatsApp Admin</span>
                  </a>
                )}

                {social.extra.map((link) => {
                  const safeUrl = sanitizeHref(link.url, '');
                  if (!safeUrl || safeUrl === '#') return null;
                  return (
                    <a
                      key={link.id}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-[#152036] hover:bg-[#1C2A46] border border-slate-700/60 text-sm font-medium text-slate-200 transition-colors"
                    >
                      <CommunityIcon name={link.icon} className="w-4 h-4 text-sky-400 shrink-0" />
                      <span className="truncate">{link.label}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Baris Hak Cipta + Ikon Kunci Samar Tanpa Teks */}
          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <div className="flex items-center gap-2 text-center sm:text-left">
              <p>
                © {currentYear}{' '}
                <EditableText
                  as="span"
                  value={footer.copyrightText}
                  dataPath="footer.copyrightText"
                  editable={editable}
                  onChange={(copyrightText) => onChangeFooter({ copyrightText })}
                />
              </p>

              {!isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdminLogin}
                  aria-label="Akses"
                  className="inline-flex items-center justify-center w-7 h-7 rounded-full text-slate-600 hover:text-sky-400 hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                >
                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <p className="inline-flex items-center gap-1.5 text-slate-400">
              <EditableText
                as="span"
                value={footer.closingPrefix}
                dataPath="footer.closingPrefix"
                editable={editable}
                onChange={(closingPrefix) => onChangeFooter({ closingPrefix })}
              />
              <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500 shrink-0" aria-hidden="true" />
              <EditableText
                as="span"
                value={footer.closingNote}
                dataPath="footer.closingNote"
                editable={editable}
                onChange={(closingNote) => onChangeFooter({ closingNote })}
              />
            </p>
          </div>
        </div>
      </footer>

      {/* Tombol Melayang: Kembali ke Atas, Pintasan Dinding Pesan, & WhatsApp */}
      <div
        className={`fixed right-4 ${floatingBottomClass} z-30 flex flex-col items-end gap-2.5 transition-all duration-200`}
      >
        {showBackToTop && showTop && (
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="Kembali ke atas"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-white text-slate-700 hover:text-brand-700 border border-slate-200 shadow-md transition-transform hover:-translate-y-0.5"
          >
            <ArrowUp className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {showChatShortcut && (
          <a
            href="#pesan"
            aria-label={
              unreadChatCount > 0
                ? `Buka dinding pesan (${unreadChatCount} pesan baru)`
                : 'Buka dinding pesan'
            }
            className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bk-btn-gradient text-white transition-transform hover:-translate-y-0.5"
          >
            <MessageCircleHeart className="w-5 h-5" aria-hidden="true" />
            {unreadChatCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums flex items-center justify-center shadow-xs">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </a>
        )}

        {showFloatingWa && social.whatsapp && (
          <a
            href={safeWa}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Hubungi WhatsApp admin ${brand.name}`}
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg transition-transform hover:-translate-y-0.5"
          >
            <WhatsAppIcon className="w-5 h-5" />
          </a>
        )}
      </div>
    </>
  );
}
