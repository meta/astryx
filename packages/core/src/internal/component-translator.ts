// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file component-translator.ts
 * @input Core's component translator and English fallback registration
 * @output `@astryxdesign/core/internal/component-translator`:
 *   useComponentTranslator and registerEnglishFallback, by name
 * @position An internal entry for Astryx's own packages, outside the public
 *   API and its compatibility promise. The `@astryx/no-core-internal-import`
 *   lint rule allows it only in Core, Lab and Charts.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */
export {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
