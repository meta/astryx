// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Every library example under the generated themes (src/theme/generated/themes.ts), with two checks on each render:
 * - no literal-colour leak: every colour a rendered host view carries is one its nearest theme can produce (the theme of
 *   the closest provider above it: a value of its tokens in either mode, an adaptation or on-media layer, a theme-local
 *   value, a syntax preset, or a literal colour an applied component override takes from upstream, which the generator
 *   lists in `componentReport.literals`, or a dark control boundary mixed from two tokens by theme/contrast), such a colour
 *   at another alpha (a component's own fade of a token), or a colour the
 *   example passes in its own props (a custom syntax theme);
 * - the two-theme helper on every example's host views (colours only: an example's stage lengths are its own layout):
 *   something follows the theme, and any colour equal under both is a token value both themes share. Theme's examples
 *   are skipped there: each renders the fixed theme it passes, by design.
 * Which renders: every example and every `states` entry under Y2K in light and dark (the second gate theme: square
 * corners, another family, another accent, so a value hard-coded from Neutral shows up; a literal shows up under any
 * theme), every example under Neutral light for the two-theme pair, and every other fixture theme in light and dark on
 * one of the component's examples (theme j on example j mod examples), compared with Neutral (iOS Default with Y2K: it
 * shares Neutral's pure black ink and white popover in light). Every fixture theme is rendered on every component;
 * every example and state is leak-checked in both modes; one render serves both checks. Each render must produce
 * output and unmount cleanly, and the Jest setup fails the test on any console warning.
 * Token arithmetic and test-renderer output only; nothing here measures a device.
 */
import {StyleSheet, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import React from 'react';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  ALL_FIXTURE_THEMES,
  renderWithTheme,
  type FixtureThemeName,
} from '../../test/render';
import {compareTwoThemes, themeFixtures} from '../../test/themes';
import {ExampleRenderer} from '../examples/ExampleRenderer';
import {authoredStories, examples, libraryAdditions} from '../examples';
import type {AnyComponentExamples} from '../examples/types';
import {syntaxThemes} from '../theme/generated/syntaxPresets';
import type {ThemeDefinition} from '../theme/generated/Tokens';
import {
  contrastOf,
  controlBoundaryColors,
  destructiveTextColors,
  groupedBackgroundColors,
  indicatorFillColors,
  NON_TEXT_CONTRAST,
  selectionRingColors,
  selectionRingFor,
} from '../theme/contrast';
import {elevatedSurfaceColors} from '../theme/elevated';
import {
  IOS_BADGE_FILL,
  IOS_BADGE_WORDS,
} from '../platform/internal/systemBadge';

/** Components whose every mark is drawn by the vector capability (their tests check the colors through a fake engine). */
const DRAWN_BY_VECTOR = new Set(['Vector', 'Sparkline']);

const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const RGB =
  /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i;

/** `#rgb[a]`, `#rrggbb[aa]` or `rgb[a]()` → `#rrggbbaa`; undefined for anything else (names, `transparent`). */
function normalizeColor(value: string): string | undefined {
  const text = value.trim().toLowerCase();
  if (HEX.test(text)) {
    let hex = text.slice(1);
    if (hex.length <= 4) {
      hex = [...hex].map(char => char + char).join('');
    }
    return `#${hex.length === 6 ? `${hex}ff` : hex}`;
  }
  const match = text.match(RGB);
  if (!match) {
    return undefined;
  }
  const byte = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  const alphaText = match[4];
  const alpha =
    alphaText === undefined
      ? 1
      : alphaText.endsWith('%')
        ? Number(alphaText.slice(0, -1)) / 100
        : Number(alphaText);
  return `#${byte(Number(match[1]))}${byte(Number(match[2]))}${byte(Number(match[3]))}${byte(alpha * 255)}`;
}

/** Colour strings in plain data (arrays and plain objects; host props can also hold refs and cyclic instances). */
function collectColors(
  value: unknown,
  out: Set<string>,
  seen = new WeakSet<object>(),
): void {
  if (typeof value === 'string') {
    const color = normalizeColor(value);
    if (color) {
      out.add(color);
    }
    return;
  }
  if (typeof value !== 'object' || value === null || seen.has(value)) {
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    value.forEach(item => collectColors(item, out, seen));
  } else if (
    Object.getPrototypeOf(value) === Object.prototype ||
    Object.getPrototypeOf(value) === null
  ) {
    Object.values(value).forEach(item => collectColors(item, out, seen));
  }
}

