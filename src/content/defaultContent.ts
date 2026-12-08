import type { SiteContent, ThemeConfig } from '../types/content';

/**
 * Tema bawaan biru cerah segar (sky -> azure) sesuai referensi desain Berbagi Kebikean.
 */
export const DEFAULT_THEME: ThemeConfig = {
  brand50: '#F2F9FF',
  brand100: '#DCEEFF',
  brand300: '#7BC4FF',
  brand500: '#0095FF',
  brand700: '#0062E6',
  mint100: '#DFF7F1',
  mint300: '#8CE0CD',
  canvasBg: '#F7FBFF',
  surfaceBg: '#FFFFFF',
  inkColor: '#0B1324',
  mutedColor: '#475569',
  footerBg: '#0B1324',
  footerText: '#CBD5E1',
  font: 'Plus Jakarta Sans',
  fontScale: 'normal',
  radius: 'besar',
  buttonStyle: 'gradasi',
  cardShadow: 'halus',
  density: 'normal',
  headerStyle: 'putih',
  headerSticky: true,
  heroLayout: 'kiri-kanan',
  showFloatingWa: true,
  showFloatingChat: true,
  showBackToTop: true,
};

export interface ThemePreset {
  id: string;
  name: string;
  colors: Pick<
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
    | 'footerBg'
  >;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'biru-kebikean',
    name: 'Biru Kebikean',
    colors: {
      brand50: '#F2F9FF',
      brand100: '#DCEEFF',
      brand300: '#7BC4FF',
      brand500: '#0095FF',
      brand700: '#0062E6',
      mint100: '#DFF7F1',
      mint300: '#8CE0CD',
      canvasBg: '#F7FBFF',
      surfaceBg: '#FFFFFF',
      inkColor: '#0B1324',
      footerBg: '#0B1324',
    },
  },
  {
    id: 'hijau-zamrud',
    name: 'Hijau Zamrud',
    colors: {
      brand50: '#ECFDF5',
      brand100: '#D1FAE5',
      brand300: '#6EE7B7',
      brand500: '#10B981',
      brand700: '#047857',
      mint100: '#E0F2FE',
      mint300: '#7DD3FC',
      canvasBg: '#F4FBF8',
      surfaceBg: '#FFFFFF',
      inkColor: '#062018',
      footerBg: '#062018',
    },
  },
  {
    id: 'teal-samudra',
    name: 'Teal Samudra',
    colors: {
      brand50: '#F0FDFA',
      brand100: '#CCFBF1',
      brand300: '#5EEAD4',
      brand500: '#14B8A6',
      brand700: '#0F766E',
      mint100: '#E0F2FE',
      mint300: '#7DD3FC',
      canvasBg: '#F4FCFB',
      surfaceBg: '#FFFFFF',
      inkColor: '#0A1E24',
      footerBg: '#0A1E24',
    },
  },
  {
    id: 'jingga-hangat',
    name: 'Jingga Hangat',
    colors: {
      brand50: '#FFF7ED',
      brand100: '#FFEDD5',
      brand300: '#FDBA74',
      brand500: '#F97316',
      brand700: '#C2410C',
      mint100: '#FEF3C7',
      mint300: '#FCD34D',
      canvasBg: '#FFFAF5',
      surfaceBg: '#FFFFFF',
      inkColor: '#1E140E',
      footerBg: '#1C1410',
    },
  },
  {
    id: 'indigo-modern',
    name: 'Indigo Modern',
    colors: {
      brand50: '#EEF2FF',
      brand100: '#E0E7FF',
      brand300: '#A5B4FC',
      brand500: '#6366F1',
      brand700: '#4338CA',
      mint100: '#F3E8FF',
      mint300: '#D8B4FE',
      canvasBg: '#F6F7FF',
      surfaceBg: '#FFFFFF',
      inkColor: '#11132A',
      footerBg: '#11132A',
    },
  },
  {
    id: 'slate-minimal',
    name: 'Slate Minimal',
    colors: {
      brand50: '#F8FAFC',
      brand100: '#E2E8F0',
      brand300: '#94A3B8',
      brand500: '#334155',
      brand700: '#0F172A',
      mint100: '#F1F5F9',
      mint300: '#CBD5E1',
      canvasBg: '#F8FAFC',
      surfaceBg: '#FFFFFF',
      inkColor: '#0F172A',
      footerBg: '#0F172A',
    },
  },
];

