import { useState } from 'react';
import { ArrowUpRight, Plus } from 'lucide-react';
import type { EventItem, EventStatus, EventsConfig } from '../../types/content';
import { buildWhatsAppUrl, createItemId, sanitizeHref } from '../../lib/security';
import { EditableText } from '../EditableText';
import { ResilientImage } from '../ResilientImage';
import { ListItemControls } from '../ListItemControls';
import { FadeIn } from '../FadeIn';

interface EventsSectionProps {
  events: EventsConfig;
  whatsappNumber: string;
  editable: boolean;
  onChangeEvents: (patch: Partial<EventsConfig>) => void;
  onEditEventDetails: (event: EventItem) => void;
  onUploadPoster: (
    eventId: string,
    file: File,
    folder: string,
    onProgress: (pct: number) => void
  ) => Promise<void>;
}

const STATUS_FILTERS: { value: 'all' | EventStatus; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'Segera', label: 'Segera' },
  { value: 'Berlangsung', label: 'Berlangsung' },
  { value: 'Selesai', label: 'Selesai' },
];

function statusTextClass(status: EventStatus): string {
  if (status === 'Berlangsung') return 'text-emerald-700 font-semibold';
  if (status === 'Segera') return 'text-brand-700 font-semibold';
  return 'text-slate-500 font-medium';
}

