// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's platform preferences and hooks (src/platform/capabilities): the provider (nesting, `isHapticsEnabled={false}`,
 * `isPlatformEnabled={false}`, the deprecated `capabilities` prop), the haptic moment table, haptics through the
 * platform's `AstryxHaptics`, Symbols fallback to the theme's masks, Material paint resolution, the clipboard behind
 * CodeBlock and Timestamp, the file picker, web sign-in, the web view's feature probes and the platform status. The
 * platform's modules and views are scripted through its `/testing` (test/capabilities, test/fakeWeb); render-model
 * facts, native behaviour is the platform package's and the simulator's.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  AstryxClipboard,
  AstryxFilePicker,
  AstryxHaptics,
  AstryxPlatform,
} from '../../../platform/src/index';
import {
  mockPlatform,
  resetPlatformForTesting,
} from '../../../platform/src/testing/index';
import type {PlatformNative} from '../../../platform/src/testing/index';
import {
  createRecordingPlatform,
  RECORDED_MATERIAL,
  RECORDED_SYMBOL,
  type RecordingPlatform,
} from '../../../test/capabilities';
import {fakeAccessibilityInfo} from '../../../test/fakeAccessibilityInfo';
import {fakeWeb} from '../../../test/fakeWeb';
import {themedElement} from '../../../test/render';
import {
  findByTestID,
  iconGlyphs,
  press,
  queryByTestID,
} from '../../../test/tree';
import {CodeBlock} from '../../CodeBlock/CodeBlock';
import {Icon} from '../../Icon/Icon';
import {IconButton} from '../../IconButton/IconButton';
import {BUILTIN_ICON_NAMES} from '../../icons/registry';
import {Timestamp} from '../../Timestamp/Timestamp';
import {Toast} from '../../Toast/Toast';
import {Tooltip} from '../../Tooltip/Tooltip';
import {createHaptics, useHaptics, type Haptics} from '../haptics';
import {
  AstryxCapabilitiesProvider,
  resetCapabilitiesWarning,
  useCapabilities,
} from './context';
import {androidHapticChain, hapticEvent, hapticKindFor} from './hapticMap';
import {
  MaterialGroup,
  MaterialSurface,
  useSurfaceMaterial,
  type SurfacePaint,
} from './MaterialSurface';
import {
  MATERIAL_TRANSLUCENT_ALPHA,
  translucentFill,
} from './MaterialSurface.styles';
import {PlatformSymbol} from './PlatformSymbol';
import {usePlatformStatus, useCapabilityStatus} from './status';
import {SYMBOL_NAMES} from './symbolNames';
import {PLATFORM_STATUS_NAMES, type SurfaceMaterial} from './types';
import {useAuthSession, type AuthSession} from './useAuthSession';
import {
  resetClipboardWarning,
  useClipboard,
  type Clipboard,
} from './useClipboard';
import {
  COPY_CONFIRMATION_MS,
  resetCopyWarning,
  useCopy,
  type CopyAction,
} from './useCopy';
import {useFilePicker, type FilePicker} from './useFilePicker';
import {useWebViewSupports} from './useWebView';

const mounted: ReactTestRenderer[] = [];
function mount(
  node: React.ReactElement,
  options: Parameters<typeof themedElement>[1] = {},
): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(themedElement(node, options));
  });
  mounted.push(tree);
  return tree;
}
let recording: RecordingPlatform | null = null;
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  recording?.restore();
  recording = null;
  resetPlatformForTesting();
  jest.restoreAllMocks();
  resetClipboardWarning();
  resetCopyWarning();
  resetCapabilitiesWarning();
});

function HapticsProbe({onValue}: {onValue: (haptics: Haptics) => void}) {
  onValue(useHaptics());
  return null;
}

const symbolViews = (tree: ReactTestRenderer) =>
  tree.root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName === RECORDED_SYMBOL,
  );

