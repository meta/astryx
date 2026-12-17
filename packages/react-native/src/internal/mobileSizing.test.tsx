// Copyright (c) Meta Platforms, Inc. and affiliates.

// Neutral's platform rules (docs/architecture/proposals/neutral-mobile-sizing.md; resolved by the generator from
// scripts/theme/platform-rules.mjs): on iOS and Android the control heights are sm/md/lg 28/36/44, Button's md is 34.333
// on iOS (Android keeps its 40) and the text roles take the theme's touch values, at every width; nothing else in the theme moves, the web keeps
// core's sizes and type, and the header and tab bar draw with the theme's shared phone values (CoreSizeScope), at every
// width.
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {
  ReactTestInstance,
  ReactTestRenderer,
  ReactTestRendererJSON,
} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {SegmentedControl} from '../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../SegmentedControl/SegmentedControlItem';
import {Selector} from '../Selector/Selector';
import {CoreSizeScope as RootCoreSizeScope} from '../index';
import {CoreSizeScope as ThemeCoreSizeScope} from '../theme';
import {NavigationRoot, createStack, createTabs} from '../navigation/index';
import {ExampleRenderer} from '../examples/ExampleRenderer';
import {authoredStories} from '../examples/stories';
import type {ComponentExamples} from '../examples/types';
import {examples as headerExamples} from '../AppHeader/AppHeader.examples';
import {examples as tabBarExamples} from '../TabBar/TabBar.examples';
import {TextInput} from '../TextInput/TextInput';
import {AstryxProvider} from '../theme/AstryxProvider';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {neutralTheme} from '../theme/generated/neutralTheme';
import type {ThemeDefinition} from '../theme/generated/Tokens';
import {adaptationHolds, tokensFor} from '../theme/internal/state';
import {withTokenOverrides} from '../theme/tokenOverrides';
import {useAstryx} from '../theme/useAstryx';
import {
  CoreSizeScope,
  barScopeTheme,
  withoutPlatformAdaptations,
} from './mobileSizing';

type OS = 'ios' | 'android';

const withOS = <T,>(os: OS | 'web', run: () => T): T => {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    return run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
};

const render = (
  theme: ThemeDefinition,
  node: React.ReactElement,
  mode: 'light' | 'dark' = 'light',
): ReactTestRenderer => {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <AstryxProvider theme={theme} mode={mode} textScaleOverride={1}>
        {node}
      </AstryxProvider>,
    );
  });
  return tree as ReactTestRenderer;
};

/** The tallest `minHeight` among host views in the tree (the control box of a single control). */
const controlHeight = (tree: ReactTestRenderer): number => {
  let tallest = 0;
  tree.root
    .findAll((node: ReactTestInstance) => typeof node.type === 'string')
    .forEach(node => {
      const minHeight = (StyleSheet.flatten(node.props.style) ?? {}).minHeight;
      if (typeof minHeight === 'number' && minHeight > tallest) {
        tallest = minHeight;
      }
    });
  return tallest;
};

const noop = () => undefined;
const CORE = withoutPlatformAdaptations(neutralTheme);

/** Size / line height in dp, rounded to the dp. */
const line = (style: {size: number; leading: number}) =>
  `${style.size}/${Math.round(style.size * style.leading)}`;

type Json = ReactTestRendererJSON | ReactTestRendererJSON[] | string | null;
/** The header and tab bar subtrees of an example (the hosts the examples id `header` / `tab-bar`, `-navigator` under a router), in tree order. */
const bars = (
  node: Json,
  out: ReactTestRendererJSON[] = [],
): ReactTestRendererJSON[] => {
  if (node === null || typeof node === 'string') {
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach(child => bars(child, out));
    return out;
  }
  if (
    ['header', 'tab-bar', 'header-navigator', 'tab-bar-navigator'].includes(
      node.props.testID,
    )
  ) {
    out.push(node);
  } else {
    (node.children ?? []).forEach(child => bars(child as Json, out));
  }
  return out;
};