export function EventsSection({
  events,
  whatsappNumber,
  editable,
  onChangeEvents,
  onEditEventDetails,
  onUploadPoster,
}: EventsSectionProps) {
  const [filter, setFilter] = useState<'all' | EventStatus>('all');

  const visibleItems =
    editable || filter === 'all'
      ? events.items
      : events.items.filter((item) => item.status === filter);

  const moveItem = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= events.items.length) return;
    const next = [...events.items];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeEvents({ items: next });
  };

  const duplicateItem = (index: number) => {
    const src = events.items[index];
    const next = [...events.items];
    next.splice(index + 1, 0, {
      ...src,
      id: createItemId('evt'),
      title: `${src.title} (Salinan)`,
    });
    onChangeEvents({ items: next });
  };

  const deleteItem = (index: number) => {
    onChangeEvents({ items: events.items.filter((_, i) => i !== index) });
  };

  const addItem = () => {
    const defaultWa = buildWhatsAppUrl(
      whatsappNumber,
      'Halo Berbagi Kebikean, saya ingin daftar relawan agenda gowes terbaru.'
    );
    const created: EventItem = {
      id: createItemId('evt'),
      posterUrl: '/src/assets/images/event_gowes_subuh_1796739032363.jpg',
      title: 'Agenda Gowes Berbagi Baru',
      date: 'Minggu, 27 Desember 2026 · 05.30 WIB',
      location: 'Area Pusat Kota',
      meetingPoint: 'Taman Kota',
      description: 'Tulis ringkasan rute, target porsi makanan, dan catatan perlengkapan relawan.',
      status: 'Segera',
      ctaText: 'Daftar Relawan',
      ctaUrl: defaultWa,
    };
    onChangeEvents({ items: [...events.items, created] });
  };

  const updateItem = (id: string, patch: Partial<EventItem>) => {
    onChangeEvents({
      items: events.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  };

  return (
    <section id="kegiatan" className="py-20 sm:py-28 bg-canvas border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeIn className="text-center max-w-2xl mx-auto mb-10">
          <EditableText
            as="p"
            value={events.kicker}
            dataPath="events.kicker"
            editable={editable}
            onChange={(kicker) => onChangeEvents({ kicker })}
            className="text-xs sm:text-[13px] font-extrabold tracking-wider uppercase text-brand-700 mb-3"
          />
          <EditableText
            as="h2"
            value={events.title}
            dataPath="events.title"
            editable={editable}
            onChange={(title) => onChangeEvents({ title })}
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink [text-wrap:balance]"
          />
          <EditableText
            as="p"
            value={events.subtitle}
            dataPath="events.subtitle"
            editable={editable}
            multiline
            onChange={(subtitle) => onChangeEvents({ subtitle })}
            className="mt-3.5 text-base text-slate-600 leading-relaxed"
          />

          {!editable && events.items.length > 1 && (
            <div className="mt-6 flex justify-center">
              <div
                role="tablist"
                aria-label="Filter status kegiatan"
                className="inline-flex items-center gap-1 p-1 bg-white border border-sky-100 rounded-xl shadow-xs overflow-x-auto max-w-full"
              >
                {STATUS_FILTERS.map((opt) => {
                  const active = filter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(opt.value)}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-brand-700 text-white'
                          : 'text-slate-600 hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </FadeIn>

        {visibleItems.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {visibleItems.map((item, visibleIdx) => {
              const realIdx = events.items.findIndex((x) => x.id === item.id);
              const safeUrl = sanitizeHref(item.ctaUrl, '#donasi');
              const isExternal = safeUrl.startsWith('https://');

              return (
                <FadeIn key={item.id} delayMs={visibleIdx * 70}>
                  <article className="h-full flex flex-col bk-card bk-card-elevated overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
                    <div className="relative aspect-[4/4.3] bg-brand-50">
                      <ResilientImage
                        src={item.posterUrl}
                        alt={`Poster ${item.title}`}
                        fallbackTitle={item.title}
                        editable={editable}
                        uploadFolder="posters"
                        onUploadFile={(file, folder, cb) => onUploadPoster(item.id, file, folder, cb)}
                        wrapperClassName="w-full h-full relative"
                        className="w-full h-full object-cover"
                      />
                      {editable && (
                        <div className="absolute top-3 right-3 z-20">
                          <ListItemControls
                            index={realIdx}
                            total={events.items.length}
                            itemLabel="agenda"
                            onMoveUp={() => moveItem(realIdx, -1)}
                            onMoveDown={() => moveItem(realIdx, 1)}
                            onDuplicate={() => duplicateItem(realIdx)}
                            onDelete={() => deleteItem(realIdx)}
                            onEditDetails={() => onEditEventDetails(item)}
                          />
                        </div>
                      )}
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                      <div>
                        {/* Metadata bersih tanpa kotak pill */}
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-2.5">
                          <span className={statusTextClass(item.status)}>{item.status}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{item.date}</span>
                        </div>

                        <EditableText
                          as="h3"
                          value={item.title}
                          dataPath={`events.items.${realIdx}.title`}
                          editable={editable}
                          onChange={(title) => updateItem(item.id, { title })}
                          className="text-lg font-bold text-slate-900 leading-snug tracking-tight"
                        />

                        <EditableText
                          as="p"
                          value={item.description}
                          dataPath={`events.items.${realIdx}.description`}
                          editable={editable}
                          multiline
                          onChange={(description) => updateItem(item.id, { description })}
                          className="mt-2.5 text-sm text-slate-600 leading-relaxed"
                        />

                        <dl className="mt-4 pt-4 border-t border-slate-200/70 space-y-1.5 text-xs text-slate-600">
                          <div className="flex gap-2">
                            <dt className="font-semibold text-slate-800 shrink-0">Rute:</dt>
                            <dd className="min-w-0">
                              <EditableText
                                as="span"
                                value={item.location}
                                dataPath={`events.items.${realIdx}.location`}
                                editable={editable}
                                onChange={(location) => updateItem(item.id, { location })}
                              />
                            </dd>
                          </div>
                          <div className="flex gap-2">
                            <dt className="font-semibold text-slate-800 shrink-0">Titik kumpul:</dt>
                            <dd className="min-w-0">
                              <EditableText
                                as="span"
                                value={item.meetingPoint}
                                dataPath={`events.items.${realIdx}.meetingPoint`}
                                editable={editable}
                                onChange={(meetingPoint) => updateItem(item.id, { meetingPoint })}
                              />
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <a
                        href={safeUrl}
                        target={isExternal ? '_blank' : undefined}
                        rel={isExternal ? 'noopener noreferrer' : undefined}
                        onClick={(e) => {
                          if (editable) e.preventDefault();
                        }}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-bold bk-btn transition-colors whitespace-nowrap ${
                          item.status === 'Selesai'
                            ? 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                            : 'bk-btn-gradient text-white'
                        }`}
                      >
                        <EditableText
                          as="span"
                          value={item.ctaText}
                          dataPath={`events.items.${realIdx}.ctaText`}
                          editable={editable}
                          onChange={(ctaText) => updateItem(item.id, { ctaText })}
                        />
                        {isExternal && <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />}
                      </a>
                    </div>
                  </article>
                </FadeIn>
              );
            })}
          </div>
        ) : (
          <div className="p-10 bk-card bg-brand-50/50 border border-brand-100 text-center">
            <p className="text-sm text-slate-600">
              Belum ada agenda dengan status <strong className="text-slate-900">{filter}</strong> saat ini.
            </p>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className="mt-3 text-sm font-semibold text-brand-700 hover:underline"
            >
              Tampilkan semua agenda
            </button>
          </div>
        )}

        {editable && (
          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={addItem}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-dashed border-brand-500 bk-btn transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah agenda kegiatan</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
