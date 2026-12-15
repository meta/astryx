// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The font table a host published in this runtime before the bundle ran: the host app's project host prelude
 * (platform/src/preview/prelude; internal to the theme, not a public export) leaves `globalThis.__astryxPreviewPrelude.fonts` — the project's own table when the
 * host has it, else the families the host app bundles — so a previewed project that mounts `AstryxProvider` with no
 * `fonts` prop resolves those faces instead of the system's, with no Preview code of its own. An explicit `fonts` prop
 * wins everywhere, and outside a prelude host there is no table (the standalone app passes its own, `SHELL_FONTS`).
 *
 * Read once per provider: the marker is written before any module of the bundle and never changes. Only well-formed
 * faces count (family → weight `100`…`900` → a non-empty PostScript name); anything else is ignored, so nothing but a
 * registry shape reaches the resolver.
 */
import type {FontWeightValue} from '../generated/Tokens';
import type {FontRegistry} from '../fonts';

const WEIGHTS: readonly FontWeightValue[] = [
  100, 200, 300, 400, 500, 600, 700, 800, 900,
];

/** `table` as a `FontRegistry` when it has at least one well-formed face, else undefined. */
export function toFontRegistry(table: unknown): FontRegistry | undefined {
  if (typeof table !== 'object' || table === null || Array.isArray(table)) {
    return undefined;
  }
  const out: Record<string, Partial<Record<FontWeightValue, string>>> = {};
  for (const [family, faces] of Object.entries(
    table as Record<string, unknown>,
  )) {
    if (typeof faces !== 'object' || faces === null || Array.isArray(faces)) {
      continue;
    }
    const weights: Partial<Record<FontWeightValue, string>> = {};
    for (const [key, name] of Object.entries(
      faces as Record<string, unknown>,
    )) {
      const weight = Number(key) as FontWeightValue;
      if (
        WEIGHTS.includes(weight) &&
        typeof name === 'string' &&
        name.length > 0
      ) {
        weights[weight] = name;
      }
    }
    if (Object.keys(weights).length > 0) {
      out[family] = weights;
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** The host prelude's font table in this runtime, or undefined (no prelude ran, or it published none). */
export function hostFontRegistry(
  target: unknown = globalThis,
): FontRegistry | undefined {
  const marker = (target as {__astryxPreviewPrelude?: unknown} | null)
    ?.__astryxPreviewPrelude;
  if (typeof marker !== 'object' || marker === null) {
    return undefined;
  }
  return toFontRegistry((marker as {fonts?: unknown}).fonts);
}
