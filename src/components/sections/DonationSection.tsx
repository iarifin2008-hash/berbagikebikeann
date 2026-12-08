import { useId, useMemo, useState, type ChangeEvent } from 'react';
import { Check, Copy, Download, ImagePlus, Loader2, Pencil, Plus, ZoomIn } from 'lucide-react';
import type { BankAccount, DonationConfig } from '../../types/content';
import {
  buildWhatsAppUrl,
  copyToClipboard,
  createItemId,
  formatRupiah,
  sanitizeImageUrl,
  stripAccountSpaces,
} from '../../lib/security';
import { buildPlaceholderQrMatrix, downloadQrisAsset } from '../../lib/qris';
import { EditableText } from '../EditableText';
import { ListItemControls } from '../ListItemControls';
import { WhatsAppIcon } from '../Icons';
import { FadeIn } from '../FadeIn';

interface DonationSectionProps {
  donation: DonationConfig;
  whatsappNumber: string;
  brandName: string;
  editable: boolean;
  onChangeDonation: (patch: Partial<DonationConfig>) => void;
  onEditAccountDetails: (account: BankAccount) => void;
  onOpenDonationSettings: () => void;
  onUploadQris: (file: File, onProgress: (pct: number) => void) => Promise<void>;
  onZoomQris: () => void;
  onNotify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function DonationSection({
  donation,
  whatsappNumber,
  brandName,
  editable,
  onChangeDonation,
  onEditAccountDetails,
  onOpenDonationSettings,
  onUploadQris,
  onZoomQris,
  onNotify,
}: DonationSectionProps) {
  const qrisInputId = useId();
  const safePrice = donation.pricePerPortion > 0 ? donation.pricePerPortion : 15000;
  const defaultNominal = donation.quickAmounts[2] ?? donation.quickAmounts[0] ?? safePrice * 5;

  const [amount, setAmount] = useState<number>(defaultNominal);
  const [inputText, setInputText] = useState<string>(defaultNominal.toLocaleString('id-ID'));
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrisProgress, setQrisProgress] = useState<number | null>(null);

  const safeQrisUrl = sanitizeImageUrl(donation.qrisUrl);
  const placeholderMatrix = useMemo(() => buildPlaceholderQrMatrix(21), []);

  const portions = useMemo(() => {
    if (!Number.isFinite(amount) || amount <= 0) return 0;
    return Math.floor(amount / safePrice);
  }, [amount, safePrice]);

  const handleSelectQuick = (val: number) => {
    setAmount(val);
    setInputText(val.toLocaleString('id-ID'));
  };

  const handleInputAmount = (e: ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    if (!digitsOnly) {
      setAmount(0);
      setInputText('');
      return;
    }
    const parsed = Math.min(Number(digitsOnly), 1_000_000_000);
    setAmount(parsed);
    setInputText(parsed.toLocaleString('id-ID'));
  };