describe('Neutral platform layers', () => {
  it('Neutral alone carries one iOS and one Android layer, after its coarse-pointer rule', () => {
    expect(neutralTheme.adaptations.map(rule => rule.when)).toEqual([
      {pointer: 'coarse', widthBelow: 1024},
      {platform: 'ios'},
      {platform: 'android'},
    ]);
    for (const entry of ASTRYX_THEMES) {
      if (entry.name === 'neutral') {
        continue;
      }
      expect([
        entry.name,
        entry.theme.adaptations.some(rule => rule.when.platform !== undefined),
      ]).toEqual([entry.name, false]);
    }
    expect(CORE.adaptations).toHaveLength(1);
    expect(withoutPlatformAdaptations(CORE)).toBe(CORE);
  });

  it('holds a platform layer on its own platform only', () => {
    expect(adaptationHolds({platform: 'ios'}, 390, 'ios')).toBe(true);
    expect(adaptationHolds({platform: 'ios'}, 390, 'android')).toBe(false);
    expect(adaptationHolds({platform: 'android'}, 1366, 'android')).toBe(true);
    expect(adaptationHolds({platform: 'android'}, 390, 'other')).toBe(false);
    expect(adaptationHolds({platform: 'web'}, 390, 'web')).toBe(true);
    expect(adaptationHolds({platform: 'web'}, 390, 'ios')).toBe(false);
    expect(adaptationHolds({platform: 'ios'}, 390, 'web')).toBe(false);
  });

  it('ANDs `platform` with the other fields: every field must hold', () => {
    // platform + width
    expect(
      adaptationHolds({platform: 'ios', widthBelow: 1024}, 390, 'ios'),
    ).toBe(true);
    expect(
      adaptationHolds({platform: 'ios', widthBelow: 1024}, 1366, 'ios'),
    ).toBe(false);
    expect(
      adaptationHolds({platform: 'ios', widthBelow: 1024}, 390, 'android'),
    ).toBe(false);
    // platform + pointer (a phone or tablet is a coarse pointer; `fine` never holds in an app)
    expect(
      adaptationHolds({platform: 'android', pointer: 'coarse'}, 390, 'android'),
    ).toBe(true);
    expect(
      adaptationHolds({platform: 'web', pointer: 'fine'}, 390, 'web'),
    ).toBe(false);
    // all three
    expect(
      adaptationHolds(
        {platform: 'android', pointer: 'coarse', widthBelow: 600},
        390,
        'android',
      ),
    ).toBe(true);
    expect(
      adaptationHolds(
        {platform: 'android', pointer: 'coarse', widthBelow: 600},
        834,
        'android',
      ),
    ).toBe(false);
  });

  it('applies the rules in order: on a phone the platform rule comes after the coarse-pointer rule and wins where both set a role', () => {
    const rules = neutralTheme.adaptations;
    expect(
      rules.findIndex(rule => rule.when.platform === 'ios'),
    ).toBeGreaterThan(rules.findIndex(rule => rule.when.pointer === 'coarse'));
    withOS('ios', () => {
      // The coarse-pointer rule leaves core's md (32); the iOS rule after it gives 36, and restates the touch body 16/24.
      expect(tokensFor(CORE, 'light', null, 390).size.elementMd).toBe(32);
      const phone = tokensFor(neutralTheme, 'light', null, 390);
      expect([phone.size.elementMd, line(phone.font.body)]).toEqual([
        36,
        '16/24',
      ]);
    });
    // A rule listed later wins on the leaves both set (the order the generator emits, the order the runtime folds): a
    // coarse-pointer layer with another body, listed after the iOS rule, wins; listed before it, the iOS rule's wins.
    const coarse = rules[0]!;
    const otherBody: typeof coarse = {
      ...coarse,
      light: {...coarse.light, font: {...coarse.light.font, body: {size: 99}}},
    };
    const after: ThemeDefinition = {
      ...neutralTheme,
      adaptations: [rules[1]!, otherBody, rules[2]!],
    };
    const before: ThemeDefinition = {
      ...neutralTheme,
      adaptations: [otherBody, rules[1]!, rules[2]!],
    };
    withOS('ios', () => {
      expect(tokensFor(after, 'light', null, 390).font.body.size).toBe(99);
      expect(tokensFor(before, 'light', null, 390).font.body.size).toBe(16);
    });
  });

  const SIZES: Record<OS | 'web', {sm: number; md: number; lg: number}> = {
    ios: {sm: 28, md: 36, lg: 44},
    android: {sm: 28, md: 36, lg: 44},
    web: {sm: 28, md: 32, lg: 36},
  };
  /** Button's own md height (`size.buttonMd`): 103/3, the generator's four decimals, on iOS; Android sets none. */
  const BUTTON_MD: Record<OS, number | undefined> = {
    ios: 34.3333,
    android: undefined,
  };
  // Size / line height per role: heading 1–6, large, body, label, supporting, code.
  const ROLES = [
    'heading1',
    'heading2',
    'heading3',
    'heading4',
    'heading5',
    'heading6',
    'large',
    'body',
    'label',
    'supporting',
    'code',
  ] as const;
  // The theme's touch type (its coarse-pointer rule), on iOS, Android and a phone-width browser alike.
  const TOUCH_TYPE: readonly string[] = [
    '26/36',
    '22/32',
    '19/28',
    '16/24',
    '14/20',
    '12/20',
    '19/28',
    '16/24',
    '16/24',
    '14/20',
    '16/24',
  ];
  const TYPE: Record<OS | 'web', readonly string[]> = {
    ios: TOUCH_TYPE,
    android: TOUCH_TYPE,
    web: TOUCH_TYPE,
  };

  // The phone values every platform rule carries beyond what it names: the display roles and the type scale.
  const phoneExtras = (t: ReturnType<typeof tokensFor>) => ({
    display1: t.font.display1,
    display2: t.font.display2,
    display3: t.font.display3,
    scale: t.font.size,
  });

  it.each(['ios', 'android'] as const)(
    "keeps the platform heights, type and the phone display roles on a wide tablet (%s, wider than the phone rule's bound)",
    os => {
      withOS(os, () => {
        for (const mode of ['light', 'dark'] as const) {
          const phone = tokensFor(neutralTheme, mode, null, 390);
          for (const width of [1024, 1194, 1366]) {
            const tokens = tokensFor(neutralTheme, mode, null, width);
            expect({
              sm: tokens.size.elementSm,
              md: tokens.size.elementMd,
              lg: tokens.size.elementLg,
            }).toEqual(SIZES[os]);
            expect(tokens.size.buttonMd).toBe(BUTTON_MD[os]);
            expect(ROLES.map(role => line(tokens.font[role]))).toEqual(
              TYPE[os],
            );
            // Exactly the coarse-pointer rule's values, size and line height, where that rule no longer holds.
            for (const role of ROLES) {
              expect([role, tokens.font[role]]).toEqual([
                role,
                phone.font[role],
              ]);
            }
            // The large title (display-2) and the other display roles stay at the phone's, not the desktop's 35/44.
            expect(phoneExtras(tokens)).toEqual(phoneExtras(phone));
            expect(line(tokens.font.display2)).toBe('36/44');
          }
        }
      });
    },
  );

  it("the web keeps core's width bound: no platform rule holds there, so a wide browser reads the desktop scale", () => {
    withOS('web', () => {
      const tokens = tokensFor(neutralTheme, 'light', null, 1366);
      expect([
        tokens.size.elementMd,
        line(tokens.font.body),
        line(tokens.font.display2),
      ]).toEqual([32, '14/20', '35/44']);
      expect(barScopeTheme(neutralTheme, 'web')).toBe(
        withoutPlatformAdaptations(neutralTheme),
      );
    });
  });

  it.each(['ios', 'android', 'web'] as const)(
    'gives %s the approved heights and type at phone and tablet widths, light and dark',
    os => {
      withOS(os, () => {
        for (const mode of ['light', 'dark'] as const) {
          for (const width of [390, 834]) {
            const tokens = tokensFor(neutralTheme, mode, null, width);
            expect({
              sm: tokens.size.elementSm,
              md: tokens.size.elementMd,
              lg: tokens.size.elementLg,
            }).toEqual(SIZES[os]);
            expect(ROLES.map(role => line(tokens.font[role]))).toEqual(
              TYPE[os],
            );
          }
        }
      });
    },
  );

  it.each(['ios', 'android'] as const)(
    "moves only the element heights and Button's md height; on a phone every text role is the theme's touch value (%s)",
    os => {
      withOS(os, () => {
        for (const mode of ['light', 'dark'] as const) {
          const after = tokensFor(neutralTheme, mode, null, 390);
          const before = tokensFor(CORE, mode, null, 390);
          expect(before.size.buttonMd).toBeUndefined();
          const untouched = (t: typeof before) => ({
            ...t,
            size: {
              ...t.size,
              elementSm: 0,
              elementMd: 0,
              elementLg: 0,
              buttonMd: 0,
            },
          });
          expect(untouched(after)).toEqual(untouched(before));
          for (const role of ROLES) {
            expect([role, after.font[role]]).toEqual([role, before.font[role]]);
          }
          // Weights and the display roles are the theme's.
          for (const role of ROLES) {
            expect(after.font[role].weight).toBe(before.font[role].weight);
          }
          expect([
            after.font.display1,
            after.font.display2,
            after.font.display3,
          ]).toEqual([
            before.font.display1,
            before.font.display2,
            before.font.display3,
          ]);
        }
      });
    },
  );

  const BUTTON: Record<
    OS,
    {
      before: Record<'sm' | 'md' | 'lg', number>;
      after: Record<'sm' | 'md' | 'lg', number>;
    }
  > = {
    // Before: core's 28/32/36; Android's md is Material's 40 (ANDROID_MD_BUTTON_HEIGHT, kept by a theme that sets no
    // Button md). After: iOS Button md is the theme's 34.333 (a.scaled keeps two decimals), Android's stays 40, sm and
    // lg are the element heights.
    ios: {
      before: {sm: 28, md: 32, lg: 36},
      after: {sm: 28, md: 34.33, lg: 44},
    },
    android: {
      before: {sm: 28, md: 40, lg: 36},
      after: {sm: 28, md: 40, lg: 44},
    },
  };

  it.each(['ios', 'android'] as const)(
    'draws Button and TextInput at the platform heights (%s)',
    os => {
      withOS(os, () => {
        for (const size of ['sm', 'md', 'lg'] as const) {
          const node = <Button label="Save" size={size} onClick={noop} />;
          const before = render(CORE, node);
          const after = render(neutralTheme, node);
          expect([size, controlHeight(before)]).toEqual([
            size,
            BUTTON[os].before[size],
          ]);
          expect([size, controlHeight(after)]).toEqual([
            size,
            BUTTON[os].after[size],
          ]);
          act(() => {
            before.unmount();
            after.unmount();
          });
        }
      });
    },
  );

  it.each(['ios', 'android'] as const)(
    'keeps every other md control at the md element height, 36, beside the md Button (%s)',
    os => {
      withOS(os, () => {
        const controls: Record<string, React.ReactElement> = {
          TextInput: <TextInput label="Name" value="" onChange={noop} />,
          IconButton: (
            <IconButton label="Add" icon="plus" size="md" onClick={noop} />
          ),
          Selector: (
            <Selector
              label="Fruit"
              options={[
                {value: 'apple', label: 'Apple'},
                {value: 'pear', label: 'Pear'},
              ]}
              value="apple"
              onChange={noop}
            />
          ),
          SegmentedControl: (
            <SegmentedControl label="View" value="a" onChange={noop}>
              <SegmentedControlItem value="a" label="A" />
              <SegmentedControlItem value="b" label="B" />
            </SegmentedControl>
          ),
        };
        const heights: Record<string, number> = {};
        for (const [name, node] of Object.entries(controls)) {
          const tree = render(neutralTheme, node);
          heights[name] = controlHeight(tree);
          act(() => tree.unmount());
        }
        expect(heights).toEqual({
          TextInput: 36,
          IconButton: 36,
          Selector: 36,
          SegmentedControl: 36,
        });
      });
    },
  );

  it('CoreSizeScope draws its subtree without the platform layers and keeps the app token overrides', () => {
    const seen: Record<string, {md: number; body: number; radius: number}> = {};
    function Probe({name}: {name: string}) {
      const a = useAstryx();
      seen[name] = {
        md: a.tokens.size.elementMd,
        body: a.tokens.font.body.size,
        radius: a.tokens.radius.element,
      };
      return null;
    }
    const overridden = withTokenOverrides(neutralTheme, {
      light: {radius: {element: 3}},
    });
    expect(withoutPlatformAdaptations(overridden).adaptations).toHaveLength(1);
    withOS('ios', () => {
      const tree = render(
        overridden,
        <>
          <Probe name="outside" />
          <CoreSizeScope>
            <Probe name="inside" />
          </CoreSizeScope>
        </>,
      );
      expect(seen.outside).toEqual({md: 36, body: 16, radius: 3});
      expect(seen.inside).toEqual({md: 32, body: 16, radius: 3});
      act(() => tree.unmount());
    });
  });

  it.each(['ios', 'android'] as const)(
    'the bar scope keeps the phone sizes and type at every width, without the platform rule (%s)',
    os => {
      withOS(os, () => {
        const scoped = barScopeTheme(neutralTheme, os);
        expect(
          scoped.adaptations.some(rule => rule.when.platform !== undefined),
        ).toBe(false);
        expect(barScopeTheme(neutralTheme, os)).toBe(scoped);
        for (const mode of ['light', 'dark'] as const) {
          const phone = tokensFor(CORE, mode, null, 390);
          for (const width of [390, 834, 1024, 1366]) {
            const tokens = tokensFor(scoped, mode, null, width);
            expect([
              width,
              tokens.size.elementMd,
              line(tokens.font.body),
              line(tokens.font.display2),
            ]).toEqual([width, 32, '16/24', '36/44']);
            expect(tokens.font).toEqual(phone.font);
          }
        }
        // A theme without platform rules is drawn as it is.
        expect(barScopeTheme(CORE, os)).toBe(CORE);
      });
    },
  );

  it('CoreSizeScope is public: the package root and ./theme export the same component', () => {
    expect(RootCoreSizeScope).toBe(CoreSizeScope);
    expect(ThemeCoreSizeScope).toBe(CoreSizeScope);
  });

  it.each(['ios', 'android'] as const)(
    "an app's token override wins over the platform layer (%s): desktop heights laid back stay",
    os => {
      withOS(os, () => {
        const desktop = {
          size: {elementSm: 28, elementMd: 32, elementLg: 36},
          font: {body: {size: 15}},
        };
        const overridden = withTokenOverrides(neutralTheme, {
          light: desktop,
          dark: desktop,
        });
        for (const mode of ['light', 'dark'] as const) {
          const tokens = tokensFor(overridden, mode, null, 390);
          expect([
            tokens.size.elementSm,
            tokens.size.elementMd,
            tokens.size.elementLg,
            tokens.font.body.size,
          ]).toEqual([28, 32, 36, 15]);
          // What the override leaves alone keeps the layer's value.
          expect(tokens.font.label.size).toBe(16);
          // On a wide tablet too, where the platform rule holds alone; and over the phone values the rule carries.
          const wide = tokensFor(overridden, mode, null, 1366);
          expect([wide.size.elementMd, wide.font.body.size]).toEqual([32, 15]);
        }
        const titled = withTokenOverrides(neutralTheme, {
          light: {font: {display2: {size: 40}}},
        });
        expect(tokensFor(titled, 'light', null, 1366).font.display2.size).toBe(
          40,
        );
        expect(tokensFor(titled, 'light', null, 390).font.display2.size).toBe(
          40,
        );
      });
    },
  );

  // The Gallery's and a consumer app's header and tab bar look the same as without the layers.
  const chrome: readonly ComponentExamples<any>[] = [
    headerExamples,
    tabBarExamples,
  ];
  it.each(['ios', 'android'] as const)(
    "draws every AppHeader and TabBar example's bars as without the layers (%s, light and dark)",
    os => {
      withOS(os, () => {
        const differing: string[] = [];
        for (const component of chrome) {
          for (const entry of authoredStories(component)) {
            for (const mode of ['light', 'dark'] as const) {
              const json = (
                theme: ThemeDefinition,
              ): ReactTestRendererJSON | ReactTestRendererJSON[] | null => {
                const tree = render(
                  theme,
                  <ExampleRenderer example={entry.example} />,
                  mode,
                );
                const out = tree.toJSON();
                act(() => tree.unmount());
                jest.clearAllMocks();
                return out;
              };
              // Only the bars are compared (the example's own page is content and adapts), as drawn: each style flattened,
              // and ids that count renders left out (a chrome scroll source's astryx-chrome-scroll-<n>, React's useId _r_<n>_).
              const drawn = (theme: ThemeDefinition) =>
                JSON.stringify(bars(json(theme)), (key, value) =>
                  key === 'style' ? StyleSheet.flatten(value) : value,
                )
                  .replace(/astryx-chrome-scroll-\d+/g, 'astryx-chrome-scroll')
                  .replace(/_r_[0-9a-z]+_/g, '_r_');
              const before = drawn(CORE);
              const after = drawn(neutralTheme);
              if (before === '[]') {
                differing.push(
                  `${component.name} › ${entry.id} (${mode}): no bar found`,
                );
              } else if (before !== after) {
                differing.push(`${component.name} › ${entry.id} (${mode})`);
              }
            }
          }
        }
        expect(differing).toEqual([]);
      });
    },
  );
});