describe('without the platform (Jest: every module absent, every view unregistered)', () => {
  it('useHaptics is disabled and every moment is a no-op; createHaptics outside React the same', () => {
    let haptics!: Haptics;
    mount(<HapticsProbe onValue={value => (haptics = value)} />);
    expect(haptics.enabled).toBe(false);
    expect(() => {
      haptics.select();
      haptics.outcome('error');
      haptics.prepare('edge');
    }).not.toThrow();
    const outside = createHaptics();
    expect(outside.enabled).toBe(false);
    expect(() => outside.impact('heavy')).not.toThrow();
  });

  it('the clipboard is unavailable: a copy answers the platform’s no-module and warns once per session in development; so does a read', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    let clipboard!: Clipboard;
    function Probe() {
      clipboard = useClipboard();
      return null;
    }
    mount(<Probe />);
    expect(clipboard.isAvailable).toBe(false);
    await expect(clipboard.write({text: 'a'})).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
    await act(async () => {
      await clipboard.write({text: 'b'});
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(
      /clipboard is not available/,
    );
    await expect(clipboard.getString()).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
  });

  it('with the module, write and getString resolve the platform’s results (a value, or the reason it refused); the deprecated setString writes too', async () => {
    recording = createRecordingPlatform();
    let clipboard!: Clipboard;
    function Probe() {
      clipboard = useClipboard();
      return null;
    }
    mount(
      <recording.Provider>
        <Probe />
      </recording.Provider>,
    );
    await expect(clipboard.write({text: 'hello'})).resolves.toEqual({ok: true});
    await expect(clipboard.getString()).resolves.toEqual({
      ok: true,
      value: 'hello',
    });
    await expect(clipboard.setString('older')).resolves.toEqual({ok: true});
    expect(recording.copied).toEqual(['hello', 'older']);
    // A Preview project's refused read: the module rejects with code `not-allowed`; the hook hands the platform's result on.
    jest.spyOn(AstryxClipboard, 'getString').mockResolvedValue({
      ok: false,
      reason: 'not-allowed',
      message: 'Declined',
    });
    await expect(clipboard.getString()).resolves.toEqual({
      ok: false,
      reason: 'not-allowed',
      message: 'Declined',
    });
  });

  it('the platform status reports every object and view unavailable, enabled by the preferences', () => {
    let status: ReturnType<typeof usePlatformStatus> | undefined;
    function Probe() {
      status = usePlatformStatus();
      return null;
    }
    mount(<Probe />);
    expect(Object.keys(status!).sort()).toEqual(
      [...PLATFORM_STATUS_NAMES].sort(),
    );
    for (const name of PLATFORM_STATUS_NAMES)
      expect(status![name]).toEqual({
        available: false,
        version: null,
        linkState: 'no-module',
        enabled: name !== 'symbols' && name !== 'material' && name !== 'glass',
      });
  });
});

describe('the haptic moment table', () => {
  it('maps the seven moments to the platform kinds (research §4.1)', () => {
    expect(hapticKindFor({moment: 'select'})).toBe('selection');
    expect(hapticKindFor({moment: 'toggle', on: true})).toBe('impactLight');
    expect(hapticKindFor({moment: 'edge'})).toBe('impactMedium');
    expect(hapticKindFor({moment: 'threshold', armed: true})).toBe(
      'impactLight',
    );
    expect(hapticKindFor({moment: 'threshold', armed: false})).toBe(
      'impactRigid',
    );
    expect(hapticKindFor({moment: 'commit'})).toBe('impactMedium');
    expect(hapticKindFor({moment: 'outcome', outcome: 'success'})).toBe(
      'notificationSuccess',
    );
    expect(hapticKindFor({moment: 'outcome', outcome: 'warning'})).toBe(
      'notificationWarning',
    );
    expect(hapticKindFor({moment: 'outcome', outcome: 'error'})).toBe(
      'notificationError',
    );
    expect(hapticKindFor({moment: 'open'})).toBe('impactMedium');
  });

  it('Android chains prefer the API 30/34 constants and fall back (none for success below API 30)', () => {
    const names = (request: Parameters<typeof hapticEvent>[0]) =>
      androidHapticChain(hapticEvent(request)).map(
        c => `${c.name}@${c.minApi}`,
      );
    expect(names({moment: 'select'})).toEqual([
      'SEGMENT_TICK@34',
      'CLOCK_TICK@21',
    ]);
    expect(names({moment: 'toggle', on: false})).toEqual([
      'TOGGLE_OFF@34',
      'CONTEXT_CLICK@23',
    ]);
    expect(names({moment: 'threshold', armed: false})).toEqual([
      'GESTURE_THRESHOLD_DEACTIVATE@34',
      'CLOCK_TICK@21',
    ]);
    expect(names({moment: 'commit'})).toEqual(['CONFIRM@30', 'VIRTUAL_KEY@5']);
    expect(names({moment: 'outcome', outcome: 'success'})).toEqual([
      'CONFIRM@30',
    ]);
    expect(names({moment: 'outcome', outcome: 'error'})).toEqual([
      'REJECT@30',
      'LONG_PRESS@3',
    ]);
    expect(names({moment: 'open'})).toEqual(['LONG_PRESS@3']);
    expect(androidHapticChain({kind: 'impactHeavy'}).map(c => c.name)).toEqual([
      'LONG_PRESS',
    ]);
  });
});

describe('haptics through AstryxHaptics', () => {
  it('plays moments with the resolved kind and the Android chain, reports each event to onHaptic, warms the kind on prepare', () => {
    recording = createRecordingPlatform();
    const play = jest.spyOn(AstryxHaptics, 'play');
    let haptics!: Haptics;
    mount(
      <recording.Provider>
        <HapticsProbe onValue={value => (haptics = value)} />
      </recording.Provider>,
    );
    expect(haptics.enabled).toBe(true);
    haptics.toggle(false);
    haptics.outcome('warning');
    haptics.prepare('threshold');
    haptics.impact('heavy');
    expect(recording.played).toEqual([
      {moment: 'toggle', on: false, kind: 'impactLight'},
      {moment: 'outcome', outcome: 'warning', kind: 'notificationWarning'},
      {kind: 'impactHeavy'},
    ]);
    expect(play.mock.calls).toEqual([
      ['impactLight', {android: ['TOGGLE_OFF', 'CONTEXT_CLICK']}],
      ['notificationWarning', {android: ['REJECT']}],
      ['impactHeavy', {android: ['LONG_PRESS']}],
    ]);
    expect(recording.prepared).toEqual(['impactLight']);
  });

  it('isHapticsEnabled={false} (and the deprecated haptics={false}) turns every moment off, also when nested under a provider that has them on; so does isPlatformEnabled={false}', () => {
    recording = createRecordingPlatform();
    let haptics!: Haptics;
    mount(
      <recording.Provider>
        <AstryxCapabilitiesProvider isHapticsEnabled={false}>
          <HapticsProbe onValue={value => (haptics = value)} />
        </AstryxCapabilitiesProvider>
      </recording.Provider>,
    );
    expect(haptics.enabled).toBe(false);
    haptics.select();
    haptics.prepare('edge');
    expect(recording.played).toEqual([]);
    expect(recording.prepared).toEqual([]);
    // The deprecated name is the same switch (one build).
    mount(
      <recording.Provider>
        <AstryxCapabilitiesProvider haptics={false}>
          <HapticsProbe onValue={value => (haptics = value)} />
        </AstryxCapabilitiesProvider>
      </recording.Provider>,
    );
    expect(haptics.enabled).toBe(false);
    mount(
      <recording.Provider isPlatformEnabled={false}>
        <HapticsProbe onValue={value => (haptics = value)} />
      </recording.Provider>,
    );
    expect(haptics.enabled).toBe(false);
    haptics.commit();
    expect(recording.played).toEqual([]);
  });

  it('an unavailable module is never called; a module that throws does not break the caller', () => {
    recording = createRecordingPlatform();
    recording.available.haptics = false;
    let haptics!: Haptics;
    mount(
      <recording.Provider>
        <HapticsProbe onValue={value => (haptics = value)} />
      </recording.Provider>,
    );
    expect(haptics.enabled).toBe(false);
    haptics.select();
    expect(recording.played).toEqual([]);
    recording.available.haptics = true;
    jest.spyOn(AstryxHaptics, 'play').mockImplementation(() => {
      throw new Error('boom');
    });
    const throwing = createHaptics();
    expect(throwing.enabled).toBe(true);
    expect(() => throwing.select()).not.toThrow();
  });
});

describe('AstryxCapabilitiesProvider', () => {
  it('isPlatformEnabled={false} sends every component to its fallback: no haptics, mask icons, no clipboard', async () => {
    const platform = createRecordingPlatform();
    recording = platform;
    let haptics!: Haptics;
    let clipboard!: Clipboard;
    function Probe() {
      haptics = useHaptics();
      clipboard = useClipboard();
      return null;
    }
    const app = (isPlatformEnabled: boolean) => (
      <platform.Provider
        isPlatformEnabled={isPlatformEnabled}
        iconSource="platform">
        <Probe />
        <Icon icon="close" id="i" />
      </platform.Provider>
    );
    const tree = mount(app(true));
    haptics.commit();
    await act(async () => {
      await clipboard.write({text: 'one'});
    });
    expect(symbolViews(tree)).toHaveLength(1);
    act(() => tree.update(themedElement(app(false))));
    haptics.commit();
    // A copy with the platform off answers no-module (as if the module were absent) with the clipboard's one development warning.
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    await expect(clipboard.write({text: 'two'})).resolves.toEqual({
      ok: false,
      reason: 'no-module',
      message: expect.stringContaining('platform is off'),
    });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(platform.moments()).toEqual(['commit']);
    expect(platform.copied).toEqual(['one']);
    expect(haptics.enabled).toBe(false);
    expect(clipboard.isAvailable).toBe(false);
    expect(symbolViews(tree)).toHaveLength(0);
    expect(iconGlyphs(tree.root)).toHaveLength(1);
  });

  it('nests: a child inherits what it does not set; the state carries the platform switch and onHaptic', () => {
    const seen: Array<ReturnType<typeof useCapabilities>> = [];
    function Probe() {
      seen.push(useCapabilities());
      return null;
    }
    const onHaptic = () => undefined;
    mount(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        isHapticsEnabled={false}
        iconSource="platform"
        surfaceMaterial="material"
        onHaptic={onHaptic}>
        <Probe />
        <AstryxCapabilitiesProvider haptics>
          <Probe />
        </AstryxCapabilitiesProvider>
      </AstryxCapabilitiesProvider>,
    );
    expect(seen[0]).toMatchObject({
      isPlatformEnabled: false,
      isHapticsEnabled: false,
      haptics: false,
      iconSource: 'platform',
      surfaceMaterial: 'material',
      onHaptic,
    });
    expect(seen[1]).toMatchObject({
      isPlatformEnabled: false,
      isHapticsEnabled: true,
      haptics: true,
      iconSource: 'platform',
      surfaceMaterial: 'material',
      onHaptic,
    });
  });

  it('the deprecated capabilities prop: null turns the platform off; an object is ignored with one development warning', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const seen: boolean[] = [];
    function Probe() {
      seen.push(useCapabilities().isPlatformEnabled);
      return null;
    }
    mount(
      <AstryxCapabilitiesProvider capabilities={null}>
        <Probe />
      </AstryxCapabilitiesProvider>,
    );
    mount(
      <AstryxCapabilitiesProvider capabilities={{name: 'An engine set'}}>
        <Probe />
        <AstryxCapabilitiesProvider capabilities={{name: 'Another'}}>
          <Probe />
        </AstryxCapabilitiesProvider>
      </AstryxCapabilitiesProvider>,
    );
    expect(seen).toEqual([false, true, true]);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(/ignores `capabilities`/);
  });
});