  const handleCopyAccount = async (account: BankAccount) => {
    const cleanNumber = stripAccountSpaces(account.number);
    const ok = await copyToClipboard(cleanNumber);
    if (ok) {
      setCopiedId(account.id);
      onNotify(`Nomor rekening ${account.bank} (${cleanNumber}) berhasil disalin.`, 'success');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === account.id ? null : prev));
      }, 2400);
    } else {
      onNotify('Tidak dapat menyalin otomatis. Silakan salin nomor rekening secara manual.', 'warning');
    }
  };

  const handleDownloadQris = async () => {
    const ok = await downloadQrisAsset(donation.qrisUrl, brandName);
    if (ok) {
      onNotify('Gambar QRIS berhasil diunduh.', 'success');
    } else {
      onNotify('Gagal mengunduh QRIS. Coba perbesar gambar lalu simpan manual.', 'warning');
    }
  };

  const handleQrisFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQrisProgress(12);
    try {
      await onUploadQris(file, (pct) => setQrisProgress(pct));
    } finally {
      window.setTimeout(() => setQrisProgress(null), 350);
    }
  };

  const waMessage = useMemo(() => {
    const nominalStr = amount > 0 ? formatRupiah(amount) : formatRupiah(safePrice);
    const porsiStr = (amount > 0 ? Math.max(portions, 0) : 1).toLocaleString('id-ID');
    return donation.whatsappTemplate
      .replace(/\{nominal\}/gi, nominalStr)
      .replace(/\{porsi\}/gi, porsiStr);
  }, [donation.whatsappTemplate, amount, portions, safePrice]);

  const waConfirmUrl = buildWhatsAppUrl(whatsappNumber, waMessage);

  // Aksi daftar rekening (Mode Developer)
  const moveAccount = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= donation.accounts.length) return;
    const next = [...donation.accounts];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeDonation({ accounts: next });
  };

  const duplicateAccount = (index: number) => {
    const src = donation.accounts[index];
    const next = [...donation.accounts];
    next.splice(index + 1, 0, { ...src, id: createItemId('acc'), bank: `${src.bank} (Salinan)` });
    onChangeDonation({ accounts: next });
  };

  const deleteAccount = (index: number) => {
    onChangeDonation({ accounts: donation.accounts.filter((_, i) => i !== index) });
  };

  const addAccount = () => {
    onChangeDonation({
      accounts: [
        ...donation.accounts,
        {
          id: createItemId('acc'),
          bank: 'Bank Mandiri',
          number: '0000 0000 0000',
          holder: `Komunitas ${brandName}`,
        },
      ],
    });
  };

  const updateAccount = (index: number, patch: Partial<BankAccount>) => {
    onChangeDonation({
      accounts: donation.accounts.map((a, i) => (i === index ? { ...a, ...patch } : a)),
    });
  };

  return (
    <section id="donasi" className="py-20 sm:py-28 bg-white border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeIn className="text-center max-w-2xl mx-auto mb-14">
          <EditableText
            as="p"
            value={donation.kicker}
            dataPath="donation.kicker"
            editable={editable}
            onChange={(kicker) => onChangeDonation({ kicker })}
            className="text-xs sm:text-[13px] font-extrabold tracking-wider uppercase text-brand-700 mb-3"
          />
          <EditableText
            as="h2"
            value={donation.title}
            dataPath="donation.title"
            editable={editable}
            onChange={(title) => onChangeDonation({ title })}
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink [text-wrap:balance]"
          />
          <EditableText
            as="p"
            value={donation.subtitle}
            dataPath="donation.subtitle"
            editable={editable}
            multiline
            onChange={(subtitle) => onChangeDonation({ subtitle })}
            className="mt-3.5 text-base text-slate-600 leading-relaxed"
          />

          {editable && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={onOpenDonationSettings}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Atur harga porsi &amp; WA</span>
              </button>
            </div>
          )}
        </FadeIn>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Kolom Kiri (7): Kalkulator Porsi + Rekening Bank */}
          <div className="lg:col-span-7 flex flex-col gap-8">
            {/* Kalkulator Porsi */}
            <FadeIn>
              <div className="p-6 sm:p-8 bk-card bk-card-elevated">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
                  <h3 className="text-lg font-extrabold text-ink">Kalkulator Porsi Kebaikan</h3>
                  <span className="text-xs sm:text-sm text-slate-500 tabular-nums">
                    {formatRupiah(safePrice)} / porsi
                  </span>
                </div>

                {/* Pilihan nominal cepat */}
                <div className="flex flex-wrap gap-2 mb-5" role="group" aria-label="Pilihan nominal donasi cepat">
                  {donation.quickAmounts.map((val) => {
                    const active = amount === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => handleSelectQuick(val)}
                        className={`px-4 py-2 text-sm font-bold tabular-nums bk-btn transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-brand-700 text-white shadow-xs'
                            : 'bg-brand-50 text-slate-800 hover:bg-brand-100'
                        }`}
                      >
                        {formatRupiah(val)}
                      </button>
                    );
                  })}
                </div>

                {/* Input bebas */}
                <label htmlFor="donation-amount-input" className="block text-sm font-semibold text-slate-700 mb-2">
                  Atau masukkan nominal lainnya
                </label>
                <div className="flex items-center bg-slate-50 border border-slate-200 focus-within:border-brand-500 focus-within:bg-white bk-btn px-4 transition-colors">
                  <span className="text-base font-bold text-slate-500 select-none mr-2">Rp</span>
                  <input
                    id="donation-amount-input"
                    type="text"
                    inputMode="numeric"
                    value={inputText}
                    onChange={handleInputAmount}
                    placeholder="75.000"
                    className="w-full py-3 bg-transparent text-lg font-extrabold text-ink tabular-nums focus:outline-none"
                  />
                </div>

                {/* Hasil estimasi porsi */}
                <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-brand-50/90 border border-brand-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-brand-700">Estimasi penyaluran</p>
                    <p className="text-xl sm:text-2xl font-extrabold text-ink tabular-nums mt-0.5">
                      Setara ± {portions.toLocaleString('id-ID')} porsi
                    </p>
                    {amount > 0 && amount < safePrice && (
                      <p className="text-xs text-slate-600 mt-1">
                        Akan digabungkan dengan donasi lain untuk melengkapi paket makanan hangat.
                      </p>
                    )}
                  </div>

                  <a
                    href={waConfirmUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bk-btn-gradient bk-btn whitespace-nowrap shrink-0"
                  >
                    <WhatsAppIcon className="w-4 h-4 shrink-0" />
                    <span>Konfirmasi via WhatsApp</span>
                  </a>
                </div>
              </div>
            </FadeIn>

            {/* Daftar Rekening Transfer */}
            <FadeIn delayMs={80}>
              <div>
                <h3 className="text-lg font-extrabold text-ink mb-4">Transfer Rekening Resmi</h3>
                <div className="divide-y divide-sky-100 bk-card bk-card-elevated overflow-hidden">
                  {donation.accounts.map((acc, idx) => {
                    const isCopied = copiedId === acc.id;
                    return (
                      <div key={acc.id} className="p-5 sm:p-6 flex flex-col gap-3">
                        {editable && (
                          <div className="flex justify-end">
                            <ListItemControls
                              index={idx}
                              total={donation.accounts.length}
                              itemLabel="rekening"
                              onMoveUp={() => moveAccount(idx, -1)}
                              onMoveDown={() => moveAccount(idx, 1)}
                              onDuplicate={() => duplicateAccount(idx)}
                              onDelete={() => deleteAccount(idx)}
                              onEditDetails={() => onEditAccountDetails(acc)}
                            />
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="min-w-0">
                            <EditableText
                              as="p"
                              value={acc.bank}
                              dataPath={`donation.accounts.${idx}.bank`}
                              editable={editable}
                              onChange={(bank) => updateAccount(idx, { bank })}
                              className="text-sm font-semibold text-brand-700"
                            />
                            <p
                              className={`text-xl sm:text-2xl font-bold tracking-wide text-slate-900 tabular-nums mt-0.5 break-all ${
                                editable ? 'cursor-pointer hover:text-brand-700' : ''
                              }`}
                              onClick={() => {
                                if (editable) onEditAccountDetails(acc);
                              }}
                              title={editable ? 'Klik untuk mengubah nomor rekening' : undefined}
                            >
                              {acc.number}
                            </p>
                            <p className="text-sm text-slate-600 mt-1">
                              a.n.{' '}
                              <EditableText
                                as="span"
                                value={acc.holder}
                                dataPath={`donation.accounts.${idx}.holder`}
                                editable={editable}
                                onChange={(holder) => updateAccount(idx, { holder })}
                                className="font-medium text-slate-800"
                              />
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleCopyAccount(acc)}
                            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold bk-btn transition-colors whitespace-nowrap shrink-0 min-h-[42px] ${
                              isCopied
                                ? 'bg-emerald-600 text-white'
                                : 'bg-brand-50 text-brand-700 hover:bg-brand-100'
                            }`}
                          >
                            {isCopied ? (
                              <>
                                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Tersalin ✓</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {donation.accounts.length === 0 && (
                    <p className="p-6 text-sm text-slate-500 text-center">
                      Belum ada rekening terdaftar saat ini.
                    </p>
                  )}
                </div>

                {editable && (
                  <button
                    type="button"
                    onClick={addAccount}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-dashed border-brand-500 bk-btn transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Tambah rekening</span>
                  </button>
                )}
              </div>
            </FadeIn>
          </div>

          {/* Kolom Kanan (5): Kartu QRIS */}
          <FadeIn delayMs={120} className="lg:col-span-5">
            <div className="p-6 sm:p-8 bk-card bk-card-elevated flex flex-col items-center text-center">
              <p className="text-xs font-extrabold uppercase tracking-wider text-brand-700 mb-1">Pindai Instan</p>
              <h3 className="text-lg font-extrabold text-ink mb-5">QRIS {brandName}</h3>

              <div className="relative w-full max-w-[280px] aspect-[4/4.6] bk-media overflow-hidden bg-brand-50/70 border border-brand-100 flex items-center justify-center p-4">
                {safeQrisUrl ? (
                  <button
                    type="button"
                    onClick={onZoomQris}
                    className="w-full h-full flex items-center justify-center cursor-zoom-in group"
                    aria-label="Perbesar gambar QRIS"
                  >
                    <img
                      src={safeQrisUrl}
                      alt={`QRIS Donasi ${brandName}`}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onZoomQris}
                    className="w-full h-full flex flex-col items-center justify-center gap-3 cursor-zoom-in group"
                    aria-label="Perbesar pratinjau QRIS"
                  >
                    <span className="text-xs font-bold tracking-wider text-brand-700">QRIS CONTOH</span>
                    <svg
                      viewBox="0 0 21 21"
                      className="w-44 h-44 text-slate-900 transition-transform duration-200 group-hover:scale-[1.03]"
                      aria-hidden="true"
                    >
                      <rect width="21" height="21" fill="#ffffff" rx="1" />
                      {placeholderMatrix.map((row, y) =>
                        row.map((on, x) =>
                          on ? <rect key={`${x}-${y}`} x={x} y={y} width={0.94} height={0.94} fill="currentColor" /> : null
                        )
                      )}
                      <rect x="8.3" y="8.3" width="4.4" height="4.4" rx="0.8" fill="rgb(var(--brand-700))" />
                      <text
                        x="10.5"
                        y="11.35"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="2.2"
                        fontWeight="700"
                      >
                        BK
                      </text>
                    </svg>
                    <span className="text-[11px] text-slate-500">
                      Pratinjau QRIS — klik untuk memperbesar
                    </span>
                  </button>
                )}

                {editable && (
                  <div className="absolute inset-x-3 bottom-3 flex justify-end">
                    <input
                      id={qrisInputId}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      onChange={handleQrisFile}
                      disabled={qrisProgress !== null}
                    />
                    <label
                      htmlFor={qrisInputId}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900/90 hover:bg-slate-900 bk-btn cursor-pointer shadow-md"
                    >
                      {qrisProgress !== null ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>{qrisProgress}%</span>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Ganti gambar</span>
                        </>
                      )}
                    </label>
                  </div>
                )}
              </div>

              <EditableText
                as="p"
                value={donation.qrisCaption}
                dataPath="donation.qrisCaption"
                editable={editable}
                onChange={(qrisCaption) => onChangeDonation({ qrisCaption })}
                className="mt-4 text-xs sm:text-sm text-slate-500 leading-relaxed max-w-[30ch]"
              />

              <div className="mt-5 w-full grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onZoomQris}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 bk-btn transition-colors whitespace-nowrap"
                >
                  <ZoomIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Perbesar</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQris}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 bk-btn transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Unduh QRIS</span>
                </button>
              </div>
            </div>
          </FadeIn>
        </div>

        {/* Catatan Transparansi */}
        <FadeIn delayMs={140}>
          <div className="mt-8 pt-6 border-t border-slate-200/80 text-center max-w-3xl mx-auto">
            <EditableText
              as="p"
              value={donation.transparencyNote}
              dataPath="donation.transparencyNote"
              editable={editable}
              multiline
              onChange={(transparencyNote) => onChangeDonation({ transparencyNote })}
              className="text-sm text-slate-600 leading-relaxed"
            />
          </div>
        </FadeIn>
      </div>
    </section>
  );
}
