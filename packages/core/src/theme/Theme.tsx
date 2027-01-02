// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * Theme Provider Component
 *
 * Applies theme tokens and sets color-scheme for light-dark() to work.
 * Themes are created with `defineTheme()` and applied via CSS:
 * - Token overrides set as CSS custom properties on [data-astryx-theme]
 * - Component overrides scoped via @scope'd CSS selectors on stable Astryx
 *   target classes combined with reflected `data-*` prop/state attributes
 *
 * Root detection: The first Theme in the tree (no parent Theme)
 * automatically syncs attributes to `document.documentElement`:
 * - `data-theme` — drives `color-scheme` via reset.css rules, ensuring browser
 *   chrome (scrollbars, native form controls, date pickers) reflects the mode.
 * - `data-astryx-theme` — enables @scope'd theme CSS to reach elements rendered
 *   outside the Theme wrapper (portals, toast fallback viewports).
 *
 * The root Theme also reads the reader's text size (iOS Dynamic Type) from a
 * hidden, empty `font: -apple-system-body` probe and keeps the page's scales
 * in an adopted stylesheet; every theme's font sizes follow them, and no
 * attribute is written (see dynamicType.ts).
 *
 * For RSC / SSR, set `data-theme` on `<html>` in your root server layout
 * to avoid a flash of wrong theme before hydration:
 *
 *   <html lang="en" data-theme="dark">
 *
 * @example
 * ```
 * const ocean = defineTheme({
 *   name: 'ocean',
 *   tokens: { '--color-accent': ['#0077B6', '#48CAE4'] },
 *   components: { card: { base: { borderWidth: '2px' } } },
 *   icons: oceanIcons,
 * });
 * <Theme theme={ocean}><App /></Theme>
 * ```
 */

