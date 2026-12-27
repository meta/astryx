// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * iOS Default (this library's theme, upstream-gaps G48): its tokens resolve to Apple's values (light, dark, Increase
 * Contrast) with the same token set as every other theme; the static colours' contrast under Increase Contrast; its
 * native defaults (controls draw natively where a host exists, icons as platform symbols); and that it is offered on iOS
 * only. Token arithmetic and render-model facts; what iOS draws is the simulator's.
 */
import React from 'react';
import {AccessibilityInfo, StyleSheet} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {composite, contrastOver} from '../../../test/contrast';
import {
  createRecordingPlatform,
  RECORDED_SYMBOL,
} from '../../../test/capabilities';
import {
  createRecordingControls,
  RECORDED_NATIVE_BUTTON,
  RECORDED_NATIVE_TEXT_INPUT,
} from '../../../test/nativeControls';
import {resetPlatformForTesting} from '../../../platform/src/testing/index';
import {Button} from '../../Button/Button';
import {Icon} from '../../Icon/Icon';
import {CheckboxIndicator} from '../../Indicator/CheckboxIndicator';
import {RadioIndicator} from '../../Indicator/RadioIndicator';
import {Switch} from '../../Switch/Switch';
import {TextArea} from '../../TextArea/TextArea';
import {TextInput} from '../../TextInput/TextInput';
import {
  DEFAULT_NATIVE_PRESENTATION,
  providerPresentation,
  withThemeDefault,
} from '../../platform/presentation/state';
import {AstryxCapabilitiesProvider} from '../../platform/capabilities/context';
import {AstryxProvider} from '../../theme/AstryxProvider';
import {ALL_ASTRYX_THEMES, ASTRYX_THEMES} from '../../theme/generated/themes';
import {neutralTheme} from '../../theme/generated/neutralTheme';
import type {ColorTokens, Tokens} from '../../theme/generated/Tokens';
import {tokensFor, useAstryxContextValue} from '../../theme/internal/state';
import {isThemeOffered, offeredTheme, offeredThemes} from '../../theme/offered';
import {iosDefaultTheme} from './iosDefaultTheme';

type DarkerColors = {
  isDarkerSystemColorsEnabled?: (() => Promise<boolean>) | undefined;
};
const originalDarkerColors = (AccessibilityInfo as unknown as DarkerColors)
  .isDarkerSystemColorsEnabled;
const mounted: ReactTestRenderer[] = [];
function mount(node: React.ReactElement): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  (AccessibilityInfo as unknown as DarkerColors).isDarkerSystemColorsEnabled =
    originalDarkerColors;
  // The platform doubles (the controls package, the symbol view) go back to absent.
  resetPlatformForTesting();
});

/** Every leaf path of a token tree (the token set). */
function paths(tree: unknown, prefix = ''): string[] {
  if (typeof tree !== 'object' || tree === null || Array.isArray(tree)) {
    return [prefix];
  }
  return Object.entries(tree).flatMap(([key, value]) =>
    paths(value, prefix ? `${prefix}.${key}` : key),
  );
}

