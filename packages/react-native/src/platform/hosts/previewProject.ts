// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Whether this runtime is an Astryx Preview project: its entry evaluated `@astryxdesign/react-native/preview`
 * (`__astryxPreviewProject`); the project host's prelude ran before its bundle (`__astryxPreviewPrelude`, the host-owned
 * marker of protocol AstryxPreviewPrelude revision 1: an object with a numeric `version`; a project need not import any
 * Preview code); or, on Preview builds before the prelude, the host's inspector channel (`__astryxInspectHost`, a
 * function every Astryx Preview build installs in a project's runtime). The same signals as the preview entry's
 * `isHostedByAstryx`, read here without importing src/preview (check:source keeps it self-contained).
 */
export function isPreviewProject(): boolean {
  const scope = globalThis as {
    __astryxPreviewProject?: unknown;
    __astryxPreviewPrelude?: unknown;
    __astryxInspectHost?: unknown;
  };
  const marker = scope.__astryxPreviewPrelude as
    {version?: unknown} | null | undefined;
  return (
    scope.__astryxPreviewProject === true ||
    (typeof marker === 'object' &&
      marker !== null &&
      typeof marker.version === 'number') ||
    typeof scope.__astryxInspectHost === 'function'
  );
}