describe('Symbols', () => {
  it('maps every built-in icon name (SF Symbol or an explicit mask fallback; a Material Symbols name for each)', () => {
    expect(Object.keys(SYMBOL_NAMES).sort()).toEqual(
      [...BUILTIN_ICON_NAMES].sort(),
    );
    for (const name of BUILTIN_ICON_NAMES)
      expect(SYMBOL_NAMES[name].android).toEqual(expect.any(String));
    expect(
      BUILTIN_ICON_NAMES.filter(name => SYMBOL_NAMES[name].ios === null).sort(),
    ).toEqual(['checkDouble', 'fileTypeCorner', 'moreVertical']);
    // The library's addition names have rows too (gap wave 2): the media glyphs are the system media controls' filled forms.
    expect(SYMBOL_NAMES.trash).toEqual({
      ios: {name: 'trash', minIOS: 13},
      android: 'delete',
    });
    expect(SYMBOL_NAMES.play.ios?.name).toBe('play.fill');
    expect(SYMBOL_NAMES.layers.ios?.minIOS).toBe(15);
  });

  it('Icon keeps the theme glyph by default, even with the symbol view (opt-in)', () => {
    recording = createRecordingPlatform();
    const tree = mount(
      <recording.Provider>
        <Icon icon="search" />
      </recording.Provider>,
    );
    expect(symbolViews(tree)).toHaveLength(0);
    expect(iconGlyphs(tree.root)).toHaveLength(1);
  });

  it('iconSource="platform" draws the SF Symbol at the icon size, tint, mirroring and accessibility', () => {
    recording = createRecordingPlatform();
    const tree = mount(
      <recording.Provider iconSource="platform">
        <Icon icon="chevronRight" size="lg" color="error" label="Next" id="i" />
      </recording.Provider>,
    );
    const [view] = symbolViews(tree);
    expect(view?.props).toMatchObject({
      systemName: 'chevron.right',
      pointSize: 24,
      weight: 'regular',
      mirrored: false,
      accessibilityLabel: 'Next',
      accessibilityRole: 'image',
      testID: 'i',
    });
    expect(typeof view?.props.symbolColor).toBe('string');
    expect(iconGlyphs(tree.root)).toHaveLength(0);
  });

  it('falls back to the glyph for a name without a symbol, an unregistered view, the platform off, or a theme that opts out', () => {
    recording = createRecordingPlatform();
    const lacking = mount(
      <recording.Provider iconSource="platform">
        <Icon icon="checkDouble" />
      </recording.Provider>,
    );
    expect(symbolViews(lacking)).toHaveLength(0);
    expect(iconGlyphs(lacking.root)).toHaveLength(1);
    const off = mount(
      <recording.Provider iconSource="platform" isPlatformEnabled={false}>
        <Icon icon="close" />
      </recording.Provider>,
    );
    expect(symbolViews(off)).toHaveLength(0);
    expect(iconGlyphs(off.root)).toHaveLength(1);
    const perTheme = mount(
      <recording.Provider
        iconSource={theme => (theme === 'default' ? 'platform' : 'theme')}>
        <Icon icon="close" />
      </recording.Provider>,
      {theme: 'neutral'},
    );
    expect(symbolViews(perTheme)).toHaveLength(0);
    recording.available.symbols = false;
    const unavailable = mount(
      <recording.Provider iconSource="platform">
        <Icon icon="close" />
      </recording.Provider>,
    );
    expect(symbolViews(unavailable)).toHaveLength(0);
    expect(iconGlyphs(unavailable.root)).toHaveLength(1);
  });

  it('PlatformSymbol renders its fallback without the view; Bold Text steps the weight; Reduce Motion drops the effect', () => {
    const plain = mount(
      <PlatformSymbol
        icon="success"
        size={20}
        color="red"
        fallback={<Text>mask</Text>}
        effect={{kind: 'bounce', trigger: 1}}
      />,
    );
    expect(plain.root.findAllByType(Text)).toHaveLength(1);
    recording = createRecordingPlatform();
    const tree = mount(
      <recording.Provider>
        <PlatformSymbol
          icon="success"
          size={20}
          color="red"
          effect={{kind: 'bounce', trigger: 1}}
        />
      </recording.Provider>,
    );
    expect(symbolViews(tree)[0]?.props).toMatchObject({
      systemName: 'checkmark.circle.fill',
      weight: 'regular',
      effect: 'bounce',
      effectTrigger: 0,
    });
    fakeAccessibilityInfo.set('boldText', true);
    fakeAccessibilityInfo.set('reduceMotion', true);
    const [view] = symbolViews(tree);
    expect(view?.props.weight).toBe('semibold');
    expect(view?.props.effect).toBe('none');
  });
});