describe('iOS Default tokens', () => {
  it('has the same token set as every published theme, in light and dark', () => {
    expect(paths(iosDefaultTheme.light).sort()).toEqual(
      paths(neutralTheme.light).sort(),
    );
    expect(paths(iosDefaultTheme.dark).sort()).toEqual(
      paths(neutralTheme.dark).sort(),
    );
  });

  it("resolves to Apple's semantic colours (the iOS 26–27 palette as UIKit resolves it)", () => {
    const light = iosDefaultTheme.light.color;
    const dark = iosDefaultTheme.dark.color;
    expect([
      light.accent,
      light.textPrimary,
      light.textSecondary,
      light.backgroundBody,
      light.backgroundCard,
      light.border,
      light.error,
    ]).toEqual([
      '#0088ffff',
      '#000000ff',
      '#3c3c4399',
      '#f2f2f7ff',
      '#ffffffff',
      '#3c3c431f',
      '#ff383cff',
    ]);
    expect([
      dark.accent,
      dark.textPrimary,
      dark.textSecondary,
      dark.backgroundBody,
      dark.backgroundCard,
      dark.backgroundPopover,
    ]).toEqual([
      '#0091ffff',
      '#ffffffff',
      '#ebebf599',
      '#000000ff',
      '#1c1c1eff',
      '#2c2c2eff',
    ]);
  });

  it("uses the system font and Apple's text styles, with no coarse-pointer growth", () => {
    const font = tokensFor(iosDefaultTheme, 'light', null, 390).font;
    expect(font.family.body[0]).toBe('-apple-system');
    expect([
      font.display1.size,
      font.display2.size,
      font.display2.weight,
      font.heading1.size,
      font.heading3.size,
      font.body.size,
      font.label.size,
      font.supporting.size,
    ]).toEqual([34, 34, 700, 28, 20, 17, 15, 13]);
    expect(font.body.leading).toBeCloseTo(22 / 17, 3);
    expect(iosDefaultTheme.adaptations).toEqual([]);
  });

  it('applies the Increase Contrast layer only while the setting is on', () => {
    expect(tokensFor(iosDefaultTheme, 'light', null, 390).color.accent).toBe(
      '#0088ffff',
    );
    expect(
      tokensFor(iosDefaultTheme, 'light', null, 390, true).color.accent,
    ).toBe('#1e6ef4ff');
    expect(
      tokensFor(iosDefaultTheme, 'dark', null, 390, true).color.accent,
    ).toBe('#5cb8ffff');
    // A theme without the layer is unchanged by the setting.
    expect(tokensFor(neutralTheme, 'light', null, 390, true)).toBe(
      tokensFor(neutralTheme, 'light', null, 390),
    );
  });

  it('keeps separators in the separator colour under Increase Contrast (only the strong role is systemGray)', async () => {
    (AccessibilityInfo as unknown as DarkerColors).isDarkerSystemColorsEnabled =
      () => Promise.resolve(true);
    const borders: Record<string, string> = {};
    function Read({name}: {name: string}) {
      const astryx = useAstryxContextValue().astryx;
      borders[name] = String(astryx.border());
      return null;
    }
    mount(
      <>
        <AstryxProvider theme={iosDefaultTheme} mode="light">
          <Read name="ios" />
        </AstryxProvider>
        <AstryxProvider theme={neutralTheme} mode="light">
          <Read name="neutral" />
        </AstryxProvider>
      </>,
    );
    await act(async () => undefined);
    expect(borders.ios).toBe('#3c3c431f');
    // A theme without its own contrast layer still swaps to its strong border.
    expect(borders.neutral).toBe(neutralTheme.light.color.borderEmphasized);
  });

  it('reads Increase Contrast from the system settings through the provider', async () => {
    // iOS reads Increase Contrast as AccessibilityInfo's darker-system-colours setting.
    (AccessibilityInfo as unknown as DarkerColors).isDarkerSystemColorsEnabled =
      () => Promise.resolve(true);
    let tokens: Tokens | undefined;
    function Read() {
      tokens = useAstryxContextValue().astryx.tokens;
      return null;
    }
    mount(
      <AstryxProvider theme={iosDefaultTheme} mode="light">
        <Read />
      </AstryxProvider>,
    );
    await act(async () => undefined);
    expect(tokens?.color.textSecondary).toBe('#3c3c43cc');
  });
});

