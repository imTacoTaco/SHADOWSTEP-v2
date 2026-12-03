import React, { useEffect } from 'react';
import {
  buildFullStoryPlaylist,
  buildStoryCampaignViewModel,
  buildStoryCutscenePayload,
  getStoryEpisode,
  type StoryCutscenePayload,
  type StoryEpisodeId,
} from '../game/story';
import type { PlayerProfile } from '../game/types';
import { STORY_FRAME_ASSETS } from './storyAssets';

interface StoryModalProps {
  profile: PlayerProfile;
  closeLabel?: string;
  onPlayCutscene: (payload: StoryCutscenePayload) => void;
  onClose: () => void;
}

export const StoryModal: React.FC<StoryModalProps> = ({
  profile,
  closeLabel = 'Return to Title',
  onPlayCutscene,
  onClose,
}) => {
  const campaign = buildStoryCampaignViewModel(profile);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleWatchEpisode = (episodeId: StoryEpisodeId) => {
    const ep = getStoryEpisode(episodeId);
    if (!ep) return;
    onPlayCutscene(buildStoryCutscenePayload(ep));
  };

  const handlePlayFullReel = () => {
    onPlayCutscene(buildFullStoryPlaylist());
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Story Cinema Theater"
      data-testid="story-modal"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8 bg-[#05070d]/88 backdrop-blur-sm"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col bg-[#0a0d16] border border-[#243047] overflow-hidden"
        style={{ boxShadow: '0 28px 72px rgba(0, 0, 0, 0.82)' }}
      >
        {/* Header Bar */}
        <div className="px-6 sm:px-8 py-5 border-b border-[#1c2538] flex flex-wrap items-center justify-between gap-4 bg-[#0d1220]">
          <div>
            <div className="text-[11px] font-mono-num tracking-[0.22em] uppercase text-[#38e8f2]">
              CAMPAIGN CINEMA · {campaign.watchedCount} / {campaign.totalCount} WATCHED
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-[0.14em] uppercase text-[#f8fafc]">
              THE 02:14 STORY
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="play-full-story-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                handlePlayFullReel();
              }}
              className="px-5 py-2.5 bg-[#122634] hover:bg-[#193548] border border-[#38e8f2] text-xs font-semibold tracking-[0.16em] uppercase text-[#f8fafc] transition-colors cursor-pointer"
            >
              Play Full Story Reel
            </button>

            <button
              type="button"
              data-testid="close-story-btn"
              onClick={(e) => {
                e.currentTarget.blur();
                onClose();
              }}
              className="px-4 py-2.5 bg-[#121622] hover:bg-[#1b2233] border border-[#2d3748] hover:border-[#94a3b8] text-xs font-medium tracking-[0.14em] uppercase text-[#cbd5e1] hover:text-[#f8fafc] transition-colors cursor-pointer"
            >
              {closeLabel}
            </button>
          </div>
        </div>

        {/* Episode Cinema Grid */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {campaign.episodes.map((ep, idx) => {
              const coverUrl = STORY_FRAME_ASSETS[ep.coverFrameKey];
              const isFullWidthFeatured = idx === 0;
              return (
                <article
                  key={ep.id}
                  data-testid={`story-episode-card-${ep.id}`}
                  data-watched={ep.watched ? 'true' : 'false'}
                  data-unlocked={ep.unlocked ? 'true' : 'false'}
                  className={`group flex flex-col bg-[#0e1320] border transition-colors overflow-hidden ${
                    isFullWidthFeatured ? 'md:col-span-2 md:flex-row' : ''
                  }`}
                  style={{
                    borderColor: ep.watched
                      ? 'rgba(56, 232, 242, 0.42)'
                      : ep.unlocked
                      ? 'rgba(71, 85, 105, 0.7)'
                      : 'rgba(30, 41, 59, 0.9)',
                  }}
                >
                  {/* Widescreen 16:9 Artwork Frame */}
                  <div
                    className={`relative overflow-hidden bg-[#060911] shrink-0 ${
                      isFullWidthFeatured ? 'md:w-[46%] aspect-video md:aspect-auto' : 'aspect-video w-full'
                    }`}
                  >
                    <img
                      src={coverUrl}
                      alt={ep.title}
                      referrerPolicy="no-referrer"
                      className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                        ep.unlocked ? 'opacity-95' : 'opacity-45 grayscale-[35%]'
                      }`}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(6, 9, 17, 0.2) 0%, rgba(6, 9, 17, 0.78) 100%)',
                      }}
                    />

                    {/* Top-Left Act Stamp */}
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span
                        className="font-mono-num text-[10px] font-bold tracking-[0.18em] uppercase px-2 py-0.5 bg-[#080b13]/90 border"
                        style={{
                          color: ep.accentHex,
                          borderColor: `${ep.accentHex}75`,
                        }}
                      >
                        {ep.actLabel}
                      </span>
                      {ep.watched && (
                        <span className="font-mono-num text-[10px] font-semibold tracking-[0.14em] uppercase px-2 py-0.5 bg-[#0a1d24]/90 border border-[#38e8f2]/60 text-[#38e8f2]">
                          WATCHED
                        </span>
                      )}
                      {!ep.unlocked && (
                        <span className="font-mono-num text-[10px] font-semibold tracking-[0.14em] uppercase px-2 py-0.5 bg-[#1b141a]/90 border border-[#f43f5e]/55 text-[#fda4af]">
                          LOCKED
                        </span>
                      )}
                    </div>

                    {/* Bottom-Right Duration / Scene Count */}
                    <div className="absolute bottom-2.5 right-3 font-mono-num text-[10px] tracking-[0.14em] uppercase text-[#cbd5e1] bg-[#060911]/85 px-2 py-0.5 border border-[#263248]">
                      {ep.sceneCount} SCENES · ~{ep.totalDurationSec}S
                    </div>
                  </div>

                  {/* Episode Details & Watch Actions */}
                  <div className="flex-1 p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-mono-num tracking-[0.14em] uppercase text-[#94a3b8]">
                        {ep.subtitle}
                      </div>
                      <h3 className="mt-1 font-display text-lg sm:text-xl font-bold tracking-[0.08em] text-[#f8fafc]">
                        {ep.title}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#cbd5e1]">
                        {ep.synopsis}
                      </p>
                      {!ep.unlocked && (
                        <div className="mt-2.5 text-[11px] font-mono-num text-[#f59e0b]">
                          Unlock in gameplay: {ep.unlockHint}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#1c2538]">
                      <button
                        type="button"
                        data-testid={`watch-episode-${ep.id}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          handleWatchEpisode(ep.id);
                        }}
                        className="px-4 py-2 text-xs font-semibold tracking-[0.16em] uppercase border transition-colors cursor-pointer"
                        style={{
                          backgroundColor: ep.unlocked ? 'rgba(18, 34, 45, 0.95)' : 'rgba(20, 22, 34, 0.9)',
                          borderColor: ep.unlocked ? ep.accentHex : '#475569',
                          color: ep.unlocked ? '#f8fafc' : '#cbd5e1',
                        }}
                      >
                        {ep.unlocked
                          ? ep.watched
                            ? 'Replay Cutscene'
                            : 'Watch Cutscene'
                          : 'Watch Anyway (Spoiler)'}
                      </button>

                      <span className="font-mono-num text-[10px] tracking-[0.14em] uppercase text-[#64748b]">
                        ANIMATED MOTION CUTSCENE
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
