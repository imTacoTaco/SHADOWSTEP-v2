import React, { useState } from 'react';
import { ARTIFACT_LIST } from '../game/artifacts';
import {
  ALL_BOON_IDS,
  BOON_CATALOG,
  BOON_FAMILY_META,
  type BoonCatalogEntry,
} from '../game/boonCatalog';
import type { BoonFamily, PlayerProfile } from '../game/types';
import { getAspectsForWeapon } from '../game/weaponAspects';
import { getAllWeaponDefinitions } from '../game/weapons';
import { ArtifactIcon, FamilyIcon, SIMPLE_FAMILY_LABEL, SynergyIcon } from './BoonIcons';

type CodexSection = 'boons' | 'synergies' | 'weapons' | 'artifacts' | 'status';

interface CodexPanelProps {
  profile: PlayerProfile;
}

const FAMILY_ORDER: BoonFamily[] = [
  'fracture',
  'momentum',
  'entropy',
  'bastion',
  'void',
  'resonance',
];

const ALL_BOON_ENTRIES: readonly BoonCatalogEntry[] = ALL_BOON_IDS.map((id) => BOON_CATALOG[id]);

const EFFECT_ENTRIES = [
  {
    id: 'mark',
    name: 'Mark',
    color: '#38e8f2',
    detail: 'Marked enemies take extra damage. With Daggers, press E to teleport behind them.',
  },
  {
    id: 'burn',
    name: 'Burn',
    color: '#fb923c',
    detail: 'Deals damage over time and lowers enemy attack damage.',
  },
  {
    id: 'shield',
    name: 'Shield',
    color: '#34d399',
    detail: 'Blocks the next hit completely without losing health.',
  },
  {
    id: 'upgrade',
    name: 'Power Upgrade',
    color: '#38bdf8',
    detail: 'Raises an existing power up to Level 5 for stronger numbers.',
  },
];

