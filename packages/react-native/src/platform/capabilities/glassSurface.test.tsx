// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * GlassSurface, GlassGroup and the chrome glass adapter: which paint a chrome surface takes (the
 * platform's glass view with the content inside it, the MaterialView behind it, the translucent fill, the solid surface
 * with the reference app's edges), the chrome tint, the platform's GlassContainerView under a group, and when the
 * platform's glass and scroll-edge views are used (exported, registered, glass drawn, the platform on). Render-model
 * facts with the recording platform; what UIKit draws is the Simulator's. The glass-view cases run once the platform
 * root exports that view (`itWithGlassView`).
 */
import React from 'react';
import {Animated, Platform, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import * as platformRoot from '../../../platform/src/index';
import {GlassContainerView} from '../../../platform/src/index';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  itWithScrollEdgeView,
  RECORDED_GLASS_CONTAINER,
  RECORDED_MATERIAL,
  type RecordingChromeViews,
  type RecordingPlatform,
} from '../../../test/capabilities';
import {fakeAccessibilityInfo} from '../../../test/fakeAccessibilityInfo';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../../platform/src/testing/index';
import {flattenedStyle, renderWithTheme} from '../../../test/render';
import {useAstryx, type Astryx} from '../../theme/useAstryx';
import {AstryxCapabilitiesProvider} from './context';
import {
  nativeChromeViews,
  platformGlassProps,
  useGlassContainer,
  useGlassView,
  useScrollEdge,
} from './glassEngine';
import {
  GlassGroup,
  GlassSurface,
  useGlassPaint,
  type GlassPaintState,
} from './GlassSurface';
import {
  CHROME_GLASS_TINT_ALPHA,
  chromeGlassTint,
  SHOW_BORDERS_EDGE,
  SHOW_BORDERS_EDGE_WIDTH,
} from './GlassSurface.styles';
import type {SurfaceMaterial} from './types';

const byName = (root: ReactTestInstance, name: string) =>
  root.findAll(
    node => (node.type as {displayName?: string}).displayName === name,
  );

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const recordings: RecordingPlatform[] = [];
afterEach(() => {
  while (recordings.length > 0) {
    recordings.pop()!.restore();
  }
});

/** Renders with the recording platform (its material view, plus `views`); `null` is the platform off. */
function render(
  node: React.ReactElement,
  views: RecordingChromeViews | null,
  surfaceMaterial: SurfaceMaterial = 'opaque',
  adjust?: (recording: RecordingPlatform) => void,
) {
  const recording = createRecordingPlatform(views ?? {});
  recordings.push(recording);
  adjust?.(recording);
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider
      isPlatformEnabled={views !== null}
      isHapticsEnabled={false}
      surfaceMaterial={surfaceMaterial}>
      {node}
      <Probe onValue={value => (a = value)} />
    </AstryxCapabilitiesProvider>,
  );
  return {tree, a: a as Astryx, recording};
}

const surface = (
  props: Partial<React.ComponentProps<typeof GlassSurface>> = {},
) => (
  <GlassSurface testID="s" cornerRadius={20} isInteractive {...props}>
    <Text testID="content">Tabs</Text>
  </GlassSurface>
);

const host = (root: ReactTestInstance, testID: string) =>
  root.findAll(
    node => typeof node.type === 'string' && node.props.testID === testID,
  )[0]!;

describe('chrome glass tint', () => {
  it('is backgroundSurface at 0.6 (the reference app’s surfaceTint)', () => {
    expect(CHROME_GLASS_TINT_ALPHA).toBe(0.6);
    expect(
      chromeGlassTint({
        tokens: {color: {backgroundSurface: '#ffffff'}},
      } as never),
    ).toBe('#ffffff99');
    // A colour with its own alpha keeps 0.6 of it; a platform colour handle is left as it is.
    expect(
      chromeGlassTint({
        tokens: {color: {backgroundSurface: '#00000080'}},
      } as never),
    ).toBe('#0000004d');
    const handle = {semantic: ['systemBackground']};
    expect(
      chromeGlassTint({tokens: {color: {backgroundSurface: handle}}} as never),
    ).toBe(handle);
  });
});

