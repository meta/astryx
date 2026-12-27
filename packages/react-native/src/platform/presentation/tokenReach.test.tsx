// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The theme adapters' token-reach warning (src/platform/presentation/tokenReach.ts over the platform's map): each
 * control the seam draws natively — Button, TextInput, DateInput, TimeInput, DateTimeInput, DateRangeInput — says once,
 * in development, which provider override (a `tokens` path, a `components` rule property) cannot reach the system
 * control, naming the control, the token and the reachable set; an override that reaches warns nothing, a theme's own
 * component rules warn nothing, and the default (drawn) control checks nothing. Asserted through the platform's
 * `/testing` seam (`tokenReachWarnings()`), not the console. Render-model facts over the recording controls package.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  resetPlatformForTesting,
  tokenReachWarnings,
} from '../../../platform/src/testing/index';
import {
  createRecordingControls,
  RECORDED_NATIVE_BUTTON,
  restoreControlsPackage,
} from '../../../test/nativeControls';
import {Button} from '../../Button/Button';
import {DateInput} from '../../DateInput/DateInput';
import {DateRangeInput} from '../../DateRangeInput/DateRangeInput';
import {DateTimeInput} from '../../DateTimeInput/DateTimeInput';
import {TextInput} from '../../TextInput/TextInput';
import {TimeInput} from '../../TimeInput/TimeInput';
import {AstryxProvider, tokenOverridePaths} from '../../theme/AstryxProvider';
import type {ThemeComponentOverrides} from '../../theme/componentOverrideTypes';
import {neutralTheme} from '../../theme/generated/neutralTheme';
import {iosDefaultTheme} from '../../themes/iosDefault/iosDefaultTheme';
import type {ThemeTokenOverrides} from '../../theme/tokenOverrides';
import {AstryxCapabilitiesProvider} from '../capabilities/context';
import type {NativePresentationPreference} from './controls';
import {componentOverridePaths, overrideCandidates} from './tokenReach';
import {resetPresentationWarnings} from './usePresentation';

const mounted: ReactTestRenderer[] = [];
let warn: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  createRecordingControls([
    'Button',
    'TextInput',
    'DateInput',
    'TimeInput',
    'DateTimeInput',
    'DateRangeInput',
  ]);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  restoreControlsPackage();
  resetPresentationWarnings();
  resetPlatformForTesting();
  jest.restoreAllMocks();
});

interface MountOptions {
  readonly tokens?: ThemeTokenOverrides;
  readonly components?: ThemeComponentOverrides;
  readonly nativePresentation?: NativePresentationPreference;
  readonly theme?: typeof neutralTheme;
}

function mount(
  node: React.ReactElement,
  {
    tokens,
    components,
    nativePresentation = 'all',
    theme = neutralTheme,
  }: MountOptions = {},
): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <AstryxProvider
        theme={theme}
        mode="light"
        {...(tokens !== undefined ? {tokens} : null)}
        {...(components !== undefined ? {components} : null)}>
        <AstryxCapabilitiesProvider nativePresentation={nativePresentation}>
          {node}
        </AstryxCapabilitiesProvider>
      </AstryxProvider>,
    );
  });
  mounted.push(tree);
  return tree;
}

const CUSTOM_FONT: ThemeTokenOverrides = {
  light: {font: {family: {body: ['Custom Sans']}}},
};
const noop = () => undefined;

/** The (control, token) pairs warned so far, in order. */
const warned = () =>
  tokenReachWarnings().map(entry => [
    entry.component,
    entry.control,
    entry.token,
  ]);

