/**
 * Helper unduh gambar QRIS (mendukung gambar QRIS yang diunggah developer di Supabase Storage
 * maupun unduhan kartu contoh PNG berbasis Canvas bila belum ada QRIS yang diunggah).
 */

import { sanitizeImageUrl } from './security';

/**
 * Pola matriks QR deterministik untuk ilustrasi kartu QRIS bawaan sebelum developer mengunggah QRIS asli.
 */
export function buildPlaceholderQrMatrix(size = 21): boolean[][] {
  const grid: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const drawFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 7; x++) {
        const border = x === 0 || x === 6 || y === 0 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        grid[oy + y][ox + x] = border || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inTL = x < 8 && y < 8;
      const inTR = x >= size - 8 && y < 8;
      const inBL = x < 8 && y >= size - 8;
      const inCenter = x >= 8 && x <= 12 && y >= 8 && y <= 12;
      if (inTL || inTR || inBL || inCenter) continue;
      if (x === 6 || y === 6) {
        grid[y][x] = (x + y) % 2 === 0;
        continue;
      }
      const hash = ((x * 37 + y * 59 + x * y * 13) % 19);
      grid[y][x] = hash < 9;
    }
  }
  return grid;
}

export async function downloadQrisAsset(qrisUrlRaw: string, brandName: string): Promise<boolean> {
  const safeUrl = sanitizeImageUrl(qrisUrlRaw);
  const fileName = `QRIS-${brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;

  if (safeUrl) {
    try {
      const res = await fetch(safeUrl, { mode: 'cors' });
      if (!res.ok) throw new Error('HTTP error');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/jpeg' ? 'jpg' : 'png';
      a.download = `QRIS-${brandName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(blobUrl);
      return true;
    } catch {
      return false;
    }
  }

  // Fallback: render kartu QRIS contoh ke canvas PNG agar tombol unduh tetap berfungsi mulus
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 720;
    canvas.height = 880;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#F0F8FF';
    ctx.fillRect(0, 0, canvas.width, 165);

    ctx.fillStyle = '#1F6FB8';
    ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('QRIS DONASI', canvas.width / 2, 72);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(brandName, canvas.width / 2, 120);

    const matrix = buildPlaceholderQrMatrix(21);
    const cell = 20;
    const qrSize = matrix.length * cell;
    const ox = (canvas.width - qrSize) / 2;
    const oy = 225;

    ctx.fillStyle = '#0F172A';
    matrix.forEach((row, y) => {
      row.forEach((on, x) => {
        if (on) ctx.fillRect(ox + x * cell, oy + y * cell, cell - 1, cell - 1);
      });
    });

    // Kotak tengah ilustrasi
    ctx.fillStyle = '#1F6FB8';
    ctx.fillRect(canvas.width / 2 - 36, oy + qrSize / 2 - 36, 72, 72);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('BK', canvas.width / 2, oy + qrSize / 2 + 10);

    ctx.fillStyle = '#475569';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Pratinjau contoh kartu QRIS', canvas.width / 2, 725);
    ctx.fillText('Hubungi admin resmi untuk konfirmasi donasi', canvas.width / 2, 760);

    ctx.strokeStyle = '#DCEEFF';
    ctx.lineWidth = 4;
    ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return false;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}