describe('useGlassPaint and GlassSurface', () => {
  itWithGlassView(
    'with the platform’s glass view: the surface is the glass and its content sits inside it, tinted, interactive',
    () => {
      const {tree, a} = render(surface(), {glassView: true});
      const [glass] = glassViews(tree.root);
      expect(glass).toBeDefined();
      expect(glass!.props).toMatchObject({
        testID: 's',
        variant: 'regular',
        interactive: true,
        cornerRadius: 20,
        materialized: true,
        colorScheme: 'light',
        tint: chromeGlassTint(a),
      });
      expect(
        glass!.findAll(node => node.props.testID === 'content').length,
      ).toBeGreaterThan(0);
      expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
    },
  );

  itWithGlassView(
    'passes the layout spring, materialize, the morph and its progress to the glass view; a capsule as such',
    () => {
      const morphFrom = {x: 0, y: 0, width: 300, height: 44, cornerRadius: 22};
      const morphTo = {
        x: 256,
        y: 0,
        width: 44,
        height: 44,
        cornerRadius: 'capsule' as const,
      };
      const {tree} = render(
        surface({
          cornerRadius: 'capsule',
          animatesLayout: true,
          isMaterialized: false,
          morph: {from: morphFrom, to: morphTo},
          progress: 0.5,
          intensity: 'thin',
          tint: '#ff000080',
          variant: 'clear',
        }),
        {glassView: true},
      );
      // The platform's own prop names: the adapter maps the library's onto them.
      const props = glassViews(tree.root)[0]!.props;
      expect(props).toMatchObject({
        cornerRadius: 'capsule',
        animatesLayout: true,
        materialized: false,
        morphFrom,
        morphTo,
        progress: 0.5,
        intensity: 'thin',
        tint: '#ff000080',
        variant: 'clear',
        colorScheme: 'light',
      });
      // The library's own names stay on its side of the seam.
      for (const key of [
        'morph',
        'isInteractive',
        'isMaterialized',
        'appearance',
      ]) {
        expect(props[key]).toBeUndefined();
      }
      expect(props.interactive).toBe(true);
    },
  );

  itWithGlassView(
    'a native-driver progress reaches the glass view through its Animated wrapper (made once per view)',
    () => {
      const progress = new Animated.Value(0.25);
      const {tree} = render(
        surface({
          morph: {
            from: {x: 0, y: 0, width: 300, height: 44},
            to: {x: 256, y: 0, width: 44, height: 44},
          },
          progress,
        }),
        {glassView: true},
      );
      expect(glassViews(tree.root)[0]!.props.progress).toBe(0.25);
    },
  );

  itWithGlassView('tint={null} leaves the glass untinted', () => {
    const {tree} = render(surface({tint: null}), {glassView: true});
    expect(glassViews(tree.root)[0]!.props.tint).toBeUndefined();
  });

  it('maps the library’s props onto the platform’s (pure)', () => {
    expect(
      platformGlassProps({
        isInteractive: true,
        morph: {
          from: {x: 0, y: 0, width: 1, height: 1},
          to: {x: 1, y: 1, width: 2, height: 2},
        },
      }),
    ).toEqual({
      interactive: true,
      morphFrom: {x: 0, y: 0, width: 1, height: 1},
      morphTo: {x: 1, y: 1, width: 2, height: 2},
    });
    expect(
      platformGlassProps({progress: 0.5, cornerRadius: 'capsule'}),
    ).toEqual({progress: 0.5, cornerRadius: 'capsule'});
    expect(
      platformGlassProps({isMaterialized: false, appearance: 'dark'}),
    ).toEqual({materialized: false, colorScheme: 'dark'});
  });

  it('glass drawn but no glass view registered: the MaterialView behind the content, with the chrome tint', () => {
    const {tree, a} = render(surface(), {});
    expect(glassViews(tree.root)).toHaveLength(0);
    const material = byName(tree.root, RECORDED_MATERIAL)[0]!;
    expect(material.props).toMatchObject({
      testID: 's-material',
      variant: 'glass',
      interactive: true,
      cornerRadius: 20,
      glassTint: chromeGlassTint(a),
      pointerEvents: 'none',
    });
    expect(
      material.findAll(node => node.props.testID === 'content'),
    ).toHaveLength(0);
    // The content is the surface's own child, beside the material layer.
    expect(
      host(tree.root, 's').findAll(node => node.props.testID === 'content')
        .length,
    ).toBeGreaterThan(0);
  });

  it('a registered glass view replaces the MaterialView behind the content (one glass view, no material)', () => {
    const {tree} = render(surface(), {glassView: true});
    expect(glassViews(tree.root)).toHaveLength(1);
    expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
  });

  it('the platform off (Jest without the platform, Android, `isPlatformEnabled={false}`): the translucent fill behind the content', () => {
    const {tree} = render(surface(), null);
    expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
    expect(glassViews(tree.root)).toHaveLength(0);
    expect(
      String(flattenedStyle(host(tree.root, 's-material')).backgroundColor),
    ).toMatch(/^#[0-9a-f]{8}$/i);
  });

  it('no material view registered (an older binary, Android): the translucent fill too, even with a glass view', () => {
    const {tree} = render(surface(), {glassView: true}, 'opaque', recording => {
      recording.available.material = false;
    });
    expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
    expect(glassViews(tree.root)).toHaveLength(0);
    expect(
      String(flattenedStyle(host(tree.root, 's-material')).backgroundColor),
    ).toMatch(/^#[0-9a-f]{8}$/i);
  });

  it('Reduce Transparency: the solid surface with a borderEmphasized edge, no glass (the reference app)', () => {
    const {tree, a} = render(surface(), {glassView: true});
    act(() => fakeAccessibilityInfo.set('reduceTransparency', true));
    expect(glassViews(tree.root)).toHaveLength(0);
    expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
    expect(flattenedStyle(host(tree.root, 's'))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.tokens.color.borderEmphasized,
      borderRadius: 20,
    });
  });

  it('Increase Contrast: the solid surface with a textSecondary edge (the reference app’s strong edge)', () => {
    const {tree, a} = render(surface(), {glassView: true});
    act(() => fakeAccessibilityInfo.set('increaseContrast', true));
    expect(glassViews(tree.root)).toHaveLength(0);
    expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
    expect(flattenedStyle(host(tree.root, 's'))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderColor: a.tokens.color.textSecondary,
    });
  });

  describe('settings from the platform’s accessibility settings module', () => {
    const withModule = () => {
      mockPlatform({accessibilitySettings: 'current'});
    };

    it('reaches useAstryx: Show Borders, Reduce Bright Effects and Prefer Cross-Fade Transitions, live', () => {
      const {tree} = render(surface(), null, 'opaque', withModule);
      let a: Astryx | undefined;
      const probe = renderWithTheme(<Probe onValue={value => (a = value)} />);
      expect(a).toMatchObject({
        isShowBorders: false,
        isReduceBrightEffects: false,
        prefersCrossFadeTransitions: false,
      });
      act(() =>
        scriptAccessibilitySettings({
          isShowBorders: true,
          isReduceBrightEffects: true,
          prefersCrossFadeTransitions: true,
        }),
      );
      expect(a).toMatchObject({
        isShowBorders: true,
        isReduceBrightEffects: true,
        prefersCrossFadeTransitions: true,
      });
      act(() => {
        probe.unmount();
        tree.unmount();
      });
    });

    it('Show Borders: an interactive drawn surface keeps the system glass outline (0.5 pt, near-black in light); a non-interactive one keeps the hairline', () => {
      const {tree, a} = render(
        <>
          {surface()}
          {surface({testID: 'still', isInteractive: false})}
        </>,
        null,
        'opaque',
        withModule,
      );
      expect(flattenedStyle(host(tree.root, 's'))).toMatchObject({
        borderColor: a.border(),
      });
      act(() => scriptAccessibilitySettings({isShowBorders: true}));
      expect(flattenedStyle(host(tree.root, 's'))).toMatchObject({
        borderWidth: SHOW_BORDERS_EDGE_WIDTH,
        borderColor: SHOW_BORDERS_EDGE.light,
      });
      expect(flattenedStyle(host(tree.root, 'still'))).toMatchObject({
        borderColor: a.border(),
      });
    });

    it('Show Borders under material="opaque": the visible edge instead of the hairline', () => {
      const {tree, a} = render(
        surface({material: 'opaque'}),
        {glassView: true},
        'opaque',
        withModule,
      );
      act(() => scriptAccessibilitySettings({isShowBorders: true}));
      expect(flattenedStyle(host(tree.root, 's'))).toMatchObject({
        backgroundColor: a.tokens.color.backgroundSurface,
        borderColor: SHOW_BORDERS_EDGE.light,
      });
    });

    itWithGlassView(
      'Show Borders leaves the platform’s glass view alone (the system outlines it itself, iOS 26.2 Simulator)',
      () => {
        const {tree} = render(
          surface(),
          {glassView: true},
          'opaque',
          withModule,
        );
        act(() => scriptAccessibilitySettings({isShowBorders: true}));
        const [glass] = glassViews(tree.root);
        expect(glass).toBeDefined();
        expect(flattenedStyle(glass!)).not.toHaveProperty('borderWidth');
      },
    );
  });

  it('material="opaque": the solid surface with the hairline, plus the caller’s opaque style', () => {
    const {tree, a} = render(
      surface({material: 'opaque', opaqueStyle: {opacity: 0.5}}),
      {glassView: true},
    );
    expect(flattenedStyle(host(tree.root, 's'))).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      borderColor: a.border(),
      opacity: 0.5,
    });
  });

  describe('paint states', () => {
    const states: GlassPaintState[] = [];
    function Paint({material}: {material?: SurfaceMaterial}) {
      states.push(useGlassPaint(material !== undefined ? {material} : {}));
      return null;
    }
    beforeEach(() => {
      states.length = 0;
    });

    it('chrome asks for the material whatever the provider’s default paint: native with the material view, else translucent', () => {
      render(<Paint />, {}, 'opaque');
      render(<Paint />, null);
      render(<Paint material="translucent" />, {glassContainer: true});
      expect(states.map(state => state.paint)).toEqual([
        'native',
        'translucent',
        'translucent',
      ]);
      expect(states.every(state => state.opaqueReason === null)).toBe(true);
    });

    itWithGlassView(
      'glass where the platform’s glass view is registered',
      () => {
        render(<Paint />, {glassView: true}, 'opaque');
        expect(states.map(state => state.paint)).toEqual(['glass']);
      },
    );
  });

  it('a capsule in the drawn paints takes half the measured short side', () => {
    const {tree} = render(surface({cornerRadius: 'capsule'}), null);
    act(() =>
      host(tree.root, 's').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 62}},
      }),
    );
    expect(flattenedStyle(host(tree.root, 's')).borderRadius).toBe(31);
  });

  it('a capsule behind the MaterialView takes half the measured short side too', () => {
    const {tree} = render(surface({cornerRadius: 'capsule'}), {});
    act(() =>
      host(tree.root, 's').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 44}},
      }),
    );
    expect(byName(tree.root, RECORDED_MATERIAL)[0]!.props.cornerRadius).toBe(
      22,
    );
  });

  it('isMaterialized={false} drops the drawn glass and keeps the content', () => {
    const {tree} = render(surface({isMaterialized: false}), {});
    expect(byName(tree.root, RECORDED_MATERIAL)).toHaveLength(0);
    expect(
      tree.root.findAll(node => node.props.testID === 'content').length,
    ).toBeGreaterThan(0);
  });
});