describe('Material', () => {
  function paintOf(
    surfaceMaterial: SurfaceMaterial | undefined,
    Provider: React.ComponentType<{
      children?: React.ReactNode;
      surfaceMaterial?: SurfaceMaterial;
    }> = AstryxCapabilitiesProvider,
  ): SurfacePaint {
    let paint!: SurfacePaint;
    function Probe() {
      paint = useSurfaceMaterial();
      return null;
    }
    mount(
      <Provider {...(surfaceMaterial ? {surfaceMaterial} : null)}>
        <Probe />
      </Provider>,
    );
    return paint;
  }

  it('opaque by default; translucent needs no view; material uses the platform view where it draws the variant, else translucent', () => {
    recording = createRecordingPlatform();
    expect(paintOf(undefined, recording.Provider)).toBe('opaque');
    expect(paintOf('translucent')).toBe('translucent');
    expect(paintOf('material', recording.Provider)).toBe('native');
    recording.available.material = false;
    expect(paintOf('material', recording.Provider)).toBe('translucent');
    recording.restore();
    recording = null;
    expect(paintOf('material')).toBe('translucent');
  });

  it('Reduce Transparency always paints opaque', () => {
    recording = createRecordingPlatform();
    let paint: SurfacePaint | undefined;
    function Probe() {
      paint = useSurfaceMaterial();
      return null;
    }
    mount(
      <recording.Provider surfaceMaterial="material">
        <Probe />
      </recording.Provider>,
    );
    expect(paint).toBe('native');
    fakeAccessibilityInfo.set('reduceTransparency', true);
    expect(paint).toBe('opaque');
  });

  it('translucentFill lowers a token colour’s alpha and leaves anything else alone', () => {
    expect(translucentFill('#ffffff', 0.5)).toBe('#ffffff80');
    expect(
      translucentFill('#28292cff', MATERIAL_TRANSLUCENT_ALPHA.regular),
    ).toBe(
      `#28292c${Math.round(MATERIAL_TRANSLUCENT_ALPHA.regular * 255).toString(16)}`,
    );
    expect(translucentFill('#00000080', 0.5)).toBe('#00000040');
    expect(translucentFill('red', 0.5)).toBe('red');
  });

  it('MaterialSurface: its fill when opaque, the platform view behind its children when material', () => {
    recording = createRecordingPlatform();
    const opaque = mount(
      <MaterialSurface testID="m" fill="#123456ff" cornerRadius={8}>
        <Text>Body</Text>
      </MaterialSurface>,
    );
    expect(findByTestID(opaque.root, 'm').props.style).toEqual(
      expect.arrayContaining([{backgroundColor: '#123456ff'}]),
    );
    expect(queryByTestID(opaque.root, 'm-material')).toBeNull();
    const glass = mount(
      <recording.Provider surfaceMaterial="material">
        <MaterialSurface
          testID="m"
          fill="#123456ff"
          cornerRadius={8}
          intensity="thin">
          <Text>Body</Text>
        </MaterialSurface>
      </recording.Provider>,
    );
    const view = glass.root.find(
      node =>
        (node.type as {displayName?: string}).displayName === RECORDED_MATERIAL,
    );
    expect(view.props).toMatchObject({
      variant: 'glass',
      intensity: 'thin',
      colorScheme: 'light',
      cornerRadius: 8,
      pointerEvents: 'none',
    });
  });
});

