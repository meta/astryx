#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Source rules for packages/react-native/src (rn-library.md section 8.2). Comments are ignored; code,
// strings and JSX are checked. Run by `npm run check:source` and by the registry test.
//
// Outside src/theme, src/styles, src/icons and src/platform (the token- and platform-owning folders) and
// outside test files:
//   no literal colour (#rgb/#rrggbb[aa], rgb(, rgba(, hsl(, hsla(), no `fontFamily:`, no literal `fontSize:`,
//   no `elevation` style value (see ELEVATION below: the core prop `elevation` is not a style), `shadowColor`, `maxFontSizeMultiplier` (except where Text passes on the app's own: MAX_FONT_SIZE_MULTIPLIER_ALLOWED), `allowFontScaling={false}`, `adjustsFontSizeToFit` (set only by
//   platform/shrinkToFit.ts, which only Text/Text.tsx may import: Text `hasShrinkToFit`),
//   `textAlign: 'left' | 'right'` (logical edges only), `SafeAreaView`, `useColorScheme`, `Platform.OS`,
//   `I18nManager`, `InteractionManager` (removed from React Native core), `AccessibilityInfo.` (except src/internal/a11y.ts), and no `onPress` in an exported *Props type except
//   beside `onClick` in the same type (a pressable takes `onClick` or `onPress`, the same press).
// Words (wave-4 merge; outside src/i18n, tests, examples, typecheck files and generated contracts): no batch-local words
//   file (`words.ts`, or a top-level `*_WORDS`/`*_STRINGS`/`*_LABELS` constant) — words go in src/i18n/strings.ts —
//   and no English literal in a spoken position: an `accessibilityLabel`/`accessibilityHint`/`aria-label`/
//   `aria-valuetext` value, `accessibilityValue.text`, an action `label`, a `composeLabel(...)` part or a
//   `useAnnounceOnChange(...)` / `useAnnounce(...)` message or an `announce(...)` call's. Read from the AST, so comparisons (`kind === 'first'`) and keys are not words.
// Everywhere in src: imports only from `react`, `react-native`, relative paths (and their
// subpaths; `@formatjs/intl-pluralrules` and its `locale-data/*.js` in src/i18n/pluralRules.ts, the Intl.PluralRules
// polyfill, and in tests; one `locale-data/<name>.js` in each generated src/shell/plural-data/<name>.ts, the pre-entry's
// route to the data; `@react-native/virtualized-lists` in src/Chat/internal/ownScroller.tsx and its test, React
// Native's own list package for the nesting reset) or relative paths that stay inside src/ (test files may also import `react-test-renderer`, Node built-ins
// and the package's test/ helpers).
// Legacy navigation (the React Navigation 8 binding is the library's deprecated
// `./navigation-legacy` subpath, src/navigation-legacy, until the consumer apps migrate; `./navigation` is the
// Astryx router, src/navigation, with its own guard): its files may
// also import its router and native-stack peers (NAVIGATION_PACKAGES), are not held to the text rules above (an
// integration tier: it reads the app's insets and the platform's colour scheme for React Navigation), and nothing else
// in src imports src/navigation-legacy (src/navigation, the Astryx router, included) — the components stay router-agnostic.
// Preview runtime (`./preview`, src/preview): self-contained, so it can move to the Astryx host or a CLI without touching
// the rest of the package. Nothing outside src/preview imports it, and its files import only react, react-native, the
// platform's runtime-shim installers (platform/src/crypto/crypto, platform/src/network/fetch) and, as a type, the theme's
// `FontRegistry` (src/theme/fonts). Not held to the text rules (its mismatch screen uses core views only, no theme).
// N1 (below): every value export of `./navigation` (src/navigation/index.ts) is named in at least one test.
// slice-in-loop (check-slice-in-loop.mjs, Hermes slice audit): no copy of the rest of a string per loop pass or
// recursive call in the library, platform and app sources (Hermes copies a slice; V8 does not); `// slice-ok: <reason>` escapes.
// Numbers as text (outside the exempt folders, tests, examples and typecheck files): a count reaches the
//   screen through src/i18n/numbers.ts (`formatNumber` / `numberFormatter`: grouped, memoized, the provider's locale), so
//   no `Intl.NumberFormat` outside src/i18n, no `toLocaleString(`, and no `String(count)` / `String(item.badge)` /
//   `String(total)` turned into text. With the platform package: no `%d` in its Android string resources or the app-shell
//   templates' (Android's Formatter groups only with the `,` flag; counts are formatted in JavaScript).
import fs from 'node:fs';
import path from 'node:path';
import {builtinModules, createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {checkSliceInLoop, SLICE_IN_LOOP_SOURCES} from './check-slice-in-loop.mjs';
import {docAppPaths} from './docApp.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(here, '..');
const ts = createRequire(path.join(PACKAGE_ROOT, 'package.json'))('typescript');

export const EXEMPT_FOLDERS = ['theme', 'styles', 'icons', 'platform', 'navigation-legacy', 'preview', 'shell'];
/** What src/preview may import from the rest of the package (relative to the package root): the shim installers. */
export const PREVIEW_IMPORTS = ['platform/src/crypto/crypto', 'platform/src/network/fetch'];
/** What src/preview may import as a type only (relative to the package root): the font registry's type. */
export const PREVIEW_TYPE_IMPORTS = ['src/theme/fonts'];
/** The packages only src/navigation-legacy may import besides the library's own (React Navigation, screens, safe-area, liquid-glass). */
export const NAVIGATION_PACKAGES = /^(@react-navigation\/(native|native-stack|bottom-tabs|elements|core)|react-native-screens|react-native-safe-area-context|@callstack\/liquid-glass)(\/|$)/;
/** A hand-written theme's token tables (`src/themes/<name>/<name>Theme.ts`, iOS Default): theme definitions are where values live. */
export const PLURAL_RULES_PACKAGE = /^@formatjs\/intl-pluralrules(?:\/locale-data\/[A-Za-z-]+\.js)?$/;
/** The CLDR data modules alone: what src/i18n/pluralRules.ts may import (the class is the library's own). */
export const PLURAL_RULES_DATA = /^@formatjs\/intl-pluralrules\/locale-data\/[A-Za-z-]+\.js$/;
export const PLURAL_RULES_MODULE = 'i18n/pluralRules.ts';
/** The shell's generated plural-data modules (below src/): `shell/plural-data/<name>.ts` imports exactly `locale-data/<name>.js`. */
export const PLURAL_DATA_MODULE = /^shell\/plural-data\/([A-Za-z]+(?:-[A-Za-z0-9]+)*)\.ts$/;
/** The one import a plural-data module may have (null for any other file). */
export function pluralDataModuleImport(srcRelative) {
  const match = PLURAL_DATA_MODULE.exec(srcRelative);
  return match ? `@formatjs/intl-pluralrules/locale-data/${match[1]}.js` : null;
}
/**
 * React Native's own list package (a dependency React Native pins to its version; the library's peer at that version):
 * its `VirtualizedListContextResetter` makes a list its own scroller inside another list (what React Native's Modal
 * does for the lists inside it), and React Native's root does not re-export it. Imported by one module only.
 */
export const VIRTUALIZED_LISTS_PACKAGE = '@react-native/virtualized-lists';
export const VIRTUALIZED_LISTS_MODULE = 'Chat/internal/ownScroller.tsx';
export const VIRTUALIZED_LISTS_TEST = 'Chat/internal/ownScroller.test.tsx';

export const THEME_DEFINITION_FILE = /^themes\/[^/]+\/[^/]+Theme\.ts$/;
const ACCESSIBILITY_INFO_ALLOWED = ['internal/a11y.ts'];
// The root barrel re-exports the platform's SafeAreaView (platform/src/safeArea), not React Native's.
// …and the safe-area compatibility entry, which re-exports the platform's SafeAreaView under react-native-safe-area-context's name.
const SAFE_AREA_VIEW_ALLOWED = ['index.ts', 'safe-area-context/index.tsx'];
// The app's own maxFontSizeMultiplier (never one of the library's): Text takes it as a prop or from SurroundingText, passes it
// on and keeps the Android line height to it (theme/typography.ts lineHeightForMaxFontScale). Only these files name it.
const MAX_FONT_SIZE_MULTIPLIER_ALLOWED = ['Text/Text.tsx', 'Text/Text.additions.ts', 'Text/Text.contract.ts', 'internal/surroundingText.tsx'];

const TEXT_RULES = [
  ['literal colour', /#[0-9a-fA-F]{3,4}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{8}\b|\b(?:rgba?|hsla?)\s*\(/],
  ['fontFamily (use textStyle())', /\bfontFamily\s*:/],
  ['literal fontSize (use textStyle())', /\bfontSize\s*:\s*-?[\d.]/],
  ['shadowColor (use shadowStyle())', /\bshadowColor\b/],
  ['maxFontSizeMultiplier', /\bmaxFontSizeMultiplier\b/],
  ['allowFontScaling={false}', /\ballowFontScaling\s*=\s*\{\s*false\s*\}|\ballowFontScaling\s*:\s*false\b/],
  ['adjustsFontSizeToFit', /\badjustsFontSizeToFit\b/],
  ["textAlign 'left'/'right' (logical edges only)", /\btextAlign\s*:\s*['"](?:left|right)['"]/],
  // React Native's own SafeAreaView (iOS-only, padding a frame late); the platform's SafeAreaView (re-exported by the
  // root barrel, src/index.ts) measures natively and is the one apps use.
  ['SafeAreaView (insets are app-fed)', /\bSafeAreaView\b/],
  ['useColorScheme (read useAstryx().mode)', /\buseColorScheme\b/],
  ['Platform.OS (use src/platform helpers or file suffixes)', /\bPlatform\.OS\b/],
  ['I18nManager (read useAstryx().isRTL)', /\bI18nManager\b/],
  // Removed from React Native core (0.88: importing it reads undefined and crashes at the first call); use a timer or
  // requestAnimationFrame (src/internal/settledFocus.ts).
  ['InteractionManager (removed from React Native core)', /\bInteractionManager\b/],
];
const ACCESSIBILITY_INFO = ['AccessibilityInfo. (use src/internal/a11y.ts)', /\bAccessibilityInfo\s*\./];
const NUMBER_FORMAT_RULE = ['Intl.NumberFormat outside src/i18n (use formatNumber or numberFormatter from src/i18n/numbers.ts)', /\bIntl\.NumberFormat\b/];
const NUMBER_RULES = [
  ['toLocaleString() (use formatNumber from src/i18n/numbers.ts)', /\.toLocaleString\s*\(/],
  ['String(count) as text (use formatNumber from src/i18n/numbers.ts: grouped for the locale)', /\bString\(\s*(?:[\w$]+\.)*(?:badge|tabBarBadge|count|total)\s*\)/],
];
const NUMBER_RULES_EXEMPT_FILES = /\.examples\.tsx$|\.typecheck(?:\.ios|\.android)?\.ts$/;

const posix = p => p.split(path.sep).join('/');

// `elevation` is both RN's Android shadow style (a number) and a core prop (Button/IconButton/Card: a string enum
// such as 'low'). A text pattern cannot tell them apart, so this rule reads the AST. It reports an `elevation:`
// property whose value is numeric (`elevation: 4`, `-1`, `cond ? 2 : 0`), and, inside a style context (a
// `*.styles.ts` file, a JSX `style={…}` value, a `StyleSheet.create(…)` or `createStyles(…)` argument), any value
// that is not a string or a nested lookup table. Generated contracts, examples and typecheck files only carry the
// core prop and are not checked for it.
const ELEVATION_RULE = 'elevation style value (use shadowStyle())';
const ELEVATION_EXEMPT_FILES = /\.contract\.ts$|\.examples\.tsx$|\.typecheck(?:\.ios|\.android)?\.ts$/;

/**
 * Where each rule's pattern matches the comment-stripped `code`: [[line, rule]], one per line and rule, by line then
 * rule order. The patterns run over the whole text, not line by line, so a construct a formatter wraps
 * (`AccessibilityInfo\n  .announce`) is found as in its one-line form; a finding names the line where the match starts.
 */
export function patternFindings(code, rules) {
  const lineStarts = [0];
  for (let i = 0; i < code.length; i++) if (code.charCodeAt(i) === 10) lineStarts.push(i + 1);
  const lineOf = index => {
    let low = 0;
    let high = lineStarts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (lineStarts[mid] <= index) low = mid;
      else high = mid - 1;
    }
    return low + 1;
  };
  const found = new Map();
  rules.forEach(([rule, pattern], order) => {
    const global = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    for (const match of code.matchAll(global)) {
      const line = lineOf(match.index);
      found.set(`${line}\0${order}`, [line, order, rule]);
    }
  });
  return [...found.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([line, , rule]) => [line, rule]);
}

/** The source text with every comment replaced by spaces (newlines kept, so line numbers hold). */
export function stripComments(text, isTsx) {
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, isTsx ? ts.LanguageVariant.JSX : ts.LanguageVariant.Standard, text);
  const chars = text.split('');
  for (let token = scanner.scan(); token !== ts.SyntaxKind.EndOfFileToken; token = scanner.scan()) {
    if (token === ts.SyntaxKind.SingleLineCommentTrivia || token === ts.SyntaxKind.MultiLineCommentTrivia) {
      for (let i = scanner.getTokenPos(); i < scanner.getTextPos(); i += 1) if (chars[i] !== '\n') chars[i] = ' ';
    }
  }
  return chars.join('');
}

/** A test file, a `__tests__/` folder, or the library's test-only `testing/` folder (the `./testing/behaviour` entry). */
function isTestFile(relative) {
  return /\.test\.[jt]sx?$/.test(relative) || relative.includes('__tests__/') || /(?:^|\/)src\/testing\/|^testing\//.test(relative);
}

function moduleSpecifiers(source) {
  const found = [];
  const visit = node => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      found.push(node.moduleSpecifier);
    } else if (ts.isCallExpression(node) && node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0]) &&
      ((ts.isIdentifier(node.expression) && node.expression.text === 'require') || node.expression.kind === ts.SyntaxKind.ImportKeyword)) {
      found.push(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function importProblem(specifier, file, root, test) {
  const inNavigation = posix(path.relative(path.join(root, 'src'), file)).startsWith('navigation-legacy/');
  if (specifier.startsWith('.')) {
    const target = path.resolve(path.dirname(file), specifier);
    const relative = posix(path.relative(root, target));
    if (/(^|\/)demo-kit(\.|$)/.test(relative)) return 'imports demo-kit';
    if (!inNavigation && (relative === 'src/navigation-legacy' || relative.startsWith('src/navigation-legacy/'))) return 'imports src/navigation-legacy (the components stay router-agnostic; only the legacy navigation subpath uses it)';
    if (relative.startsWith('src/') || relative === 'src') return null;
    if (test && (relative.startsWith('test/') || relative === 'test')) return null;
    // The Babel import rewrite's generated map (babel/import-map.json): a test holds it to the root barrel.
    if (test && relative === 'babel/import-map.json') return null;
    // Tests and the test-only testing/ folder may read the package's committed contracts manifest (the behaviour cases'
    // declared revisions); shipped code never does.
    if (test && relative === 'contracts.json') return null;
    // The native platform (platform/, the old platform package): the library depends on it for the native
    // contracts and the hosts; never the reverse. A capability's folder (platform/src/<capability>/) only in
    // tests: the library's code reaches it through the platform's loader, `AstryxPlatform.capability(name)`, which
    // answers `not-linked` for a capability whose native code the app did not opt in.
    const capability = /^platform\/src\/(camera|media|web|pdf|photos|controls|preview)(\/|$)/.exec(relative);
    // A capability folder's shared part (types, names, constants: check-platform-capabilities C2's SHARED) is core's.
    if (capability && /^platform\/src\/[a-z]+\/(types|names|constants|codes)(\.tsx?)?$/.test(relative)) return null;
    if (capability) return test ? null : `imports the ${capability[1]} capability directly (${relative}; load it with AstryxPlatform.capability(name))`;
    if (relative.startsWith('platform/src/') || relative === 'platform/src') return null;
    return `relative import leaves src/ (${relative})`;
  }
  if (/^(react|react-native)(\/|$)/.test(specifier)) return null;
  if (inNavigation && NAVIGATION_PACKAGES.test(specifier)) return null;
  // The library's one npm dependency: CLDR plural data, imported by src/i18n/pluralRules.ts only; tests may also import
  // the package's class (the parity oracle, internal/pluralRulesLite.test.ts).
  if (test ? PLURAL_RULES_PACKAGE.test(specifier) : PLURAL_RULES_DATA.test(specifier) && posix(path.relative(path.join(root, 'src'), file)) === PLURAL_RULES_MODULE) return null;
  // The shell's plural-data modules (src/shell/plural-data/<name>.ts, generated by scripts/generate-plural-data.mjs):
  // each imports its own locale's data file and nothing else, so the pre-entry reaches the data through the library.
  if (!test && specifier === pluralDataModuleImport(posix(path.relative(path.join(root, 'src'), file)))) return null;
  // React Native's list package, for the one module that resets a list's nesting (see VIRTUALIZED_LISTS_MODULE).
  if (specifier === VIRTUALIZED_LISTS_PACKAGE && [VIRTUALIZED_LISTS_MODULE, VIRTUALIZED_LISTS_TEST].includes(posix(path.relative(path.join(root, 'src'), file)))) return null;
  if (test && /^react-test-renderer(\/|$)/.test(specifier)) return null;
  if (test && (specifier.startsWith('node:') || builtinModules.includes(specifier))) return null;
  return `imports package "${specifier}" (only react, react-native and relative imports are allowed)`;
}

/** True when the import or re-export holding `specifier` brings in types only (`import type`, or only `type` names). */
function isTypeOnly(specifier) {
  const statement = specifier.parent;
  if (ts.isImportDeclaration(statement)) {
    const clause = statement.importClause;
    if (!clause) return false; // a side-effect import
    if (clause.isTypeOnly) return true;
    const bindings = clause.namedBindings;
    return !clause.name && !!bindings && ts.isNamedImports(bindings) && bindings.elements.length > 0 && bindings.elements.every(element => element.isTypeOnly);
  }
  if (ts.isExportDeclaration(statement)) return statement.isTypeOnly || (!!statement.exportClause && ts.isNamedExports(statement.exportClause) && statement.exportClause.elements.every(element => element.isTypeOnly));
  return false;
}

/** The Preview runtime's self-containment (see the file comment): a problem for one module specifier, or null. */
export function previewImportProblem(specifier, file, root, test) {
  if (test || !specifier.text.startsWith('.')) return null;
  const inPreview = posix(path.relative(path.join(root, 'src'), file)).startsWith('preview/');
  const relative = posix(path.relative(root, path.resolve(path.dirname(file), specifier.text))).replace(/\.(tsx?|jsx?)$/, '');
  const targetsPreview = relative === 'src/preview' || relative.startsWith('src/preview/');
  if (!inPreview) return targetsPreview ? 'imports src/preview (the Preview runtime is self-contained: only the `./preview` entry reaches it)' : null;
  if (targetsPreview || PREVIEW_IMPORTS.includes(relative)) return null;
  if (PREVIEW_TYPE_IMPORTS.includes(relative)) return isTypeOnly(specifier) ? null : `imports ${relative} as a value (src/preview takes only its types)`;
  return `imports ${relative} (src/preview is self-contained: react, react-native, ${PREVIEW_IMPORTS.join(', ')} and the types of ${PREVIEW_TYPE_IMPORTS.join(', ')} only)`;
}

/**
 * `onPress` in an exported *Props type without `onClick` beside it (the same interface or type literal). A pressable
 * takes either name of the press (rn-library.md section 8.2), so `onPress` alone would be a press
 * core's `onClick` cannot reach.
 */
export function onPressInPublicProps(source) {
  const lines = [];
  const named = (member, name) => (ts.isPropertySignature(member) || ts.isMethodSignature(member)) && member.name && ts.isIdentifier(member.name) && member.name.text === name;
  for (const statement of source.statements) {
    const exported = (ts.canHaveModifiers(statement) ? ts.getModifiers(statement) ?? [] : []).some(m => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported || !(ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) || !statement.name.text.endsWith('Props')) continue;
    const visit = node => {
      if (ts.isInterfaceDeclaration(node) || ts.isTypeLiteralNode(node)) {
        const onPress = node.members.find(member => named(member, 'onPress'));
        if (onPress && !node.members.some(member => named(member, 'onClick'))) lines.push(source.getLineAndCharacterOfPosition(onPress.getStart(source)).line + 1);
      }
      ts.forEachChild(node, visit);
    };
    visit(statement);
  }
  return lines;
}

function unwrap(node) {
  let current = node;
  while (ts.isParenthesizedExpression(current) || ts.isAsExpression(current) || ts.isSatisfiesExpression?.(current) || ts.isTypeAssertionExpression?.(current)) {
    current = current.expression;
  }
  return current;
}

function isNumeric(node) {
  const value = unwrap(node);
  if (ts.isNumericLiteral(value)) return true;
  if (ts.isPrefixUnaryExpression(value)) return isNumeric(value.operand);
  if (ts.isConditionalExpression(value)) return isNumeric(value.whenTrue) || isNumeric(value.whenFalse);
  if (ts.isBinaryExpression(value)) return isNumeric(value.left) || isNumeric(value.right);
  return false;
}

function inStyleContext(node, stylesFile) {
  if (stylesFile) return true;
  for (let current = node.parent; current; current = current.parent) {
    if (ts.isJsxAttribute(current)) return ts.isIdentifier(current.name) && current.name.text === 'style';
    if (ts.isCallExpression(current)) {
      const callee = current.expression;
      if (ts.isIdentifier(callee) && callee.text === 'createStyles') return true;
      if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'create' && ts.isIdentifier(callee.expression) && callee.expression.text === 'StyleSheet') return true;
    }
  }
  return false;
}

/** Lines holding an `elevation` style value (ELEVATION_RULE). */
export function elevationStyleValues(source, relative) {
  if (ELEVATION_EXEMPT_FILES.test(relative)) return [];
  const stylesFile = /\.styles\.tsx?$/.test(relative);
  const lines = [];
  const visit = node => {
    if (ts.isPropertyAssignment(node)) {
      const name = node.name;
      const named = (ts.isIdentifier(name) || ts.isStringLiteral(name)) && name.text === 'elevation';
      if (named) {
        const value = unwrap(node.initializer);
        const isWord = ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value);
        const isTable = ts.isObjectLiteralExpression(value);
        if (isNumeric(value) || (!isWord && !isTable && inStyleContext(node, stylesFile))) {
          lines.push(source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1);
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return lines;
}

// --- Words (wave-4 merge) -------------------------------------------------------------------------------------
const WORDS_EXEMPT_FILES = /\.contract\.ts$|\.examples\.tsx$|\.typecheck(?:\.ios|\.android)?\.ts$|\.additions\.ts$/;
const WORDS_FILE_RULE = 'batch-local words file (add the words to src/i18n/strings.ts and read them with useStrings())';
const WORDS_CONSTANT_RULE = 'batch-local words constant (add the words to src/i18n/strings.ts and read them with useStrings())';
const SPOKEN_LITERAL_RULE = 'English literal in a spoken position (add it to src/i18n/strings.ts and read it with useStrings())';
const SPOKEN_ATTRIBUTES = new Set(['accessibilityLabel', 'accessibilityHint', 'aria-label', 'aria-valuetext']);
/** A literal that reads as words: a run of three or more letters. */
const ENGLISH_WORD = /[A-Za-z]{3,}/;

/** String literals in value positions of an expression (not comparisons, keys or call arguments other than composeLabel). */
function spokenLiterals(node, into = []) {
  const value = unwrap(node);
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) into.push(value);
  else if (ts.isTemplateExpression(value)) {
    into.push(value.head);
    for (const span of value.templateSpans) {
      into.push(span.literal);
      spokenLiterals(span.expression, into);
    }
  } else if (ts.isConditionalExpression(value)) {
    spokenLiterals(value.whenTrue, into);
    spokenLiterals(value.whenFalse, into);
  } else if (ts.isBinaryExpression(value)) {
    const op = value.operatorToken.kind;
    if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.PlusToken) spokenLiterals(value.left, into);
    if (op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.AmpersandAmpersandToken || op === ts.SyntaxKind.PlusToken) {
      spokenLiterals(value.right, into);
    }
  } else if (ts.isArrayLiteralExpression(value)) value.elements.forEach(element => spokenLiterals(element, into));
  else if (ts.isCallExpression(value) && ts.isIdentifier(value.expression) && value.expression.text === 'composeLabel' && value.arguments[1]) {
    spokenLiterals(value.arguments[1], into);
  }
  return into;
}

function objectProperty(node, name) {
  const value = unwrap(node);
  if (!ts.isObjectLiteralExpression(value)) return undefined;
  const found = value.properties.find(p => ts.isPropertyAssignment(p) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && p.name.text === name);
  return found ? found.initializer : undefined;
}

/** Lines and rules of the words rules for one source file. */
export function wordsFindings(source, relative) {
  const findings = [];
  if (relative.startsWith('i18n/') || WORDS_EXEMPT_FILES.test(relative)) return findings;
  const line = node => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  if (/(^|\/)words\.tsx?$/.test(relative)) findings.push([1, WORDS_FILE_RULE]);
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && /^[A-Z0-9_]+_(?:WORDS|STRINGS|LABELS)$/.test(declaration.name.text)) findings.push([line(declaration), WORDS_CONSTANT_RULE]);
    }
  }
  const report = literals => {
    for (const literal of literals) if (ENGLISH_WORD.test(literal.text)) findings.push([line(literal), SPOKEN_LITERAL_RULE]);
  };
  const visit = node => {
    if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(source);
      const expression = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      if (expression && SPOKEN_ATTRIBUTES.has(name)) report(spokenLiterals(expression));
      if (expression && name === 'accessibilityValue') {
        const text = objectProperty(expression, 'text');
        if (text) report(spokenLiterals(text));
      }
      if (expression && name === 'accessibilityActions' && ts.isArrayLiteralExpression(unwrap(expression))) {
        for (const action of unwrap(expression).elements) {
          const label = objectProperty(action, 'label');
          if (label) report(spokenLiterals(label));
        }
      }
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      if (node.expression.text === 'composeLabel' && node.arguments[1]) report(spokenLiterals(node.arguments[1]));
      // The declarative hook (and its deprecated alias), and core's imperative `announce` (root `useAnnounce()` returns it).
      if ((node.expression.text === 'useAnnounceOnChange' || node.expression.text === 'useAnnounce' || node.expression.text === 'announce') && node.arguments[0]) report(spokenLiterals(node.arguments[0]));
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return findings;
}

function walk(directory, visit) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(full, visit);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) visit(full);
  }
}

