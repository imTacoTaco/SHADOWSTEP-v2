import React, { useEffect, useMemo, useState } from 'react';
import {
  FRACTURE_TIMELINE,
  LORE_CATEGORY_META,
  LORE_CATEGORY_ORDER,
  buildLoreArchiveViewModel,
  type LoreCategory,
} from '../game/lore';
import type { PlayerProfile } from '../game/types';

type LoreViewTab = 'all' | LoreCategory | 'timeline';

export interface LorePanelProps {
  profile: PlayerProfile;
  onMarkLoreRead?: (loreId: string) => void;
}

export const LorePanel: React.FC<LorePanelProps> = ({ profile, onMarkLoreRead }) => {
  const vm = useMemo(() => buildLoreArchiveViewModel(profile), [profile]);
  const [activeTab, setActiveTab] = useState<LoreViewTab>('all');
  const [selectedId, setSelectedId] = useState<string>(
    () => vm.entries.find((e) => e.unlocked)?.entry.id ?? vm.entries[0]?.entry.id ?? ''
  );

  const visibleEntries = useMemo(() => {
    if (activeTab === 'all' || activeTab === 'timeline') {
      return vm.entries;
    }
    return vm.entries.filter((item) => item.entry.category === activeTab);
  }, [vm.entries, activeTab]);

  const selectedView = useMemo(() => {
    const direct = visibleEntries.find((item) => item.entry.id === selectedId);
    if (direct) return direct;
    return visibleEntries.find((item) => item.unlocked) ?? visibleEntries[0] ?? null;
  }, [visibleEntries, selectedId]);

  useEffect(() => {
    if (activeTab === 'timeline') return;
    if (selectedView && selectedView.unlocked && selectedView.unread) {
      onMarkLoreRead?.(selectedView.entry.id);
    }
  }, [activeTab, selectedView, onMarkLoreRead]);

  const tabs: Array<{ id: LoreViewTab; label: string; count?: string; unread?: number }> = [
    {
      id: 'all',
      label: 'All',
      count: `${vm.unlockedCount}/${vm.totalCount}`,
      unread: vm.unreadCount,
    },
    ...LORE_CATEGORY_ORDER.map((cat) => ({
      id: cat as LoreViewTab,
      label: LORE_CATEGORY_META[cat].shortLabel,
      count: `${vm.categoryCounts[cat].unlocked}/${vm.categoryCounts[cat].total}`,
      unread: vm.categoryCounts[cat].unread,
    })),
    {
      id: 'timeline',
      label: '02:14 Timeline',
    },
  ];

  const handleJumpFromTimeline = (loreId: string) => {
    setActiveTab('all');
    setSelectedId(loreId);
  };

  return (
    <div data-testid="lore-panel" className="space-y-4">
      {/* Category & Timeline Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            const accent =
              tab.id === 'all'
                ? '#38e8f2'
                : tab.id === 'timeline'
                ? '#f43f5e'
                : LORE_CATEGORY_META[tab.id].accentHex;
            return (
              <button
                key={tab.id}
                type="button"
                data-testid={`lore-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className="relative px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: active ? '#152232' : '#101420',
                  border: `1px solid ${active ? accent : '#252f44'}`,
                  color: active ? '#f8fafc' : '#94a3b8',
                }}
              >
                <span>{tab.label}</span>
                {tab.count && (
                  <span className="ml-1.5 font-mono-num text-[11px] text-[#94a3b8]">
                    {tab.count}
                  </span>
                )}
                {typeof tab.unread === 'number' && tab.unread > 0 && !active && (
                  <span
                    aria-hidden="true"
                    className="inline-block w-1.5 h-1.5 ml-1.5 align-middle"
                    style={{ backgroundColor: accent }}
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="text-[11px] font-mono-num text-[#94a3b8]">
          DECRYPTED{' '}
          <span className="text-[#38e8f2] font-semibold">
            {vm.unlockedCount}/{vm.totalCount}
          </span>
        </div>
      </div>

      {/* 02:14 FRACTURE CHRONOLOGY TIMELINE */}
      {activeTab === 'timeline' ? (
        <div
          data-testid="lore-timeline-view"
          className="p-4 sm:p-5 bg-[#0e121d] border border-[#232c3f] space-y-4 max-h-[430px] overflow-y-auto pr-2"
        >
          <div className="pb-3 border-b border-[#1e2638] flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <div className="text-[10px] font-mono-num uppercase tracking-[0.18em] text-[#f43f5e]">
                ANCHOR CHRONOLOGY · INCIDENT ZERO
              </div>
              <h3 className="mt-0.5 font-display text-lg font-bold tracking-[0.06em] text-[#f8fafc]">
                Timeline of the 02:14 Fracture
              </h3>
            </div>
            <span className="text-xs text-[#94a3b8]">
              Select any beat to open its linked archive dossier
            </span>
          </div>

          <ol className="relative pl-5 space-y-3.5 border-l border-[#293449]">
            {FRACTURE_TIMELINE.map((beat) => {
              const linkedView = vm.entries.find((e) => e.entry.id === beat.linkedLoreId);
              const linkedUnlocked = linkedView?.unlocked ?? false;
              return (
                <li key={beat.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[25px] top-2 w-2.5 h-2.5"
                    style={{
                      backgroundColor: beat.accentHex,
                      boxShadow: `0 0 10px ${beat.accentHex}80`,
                    }}
                  />
                  <div
                    className="p-3.5 bg-[#111624] border transition-colors"
                    style={{ borderColor: `${beat.accentHex}44` }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="font-mono-num text-[11px] font-bold tracking-[0.14em]"
                          style={{ color: beat.accentHex }}
                        >
                          {beat.timestamp}
                        </span>
                        <span className="text-[10px] font-mono-num uppercase tracking-[0.12em] text-[#64748b]">
                          {beat.eraLabel} · {beat.location}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJumpFromTimeline(beat.linkedLoreId)}
                        className="px-2.5 py-1 text-[10px] font-mono-num uppercase tracking-[0.1em] bg-[#162030] hover:bg-[#1e2d42] border border-[#334155] hover:border-[#38e8f2] text-[#cbd5e1] hover:text-[#f8fafc] transition-colors cursor-pointer"
                      >
                        {linkedUnlocked ? 'Read Dossier' : 'View Lock Hint'}
                      </button>
                    </div>
                    <h4 className="mt-1 font-display text-sm font-bold text-[#f8fafc]">
                      {beat.title}
                    </h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#cbd5e1]">
                      {beat.summary}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        /* TWO-PANE DOSSIER READER */
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Left Scrollable Dossier Index */}
          <div
            data-testid="lore-entry-list"
            className="md:col-span-5 space-y-1.5 max-h-[430px] overflow-y-auto pr-1"
          >
            {visibleEntries.map((item) => {
              const { entry, unlocked, unread } = item;
              const selected = selectedView?.entry.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  data-testid={`lore-entry-btn-${entry.id}`}
                  data-unlocked={unlocked ? 'true' : 'false'}
                  onClick={() => {
                    setSelectedId(entry.id);
                    if (unlocked && unread) {
                      onMarkLoreRead?.(entry.id);
                    }
                  }}
                  className="w-full p-3 text-left transition-colors cursor-pointer"
                  style={{
                    backgroundColor: selected
                      ? '#152032'
                      : unlocked
                      ? '#101522'
                      : '#0b0e17',
                    border: `1px solid ${
                      selected
                        ? entry.accentHex
                        : unlocked
                        ? '#232c40'
                        : '#1a2030'
                    }`,
                    borderLeft: `3px solid ${
                      unlocked ? entry.accentHex : '#334155'
                    }`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="font-mono-num text-[10px] font-semibold tracking-[0.14em]"
                      style={{ color: unlocked ? entry.accentHex : '#64748b' }}
                    >
                      {entry.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {unread && (
                        <span className="px-1.5 py-0.5 text-[9px] font-mono-num font-bold uppercase tracking-[0.1em] bg-[#122b36] text-[#38e8f2] border border-[#38e8f2]/50">
                          New
                        </span>
                      )}
                      {!unlocked && (
                        <span className="text-[10px] font-mono-num uppercase tracking-[0.08em] text-[#64748b]">
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                  <div
                    className={`mt-1 text-sm font-semibold truncate ${
                      unlocked ? 'text-[#f8fafc]' : 'text-[#64748b]'
                    }`}
                  >
                    {unlocked ? entry.title : 'Encrypted Record'}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[#94a3b8] truncate">
                    {unlocked ? entry.subtitle : entry.title}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Dossier Reading Pane */}
          <div
            data-testid="lore-reading-pane"
            className="md:col-span-7 p-5 bg-[#0e121d] border border-[#242e43] flex flex-col justify-between min-h-[380px] max-h-[430px] overflow-y-auto"
          >
            {selectedView ? (
              selectedView.unlocked ? (
                <article className="space-y-4">
                  <header className="pb-3 border-b border-[#20293d]">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-num uppercase tracking-[0.16em]">
                      <span style={{ color: selectedView.entry.accentHex }}>
                        {selectedView.entry.code} · {selectedView.entry.originStamp}
                      </span>
                      <span className="text-[#64748b]">
                        {LORE_CATEGORY_META[selectedView.entry.category].label}
                      </span>
                    </div>
                    <h3
                      data-testid="lore-reading-title"
                      className="mt-1.5 font-display text-xl font-bold tracking-[0.06em] text-[#f8fafc]"
                    >
                      {selectedView.entry.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#94a3b8]">
                      {selectedView.entry.subtitle}
                    </p>
                  </header>

                  <blockquote
                    className="px-3.5 py-2.5 bg-[#0a0d16] text-xs italic leading-relaxed text-[#cbd5e1]"
                    style={{
                      borderLeft: `2px solid ${selectedView.entry.accentHex}`,
                    }}
                  >
                    {selectedView.entry.epigraph}
                  </blockquote>

                  <div className="space-y-3 text-[13px] leading-relaxed text-[#dbe4f0]">
                    {selectedView.entry.paragraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>

                  <footer className="pt-3 border-t border-[#1e2638]">
                    <div className="text-[10px] font-mono-num uppercase tracking-[0.14em] text-[#64748b]">
                      Anchor Field Note
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#94a3b8]">
                      {selectedView.entry.fieldNote}
                    </p>
                  </footer>
                </article>
              ) : (
                <div className="my-auto py-8 px-4 text-center space-y-3">
                  <div className="inline-block px-2.5 py-1 font-mono-num text-[10px] uppercase tracking-[0.18em] text-[#94a3b8] bg-[#141926] border border-[#2d374c]">
                    {selectedView.entry.code} · SIGNAL ENCRYPTED
                  </div>
                  <h3 className="font-display text-xl font-bold tracking-[0.08em] text-[#cbd5e1]">
                    {selectedView.entry.title}
                  </h3>
                  <p className="text-xs text-[#94a3b8] max-w-sm mx-auto leading-relaxed">
                    This archive dossier is currently sealed inside the Fracture static.
                  </p>
                  {selectedView.lockHint && (
                    <div className="mt-4 inline-block px-4 py-2.5 bg-[#121928] border border-[#38e8f2]/45 text-xs text-[#7cecf4]">
                      How to unlock: {selectedView.lockHint}
                    </div>
                  )}
                </div>
              )
            ) : (
              <div className="my-auto text-center text-xs text-[#64748b]">
                Select a dossier to inspect.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