describe('GlassGroup', () => {
  it('the platform’s GlassContainerView (spacing s2 by default) under the material paint', () => {
    const grouped = render(
      <GlassGroup testID="g">
        <Text>Pill</Text>
      </GlassGroup>,
      {glassContainer: true},
    );
    const container = byName(grouped.tree.root, RECORDED_GLASS_CONTAINER)[0]!;
    expect(container).toBeDefined();
    expect(
      grouped.tree.root.findAllByType(GlassContainerView)[0]!.props,
    ).toMatchObject({spacing: grouped.a.tokens.space.s2, testID: 'g'});
    expect(
      container.findAll(node => node.props.children === 'Pill').length,
    ).toBeGreaterThan(0);
    const spaced = render(
      <GlassGroup spacing={12}>
        <Text>Pill</Text>
      </GlassGroup>,
      {glassContainer: true},
    );
    expect(
      spaced.tree.root.findAllByType(GlassContainerView)[0]!.props.spacing,
    ).toBe(12);
  });

  itWithGlassView(
    'the container holds the glass views (their shapes blend)',
    () => {
      const {tree} = render(<GlassGroup>{surface()}</GlassGroup>, {
        glassView: true,
        glassContainer: true,
      });
      expect(
        glassViews(byName(tree.root, RECORDED_GLASS_CONTAINER)[0]!),
      ).toHaveLength(1);
    },
  );

  it('a plain View without a registered container, with the platform off, or under an opaque paint', () => {
    const unregistered = render(
      <GlassGroup testID="g">
        <Text>Pill</Text>
      </GlassGroup>,
      {},
    );
    expect(
      unregistered.tree.root.findAllByType(GlassContainerView),
    ).toHaveLength(0);
    expect(host(unregistered.tree.root, 'g')).toBeDefined();
    expect(
      byName(
        render(
          <GlassGroup>
            <Text>Pill</Text>
          </GlassGroup>,
          null,
        ).tree.root,
        RECORDED_GLASS_CONTAINER,
      ),
    ).toHaveLength(0);
    expect(
      byName(
        render(
          <GlassGroup material="translucent">
            <Text>Pill</Text>
          </GlassGroup>,
          {glassContainer: true},
        ).tree.root,
        RECORDED_GLASS_CONTAINER,
      ),
    ).toHaveLength(0);
    const opaque = render(
      <GlassGroup>
        <Text>Pill</Text>
      </GlassGroup>,
      {glassContainer: true},
    );
    act(() => fakeAccessibilityInfo.set('reduceTransparency', true));
    expect(byName(opaque.tree.root, RECORDED_GLASS_CONTAINER)).toHaveLength(0);
  });
});