describe('a test per control: a custom font (a tokens override) cannot reach the system control', () => {
  it('Button', () => {
    mount(<Button label="Save" presentation="native" />, {tokens: CUSTOM_FONT});
    expect(warned()).toEqual([['Button', 'NativeButton', 'font.family.body']]);
    expect(tokenReachWarnings()[0]?.reachable).toEqual([
      'mode',
      'color.accent',
      'color.onAccent',
      'radius.element',
    ]);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'Button (NativeButton, native on iOS): the theme override "font.family.body" cannot reach the system control',
    );
  });

  it('TextInput', () => {
    mount(
      <TextInput label="Name" value="" onChange={noop} presentation="native" />,
      {tokens: CUSTOM_FONT},
    );
    expect(warned()).toEqual([
      ['TextInput', 'NativeTextField', 'font.family.body'],
    ]);
    expect(tokenReachWarnings()[0]?.reachable).toContain('color.neutral');
  });

  it('DateInput', () => {
    mount(
      <DateInput
        label="Due"
        value="2026-03-21"
        onChange={noop}
        presentation="native"
      />,
      {tokens: CUSTOM_FONT},
    );
    expect(warned()).toEqual([
      ['DateInput', 'DatePickerView', 'font.family.body'],
    ]);
    expect(tokenReachWarnings()[0]?.reachable).toEqual([
      'mode',
      'color.accent',
    ]);
  });

  it('TimeInput', () => {
    mount(
      <TimeInput
        label="At"
        value="08:00"
        onChange={noop}
        presentation="native"
      />,
      {tokens: CUSTOM_FONT},
    );
    expect(warned()).toEqual([
      ['TimeInput', 'DatePickerView', 'font.family.body'],
    ]);
  });

  it('DateTimeInput', () => {
    mount(
      <DateTimeInput
        label="Starts"
        value="2026-03-21T08:00"
        onChange={noop}
        presentation="native"
      />,
      {tokens: CUSTOM_FONT},
    );
    expect(warned()).toEqual([
      ['DateTimeInput', 'DatePickerView', 'font.family.body'],
    ]);
  });

  it('DateRangeInput', () => {
    mount(
      <DateRangeInput
        label="Stay"
        value={{start: '2026-03-10', end: '2026-03-14'}}
        onChange={noop}
        presentation="native"
      />,
      {tokens: CUSTOM_FONT},
    );
    expect(warned()).toEqual([
      ['DateRangeInput', 'DatePickerView', 'font.family.body'],
    ]);
  });
});