describe('Material call sites', () => {
  it('MaterialGroup: the platform’s glass container (spacing passed) under the native paint; a plain View otherwise, without the view, or with the platform off', () => {
    const containers: Array<{spacing: number}> = [];
    function Container({
      spacing,
      children,
      testID,
    }: {
      spacing: number;
      children?: React.ReactNode;
      testID?: string;
    }): React.JSX.Element {
      containers.push({spacing});
      return <Text testID={testID}>{children}</Text>;
    }
    // The binary registers the container view and the handle is the recording double.
    mockPlatform({
      views: {AstryxGlassContainerView: true},
      native: {
        GlassContainer:
          Container as unknown as PlatformNative['GlassContainer'],
      },
    });
    const grouped = mount(
      <AstryxCapabilitiesProvider surfaceMaterial="material">
        <MaterialGroup paint="native" spacing={8} testID="g">
          <Text>Pill</Text>
        </MaterialGroup>
      </AstryxCapabilitiesProvider>,
    );
    expect(containers).toEqual([{spacing: 8}]);
    expect(findByTestID(grouped.root, 'g').type).toBe('Text');
    // Translucent or opaque paint never groups (only the platform's glass blends); nor does the platform off.
    const translucent = mount(
      <AstryxCapabilitiesProvider surfaceMaterial="material">
        <MaterialGroup paint="translucent" spacing={8} testID="g">
          <Text>Pill</Text>
        </MaterialGroup>
      </AstryxCapabilitiesProvider>,
    );
    expect(findByTestID(translucent.root, 'g').type).toBe('View');
    const off = mount(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={false}
        surfaceMaterial="material">
        <MaterialGroup paint="native" spacing={8} testID="g">
          <Text>Pill</Text>
        </MaterialGroup>
      </AstryxCapabilitiesProvider>,
    );
    expect(findByTestID(off.root, 'g').type).toBe('View');
    // Without the view in this binary (Jest's default) the group is a plain View too.
    resetPlatformForTesting();
    const without = mount(
      <AstryxCapabilitiesProvider surfaceMaterial="material">
        <MaterialGroup paint="native" spacing={8} testID="g">
          <Text>Pill</Text>
        </MaterialGroup>
      </AstryxCapabilitiesProvider>,
    );
    expect(findByTestID(without.root, 'g').type).toBe('View');
    expect(containers).toHaveLength(1);
  });

  it('an info Toast becomes a material surface in the page mode under surfaceMaterial; an error Toast stays solid', () => {
    recording = createRecordingPlatform();
    const opaque = mount(
      <Toast id="t" body="Saved" onDismiss={() => undefined} />,
    );
    expect(queryByTestID(opaque.root, 't-material')).toBeNull();
    const glass = mount(
      <recording.Provider surfaceMaterial="material">
        <Toast id="t" body="Saved" onDismiss={() => undefined} />
      </recording.Provider>,
    );
    expect(findByTestID(glass.root, 't-material').props).toMatchObject({
      variant: 'glass',
      colorScheme: 'light',
    });
    const error = mount(
      <recording.Provider surfaceMaterial="material">
        <Toast id="e" type="error" body="Failed" onDismiss={() => undefined} />
      </recording.Provider>,
    );
    expect(queryByTestID(error.root, 'e-material')).toBeNull();
    act(() => jest.runOnlyPendingTimers());
  });
});

