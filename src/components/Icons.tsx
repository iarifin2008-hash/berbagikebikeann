import {
  Award,
  Bike,
  Calendar,
  Clock,
  Compass,
  Globe,
  Heart,
  Mail,
  MapPin,
  ShieldCheck,
  Smile,
  Sun,
  Users,
  Utensils,
  Youtube,
} from 'lucide-react';
import type { IconKey } from '../types/content';

export const ICON_OPTIONS: { value: IconKey; label: string }[] = [
  { value: 'bike', label: 'Sepeda' },
  { value: 'utensils', label: 'Makanan' },
  { value: 'heart', label: 'Kepedulian' },
  { value: 'users', label: 'Relawan' },
  { value: 'shield', label: 'Transparan' },
  { value: 'compass', label: 'Rute / Jarak' },
  { value: 'map-pin', label: 'Lokasi' },
  { value: 'sun', label: 'Pagi / Harapan' },
  { value: 'calendar', label: 'Agenda' },
  { value: 'award', label: 'Apresiasi' },
  { value: 'clock', label: 'Waktu' },
  { value: 'smile', label: 'Senyum' },
  { value: 'globe', label: 'Website' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'mail', label: 'Email' },
];

export function CommunityIcon({
  name,
  className = 'w-5 h-5',
}: {
  name: IconKey | string;
  className?: string;
}) {
  switch (name) {
    case 'bike':
      return <Bike className={className} aria-hidden="true" />;
    case 'heart':
      return <Heart className={className} aria-hidden="true" />;
    case 'utensils':
      return <Utensils className={className} aria-hidden="true" />;
    case 'users':
      return <Users className={className} aria-hidden="true" />;
    case 'map-pin':
      return <MapPin className={className} aria-hidden="true" />;
    case 'shield':
      return <ShieldCheck className={className} aria-hidden="true" />;
    case 'sun':
      return <Sun className={className} aria-hidden="true" />;
    case 'calendar':
      return <Calendar className={className} aria-hidden="true" />;
    case 'award':
      return <Award className={className} aria-hidden="true" />;
    case 'clock':
      return <Clock className={className} aria-hidden="true" />;
    case 'smile':
      return <Smile className={className} aria-hidden="true" />;
    case 'compass':
      return <Compass className={className} aria-hidden="true" />;
    case 'youtube':
      return <Youtube className={className} aria-hidden="true" />;
    case 'mail':
      return <Mail className={className} aria-hidden="true" />;
    default:
      return <Globe className={className} aria-hidden="true" />;
  }
}

/**
 * Logo mark bawaan Berbagi Kebikean — ikon sepeda putih di dalam squircle gradasi biru cerah.
 */
export function BrandLogoMark({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-2xl text-white shadow-[0_6px_16px_-4px_rgb(var(--brand-500)/0.55)] shrink-0 ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(135deg, rgb(var(--brand-500)) 0%, rgb(var(--brand-700)) 100%)',
      }}
    >
      <Bike className="w-[56%] h-[56%]" strokeWidth={2.2} />
    </span>
  );
}

export function InstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={className} aria-hidden="true">
      <rect x="2.75" y="2.75" width="18.5" height="18.5" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function TikTokIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M19.32 6.55a4.83 4.83 0 0 1-3.44-1.42A4.8 4.8 0 0 1 14.47 2h-3.13v13.28a2.76 2.76 0 1 1-1.95-2.64V9.46a5.9 5.9 0 1 0 5.08 5.84V8.53a7.9 7.9 0 0 0 4.85 1.66V6.55Z" />
    </svg>
  );
}

export function WhatsAppIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.46 15.04L2 22l5.12-1.54A9.92 9.92 0 1 0 12.04 2Zm5.78 14.02c-.24.68-1.4 1.3-1.94 1.38-.5.08-1.14.11-1.84-.11-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.3-5.06-4.5-.15-.2-1.2-1.6-1.2-3.05s.76-2.16 1.03-2.46c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.84 2.06.92 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.3.76 1.26 1.64 2.04 1.13 1 2.07 1.31 2.37 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.49.22.56.34.07.12.07.72-.17 1.4Z" />
    </svg>
  );
}
