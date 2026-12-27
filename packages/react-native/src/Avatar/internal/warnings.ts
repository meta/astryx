// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Avatar/internal/warnings.ts
 * @input Where an interactive avatar or overflow chip lacks an accessible name
 * @output One development warning per kind (core: "an interactive avatar without one warns in development")
 * @position Private to the Avatar group; `resetAvatarWarnings` is for tests.
 */
const warned = new Set<string>();

export function warnUnnamed(where: string): void {
  if (!__DEV__ || warned.has(where)) {
    return;
  }
  warned.add(where);
  console.warn(
    `Avatar: an interactive avatar (${where}) needs \`name\` or \`alt\`; it is the control's accessible name.`,
  );
}

export function resetAvatarWarnings(): void {
  warned.clear();
}