describe('Clipboard call sites', () => {
  it('CodeBlock draws no copy button without the clipboard; with it it copies the code, calls onCopy and confirms', async () => {
    const onCopy = jest.fn();
    const bare = mount(
      <CodeBlock id="cb" code="npm test" language="bash" onCopy={onCopy} />,
    );
    expect(queryByTestID(bare.root, 'cb-copy')).toBeNull();
    recording = createRecordingPlatform();
    const tree = mount(
      <recording.Provider>
        <CodeBlock id="cb" code="npm test" language="bash" onCopy={onCopy} />
      </recording.Provider>,
    );
    expect(findByTestID(tree.root, 'cb-copy').props.accessibilityLabel).toBe(
      'Copy code',
    );
    press(findByTestID(tree.root, 'cb-copy'));
    await act(async () => undefined);
    expect(recording.copied).toEqual(['npm test']);
    expect(onCopy).toHaveBeenCalledTimes(1);
    expect(findByTestID(tree.root, 'cb-copy').props.accessibilityLabel).toBe(
      'Copied',
    );
    act(() => jest.advanceTimersByTime(COPY_CONFIRMATION_MS));
    expect(findByTestID(tree.root, 'cb-copy').props.accessibilityLabel).toBe(
      'Copy code',
    );
    const hidden = mount(
      <recording.Provider>
        <CodeBlock id="cb" code="x" hasCopyButton={false} />
      </recording.Provider>,
    );
    expect(queryByTestID(hidden.root, 'cb-copy')).toBeNull();
  });

  it('a copy the platform refuses never confirms: no Copied label, no onCopy, status failed with the failure, onCopyFailed and one warning', async () => {
    recording = createRecordingPlatform();
    jest.spyOn(AstryxClipboard, 'write').mockResolvedValue({
      ok: false,
      reason: 'error',
      message: 'Pasteboard busy',
    });
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const onCopy = jest.fn();
    const onCopyFailed = jest.fn();
    let action!: CopyAction;
    function Probe() {
      action = useCopy({onCopied: onCopy, onCopyFailed});
      return null;
    }
    const tree = mount(
      <recording.Provider>
        <Probe />
        <CodeBlock id="cb" code="npm test" language="bash" onCopy={onCopy} />
      </recording.Provider>,
    );
    press(findByTestID(tree.root, 'cb-copy'));
    await act(async () => undefined);
    expect(findByTestID(tree.root, 'cb-copy').props.accessibilityLabel).toBe(
      'Copy code',
    );
    expect(onCopy).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toMatch(
      /refused a copy \(error: Pasteboard busy\)/,
    );
    let result!: Awaited<ReturnType<CopyAction['copy']>>;
    await act(async () => {
      result = await action.copy('again');
    });
    expect(result).toEqual({
      ok: false,
      reason: 'error',
      message: 'Pasteboard busy',
    });
    expect(action).toMatchObject({
      status: 'failed',
      isCopied: false,
      copied: false,
      failure: {ok: false, reason: 'error', message: 'Pasteboard busy'},
    });
    expect(onCopyFailed).toHaveBeenCalledWith({
      ok: false,
      reason: 'error',
      message: 'Pasteboard busy',
    });
    act(() => jest.advanceTimersByTime(COPY_CONFIRMATION_MS));
    expect(action).toMatchObject({status: 'idle', failure: null});
    // A confirmed copy: status copied, the callback, the Copied label.
    jest.restoreAllMocks();
    await act(async () => {
      result = await action.copy('ok');
    });
    expect(result).toEqual({ok: true});
    expect(action).toMatchObject({
      status: 'copied',
      isCopied: true,
      copied: true,
      failure: null,
    });
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it('Timestamp card rows get copy buttons only with the clipboard, and only for copyable rows', async () => {
    recording = createRecordingPlatform();
    const entries = [
      {
        label: 'UTC',
        timezoneID: 'UTC',
        format: 'system_date_time' as const,
        isCopyable: true,
      },
      {label: 'Local', format: 'date' as const},
    ];
    const tree = mount(
      <recording.Provider>
        <Timestamp
          value="2026-11-05T12:00:00Z"
          format="date"
          tooltipEntries={entries}
        />
      </recording.Provider>,
    );
    const content = tree.root.findByType(Tooltip).props
      .content as React.ReactElement;
    const card = mount(<recording.Provider>{content}</recording.Provider>);
    const buttons = card.root
      .findAllByType(IconButton)
      .filter(node => node.props.icon === 'copy');
    expect(buttons.map(button => button.props.label)).toEqual(['Copy, UTC']);
    act(() => buttons[0]!.props.onClick());
    await act(async () => undefined);
    expect(recording.copied).toHaveLength(1);
    expect(recording.copied[0]).toMatch(/2026/);
    recording.available.clipboard = false;
    const bare = mount(<recording.Provider>{content}</recording.Provider>);
    expect(bare.root.findAllByType(IconButton)).toHaveLength(0);
  });
});

describe('useAuthSession over the web package', () => {
  function Probe({onValue}: {onValue: (session: AuthSession) => void}) {
    onValue(useAuthSession());
    return null;
  }
  function read(isPlatformEnabled = true): AuthSession {
    let session!: AuthSession;
    mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={isPlatformEnabled}>
        <Probe onValue={value => (session = value)} />
      </AstryxCapabilitiesProvider>,
    );
    return session;
  }

  it('without the native module the object answers for itself (no-module, unsupported); with the platform off every call is no-module; nothing rejects', async () => {
    // The web package is installed in this checkout but its module is absent: the hook calls the object, whose own
    // answers pass through unchanged.
    const object = AstryxPlatform.capability('web')!.AstryxAuthSession;
    const none = read();
    expect(none.isAvailable).toBe(false);
    const request = {url: 'https://example.com/', callbackScheme: 'app-auth'};
    await expect(none.signIn(request)).resolves.toEqual(
      await object.signIn(request),
    );
    await expect(none.signIn(request)).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
    await expect(
      none.getRedirectUri({callbackScheme: 'app-auth'}),
    ).resolves.toEqual(
      await object.getRedirectUri({callbackScheme: 'app-auth'}),
    );
    await expect(none.createPkce()).resolves.toEqual(await object.createPkce());
    await expect(none.start(request)).resolves.toEqual({
      status: 'unavailable',
      reason: 'no-module',
    });
    // The platform off: no object is asked.
    fakeWeb({authSession: {}});
    const off = read(false);
    expect(off.isAvailable).toBe(false);
    await expect(off.createPkce()).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
    await expect(off.signIn(request)).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
  });

  it('with the package: the platform results pass through, a rejection resolves error, and the deprecated start keeps the old shape', async () => {
    const pkce = {
      verifier: 'v'.repeat(43),
      challenge: 'c',
      method: 'S256' as const,
      state: 's'.repeat(22),
    };
    const signIn = jest.fn(async () => ({
      ok: true as const,
      url: 'app-auth://oauth/app?code=1',
    }));
    fakeWeb({
      authSession: {
        signIn,
        getRedirectUri: async options => ({
          ok: true,
          uri: `${options?.callbackScheme ?? 'default-auth'}://oauth/app${options?.path ? `/${options.path}` : ''}`,
        }),
        createPkce: async () => ({ok: true, pkce}),
      },
    });
    const current = read();
    expect(current.isAvailable).toBe(true);
    await expect(
      current.getRedirectUri({callbackScheme: 'app-auth', path: 'github'}),
    ).resolves.toEqual({ok: true, uri: 'app-auth://oauth/app/github'});
    await expect(current.getRedirectUri()).resolves.toEqual({
      ok: true,
      uri: 'default-auth://oauth/app',
    });
    // The deprecated positional form maps onto getRedirectUri.
    await expect(
      current.redirectUri('app-auth', {path: 'github'}),
    ).resolves.toEqual({ok: true, uri: 'app-auth://oauth/app/github'});
    await expect(current.createPkce()).resolves.toEqual({ok: true, pkce});
    await expect(
      current.signIn({url: 'https://example.com/', callbackScheme: 'app-auth'}),
    ).resolves.toEqual({ok: true, url: 'app-auth://oauth/app?code=1'});
    // No surface root tag in the test renderer: the request passes as given.
    expect(signIn).toHaveBeenCalledWith({
      url: 'https://example.com/',
      callbackScheme: 'app-auth',
    });
    await expect(
      current.start({url: 'https://example.com/', callbackScheme: 'app-auth'}),
    ).resolves.toEqual({status: 'success', url: 'app-auth://oauth/app?code=1'});
    fakeWeb({
      authSession: {
        signIn: () => Promise.reject(new Error('x')),
        getRedirectUri: () => Promise.reject(new Error('x')),
        createPkce: () => Promise.reject(new Error('x')),
      },
    });
    const throwing = read();
    await expect(
      throwing.signIn({
        url: 'https://example.com/',
        callbackScheme: 'app-auth',
      }),
    ).resolves.toEqual({ok: false, reason: 'error', message: 'x'});
    await expect(
      throwing.getRedirectUri({callbackScheme: 'app-auth'}),
    ).resolves.toEqual({ok: false, reason: 'error', message: 'x'});
    await expect(throwing.createPkce()).resolves.toEqual({
      ok: false,
      reason: 'error',
      message: 'x',
    });
    await expect(
      throwing.start({url: 'https://example.com/', callbackScheme: 'app-auth'}),
    ).resolves.toEqual({status: 'failed', reason: 'error', message: 'x'});
  });
});

describe('useFilePicker over AstryxFilePicker', () => {
  const REQUEST = {
    source: 'files',
    isMultiple: false,
    limit: 1,
    media: 'all',
    mimeTypes: [],
    extensions: [],
  } as const;
  function FilePickerProbe({onValue}: {onValue: (picker: FilePicker) => void}) {
    onValue(useFilePicker());
    return null;
  }
  function read(isPlatformEnabled = true): FilePicker {
    let picker!: FilePicker;
    mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={isPlatformEnabled}>
        <FilePickerProbe onValue={value => (picker = value)} />
      </AstryxCapabilitiesProvider>,
    );
    return picker;
  }

  it('without the module it offers no source and the object answers no-module; with the platform off every pick is no-module', async () => {
    const picker = read();
    expect(picker.isAvailable).toBe(false);
    expect(picker.sources).toEqual([]);
    await expect(picker.pick(REQUEST)).resolves.toEqual({
      ok: false,
      reason: 'no-module',
    });
    mockPlatform({filePicker: 'current'});
    const off = read(false);
    expect(off.isAvailable).toBe(false);
    await expect(off.pick(REQUEST)).resolves.toMatchObject({
      ok: false,
      reason: 'no-module',
      message: expect.stringContaining('platform is off'),
    });
  });

  it('with the module it offers its sources and resolves the platform result; a throwing pick resolves error; no sources is unavailable', async () => {
    mockPlatform({filePicker: {pick: () => Promise.reject(new Error('gone'))}});
    const picker = read();
    expect(picker.isAvailable).toBe(true);
    expect(picker.sources).toEqual(['photos', 'files']);
    await expect(picker.pick(REQUEST)).resolves.toEqual({
      ok: false,
      reason: 'error',
      message: 'gone',
    });
    mockPlatform({
      filePicker: {
        pick: async () => ({
          status: 'picked',
          files: [
            {
              uri: 'file:///a.pdf',
              name: 'a.pdf',
              size: 12,
              type: 'application/pdf',
            },
          ],
          reason: '',
          message: '',
        }),
      },
    });
    await expect(read().pick(REQUEST)).resolves.toEqual({
      ok: true,
      files: [
        {
          uri: 'file:///a.pdf',
          name: 'a.pdf',
          size: 12,
          type: 'application/pdf',
        },
      ],
    });
    // A module that offers no source: the hook offers none, and a pick gets the object's own answer (not a fabricated one).
    mockPlatform({filePicker: {getSources: () => []}});
    const none = read();
    expect(none.isAvailable).toBe(false);
    await expect(none.pick(REQUEST)).resolves.toEqual(
      await AstryxFilePicker.pick(REQUEST),
    );
  });
});

