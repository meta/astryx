#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Build-time theme generator (rn-library.md section 2; proposal B §1.2):
//   node scripts/theme/generate-rn-theme.mjs           write the generated files
//   node scripts/theme/generate-rn-theme.mjs --check   write nothing; fail on any content difference (the `// Source:`
//                                                      version line is information and is not compared)
//
// Inputs are the installed build-time packages of the doc-site app (its devDependencies):
// @astryxdesign/core and every theme package listed in ./themes.config.mjs, each pinned exactly. Each theme
// and mode is resolved by core's own resolveThemeTokens(theme, {mode}); each CSS value is converted by
// ./css-values.mjs. The coarse-pointer adaptation rules a theme declares are resolved the same way and
// emitted as data; the runtime applies them (DECISIONS B1). Rules may name a `platform` (ios | android | web, the Astryx
// surface); ./platform-rules.mjs lists the platform rules a theme does not declare yet (Neutral's iOS and Android control
// heights and text roles) in the same theme-config form, resolved the same way after the theme's own. A platform rule
// resolves over the theme's phone rules, so it carries their values at every width. Nothing under src/ imports core.
//
// Writes:
//   src/theme/generated/Tokens.ts          types (identical for every theme)
//   src/theme/generated/<name>Theme.ts     one per configured theme plus defaultTheme (core defaults, internal) (values, light + dark,
//                                          adaptation layers, on-media overrides, theme-local tokens, component
//                                          overrides and their report: ./component-overrides.mjs, DECISIONS I13)
//   src/theme/generated/themes.ts          the theme list (name, label, description, definition) in config order,
//                                          `default` last; the doc site's theme picker reads it
//   src/theme/generated/syntaxPresets.ts   core's syntax-highlighting presets as RN colours
//   src/theme/generated/componentTargets.ts  the component-override targets the runtime accepts (component-overrides.mjs)
//   src/icons/generated/builtinIconNames.ts  core's semantic icon names
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {CORE_DEFAULTS, LOCAL_THEMES, PUBLISHED_THEMES, iconRegistryExportName, localThemeDocPath, localThemeModule, themeDocPath, themeExportName} from './themes.config.mjs';
import {RN_TARGETS, convertComponentOverrides} from './component-overrides.mjs';
import {ADAPTATION_PLATFORMS, themeRules} from './platform-rules.mjs';
import {secondaryBackgrounds, stepToFloor} from './text-contrast.mjs';
import {substituteVars, toBezier, toColor, toFamilies, toLeading, toMilliseconds, toPoints, toShadow, toWeight, isColor, isLength, resolveLightDark} from './css-values.mjs';
import {docAppFolder} from '../docApp.mjs';
import {formatSources} from '../prettier.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(here, '../..');
/** A copyright line (and the blank line after it) at the top of a file. */
const COPYRIGHT_LINE = /^\/\/ Copyright \(c\) [^\n]*\n\n/;
const REPO_ROOT = path.resolve(PACKAGE_ROOT, '../..');
// The build-time packages are the example app's devDependencies; without an example app, the package's own.
const APP_ROOT = docAppFolder(REPO_ROOT) ? path.join(REPO_ROOT, docAppFolder(REPO_ROOT)) : PACKAGE_ROOT;
const appRequire = createRequire(path.join(APP_ROOT, 'package.json'));
const MODES = ['light', 'dark'];

/** Token names read by nothing in React Native, with the reason. Any other unknown group fails the run. */
const IGNORED = [
  [/^--_astryx-/, 'core-private bookkeeping'],
  [/^--focus-outline-style$/, 'React Native draws solid outlines only'],
  [/^--ease-(entrance|move|exit)$/, 'not in the RN token surface (proposal B §1.3 keeps ease-standard)'],
];

function packageRoot(name) {
  let directory = path.dirname(appRequire.resolve(name));
  while (!fs.existsSync(path.join(directory, 'package.json')) || JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8')).name !== name) {
    const parent = path.dirname(directory);
    if (parent === directory) throw new Error(`cannot find the package root of ${name}`);
    directory = parent;
  }
  return directory;
}

const versionOf = name => JSON.parse(fs.readFileSync(path.join(packageRoot(name), 'package.json'), 'utf8')).version;
const importFrom = specifier => import(pathToFileURL(appRequire.resolve(specifier)).href);
const camel = text => text.replace(/-([a-z0-9])/g, (_, char) => char.toUpperCase());

// ---------------------------------------------------------------------------------------------------
// Token conversion

/** Puts one resolved CSS token into the RN token tree; returns false when the name is not a token group. */
function place(tree, name, value, mode) {
  const set = (group, key, converted) => {
    tree[group] ??= {};
    tree[group][key] = converted;
  };
  const setIn = (group, sub, key, converted) => {
    tree[group] ??= {};
    tree[group][sub] ??= {};
    tree[group][sub][key] = converted;
  };
  let match;
  if ((match = name.match(/^--color-(.+)$/))) set('color', camel(match[1]), toColor(value, mode));
  else if ((match = name.match(/^--spacing-(.+)$/))) set('space', `s${match[1].replace(/-/g, '_')}`, toPoints(value));
  else if ((match = name.match(/^--radius-(.+)$/))) set('radius', camel(match[1]), toPoints(value));
  else if ((match = name.match(/^--size-(.+)$/))) set('size', camel(match[1]), toPoints(value));
  else if (name === '--border-width') set('size', 'borderWidth', toPoints(value));
  else if ((match = name.match(/^--shadow-(.+)$/))) set('shadow', camel(match[1]), toShadow(value, mode));
  else if ((match = name.match(/^--duration-(.+)$/))) set('motion', camel(match[1]), toMilliseconds(value));
  else if (name === '--ease-standard') set('motion', 'easeStandard', toBezier(value));
  else if (name === '--focus-outline-width') set('focus', 'outlineWidth', toPoints(value));
  else if (name === '--focus-outline-offset') set('focus', 'outlineOffset', toPoints(value));
  else if (name === '--focus-outline-color') set('focus', 'outlineColor', toColor(value, mode));
  else if ((match = name.match(/^--font-family-(.+)$/))) setIn('font', 'family', camel(match[1]), toFamilies(value));
  else if ((match = name.match(/^--font-size-(.+)$/))) setIn('font', 'size', /^\d/.test(match[1]) ? `s${match[1]}` : camel(match[1]), toPoints(value));
  else if ((match = name.match(/^--font-weight-(.+)$/))) setIn('font', 'weight', camel(match[1]), toWeight(value));
  else if ((match = name.match(/^--text-(.+)-(size|weight|leading)$/))) {
    const style = camel(match[1]);
    const converted = match[2] === 'size' ? toPoints(value) : match[2] === 'weight' ? toWeight(value) : toLeading(value);
    setIn('font', style, match[2], converted);
  } else return false;
  return true;
}

