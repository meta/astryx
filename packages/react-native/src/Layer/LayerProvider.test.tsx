// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayerProvider. These tests check what the views set (tree, order, positions, accessibility props), not what
 * VoiceOver or TalkBack read or what a device draws. RN's Jest mocks never call measureInWindow back, so the
 * tests stub it on the nodes they measure.
 */
import React from 'react';
import {Pressable, Text} from 'react-native';
import type {HostInstance} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {
  ReactTestInstance,
  ReactTestRenderer,
  ReactTestRendererJSON,
} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {useTooltipTrigger} from '../internal/tooltip';
import {InsetsProvider} from '../platform/insets';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {
  LayerContext,
  safeBounds,
  useLayerFrame,
  type LayerContextValue,
  type LayerFrame,
} from './internal/context';
import {LayerSample} from './internal/LayerSample';
import {LayerProvider, useLayer, type LayerApi} from './LayerProvider';
import {LAYER_PROVIDER_CONTRACT} from './LayerProvider.contract';
import {examples} from './LayerProvider.examples';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

function stubWindowRect(
  node: ReactTestInstance,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const owner = node.instance ? node : node.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(x, y, width, height);
}

/** The composite Pressable carrying `testID` (its host View holds responder handlers, not onLongPress). */
function pressable(root: ReactTestInstance, testID: string): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      node.props.testID === testID &&
      typeof node.props.onPressOut === 'function',
  );
}

function layout(node: ReactTestInstance, width: number, height: number): void {
  act(() =>
    node.props.onLayout({nativeEvent: {layout: {x: 0, y: 0, width, height}}}),
  );
}

function Trigger({words}: {words?: string}) {
  const ref = React.useRef<HostInstance>(null);
  const trigger = useTooltipTrigger(words, ref);
  return (
    <Pressable
      ref={ref}
      testID="trigger"
      accessibilityRole="button"
      {...trigger}>
      <Text>Save</Text>
    </Pressable>
  );
}

let captured: LayerApi | null = null;
function Capture() {
  captured = useLayer();
  return null;
}

function hostChildren(tree: ReactTestRenderer): string[] {
  const host = findByTestID(tree.root, 'astryx-layer-host');
  return host
    .findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('layer-'),
      {deep: true},
    )
    .map(node => node.props.testID as string);
}

function Box({id}: {id: string}) {
  return <Text testID={`layer-${id}`}>{id}</Text>;
}