/** Every colour the theme can produce, `#rrggbbaa`. */
function themeColors(theme: ThemeDefinition): Set<string> {
  const out = new Set<string>();
  collectColors(
    [
      theme.light,
      theme.dark,
      theme.adaptations,
      theme.onDark,
      theme.onLight,
      theme.local,
    ],
    out,
  );
  // Only the reported literals: an override's token references resolve to token values, already above.
  collectColors(
    theme.componentReport?.literals.map(entry => entry.value),
    out,
  );
  collectColors(syntaxThemes, out);
  // Dark control boundaries mixed from two tokens up to 3:1 (theme/contrast): token arithmetic, not a literal.
  collectColors(controlBoundaryColors(theme.dark.color), out);
  // StatusDot fills mixed toward textPrimary up to 3:1 over the page and surface (theme/contrast): token arithmetic.
  collectColors(indicatorFillColors(theme), out);
  // Destructive text stepped to 4.5:1 (theme/contrast destructiveTextFor): token arithmetic.
  collectColors(destructiveTextColors(theme), out);
  // Grouped page backgrounds (theme/contrast groupedBackgroundFor): token arithmetic.
  collectColors(groupedBackgroundColors(theme), out);
  // Dark elevated surfaces lifted from the theme's page (theme/elevated): token arithmetic, not a literal.
  collectColors(elevatedSurfaceColors(theme), out);
  // Selection rings stepped to 3:1 (theme/contrast selectionRingFor): token arithmetic.
  collectColors(selectionRingColors(theme), out);
  return out;
}

function isThemeDefinition(value: unknown): value is ThemeDefinition {
  return (
    typeof value === 'object' &&
    value !== null &&
    'light' in value &&
    'dark' in value &&
    'adaptations' in value
  );
}

/** Each host view's colours that its nearest provider's theme cannot produce. */
/**
 * Colours that are platform constants in every theme by design, accepted only for the components that draw them:
 * UIKit's tab bar badge (systemRed and its white words; "what a normal app would do",
 * src/platform/internal/systemBadge.ts) in the tab bars. A white literal anywhere else still fails.
 */
const BADGE_COLORS: readonly string[] = [
  ...Object.values(IOS_BADGE_FILL),
  IOS_BADGE_WORDS,
].map(color => color.toLowerCase());
const PLATFORM_COLORS_BY_COMPONENT: Readonly<
  Record<string, readonly string[]>
> = {TabBar: BADGE_COLORS, FloatingTabBar: BADGE_COLORS};
const allowedColors = (
  entry: AnyComponentExamples,
  storyId: string,
): Set<string> =>
  new Set([
    ...exampleColors(entry, storyId),
    ...(PLATFORM_COLORS_BY_COMPONENT[entry.name] ?? []),
  ]);

function leakedColors(
  node: ReactTestInstance,
  theme: ThemeDefinition,
  allowed: ReadonlySet<string>,
  out: Set<string>,
): void {
  const own = isThemeDefinition(node.props.theme) ? node.props.theme : theme;
  if (typeof node.type === 'string') {
    const colors = new Set<string>();
    for (const [name, value] of Object.entries(node.props)) {
      if (name === 'children') {
        continue;
      }
      collectColors(
        name === 'style' ? StyleSheet.flatten(value as never) : value,
        colors,
      );
    }
    const universe = universeOf(own);
    for (const color of colors) {
      if (
        !universe.full.has(color) &&
        !universe.rgb.has(color.slice(0, 7)) &&
        !allowed.has(color)
      ) {
        out.add(color);
      }
    }
  }
  for (const child of node.children) {
    if (typeof child !== 'string') {
      leakedColors(child, own, allowed, out);
    }
  }
}

const universes = new Map<
  ThemeDefinition,
  {full: Set<string>; rgb: Set<string>}
>();
function universeOf(theme: ThemeDefinition): {
  full: Set<string>;
  rgb: Set<string>;
} {
  let universe = universes.get(theme);
  if (!universe) {
    const full = themeColors(theme);
    universe = {full, rgb: new Set([...full].map(color => color.slice(0, 7)))};
    universes.set(theme, universe);
  }
  return universe;
}

/** Colours an example or story supplies itself, in its props (a story's props include its base example's). */
function exampleColors(entry: AnyComponentExamples, id: string): Set<string> {
  const out = new Set<string>();
  collectColors(
    authoredStories(entry).find(item => item.id === id)?.example.props,
    out,
  );
  return out;
}

// Catalog names and library additions alike.
const entries = [
  ...Object.values(examples),
  ...Object.values(libraryAdditions),
].sort((a, b) => (a.name < b.name ? -1 : 1));

/** Every fixture theme but the two gate themes (Neutral and Y2K, which every example renders under). */
const OTHER_THEMES: readonly FixtureThemeName[] = ALL_FIXTURE_THEMES.filter(
  theme => theme !== 'neutral' && theme !== 'y2k',
);

