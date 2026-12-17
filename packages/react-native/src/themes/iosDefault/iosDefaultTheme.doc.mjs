// Copyright (c) Meta Platforms, Inc. and affiliates.

// The iOS Default theme's doc words (the role a published theme's ThemeDoc plays): its label and one-line description,
// read by scripts/theme/generate-rn-theme.mjs into the theme list (src/theme/generated/themes.ts).
export default {
  name: 'iosDefault',
  displayName: 'iOS Default',
  // It mirrors the system exactly, contrast included: Apple's standard labels at default settings (secondary words are
  // 3.3:1 on a grouped page in light, as in Apple's apps) and Apple's Increase Contrast labels when the person turns
  // that setting on. The 4.5:1 secondary-text floor of the Astryx-designed themes does not apply to it.
  description: 'Aims to look like iOS: system colours, type and native controls.',
  // The Astryx CLI reads every doc under the package's components root (astryx.integration.mjs `components: './src'`)
  // as a component's; a hidden doc is skipped there, and this one is a theme's.
  hidden: true,
};