export const CodexPanel: React.FC<CodexPanelProps> = ({ profile }) => {
  const [section, setSection] = useState<CodexSection>('boons');
  const [familyFilter, setFamilyFilter] = useState<'all' | 'legendary' | BoonFamily>('all');

  const discoveredBoons = new Set(profile.discoveredBoons);
  const discoveredSynergies = new Set(profile.discoveredSynergies);
  const unlockedWeapons = new Set(profile.unlockedWeapons);
  const unlockedAspects = new Set(profile.unlockedAspects);
  const unlockedArtifacts = new Set(profile.unlockedArtifacts);

  const nonSynergyBoons = ALL_BOON_ENTRIES.filter((b) => !b.isSynergy);
  const synergyBoons = ALL_BOON_ENTRIES.filter((b) => b.isSynergy);

  const visibleBoons = nonSynergyBoons.filter((b) => {
    if (familyFilter === 'all') return true;
    if (familyFilter === 'legendary') return Boolean(b.isLegendary);
    return b.family === familyFilter;
  });

  const sections: Array<{ id: CodexSection; label: string; count: string }> = [
    {
      id: 'boons',
      label: 'Powers',
      count: `${nonSynergyBoons.filter((b) => discoveredBoons.has(b.id)).length}/${nonSynergyBoons.length}`,
    },
    {
      id: 'synergies',
      label: 'Combos',
      count: `${synergyBoons.filter((b) => discoveredSynergies.has(b.id) || discoveredBoons.has(b.id)).length}/${synergyBoons.length}`,
    },
    {
      id: 'weapons',
      label: 'Weapons',
      count: `${profile.unlockedWeapons.length}/4`,
    },
    {
      id: 'artifacts',
      label: 'Charms',
      count: `${profile.unlockedArtifacts.length}/${ARTIFACT_LIST.length}`,
    },
    {
      id: 'status',
      label: 'Effects',
      count: `${EFFECT_ENTRIES.length}`,
    },
  ];

  return (
    <div data-testid="codex-panel" className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        {sections.map((s) => {
          const active = section === s.id;
          return (
            <button
              key={s.id}
              type="button"
              data-testid={`codex-tab-${s.id}`}
              onClick={() => setSection(s.id)}
              className="px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
              style={{
                backgroundColor: active ? '#1b1a30' : '#101420',
                border: `1px solid ${active ? '#b784f7' : '#252f44'}`,
                color: active ? '#f8fafc' : '#94a3b8',
              }}
            >
              {s.label}{' '}
              <span className="ml-1 font-mono-num text-[11px] text-[#94a3b8]">{s.count}</span>
            </button>
          );
        })}
      </div>

      {/* POWERS */}
      {section === 'boons' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(['all', ...FAMILY_ORDER, 'legendary'] as const).map((key) => {
              const active = familyFilter === key;
              const accent =
                key === 'all'
                  ? '#38e8f2'
                  : key === 'legendary'
                  ? '#f59e0b'
                  : BOON_FAMILY_META[key].accentHex;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFamilyFilter(key)}
                  className="px-2.5 py-1 text-xs cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? '#162233' : '#0f131f',
                    border: `1px solid ${active ? accent : '#242e42'}`,
                    color: active ? '#f8fafc' : '#94a3b8',
                  }}
                >
                  {key === 'all'
                    ? 'All'
                    : key === 'legendary'
                    ? 'Gold'
                    : SIMPLE_FAMILY_LABEL[key]}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[400px] overflow-y-auto pr-1">
            {visibleBoons.map((boon) => {
              const discovered = discoveredBoons.has(boon.id);
              const famMeta = BOON_FAMILY_META[boon.family];
              const previewRarity = boon.isLegendary ? 'legendary' : 'common';

              return (
                <div
                  key={boon.id}
                  className="p-3"
                  style={{
                    backgroundColor: discovered ? '#111624' : '#0d1019',
                    border: `1px solid ${
                      discovered
                        ? boon.isLegendary
                          ? 'rgba(245, 158, 11, 0.5)'
                          : `${famMeta.accentHex}45`
                        : '#202738'
                    }`,
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-8 h-8 shrink-0 flex items-center justify-center"
                      style={{
                        backgroundColor: '#0b0e17',
                        border: `1px solid ${discovered ? famMeta.accentHex : '#2a3347'}`,
                        opacity: discovered ? 1 : 0.5,
                      }}
                    >
                      <FamilyIcon
                        family={boon.family}
                        color={famMeta.accentHex}
                        className="w-4 h-4"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[#f8fafc] truncate">
                          {boon.name}
                        </span>
                        <span
                          className="text-[11px] shrink-0"
                          style={{ color: famMeta.accentHex }}
                        >
                          {SIMPLE_FAMILY_LABEL[boon.family]}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#94a3b8] leading-snug">
                        {boon.summaryFor(previewRarity, 1)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* COMBOS */}
      {section === 'synergies' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
          {synergyBoons.map((syn) => {
            const discovered = discoveredSynergies.has(syn.id) || discoveredBoons.has(syn.id);
            const prereqs = syn.synergyPrerequisites ?? [];
            return (
              <div
                key={syn.id}
                className="p-3.5"
                style={{
                  backgroundColor: discovered ? '#171526' : '#0f131f',
                  border: `1px solid ${discovered ? 'rgba(245, 158, 11, 0.5)' : '#252e42'}`,
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SynergyIcon className="w-4 h-4 shrink-0" />
                    <span className="text-sm font-semibold text-[#f8fafc]">{syn.name}</span>
                  </div>
                  {discovered && <span className="text-[11px] text-[#f59e0b]">Found</span>}
                </div>
                <p className="mt-1.5 text-xs text-[#cbd5e1] leading-snug">
                  {syn.summaryFor('epic', 1)}
                </p>
                <div className="mt-2 pt-2 border-t border-[#242c40] text-[11px] text-[#fde68a]">
                  Needs: {prereqs.map((id) => BOON_CATALOG[id]?.name ?? id).join(' + ')}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* WEAPONS */}
      {section === 'weapons' && (
        <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
          {getAllWeaponDefinitions().map((weapon) => {
            const weaponOwned = unlockedWeapons.has(weapon.id);
            const aspects = getAspectsForWeapon(weapon.id);
            return (
              <div
                key={weapon.id}
                className="p-3.5"
                style={{
                  backgroundColor: '#101522',
                  border: `1px solid ${weaponOwned ? 'rgba(56, 232, 242, 0.35)' : '#232c40'}`,
                }}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-sm font-bold text-[#f8fafc]">
                    {weapon.name}
                  </span>
                  <span className="font-mono-num text-xs text-[#94a3b8]">
                    {weaponOwned ? 'Owned' : `${weapon.unlockCost}`}
                  </span>
                </div>
                <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-2">
                  {aspects.map((aspect) => {
                    const owned = unlockedAspects.has(aspect.id);
                    return (
                      <div
                        key={aspect.id}
                        className="p-2.5 bg-[#0c101a] border"
                        style={{
                          borderColor: owned ? 'rgba(56, 232, 242, 0.35)' : '#222b3d',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#f1f5f9]">{aspect.name}</span>
                          <span
                            className="font-mono-num text-[11px]"
                            style={{ color: owned ? '#34d399' : '#f59e0b' }}
                          >
                            {owned ? 'Owned' : `${aspect.unlockCostResidue}`}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#94a3b8]">{aspect.summary}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CHARMS */}
      {section === 'artifacts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
          {ARTIFACT_LIST.map((artifact) => {
            const owned = unlockedArtifacts.has(artifact.id);
            return (
              <div
                key={artifact.id}
                className="p-3.5 flex items-start gap-3"
                style={{
                  backgroundColor: '#101522',
                  border: `1px solid ${owned ? `${artifact.accentHex}55` : '#232c40'}`,
                }}
              >
                <div
                  className="w-9 h-9 shrink-0 flex items-center justify-center"
                  style={{
                    backgroundColor: '#0b0e17',
                    border: `1px solid ${owned ? artifact.accentHex : '#2a3347'}`,
                  }}
                >
                  <ArtifactIcon
                    artifactId={artifact.id}
                    color={artifact.accentHex}
                    className="w-5 h-5"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#f8fafc]">{artifact.name}</span>
                    <span
                      className="font-mono-num text-[11px]"
                      style={{ color: owned ? '#34d399' : '#f59e0b' }}
                    >
                      {owned ? 'Owned' : `${artifact.unlockCostResidue}`}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#94a3b8] leading-snug">{artifact.summary}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* EFFECTS */}
      {section === 'status' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {EFFECT_ENTRIES.map((st) => (
            <div
              key={st.id}
              className="p-3.5 bg-[#101522]"
              style={{
                borderLeft: `2px solid ${st.color}`,
                borderTop: '1px solid #232c40',
                borderRight: '1px solid #232c40',
                borderBottom: '1px solid #232c40',
              }}
            >
              <div className="text-sm font-semibold text-[#f8fafc]">{st.name}</div>
              <p className="mt-1 text-xs text-[#94a3b8] leading-relaxed">{st.detail}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
