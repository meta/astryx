// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native control presentation seam (src/platform/presentation): `presentation` resolution (core's vocabulary:
 * `default` / `native` / `adaptive-native`, and core's other date-input surfaces as the component's own) against the
 * provider's `nativePresentation` default and the platform's controls package (scripted through the platform's
 * loader); nesting; the provider's platform switch; the fallback to default and its one development warning per
 * control (`native` only). Render-model facts; the native controls are the platform package's.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingControls,
  restoreControlsPackage,
  scriptControlsPackage,
  type RecordingControls,
} from '../../../test/nativeControls';
import {AstryxCapabilitiesProvider} from '../capabilities/context';
import {nativeControl} from '../hosts/controls';
import type {
  NativeControlName,
  NativePresentationPreference,
  SeamPresentation,
} from './controls';
import {
  DEFAULT_NATIVE_PRESENTATION,
  mergeNativePresentation,
  providerPresentation,
} from './state';
import {
  resetPresentationWarnings,
  resolvePresentation,
  useNativeControl,
  useNativePresentationStatus,
  usePresentation,
} from './usePresentation';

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
  restoreControlsPackage();
  jest.restoreAllMocks();
  resetPresentationWarnings();
});

function Probe({
  control,
  presentation,
  componentDefault,
  onValue,
}: {
  control: NativeControlName;
  presentation?: SeamPresentation;
  componentDefault?: SeamPresentation;
  onValue: (value: string) => void;
}) {
  onValue(usePresentation(control, presentation, componentDefault));
  return null;
}

/** Resolves `control` under nested providers; `platform: false` is the outermost provider's `isPlatformEnabled={false}`. */
function resolveIn(
  control: NativeControlName,
  presentation: SeamPresentation | undefined,
  platform: boolean,
  ...preferences: Array<NativePresentationPreference | undefined>
): string {
  let value = '';
  const probe = (
    <Probe
      control={control}
      {...(presentation !== undefined ? {presentation} : null)}
      onValue={next => (value = next)}
    />
  );
  const tree = preferences.reduceRight<React.ReactElement>(
    (child, preference) => (
      <AstryxCapabilitiesProvider
        {...(preference !== undefined
          ? {nativePresentation: preference}
          : null)}>
        {child}
      </AstryxCapabilitiesProvider>
    ),
    probe,
  );
  mount(
    <AstryxCapabilitiesProvider isPlatformEnabled={platform}>
      {tree}
    </AstryxCapabilitiesProvider>,
  );
  return value;
}

describe('state', () => {
  it('merges nested preferences: all/none set every control, maps add, a child entry wins', () => {
    expect(
      providerPresentation(DEFAULT_NATIVE_PRESENTATION, 'Button'),
    ).toBeUndefined();
    const all = mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, 'all');
    expect(providerPresentation(all, 'Slider')).toBe('adaptive-native');
    const allButButton = mergeNativePresentation(all, {Button: 'default'});
    expect(providerPresentation(allButButton, 'Button')).toBe('default');
    expect(providerPresentation(allButButton, 'TextInput')).toBe(
      'adaptive-native',
    );
    const named = mergeNativePresentation(
      mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, {Button: 'native'}),
      {TextInput: 'adaptive-native'},
    );
    expect(providerPresentation(named, 'Button')).toBe('native');
    expect(providerPresentation(named, 'TextInput')).toBe('adaptive-native');
    expect(providerPresentation(named, 'Switch')).toBeUndefined();
    expect(
      providerPresentation(mergeNativePresentation(named, 'none'), 'Button'),
    ).toBe('default');
    expect(mergeNativePresentation(named, undefined)).toBe(named);
  });
});