describe('iOS Default contrast under Increase Contrast', () => {
  const TEXT: ReadonlyArray<keyof ColorTokens> = [
    'textPrimary',
    'textSecondary',
    'textAccent',
    'textError',
    'textSuccess',
    'textWarning',
  ];
  const SURFACES: ReadonlyArray<keyof ColorTokens> = [
    'backgroundBody',
    'backgroundSurface',
    'backgroundCard',
    'backgroundPopover',
    'backgroundMuted',
  ];

  it("raises every text-on-surface pair to 4.5:1 except Apple's accessible colours on the grouped page", () => {
    const below: Record<string, string> = {};
    for (const mode of ['light', 'dark'] as const) {
      const color = tokensFor(iosDefaultTheme, mode, null, 390, true).color;
      for (const text of TEXT) {
        for (const surface of SURFACES) {
          const ratio = contrastOver(
            color[text],
            composite(color.backgroundBody, color[surface]),
          );
          if (ratio < 4.5) {
            below[`${mode} ${String(text)} on ${String(surface)}`] =
              ratio.toFixed(2);
          }
        }
      }
    }
    // Apple's accessible blue, red, green and orange (Increase Contrast) stay under 4.5:1 on the grouped page, which
    // Increase Contrast darkens to #ebebf0 (~3.8:1), and the accessible red on the elevated dark surface (#363638).
    expect(below).toEqual({
      'dark textError on backgroundPopover': '4.11',
      'light textAccent on backgroundBody': '3.85',
      'light textAccent on backgroundMuted': '3.85',
      'light textError on backgroundBody': '3.83',
      'light textError on backgroundMuted': '3.83',
      'light textSuccess on backgroundBody': '3.82',
      'light textSuccess on backgroundMuted': '3.82',
      'light textWarning on backgroundBody': '3.83',
      'light textWarning on backgroundMuted': '3.83',
    });
  });
});

describe('iOS Default unchecked controls', () => {
  it('draws the unchecked Checkbox and Radio outline at 3:1 or more on its fill and the white rows, light and dark, with Increase Contrast too', () => {
    const below: string[] = [];
    for (const contrast of [false, true]) {
      for (const mode of ['light', 'dark'] as const) {
        const color = tokensFor(
          iosDefaultTheme,
          mode,
          null,
          390,
          contrast,
        ).color;
        for (const surface of [
          'backgroundSurface',
          'backgroundCard',
        ] as const) {
          const ratio = contrastOver(
            color.borderEmphasized,
            composite(color.backgroundBody, color[surface]),
          );
          if (ratio < 3) {
            below.push(
              `${contrast ? 'IC ' : ''}${mode} on ${surface}: ${ratio.toFixed(2)}`,
            );
          }
        }
      }
    }
    expect(below).toEqual([]);
  });

  it("keeps a visible stroke (at least 1 pt) on the box and the circle under the theme's hairline borders", () => {
    expect(iosDefaultTheme.light.size.borderWidth).toBeLessThan(1);
    const stroke = (node: React.ReactElement) => {
      const tree = mount(
        <AstryxProvider theme={iosDefaultTheme} mode="light">
          {node}
        </AstryxProvider>,
      );
      const outlined = tree.root.findAll(
        host =>
          typeof host.type === 'string' &&
          StyleSheet.flatten(host.props.style)?.borderColor ===
            iosDefaultTheme.light.color.borderEmphasized,
      );
      return StyleSheet.flatten(outlined[0]?.props.style)?.borderWidth;
    };
    expect(stroke(<CheckboxIndicator state="unchecked" />)).toBe(1);
    expect(stroke(<RadioIndicator state="unchecked" />)).toBe(1);
  });
});