describe('the chrome glass adapter (glassEngine)', () => {
  type Views = {glass: boolean; edge: boolean; container: boolean};
  function Read({onValue}: {onValue: (views: Views) => void}) {
    onValue({
      glass: useGlassView() !== null,
      edge: useScrollEdge() !== null,
      container: useGlassContainer() !== null,
    });
    return null;
  }
  const read = (
    views: RecordingChromeViews | null,
    adjust?: (recording: RecordingPlatform) => void,
  ) => {
    let value: Views = {glass: false, edge: false, container: false};
    const recording = createRecordingPlatform(views ?? {});
    recordings.push(recording);
    adjust?.(recording);
    renderWithTheme(
      <AstryxCapabilitiesProvider
        isPlatformEnabled={views !== null}
        isHapticsEnabled={false}>
        <Read onValue={v => (value = v)} />
      </AstryxCapabilitiesProvider>,
    );
    return value;
  };

  it('reads the platform root’s NativeGlassView and NativeScrollEdgeView (and their probes) in one place', () => {
    const views = nativeChromeViews();
    expect(views.GlassView).toBe(platformRoot.NativeGlassView);
    expect(views.ScrollEdgeView).toBe(platformRoot.NativeScrollEdgeView);
    expect(views.isNativeGlassViewAvailable).toBe(
      platformRoot.isNativeGlassViewAvailable,
    );
    expect(views.isNativeScrollEdgeViewAvailable).toBe(
      platformRoot.isNativeScrollEdgeViewAvailable,
    );
  });

  it('the glass container where it is registered and the platform is on', () => {
    expect(read(null).container).toBe(false);
    expect(read({}).container).toBe(false);
    expect(read({glassContainer: true}).container).toBe(true);
  });

  itWithGlassView(
    'the glass view only when registered, glass draws and the platform is on',
    () => {
      expect(read(null).glass).toBe(false);
      expect(read({}).glass).toBe(false);
      expect(read({glassView: true}).glass).toBe(true);
      expect(
        read(
          {glassView: true},
          recording => (recording.available.material = false),
        ).glass,
      ).toBe(false);
    },
  );

  itWithScrollEdgeView(
    'the scroll-edge view only when registered, the system draws the effect (iOS 26+) and the platform is on; not gated on glass',
    () => {
      const version = jest
        .spyOn(Platform, 'Version', 'get')
        .mockReturnValue('26.0' as never);
      try {
        expect(read(null).edge).toBe(false);
        expect(read({}).edge).toBe(false);
        expect(read({scrollEdgeView: true}).edge).toBe(true);
        // Glass not drawing (no material view, Reduce Transparency) leaves UIKit's scroll-edge effect available.
        expect(
          read(
            {scrollEdgeView: true},
            recording => (recording.available.material = false),
          ).edge,
        ).toBe(true);
        // Below iOS 26 the system draws no edge effect: drawn chrome paints its own band instead.
        version.mockReturnValue('18.4' as never);
        expect(read({scrollEdgeView: true}).edge).toBe(false);
      } finally {
        version.mockRestore();
      }
    },
  );
});
