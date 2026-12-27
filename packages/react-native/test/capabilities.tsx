// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Test doubles for the platform side of the library (src/platform/capabilities): the platform package's native modules
 * and views scripted through `@astryxdesign/react-native/testing`, with a provider that records what
 * the library asks of them. Render-model facts only; the native behaviour is the platform package's (its own tests
 * cover it).
 *
 *   const recording = createRecordingPlatform();          // haptics, clipboard, symbol and material views all available
 *   renderer.create(<recording.Provider>{tree}</recording.Provider>);
 *   recording.moments();                                   // ['toggle:on', …] — what the library sent to AstryxHaptics
 *   recording.available.haptics = false;                   // flips the module's probe (the hook re-reads it on render)
 *   recording.vector.shapes();                             // the last vector scene's shapes (Vector and the charts)
 *   recording.restore();                                   // afterEach
 *
 * The chrome glass views are opt-in: `createRecordingPlatform({glassContainer: true})` registers the platform's
 * `GlassContainerView` (its host recorded as `RecordedGlassContainer`); `glassView` and `scrollEdgeView` register the
 * glass and scroll-edge views' hosts (the platform root's NativeGlassView / NativeScrollEdgeView; the cases that use them
 * run under `itWithGlassView` / `itWithScrollEdgeView`).
 */
import React from 'react';
import {View} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import type {
  VectorScene,
  VectorSceneNode,
  VectorSceneShape,
} from '../platform/src/index';
import {
  mockPlatform,
  resetClipboardForTesting,
  resetHapticsForTesting,
  setViewRegisteredForTesting,
  VECTOR_VIEW_NAME,
} from '../platform/src/testing/index';
import {
  AstryxCapabilitiesProvider,
  type AstryxCapabilitiesProviderProps,
} from '../src/platform/capabilities/context';
import {nativeChromeViews} from '../src/platform/capabilities/glassEngine';
import type {HapticEvent} from '../src/platform/capabilities/types';
import {setNativeForTesting} from '../platform/src/nativeHandles';

export interface RecordingAvailability {
  haptics: boolean;
  symbols: boolean;
  material: boolean;
  clipboard: boolean;
  vector: boolean;
}

/** The scenes the platform's vector view was given (what `Vector` and the charts drew). */
export interface RecordedVector {
  /** Every scene drawn, in order (one per render of the native view); the same JSON gives the same object. */
  readonly scenes: VectorScene[];
  /** The last scene drawn. */
  last(): VectorScene;
  /** The last scene's shapes, groups flattened. */
  shapes(): VectorSceneShape[];
}

export interface RecordingPlatform {
  /** `AstryxCapabilitiesProvider` recording every haptic event the library sends (extra props pass through). */
  readonly Provider: React.ComponentType<
    Omit<AstryxCapabilitiesProviderProps, 'onHaptic'>
  >;
  /** The events the library sent to the platform's haptics, in order (`onHaptic`). */
  readonly played: HapticEvent[];
  /** The kinds the native module was asked to warm (`prepare`). */
  readonly prepared: string[];
  /** The strings written to the native clipboard. */
  readonly copied: string[];
  /** Flip a module's or view's probe (the platform's cached answer is forgotten with it). */
  readonly available: RecordingAvailability;
  /** The vector view's scenes (the view is registered and its report reads every scene version). */
  readonly vector: RecordedVector;
  /** `moment[:detail]` per haptic event, or the raw kind for a low-level call. */
  moments(): string[];
  /** Puts the platform back (every module absent, every view unregistered). */
  restore(): void;
}

/** Which of the platform's chrome glass views the recording platform registers (all off by default). */
export interface RecordingChromeViews {
  /** The platform's `GlassContainerView` (iOS 26 glass container). */
  readonly glassContainer?: boolean;
  /** The platform's glass view (content inside the glass), read once the platform root exports it. */
  readonly glassView?: boolean;
  /** The platform's scroll-edge view, read once the platform root exports it. */
  readonly scrollEdgeView?: boolean;
}

