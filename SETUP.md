# Panduan Sinkronisasi Supabase Realtime (AI Studio + Vercel)

Panduan ini menghubungkan preview **AI Studio** dan website **Vercel** ke **satu database Supabase yang sama** secara real-time, lengkap dengan Mode Developer berbasis PIN yang diverifikasi langsung di database (`pgcrypto` bcrypt + `SECURITY DEFINER` RPC + Row Level Security).

> **Penting:** Data konten tersimpan di tabel `public.site_content` (baris `id = 'main'`) dan Dinding Pesan di tabel `public.community_messages`. Data lama Anda di `site_content` tidak akan terhapus saat menjalankan `setup.sql`.

---

## 1. Jalankan `supabase/setup.sql` di Supabase

1. Buka [Supabase Dashboard](https://supabase.com/dashboard) dan pilih proyek Anda.
2. Di menu kiri, buka **SQL Editor** → klik **New query**.
3. Salin seluruh isi file **`supabase/setup.sql`** dari proyek ini, tempel ke editor, lalu klik **Run**.
4. Pastikan muncul pesan **Success**. *(Skrip ini aman dijalankan ulang kapan saja.)*

Yang disiapkan secara otomatis oleh `setup.sql`:
- Ekstensi `pgcrypto` untuk hash PIN bcrypt & token sesi acak.
- Tabel `site_content`, `site_content_history`, `community_messages`, serta tabel privat terkunci (`dev_pin_secrets`, `dev_sessions`, `dev_pin_attempts`, `dev_credentials`).
- Fungsi RPC `SECURITY DEFINER`: `dev_pin_status`, `setup_dev_pin`, `verify_dev_pin`, `revoke_dev_session`, `change_dev_pin`, `save_content`, `get_content_history`, dan `delete_community_message`.
- Row Level Security (RLS): pengunjung hanya bisa `SELECT` konten serta `SELECT` + `INSERT` pesan (dengan validasi panjang & kategori); edit konten dan hapus pesan hanya bisa melalui RPC dengan PIN/sesi developer yang valid.
- Publikasi **Supabase Realtime** untuk `public.site_content` dan `public.community_messages`.

---

## 2. Atur PIN Developer Awal

Pilih salah satu cara (PIN minimal 6 karakter, maksimal 64 karakter):

### Cara A — Langsung lewat SQL Editor (disarankan sebelum publikasi)
Jalankan 1 baris ini di **SQL Editor → New query → Run** *(ganti placeholder dengan PIN rahasia Anda)*:

```sql
select public.setup_dev_pin('GANTI_DENGAN_PIN_RAHASIA_ANDA');
```

### Cara B — Lewat website (pertama kali)
1. Buka website (di AI Studio atau Vercel).
2. Gulir ke bagian **footer bawah** lalu klik **ikon kunci kecil**.
3. Masukkan PIN baru Anda di form pengaturan awal. Setelah berhasil, form ini otomatis terkunci sehingga orang lain tidak bisa mendaftarkan PIN lagi.

### Jika lupa PIN (reset darurat via SQL Editor)
Fungsi `admin_reset_dev_pin` dikunci dan hanya bisa dijalankan oleh pemilik database di SQL Editor:

```sql
select public.admin_reset_dev_pin('GANTI_DENGAN_PIN_BARU_ANDA');
```

---

## 3. Isi Environment Variables di AI Studio

1. Di AI Studio, buka **Settings → Secrets**.
2. Pastikan variabel berikut terisi dengan nilai dari **Supabase → Project Settings → API Keys**:
   - `VITE_SUPABASE_URL` = Project URL (`https://xxxxx.supabase.co`)
   - `VITE_SUPABASE_ANON_KEY` = Publishable / `anon` key (`sb_publishable_...` atau `eyJhbGciOi...`)
   - *(Opsional untuk unggah file gambar langsung dari AI Studio)*:
     - `SUPABASE_URL` = sama dengan `VITE_SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY` = Secret / `service_role` key (**JANGAN** pernah diberi awalan `VITE_`)
     - `DEVELOPER_PIN` = sama dengan PIN yang Anda atur pada Langkah 2

---

## 4. Isi Environment Variables di Vercel & Redeploy Tanpa Cache

1. Pastikan seluruh perubahan proyek sudah di-**push / sync ke GitHub** (cek bahwa `src/content/defaultContent.ts`, `supabase/setup.sql`, dan `vercel.json` ada di repository).
2. Buka **Vercel Dashboard → proyek Anda → Settings → Environment Variables**.
3. Tambahkan **dua** variabel ini (centang **Production**, **Preview**, dan **Development**):
   - `VITE_SUPABASE_URL` = Project URL Supabase yang **sama persis** dengan AI Studio
   - `VITE_SUPABASE_ANON_KEY` = Publishable / `anon` key yang **sama persis** dengan AI Studio
   > ⚠️ **Jangan** menaruh `SUPABASE_SERVICE_ROLE_KEY` atau `VITE_` secret key di frontend.
4. Buka tab **Deployments** → klik ikon titik tiga (**...**) pada deployment terbaru → klik **Redeploy**.
5. **Hilangkan centang** *"Use existing Build Cache"* (agar Vite membaca Environment Variables terbaru), lalu klik **Redeploy**.

---

## 5. Cara Mengecek Koneksi & Realtime lewat Console Browser

1. Buka website Vercel Anda → tekan **F12** (atau klik kanan → **Inspect**) → buka tab **Console**.
   - **Jika env belum terpasang:** akan muncul pesan merah jelas:
     `VITE_SUPABASE_URL belum diatur di Environment Variables.`
     Website tetap tampil menggunakan `DEFAULT_CONTENT` tanpa crash.
   - **Jika env sudah benar:** tidak ada pesan error tersebut.
2. Buka tab **Network → WS (WebSocket)** lalu refresh halaman:
   - Anda akan melihat koneksi aktif ke `wss://<project-ref>.supabase.co/realtime/v1/websocket`.
3. Uji sinkronisasi dua arah:
   - Buka website **Vercel** di tab 1 (atau di HP) dan preview **AI Studio** di tab 2.
   - Klik ikon kunci di salah satu tab → masuk dengan PIN → pastikan indikator status di toolbar developer bertuliskan **Tersambung**.
   - Ubah 1 teks lalu klik **Simpan**. Perubahan akan langsung muncul di tab/perangkat lain **tanpa refresh**.
   - Kirim 1 pesan di **Dinding Pesan** → pesan langsung muncul di perangkat lain secara real-time.

---

## Catatan Unggah Gambar di Vercel Statis

Demi keamanan, bucket Storage `media` hanya dibuka untuk **baca publik** (pengunjung anonim tidak diizinkan mengunggah file sembarangan).
- Di **preview AI Studio** (yang memiliki server Express): Anda bisa langsung memilih file gambar dari perangkat dan otomatis terunggah ke bucket `media`.
- Di **website Vercel statis**: unggah gambar melalui **AI Studio preview** atau **Supabase → Storage → `media`**, lalu tempelkan URL HTTPS gambar tersebut di editor Mode Developer.