describe('useWebViewSupports', () => {
  function Probe({
    onValue,
  }: {
    onValue: (value: Record<string, boolean>) => void;
  }) {
    const session = useWebViewSupports('session');
    const userAgent = useWebViewSupports('userAgent');
    onValue({session, userAgent});
    return null;
  }
  const seen: Array<Record<string, boolean>> = [];
  const record = (value: Record<string, boolean>) => seen.push(value);

  it('is false without the web package or its view, and follows AstryxWebViewInfo otherwise', () => {
    mount(<Probe onValue={record} />);
    expect(seen[seen.length - 1]).toEqual({session: false, userAgent: false});
    fakeWeb({supports: ['session']});
    mount(<Probe onValue={record} />);
    expect(seen[seen.length - 1]).toEqual({session: true, userAgent: false});
    fakeWeb({supports: ['session'], webView: false});
    mount(<Probe onValue={record} />);
    expect(seen[seen.length - 1]).toEqual({session: false, userAgent: false});
    fakeWeb({supports: ['session']});
    mount(
      <AstryxCapabilitiesProvider isPlatformEnabled={false}>
        <Probe onValue={record} />
      </AstryxCapabilitiesProvider>,
    );
    expect(seen[seen.length - 1]).toEqual({session: false, userAgent: false});
  });
});