describe('what warns nothing', () => {
  it('an override that reaches: the element radius on the Button and the field', () => {
    mount(
      <>
        <Button label="Save" presentation="native" />
        <TextInput
          label="Name"
          value=""
          onChange={noop}
          presentation="native"
        />
      </>,
      {tokens: {light: {radius: {element: 4}}, dark: {radius: {element: 4}}}},
    );
    expect(tokenReachWarnings()).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it("a token the control has nothing to do with (another control's ink, the page fill): no warning", () => {
    mount(
      <>
        <Button label="Save" presentation="native" />
        <TextInput
          label="Name"
          value=""
          onChange={noop}
          presentation="native"
        />
      </>,
      {
        tokens: {
          light: {color: {onAccent: '#000000', backgroundBody: '#fafafa'}},
        },
      },
    );
    expect(tokenReachWarnings()).toEqual([]);
  });

  it('a token the row lists as unreachable for one control and reached by another warns for the one only', () => {
    mount(
      <>
        <Button label="Save" presentation="native" />
        <TextInput
          label="Name"
          value=""
          onChange={noop}
          presentation="native"
        />
      </>,
      // The error colour: the Android button's destructive tint, never the iOS button's (systemRed); the field's status border on both.
      {tokens: {light: {color: {error: '#aa0000'}}}},
    );
    expect(warned()).toEqual([['Button', 'NativeButton', 'color.error']]);
  });

  it('the default (drawn) control: nothing is checked', () => {
    mount(<Button label="Save" presentation="default" />, {
      tokens: CUSTOM_FONT,
      nativePresentation: 'none',
    });
    mount(
      <TextInput
        label="Name"
        value=""
        onChange={noop}
        presentation="default"
      />,
      {tokens: CUSTOM_FONT, nativePresentation: 'none'},
    );
    expect(tokenReachWarnings()).toEqual([]);
  });

  it("a theme's own component rules (iOS Default's continuous corners and filled boxes)", () => {
    mount(
      <>
        <Button label="Save" presentation="native" />
        <TextInput
          label="Name"
          value=""
          onChange={noop}
          presentation="native"
        />
      </>,
      {theme: iosDefaultTheme},
    );
    expect(tokenReachWarnings()).toEqual([]);
  });
});

describe("the provider's component rules", () => {
  it('name each property, with the token a $ value references, once per control', () => {
    const components: ThemeComponentOverrides = {
      Button: [
        {
          when: {},
          root: {borderRadius: '$radius.full'},
          text: {fontFamily: ['Custom Sans']},
        },
        {
          when: {variant: 'primary'},
          root: {borderRadius: '$radius.full'},
          icon: {color: '$color.iconAccent'},
        },
      ],
    };
    mount(<Button label="Save" presentation="native" />, {components});
    expect(warned()).toEqual([
      [
        'Button',
        'NativeButton',
        'components.Button.root.borderRadius ($radius.full)',
      ],
      ['Button', 'NativeButton', 'components.Button.text.fontFamily'],
      [
        'Button',
        'NativeButton',
        'components.Button.icon.color ($color.iconAccent)',
      ],
    ]);
    // A second native button of the same kind says nothing new.
    mount(<Button label="Again" presentation="native" />, {components});
    expect(tokenReachWarnings()).toHaveLength(3);
  });

  it('are listed by componentOverridePaths; overrideCandidates puts the token paths first', () => {
    const rules: ThemeComponentOverrides['TextInput'] = [
      {
        when: {},
        root: {backgroundColor: 'transparent', borderColor: '$color.border'},
        scope: {'color.textPrimary': '$color.textSecondary'},
      },
    ];
    expect(componentOverridePaths('TextInput', rules)).toEqual([
      'components.TextInput.root.backgroundColor',
      'components.TextInput.root.borderColor ($color.border)',
      'components.TextInput.scope.color.textPrimary',
    ]);
    expect(componentOverridePaths('TextInput', undefined)).toEqual([]);
    expect(overrideCandidates('TextInput', ['color.accent'], rules)[0]).toBe(
      'color.accent',
    );
  });
});

describe("the button's corners (the theme's native.buttonShape → the host's cornerStyle)", () => {
  const hostCornerStyle = (tree: ReactTestRenderer) =>
    tree.root.findAll(
      node =>
        (node.type as {displayName?: string}).displayName ===
        RECORDED_NATIVE_BUTTON,
    )[0]?.props.cornerStyle as string | undefined;

  it('a published theme takes its element radius; iOS Default keeps the system shape', () => {
    expect(
      hostCornerStyle(mount(<Button label="Save" presentation="native" />)),
    ).toBe('theme');
    expect(
      hostCornerStyle(
        mount(<Button label="Save" presentation="native" />, {
          theme: iosDefaultTheme,
        }),
      ),
    ).toBe('system');
  });
});

describe('the token paths a tokens override touches', () => {
  it('are the leaf paths of both sides, sorted, each once', () => {
    expect(tokenOverridePaths(undefined)).toEqual([]);
    expect(
      tokenOverridePaths({
        light: {color: {accent: '#336699', onAccent: '#ffffff'}},
        dark: {color: {accent: '#99ccff'}, radius: {element: 4}},
      }),
    ).toEqual(['color.accent', 'color.onAccent', 'radius.element']);
    expect(tokenOverridePaths(CUSTOM_FONT)).toEqual(['font.family.body']);
  });

  it('accumulate across nested providers', () => {
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <AstryxProvider
          theme={neutralTheme}
          mode="light"
          tokens={{light: {radius: {element: 2}}}}>
          <AstryxProvider tokens={CUSTOM_FONT}>
            <AstryxCapabilitiesProvider nativePresentation="all">
              <DateInput
                label="Due"
                value="2026-03-21"
                onChange={noop}
                presentation="native"
              />
            </AstryxCapabilitiesProvider>
          </AstryxProvider>
        </AstryxProvider>,
      );
    });
    mounted.push(tree);
    expect(warned()).toEqual([
      ['DateInput', 'DatePickerView', 'radius.element'],
      ['DateInput', 'DatePickerView', 'font.family.body'],
    ]);
  });
});
