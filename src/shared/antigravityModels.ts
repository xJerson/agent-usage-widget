import type { AgentInfo, UsageEntry } from './types';

export const GEMINI_MODEL_AGENT: AgentInfo = {
  id: 'antigravity:gemini',
  name: 'Gemini',
  planLabel: 'Flash 3.8 & Pro',
  brand: '#4E82EE',
  brandLight: '#A87FFB',
};

export const ARGON_MODEL_AGENT: AgentInfo = {
  id: 'antigravity:argon',
  name: 'Argon 4',
  planLabel: 'Argon 4',
  brand: '#9333ea',
  brandLight: '#c084fc',
};

export const THIRD_PARTY_MODEL_AGENT: AgentInfo = {
  id: 'antigravity:3p',
  name: 'Claude / 3P',
  planLabel: 'Sonnet & OSS',
  brand: '#d97757',
  brandLight: '#f2b08c',
};

export interface SplitAntigravityResult {
  gemini: UsageEntry;
  argon: UsageEntry;
  thirdParty: UsageEntry;
}

export interface AntigravityModelEntry {
  key: string;
  shortName: string;
  logoId: string;
  entry: UsageEntry;
}

const DYNAMIC_PALETTE: Array<[string, string]> = [
  ['#0ea5e9', '#38bdf8'],
  ['#10b981', '#6ee7b7'],
  ['#f59e0b', '#fcd34d'],
  ['#ec4899', '#f9a8d4'],
];

function dynamicFamilyKey(windowId: string): string {
  return (
    windowId
      .toLowerCase()
      .replace(/[-_](?:5h|weekly|7d|wtu)$/gi, '')
      .replace(/[-_](?:5h|weekly|7d|wtu)(?=[-_])/gi, '')
      .replace(/^[-_]+|[-_]+$/g, '') || windowId.toLowerCase()
  );
}

