/**
 * Skema tipe data utama untuk seluruh konten & pengaturan tampilan Berbagi Kebikean.
 */

export type FontOption =
  | 'Plus Jakarta Sans'
  | 'Poppins'
  | 'Nunito'
  | 'Inter'
  | 'DM Sans'
  | 'Outfit';
export type RadiusOption = 'tajam' | 'kecil' | 'sedang' | 'besar' | 'bulat';
export type ButtonStyleOption = 'gradasi' | 'solid' | 'outline';
export type CardShadowOption = 'datar' | 'halus' | 'tegas';
export type DensityOption = 'ringkas' | 'normal' | 'lega';
export type HeaderStyleOption = 'putih' | 'kaca' | 'berwarna';
export type HeroLayoutOption = 'kiri-kanan' | 'kanan-kiri' | 'tengah';
export type FontScaleOption = 'kecil' | 'normal' | 'besar';
export type SectionId = 'hero' | 'tentang' | 'donasi' | 'kegiatan' | 'dampak' | 'dokumentasi' | 'pesan';
export type EventStatus = 'Segera' | 'Berlangsung' | 'Selesai';
export type ChatCategory = 'Titip Salam' | 'Doa & Dukungan' | 'Sapa Relawan' | 'Tanya Donasi';

export type IconKey =
  | 'bike'
  | 'heart'
  | 'utensils'
  | 'users'
  | 'map-pin'
  | 'shield'
  | 'sun'
  | 'calendar'
  | 'award'
  | 'clock'
  | 'smile'
  | 'compass'
  | 'globe'
  | 'youtube'
  | 'mail';

export interface ThemeConfig {
  brand50: string;
  brand100: string;
  brand300: string;
  brand500: string;
  brand700: string;
  mint100: string;
  mint300: string;
  canvasBg: string;
  surfaceBg: string;
  inkColor: string;
  mutedColor: string;
  footerBg: string;
  footerText: string;
  font: FontOption;
  fontScale: FontScaleOption;
  radius: RadiusOption;
  buttonStyle: ButtonStyleOption;
  cardShadow: CardShadowOption;
  density: DensityOption;
  headerStyle: HeaderStyleOption;
  headerSticky: boolean;
  heroLayout: HeroLayoutOption;
  showFloatingWa: boolean;
  showFloatingChat: boolean;
  showBackToTop: boolean;
}

export interface MetaConfig {
  title: string;
  description: string;
  ogImage: string;
}

export interface SectionConfig {
  id: SectionId;
  label: string;
  visible: boolean;
}

export interface BrandConfig {
  name: string;
  tagline: string;
  logoUrl: string;
}

export interface NavItem {
  id: string;
  label: string;
  target: string;
}

export interface HeroConfig {
  badge: string;
  titlePrefix: string;
  titleHighlight: string;
  titleSuffix: string;
  subtitle: string;
  primaryCtaText: string;
  primaryCtaTarget: string;
  secondaryCtaText: string;
  secondaryCtaTarget: string;
  imageUrl: string;
  imageAlt: string;
  imageCaption: string;
  cardLabel: string;
  cardTag: string;
  trustOne: string;
  trustTwo: string;
  trustThree: string;
}

export interface GoalItem {
  id: string;
  icon: IconKey;
  title: string;
  description: string;
}

export interface AboutConfig {
  kicker: string;
  title: string;
  background: string;
  imageUrl: string;
  imageAlt: string;
  philosophyTitle: string;
  philosophyQuote: string;
  visionTitle: string;
  vision: string;
  missionTitle: string;
  mission: string;
  goals: GoalItem[];
}

export interface BankAccount {
  id: string;
  bank: string;
  number: string;
  holder: string;
}

export interface DonationConfig {
  kicker: string;
  title: string;
  subtitle: string;
  accounts: BankAccount[];
  qrisUrl: string;
  qrisCaption: string;
  pricePerPortion: number;
  quickAmounts: number[];
  whatsappTemplate: string;
  transparencyNote: string;
}

export interface EventItem {
  id: string;
  posterUrl: string;
  title: string;
  date: string;
  location: string;
  meetingPoint: string;
  description: string;
  status: EventStatus;
  ctaText: string;
  ctaUrl: string;
}

export interface EventsConfig {
  kicker: string;
  title: string;
  subtitle: string;
  items: EventItem[];
}

export interface StatItem {
  id: string;
  label: string;
  description: string;
  value: number;
  suffix: string;
  icon: IconKey;
}

export interface ImpactConfig {
  kicker: string;
  title: string;
  subtitle: string;
  stats: StatItem[];
  updatedAt: string;
}

export interface PhotoItem {
  id: string;
  url: string;
  caption: string;
}

export interface VideoItem {
  id: string;
  youtubeId: string;
  title: string;
}

export interface GalleryConfig {
  kicker: string;
  title: string;
  subtitle: string;
  photos: PhotoItem[];
  videosTitle: string;
  videos: VideoItem[];
}

export interface SocialLink {
  id: string;
  label: string;
  url: string;
  icon: IconKey;
}

export interface SocialConfig {
  instagram: string;
  tiktok: string;
  whatsapp: string;
  extra: SocialLink[];
}

export interface ChatConfig {
  kicker: string;
  title: string;
  subtitle: string;
  formTitle: string;
  placeholder: string;
  emptyText: string;
  helperNote: string;
}

export interface CommunityMessage {
  id: string;
  sender: string;
  city: string;
  category: ChatCategory | string;
  body: string;
  created_at: string;
}

export interface FooterConfig {
  description: string;
  sloganLabel: string;
  navHeading: string;
  contactHeading: string;
  whatsappLabel: string;
  emailLabel: string;
  addressLabel: string;
  socialHeading: string;
  socialIntro: string;
  email: string;
  address: string;
  copyrightText: string;
  closingPrefix: string;
  closingNote: string;
}

export interface SiteContent {
  theme: ThemeConfig;
  meta: MetaConfig;
  sections: SectionConfig[];
  brand: BrandConfig;
  nav: NavItem[];
  navCtaLabel: string;
  navCtaTarget: string;
  hero: HeroConfig;
  about: AboutConfig;
  donation: DonationConfig;
  events: EventsConfig;
  impact: ImpactConfig;
  gallery: GalleryConfig;
  chat: ChatConfig;
  social: SocialConfig;
  footer: FooterConfig;
}

export interface SiteContentRow {
  id: string;
  data: Partial<SiteContent>;
  version: number;
  updated_at: string;
  updated_by: string | null;
}

export interface HistoryEntry {
  id: number;
  content_id: string;
  data: Partial<SiteContent>;
  version: number;
  saved_at: string;
  saved_by: string | null;
}

export type RealtimeStatus = 'connected' | 'connecting' | 'disconnected' | 'unconfigured';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}