/** Findings as `src/<path>:<line>: <rule>` strings; empty when clean. */
// One accessibility convention (round 3 audit item 6). Roles: `accessibilityRole` for every role React Native's
// AccessibilityRole has; `role` only for the ARIA roles it lacks (dialog, alertdialog, group, heading, table, rowgroup,
// row, cell, columnheader, rowheader, tree, treeitem, …), and never both on one element (`role` wins in React Native, so
// the pair says two things) — except a platform role chosen in internal/platformRoles.ts (QA-10: a menu row is a button
// on iOS through `role`, its menuitem accessibilityRole kept for Android), which is set through a spread and says why. Decorative layers: hidden from both screen readers — `importantForAccessibility=
// "no-hide-descendants"` (TalkBack) comes with `accessibilityElementsHidden` or `aria-hidden` (VoiceOver). The exception
// (iOS tabs exposed as buttons) goes through platformRoles.ts, which sets accessibilityRole.
const RN_ACCESSIBILITY_ROLES = new Set(['none', 'button', 'togglebutton', 'link', 'search', 'image', 'keyboardkey', 'text', 'adjustable', 'imagebutton', 'header', 'summary', 'alert', 'checkbox', 'combobox', 'menu', 'menubar', 'menuitem', 'progressbar', 'radio', 'radiogroup', 'scrollbar', 'spinbutton', 'switch', 'tab', 'tabbar', 'tablist', 'timer', 'list', 'toolbar', 'grid', 'pager', 'scrollview', 'horizontalscrollview', 'viewgroup', 'webview', 'drawerlayout', 'slidingdrawer', 'iconmenu', 'dropdownlist']);
/** React Native's host views (the library's own composites take an internal `role` prop they map to accessibilityRole). */
const HOST_TAGS = new Set(['View', 'Text', 'RNText', 'Pressable', 'ScrollView', 'FlatList', 'SectionList', 'TextInput', 'RNTextInput', 'Image', 'Animated.View', 'Animated.Text', 'Animated.ScrollView', 'Animated.FlatList', 'Animated.Image', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback']);
/** `role` values with an AccessibilityRole of the same meaning under another name. */
const ROLE_ALIASES = new Map([['img', 'image'], ['presentation', 'none'], ['slider', 'adjustable'], ['heading', 'header'], ['searchbox', 'search']]);

/** The string literals a JSX attribute's value can take (`"x"`, `{'x'}`, `{c ? 'x' : 'y'}`), else null (computed). */
function attributeLiterals(attribute) {
  const value = attribute.initializer;
  if (!value) return null;
  if (ts.isStringLiteral(value)) return [value.text];
  if (!ts.isJsxExpression(value) || !value.expression) return null;
  const collect = node => {
    node = unwrap(node);
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return [node.text];
    if (ts.isConditionalExpression(node)) {
      const a = collect(node.whenTrue);
      const b = collect(node.whenFalse);
      return a && b ? [...a, ...b] : null;
    }
    return null;
  };
  return collect(value.expression);
}

/** `[line, rule]` for the roles and decorative-hide convention above. */
export function accessibilityConventionFindings(source) {
  const out = [];
  const lineOf = node => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const visit = node => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = new Map();
      let hasSpread = false;
      for (const property of node.attributes.properties) {
        if (ts.isJsxAttribute(property)) attributes.set(property.name.getText(source), property);
        else hasSpread = true;
      }
      const isHost = HOST_TAGS.has(node.tagName.getText(source));
      const role = isHost ? attributes.get('role') : undefined;
      if (role && attributes.has('accessibilityRole')) out.push([lineOf(role), 'role and accessibilityRole on one element (one role prop: accessibilityRole, or role for an ARIA role it lacks)']);
      if (role) {
        for (const value of attributeLiterals(role) ?? []) {
          if (RN_ACCESSIBILITY_ROLES.has(value) || ROLE_ALIASES.has(value)) out.push([lineOf(role), `role="${value}" (use accessibilityRole="${ROLE_ALIASES.get(value) ?? value}": role only for the ARIA roles accessibilityRole lacks)`]);
        }
      }
      const hide = attributes.get('importantForAccessibility');
      // An element with a spread is skipped: the spread may carry the VoiceOver half (e.g. a shared `hidden` props object).
      if (hide && (attributeLiterals(hide) ?? []).includes('no-hide-descendants') && !hasSpread) {
        const iosHidden = attributes.get('accessibilityElementsHidden') ?? attributes.get('aria-hidden');
        if (!iosHidden) out.push([lineOf(hide), 'importantForAccessibility="no-hide-descendants" hides from TalkBack only (add accessibilityElementsHidden or aria-hidden: VoiceOver too)']);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return out;
}

export function checkSourceRules(root = PACKAGE_ROOT) {
  const findings = [];
  const src = path.join(root, 'src');
  walk(src, file => {
    const relative = posix(path.relative(src, file));
    const folder = relative.split('/')[0];
    const test = isTestFile(relative);
    const text = fs.readFileSync(file, 'utf8');
    const tsx = /x$/.test(file);
    const code = stripComments(text, tsx);
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, tsx ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    for (const node of moduleSpecifiers(source)) {
      const problem = importProblem(node.text, file, root, test);
      if (problem) findings.push(`src/${relative}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${problem}`);
      const preview = previewImportProblem(node, file, root, test);
      if (preview) findings.push(`src/${relative}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: ${preview}`);
    }
    // platform/shrinkToFit.ts sets React Native's shrink prop (banned in components): only Text may use it.
    for (const node of moduleSpecifiers(source)) {
      if (/(^|\/)platform\/shrinkToFit$/.test(node.text) && relative !== 'Text/Text.tsx' && !test) findings.push(`src/${relative}:${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}: platform/shrinkToFit is Text's only (hasShrinkToFit)`);
    }
    // Test files drive fakes (AccessibilityInfo) and hold fixture strings; they get the import rule only.
    if (EXEMPT_FOLDERS.includes(folder) || THEME_DEFINITION_FILE.test(relative) || test) return;
    const safeArea = SAFE_AREA_VIEW_ALLOWED.includes(relative) ? TEXT_RULES.filter(([rule]) => !rule.startsWith('SafeAreaView')) : TEXT_RULES;
    const base = MAX_FONT_SIZE_MULTIPLIER_ALLOWED.includes(relative) ? safeArea.filter(([rule]) => rule !== 'maxFontSizeMultiplier') : safeArea;
    const withA11y = ACCESSIBILITY_INFO_ALLOWED.includes(relative) ? base : [...base, ACCESSIBILITY_INFO];
    const numberRules = NUMBER_RULES_EXEMPT_FILES.test(relative) ? [] : folder === 'i18n' ? NUMBER_RULES : [NUMBER_FORMAT_RULE, ...NUMBER_RULES];
    const rules = [...withA11y, ...numberRules];
    for (const [line, rule] of patternFindings(code, rules)) findings.push(`src/${relative}:${line}: ${rule}`);
    for (const line of elevationStyleValues(source, relative)) findings.push(`src/${relative}:${line}: ${ELEVATION_RULE}`);
    for (const [line, rule] of wordsFindings(source, relative)) findings.push(`src/${relative}:${line}: ${rule}`);
    for (const line of onPressInPublicProps(source)) findings.push(`src/${relative}:${line}: onPress in a public prop type without onClick beside it (a pressable takes onClick or onPress, the same press)`);
    if (tsx) for (const [line, rule] of accessibilityConventionFindings(source)) findings.push(`src/${relative}:${line}: ${rule}`);
  });
  return findings;
}

/** A `%d` conversion in a format string (`%d`, `%1$d`, `%,d`, `%05d`); `%%d` is a literal. */
const PRINTF_INTEGER = /(?<!%)%(?:\d+\$)?[-#+ 0,(]*\d*d/;

/**
 * `%d` in the platform's Android string resources (`android/src/<module>/res/values*\/*.xml`) and the app-shell
 * templates' (`shell/templates/android/**\/res/values*\/*.xml`): findings as `platform/<path>:<line>: <rule>`. XML
 * comments are ignored.
 */
export function androidCountFormatFindings(platformRoot) {
  const findings = [];
  const visit = directory => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, {withFileTypes: true}).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'node_modules' && entry.name !== 'build' && !entry.name.startsWith('.')) visit(full);
        continue;
      }
      if (!entry.name.endsWith('.xml') || !/^values(?:-[^/]+)?$/.test(path.basename(directory)) || path.basename(path.dirname(directory)) !== 'res') continue;
      const text = fs.readFileSync(full, 'utf8').replace(/<!--[\s\S]*?-->/g, comment => comment.replace(/[^\n]/g, ' '));
      text.split('\n').forEach((line, index) => {
        if (PRINTF_INTEGER.test(line)) findings.push(`platform/${posix(path.relative(platformRoot, full))}:${index + 1}: %d in an Android string resource (format counts in JavaScript: formatNumber, src/i18n/numbers.ts)`);
      });
    }
  };
  visit(path.join(platformRoot, 'android'));
  visit(path.join(platformRoot, 'shell', 'templates'));
  return findings;
}