describe('platform status', () => {
  it('reports each object’s probe and version, each view’s registration, and the provider switches', () => {
    recording = createRecordingPlatform();
    fakeWeb({
      supports: ['session'],
      version: 3,
      authSession: {version: () => 4},
    });
    let status: ReturnType<typeof usePlatformStatus> | undefined;
    let legacy: ReturnType<typeof useCapabilityStatus> | undefined;
    function Probe() {
      status = usePlatformStatus();
      legacy = useCapabilityStatus();
      return null;
    }
    mount(
      <recording.Provider
        isHapticsEnabled={false}
        iconSource={name => (name === 'neutral' ? 'platform' : 'theme')}
        surfaceMaterial="material">
        <Probe />
      </recording.Provider>,
    );
    expect(status!.haptics).toEqual({
      available: true,
      linkState: 'linked',
      version: 1,
      enabled: false,
    });
    expect(status!.clipboard).toEqual({
      available: true,
      linkState: 'linked',
      version: 2,
      enabled: true,
    });
    expect(status!.symbols).toEqual({
      available: true,
      linkState: 'linked',
      version: null,
      enabled: true,
    });
    expect(status!.material).toEqual({
      available: true,
      linkState: 'linked',
      version: null,
      enabled: true,
    });
    expect(status!.webView).toEqual({
      available: true,
      linkState: 'linked',
      version: 3,
      enabled: true,
    });
    expect(status!.authSession).toEqual({
      available: true,
      linkState: 'linked',
      version: 4,
      enabled: true,
    });
    expect(status!.filePicker).toEqual({
      available: false,
      linkState: 'no-module',
      version: null,
      enabled: true,
    });
    expect(status!.audio).toEqual({
      available: false,
      linkState: 'no-module',
      version: null,
      enabled: true,
    });
    expect(legacy).toEqual({
      haptics: {engine: 'Astryx platform', available: true, enabled: false},
      symbols: {engine: 'Astryx platform', available: true, enabled: true},
      material: {engine: 'Astryx platform', available: true, enabled: true},
      clipboard: {engine: 'Astryx platform', available: true, enabled: true},
      filePicker: {engine: 'default', available: false, enabled: true},
      webContent: {engine: 'Astryx platform', available: true, enabled: true},
      authSession: {engine: 'Astryx platform', available: true, enabled: true},
    });
    mount(
      <recording.Provider isPlatformEnabled={false}>
        <Probe />
      </recording.Provider>,
    );
    for (const name of PLATFORM_STATUS_NAMES)
      expect(status![name].enabled).toBe(false);
    expect(status!.haptics.available).toBe(true);
  });
});
