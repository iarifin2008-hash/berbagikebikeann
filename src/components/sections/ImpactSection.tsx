import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import type { ImpactConfig, StatItem } from '../../types/content';
import { createItemId } from '../../lib/security';
import { EditableText } from '../EditableText';
import { ListItemControls } from '../ListItemControls';
import { FadeIn } from '../FadeIn';

interface ImpactSectionProps {
  impact: ImpactConfig;
  editable: boolean;
  onChangeImpact: (patch: Partial<ImpactConfig>) => void;
  onEditStatDetails: (stat: StatItem) => void;
}

function CountUpNumber({
  target,
  suffix,
  started,
}: {
  target: number;
  suffix: string;
  started: boolean;
}) {
  const [display, setDisplay] = useState<number>(target);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || !started) {
      setDisplay(target);
      return;
    }

    let rafId = 0;
    const duration = 900;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    setDisplay(0);
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [target, started]);

  return (
    <span className="tabular-nums">
      {display.toLocaleString('id-ID')}
      {suffix}
    </span>
  );
}

export function ImpactSection({
  impact,
  editable,
  onChangeImpact,
  onEditStatDetails,
}: ImpactSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setStarted(true);
      return;
    }
    const node = sectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const moveStat = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= impact.stats.length) return;
    const next = [...impact.stats];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeImpact({ stats: next });
  };

  const duplicateStat = (index: number) => {
    const src = impact.stats[index];
    const copy: StatItem = { ...src, id: createItemId('stat'), label: `${src.label} (Salinan)` };
    const next = [...impact.stats];
    next.splice(index + 1, 0, copy);
    onChangeImpact({ stats: next });
  };

  const deleteStat = (index: number) => {
    onChangeImpact({ stats: impact.stats.filter((_, i) => i !== index) });
  };

  const addStat = () => {
    onChangeImpact({
      stats: [
        ...impact.stats,
        {
          id: createItemId('stat'),
          label: 'Statistik Baru',
          description: 'Deskripsi singkat capaian kebaikan',
          value: 100,
          suffix: '+',
          icon: 'smile',
        },
      ],
    });
  };

  const updateStat = (index: number, patch: Partial<StatItem>) => {
    onChangeImpact({
      stats: impact.stats.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    });
  };

  return (
    <section
      id="dampak"
      ref={sectionRef}
      className="py-20 sm:py-24 bg-white border-t border-slate-100"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Terpusat seperti referensi */}
        <FadeIn className="text-center max-w-2xl mx-auto mb-14">
          <EditableText
            as="p"
            value={impact.kicker}
            dataPath="impact.kicker"
            editable={editable}
            onChange={(kicker) => onChangeImpact({ kicker })}
            className="text-xs sm:text-[13px] font-extrabold tracking-wider uppercase text-brand-700 mb-3"
          />
          <EditableText
            as="h2"
            value={impact.title}
            dataPath="impact.title"
            editable={editable}
            onChange={(title) => onChangeImpact({ title })}
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink [text-wrap:balance]"
          />
          <EditableText
            as="p"
            value={impact.subtitle}
            dataPath="impact.subtitle"
            editable={editable}
            multiline
            onChange={(subtitle) => onChangeImpact({ subtitle })}
            className="mt-3.5 text-base text-slate-600 leading-relaxed"
          />
        </FadeIn>

        {/* 4 Kartu Putih Terpusat dengan Angka Biru Besar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {impact.stats.map((stat, idx) => (
            <FadeIn key={stat.id} delayMs={idx * 60}>
              <div className="h-full px-6 py-9 bk-card bk-card-elevated flex flex-col items-center justify-center text-center transition-transform duration-200 hover:-translate-y-0.5">
                {editable && (
                  <div className="mb-4">
                    <ListItemControls
                      index={idx}
                      total={impact.stats.length}
                      itemLabel="statistik"
                      onMoveUp={() => moveStat(idx, -1)}
                      onMoveDown={() => moveStat(idx, 1)}
                      onDuplicate={() => duplicateStat(idx)}
                      onDelete={() => deleteStat(idx)}
                      onEditDetails={() => onEditStatDetails(stat)}
                    />
                  </div>
                )}

                <p
                  className={`text-4xl sm:text-[2.75rem] font-extrabold tracking-tight text-brand-700 leading-none ${
                    editable ? 'cursor-pointer hover:opacity-80' : ''
                  }`}
                  onClick={() => {
                    if (editable) onEditStatDetails(stat);
                  }}
                  title={editable ? 'Klik untuk mengubah angka & sufiks' : undefined}
                >
                  <CountUpNumber target={stat.value} suffix={stat.suffix} started={started} />
                </p>

                <EditableText
                  as="h3"
                  value={stat.label}
                  dataPath={`impact.stats.${idx}.label`}
                  editable={editable}
                  onChange={(label) => updateStat(idx, { label })}
                  className="mt-4 text-base sm:text-lg font-bold text-ink"
                />

                <EditableText
                  as="p"
                  value={stat.description || ''}
                  dataPath={`impact.stats.${idx}.description`}
                  editable={editable}
                  onChange={(description) => updateStat(idx, { description })}
                  className="mt-1.5 text-xs sm:text-[13px] text-slate-500 leading-relaxed max-w-[24ch]"
                />
              </div>
            </FadeIn>
          ))}
        </div>

        <div className="mt-7 flex flex-col items-center gap-4">
          <EditableText
            as="p"
            value={impact.updatedAt}
            dataPath="impact.updatedAt"
            editable={editable}
            onChange={(updatedAt) => onChangeImpact({ updatedAt })}
            className="text-xs text-slate-400"
          />

          {editable && (
            <button
              type="button"
              onClick={addStat}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-dashed border-brand-500 bk-btn transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah statistik</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