describe('every example under the generated themes', () => {
  it("lists every published theme, then this library's own (iOS Default; Jest runs as iOS), then core token defaults (the internal base layer)", () => {
    expect(ALL_FIXTURE_THEMES).toEqual([
      'neutral',
      'stone',
      'matcha',
      'gothic',
      'chocolate',
      'butter',
      'y2k',
      'iosDefault',
      'coreDefaults',
    ]);
  });

  it('the selection ring reaches 3:1 on a popover, the surface and the page in every theme, light and dark', () => {
    const failing: string[] = [];
    for (const name of ALL_FIXTURE_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const color = themeFixtures[name][mode].color;
        const ring = selectionRingFor(color);
        for (const backdrop of [
          color.backgroundPopover,
          color.backgroundSurface,
          color.backgroundBody,
        ]) {
          const ratio = contrastOf(ring, backdrop);
          if (ratio !== null && ratio < NON_TEXT_CONTRAST) {
            failing.push(
              `${name} ${mode}: ${String(ring)} on ${String(backdrop)} = ${ratio.toFixed(2)}`,
            );
          }
        }
      }
    }
    expect(failing).toEqual([]);
  });

  it('the leak check finds a literal colour and accepts a token and its fade', () => {
    for (const theme of ALL_FIXTURE_THEMES) {
      const tokens = themeFixtures[theme].light.color;
      const tree = renderWithTheme(
        <View
          style={{
            backgroundColor: tokens.backgroundSurface,
            borderColor: `${tokens.textPrimary.slice(0, 7)}4d`,
          }}>
          <View style={{shadowColor: '#123456'}} />
        </View>,
        {theme},
      );
      const found = new Set<string>();
      leakedColors(tree.root, themeFixtures[theme], new Set(), found);
      act(() => tree.unmount());
      expect([...found]).toEqual(['#123456ff']);
    }
    expect(normalizeColor('rgba(255, 0, 0, 0.5)')).toBe('#ff000080');
    expect(normalizeColor('#abc')).toBe('#aabbccff');
    expect(normalizeColor('transparent')).toBeUndefined();
  });

  it.each(entries.map(entry => [entry.name, entry] as const))(
    '%s: every example and state in both modes, every theme on one, no literal colour, following the theme',
    (_name, entry) => {
      const leaks: string[] = [];
      const stories = authoredStories(entry);
      // The two-theme pair runs on the examples (a state may add or drop host views between themes by design, as the
      // examples' own suites check); a component without examples anchors the other themes on its states instead.
      const anchors = stories.filter(story => story.kind === 'example');
      const pairs = anchors.length ? anchors : stories;
      const compares =
        entry.name !== 'Theme' && !DRAWN_BY_VECTOR.has(entry.name);
      const hosts = (root: ReactTestInstance) =>
        root.findAll(node => typeof node.type === 'string');
      const mounted: ReactTestRenderer[] = [];
      const render = (
        story: (typeof stories)[number],
        theme: FixtureThemeName,
        mode: 'light' | 'dark',
      ): ReactTestRenderer => {
        const tree = renderWithTheme(
          <ExampleRenderer example={story.example} />,
          {theme, mode},
        );
        if (tree.toJSON() === null) {
          throw new Error(
            `${entry.name} › ${story.kind === 'story' ? 'story ' : ''}${story.id} (${theme}, ${mode}) rendered nothing`,
          );
        }
        mounted.push(tree);
        const found = new Set<string>();
        leakedColors(
          tree.root,
          themeFixtures[theme],
          allowedColors(entry, story.id),
          found,
        );
        for (const color of found) {
          leaks.push(
            `${story.kind === 'story' ? 'story ' : ''}${story.id} (${theme}, ${mode}): ${color}`,
          );
        }
        return tree;
      };
      const release = () => {
        for (const tree of mounted.splice(0)) {
          act(() => tree.unmount());
        }
        jest.clearAllMocks(); // mock.calls would keep the unmounted trees reachable
      };
      const compare = (
        story: (typeof stories)[number],
        first: FixtureThemeName,
        firstTree: ReactTestRenderer,
        second: FixtureThemeName,
        secondTree: ReactTestRenderer,
      ) => {
        if (!compares) {
          return;
        }
        compareTwoThemes(
          [first, firstTree.root],
          [second, secondTree.root],
          hosts,
          {colorsOnly: true, allowValues: [...allowedColors(entry, story.id)]},
        );
      };
      for (const story of stories) {
        const anchor = pairs.indexOf(story);
        const y2kLight = render(story, 'y2k', 'light');
        render(story, 'y2k', 'dark');
        if (anchor >= 0) {
          const neutralLight = render(story, 'neutral', 'light');
          compare(story, 'neutral', neutralLight, 'y2k', y2kLight);
          for (const [position, theme] of OTHER_THEMES.entries()) {
            if (position % pairs.length !== anchor) {
              continue;
            }
            const light = render(story, theme, 'light');
            render(story, theme, 'dark');
            if (theme === 'iosDefault') {
              compare(story, 'y2k', y2kLight, theme, light);
            } else {
              compare(story, 'neutral', neutralLight, theme, light);
            }
          }
        }
        release();
      }
      expect(leaks).toEqual([]);
    },
  );
});
