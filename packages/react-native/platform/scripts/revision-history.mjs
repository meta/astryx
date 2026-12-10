// Copyright (c) Meta Platforms, Inc. and affiliates.

// A spec's `Version history` read per platform (rule C10, scripts/check-platform-capabilities.mjs). A spec's REVISION is
// the latest entry overall; an entry may name the platforms it concerns right after its dash —
// `5 — (iOS) a stack's first screen …` (or before it: `5 (iOS) — …`) — and an entry with no such mark concerns every
// platform. A platform's binary may report a revision below the latest only when every entry above what it reports is
// marked for other platforms only (a behaviour that platform does not have); anything else is a missing change.

const PLATFORM_LIST = /^\s*(ios|android)(\s*,\s*(ios|android))*\s*$/i;

/** The `Version history` entries of a spec source, in order: `{revision, platforms}` (`platforms` null = every platform). */
export function historyEntries(text) {
  const history = /Version history([\s\S]*?)\*\//.exec(text)?.[1] ?? '';
  const entries = [];
  for (const match of history.matchAll(/(?:^|[;:,.(]|\n \*)\s*(\d+)\s*(?:\(([^)]*)\))?\s*—\s*(?:\(([^)]*)\))?/g)) {
    const mark = [match[2], match[3]].find(value => value !== undefined && PLATFORM_LIST.test(value));
    entries.push({revision: Number(match[1]), platforms: mark ? mark.split(',').map(name => name.trim().toLowerCase()) : null});
  }
  return entries;
}

/** The latest entry's number (1 for a spec without a history). */
export function latestRevision(entries) {
  return entries.length ? Math.max(...entries.map(entry => entry.revision)) : 1;
}

/** Why `reported` (what `platform`'s binary registers) does not fit the history, or null when it does. */
export function platformRevisionProblem(entries, platform, reported) {
  const latest = latestRevision(entries);
  if (reported === latest) return null;
  if (reported > latest) return `${platform} reports ${reported}, above the latest entry (${latest})`;
  const missing = entries.filter(entry => entry.revision > reported && (entry.platforms === null || entry.platforms.includes(platform))).map(entry => entry.revision);
  return missing.length ? `${platform} reports ${reported}, below ${missing.join(', ')} (not marked for other platforms only)` : null;
}