import React, {
  use,
  useEffect,
  useId,
  useInsertionEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {useIsomorphicLayoutEffect} from '../hooks/useIsomorphicLayoutEffect';
import * as stylex from '@stylexjs/stylex';
import type {ThemeMode} from './types';
import {
  colorDefaults,
  colorVars,
  focusVars,
  typeScaleVars,
  typographyVars,
} from './tokens.stylex';
import {isDefinedTheme, type DefinedTheme} from './defineTheme';
import {themeColorsMarkProps} from '../privateAttributes/themeColors';
import {generateThemeCSS, resolvedAdaptationRules} from './generateThemeRules';
import {registerTheme} from './themeRegistry';
import {dataAttr} from '../naming';
import {syncReaderTextSize} from './dynamicType';
import {
  SystemSchemeContext,
  ThemeContext,
  ThemeSourceContext,
  createThemeSource,
  ThemeModeContext,
  useRootScheme,
} from './useTheme';
import {warnOnce} from '../utils/devWarning';
import {REDUCED_MOTION_PROPERTY, resolveMotionKnobs} from './themeMotion';
import {
  reducedMotionMarkProps,
  setRootReducedMotionMark,
  ThemeReducesMotionContext,
} from '../privateAttributes/reducedMotion.stylex';
import {setRootScheme} from '../privateAttributes/scheme';
import {createSharedContext} from '../utils/sharedContext';
import {sharedWeakMap} from '../utils/sharedRealm';

/**
 * Theme provider props
 */
interface ThemeProps {
  /** Theme from defineTheme() */
  theme: DefinedTheme;
  /**
   * Color mode. `system` takes the page's light or dark scheme: the reader's
   * preference, unless the page or its host sets the root's scheme.
   */
  mode?: ThemeMode;
  /** Children to render */
  children: React.ReactNode;
}

// Core's own color values, declared again on a wrapper whose theme sets a
// Core color token. A StyleX theme gives its element the variable group's own
// class. The group's rule (`:root, .<group>`) declares every default, so an
// empty theme applies that rule and nothing else. A build that lowers
// `light-dark()` resolves a custom property where it is declared. A `var()`
// default resolves there too. So each default follows this wrapper's mode and
// tokens. The rule is in Core's base layer, so the theme's own rules still
// win.
const coreColorDefaults = stylex.createTheme(colorVars, {});

function isCoreColor(name: string): boolean {
  return Object.hasOwn(colorDefaults, name);
}

// A theme that sets no Core color token keeps the colors around it, so only a
// theme that sets one declares the defaults again. A theme can also write
// colors only in its adaptation rules. A runtime theme's rules go through the
// same reader as its CSS. A built theme compiled its CSS ahead of time and can
// carry partial metadata that the runtime reads leniently, so its rule writes
// are read without validation.
function setsCoreColors(theme: DefinedTheme | null): boolean {
  if (theme == null) {
    return false;
  }
  if (Object.keys(theme.tokens).some(isCoreColor)) {
    return true;
  }
  if (!theme.__built) {
    return resolvedAdaptationRules(theme).some(rule =>
      Object.keys(rule.tokens).some(isCoreColor),
    );
  }
  if (theme.__adaptationRules != null) {
    return theme.__adaptationRules.some(rule =>
      Object.keys(rule.tokens).some(isCoreColor),
    );
  }
  return (
    theme.__adaptations?.rules.some(
      ({value}) =>
        value.color != null ||
        Object.keys(value.tokens ?? {}).some(isCoreColor),
    ) ?? false
  );
}

/**
 * Styles for the theme wrapper
 */
const wrapperStyles = stylex.create({
  base: {
    display: 'contents',
    color: colorVars['--color-text-primary'],
    fontFamily: typographyVars['--font-family-body'],
    // Text that only inherits its size and line height takes this theme's
    // body size and body leading, a nested theme's own included.
    fontSize: typeScaleVars['--text-body-size'],
    lineHeight: typeScaleVars['--text-body-leading'],
  },
  light: {
    colorScheme: 'light',
  },
  dark: {
    colorScheme: 'dark',
  },
  system: {
    colorScheme: 'light dark',
  },
  // The focus color is a focus token, not a color default, so a wrapper that
  // applies a theme declares it again here. Then a nested Theme's ring takes
  // its own theme's accent.
  themedFocus: {
    [focusVars['--focus-outline-color']]: colorVars['--color-accent'],
  },
  // The mark's custom property (REDUCED_MOTION_PROPERTY), which every element
  // under the mark inherits.
  reducedMotion: {
    '--_astryx-reduced-motion': '1',
  },
});

// =============================================================================
// Nesting context — detect root vs nested Theme
// =============================================================================

/**
 * True below a Theme; the root Theme (no parent context) syncs data-theme
 * to <html>. A detached React root that conceptually sits inside the app
 * (useToast's fallback viewport) provides it as `true` itself, so a Theme
 * rendered in toast content themes its subtree without claiming <html> as
 * if it were the app's root Theme.
 * @internal Not exported from the theme barrel. useToast declares the same
 * registered context so that it does not load this module. The
 * shared-identity check fails when the name, version or helper differs. Keep
 * the default the same.
 */
export const ThemeNestingContext = createSharedContext(
  'ThemeNestingContext',
  1,
  false,
);
ThemeNestingContext.displayName = 'ThemeNestingContext';

// =============================================================================
// Style injection for unbuilt themes
// =============================================================================

/**
 * The CSS is shared by the whole document. Remove it only when the last
 * `Theme` that uses it unmounts.
 */
interface InjectedTheme {
  /**
   * Each mounted `Theme` that uses this name, with its theme and id. The key
   * is one object per `Theme` instance: `useId` values can repeat across
   * separate React roots.
   */
  users: Map<object, {theme: DefinedTheme; id: string}>;
  /** The `Theme` whose theme is in the document. */
  owner: object;
  /**
   * The owner that last handed the CSS over. When the same `Theme` sets up
   * again in the same commit (its own theme changed), it takes the CSS back.
   */
  formerOwner: object | null;
  /** The theme whose CSS is in the document. */
  theme: DefinedTheme;
  styles: HTMLStyleElement[];
}
const injectedThemes = new Map<string, InjectedTheme>();
const THEME_LAYER_ORDER = '@layer reset, astryx-base, astryx-theme;';

function writeThemeStyles(theme: DefinedTheme, id: string): HTMLStyleElement[] {
  const {prose, component} = generateThemeCSS(theme);
  const styles: HTMLStyleElement[] = [];

  // Prose defaults go into @layer reset — lowest priority, scoped to
  // the theme region. Any class-based style (StyleX, .xds-*) wins.
  if (prose) {
    const proseStyle = document.createElement('style');
    proseStyle.setAttribute(dataAttr('theme-prose'), theme.name);
    proseStyle.setAttribute(dataAttr('id'), id);
    proseStyle.textContent = `${THEME_LAYER_ORDER}\n@layer reset {\n${prose}\n}`;
    document.head.appendChild(proseStyle);
    styles.push(proseStyle);
  }

  // Component overrides go into @layer astryx-theme — above StyleX layers
  // so themes can intentionally restyle components.
  if (component) {
    const compStyle = document.createElement('style');
    compStyle.setAttribute(dataAttr('theme'), theme.name);
    compStyle.setAttribute(dataAttr('id'), id);
    compStyle.textContent = `${THEME_LAYER_ORDER}\n@layer astryx-theme {\n${component}\n}`;
    document.head.appendChild(compStyle);
    styles.push(compStyle);
  }
  return styles;
}

/** Replace an entry's CSS with `theme`'s. */
function rewriteThemeStyles(
  entry: InjectedTheme,
  theme: DefinedTheme,
  id: string,
): void {
  for (const style of entry.styles) {
    style.remove();
  }
  entry.theme = theme;
  entry.styles = writeThemeStyles(theme, id);
}

/**
 * Hook to inject theme CSS into the document.
 * Built themes (from `astryx theme build`) skip injection — their CSS
 * is in a separate file imported by the consumer.
 */
function useThemeStyleInjection(theme: DefinedTheme | null): void {
  const id = useId();
  const [instance] = useState(() => ({}));

  // Syncs the document's stylesheets with the runtime theme CSS.
  useInsertionEffect(() => {
    // Built themes have their CSS in a separate file — skip injection
    if (theme == null || theme.__built) {
      return;
    }

    const themeKey = `astryx-theme-${theme.name}`;
    let entry = injectedThemes.get(themeKey);
    if (entry == null) {
      // A theme records no package or file, so the hint names neither.
      warnOnce(
        `theme-injection:${theme.name}`,
        'Theme',
        `"${theme.name}" is using runtime style injection. ` +
          `For better performance, build the theme:\n\n` +
          `  npx @astryxdesign/cli theme build <the file that defines it> --detail full\n\n` +
          `and use the import lines it prints for the built .js and .css. ` +
          `A theme from an Astryx theme package ships both built: its ` +
          `/built entry and its theme.css (see the package README).`,
      );
      entry = {
        users: new Map(),
        owner: instance,
        formerOwner: null,
        theme,
        styles: writeThemeStyles(theme, id),
      };
      injectedThemes.set(themeKey, entry);
    }
    // A later `Theme` does no generation. The CSS of the first `Theme` that
    // injected the name stays in the document.
    entry.users.set(instance, {theme, id});
    if (entry.formerOwner === instance) {
      // The owner's own theme changed: its new definition paints, as on main.
      entry.owner = instance;
      entry.formerOwner = null;
      if (entry.theme !== theme) {
        rewriteThemeStyles(entry, theme, id);
      }
    }
    const current = entry;

    return () => {
      current.users.delete(instance);
      if (current.users.size === 0) {
        for (const style of current.styles) {
          style.remove();
        }
        injectedThemes.delete(themeKey);
        return;
      }
      if (current.owner !== instance) {
        return;
      }
      // The earliest-mounted `Theme` that remains takes over the CSS. If its
      // theme differs, as after a redefinition under the same name, its CSS
      // replaces the old one.
      const [nextOwner, next] = [...current.users][0];
      current.owner = nextOwner;
      current.formerOwner = instance;
      if (next.theme !== current.theme) {
        rewriteThemeStyles(current, next.theme, next.id);
      }
    };
  }, [theme, id, instance]);
}

// =============================================================================
// Root color-scheme sync
// =============================================================================

// Independent React roots (even in separate bundles) write to the same <html>.
// When a root leaves, restore the last theme applied by a remaining root.
const rootThemes = sharedWeakMap<HTMLElement, RootThemeEntry[]>(
  'theme/theme/root-themes',
  1,
);

/**
 * A root Theme's entry: the function that applies it, with its place in the
 * order the roots were applied. An entry from an older copy of Core has no
 * order.
 */
type RootThemeEntry = (() => void) & {order?: number};

/**
 * Gives each entry from an older copy of Core an order just above the entry
 * before it, so the list keeps its order, and returns the highest order.
 */
function orderRootThemes(roots: RootThemeEntry[]): number {
  let order = 0;
  for (const entry of roots) {
    entry.order ??= order + 0.5;
    order = entry.order;
  }
  return order;
}

/**
 * Hook to sync theme attributes to document.documentElement for the root provider.
 * Skipped for nested Theme instances.
 *
 * Syncs three attributes:
 * - `data-theme` (light/dark) — reset.css maps this to color-scheme, controlling
 *   browser chrome (scrollbars, native form controls, date pickers).
 * - `data-astryx-theme` (theme name) — enables @scope'd theme CSS to reach elements
 *   outside the Theme wrapper (e.g. toast fallback viewports, portals).
 * - the scheme the root Theme draws in, when its mode forces one or the page
 *   draws in one (`privateAttributes/scheme.ts`), so a theme's color-mode
 *   blocks under a system root follow the page; with neither, none is named
 *   and the reader's preference decides.
 *
 * - 'light' | 'dark' → sets data-theme="light" | "dark"
 * - 'system' → removes data-theme (reset.css defaults the root to
 *   color-scheme: light dark)
 *
 * A theme that reduces motion for everyone also marks `<html>` with
 * `data-astryx-reduced-motion` and its custom property, so layers portaled
 * outside the wrapper reduce their motion too.
 */
function useRootThemeSync(
  isNested: boolean,
  mode: ThemeMode,
  themeName: string | null,
  reducesMotion: boolean,
  scheme: 'light' | 'dark' | null,
): void {
  const placeRef = useRef<{key: string; order: number} | null>(null);
  // Syncs the theme attributes on the root `<html>` element.
  useIsomorphicLayoutEffect(() => {
    if (isNested) {
      return;
    }
    if (typeof document === 'undefined') {
      return;
    }

    const html = document.documentElement;
    const apply: RootThemeEntry = () => {
      if (mode === 'light' || mode === 'dark') {
        html.setAttribute('data-theme', mode);
      } else {
        // system — remove attribute, let reset.css default apply
        html.removeAttribute('data-theme');
      }

      // Sync theme name so @scope rules reach portals/fallback viewports.
      if (themeName == null) {
        html.removeAttribute(dataAttr('theme'));
      } else {
        html.setAttribute(dataAttr('theme'), themeName);
      }
      setRootScheme(html, scheme);
      setRootReducedMotionMark(html, reducesMotion);
      if (reducesMotion) {
        html.style.setProperty(REDUCED_MOTION_PROPERTY, '1');
      } else {
        html.style.removeProperty(REDUCED_MOTION_PROPERTY);
      }
    };
    let roots = rootThemes.get(html);
    if (roots == null) {
      roots = [];
      rootThemes.set(html, roots);
    }
    // The root applied last owns the page. Mounting, or a change of mode,
    // theme or reduced motion, applies this root last. A change of the page's
    // scheme alone, which another root's write can cause, keeps its place.
    const key = `${mode} ${themeName} ${reducesMotion}`;
    const highest = orderRootThemes(roots);
    if (placeRef.current?.key !== key) {
      placeRef.current = {key, order: highest + 1};
    }
    const {order} = placeRef.current;
    apply.order = order;
    const before = roots.findIndex(entry => (entry.order ?? 0) > order);
    if (before === -1) {
      roots.push(apply);
      apply();
    } else {
      roots.splice(before, 0, apply);
    }

    return () => {
      orderRootThemes(roots);
      const index = roots.indexOf(apply);
      roots.splice(index, 1);
      if (index < roots.length) {
        return; // A later root still owns the document.
      }
      const previous = roots.at(-1);
      if (previous != null) {
        previous();
        return;
      }
      rootThemes.delete(html);
      html.removeAttribute('data-theme');
      html.removeAttribute(dataAttr('theme'));
      setRootScheme(html, null);
      setRootReducedMotionMark(html, false);
      html.style.removeProperty(REDUCED_MOTION_PROPERTY);
    };
  }, [isNested, mode, themeName, reducesMotion, scheme]);
}

/**
 * Hook to keep the page's text size scales on the reader's text size (iOS
 * Dynamic Type, or `env(preferred-text-scale)` elsewhere) for the root
 * provider; see dynamicType.ts. Skipped for nested Theme instances.
 */
function useRootTextSizeSync(isNested: boolean): void {
  useIsomorphicLayoutEffect(() => {
    if (isNested || typeof document === 'undefined') {
      return;
    }
    return syncReaderTextSize(document);
  }, [isNested]);
}

// =============================================================================
// A value that is not a theme
// =============================================================================

const MODE_NAMES: ReadonlySet<string> = new Set(['light', 'dark', 'system']);

/** Warns once for each kind of value that is not a defined theme. */
function warnNotATheme(value: unknown): void {
  const got =
    typeof value === 'string'
      ? `the string "${value}"`
      : value === null
        ? 'null'
        : typeof value === 'object'
          ? 'an object that defineTheme() did not make'
          : `a value of type ${typeof value}`;
  const fix =
    typeof value === 'string' && MODE_NAMES.has(value)
      ? `To set the color mode, use mode="${value}".`
      : 'Pass a theme from defineTheme() or a theme package.';
  warnOnce(
    `theme-not-a-theme:${typeof value === 'string' ? value : value === null ? 'null' : typeof value}`,
    'Theme',
    `\`theme\` takes a theme from defineTheme(), but got ${got}. ${fix} ` +
      'Until then, this Theme applies no theme of its own.',
  );
}

// =============================================================================
// Component
// =============================================================================

/**
 * Theme provider component
 *
 * Sets data-astryx-theme attribute so @scope'd CSS takes effect.
 * Component overrides are pure CSS scoped under the theme attribute —
 * components render with stable `.xds-*` classes plus `data-*` prop
 * reflections and don't need context.
 *
 * When this is the root Theme (no parent Theme in the tree),
 * it syncs `data-theme` and `data-astryx-theme` to `<html>` so browser
 * chrome reflects the active mode and @scope'd CSS reaches portals.
 * Nested Theme instances skip the sync.
 */
export function Theme({
  theme,
  mode = 'system',
  children,
}: ThemeProps): React.ReactElement {
  const isNested = use(ThemeNestingContext);
  const parent = use(ThemeContext);
  const parentModeValue = use(ThemeModeContext);
  const parentMode = parentModeValue?.mode;
  const parentForces = parentMode === 'light' || parentMode === 'dark';
  const aroundScheme = use(SystemSchemeContext);
  const inheritsReducedMotion = use(ThemeReducesMotionContext);
  const systemScheme = parentForces ? 'preference' : aroundScheme;

  // A value that is not a defined theme applies no theme of its own. The
  // subtree keeps the theme around it, or Core's default tokens at the root,
  // and still takes this Theme's mode. The server and the browser make the
  // same choice, so the markup matches.
  const ownTheme = isDefinedTheme(theme) ? theme : null;
  const applied = ownTheme ?? parent?.theme ?? null;
  // Reports a value that is not a defined theme.
  useEffect(() => {
    if (ownTheme == null) {
      warnNotATheme(theme);
    }
  }, [ownTheme, theme]);

  if (ownTheme != null) {
    registerTheme(ownTheme);
  }

  useThemeStyleInjection(ownTheme);
  // resolveMotionKnobs resolves no public theme to 'always', so no theme
  // marks its root.
  const reducesMotion =
    resolveMotionKnobs(applied?.__axes?.motion).reducedMotion === 'always';
  const forcesScheme = mode === 'light' || mode === 'dark';
  const pageScheme = useRootScheme(!isNested && !forcesScheme);
  useRootThemeSync(
    isNested,
    mode,
    applied?.name ?? null,
    reducesMotion,
    forcesScheme ? mode : pageScheme,
  );
  useRootTextSizeSync(isNested);

  // A system Theme takes the scheme around it. That is the page root's, or a
  // system Theme's above it. reset.css makes the root follow the reader's
  // preference, and a host can set its own; with neither, the page is light. Under a Theme
  // that forces light or dark, a system Theme declares `light dark`. Then it
  // follows the reader's preference again.
  const colorSchemeStyle =
    mode === 'dark'
      ? wrapperStyles.dark
      : mode === 'light'
        ? wrapperStyles.light
        : parentForces
          ? wrapperStyles.system
          : null;

  const declaresCoreColors = useMemo(() => setsCoreColors(applied), [applied]);

  // Memoize the context value to prevent unnecessary re-renders
  const ctxValue = useMemo(
    () => (applied == null ? null : {theme: applied, mode}),
    [applied, mode],
  );
  // No theme applies up to the page's root Theme: `<html>` names none.
  const themeless =
    applied == null && (parentModeValue?.themeless ?? !isNested);
  const modeValue = useMemo(() => ({mode, themeless}), [mode, themeless]);
  const [source] = useState(() => createThemeSource(ctxValue));
  // Syncs this Theme's value to subscribers in other React roots (the
  // fallback toast viewport).
  useIsomorphicLayoutEffect(() => {
    source.set(ctxValue);
  }, [source, ctxValue]);

  const wrapper = (
    <ThemeNestingContext value={true}>
      <div
        {...stylex.props(
          wrapperStyles.base,
          colorSchemeStyle,
          declaresCoreColors && coreColorDefaults,
          applied != null && wrapperStyles.themedFocus,
          reducesMotion && wrapperStyles.reducedMotion,
        )}
        data-astryx-theme={applied?.name}
        {...themeColorsMarkProps(declaresCoreColors)}
        {...reducedMotionMarkProps(reducesMotion)}
        data-theme={mode === 'system' ? undefined : mode}>
        {children}
      </div>
    </ThemeNestingContext>
  );

  // With no theme to provide, ThemeContext is null, and descendants read the
  // mode from ThemeModeContext.
  return (
    <SystemSchemeContext value={systemScheme}>
      <ThemeModeContext value={modeValue}>
        <ThemeContext value={ctxValue}>
          <ThemeSourceContext value={source}>
            <ThemeReducesMotionContext
              value={reducesMotion || inheritsReducedMotion}>
              {wrapper}
            </ThemeReducesMotionContext>
          </ThemeSourceContext>
        </ThemeContext>
      </ThemeModeContext>
    </SystemSchemeContext>
  );
}

Theme.displayName = 'Theme';