describe('resolvePresentation', () => {
  let controls: RecordingControls;
  beforeEach(() => {
    controls = createRecordingControls();
  });

  it('default, an omitted value and core surfaces resolve to the component default', () => {
    const all = mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, 'all');
    expect(resolvePresentation('Button', 'default', all).presentation).toBe(
      'default',
    );
    expect(
      resolvePresentation('Button', undefined, DEFAULT_NATIVE_PRESENTATION),
    ).toEqual({
      presentation: 'default',
      effective: 'default',
      wantsNative: false,
      fallback: 'none',
      warns: false,
    });
    for (const surface of [
      'popover',
      'bottom-sheet',
      'adaptive-bottom-sheet',
      'text-input',
    ] as const) {
      expect(resolvePresentation('Button', surface, all).presentation).toBe(
        'default',
      );
    }
  });

  it('native and adaptive-native are native where the platform has a host for the control', () => {
    expect(
      resolvePresentation('Button', 'native', DEFAULT_NATIVE_PRESENTATION),
    ).toEqual({
      presentation: 'native',
      effective: 'native',
      wantsNative: true,
      fallback: 'none',
      warns: false,
    });
    expect(
      resolvePresentation(
        'Button',
        'adaptive-native',
        DEFAULT_NATIVE_PRESENTATION,
      ).presentation,
    ).toBe('native');
    const named = mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, {
      TextInput: 'adaptive-native',
    });
    expect(
      resolvePresentation('TextInput', undefined, named).presentation,
    ).toBe('native');
    expect(resolvePresentation('Button', undefined, named).presentation).toBe(
      'default',
    );
  });

  it('the prop wins over the provider, the provider over the component default, none over both', () => {
    const named = mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, {
      Button: 'native',
    });
    expect(resolvePresentation('Button', 'default', named).presentation).toBe(
      'default',
    );
    expect(
      resolvePresentation('TextInput', undefined, DEFAULT_NATIVE_PRESENTATION, {
        componentDefault: 'adaptive-native',
      }).presentation,
    ).toBe('native');
    const none = mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, 'none');
    expect(
      resolvePresentation('TextInput', undefined, none, {
        componentDefault: 'adaptive-native',
      }).presentation,
    ).toBe('default');
  });

  it('falls back to default with the platform off, without the package, or without a host for the control; only native warns', () => {
    expect(
      resolvePresentation('Button', 'native', DEFAULT_NATIVE_PRESENTATION, {
        isPlatformEnabled: false,
      }),
    ).toEqual({
      presentation: 'default',
      effective: 'native',
      wantsNative: true,
      fallback: 'off',
      warns: true,
    });
    expect(
      resolvePresentation(
        'Button',
        'adaptive-native',
        DEFAULT_NATIVE_PRESENTATION,
        {isPlatformEnabled: false},
      ),
    ).toEqual({
      presentation: 'default',
      effective: 'adaptive-native',
      wantsNative: true,
      fallback: 'off',
      warns: false,
    });
    controls.state.available = false;
    expect(
      resolvePresentation('Button', 'native', DEFAULT_NATIVE_PRESENTATION)
        .fallback,
    ).toBe('unavailable');
    controls.state.available = true;
    const all = mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, 'all');
    expect(resolvePresentation('Slider', undefined, all)).toEqual({
      presentation: 'default',
      effective: 'adaptive-native',
      wantsNative: true,
      fallback: 'unavailable',
      warns: false,
    });
    const named = mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, {
      Slider: 'native',
    });
    expect(resolvePresentation('Slider', undefined, named).warns).toBe(true);
    restoreControlsPackage();
    // Without the controls package installed (the real loader, which finds no native view in Jest) nothing is native.
    expect(
      resolvePresentation('Button', 'native', DEFAULT_NATIVE_PRESENTATION),
    ).toEqual({
      presentation: 'default',
      effective: 'native',
      wantsNative: true,
      fallback: 'unavailable',
      warns: true,
    });
  });

  it('a throwing probe counts as unavailable', () => {
    scriptControlsPackage({
      isNativeButtonAvailable: () => {
        throw new Error('boom');
      },
    });
    expect(
      resolvePresentation('Button', 'native', DEFAULT_NATIVE_PRESENTATION)
        .presentation,
    ).toBe('default');
  });
});

describe('usePresentation', () => {
  it('reads the provider default and nesting', () => {
    createRecordingControls();
    expect(resolveIn('Button', undefined, true)).toBe('default');
    expect(
      resolveIn('Button', undefined, true, {Button: 'adaptive-native'}),
    ).toBe('native');
    expect(resolveIn('Button', undefined, true, 'all')).toBe('native');
    expect(resolveIn('Button', undefined, true, 'all', 'none')).toBe('default');
    expect(
      resolveIn('Button', undefined, true, 'all', {Button: 'default'}),
    ).toBe('default');
    expect(
      resolveIn('TextInput', undefined, true, 'all', {Button: 'default'}),
    ).toBe('native');
    expect(resolveIn('Button', 'default', true, 'all')).toBe('default');
    expect(resolveIn('Button', 'native', true, 'none')).toBe('native');
    // The provider's platform switch sends every control back to its default (adaptive-native: silently).
    expect(resolveIn('Button', 'adaptive-native', false, 'all')).toBe(
      'default',
    );
  });

  it('warns once per control in development when native cannot be met, never for adaptive-native', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(resolveIn('Button', 'native', false)).toBe('default');
    expect(resolveIn('Button', 'native', false)).toBe('default');
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(
      /Button asked for presentation 'native'.*the platform is off.*showing the default Astryx Button/,
    );
    expect(resolveIn('TextInput', undefined, true, {TextInput: 'native'})).toBe(
      'default',
    );
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[1]?.[0])).toMatch(
      /TextInput asked for presentation 'native'.*no native host/,
    );
    createRecordingControls();
    // Switch's host is React Native's own Switch (no controls package): an opt-in always meets it, silently.
    expect(resolveIn('Switch', undefined, true, 'all')).toBe('native');
    expect(resolveIn('Switch', undefined, true)).toBe('default');
    expect(resolveIn('Switch', 'adaptive-native', false)).toBe('default');
    expect(resolveIn('Slider', 'adaptive-native', true)).toBe('default');
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('useNativeControl hands out the library component over the platform control; status rows report the provider value and availability', () => {
    createRecordingControls(['Button']);
    let component: unknown = 'unset';
    let rows: ReturnType<typeof useNativePresentationStatus> = [];
    function Read() {
      component = useNativeControl('Button');
      rows = useNativePresentationStatus();
      return null;
    }
    mount(
      <AstryxCapabilitiesProvider nativePresentation={{Button: 'native'}}>
        <Read />
      </AstryxCapabilitiesProvider>,
    );
    expect(component).toBe(nativeControl('Button'));
    expect(component).not.toBeNull();
    expect(rows.find(row => row.control === 'Button')).toEqual({
      control: 'Button',
      provider: 'native',
      available: true,
    });
    expect(rows.find(row => row.control === 'TextInput')).toEqual({
      control: 'TextInput',
      provider: undefined,
      available: false,
    });
    mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={false}>
        <Read />
      </AstryxCapabilitiesProvider>,
    );
    expect(component).toBeNull();
    expect(rows.find(row => row.control === 'Button')).toEqual({
      control: 'Button',
      provider: undefined,
      available: false,
    });
    // Without the controls package (the real loader, which finds no native view in Jest) there is no component either.
    restoreControlsPackage();
    mount(<Read />);
    expect(component).toBeNull();
  });
});