describe('iOS Default native defaults', () => {
  function inTheme(
    node: React.ReactElement,
    theme = iosDefaultTheme,
    nativePresentation?: 'none',
  ) {
    // The controls package double (Button and TextInput hosts), scripted through the platform's loader.
    createRecordingControls();
    return (
      <AstryxProvider theme={theme} mode="light">
        <AstryxCapabilitiesProvider
          {...(nativePresentation !== undefined ? {nativePresentation} : null)}>
          {node}
        </AstryxCapabilitiesProvider>
      </AstryxProvider>
    );
  }
  const nativeButtons = (tree: ReactTestRenderer) =>
    tree.root.findAll(
      node =>
        (node.type as {displayName?: string}).displayName ===
        RECORDED_NATIVE_BUTTON,
    );

  it('draws controls natively where a host exists; other themes keep the Astryx control', () => {
    expect(nativeButtons(mount(inTheme(<Button label="Save" />)))).toHaveLength(
      1,
    );
    expect(
      nativeButtons(mount(inTheme(<Button label="Save" />, neutralTheme))),
    ).toHaveLength(0);
  });

  it('routes TextInput to the system text field (UITextField) where the host exists', () => {
    const field = (
      theme = iosDefaultTheme,
      presentation: 'native' | undefined = undefined,
    ) =>
      mount(
        inTheme(
          <TextInput
            label="Name"
            value=""
            onChange={() => undefined}
            {...(presentation ? {presentation} : null)}
          />,
          theme,
        ),
      ).root.findAll(
        node =>
          (node.type as {displayName?: string}).displayName ===
          RECORDED_NATIVE_TEXT_INPUT,
      );
    const [native] = field();
    expect(native).toBeDefined();
    // Filled like the theme's drawn field boxes (one field style per form); other themes keep the system's bordered field.
    // iOS Default asks for the system's own fill (`textFieldFill: 'system'`), so no colour is sent.
    expect(native!.props).toMatchObject({
      fieldStyle: 'filled',
      cornerRadius: iosDefaultTheme.light.radius.element,
      insetX: iosDefaultTheme.light.space.s2,
    });
    expect(native!.props.fill).toBeUndefined();
    expect(field(neutralTheme, 'native')[0]!.props.fieldStyle).toBeUndefined();
    // Another theme that fills its fields (no `textFieldFill`) sends its own neutral.
    const filledNeutral = {
      ...neutralTheme,
      native: {textField: 'filled' as const},
    };
    expect(field(filledNeutral, 'native')[0]!.props).toMatchObject({
      fieldStyle: 'filled',
      fill: neutralTheme.light.color.neutral,
      cornerRadius: neutralTheme.light.radius.element,
    });
  });

  it('draws a drawn field box filled, with no outline; a status keeps its coloured border', () => {
    const box = (status?: {type: 'error'; message: string}) => {
      const tree = mount(
        <AstryxProvider theme={iosDefaultTheme} mode="light">
          <TextArea
            label="Notes"
            value=""
            onChange={() => undefined}
            {...(status ? {status} : null)}
          />
        </AstryxProvider>,
      );
      const styled = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          StyleSheet.flatten(node.props.style)?.borderWidth !== undefined,
      );
      return StyleSheet.flatten(styled[0]?.props.style) as {
        backgroundColor?: string;
        borderColor?: string;
      };
    };
    const light = iosDefaultTheme.light.color;
    expect(box()).toMatchObject({
      backgroundColor: light.neutral,
      borderColor: 'transparent',
    });
    expect(box({type: 'error', message: 'Required'}).borderColor).toBe(
      light.borderError,
    );
  });

  it("takes a theme's date-family surface in its per-control map", () => {
    const state = withThemeDefault(DEFAULT_NATIVE_PRESENTATION, {
      DateInput: 'popover',
      Button: 'adaptive-native',
    });
    expect(providerPresentation(state, 'DateInput')).toBe('popover');
    expect(providerPresentation(state, 'Button')).toBe('adaptive-native');
    expect(providerPresentation(state, 'TextInput')).toBeUndefined();
  });

  it("lets the app's provider and the component override the theme's default", () => {
    expect(
      nativeButtons(
        mount(inTheme(<Button label="Save" />, iosDefaultTheme, 'none')),
      ),
    ).toHaveLength(0);
    expect(
      nativeButtons(
        mount(inTheme(<Button label="Save" presentation="default" />)),
      ),
    ).toHaveLength(0);
  });

  it("draws the system switch with UISwitch's own colours; other themes draw the token switch, or tint UISwitch from tokens under the provider's opt-in", () => {
    const render = (
      theme = iosDefaultTheme,
      nativePresentation?: {Switch: 'adaptive-native'} | 'none',
    ) =>
      mount(
        <AstryxProvider theme={theme} mode="light">
          <AstryxCapabilitiesProvider
            {...(nativePresentation !== undefined
              ? {nativePresentation}
              : null)}>
            <Switch
              id="alerts"
              label="Alerts"
              value
              onChange={() => undefined}
            />
          </AstryxCapabilitiesProvider>
        </AstryxProvider>,
      ).root;
    const systemSwitch = (root: ReactTestInstance) =>
      root.findAll(
        node =>
          typeof node.type !== 'string' &&
          typeof node.props.onValueChange === 'function',
      );
    const track = (root: ReactTestInstance) =>
      root.findAll(
        node =>
          typeof node.type === 'string' && node.props.testID === 'alerts-track',
      );
    // iOS Default (native.presentation all): the system switch, untinted (systemGreen on, the system fill off).
    const ios = render();
    expect(systemSwitch(ios)).toHaveLength(1);
    expect(track(ios)).toHaveLength(0);
    expect(
      ios.findByProps({accessibilityRole: 'switch'}).props.onTintColor,
    ).toBeUndefined();
    // The app's provider can still turn it off for a subtree.
    expect(track(render(iosDefaultTheme, 'none'))).toHaveLength(1);
    // Neutral: the token-drawn switch by default; under the provider's opt-in UISwitch tinted from tokens.
    const neutral = render(neutralTheme);
    expect(systemSwitch(neutral)).toHaveLength(0);
    expect(track(neutral)).toHaveLength(1);
    expect(
      render(neutralTheme, {Switch: 'adaptive-native'}).findByProps({
        accessibilityRole: 'switch',
      }).props.onTintColor,
    ).toBe(neutralTheme.light.color.accent);
  });

  it('draws icons as platform symbols where the platform has one', () => {
    const recording = createRecordingPlatform();
    const tree = mount(
      <AstryxProvider theme={iosDefaultTheme} mode="light">
        <recording.Provider>
          <Icon icon="close" />
        </recording.Provider>
      </AstryxProvider>,
    );
    expect(
      tree.root.findAll(
        node =>
          (node.type as {displayName?: string}).displayName === RECORDED_SYMBOL,
      ),
    ).toHaveLength(1);
  });
});