/** The host component names the recording symbol and material views render as (find them with `tree.root.findAllByType`). */
export const RECORDED_SYMBOL = 'RecordedSymbolView';
export const RECORDED_MATERIAL = 'RecordedMaterialView';
export const RECORDED_GLASS_VIEW = 'RecordedGlassView';
export const RECORDED_GLASS_CONTAINER = 'RecordedGlassContainer';
export const RECORDED_SCROLL_EDGE = 'RecordedScrollEdgeView';
export const RECORDED_VECTOR = 'RecordedVectorView';

function RecordedSymbolView(props: Record<string, unknown>): React.JSX.Element {
  return <View {...props} />;
}
RecordedSymbolView.displayName = RECORDED_SYMBOL;

function RecordedMaterialView({
  children,
  ...props
}: {children?: React.ReactNode} & Record<string, unknown>): React.JSX.Element {
  return <View {...props}>{children}</View>;
}
RecordedMaterialView.displayName = RECORDED_MATERIAL;

function RecordedGlassView({
  children,
  ...props
}: {children?: React.ReactNode} & Record<string, unknown>): React.JSX.Element {
  return <View {...props}>{children}</View>;
}
RecordedGlassView.displayName = RECORDED_GLASS_VIEW;

function RecordedGlassContainer({
  children,
  spacing: _spacing,
  ...props
}: {children?: React.ReactNode; spacing?: number} & Record<
  string,
  unknown
>): React.JSX.Element {
  return <View {...props}>{children}</View>;
}
RecordedGlassContainer.displayName = RECORDED_GLASS_CONTAINER;

function RecordedScrollEdgeView({
  children,
  ...props
}: {children?: React.ReactNode} & Record<string, unknown>): React.JSX.Element {
  return <View {...props}>{children}</View>;
}
RecordedScrollEdgeView.displayName = RECORDED_SCROLL_EDGE;

/** The cases that use the platform's glass view (the platform root exports it: they always run). */
export const itWithGlassView: jest.It = it;

/** The cases that use the platform's scroll-edge view (exported: they always run). */
export const itWithScrollEdgeView: jest.It = it;

/** The platform's glass views in a tree (the library's props as the view receives them, after the Animated wrapper). */
export function glassViews(root: ReactTestInstance): ReactTestInstance[] {
  const view = nativeChromeViews().GlassView;
  return view === null ? [] : root.findAll(node => node.type === view);
}

/** The platform's scroll-edge views in a tree. */
export function scrollEdgeViews(root: ReactTestInstance): ReactTestInstance[] {
  const view = nativeChromeViews().ScrollEdgeView;
  return view === null ? [] : root.findAll(node => node.type === view);
}

/** A recording vector view: parses each scene it is given (the same JSON, the same object) and draws a plain View. */
function createRecordedVector(): {
  View: React.ComponentType<{scene?: string; testID?: string}>;
  vector: RecordedVector;
} {
  const scenes: VectorScene[] = [];
  const parsed = new Map<string, VectorScene>();
  const RecordedVectorView = React.forwardRef<
    React.ComponentRef<typeof View>,
    {scene?: string; testID?: string; onVectorError?: unknown; style?: unknown}
  >(function RecordedVectorViewImpl(
    {scene, testID, onVectorError: _onVectorError, ...rest},
    ref,
  ) {
    if (scene !== undefined) {
      let current = parsed.get(scene);
      if (current === undefined) {
        current = JSON.parse(scene) as VectorScene;
        parsed.set(scene, current);
      }
      scenes.push(current);
    }
    // The scene string, style and accessibility stay on the host, as on the plain default view (test/setup.tsx), so
    // `iconGlyphs` / `glyphScene` (test/tree.ts) read an icon drawn under the recording platform too.
    return (
      <View
        ref={ref}
        {...(rest as object)}
        {...(scene !== undefined ? {scene} : null)}
        testID={testID ?? 'vector-view'}
      />
    );
  });
  RecordedVectorView.displayName = RECORDED_VECTOR;
  const flat = (nodes: readonly VectorSceneNode[]): VectorSceneShape[] =>
    nodes.flatMap(node =>
      node.type === 'group' ? flat(node.children) : [node],
    );
  return {
    View: RecordedVectorView,
    vector: {
      scenes,
      last: () => scenes[scenes.length - 1]!,
      shapes: () => flat(scenes[scenes.length - 1]?.shapes ?? []),
    },
  };
}