/**
 * DEFAULT_CONTENT — Isi awal website saat tabel public.site_content masih kosong ({}).
 * Catatan penting: Nama komunitas wajib tetap "Berbagi Kebikean".
 */
export const DEFAULT_CONTENT: SiteContent = {
  theme: { ...DEFAULT_THEME },
  meta: {
    title: 'Berbagi Kebikean — Mengayuh Harapan, Membagi Kebaikan',
    description:
      'Komunitas gowes sepeda keliling jalanan sambil membagikan makanan hangat dan bergizi untuk sesama. Rp 15.000 setara 1 porsi kebaikan.',
    ogImage: '/src/assets/images/hero_gowes_berbagi_1796739031942.jpg',
  },
  sections: [
    { id: 'hero', label: 'Beranda', visible: true },
    { id: 'dampak', label: 'Dampak Kebaikan', visible: true },
    { id: 'tentang', label: 'Tentang Kami', visible: true },
    { id: 'donasi', label: 'Donasi Bank & QRIS', visible: true },
    { id: 'kegiatan', label: 'Agenda Aksi', visible: true },
    { id: 'dokumentasi', label: 'Galeri Dokumentasi', visible: true },
    { id: 'pesan', label: 'Dinding Pesan', visible: true },
  ],
  brand: {
    name: 'Berbagi Kebikean',
    tagline: 'Mengayuh Harapan, Membagi Kebaikan',
    logoUrl: '',
  },
  nav: [
    { id: 'nav-tentang', label: 'Tentang', target: '#tentang' },
    { id: 'nav-donasi', label: 'Donasi', target: '#donasi' },
    { id: 'nav-kegiatan', label: 'Agenda', target: '#kegiatan' },
    { id: 'nav-dampak', label: 'Dampak', target: '#dampak' },
    { id: 'nav-dokumentasi', label: 'Galeri', target: '#dokumentasi' },
    { id: 'nav-pesan', label: 'Dinding Pesan', target: '#pesan' },
  ],
  navCtaLabel: 'Donasi Sekarang',
  navCtaTarget: '#donasi',
  hero: {
    badge: 'Gerakan Sosial Pesepeda Indonesia · 100% Amanah & Transparan',
    titlePrefix: 'Mengayuh Harapan,',
    titleHighlight: 'Membagi Kebaikan',
    titleSuffix: 'di Setiap Putaran Roda.',
    subtitle:
      'Komunitas Berbagi Kebikean mengantarkan makanan hangat dan bergizi menggunakan sepeda langsung ke tangan para pejuang jalanan, lansia dhuafa, dan pekerja kebersihan kota hingga pelosok gang sempit.',
    primaryCtaText: 'Donasi Sekarang',
    primaryCtaTarget: '#donasi',
    secondaryCtaText: 'Daftar Jadi Teman Kebaikan',
    secondaryCtaTarget:
      'https://wa.me/6288216419059?text=Halo%20Berbagi%20Kebikean%2C%20saya%20ingin%20daftar%20jadi%20Teman%20Kebaikan%20(relawan).',
    imageUrl: '/src/assets/images/hero_gowes_berbagi_1796739031942.jpg',
    imageAlt: 'Relawan Berbagi Kebikean mengayuh sepeda membawa kotak makanan hangat di pagi hari',
    imageCaption: 'Aksi rutin gowes pagi mengantar makanan langsung ke pekerja harian di tepi jalan.',
    cardLabel: 'Porsi Makanan',
    cardTag: 'Aksi Rutin',
    trustOne: 'Laporan Terbuka & Tervalidasi',
    trustTwo: 'Makanan Segar & Bergizi',
    trustThree: 'Nol Emisi Ramah Lingkungan',
  },
  impact: {
    kicker: 'Transparansi & Bukti Nyata',
    title: 'Capaian Kebaikan yang Kita Kayuh Bersama',
    subtitle:
      'Setiap rupiah donasi dan setiap kayuhan pedal diterjemahkan menjadi senyuman hangat saudara kita di jalanan.',
    stats: [
      {
        id: 'stat-1',
        label: 'Porsi Makanan',
        description: 'Menu bergizi & higienis siap santap',
        value: 4820,
        suffix: '+',
        icon: 'utensils',
      },
      {
        id: 'stat-2',
        label: 'Penerima Manfaat',
        description: 'Petugas kebersihan, lansia & pejuang jalanan',
        value: 200,
        suffix: '+',
        icon: 'heart',
      },
      {
        id: 'stat-3',
        label: 'Rute Aksi Berbagi',
        description: 'Menembus sudut kota & lorong gang',
        value: 48,
        suffix: '+',
        icon: 'compass',
      },
      {
        id: 'stat-4',
        label: 'Teman Kebaikan',
        description: 'Relawan & pesepeda yang siap mengayuh',
        value: 145,
        suffix: '+',
        icon: 'users',
      },
    ],
    updatedAt: 'Diperbarui Desember 2026',
  },
  about: {
    kicker: 'Misi & Latar Belakang',
    title: 'Mengapa Memilih Sepeda untuk Berbagi Kebaikan?',
    background:
      'Komunitas Berbagi Kebikean lahir dari sebuah kesadaran sederhana: di sepanjang jalanan kota yang ramai, ada banyak pejuang nafkah lansia, pemulung, dan petugas kebersihan yang sering kali melewatkan sarapan pagi demi menafkahi keluarga.',
    imageUrl: '/src/assets/images/gallery_konvoi_sepeda_1796739036510.jpg',
    imageAlt: 'Para pesepeda relawan Berbagi Kebikean menyusuri jalanan kota di pagi hari',
    philosophyTitle: 'Filosofi Gerakan',
    philosophyQuote:
      'Sepeda bukan sekadar alat transportasi, tetapi jembatan silaturahmi yang menyapa saudara kita tanpa sekat kaca mobil.',
    visionTitle: 'Visi Kami',
    vision:
      'Menjadikan budaya bersepeda sebagai gerakan sosial yang rutin, transparan, dan dekat dengan masyarakat di berbagai sudut kota.',
    missionTitle: 'Misi Kami',
    mission:
      'Menggalang donasi publik secara amanah, bermitra dengan dapur UMKM lokal, dan menyalurkannya langsung tepat sasaran tanpa perantara.',
    goals: [
      {
        id: 'goal-1',
        icon: 'bike',
        title: 'Menembus Gang & Lorong Sempit',
        description:
          'Sepeda memiliki kelincahan tinggi untuk masuk ke kawasan yang tidak terjangkau mobil, sehingga bantuan tersampaikan langsung tepat sasaran.',
      },
      {
        id: 'goal-2',
        icon: 'heart',
        title: 'Menjaga Martabat & Membangun Kedekatan',
        description:
          'Relawan turun langsung dari sadel sepeda, menyapa dengan senyum ramah, mengobrol, dan menyerahkan makanan dengan penuh rasa hormat.',
      },
      {
        id: 'goal-3',
        icon: 'utensils',
        title: 'Memberdayakan UMKM & Dapur Warga',
        description:
          'Setiap paket Rp 15.000 dipesan dari warung rumahan dan mitra lokal setiap subuh agar donasi memberi manfaat ganda.',
      },
      {
        id: 'goal-4',
        icon: 'shield',
        title: 'Laporan Transparan & Dapat Dipantau',
        description:
          'Rekap donasi, jumlah porsi terdistribusi, serta dokumentasi foto kegiatan rutin dibagikan di media sosial resmi kami.',
      },
    ],
  },
  donation: {
    kicker: 'Donasi Bank & QRIS',
    title: 'Rp 15.000 Setara Satu Porsi Makanan Hangat',
    subtitle:
      'Tidak ada nominal yang terlalu kecil. Pilih jumlah porsi melalui kalkulator di bawah, transfer ke rekening resmi atau pindai QRIS, lalu konfirmasi singkat via WhatsApp.',
    accounts: [
      {
        id: 'acc-1',
        bank: 'Bank BCA',
        number: '1234 5678 90',
        holder: 'Komunitas Berbagi Kebikean',
      },
      {
        id: 'acc-2',
        bank: 'Bank Syariah Indonesia (BSI)',
        number: '7123 4567 89',
        holder: 'Komunitas Berbagi Kebikean',
      },
    ],
    qrisUrl: '',
    qrisCaption: 'QRIS Resmi Berbagi Kebikean — Klik gambar untuk memperbesar atau unduh.',
    pricePerPortion: 15000,
    quickAmounts: [15000, 30000, 75000, 150000, 300000],
    whatsappTemplate:
      'Halo admin Berbagi Kebikean, saya ingin konfirmasi donasi sebesar {nominal} (setara ± {porsi} porsi makanan). Berikut saya lampirkan bukti transfernya. Terima kasih!',
    transparencyNote:
      '100% dana donasi dialokasikan untuk pengadaan makanan dan minuman siap santap. Biaya operasional sepeda dan perlengkapan ditanggung mandiri oleh para relawan.',
  },
  events: {
    kicker: 'Agenda Aksi',
    title: 'Ikut Mengayuh & Berbagi Bersama Kami',
    subtitle:
      'Terbuka untuk semua jenis sepeda—lipat, komuter, MTB, maupun road bike. Kecepatan santai, rute aman, dan penuh keakraban.',
    items: [
      {
        id: 'evt-1',
        posterUrl: '/src/assets/images/event_gowes_subuh_1796739032363.jpg',
        title: 'Gowes Subuh Berbagi #97 — Rute Pusat Kota',
        date: 'Minggu, 13 Desember 2026 · 05.30 WIB',
        location: 'Koridor Stasiun, Pasar Pagi & Alun-Alun',
        meetingPoint: 'Taman Kota Pintu Utara',
        description:
          'Target distribusi 120 porsi sarapan hangat untuk petugas kebersihan, tukang becak, dan pedagang pasar pagi. Estimasi jarak santai 14 km.',
        status: 'Segera',
        ctaText: 'Daftar Relawan',
        ctaUrl:
          'https://wa.me/6288216419059?text=Halo%20Berbagi%20Kebikean%2C%20saya%20ingin%20daftar%20relawan%20Gowes%20Subuh%20Berbagi%20%2397',
      },
      {
        id: 'evt-2',
        posterUrl: '/src/assets/images/event_jumat_berkah_1796739032942.jpg',
        title: 'Jumat Berkah On Wheels — Zona Timur',
        date: 'Jumat, 18 Desember 2026 · 06.00 WIB',
        location: 'Terminal Lama & Ruas Jalan Protokol Timur',
        meetingPoint: 'Pelataran Masjid Agung',
        description:
          'Berbagi 80 paket nasi kuning dan air mineral hasil masak mitra dapur warga. Cocok bagi relawan baru yang ingin mencoba rute datar 10 km.',
        status: 'Segera',
        ctaText: 'Daftar Relawan',
        ctaUrl:
          'https://wa.me/6288216419059?text=Halo%20Berbagi%20Kebikean%2C%20saya%20ingin%20daftar%20relawan%20Jumat%20Berkah%20On%20Wheels',
      },
      {
        id: 'evt-3',
        posterUrl: '/src/assets/images/gallery_konvoi_sepeda_1796739036510.jpg',
        title: 'Gowes Akhir Pekan #96 — Zona Selatan',
        date: 'Minggu, 6 Desember 2026 · 05.30 WIB',
        location: 'Pasar Induk & Kawasan Permukiman Selatan',
        meetingPoint: 'Bundaran Taman Selatan',
        description:
          'Alhamdulillah telah tersalurkan 115 porsi makanan hangat bersama 24 relawan pesepeda. Terima kasih kepada seluruh donatur yang berpartisipasi.',
        status: 'Selesai',
        ctaText: 'Lihat Dokumentasi',
        ctaUrl: '#dokumentasi',
      },
    ],
  },
  gallery: {
    kicker: 'Galeri Dokumentasi',
    title: 'Potret Hangat dari Perjalanan di Jalanan',
    subtitle:
      'Setiap senyuman adalah penyemangat kami untuk terus mengayuh setiap pekan. Klik foto untuk melihat ukuran penuh.',
    photos: [
      {
        id: 'photo-1',
        url: '/src/assets/images/hero_gowes_berbagi_1796739031942.jpg',
        caption: 'Relawan membawa paket sarapan di rak depan sepeda menyusuri jalanan teduh.',
      },
      {
        id: 'photo-2',
        url: '/src/assets/images/gallery_packing_makanan_1796739034863.jpg',
        caption: 'Proses pengemasan nasi kotak bergizi bersama ibu-ibu dapur mitra sejak subuh.',
      },
      {
        id: 'photo-3',
        url: '/src/assets/images/event_jumat_berkah_1796739032942.jpg',
        caption: 'Menyapa dan menyerahkan paket makan pagi untuk petugas kebersihan kota.',
      },
      {
        id: 'photo-4',
        url: '/src/assets/images/gallery_konvoi_sepeda_1796739036510.jpg',
        caption: 'Konvoi santai lintas usia bersama komunitas Berbagi Kebikean di pagi cerah.',
      },
      {
        id: 'photo-5',
        url: '/src/assets/images/gallery_senyum_berbagi_1796739036734.jpg',
        caption: 'Posko singgah singkat membagikan sarapan hangat kepada pedagang keliling dan warga.',
      },
      {
        id: 'photo-6',
        url: '/src/assets/images/event_gowes_subuh_1796739032363.jpg',
        caption: 'Briefing rute dan pengecekan muatan sebelum berangkat dari titik kumpul.',
      },
    ],
    videosTitle: 'Video Kegiatan',
    videos: [],
  },
  chat: {
    kicker: 'Dinding Pesan Live',
    title: 'Titipkan Doa, Saran, & Kata Semangat',
    subtitle:
      'Pesan dan masukan Anda akan langsung tampil secara real-time di dinding ini untuk membakar semangat para pesepeda relawan di jalanan.',
    formTitle: 'Tulis Pesan Semangat',
    placeholder: 'Tuliskan kata-kata semangat atau saran untuk aksi gowes berbagi...',
    emptyText:
      'Belum ada pesan di dinding hari ini. Jadilah yang pertama menitipkan doa, saran, atau kata semangat untuk para relawan.',
    helperNote: 'Gunakan bahasa yang santun dan saling menguatkan. Pesan langsung tampil untuk semua pengunjung.',
  },
  social: {
    instagram: 'https://instagram.com/berbagikebikean',
    tiktok: 'https://tiktok.com/@berbagikebikean',
    whatsapp: '6288216419059',
    extra: [],
  },
  footer: {
    description:
      'Komunitas sosial independen yang bergerak menyalurkan makanan sehat bergizi menggunakan sepeda untuk mereka yang membutuhkan di jalanan.',
    sloganLabel: 'Slogan Gerakan:',
    navHeading: 'Navigasi Cepat',
    contactHeading: 'Kontak & Narahubung',
    whatsappLabel: 'WhatsApp Hotline:',
    emailLabel: 'Email Resmi:',
    addressLabel: 'Titik Kumpul / Basecamp:',
    socialHeading: 'Media Sosial Resmi',
    socialIntro: 'Ikuti liputan kegiatan live dan galeri dokumentasi mingguan kami:',
    email: 'halo@berbagikebikean.id',
    address: 'Jl. Sepeda Kebaikan No. 7, Jakarta / Depok, Indonesia',
    copyrightText: 'Berbagi Kebikean. Hak Cipta Dilindungi Undang-Undang.',
    closingPrefix: 'Dibuat dengan',
    closingNote: 'untuk kemanusiaan, pesepeda, dan kebaikan jalanan.',
  },
};