// ---------------------------------------------------------------------------------------------------------------
// The platform package's spec evolution rules (R1–R6) live beside its specs now:
// packages/react-native/platform/scripts/check-spec-rules.mjs (with the frozen FIRST_RELEASE lists and the
// package's own surface rules R7–R9). This checker keeps calling R1–R6 so the library's gate covers them too.
export {checkPlatformSpecRules, FIRST_RELEASE} from '../platform/scripts/check-spec-rules.mjs';
import {checkPlatformSpecRules} from '../platform/scripts/check-spec-rules.mjs';

// ---------------------------------------------------------------------------------------------------------------
// R7 (platform boundary v2): the seam names (src/platform/seam.ts: hosts, engines, gesture owners, inspector
// internals) come from `@astryxdesign/react-native/host` (the deprecated `./platform` alias carries them too).
// The root barrel still re-exports them, deprecated, for one build; code in this repository imports them from the
// subpath. A name the native platform's core exports (platform/src/core.ts) or src/platform/public.ts exports is public
// at the root and not a seam name.

/** The names src/platform/seam.ts exports, less the platform core's and src/platform/public.ts's (public at the root). */
export function seamNames(libraryRoot) {
  const file = path.join(libraryRoot, 'src/platform/seam.ts');
  const names = new Set();
  if (!fs.existsSync(file)) return names;
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  source.forEachChild(node => {
    if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const element of node.exportClause.elements) names.add(element.name.text);
    }
  });
  // The platform core's names and the library's own public platform names (src/platform/public.ts: seam names promoted
  // to the root, e.g. useDragOwner) are public at the root.
  for (const publicFile of [path.join(libraryRoot, 'platform/src/core.ts'), path.join(libraryRoot, 'src/platform/public.ts')]) {
    if (!fs.existsSync(publicFile)) continue;
    // Read from the AST, not the text: a list a formatter wraps over lines, with a trailing comma or comments, is the same list.
    const publicSource = ts.createSourceFile(publicFile, fs.readFileSync(publicFile, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    publicSource.forEachChild(node => {
      if (ts.isExportDeclaration(node) && node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const element of node.exportClause.elements) names.delete(element.name.text);
      }
    });
  }
  return names;
}