/**
 * Scripts the platform's haptics, clipboard, symbol view, material view and vector view as available (and the chrome glass
 * views in `views`), and records the library's calls.
 */
export function createRecordingPlatform(
  views: RecordingChromeViews = {},
): RecordingPlatform {
  const played: HapticEvent[] = [];
  const prepared: string[] = [];
  const copied: string[] = [];
  const state: RecordingAvailability = {
    haptics: true,
    symbols: true,
    material: true,
    clipboard: true,
    vector: true,
  };
  const recordedVector = createRecordedVector();
  const available: RecordingAvailability = {
    get haptics() {
      return state.haptics;
    },
    set haptics(next: boolean) {
      state.haptics = next;
      resetHapticsForTesting();
    },
    get clipboard() {
      return state.clipboard;
    },
    set clipboard(next: boolean) {
      state.clipboard = next;
      resetClipboardForTesting();
    },
    get symbols() {
      return state.symbols;
    },
    set symbols(next: boolean) {
      state.symbols = next;
      setViewRegisteredForTesting('AstryxSymbolView', next);
    },
    get material() {
      return state.material;
    },
    set material(next: boolean) {
      state.material = next;
      setViewRegisteredForTesting('AstryxMaterialView', next);
    },
    get vector() {
      return state.vector;
    },
    set vector(next: boolean) {
      state.vector = next;
      setViewRegisteredForTesting(VECTOR_VIEW_NAME, next);
    },
  };
  // The chrome glass views' native handles, by the keys the platform's views read (`handles().GlassContainer`, …).
  const chromeHandles: Record<string, unknown> = {};
  if (views.glassContainer === true) {
    chromeHandles.GlassContainer = RecordedGlassContainer;
  }
  if (views.glassView === true) {
    chromeHandles.GlassView = RecordedGlassView;
  }
  if (views.scrollEdgeView === true) {
    chromeHandles.ScrollEdge = RecordedScrollEdgeView;
  }
  const mock = mockPlatform({
    views: {
      AstryxSymbolView: true,
      AstryxMaterialView: true,
      NativeVectorView: true,
      ...(views.glassContainer === true ? {GlassContainerView: true} : null),
      ...(views.glassView === true ? {AstryxGlassView: true} : null),
      ...(views.scrollEdgeView === true ? {AstryxScrollEdgeView: true} : null),
    },
    vectorInfo: 'current',
  });
  // The recording doubles: the native handles the platform's objects and views read (the testing seam under `mockPlatform`).
  setNativeForTesting({
    haptics: {
      getConstants: () => ({version: 1}),
      isSupported: () => state.haptics,
      play: () => undefined,
      prepare: (kind: string) => {
        prepared.push(kind);
      },
    },
    clipboard: {
      // Clipboard 2: `write` answers; `setString` stays for a reading of the older path.
      getConstants: () => ({version: 2}),
      isSupported: () => state.clipboard,
      write: (request: {text: string}) => {
        copied.push(request.text);
        return Promise.resolve({status: 'ok', reason: '', message: ''});
      },
      setString: (text: string) => {
        copied.push(text);
      },
      getString: () => Promise.resolve(copied[copied.length - 1] ?? ''),
    },
    SymbolView: RecordedSymbolView,
    MaterialView: RecordedMaterialView,
    ...chromeHandles,
    VectorView: recordedVector.View as never,
  });
  const onHaptic = (event: HapticEvent) => {
    played.push(event);
  };
  function Provider(
    props: Omit<AstryxCapabilitiesProviderProps, 'onHaptic'>,
  ): React.JSX.Element {
    return <AstryxCapabilitiesProvider {...props} onHaptic={onHaptic} />;
  }
  return {
    Provider,
    played,
    prepared,
    copied,
    available,
    vector: recordedVector.vector,
    moments: () =>
      played.map(event =>
        event.moment === 'outcome'
          ? `outcome:${event.outcome}`
          : event.moment === 'toggle'
            ? `toggle:${event.on ? 'on' : 'off'}`
            : event.moment === 'threshold'
              ? `threshold:${event.armed ? 'armed' : 'disarmed'}`
              : (event.moment ?? event.kind),
      ),
    restore: mock.restore,
  };
}