describe('iOS Default is offered on iOS only', () => {
  it('is listed for iOS and left out on Android', () => {
    const entry = ALL_ASTRYX_THEMES.find(
      candidate => candidate.name === 'iosDefault',
    );
    // Jest runs as iOS: the running platform's list includes it.
    expect(ASTRYX_THEMES).toContain(entry);
    expect(entry?.label).toBe('iOS Default');
    expect(entry?.platforms).toEqual(['ios']);
    expect(isThemeOffered(entry!, 'ios')).toBe(true);
    expect(isThemeOffered(entry!, 'android')).toBe(false);
    expect(offeredThemes('ios').map(candidate => candidate.name)).toContain(
      'iosDefault',
    );
    expect(
      offeredThemes('android').map(candidate => candidate.name),
    ).not.toContain('iosDefault');
    expect(offeredThemes('android')).toHaveLength(ALL_ASTRYX_THEMES.length - 1);
  });

  it('a stored or linked name resolves to Neutral where it is not offered', () => {
    expect(offeredTheme('iosDefault', 'android')).toBe('neutral');
    expect(offeredTheme('iosDefault', 'ios')).toBe('iosDefault');
    expect(offeredTheme('matcha', 'android')).toBe('matcha');
    expect(offeredTheme('nope', 'ios')).toBe('neutral');
  });
});