/** Imports of a seam name from the root entry under `roots` (directories relative to `repoRoot`). */
export function checkSeamImports(repoRoot, roots, names) {
  const findings = [];
  for (const relativeRoot of roots) {
    walk(path.join(repoRoot, relativeRoot), file => {
      const relative = posix(path.relative(repoRoot, file));
      if (/\/(ios|android)\//.test(relative)) return;
      const text = fs.readFileSync(file, 'utf8');
      if (!/['"]@astryxdesign\/react-native['"]/.test(text)) return; // a quick filter, in either quote style
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
      source.forEachChild(node => {
        if (!ts.isImportDeclaration(node) || node.moduleSpecifier.text !== '@astryxdesign/react-native') return;
        const bindings = node.importClause?.namedBindings;
        if (!bindings || !ts.isNamedImports(bindings)) return;
        const moved = bindings.elements.map(element => (element.propertyName ?? element.name).text).filter(name => names.has(name));
        if (moved.length) {
          const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
          findings.push(`${relative}:${line}: R7 imports ${moved.join(', ')} from the root entry; import from '@astryxdesign/react-native/host'`);
        }
      });
    });
  }
  return findings;
}

/** The repository's consumers of the library (apps, the other packages, the samples). */
export const SEAM_CONSUMERS = ['apps', 'packages/react-native/platform/src', 'samples'];

// ---------------------------------------------------------------------------------------------------------------
// Shims (rc.2, no `./polyfills` entry): our own sources — the library (its Preview runtime, src/preview,
// which installs them, included), the platform, the deprecated Preview wrapper package and the doc app — never rely
// on the runtime shims an app may or may not install: no `globalThis.crypto`
// (or a bare `crypto.getRandomValues` / `crypto.randomUUID` / `crypto.subtle`) and no fetch `redirect: 'error' |
// 'manual'`. Call AstryxCrypto, or check the response yourself. The installers themselves (platform/src/crypto/crypto.ts,
// platform/src/network/fetch.ts, and the project host prelude the host app evaluates in a project's runtime,
// platform/src/preview/prelude: its plain-JavaScript source and the generated module that embeds its text) and tests are
// exempt.

export const SHIM_RULES = [
  ['relies on the crypto global (call AstryxCrypto)', /\b(?:globalThis|global|window|self)\s*\.\s*crypto\b|(?<![.\w$])crypto\s*\.\s*(?:getRandomValues|randomUUID|subtle)\b/],
  ["relies on fetch's redirect mode (React Native's fetch follows; check the response)", /\bredirect\s*:\s*['"`](?:error|manual)['"`]/],
];
const SHIM_INSTALLERS = /(^|\/)platform\/src\/(?:crypto\/crypto\.ts|network\/fetch\.ts|preview\/prelude\/(?:[\w-]+-prelude\.js|prelude\.generated\.ts))$/;
/**
 * Our sources the shim rule reads (repository-relative; src/preview is under the library's src), plus the roots a
 * repository lists for it in `scripts/source-rule-roots.json` (`shimSources`), where that file exists: other packages
 * of the repository that run in a project's runtime.
 */
export const SHIM_SOURCES = ['packages/react-native/src', 'packages/react-native/platform/src', ...repositoryRoots('shimSources'), ...docAppPaths('src')];

/** The repository's extra roots for one rule (`scripts/source-rule-roots.json` at the repository root), none without it. */
function repositoryRoots(key) {
  const file = path.resolve(PACKAGE_ROOT, '../../scripts/source-rule-roots.json');
  if (!fs.existsSync(file)) return [];
  const roots = JSON.parse(fs.readFileSync(file, 'utf8'))[key] ?? [];
  if (!Array.isArray(roots) || roots.some(root => typeof root !== 'string')) throw new Error(`${file}: "${key}" is not a list of repository-relative folders`);
  return roots;
}

/** Uses of a runtime shim under `roots` (directories relative to `repoRoot`), tests and the installers exempt. */
export function checkShimReliance(repoRoot, roots) {
  const findings = [];
  for (const relativeRoot of roots) {
    walk(path.join(repoRoot, relativeRoot), file => {
      const relative = posix(path.relative(repoRoot, file));
      if (/\/(ios|android)\//.test(relative) || isTestFile(relative) || SHIM_INSTALLERS.test(relative)) return;
      const code = stripComments(fs.readFileSync(file, 'utf8'), /x$/.test(file));
      for (const [line, rule] of patternFindings(code, SHIM_RULES)) findings.push(`${relative}:${line}: ${rule}`);
    });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------------------------
// S1 (screen padding, scroll-inset audit): a scroll view that spreads a `useScreenScrollProps()` result carries the
// screen's chrome padding in that result's `contentContainerStyle` (drawn top chrome under a native bar, a drawn tab bar
// or docked band, the landscape side insets). A plain `contentContainerStyle` set after the spread replaces it, so the
// content slides under the chrome. No array order is right: the screen's padding ADDS to the consumer's own (top
// chrome to its top padding, side insets to its horizontal padding), as ScreenScroll does. So the style is
// `useScreenContentStyle(theirs)` from `./navigation` (bound to a name, or the screen's style alone). Library
// and app sources; tests exempt. ScreenScroll itself merges (no spread). Seen statically: a useScreenScrollProps()
// result bound in the same file (a `...rest` destructure included); a result forwarded through a render prop is not.

export const SCREEN_PADDING_RULE =
  "S1 drops the screen's padding: a scroll view spreading useScreenScrollProps() sets its own contentContainerStyle; pass it through useScreenContentStyle(yours) from ./navigation (the screen's padding adds to yours): const contentStyle = useScreenContentStyle(yours); … contentContainerStyle={contentStyle}";
/** Sources the screen padding rule reads (repository-relative). */
export const SCREEN_PADDING_SOURCES = ['packages/react-native/src', ...docAppPaths('src')];

/** Line numbers of S1 findings in one source file. */
export function screenPaddingFindings(source) {
  const vars = new Set();
  /** Names bound to a useScreenContentStyle(…) result: an accepted content style. */
  const merged = new Set();
  const isCall = (node, name) => ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name;
  const isHookCall = node => isCall(node, 'useScreenScrollProps');
  const collect = node => {
    if (ts.isVariableDeclaration(node) && node.initializer && isCall(node.initializer, 'useScreenContentStyle') && ts.isIdentifier(node.name)) merged.add(node.name.text);
    if (ts.isVariableDeclaration(node) && node.initializer && isHookCall(node.initializer)) {
      if (ts.isIdentifier(node.name)) vars.add(node.name.text);
      else if (ts.isObjectBindingPattern(node.name)) {
        // `const {ref, ...screen} = useScreenScrollProps()`: the rest carries contentContainerStyle unless it was taken out.
        const taken = node.name.elements.some(element => !element.dotDotDotToken && (element.propertyName ?? element.name).getText(source) === 'contentContainerStyle');
        const rest = node.name.elements.find(element => element.dotDotDotToken && ts.isIdentifier(element.name));
        if (rest && !taken) vars.add(rest.name.text);
      }
    }
    ts.forEachChild(node, collect);
  };
  collect(source);
  if (vars.size === 0) return [];
  /** The screen-props variable a spread expression hands over (`scroll`, `cond ? scroll : null`, `(scroll)`), or null. */
  const spreadVar = expression => {
    if (!expression) return null;
    if (ts.isIdentifier(expression)) return vars.has(expression.text) ? expression.text : null;
    if (ts.isParenthesizedExpression(expression)) return spreadVar(expression.expression);
    if (ts.isConditionalExpression(expression)) return spreadVar(expression.whenTrue) ?? spreadVar(expression.whenFalse);
    if (ts.isBinaryExpression(expression) && expression.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) return spreadVar(expression.right);
    return null;
  };
  const isScreenStyle = (expression, name) =>
    ts.isPropertyAccessExpression(expression) && ts.isIdentifier(expression.expression) && expression.expression.text === name && expression.name.text === 'contentContainerStyle';
  const lines = [];
  const visit = node => {
    if (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) {
      let screen = null;
      for (const attribute of node.attributes.properties) {
        if (ts.isJsxSpreadAttribute(attribute)) {
          screen = spreadVar(attribute.expression) ?? screen;
          continue;
        }
        if (screen === null || !ts.isJsxAttribute(attribute) || attribute.name.getText(source) !== 'contentContainerStyle') continue;
        const value = attribute.initializer && ts.isJsxExpression(attribute.initializer) ? attribute.initializer.expression : undefined;
        const accepted = value !== undefined && ((ts.isIdentifier(value) && merged.has(value.text)) || isCall(value, 'useScreenContentStyle') || isScreenStyle(value, screen));
        if (!accepted) lines.push(source.getLineAndCharacterOfPosition(attribute.getStart(source)).line + 1);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return lines;
}

/** S1 findings under `roots` (directories relative to `repoRoot`), tests exempt. */
export function checkScreenPaddingMerge(repoRoot, roots) {
  const findings = [];
  for (const relativeRoot of roots) {
    walk(path.join(repoRoot, relativeRoot), file => {
      const relative = posix(path.relative(repoRoot, file));
      if (!/\.tsx$/.test(file) || /\/(ios|android)\//.test(relative) || isTestFile(relative)) return;
      const text = fs.readFileSync(file, 'utf8');
      if (!text.includes('useScreenScrollProps')) return;
      const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      for (const line of screenPaddingFindings(source)) findings.push(`${relative}:${line}: ${SCREEN_PADDING_RULE}`);
    });
  }
  return findings;
}

// ---------------------------------------------------------------------------------------------------------------
// N1 (audit round 5, item 3): every value export of `./navigation` (src/navigation/index.ts) is named in at least one
// test, so the public surface is pinned before it is announced. A test names an export when it imports it from the entry
// or one of src/navigation's modules (relative, or `@astryxdesign/react-native/navigation`) and uses it outside the import
// list (an aliased import counts by its local name; `import * as nav` counts as `nav.<name>`). Library tests (src/, test/)
// and the apps' tests count. Type exports are exempt. A missing test fails the check.
// A failure lists the names, never trims the export map.
// N1 is a presence guard, not a coverage measure: any reference to the imported export counts. That the test pins the
// export's behaviour (what it returns or renders, its key options, edge cases) is a review rule.

export const NAVIGATION_ENTRY = 'src/navigation/index.ts';
const NAVIGATION_PACKAGE = /^@astryxdesign\/react-native\/navigation(\/|$)/;
/** Test roots read besides the library's own src/ and test/ (repository-relative): the apps' tests. */
export const NAVIGATION_TEST_CONSUMERS = ['apps'];

/** The value names src/navigation/index.ts exports, in file order (type-only exports left out). */
export function navigationValueExports(libraryRoot) {
  const file = path.join(libraryRoot, NAVIGATION_ENTRY);
  if (!fs.existsSync(file)) return [];
  const source = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const names = [];
  source.forEachChild(node => {
    if (ts.isExportDeclaration(node) && !node.isTypeOnly && node.exportClause && ts.isNamedExports(node.exportClause)) {
      for (const element of node.exportClause.elements) if (!element.isTypeOnly) names.push(element.name.text);
      return;
    }
    const exported = (ts.canHaveModifiers(node) ? ts.getModifiers(node) ?? [] : []).some(m => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) return;
    if ((ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isEnumDeclaration(node)) && node.name) names.push(node.name.text);
    if (ts.isVariableStatement(node)) for (const d of node.declarationList.declarations) if (ts.isIdentifier(d.name)) names.push(d.name.text);
  });
  return names;
}

function isNavigationSpecifier(specifier, file, navigationDir) {
  if (NAVIGATION_PACKAGE.test(specifier)) return true;
  if (!specifier.startsWith('.')) return false;
  const target = path.resolve(path.dirname(file), specifier);
  return target === navigationDir || target.startsWith(navigationDir + path.sep);
}

/** The navigation export names a test file uses (see N1 above). */
export function navigationNamesUsed(file, text, navigationDir) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, /x$/.test(file) ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const locals = new Map();
  const namespaces = new Set();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    if (!isNavigationSpecifier(statement.moduleSpecifier.text, file, navigationDir)) continue;
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly || !clause.namedBindings) continue;
    if (ts.isNamespaceImport(clause.namedBindings)) namespaces.add(clause.namedBindings.name.text);
    else for (const element of clause.namedBindings.elements) if (!element.isTypeOnly) locals.set(element.name.text, (element.propertyName ?? element.name).text);
  }
  const used = new Set();
  if (locals.size === 0 && namespaces.size === 0) return used;
  const visit = node => {
    if (ts.isImportDeclaration(node)) return;
    if (ts.isIdentifier(node) && locals.has(node.text)) used.add(locals.get(node.text));
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && namespaces.has(node.expression.text)) used.add(node.name.text);
    ts.forEachChild(node, visit);
  };
  visit(source);
  return used;
}

/** One finding listing the `./navigation` value exports no test under `testRoots` (absolute directories) names; else none. */
export function checkNavigationExportTests(libraryRoot, testRoots) {
  const names = navigationValueExports(libraryRoot);
  if (names.length === 0) return [];
  const navigationDir = path.join(libraryRoot, 'src', 'navigation');
  const used = new Set();
  for (const root of testRoots) {
    walk(root, file => {
      const relative = posix(file);
      if (!isTestFile(relative) || /\/(ios|android)\//.test(relative)) return;
      for (const name of navigationNamesUsed(file, fs.readFileSync(file, 'utf8'), navigationDir)) used.add(name);
    });
  }
  const missing = names.filter(name => !used.has(name));
  if (missing.length === 0) return [];
  return [
    `${NAVIGATION_ENTRY}: ${missing.length} ./navigation value export(s) named in no test: ${missing.join(', ')} ` +
      '(N1: every value export needs a test that imports it and exercises it, e.g. in src/navigation/publicContract.test.tsx)',
  ];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rootIndex = process.argv.indexOf('--root');
  const root = rootIndex > 0 ? path.resolve(process.argv[rootIndex + 1]) : PACKAGE_ROOT;
  const platformIndex = process.argv.indexOf('--platform-root');
  // The platform package beside this one is checked too, unless a fixture root was given without one.
  const platformRoot = platformIndex > 0 ? path.resolve(process.argv[platformIndex + 1]) : rootIndex > 0 ? null : path.resolve(PACKAGE_ROOT, 'platform');
  const consumersIndex = process.argv.indexOf('--consumers-root');
  // The repository's consumers are checked too, unless a fixture root was given without them.
  const consumersRoot = consumersIndex > 0 ? path.resolve(process.argv[consumersIndex + 1]) : rootIndex > 0 ? null : path.resolve(PACKAGE_ROOT, '../..');
  const findings = [
    ...checkSourceRules(root),
    ...(platformRoot ? checkPlatformSpecRules(platformRoot) : []),
    ...(platformRoot ? androidCountFormatFindings(platformRoot) : []),
    ...(consumersRoot ? checkSeamImports(consumersRoot, consumersIndex > 0 ? ['.'] : SEAM_CONSUMERS, seamNames(root)) : []),
    ...(consumersRoot ? checkShimReliance(consumersRoot, consumersIndex > 0 ? ['.'] : SHIM_SOURCES) : []),
    ...(consumersRoot ? checkSliceInLoop(consumersRoot, consumersIndex > 0 ? ['.'] : SLICE_IN_LOOP_SOURCES) : checkSliceInLoop(root, ['src'])),
    ...(consumersRoot ? checkScreenPaddingMerge(consumersRoot, consumersIndex > 0 ? ['.'] : SCREEN_PADDING_SOURCES) : []),
    ...checkNavigationExportTests(root, [
      path.join(root, 'src'),
      path.join(root, 'test'),
      ...(consumersRoot ? (consumersIndex > 0 ? [consumersRoot] : NAVIGATION_TEST_CONSUMERS.map(relative => path.join(consumersRoot, relative))) : []),
    ]),
  ];
  if (findings.length) {
    console.error(`check:source: FAIL (${findings.length})\n  ${findings.join('\n  ')}`);
    process.exitCode = 1;
  } else {
    console.log('check:source: PASS');
  }
}