function formatFamilyLabel(key: string): string {
  return key
    .split(/[-_]+/)
    .filter(Boolean)
    .map((p) => (p === '3p' ? '3P' : p === 'oss' ? 'OSS' : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(' ');
}

/**
 * Splits a unified Antigravity UsageEntry into 3 distinct model-family entries:
 * 1. Gemini: Gemini models (gemini-5h, gemini-weekly)
 * 2. Argon: Argon 4 reasoning tokens (gemini-argon-wtu-weekly)
 * 3. Third-party: Claude & OSS models (3p-5h, 3p-weekly)
 */
export function splitAntigravityEntry(agyEntry: UsageEntry): SplitAntigravityResult {
  const snap = agyEntry.snapshot;
  const windows = snap?.windows ?? [];

  const argonWindows = windows.filter((w) => w.id?.includes('argon'));
  const thirdPartyWindows = windows.filter((w) => w.id?.startsWith('3p-'));
  const geminiWindows = windows.filter((w) => !w.id?.includes('argon') && !w.id?.startsWith('3p-'));

  return {
    gemini: {
      agent: GEMINI_MODEL_AGENT,
      snapshot: snap
        ? { ...snap, agentId: GEMINI_MODEL_AGENT.id, plan: GEMINI_MODEL_AGENT.planLabel, windows: geminiWindows }
        : null,
    },
    argon: {
      agent: ARGON_MODEL_AGENT,
      snapshot: snap
        ? { ...snap, agentId: ARGON_MODEL_AGENT.id, plan: ARGON_MODEL_AGENT.planLabel, windows: argonWindows }
        : null,
    },
    thirdParty: {
      agent: THIRD_PARTY_MODEL_AGENT,
      snapshot: snap
        ? {
            ...snap,
            agentId: THIRD_PARTY_MODEL_AGENT.id,
            plan: THIRD_PARTY_MODEL_AGENT.planLabel,
            windows: thirdPartyWindows,
          }
        : null,
    },
  };
}

/**
 * Returns ONLY the model families that actually have quota windows in the current Antigravity snapshot.
 * Retired families (e.g. Argon when removed by Antigravity CLI) are omitted so no orphan bubble is created;
 * newly introduced quota families automatically get their own selectable bubble.
 * Ordered so secondary families appear first and Gemini stays last (at the anchor position).
 */
export function extractAntigravityModels(agyEntry: UsageEntry): AntigravityModelEntry[] {
  const snap = agyEntry.snapshot;
  const windows = snap?.windows ?? [];
  if (!snap || windows.length === 0) {
    return [
      {
        key: 'gemini',
        shortName: 'Gemini',
        logoId: 'antigravity:gemini',
        entry: { agent: GEMINI_MODEL_AGENT, snapshot: snap },
      },
    ];
  }

  const geminiWindows = windows.filter((w) => w.id === 'gemini-5h' || w.id === 'gemini-weekly' || !w.id);
  const thirdPartyWindows = windows.filter((w) => w.id?.startsWith('3p-'));
  const argonWindows = windows.filter((w) => w.id?.includes('argon'));
  const extraWindows = windows.filter(
    (w) => w.id && w.id !== 'gemini-5h' && w.id !== 'gemini-weekly' && !w.id.startsWith('3p-') && !w.id.includes('argon'),
  );

  const out: AntigravityModelEntry[] = [];

  // Any newly introduced unknown quota family gets its own dynamic widget
  const extraGroups = new Map<string, typeof extraWindows>();
  for (const w of extraWindows) {
    const fk = dynamicFamilyKey(w.id!);
    const list = extraGroups.get(fk) ?? [];
    list.push(w);
    extraGroups.set(fk, list);
  }
  let colorIdx = 0;
  for (const [fk, groupWindows] of extraGroups) {
    const [brand, brandLight] = DYNAMIC_PALETTE[colorIdx++ % DYNAMIC_PALETTE.length]!;
    const label = groupWindows[0]?.models || formatFamilyLabel(fk);
    const agent: AgentInfo = {
      id: `antigravity:${fk}`,
      name: label,
      planLabel: label,
      brand,
      brandLight,
    };
    out.push({
      key: fk,
      shortName: label,
      logoId: 'antigravity:gemini',
      entry: { agent, snapshot: { ...snap, agentId: agent.id, plan: agent.planLabel, windows: groupWindows } },
    });
  }

  if (thirdPartyWindows.length > 0) {
    out.push({
      key: '3p',
      shortName: 'Claude 3P',
      logoId: 'antigravity:3p',
      entry: {
        agent: THIRD_PARTY_MODEL_AGENT,
        snapshot: { ...snap, agentId: THIRD_PARTY_MODEL_AGENT.id, plan: THIRD_PARTY_MODEL_AGENT.planLabel, windows: thirdPartyWindows },
      },
    });
  }

  if (argonWindows.length > 0) {
    out.push({
      key: 'argon',
      shortName: 'Argon 4',
      logoId: 'antigravity:argon',
      entry: {
        agent: ARGON_MODEL_AGENT,
        snapshot: { ...snap, agentId: ARGON_MODEL_AGENT.id, plan: ARGON_MODEL_AGENT.planLabel, windows: argonWindows },
      },
    });
  }

  if (geminiWindows.length > 0) {
    const activeGeminiLabel = geminiWindows[0]?.models;
    const planLabel = activeGeminiLabel && !activeGeminiLabel.includes('3.8 Flash') ? activeGeminiLabel : GEMINI_MODEL_AGENT.planLabel;
    out.push({
      key: 'gemini',
      shortName: 'Gemini',
      logoId: 'antigravity:gemini',
      entry: {
        agent: GEMINI_MODEL_AGENT,
        snapshot: { ...snap, agentId: GEMINI_MODEL_AGENT.id, plan: planLabel, windows: geminiWindows },
      },
    });
  }

  return out;
}
