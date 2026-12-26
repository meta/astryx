// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Absolute path of packages/core/src. */
export const CORE_SRC_DIR: string;
/** Absolute path of the generated per-module English maps. */
export const ENGLISH_FALLBACK_DIR: string;
/** Absolute path of packages/charts/src. */
export const CHARTS_SRC_DIR: string;
/** Absolute path of Charts' generated per-module English maps. */
export const CHARTS_ENGLISH_FALLBACK_DIR: string;
/** Core modules (relative to src) that register the whole English catalog. */
export const FULL_FALLBACK_MODULES: readonly string[];
/** A package whose modules register their own English. */
export interface EnglishFallbackPackage {
  /** The source directory, relative to the repository root. */
  readonly label: string;
  readonly srcDir: string;
  readonly outDir: string;
  /** Modules (relative to src) that register the whole English catalog. */
  readonly fullFallbackModules: readonly string[];
  /** The one module (relative to src) that imports the whole catalog, if any. */
  readonly fullCatalogModule: string | null;
  readonly publicTranslatorImport: RegExp;
  readonly publicContextImport: RegExp;
  readonly fullCatalogImport: RegExp;
  /** The directory (relative to src) whose modules may import the public paths, if any. */
  readonly publicPathsDir: string | null;
  readonly translatorHint: string;
  readonly contextHint: string;
}
export const CORE_FALLBACK_PACKAGE: EnglishFallbackPackage;
export const CHARTS_FALLBACK_PACKAGE: EnglishFallbackPackage;
export const ENGLISH_FALLBACK_PACKAGES: readonly EnglishFallbackPackage[];
/** Whether a path relative to a package's src ships in the package build. */
export function isShippedSourceModule(relPath: string): boolean;
/** Every string literal in a module that is a key of `catalog`, sorted. */
export function collectCatalogKeys(
  sourceText: string,
  fileName: string,
  catalog: Readonly<Record<string, string>>,
): string[];
/** Shipped module (relative to `srcDir`, default Core's) → the catalog keys it names. */
export function collectEnglishFallbackSlices(
  englishCatalog: Readonly<Record<string, string>>,
  srcDir?: string,
): Map<string, string[]>;
/** A module's generated map path, relative to its package's map directory. */
export function getSliceModuleName(sourceRel: string): string;
/** The specifier a module imports its generated map with. */
export function getSliceImportSpecifier(sourceRel: string): string;
/** Modules that name keys without reaching their own map, and other misuse. */
export function findWiringProblems(
  slices: Map<string, string[]>,
  srcDir?: string,
  fallbackPackage?: EnglishFallbackPackage,
): string[];
