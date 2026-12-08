import { useState } from 'react';
import { Play, Plus } from 'lucide-react';
import type { GalleryConfig, PhotoItem, VideoItem } from '../../types/content';
import { createItemId, extractYouTubeId } from '../../lib/security';
import { EditableText } from '../EditableText';
import { ResilientImage } from '../ResilientImage';
import { ListItemControls } from '../ListItemControls';
import { FadeIn } from '../FadeIn';

interface GallerySectionProps {
  gallery: GalleryConfig;
  editable: boolean;
  onChangeGallery: (patch: Partial<GalleryConfig>) => void;
  onOpenLightbox: (index: number) => void;
  onUploadPhoto: (
    photoId: string,
    file: File,
    folder: string,
    onProgress: (pct: number) => void
  ) => Promise<void>;
  onEditVideoDetails: (video: VideoItem) => void;
}

export function GallerySection({
  gallery,
  editable,
  onChangeGallery,
  onOpenLightbox,
  onUploadPhoto,
  onEditVideoDetails,
}: GallerySectionProps) {
  const [activeVideoIds, setActiveVideoIds] = useState<Record<string, boolean>>({});

  // Responsif 2/3/4 kolom menyesuaikan jumlah foto agar grid selalu rapi tanpa sisa jomplang
  const gridColsClass =
    gallery.photos.length >= 8
      ? 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
      : 'grid-cols-2 md:grid-cols-3';

  // Aksi daftar foto
  const movePhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= gallery.photos.length) return;
    const next = [...gallery.photos];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeGallery({ photos: next });
  };

  const duplicatePhoto = (index: number) => {
    const src = gallery.photos[index];
    const next = [...gallery.photos];
    next.splice(index + 1, 0, { ...src, id: createItemId('photo') });
    onChangeGallery({ photos: next });
  };

  const deletePhoto = (index: number) => {
    onChangeGallery({ photos: gallery.photos.filter((_, i) => i !== index) });
  };

  const addPhoto = () => {
    const created: PhotoItem = {
      id: createItemId('photo'),
      url: '/src/assets/images/gallery_senyum_berbagi_1796739036734.jpg',
      caption: 'Keterangan dokumentasi kegiatan baru — klik "Ganti gambar" untuk mengunggah foto.',
    };
    onChangeGallery({ photos: [...gallery.photos, created] });
  };

  const updatePhotoCaption = (id: string, caption: string) => {
    onChangeGallery({
      photos: gallery.photos.map((p) => (p.id === id ? { ...p, caption } : p)),
    });
  };

  // Aksi daftar video YouTube
  const moveVideo = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= gallery.videos.length) return;
    const next = [...gallery.videos];
    [next[index], next[target]] = [next[target], next[index]];
    onChangeGallery({ videos: next });
  };

  const duplicateVideo = (index: number) => {
    const src = gallery.videos[index];
    const next = [...gallery.videos];
    next.splice(index + 1, 0, { ...src, id: createItemId('vid'), title: `${src.title} (Salinan)` });
    onChangeGallery({ videos: next });
  };

  const deleteVideo = (index: number) => {
    onChangeGallery({ videos: gallery.videos.filter((_, i) => i !== index) });
  };

  const addVideo = () => {
    const created: VideoItem = {
      id: createItemId('vid'),
      youtubeId: '',
      title: 'Video Dokumentasi Baru',
    };
    onChangeGallery({ videos: [...gallery.videos, created] });
    onEditVideoDetails(created);
  };

  const updateVideoTitle = (id: string, title: string) => {
    onChangeGallery({
      videos: gallery.videos.map((v) => (v.id === id ? { ...v, title } : v)),
    });
  };

  const validVideos = editable
    ? gallery.videos
    : gallery.videos.filter((v) => extractYouTubeId(v.youtubeId) !== '');

  return (
    <section id="dokumentasi" className="py-20 sm:py-28 bg-white border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <FadeIn className="text-center max-w-2xl mx-auto mb-14">
          <EditableText
            as="p"
            value={gallery.kicker}
            dataPath="gallery.kicker"
            editable={editable}
            onChange={(kicker) => onChangeGallery({ kicker })}
            className="text-xs sm:text-[13px] font-extrabold tracking-wider uppercase text-brand-700 mb-3"
          />
          <EditableText
            as="h2"
            value={gallery.title}
            dataPath="gallery.title"
            editable={editable}
            onChange={(title) => onChangeGallery({ title })}
            className="text-3xl sm:text-4xl font-extrabold tracking-tight text-ink [text-wrap:balance]"
          />
          <EditableText
            as="p"
            value={gallery.subtitle}
            dataPath="gallery.subtitle"
            editable={editable}
            multiline
            onChange={(subtitle) => onChangeGallery({ subtitle })}
            className="mt-3.5 text-base text-slate-600 leading-relaxed"
          />
        </FadeIn>

        {/* Grid Galeri Foto */}
        <div className={`grid ${gridColsClass} gap-4 sm:gap-5`}>
          {gallery.photos.map((photo, idx) => (
            <FadeIn key={photo.id} delayMs={(idx % 4) * 55}>
              <figure className="group flex flex-col h-full">
                <div className="relative aspect-[4/3] bk-media overflow-hidden bg-brand-100/60">
                  <ResilientImage
                    src={photo.url}
                    alt={photo.caption || `Dokumentasi Berbagi Kebikean ${idx + 1}`}
                    fallbackTitle={photo.caption || 'Dokumentasi'}
                    editable={editable}
                    uploadFolder="gallery"
                    onUploadFile={(file, folder, cb) => onUploadPhoto(photo.id, file, folder, cb)}
                    onClick={() => {
                      if (!editable) onOpenLightbox(idx);
                    }}
                    wrapperClassName="w-full h-full relative"
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      !editable ? 'cursor-zoom-in group-hover:scale-[1.03]' : ''
                    }`}
                  />
                  {editable && (
                    <div className="absolute top-2.5 right-2.5 z-20">
                      <ListItemControls
                        index={idx}
                        total={gallery.photos.length}
                        itemLabel="foto"
                        onMoveUp={() => movePhoto(idx, -1)}
                        onMoveDown={() => movePhoto(idx, 1)}
                        onDuplicate={() => duplicatePhoto(idx)}
                        onDelete={() => deletePhoto(idx)}
                      />
                    </div>
                  )}
                </div>
                <figcaption className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-snug">
                  <EditableText
                    as="span"
                    value={photo.caption}
                    dataPath={`gallery.photos.${idx}.caption`}
                    editable={editable}
                    onChange={(caption) => updatePhotoCaption(photo.id, caption)}
                  />
                </figcaption>
              </figure>
            </FadeIn>
          ))}
        </div>

        {editable && (
          <div className="mt-7 flex justify-center">
            <button
              type="button"
              onClick={addPhoto}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-brand-700 bg-white hover:bg-brand-50 border border-dashed border-brand-500 bk-btn transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Tambah foto</span>
            </button>
          </div>
        )}

        {/* Daftar Video YouTube Responsif (tanpa autoplay, validasi ID 11 karakter ketat) */}
        {(validVideos.length > 0 || editable) && (
          <div className="mt-16 pt-12 border-t border-brand-100">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
              <EditableText
                as="h3"
                value={gallery.videosTitle}
                dataPath="gallery.videosTitle"
                editable={editable}
                onChange={(videosTitle) => onChangeGallery({ videosTitle })}
                className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight"
              />
              {editable && (
                <button
                  type="button"
                  onClick={addVideo}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-brand-700 bg-white hover:bg-brand-50 border border-dashed border-brand-500 bk-btn transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tambah video YouTube</span>
                </button>
              )}
            </div>

            {validVideos.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {validVideos.map((video) => {
                  const realIdx = gallery.videos.findIndex((v) => v.id === video.id);
                  const safeId = extractYouTubeId(video.youtubeId);
                  const isLoaded = Boolean(activeVideoIds[video.id]);

                  return (
                    <div
                      key={video.id}
                      className="bg-white border border-slate-200/85 bk-card overflow-hidden flex flex-col"
                    >
                      <div className="relative aspect-video bg-slate-900">
                        {safeId ? (
                          isLoaded ? (
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${safeId}?rel=0`}
                              title={video.title || 'Video dokumentasi Berbagi Kebikean'}
                              className="w-full h-full border-0"
                              loading="lazy"
                              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                              allowFullScreen
                              referrerPolicy="strict-origin-when-cross-origin"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setActiveVideoIds((prev) => ({ ...prev, [video.id]: true }))
                              }
                              className="w-full h-full relative flex items-center justify-center group"
                              aria-label={`Putar video ${video.title}`}
                            >
                              <img
                                src={`https://i.ytimg.com/vi/${safeId}/hqdefault.jpg`}
                                alt={video.title}
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                              <span className="relative inline-flex items-center justify-center w-14 h-14 rounded-full bg-white text-brand-700 shadow-lg transition-transform duration-200 group-hover:scale-105">
                                <Play className="w-6 h-6 fill-current ml-0.5" aria-hidden="true" />
                              </span>
                            </button>
                          )
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-6 text-center text-slate-300 text-sm">
                            <span>ID YouTube belum diisi atau tidak valid.</span>
                            {editable && (
                              <button
                                type="button"
                                onClick={() => onEditVideoDetails(video)}
                                className="px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white rounded-md"
                              >
                                Masukkan ID YouTube
                              </button>
                            )}
                          </div>
                        )}

                        {editable && (
                          <div className="absolute top-2.5 right-2.5 z-20">
                            <ListItemControls
                              index={realIdx}
                              total={gallery.videos.length}
                              itemLabel="video"
                              onMoveUp={() => moveVideo(realIdx, -1)}
                              onMoveDown={() => moveVideo(realIdx, 1)}
                              onDuplicate={() => duplicateVideo(realIdx)}
                              onDelete={() => deleteVideo(realIdx)}
                              onEditDetails={() => onEditVideoDetails(video)}
                            />
                          </div>
                        )}
                      </div>

                      <div className="p-4">
                        <EditableText
                          as="h4"
                          value={video.title}
                          dataPath={`gallery.videos.${realIdx}.title`}
                          editable={editable}
                          onChange={(title) => updateVideoTitle(video.id, title)}
                          className="text-sm sm:text-base font-semibold text-slate-900"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              editable && (
                <p className="text-sm text-slate-500">
                  Belum ada video YouTube. Klik "Tambah video YouTube" untuk menyematkan dokumentasi kegiatan.
                </p>
              )
            )}
          </div>
        )}
      </div>
    </section>
  );
}
