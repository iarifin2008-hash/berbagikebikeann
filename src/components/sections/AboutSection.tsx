import { Award, Bike, Plus } from 'lucide-react';
import type { AboutConfig, GoalItem } from '../../types/content';
import { createItemId } from '../../lib/security';
import { EditableText } from '../EditableText';
import { ResilientImage } from '../ResilientImage';
import { ListItemControls } from '../ListItemControls';
import { FadeIn } from '../FadeIn';

interface AboutSectionProps {
  about: AboutConfig;
  editable: boolean;
  onChangeAbout: (patch: Partial<AboutConfig>) => void;
  onEditGoalDetails: (goal: GoalItem) => void;
  onUploadAboutImage: (
    file: File,
    folder: string,
    onProgress: (pct: number) => void
  ) => Promise<void>;
}

export function AboutSection({
  about,
  editable,
  onChangeAbout,
  onEditGoalDetails,
  onUploadAboutImage,
}: AboutSectionProps) {
  const moveGoal = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= about.goals.length) return;
    const next = [...about.goals];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeAbout({ goals: next });
  };

  const duplicateGoal = (index: number) => {
    const src = about.goals[index];
    const copy: GoalItem = { ...src, id: createItemId('goal'), title: `${src.title} (Salinan)` };
    const next = [...about.goals];
    next.splice(index + 1, 0, copy);
    onChangeAbout({ goals: next });
  };

  const deleteGoal = (index: number) => {
    onChangeAbout({ goals: about.goals.filter((_, i) => i !== index) });
  };

  const addGoal = () => {
    const item: GoalItem = {
      id: createItemId('goal'),
      icon: 'heart',
      title: 'Poin Keunggulan Baru',
      description: 'Tulis penjelasan singkat tentang nilai atau tujuan kegiatan komunitas di sini.',
    };
    onChangeAbout({ goals: [...about.goals, item] });
  };

  const updateGoal = (index: number, patch: Partial<GoalItem>) => {
    onChangeAbout({
      goals: about.goals.map((g, i) => (i === index ? { ...g, ...patch } : g)),
    });
  };

  return (
    <section id="tentang" className="py-20 sm:py-28 bg-canvas border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Kolom Kiri (5): Foto Komunitas + Kartu Kutipan "Filosofi Gerakan" Overlapping */}
          <FadeIn className="lg:col-span-5">
            <div className="relative pb-10 sm:pb-12">
              <div className="relative rounded-[1.75rem] overflow-hidden border-4 border-white shadow-[0_22px_50px_-20px_rgba(11,19,36,0.22)] aspect-[4/4.35] bg-brand-100/60">
                <ResilientImage
                  src={about.imageUrl}
                  alt={about.imageAlt || 'Relawan pesepeda Berbagi Kebikean'}
                  fallbackTitle="Misi Berbagi Kebikean"
                  editable={editable}
                  uploadFolder="about"
                  onUploadFile={onUploadAboutImage}
                  wrapperClassName="w-full h-full relative"
                  className="w-full h-full object-cover object-center"
                />
              </div>

              {/* Kartu Filosofi Gerakan melayang di kanan bawah foto */}
              <div className="relative sm:absolute sm:right-4 sm:bottom-0 -mt-12 sm:mt-0 mx-4 sm:mx-0 sm:max-w-[300px] bg-white rounded-2xl p-5 border border-sky-100 shadow-[0_20px_44px_-16px_rgba(11,19,36,0.2)] z-10">
                <div className="flex items-center gap-2 text-brand-700 text-xs font-extrabold mb-2">
                  <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <EditableText
                    as="span"
                    value={about.philosophyTitle}
                    dataPath="about.philosophyTitle"
                    editable={editable}
                    onChange={(philosophyTitle) => onChangeAbout({ philosophyTitle })}
                  />
                </div>
                <p className="text-[13px] italic leading-relaxed text-slate-700">
                  &ldquo;
                  <EditableText
                    as="span"
                    value={about.philosophyQuote}
                    dataPath="about.philosophyQuote"
                    editable={editable}
                    multiline
                    onChange={(philosophyQuote) => onChangeAbout({ philosophyQuote })}
                  />
                  &rdquo;
                </p>
              </div>
            </div>
          </FadeIn>

          {/* Kolom Kanan (7): Kicker, Judul Tebal, Paragraf, Daftar Bernomor 1-2-3-4 */}
          <div className="lg:col-span-7">
            <FadeIn delayMs={80}>
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-100/75 text-brand-700 text-xs font-bold mb-4">
                <Bike className="w-4 h-4 shrink-0" aria-hidden="true" />
                <EditableText
                  as="span"
                  value={about.kicker}
                  dataPath="about.kicker"
                  editable={editable}
                  onChange={(kicker) => onChangeAbout({ kicker })}
                />
              </div>

              <EditableText
                as="h2"
                value={about.title}
                dataPath="about.title"
                editable={editable}
                onChange={(title) => onChangeAbout({ title })}
                className="text-3xl sm:text-[2.6rem] font-extrabold tracking-tight text-ink leading-[1.12] [text-wrap:balance]"
              />

              <EditableText
                as="p"
                value={about.background}
                dataPath="about.background"
                editable={editable}
                multiline
                onChange={(background) => onChangeAbout({ background })}
                className="mt-5 text-base sm:text-[17px] leading-[1.7] text-slate-600 max-w-[60ch]"
              />

              {/* Daftar Kartu Bernomor Biru Cerah seperti referensi */}
              <div className="mt-8 space-y-4">
                {about.goals.map((goal, idx) => (
                  <article
                    key={goal.id}
                    className="bg-white border border-sky-100/95 rounded-2xl p-5 shadow-[0_6px_24px_-16px_rgba(0,98,230,0.14)] transition-colors hover:border-brand-300/70"
                  >
                    {editable && (
                      <div className="flex justify-end mb-2">
                        <ListItemControls
                          index={idx}
                          total={about.goals.length}
                          itemLabel="tujuan"
                          onMoveUp={() => moveGoal(idx, -1)}
                          onMoveDown={() => moveGoal(idx, 1)}
                          onDuplicate={() => duplicateGoal(idx)}
                          onDelete={() => deleteGoal(idx)}
                          onEditDetails={() => onEditGoalDetails(goal)}
                        />
                      </div>
                    )}

                    <div className="flex items-start gap-4">
                      <span
                        aria-hidden="true"
                        className="w-10 h-10 rounded-xl text-white font-extrabold text-sm flex items-center justify-center shrink-0 tabular-nums mt-0.5"
                        style={{
                          backgroundImage:
                            'linear-gradient(135deg, rgb(var(--brand-500)) 0%, rgb(var(--brand-700)) 100%)',
                        }}
                      >
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <EditableText
                          as="h3"
                          value={goal.title}
                          dataPath={`about.goals.${idx}.title`}
                          editable={editable}
                          onChange={(title) => updateGoal(idx, { title })}
                          className="text-base sm:text-[17px] font-bold text-ink leading-snug"
                        />
                        <EditableText
                          as="p"
                          value={goal.description}
                          dataPath={`about.goals.${idx}.description`}
                          editable={editable}
                          multiline
                          onChange={(description) => updateGoal(idx, { description })}
                          className="mt-1.5 text-sm leading-relaxed text-slate-600"
                        />
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              {editable && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={addGoal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-brand-700 bg-white hover:bg-brand-50 border border-dashed border-brand-500 bk-btn transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tambah poin tujuan</span>
                  </button>
                </div>
              )}

              {/* Visi & Misi Ringkas */}
              <div className="mt-8 pt-6 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <EditableText
                    as="h3"
                    value={about.visionTitle}
                    dataPath="about.visionTitle"
                    editable={editable}
                    onChange={(visionTitle) => onChangeAbout({ visionTitle })}
                    className="text-sm font-extrabold text-brand-700 mb-1.5"
                  />
                  <EditableText
                    as="p"
                    value={about.vision}
                    dataPath="about.vision"
                    editable={editable}
                    multiline
                    onChange={(vision) => onChangeAbout({ vision })}
                    className="text-sm leading-relaxed text-slate-600"
                  />
                </div>
                <div>
                  <EditableText
                    as="h3"
                    value={about.missionTitle}
                    dataPath="about.missionTitle"
                    editable={editable}
                    onChange={(missionTitle) => onChangeAbout({ missionTitle })}
                    className="text-sm font-extrabold text-brand-700 mb-1.5"
                  />
                  <EditableText
                    as="p"
                    value={about.mission}
                    dataPath="about.mission"
                    editable={editable}
                    multiline
                    onChange={(mission) => onChangeAbout({ mission })}
                    className="text-sm leading-relaxed text-slate-600"
                  />
                </div>
              </div>
            </FadeIn>
          </div>
        </div>
      </div>
    </section>
  );
}