describe('LayerProvider', () => {
  beforeEach(() => {
    captured = null;
  });

  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children and the toast config are the core props', () => {
    expect(LAYER_PROVIDER_CONTRACT.core).toEqual({
      children: {kind: 'content', required: true},
      toast: {kind: 'named', required: false},
    });
    expect(LAYER_PROVIDER_CONTRACT.baseTarget).toBe('root');
    // Generated from Layer.doc.mjs; toast takes the portable LayerToastConfig record, inset has no portable type yet.
    expect(LAYER_PROVIDER_CONTRACT.webOnly).toEqual(['inset']);
  });

  it('renders the app, then a touch-transparent host above it', () => {
    const tree = renderWithTheme(
      <LayerProvider id="root">
        <Text testID="app">app</Text>
      </LayerProvider>,
    );
    // Fills a sized parent, sized by its content in a hug one (auto basis: never `flex: 1`'s zero, which Yoga lays out
    // at 0 pt in a content-sized parent such as a hug sheet's window).
    expect(flattenedStyle(findByTestID(tree.root, 'root'))).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'root')).flex,
    ).toBeUndefined();
    const json = tree.toJSON() as ReactTestRendererJSON;
    expect(
      (json.children ?? []).map(child =>
        typeof child === 'string' ? child : child.props.testID,
      ),
    ).toEqual(['app', 'astryx-layer-host']);
    const host = findByTestID(tree.root, 'astryx-layer-host');
    expect(flattenedStyle(host)).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      pointerEvents: 'box-none',
    });
  });

  it('useLayer: present appends in order, the same key replaces in place, dismiss removes', () => {
    const tree = renderWithTheme(
      <LayerProvider>
        <Capture />
      </LayerProvider>,
    );
    act(() => {
      captured?.present('a', () => <Box id="a" />);
      captured?.present('b', () => <Box id="b" />);
    });
    expect(hostChildren(tree)).toEqual(['layer-a', 'layer-b']);
    act(() => captured?.present('a', () => <Box id="a2" />));
    expect(hostChildren(tree)).toEqual(['layer-a2', 'layer-b']);
    act(() => {
      captured?.dismiss('a');
      captured?.dismiss('unknown');
    });
    expect(hostChildren(tree)).toEqual(['layer-b']);
  });

  it('useLayer without a provider does nothing and does not throw', () => {
    const tree = renderWithTheme(<Capture />);
    expect(() =>
      act(() => captured?.present('a', () => <Box id="a" />)),
    ).not.toThrow();
    expect(
      tree.root.findAll(node => node.props.testID === 'layer-a'),
    ).toHaveLength(0);
  });

  it('the nearest provider wins (core passes nested providers through: a recorded gap)', () => {
    const tree = renderWithTheme(
      <LayerProvider>
        <LayerProvider>
          <Capture />
        </LayerProvider>
      </LayerProvider>,
    );
    act(() => captured?.present('a', () => <Box id="a" />));
    const hosts = tree.root.findAll(
      node =>
        node.props.testID === 'astryx-layer-host' &&
        typeof node.type === 'string',
    );
    expect(hosts).toHaveLength(2);
    expect(
      hosts[0]?.findAll(
        node =>
          typeof node.type === 'string' && node.props.testID === 'layer-a',
      ),
    ).toHaveLength(1);
    expect(
      hosts[1]?.findAll(
        node =>
          typeof node.type === 'string' && node.props.testID === 'layer-a',
      ),
    ).toHaveLength(0);
  });

  describe('TooltipHost for useTooltipTrigger controls', () => {
    function mount(words = 'Saves a draft') {
      const tree = renderWithTheme(
        <InsetsProvider insets={{top: 0, right: 0, bottom: 0, left: 0}}>
          <LayerProvider>
            <Trigger words={words} />
          </LayerProvider>
        </InsetsProvider>,
      );
      const host = findByTestID(tree.root, 'astryx-layer-host');
      stubWindowRect(host, 0, 20, 400, 800);
      layout(host, 400, 800);
      stubWindowRect(findByTestID(tree.root, 'trigger'), 100, 300, 80, 44);
      return tree;
    }

    it('the words are the control’s hint; a long press shows the surface, release hides it', () => {
      const tree = mount();
      const trigger = pressable(tree.root, 'trigger');
      expect(findByTestID(tree.root, 'trigger').props.accessibilityHint).toBe(
        'Saves a draft',
      );
      act(() => trigger.props.onLongPress());
      const surface = findByTestID(tree.root, 'astryx-tooltip-host-surface');
      expect(findByText(surface, 'Saves a draft')).toBeTruthy();
      act(() => trigger.props.onPressOut());
      expect(
        queryByTestID(tree.root, 'astryx-tooltip-host-surface'),
      ).toBeNull();
    });

    it('the surface is invisible until measured, then sits centred above the anchor in host coordinates', () => {
      const tree = mount();
      act(() => pressable(tree.root, 'trigger').props.onLongPress());
      const surface = findByTestID(tree.root, 'astryx-tooltip-host-surface');
      expect(flattenedStyle(surface).opacity).toBe(0);
      layout(surface, 120, 30);
      const gap = neutralTheme.light.space.s1;
      expect(flattenedStyle(surface)).toMatchObject({
        left: 100 + 40 - 60,
        top: 300 - 20 - gap - 30,
      });
      expect(flattenedStyle(surface).opacity).toBeUndefined();
    });

    it('flips below the anchor when there is no room above', () => {
      const tree = mount();
      stubWindowRect(findByTestID(tree.root, 'trigger'), 100, 22, 80, 44);
      act(() => pressable(tree.root, 'trigger').props.onLongPress());
      const surface = findByTestID(tree.root, 'astryx-tooltip-host-surface');
      layout(surface, 120, 30);
      expect(flattenedStyle(surface).top).toBe(
        22 - 20 + 44 + neutralTheme.light.space.s1,
      );
    });

    it('the surface is hidden from screen readers and takes no touches (the hint already carries the words)', () => {
      const tree = mount();
      act(() => pressable(tree.root, 'trigger').props.onLongPress());
      const surface = findByTestID(tree.root, 'astryx-tooltip-host-surface');
      expect(surface.props.accessibilityElementsHidden).toBe(true);
      expect(surface.props.importantForAccessibility).toBe(
        'no-hide-descendants',
      );
      expect(flattenedStyle(surface).pointerEvents).toBe('none');
      expect(fakeAccessibilityInfo.announcements).toEqual([]);
    });

    it('without a LayerProvider a long press does nothing visible and the hint still carries the words', () => {
      const tree = renderWithTheme(<Trigger words="Saves a draft" />);
      stubWindowRect(findByTestID(tree.root, 'trigger'), 0, 0, 80, 44);
      expect(() =>
        act(() => pressable(tree.root, 'trigger').props.onLongPress()),
      ).not.toThrow();
      expect(findByTestID(tree.root, 'trigger').props.accessibilityHint).toBe(
        'Saves a draft',
      );
      expect(
        queryByTestID(tree.root, 'astryx-tooltip-host-surface'),
      ).toBeNull();
    });

    it('the doc-site sample reaches the host the same way', () => {
      const tree = renderWithTheme(
        <LayerProvider>
          <LayerSample />
        </LayerProvider>,
      );
      const trigger = findByTestID(tree.root, 'layer-sample-tooltip');
      stubWindowRect(trigger, 0, 100, 80, 44);
      act(() =>
        pressable(tree.root, 'layer-sample-tooltip').props.onLongPress(),
      );
      expect(
        queryByTestID(tree.root, 'astryx-tooltip-host-surface'),
      ).not.toBeNull();
    });
  });

  it('notifies touch subscribers when any touch starts under the root', () => {
    let context: LayerContextValue | null = null;
    function Subscriber() {
      context = React.useContext(LayerContext);
      return <Text testID="app">app</Text>;
    }
    const tree = renderWithTheme(
      <LayerProvider id="root">
        <Subscriber />
      </LayerProvider>,
    );
    const listener = jest.fn();
    let unsubscribe = () => {};
    act(() => {
      unsubscribe = (context as unknown as LayerContextValue).subscribeTouch(
        listener,
      );
    });
    act(() =>
      findByTestID(tree.root, 'root').props.onTouchStart({nativeEvent: {}}),
    );
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    act(() =>
      findByTestID(tree.root, 'root').props.onTouchStart({nativeEvent: {}}),
    );
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('safe bounds keep layers out of the insets that reach into the host', () => {
    expect(
      safeBounds(
        {x: 0, y: 0, width: 400, height: 800},
        {top: 47, right: 0, bottom: 34, left: 0},
        {width: 400, height: 800},
      ),
    ).toEqual({x: 0, y: 47, width: 400, height: 719});
    expect(
      safeBounds(
        {x: 0, y: 0, width: 400, height: 800},
        {top: 0, right: 0, bottom: 0, left: 0},
        {width: 400, height: 800},
      ),
    ).toEqual({x: 0, y: 0, width: 400, height: 800});
    expect(
      safeBounds(
        {x: 0, y: 60, width: 400, height: 700},
        {top: 47, right: 0, bottom: 34, left: 0},
        {width: 400, height: 800},
      ),
    ).toEqual({x: 0, y: 0, width: 400, height: 700});
    // G2: a host beyond the window's edge (a stage further down or up a scrolled page) takes no inset at that edge.
    expect(
      safeBounds(
        {x: 0, y: 1400, width: 400, height: 144},
        {top: 47, right: 0, bottom: 34, left: 0},
        {width: 400, height: 800},
      ),
    ).toEqual({x: 0, y: 0, width: 400, height: 144});
    expect(
      safeBounds(
        {x: 0, y: -600, width: 400, height: 144},
        {top: 47, right: 0, bottom: 34, left: 0},
        {width: 400, height: 800},
      ),
    ).toEqual({x: 0, y: 0, width: 400, height: 144});
    // An edge inside the band takes the part of the inset that reaches it.
    expect(
      safeBounds(
        {x: 0, y: 30, width: 400, height: 760},
        {top: 47, right: 0, bottom: 34, left: 0},
        {width: 400, height: 800},
      ),
    ).toEqual({x: 0, y: 17, width: 400, height: 719});
  });

  it('clear bounds: the safe area less the app’s chrome (a navigation bar, a tab bar) for anchored surfaces; absent without chrome', () => {
    const frames: Array<LayerFrame | null> = [];
    function Probe(): null {
      frames.push(useLayerFrame());
      return null;
    }
    function Presenter(): null {
      const layer = useLayer();
      React.useEffect(() => layer.present('probe', () => <Probe />), [layer]);
      return null;
    }
    const insets = {top: 47, right: 0, bottom: 34, left: 0};
    renderWithTheme(
      <InsetsProvider insets={insets} chrome={{top: 56, bottom: 49}}>
        <LayerProvider>
          <Presenter />
        </LayerProvider>
      </InsetsProvider>,
    );
    const withBars = frames.at(-1)!;
    expect(withBars.safe.y).toBe(47);
    expect(withBars.clear).toEqual({
      x: 0,
      y: 47 + 56,
      width: withBars.safe.width,
      height: withBars.safe.height - 56 - 49,
    });
    frames.length = 0;
    renderWithTheme(
      <InsetsProvider insets={insets}>
        <LayerProvider>
          <Presenter />
        </LayerProvider>
      </InsetsProvider>,
    );
    expect(frames.at(-1)!.clear).toBeUndefined();
  });

  it('id → testID + nativeID on the root; isHidden hides the root and keeps the app mounted', () => {
    const tree = renderWithTheme(
      <LayerProvider id="layers" isHidden>
        <Text testID="app">app</Text>
      </LayerProvider>,
    );
    const root = findByTestID(tree.root, 'layers');
    expect(root.props.nativeID).toBe('layers');
    expect(flattenedStyle(root).display).toBe('none');
    expect(root.props.accessibilityElementsHidden).toBe(true);
    expect(root.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(queryByTestID(tree.root, 'app')).not.toBeNull();
  });

  it('accessibility: adds no element of its own', () => {
    const tree = renderWithTheme(
      <LayerProvider id="layers">
        <Text accessible>app</Text>
      </LayerProvider>,
    );
    expect(findByTestID(tree.root, 'layers').props.accessible).toBeUndefined();
    expect(focusableNodes(tree.root)).toHaveLength(1);
  });

  it('two themes: the tooltip surface reads the theme; renders with no AstryxProvider', () => {
    function Shown() {
      const ref = React.useRef<HostInstance>(null);
      const trigger = useTooltipTrigger('Words', ref);
      React.useEffect(() => {
        (ref.current as unknown as {measureInWindow: Measure}).measureInWindow =
          callback => callback(10, 200, 80, 44);
        trigger.onLongPress?.();
      }, [trigger]);
      return (
        <Pressable ref={ref} {...trigger}>
          <Text>t</Text>
        </Pressable>
      );
    }
    // maxWidth is six `space.s12` steps; both themes share that spacing scale, so it may stay equal.
    expectTwoThemes(
      <LayerProvider>
        <Shown />
      </LayerProvider>,
      root => [findByTestID(root, 'astryx-tooltip-host-surface')],
      {allowEqual: ['maxWidth']},
    );
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <LayerProvider>
          <LayerSample presentOnMount />
        </LayerProvider>,
      );
    });
    expect(queryByTestID(tree!.root, 'layer-sample-note')).not.toBeNull();
  });
});