/** resolveThemeTokens output → the RN token tree. Unknown token groups fail; ignored ones are listed above. */
export function convertTokens(resolved, mode, {partial = false} = {}) {
  const tree = {};
  const unknown = [];
  for (const [name, value] of Object.entries(resolved)) {
    if (IGNORED.some(([pattern]) => pattern.test(name))) continue;
    try {
      if (!place(tree, name, value, mode)) unknown.push(name);
    } catch (error) {
      throw new Error(`${name}: ${error.message}`);
    }
  }
  if (unknown.length && !partial) throw new Error(`unknown token group(s): ${unknown.join(', ')} (add them to the generator and to proposal B §1.3 together)`);
  return tree;
}

/** The RN token path a custom property converts to (`--color-text-green` → 'color.textGreen'), or undefined. */
export function tokenPathOf(name, resolved) {
  if (resolved[name] === undefined || IGNORED.some(([pattern]) => pattern.test(name))) return undefined;
  const tree = {};
  try {
    if (!place(tree, name, resolved[name], 'light')) return undefined;
  } catch {
    return undefined;
  }
  const parts = [];
  let node = tree;
  while (isPlainObject(node)) {
    const keys = Object.keys(node);
    if (keys.length !== 1) return undefined;
    parts.push(keys[0]);
    node = node[keys[0]];
  }
  return parts.join('.');
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function deepEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** `a` and `b` (two DeepPartials of one tree) merged; `b` wins on a leaf both name. */
function mergeTrees(a, b) {
  const out = {...a};
  for (const [key, value] of Object.entries(b)) out[key] = isPlainObject(value) && isPlainObject(out[key]) ? mergeTrees(out[key], value) : value;
  return out;
}

/** The members of `next` that differ from `base` (a DeepPartial). */
export function diffTree(base, next) {
  const out = {};
  for (const [key, value] of Object.entries(next)) {
    if (isPlainObject(value) && isPlainObject(base?.[key])) {
      const inner = diffTree(base[key], value);
      if (Object.keys(inner).length) out[key] = inner;
    } else if (!deepEqual(base?.[key], value)) out[key] = value;
  }
  return out;
}

function shapeOf(tree, prefix = '') {
  const paths = [];
  for (const [key, value] of Object.entries(tree)) {
    if (isPlainObject(value)) paths.push(...shapeOf(value, `${prefix}${key}.`));
    else paths.push(`${prefix}${key}`);
  }
  return paths.sort();
}

function convertLocal(value, mode, resolved) {
  const text = resolveLightDark(substituteVars(value, resolved), mode).trim();
  if (isColor(text, mode)) return toColor(text, mode);
  if (isLength(text)) return toPoints(text);
  if (/^-?\d*\.?\d+$/.test(text)) return Number(text);
  return text;
}

// ---------------------------------------------------------------------------------------------------
// Themes

async function loadInputs() {
  const tokens = await importFrom('@astryxdesign/core/theme/tokens');
  const theme = await importFrom('@astryxdesign/core/theme');
  const syntax = await importFrom('@astryxdesign/core/theme/syntax');
  const onMedia = await import(pathToFileURL(path.join(path.dirname(appRequire.resolve('@astryxdesign/core/theme')), 'onMediaTokens.js')).href);
  const themes = [];
  for (const entry of PUBLISHED_THEMES) {
    const module = await importFrom(entry.package);
    const definition = module[themeExportName(entry.name)];
    if (!definition) throw new Error(`${entry.package} exports no ${themeExportName(entry.name)}`);
    if (definition.name !== entry.name) throw new Error(`${entry.package}: ${themeExportName(entry.name)}.name is ${JSON.stringify(definition.name)}, not ${JSON.stringify(entry.name)}`);
    const doc = (await import(pathToFileURL(path.join(packageRoot(entry.package), themeDocPath(entry.name))).href)).default;
    if (doc?.name !== entry.name || typeof doc.displayName !== 'string') throw new Error(`${entry.package} ${themeDocPath(entry.name)}: no displayName for ${entry.name}`);
    themes.push({
      exportName: themeExportName(entry.name),
      name: entry.name,
      label: doc.displayName,
      description: doc.description ?? '',
      source: entry.package,
      definition,
      iconRegistry: module[iconRegistryExportName(entry.name)],
    });
  }
  // Core defaults last: generated for the base layer, never listed (`listed: false`).
  themes.push({exportName: themeExportName(CORE_DEFAULTS.name), name: CORE_DEFAULTS.name, label: '', description: CORE_DEFAULTS.description, source: '@astryxdesign/core (token defaults)', definition: null, listed: false});
  const localThemes = [];
  for (const entry of LOCAL_THEMES) {
    const doc = (await import(pathToFileURL(path.join(PACKAGE_ROOT, localThemeDocPath(entry.name))).href)).default;
    if (doc?.name !== entry.name || typeof doc.displayName !== 'string' || typeof doc.description !== 'string') {
      throw new Error(`${localThemeDocPath(entry.name)}: no displayName/description for ${entry.name}`);
    }
    localThemes.push({exportName: themeExportName(entry.name), name: entry.name, label: doc.displayName, description: doc.description, module: localThemeModule(entry.name), platforms: entry.platforms});
  }
  return {
    localThemes,
    resolveThemeTokens: tokens.resolveThemeTokens,
    breakpoints: theme.DEFAULT_WIDTH_BREAKPOINTS,
    syntaxPresets: syntax.allSyntaxPresets,
    defaultOnMedia: {dark: onMedia.defaultOnDarkTokens, light: onMedia.defaultOnLightTokens},
    themes,
    versions: [['@astryxdesign/core', versionOf('@astryxdesign/core')], ...PUBLISHED_THEMES.map(entry => [entry.package, versionOf(entry.package)])],
    iconRegistrySource: fs.readFileSync(path.join(packageRoot('@astryxdesign/core'), 'src/Icon/globalIconRegistry.tsx'), 'utf8'),
  };
}

function withTokens(definition, extra) {
  return {
    ...definition,
    tokens: {...definition.tokens, ...extra},
    ...(definition.__inputTokens ? {__inputTokens: {...definition.__inputTokens, ...extra}} : {}),
  };
}

/** A theme rule's `when` as the RN runtime reads it: pointer, platform (ios | android | web) and width.below; anything else fails. */
export function adaptationCondition(rule, breakpoints) {
  const when = {};
  for (const [key, value] of Object.entries(rule.when ?? {})) {
    if (key === 'pointer') when.pointer = value;
    else if (key === 'platform') {
      if (!ADAPTATION_PLATFORMS.includes(value)) throw new Error(`unknown adaptation platform ${JSON.stringify(value)} (one of ${ADAPTATION_PLATFORMS.join(', ')})`);
      when.platform = value;
    }
    else if (key === 'width' && isPlainObject(value) && Object.keys(value).join() === 'below') {
      const below = typeof value.below === 'number' ? value.below : breakpoints[value.below];
      if (typeof below !== 'number') throw new Error(`unknown width breakpoint ${JSON.stringify(value.below)}`);
      when.widthBelow = below;
    } else throw new Error(`unsupported adaptation condition ${key}: ${JSON.stringify(value)} (the RN runtime reads pointer, platform and width.below only)`);
  }
  return when;
}

/**
 * The tokens the rules that hold on a phone set, in order (no `platform`, a pointer that is not `fine`; a width bound is
 * ignored). A platform rule resolves over them: on its platform it holds at every width, so it carries the theme's touch
 * values (the display roles, the type scale) where a width-bound phone rule stops holding (an iPad wider than lg).
 */
function phoneTokens(rules) {
  const tokens = {};
  for (const rule of rules) {
    if (rule.when?.platform !== undefined || rule.when?.pointer === 'fine') continue;
    Object.assign(tokens, rule.tokens);
  }
  return tokens;
}

/** One ThemeDefinition value object. */
export function buildTheme(inputs, entry) {
  const {resolveThemeTokens, breakpoints, defaultOnMedia} = inputs;
  const definition = entry.definition;
  const out = {name: entry.name};
  const resolvedByMode = {};
  out.textFloor = [];
  for (const mode of MODES) {
    resolvedByMode[mode] = resolveThemeTokens(definition, {mode});
    out[mode] = convertTokens(resolvedByMode[mode], mode);
    // Secondary words at 4.5:1 on every background they sit on (./text-contrast.mjs).
    const color = out[mode].color;
    const stepped = stepToFloor(color.textSecondary, secondaryBackgrounds(color, mode), mode);
    if (stepped !== color.textSecondary) {
      out.textFloor.push(`${mode} textSecondary ${color.textSecondary} → ${stepped} (4.5:1 on every background: body, surface, card, popover, muted, grouped page)`);
      color.textSecondary = stepped;
    }
  }
  /** The theme with `extra` custom properties set, as an RN token tree, with the same secondary-text floor (so a layer restates no secondary colour it does not change). */
  const resolveWith = (extra, mode) => {
    const tokens = convertTokens(resolveThemeTokens(withTokens(definition, extra), {mode}), mode);
    tokens.color.textSecondary = stepToFloor(tokens.color.textSecondary, secondaryBackgrounds(tokens.color, mode), mode);
    return tokens;
  };
  const rules = themeRules(entry.name, definition);
  out.adaptations = rules.map((rule, index) => {
    const adapted = {when: adaptationCondition(rule, breakpoints)};
    if (adapted.when.platform === undefined) {
      for (const mode of MODES) adapted[mode] = diffTree(out[mode], resolveWith(rule.tokens, mode));
      return adapted;
    }
    // A platform rule: resolved over the phone rules before it, so it carries their values at every width; the layer holds
    // what differs from the theme's root, what differs from the phone values (a role the rule sets back to the root's
    // value, such as Android's 14 dp label, must still beat the phone rule where both hold) and every token the rule names.
    const phone = phoneTokens(rules.slice(0, index));
    for (const mode of MODES) {
      const css = resolveThemeTokens(withTokens(definition, {...phone, ...rule.tokens}), {mode});
      const tokens = resolveWith({...phone, ...rule.tokens}, mode);
      const named = {};
      for (const name of Object.keys(rule.tokens ?? {})) {
        const tokenPath = tokenPathOf(name, css);
        if (tokenPath === undefined) throw new Error(`${entry.name}: platform rule ${JSON.stringify(rule.when)} sets ${name}, which is not an RN token`);
        const keys = tokenPath.split('.');
        let from = tokens;
        let to = named;
        keys.forEach((key, depth) => {
          from = from[key];
          if (depth === keys.length - 1) to[key] = from;
          else to = to[key] ??= {};
        });
      }
      adapted[mode] = mergeTrees(mergeTrees(diffTree(out[mode], tokens), diffTree(resolveWith(phone, mode), tokens)), named);
    }
    return adapted;
  });
  for (const [field, mode, fallback] of [['onDark', 'dark', defaultOnMedia.dark], ['onLight', 'light', defaultOnMedia.light]]) {
    const overrides = (definition?.[field === 'onDark' ? '__onDark' : '__onLight']?.tokens) ?? fallback;
    const record = {};
    for (const [name, value] of Object.entries(overrides)) {
      if (!name.startsWith('--')) continue; // color-scheme: the base mode is the side itself
      record[name] = substituteVars(value, resolvedByMode[mode]);
    }
    out[field] = convertTokens(record, mode, {partial: true});
  }
  const overrides = convertComponentOverrides(definition?.components, {
    tokenPath: name => tokenPathOf(name, resolvedByMode.light),
    radiusFull: out.light.radius.full,
  });
  // Conditional (adaptation) and on-media component layers: none of the published themes declares one; listed if one does.
  const layered = [
    ...rules.map((rule, index) => [`adaptations[${index}]`, rule.components]),
    ['onDark', definition?.__onDark?.components],
    ['onLight', definition?.__onLight?.components],
  ];
  for (const [where, components] of layered) {
    for (const target of Object.keys(components ?? {})) {
      overrides.report.unsupported.push({target, rule: where, property: '*', value: '', reason: 'conditional and on-media component layers are not applied by the React Native runtime', kind: 'unmapped'});
    }
  }
  out.components = overrides.components;
  out.componentReport = overrides.report;
  out.local = {};
  for (const mode of MODES) {
    out.local[mode] = {};
    for (const [name, value] of Object.entries(definition?.localTokens ?? {})) {
      out.local[mode][name] = convertLocal(Array.isArray(value) ? value[mode === 'dark' ? 1 : 0] : value, mode, resolvedByMode[mode]);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Emission

const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const quote = text => `'${String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

/**
 * Deterministic TypeScript literal: object keys sorted, arrays in order, two-space indent. `names` maps a string to the
 * module constant that holds it (`repeatedStrings`); such a string is written as that name. `namesByKey` (a Map, read on
 * this object's own keys only) gives one key's value its own `names`, so a theme's report uses its constants and the
 * rest of the theme stays written out.
 */
export function serialize(value, indent = '', names = undefined, namesByKey = undefined) {
  const next = `${indent}  `;
  if (Array.isArray(value)) {
    if (value.every(item => !isPlainObject(item) && !Array.isArray(item))) return `[${value.map(item => serialize(item, '', names)).join(', ')}]`;
    return value.length ? `[\n${value.map(item => `${next}${serialize(item, next, names)},`).join('\n')}\n${indent}]` : '[]';
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    if (!keys.length) return '{}';
    return `{\n${keys.map(key => `${next}${IDENTIFIER.test(key) ? key : quote(key)}: ${serialize(value[key], next, namesByKey?.get(key) ?? names)},`).join('\n')}\n${indent}}`;
  }
  if (typeof value === 'string') return names?.get(value) ?? quote(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  throw new Error(`cannot serialize ${JSON.stringify(value)}`);
}

function header(inputs, extra = '') {
  return [
    '// The library\'s theme data (scripts/theme/themes.config.mjs names the themes).',
    `// Source: ${inputs.versions.map(([name, version]) => `${name} ${version}`).join(', ')} (build-time devDependencies).`,
    ...(extra ? [extra] : []),
  ].join('\n');
}

const GROUP_DOCS = {
  color: 'Colours: `--color-<rest>` → camelCase, `#rrggbbaa`.',
  space: 'Spacing: `--spacing-<n>` → `s<n>` (`-` → `_`), dp.',
  radius: 'Radii: `--radius-<name>`, dp.',
  size: 'Element sizes and border width, dp.',
  shadow: 'Shadows: React Native `boxShadow` layers (New Architecture).',
  motion: 'Durations in ms; `easeStandard` = Easing.bezier arguments.',
  focus: 'Hardware-keyboard focus ring.',
};

/**
 * Tokens no theme root carries: only an adaptation layer sets them, and the library reads each with its documented
 * fallback. Emitted as optional members of their group's type; a layer that sets any other name absent from the root fails.
 */
export const OPTIONAL_TOKENS = {
  size: {
    buttonMd: "Button's own md height (`--size-button-md`), set by a platform rule (Neutral on iOS); unset, Button md is `elementMd` (40 on Android).",
  },
};

function emitTokensTypes(inputs, sample) {
  const lines = [
    header(inputs),
    "import type {BoxShadowValue} from 'react-native';",
    "import type {ComponentOverrideReport, ThemeComponentOverrides} from '../componentOverrideTypes';",
    "import type {ThemeNativeDefaults} from '../themeNative';",
    "import type {ThemeSprings} from '../springs';",
    '',
  ];
  lines.push('/** `#rrggbbaa`. Every published theme resolves inside sRGB. */');
  lines.push('export type ColorValue = `#${string}`;');
  lines.push('export type FontWeightValue = 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;');
  lines.push('export interface TypeStyleTokens {', '  readonly size: number;', '  readonly weight: FontWeightValue;', '  /** Line-height multiplier. */', '  readonly leading: number;', '}');
  const typeOf = (group, key) => {
    if (group === 'color') return 'ColorValue';
    if (group === 'shadow') return 'readonly BoxShadowValue[]';
    if (group === 'motion') return key === 'easeStandard' ? 'readonly [number, number, number, number]' : 'number';
    if (group === 'focus') return key === 'outlineColor' ? 'ColorValue' : 'number';
    return 'number';
  };
  const names = {color: 'ColorTokens', space: 'SpaceTokens', radius: 'RadiusTokens', size: 'SizeTokens', shadow: 'ShadowTokens', motion: 'MotionTokens', focus: 'FocusTokens'};
  for (const [group, name] of Object.entries(names)) {
    lines.push('', `/** ${GROUP_DOCS[group]} */`, `export interface ${name} {`);
    for (const key of Object.keys(sample[group]).sort()) lines.push(`  readonly ${key}: ${typeOf(group, key)};`);
    for (const [key, doc] of Object.entries(OPTIONAL_TOKENS[group] ?? {})) lines.push(`  /** ${doc} */`, `  readonly ${key}?: ${typeOf(group, key)};`);
    lines.push('}');
  }
  const font = sample.font;
  const styles = Object.keys(font).filter(key => !['family', 'size', 'weight'].includes(key)).sort();
  lines.push('', '/** Families are CSS stacks in order; sizes in dp; weights numeric; type styles per `text-<style>-*`. */', 'export interface FontTokens {');
  lines.push(`  readonly family: {${Object.keys(font.family).sort().map(key => `readonly ${key}: readonly string[]`).join('; ')}};`);
  lines.push(`  readonly size: {${Object.keys(font.size).sort().map(key => `readonly ${key}: number`).join('; ')}};`);
  lines.push(`  readonly weight: {${Object.keys(font.weight).sort().map(key => `readonly ${key}: FontWeightValue`).join('; ')}};`);
  for (const style of styles) lines.push(`  readonly ${style}: TypeStyleTokens;`);
  lines.push('}');
  lines.push(
    '',
    'export interface Tokens {',
    '  readonly color: ColorTokens;',
    '  readonly space: SpaceTokens;',
    '  readonly radius: RadiusTokens;',
    '  readonly size: SizeTokens;',
    '  readonly font: FontTokens;',
    '  readonly shadow: ShadowTokens;',
    '  readonly motion: MotionTokens;',
    '  readonly focus: FocusTokens;',
    '}',
    '',
    'export type DeepPartial<T> = {readonly [K in keyof T]?: T[K] extends ReadonlyArray<unknown> ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K]};',
    '',
    '/**',
    ' * A theme adaptation rule as data; the provider applies it when every condition holds (pointer is always coarse on a',
    ' * phone; `platform` names the Astryx surface the bundle runs on: `ios` and `android` a native app, `web` a browser).',
    ' * A platform rule holds at every width and carries the theme\'s phone values; the bars do not take it (CoreSizeScope).',
    ' */',
    'export interface TokenAdaptation {',
    "  readonly when: {readonly pointer?: 'coarse' | 'fine'; readonly widthBelow?: number; readonly platform?: 'ios' | 'android' | 'web'};",
    '  readonly light: DeepPartial<Tokens>;',
    '  readonly dark: DeepPartial<Tokens>;',
    '  /**',
    "   * Component overrides for the rule's platform or condition, in the theme's `components` shape. Accepted; not",
    '   * applied by the React Native runtime yet (native component writes of a platform rule come with the contracts',
    '   * mechanism): in development the provider warns once per theme and rule while such a rule holds.',
    '   */',
    '  readonly components?: ThemeComponentOverrides;',
    '}',
    '',
    '/** One theme as generated: light, dark, adaptation layers, on-media overrides (MediaTheme), theme-local values. */',
    'export interface ThemeDefinition {',
    '  /** The defineTheme name (`default` for core defaults). */',
    '  readonly name: string;',
    '  readonly light: Tokens;',
    '  readonly dark: Tokens;',
    '  readonly adaptations: readonly TokenAdaptation[];',
    '  /** Applied over `dark` for content on a dark surface (core onDark). */',
    '  readonly onDark: DeepPartial<Tokens>;',
    '  /** Applied over `light` for content on a light surface (core onLight). */',
    '  readonly onLight: DeepPartial<Tokens>;',
    '  /** Theme-local tokens by exact custom-property name; only code written for that theme reads them. */',
    '  readonly local: {readonly light: Readonly<Record<string, string | number>>; readonly dark: Readonly<Record<string, string | number>>};',
    '  /**',
    '   * Upstream `components` overrides as React Native style data (DECISIONS I13), merged as the last style layer of each',
    '   * component by useComponentOverrides(). Optional so a hand-built definition needs none; generated themes always carry it.',
    '   */',
    '  readonly components?: ThemeComponentOverrides;',
    '  /** What the generator could not apply (unsupported), took from literal upstream colours, restated or approximated. */',
    '  readonly componentReport?: ComponentOverrideReport;',
    '  /**',
    '   * Applied over `light` / `dark` while the system Increase Contrast setting is on. Optional: published themes carry',
    '   * none; a hand-written theme (iOS Default) sets its platform\'s higher-contrast values here.',
    '   */',
    '  readonly increasedContrast?: {readonly light: DeepPartial<Tokens>; readonly dark: DeepPartial<Tokens>};',
    '  /** The theme\'s own native defaults (presentation seam, icon source, platforms it is offered on); see themeNative.ts. */',
    '  readonly native?: ThemeNativeDefaults;',
    '  /** The theme\'s retuned motion springs, in (duration, bounce) form (LIBRARY ADDITION; see springs.ts); unset presets keep the library\'s. */',
    '  readonly springs?: ThemeSprings;',
    '}',
    '',
  );
  return lines.join('\n');
}

/** The shortest string `repeatedStrings` hoists: below it a constant's declaration costs about what its repeats save. */
export const REPEATED_STRING_MIN_LENGTH = 4;

/**
 * The strings `value` holds more than once that are at least REPEATED_STRING_MIN_LENGTH long, each named by the module
 * constant that holds it (`S0`, `S1`, … in the order `serialize` meets them). A theme's component report restates long
 * upstream selectors in many entries (the same selector in an entry's property and its reason, across rules); written
 * once each as report constants, the report carries each of them once per theme module, and the theme object holds the
 * same strings. Only the report is read and written this way (`emitTheme` hands these names to the report alone): the
 * tokens and component rules stay written out, as a reader of the generated theme expects, so a module still carries
 * such a string again wherever a token or component rule uses it.
 */
export function repeatedStrings(value) {
  const counts = new Map();
  const walk = item => {
    if (typeof item === 'string') counts.set(item, (counts.get(item) ?? 0) + 1);
    else if (Array.isArray(item)) item.forEach(walk);
    else if (isPlainObject(item)) Object.keys(item).sort().forEach(key => walk(item[key]));
  };
  walk(value);
  const names = new Map();
  for (const [text, count] of counts) {
    if (count > 1 && text.length >= REPEATED_STRING_MIN_LENGTH) names.set(text, `S${names.size}`);
  }
  return names;
}

function emitTheme(inputs, entry, value) {
  const {textFloor = [], ...theme} = value;
  const floor = textFloor.map(line => `\n// Accessibility correction (scripts/theme/text-contrast.mjs): ${line}.`).join('');
  const names = repeatedStrings(theme.componentReport ?? {});
  const constants = [...names].map(([text, name]) => `const ${name} = ${quote(text)};`);
  return [
    header(inputs, `// Theme: ${entry.name} from ${entry.source}.${floor}`),
    "import type {ThemeDefinition} from './Tokens';",
    '',
    ...(constants.length ? ["// Strings the theme's component report repeats, each written once (repeatedStrings in the generator).", ...constants, ''] : []),
    `export const ${entry.exportName}: ThemeDefinition = ${serialize(theme, '', undefined, new Map([['componentReport', names]]))};`,
    '',
  ].join('\n');
}

/** The theme list: one entry per published theme, config order, then the library's own themes (core defaults are internal and not listed). */
function emitThemeList(inputs) {
  const listed = inputs.themes.filter(entry => entry.listed !== false);
  const entries = [...listed, ...inputs.localThemes];
  const byExport = [...listed].sort((a, b) => (a.exportName < b.exportName ? -1 : 1));
  const locals = [...inputs.localThemes].sort((a, b) => (a.exportName < b.exportName ? -1 : 1));
  return [
    header(inputs, '// Theme list: scripts/theme/themes.config.mjs order (published, then LOCAL_THEMES). Labels and descriptions are each theme\'s doc (`<name>Theme.doc.mjs`). Core token defaults are internal (./defaultTheme), not a theme choice.'),
    "import type {ThemeDefinition} from './Tokens';",
    "import {Platform} from 'react-native';",
    "import type {ThemePlatform} from '../themeNative';",
    ...locals.map(entry => `import {${entry.exportName}} from '${entry.module}';`),
    ...byExport.map(entry => `import {${entry.exportName}} from './${entry.exportName}';`),
    '',
    ...[...byExport, ...locals].sort((a, b) => (a.exportName < b.exportName ? -1 : 1)).map(entry => `export {${entry.exportName}};`),
    '',
    `export type AstryxThemeName = ${entries.map(entry => quote(entry.name)).join(' | ')};`,
    '',
    '/** One generated theme as a picker lists it. */',
    'export interface AstryxThemeEntry {',
    '  /** The defineTheme name; also the icon-set key (src/icons/resolver.ts). */',
    '  readonly name: AstryxThemeName;',
    '  /** The upstream ThemeDoc `displayName`. */',
    '  readonly label: string;',
    '  readonly description: string;',
    '  readonly theme: ThemeDefinition;',
    '  /** Where the theme is offered (pickers, deep links); omitted: every platform (theme/offered.ts). */',
    '  readonly platforms?: readonly ThemePlatform[];',
    '}',
    '',
    '/** Every theme a person can choose on any platform, in picker order (Neutral first, the library\'s own themes last). */',
    'export const ALL_ASTRYX_THEMES: readonly AstryxThemeEntry[] = [',
    ...entries.map(
      entry =>
        `  {name: ${quote(entry.name)}, label: ${quote(entry.label)}, description: ${quote(entry.description)}, theme: ${entry.exportName}${entry.platforms ? `, platforms: [${entry.platforms.map(quote).join(', ')}]` : ''}},`,
    ),
    '];',
    '',
    '/**',
    ' * The themes this platform offers, in the order a theme picker lists them: every entry without `platforms`, and those',
    ' * whose `platforms` name `Platform.OS` (iOS Default is iOS-only). Pickers, facts and samples read this list.',
    ' */',
    'export const ASTRYX_THEMES: readonly AstryxThemeEntry[] = ALL_ASTRYX_THEMES.filter(entry => entry.platforms === undefined || (entry.platforms as readonly string[]).includes(Platform.OS));',
    '',
  ].join('\n');
}

/** theme/public.ts must export every listed theme by name (the doc site finds them in the root barrel), and not core defaults. */
function checkPublicExports(root, inputs) {
  const file = path.join(root, 'src/theme/public.ts');
  if (!fs.existsSync(file)) return;
  const text = fs.readFileSync(file, 'utf8');
  const listed = inputs.themes.filter(entry => entry.listed !== false);
  const missing = [...listed.map(entry => entry.exportName), ...inputs.localThemes.map(entry => entry.exportName), 'ASTRYX_THEMES'].filter(name => !new RegExp(`\\b${name}\\b`).test(text));
  if (missing.length) throw new Error(`src/theme/public.ts does not export ${missing.join(', ')} (add them from './generated/themes')`);
  const internal = inputs.themes.filter(entry => entry.listed === false && new RegExp(`\\b${entry.exportName}\\b`).test(text));
  if (internal.length) throw new Error(`src/theme/public.ts exports ${internal.map(entry => entry.exportName).join(', ')}: core token defaults are internal, not a theme`);
}

/** Theme role → the text styles drawn in that role's family (src/theme/typography.ts familyOf). */
const ROLE_STYLES = {
  body: ['body', 'large', 'label', 'supporting'],
  heading: ['heading1', 'heading2', 'heading3', 'heading4', 'heading5', 'heading6', 'display1', 'display2', 'display3'],
  code: ['code'],
};

/**
 * The font faces a theme's tokens name, for the example app's font bundling (its scripts/sync-fonts.mjs):
 * per role, the stack's first family (a system or generic name means none) and the weights that role can draw —
 * its type styles' weights plus every `font.weight` token, across both modes and every adaptation layer — and, as role
 * `override:<Target>`, the first family of each component-override font stack (DECISIONS I13).
 * Returns [{theme, role, family, weights}] in config order.
 */
export async function themeFontUsage() {
  const inputs = await loadInputs();
  const GENERIC = /^(-apple-system|system-ui|blinkmacsystemfont|ui-sans-serif|ui-serif|ui-monospace|sans-serif|serif|monospace|cursive|sf mono|roboto)$/i;
  const usage = [];
  for (const entry of inputs.themes.filter(theme => theme.definition)) {
    const value = buildTheme(inputs, entry);
    const trees = MODES.flatMap(mode => [value[mode], ...value.adaptations.map(rule => deepMergePlain(value[mode], rule[mode]))]);
    for (const [role, styles] of Object.entries(ROLE_STYLES)) {
      const families = new Set(trees.map(tree => tree.font.family[role][0]));
      if (families.size !== 1) throw new Error(`${entry.name} ${role}: the first family differs between modes or layers (${[...families].join(', ')})`);
      const family = [...families][0];
      if (GENERIC.test(family)) continue;
      const weights = new Set();
      for (const tree of trees) {
        for (const style of styles) weights.add(tree.font[style].weight);
        for (const weight of Object.values(tree.font.weight)) weights.add(weight);
      }
      usage.push({theme: entry.name, role, family, weights: [...weights].sort((a, b) => a - b)});
    }
    // Families named only by an applied component override (Text display faces: Gothic, Butter, Y2K). A Text draws the
    // type's own weight or any `font.weight` token (its `weight` prop).
    for (const [target, rules] of Object.entries(value.components)) {
      for (const rule of rules) {
        const stack = rule.text?.fontFamily;
        if (!Array.isArray(stack) || GENERIC.test(stack[0])) continue;
        const type = rule.when.type?.replace('-', '');
        const weights = new Set();
        for (const tree of trees) {
          if (type && tree.font[type]) weights.add(tree.font[type].weight);
          for (const weight of Object.values(tree.font.weight)) weights.add(weight);
        }
        const role = `override:${target}`;
        const existing = usage.find(item => item.theme === entry.name && item.role === role && item.family === stack[0]);
        if (existing) existing.weights = [...new Set([...existing.weights, ...weights])].sort((a, b) => a - b);
        else usage.push({theme: entry.name, role, family: stack[0], weights: [...weights].sort((a, b) => a - b)});
      }
    }
  }
  return usage;
}

function deepMergePlain(base, layer) {
  if (!isPlainObject(layer)) return layer === undefined ? base : layer;
  const out = {...base};
  for (const [key, value] of Object.entries(layer)) out[key] = isPlainObject(value) && isPlainObject(base?.[key]) ? deepMergePlain(base[key], value) : value;
  return out;
}

const SYNTAX_KEYS = ['keyword', 'string', 'comment', 'number', 'function', 'type', 'variable', 'operator', 'constant', 'tag', 'attribute', 'property', 'punctuation', 'background'];

/** Core presets → RN colours. `added`/`removed` mix the current theme's colours in core, so they are left to the theme. */
export function convertSyntaxPreset(preset) {
  const tokens = {};
  const input = preset.__inputTokens ?? preset.tokens;
  const colorOf = value => (Array.isArray(value) ? [toColor(value[0], 'light'), toColor(value[1], 'dark')] : toColor(value, 'light'));
  for (const key of SYNTAX_KEYS) {
    if (input[key] === undefined) throw new Error(`syntax preset ${preset.name} has no ${key}`);
    tokens[key] = colorOf(input[key]);
  }
  for (const [key, value] of Object.entries(preset.tokens)) {
    if (SYNTAX_KEYS.includes(key)) continue;
    const reference = typeof value === 'string' ? value.match(/^var\(--color-syntax-([\w-]+)\)$/) : null;
    if (reference && tokens[reference[1]] !== undefined) tokens[key] = tokens[reference[1]];
    else if (typeof value === 'string' && /^color-mix\(/.test(value)) continue;
    else tokens[key] = colorOf(value);
  }
  return {name: preset.name, tokens};
}

function emitSyntaxPresets(inputs) {
  const presets = (Array.isArray(inputs.syntaxPresets) ? inputs.syntaxPresets : Object.values(inputs.syntaxPresets)).map(convertSyntaxPreset);
  const byName = Object.fromEntries(presets.map(preset => [camel(preset.name), preset]));
  const names = Object.keys(byName).sort();
  return [
    header(inputs, '// Syntax presets from @astryxdesign/core/theme/syntax. `added`/`removed` are omitted: core mixes them from the current theme, so SyntaxTheme reads the theme value.'),
    "import type {SyntaxThemeDefinition} from '../syntaxTypes';",
    '',
    `export type SyntaxThemePresetName = ${names.map(quote).join(' | ')};`,
    '',
    `export const syntaxThemes: Readonly<Record<SyntaxThemePresetName, SyntaxThemeDefinition>> = ${serialize(byName)};`,
    '',
  ].join('\n');
}

function emitComponentTargets(inputs) {
  const names = Object.keys(RN_TARGETS).sort();
  return [
    header(inputs, '// Component-override targets the runtime accepts: scripts/theme/component-overrides.mjs RN_TARGETS (upstream kebab target → PascalCase).'),
    'export const COMPONENT_OVERRIDE_TARGETS = [',
    ...names.map(name => `  ${quote(name)}, // ${RN_TARGETS[name]}`),
    '] as const;',
    '',
    'export type ComponentOverrideTarget = (typeof COMPONENT_OVERRIDE_TARGETS)[number];',
    '',
  ].join('\n');
}

export function builtinIconNames(source) {
  const match = source.match(/export type IconName =([\s\S]*?);/);
  if (!match) throw new Error('core Icon/globalIconRegistry.tsx: no `export type IconName` union');
  const names = [...match[1].matchAll(/'([^']+)'/g)].map(entry => entry[1]);
  if (!names.length) throw new Error('core IconName union is empty');
  return names;
}

function emitIconNames(inputs) {
  const names = builtinIconNames(inputs.iconRegistrySource);
  return [
    header(inputs, '// Semantic icon names: the `IconName` union of @astryxdesign/core src/Icon/globalIconRegistry.tsx, in source order.'),
    `export const BUILTIN_ICON_NAMES = [\n${names.map(name => `  ${quote(name)},`).join('\n')}\n] as const;`,
    '',
  ].join('\n');
}

/** Every generated file: Map<absolute path, content>. */
export async function computeOutputs(root = PACKAGE_ROOT) {
  const inputs = await loadInputs();
  const outputs = new Map();
  const generated = path.join(root, 'src/theme/generated');
  const values = inputs.themes.map(entry => ({entry, value: buildTheme(inputs, entry)}));
  const reference = shapeOf(values[0].value.light);
  for (const {entry, value} of values) {
    for (const mode of MODES) {
      const shape = shapeOf(value[mode]);
      if (JSON.stringify(shape) !== JSON.stringify(reference)) {
        const missing = reference.filter(item => !shape.includes(item));
        const extra = shape.filter(item => !reference.includes(item));
        throw new Error(`${entry.name} ${mode}: token set differs from ${values[0].entry.name} (missing ${missing.join(', ') || 'none'}; extra ${extra.join(', ') || 'none'})`);
      }
    }
    const optional = Object.entries(OPTIONAL_TOKENS).flatMap(([group, keys]) => Object.keys(keys).map(key => `${group}.${key}`));
    value.adaptations.forEach((layer, index) => {
      for (const mode of MODES) {
        const extra = shapeOf(layer[mode] ?? {}).filter(item => !reference.includes(item) && !optional.includes(item));
        if (extra.length) throw new Error(`${entry.name} adaptations[${index}] ${mode}: sets ${extra.join(', ')}, which no theme root carries (add it to OPTIONAL_TOKENS with its fallback)`);
      }
    });
    outputs.set(path.join(generated, `${entry.exportName}.ts`), emitTheme(inputs, entry, value));
  }
  checkPublicExports(root, inputs);
  outputs.set(path.join(generated, 'themes.ts'), emitThemeList(inputs));
  outputs.set(path.join(generated, 'Tokens.ts'), emitTokensTypes(inputs, values[0].value.light));
  outputs.set(path.join(generated, 'syntaxPresets.ts'), emitSyntaxPresets(inputs));
  outputs.set(path.join(generated, 'componentTargets.ts'), emitComponentTargets(inputs));
  outputs.set(path.join(root, 'src/icons/generated/builtinIconNames.ts'), emitIconNames(inputs));
  return outputs;
}

/** The header line naming the build-time package versions the files were generated from (see header()). */
const SOURCE_LINE = /^\/\/ Source: [^\n]*$/m;

/**
 * Whether two generated texts carry the same content: equal once the `// Source:` version line is left out. The line is
 * written as information; a tree whose workspace carries an unreleased version of the same theme packages generates
 * the same content under another version, and it is current.
 */
export function sameGeneratedContent(a, b) {
  if (a === b) return true;
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  return a.replace(SOURCE_LINE, '// Source:') === b.replace(SOURCE_LINE, '// Source:');
}

async function run(argv) {
  const check = argv.includes('--check');
  const unknown = argv.filter(arg => arg !== '--check');
  if (unknown.length) throw new Error(`Unknown argument(s): ${unknown.join(' ')}`);
  const outputs = await computeOutputs();
  const stale = [];
  const sourceOnly = [];
  const entries = [...outputs].sort(([a], [b]) => (a < b ? -1 : 1)).map(([file, content]) => {
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    // A repository that puts its copyright line at the top of every source file keeps it on the generated ones too: the
    // line is kept, and the rest is what is compared.
    const notice = current !== null && COPYRIGHT_LINE.test(current) && !COPYRIGHT_LINE.test(content) ? current.match(COPYRIGHT_LINE)[0] : '';
    return {file, current, text: notice + content};
  });
  // The generated files are written as the repository's Prettier formats them (one batch for the run). A write run
  // writes every file whose text differs (the Source line included); --check compares the content and leaves out the
  // Source line (sameGeneratedContent), so a file that differs only there is current and is listed as information.
  const formatted = formatSources(entries);
  entries.forEach(({file, current}, index) => {
    if (current === formatted[index]) return;
    if (check && sameGeneratedContent(current, formatted[index])) {
      sourceOnly.push(path.relative(PACKAGE_ROOT, file));
      return;
    }
    stale.push(path.relative(PACKAGE_ROOT, file));
    if (!check) {
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, formatted[index]);
    }
  });
  if (check) {
    if (stale.length) {
      console.error(`theme:check: FAIL — out of date (run \`npm run theme\`):\n  ${stale.join('\n  ')}`);
      return 1;
    }
    if (sourceOnly.length) {
      const inputs = formatted.map(text => text.match(SOURCE_LINE)?.[0]).find(Boolean)?.replace(/^\/\/ Source: /, '') ?? '';
      console.log(`theme:check: ${sourceOnly.length} file(s) differ only in the Source line (content equal; this tree's inputs: ${inputs})`);
    }
    console.log(`theme:check: PASS (${outputs.size} generated theme files current)`);
    return 0;
  }
  console.log(`theme: ${stale.length ? `wrote ${stale.length} of` : 'all current,'} ${outputs.size} generated files`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv.slice(2)).then(code => {
    process.exitCode = code;
  }, error => {
    console.error(`theme: ${error.message}`);
    process.exitCode = 1;
  });
}
