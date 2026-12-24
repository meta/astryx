// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Switch. These tests check what the view tree sets (system switch props, row layout, names, hints, announcement
 * calls), not what VoiceOver or TalkBack read or what a device draws. Jest resolves `./Switch` to the iOS view; the
 * Android view is loaded with Platform mocked (section 8.1 item 6).
 */
import React from 'react';
import {processColor} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {finger} from '../../test/responder';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {
  createRecordingPlatform,
  type RecordingPlatform,
} from '../../test/capabilities';
import {
  GestureOwnerContext,
  createGestureOwnerRegistry,
} from '../platform/gestureOwner';
import {
  SWITCH_DRAG,
  switchDragAxis,
  switchDragProgress,
  switchDragRelease,
  switchOwns,
} from './internal/drag';
import {FormInteractionContext} from '../internal/interaction';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Switch} from './Switch';
import {SWITCH_CONTRACT} from './Switch.contract';
import {examples} from './Switch.examples';
import {
  SWITCH_THUMB_DP,
  SWITCH_TRACK_DP,
  switchKeepsSystemControl,
} from './Switch.styles';
import {themeFixtures} from '../../test/themes';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {boundaryColor, contrastOf} from '../theme/contrast';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {switchThumbRest, switchThumbTravel} from './Switch.styles';

// The test renderer has no native animation driver: a natively driven value never re-renders the view it moves.
jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

/** A colour in any notation (the track's motion value reads as rgba()) as #rrggbbaa. */
function hexOf(color: unknown): string {
  const argb = (processColor(color as string) as number) >>> 0;
  const part = (shift: number) =>
    ((argb >>> shift) & 0xff).toString(16).padStart(2, '0');
  return `#${part(16)}${part(8)}${part(0)}${part(24)}`;
}

/** The drawn thumb's transform (translateX, scale) as the test renderer resolves it. */
function thumbTransform(thumb: ReactTestInstance): {
  translateX: number;
  scale: number;
} {
  const transform =
    (flattenedStyle(thumb).transform as
      Array<{translateX?: number; scale?: number}> | undefined) ?? [];
  return {
    translateX:
      transform.find(entry => entry.translateX !== undefined)?.translateX ?? 0,
    scale: transform.find(entry => entry.scale !== undefined)?.scale ?? 1,
  };
}

/** The provider's native opt-in for Switch: the system switch (UISwitch / Material switch) instead of the drawn one. */
function optIn(node: React.ReactElement): React.ReactElement {
  return (
    <AstryxCapabilitiesProvider
      nativePresentation={{Switch: 'adaptive-native'}}>
      {node}
    </AstryxCapabilitiesProvider>
  );
}

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderSwitch(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    optIn(
      <>
        {node}
        <Probe onValue={value => (a = value)} />
      </>,
    ),
  );
  return {tree, a: a as Astryx, row: () => findByTestID(tree.root, 's')};
}

/** The RN Switch component (its props are the ones the library passes). */
function rnSwitch(root: ReactTestInstance): ReactTestInstance {
  return root.find(
    node =>
      typeof node.type !== 'string' &&
      typeof node.props.onValueChange === 'function',
  );
}

describe('Switch: the system switch (a native opt-in)', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md by default; labelPosition/labelSpacing are Android-only (upstream onlyOn); base props on the root', () => {
    expect(SWITCH_CONTRACT.core.size?.default).toBe('md');
    expect(SWITCH_CONTRACT.platforms).toEqual({
      ios: [],
      android: ['labelPosition', 'labelSpacing'],
    });
    expect(SWITCH_CONTRACT.baseTarget).toBe('root');
  });

  it('toggling the system switch or tapping the row calls onChange(checked) and marks the form interacted', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const {tree, row} = renderSwitch(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <Switch id="s" label="Wi-Fi" value={false} onChange={onChange} />
      </FormInteractionContext.Provider>,
    );
    act(() => rnSwitch(tree.root).props.onValueChange(true));
    expect(onChange).toHaveBeenLastCalledWith(true);
    press(row());
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(markInteracted).toHaveBeenCalled();
  });

  it('tinted from tokens: accent track on, the theme off track (Neutral override: borderEmphasized), surface thumb (core thumbOn/thumbOff); disabled uses the muted pair', () => {
    const {tree, a} = renderSwitch(
      <Switch id="s" label="x" value onChange={() => undefined} />,
    );
    const sw = rnSwitch(tree.root);
    // Neutral's theme component override (DECISIONS I13): the off track is `color.borderEmphasized` (core `--color-background-gray`).
    expect(sw.props.trackColor).toEqual({
      false: a.tokens.color.borderEmphasized,
      true: a.tokens.color.accent,
    });
    // iOS keeps the system thumb (audit D10); Android's surface thumb is in the alignment tests.
    expect(sw.props.thumbColor).toBeUndefined();
    expect(sw.props.ios_backgroundColor).toBe(a.tokens.color.borderEmphasized);
    const disabled = renderSwitch(
      <Switch id="s" label="x" value onChange={() => undefined} isDisabled />,
    );
    // iOS: UISwitch dims itself, so the disabled system switch keeps the resting pair (audit W2).
    expect(rnSwitch(disabled.tree.root).props.trackColor).toEqual({
      false: a.tokens.color.borderEmphasized,
      true: a.tokens.color.accent,
    });
    expect(rnSwitch(disabled.tree.root).props.disabled).toBe(true);
    // With a disabled reason the switch is not disabled natively (not dimmed), so the muted pair draws the state.
    const explained = renderSwitch(
      <Switch
        id="s"
        label="x"
        value
        onChange={() => undefined}
        isDisabled
        disabledMessage="Managed"
      />,
    );
    expect(rnSwitch(explained.tree.root).props.trackColor).toEqual({
      false: a.tokens.color.backgroundMuted,
      true: a.tokens.color.accentMuted,
    });
  });

  it('iOS: where the white system thumb would vanish on the accent (Neutral dark), the on track is the system green', () => {
    const dark = renderWithTheme(
      optIn(<Switch id="s" label="x" value onChange={() => undefined} />),
      {mode: 'dark'},
    );
    const props = rnSwitch(dark.root).props;
    expect(props.trackColor.true).toBeUndefined();
    expect(props.trackColor.false).toBeDefined();
    const light = renderSwitch(
      <Switch id="s" label="x" value onChange={() => undefined} />,
    );
    expect(rnSwitch(light.tree.root).props.trackColor.true).toBe(
      light.a.tokens.color.accent,
    );
  });

  it('themes round: the off track follows each theme (Matcha, Chocolate) in both appearances, not one fixed grey-blue', () => {
    const seen = new Set<unknown>();
    for (const theme of ['matcha', 'chocolate'] as const) {
      for (const mode of ['light', 'dark'] as const) {
        let a: Astryx | undefined;
        const tree = renderWithTheme(
          optIn(
            <>
              <Switch
                id="s"
                label="x"
                value={false}
                onChange={() => undefined}
              />
              <Probe onValue={value => (a = value)} />
            </>,
          ),
          {theme, mode},
        );
        const off = rnSwitch(tree.root).props.trackColor.false;
        // Light: the theme's own grey. Dark: that grey mixed up to 3:1 over the surface (theme/contrast, VA-29).
        expect(off).toBe(
          boundaryColor(
            a as Astryx,
            (a as Astryx).tokens.color.backgroundGray,
            (a as Astryx).tokens.color.backgroundSurface,
          ),
        );
        if (mode === 'light') {
          expect(off).toBe((a as Astryx).tokens.color.backgroundGray);
        } else {
          expect(
            contrastOf(off, (a as Astryx).tokens.color.backgroundSurface)!,
          ).toBeGreaterThanOrEqual(3);
        }
        expect(off).not.toBe((a as Astryx).tokens.color.track);
        expect(rnSwitch(tree.root).props.ios_backgroundColor).toBe(off);
        seen.add(off);
        act(() => tree.unmount());
      }
    }
    expect(seen.size).toBe(4);
  });

  it('isDisabled with a reason stays enabled for the hint and long press, but blocks changes; isLoading blocks and is busy', () => {
    const onChange = jest.fn();
    const {tree} = renderSwitch(
      <Switch
        id="s"
        label="AirDrop"
        value={false}
        onChange={onChange}
        isDisabled
        disabledMessage="Set by IT"
      />,
    );
    const sw = rnSwitch(tree.root);
    expect(sw.props.disabled).toBeUndefined();
    expect(sw.props.accessibilityHint).toBe('Set by IT');
    expect(sw.props.accessibilityState).toMatchObject({
      disabled: true,
      checked: false,
    });
    act(() => sw.props.onValueChange(true));
    expect(onChange).not.toHaveBeenCalled();
    const loading = renderSwitch(
      <Switch id="s" label="x" value onChange={onChange} isLoading />,
    );
    act(() => rnSwitch(loading.tree.root).props.onValueChange(false));
    expect(onChange).not.toHaveBeenCalled();
    expect(rnSwitch(loading.tree.root).props.accessibilityState).toMatchObject({
      busy: true,
    });
  });

  it('iOS view: the system toggle row (label leading, spread) and a floor-tall row', () => {
    const {row} = renderSwitch(
      <Switch id="s" label="x" value onChange={() => undefined} />,
    );
    const style = flattenedStyle(row());
    expect(style.flexDirection).toBe('row-reverse');
    expect(style.justifyContent).toBe('space-between');
    expect(style.minHeight).toBe(MIN_TOUCH_TARGET);
  });

  it('large text: the label takes the whole row and the switch sits under it, so the label breaks between words', () => {
    const at = (textScale: number) =>
      renderWithTheme(
        optIn(
          <Switch
            id="s"
            label="Notifications"
            description="Alerts for new replies"
            value
            onChange={() => undefined}
          />,
        ),
        {textScale},
      );
    const labelColumn = (root: ReactTestInstance) => {
      let node: ReactTestInstance | null = findByText(root, 'Notifications');
      while (
        node !== null &&
        !(
          typeof node.type === 'string' &&
          flattenedStyle(node).flexShrink === 1 &&
          flattenedStyle(node).minWidth === 0
        )
      ) {
        node = node.parent;
      }
      return node;
    };
    // Default size: one row; the label column may shrink to the row (minWidth 0) beside the switch.
    const normal = at(1);
    expect(flattenedStyle(findByTestID(normal.root, 's')).flexDirection).toBe(
      'row-reverse',
    );
    expect(labelColumn(normal.root)).not.toBeNull();
    // At the stacking threshold and beyond: label on top across the row, the switch under it at the start edge.
    for (const textScale of [1.6, 3.1]) {
      const large = at(textScale);
      expect(flattenedStyle(findByTestID(large.root, 's'))).toMatchObject({
        flexDirection: 'column-reverse',
        alignItems: 'stretch',
        alignSelf: 'stretch',
        minHeight: MIN_TOUCH_TARGET,
      });
      const sw = rnSwitch(large.root);
      expect(
        large.root.findAll(
          node =>
            typeof node.type === 'string' &&
            flattenedStyle(node).alignSelf === 'flex-start' &&
            node.findAll(inner => inner === sw).length > 0,
        ).length,
      ).toBeGreaterThan(0);
      expect(labelColumn(large.root)).not.toBeNull();
      // The words keep growing (no cap) and stay the switch's accessible name.
      expect(
        findByText(large.root, 'Notifications').props.numberOfLines,
      ).toBeUndefined();
      expect(sw.props.accessibilityLabel).toBe('Notifications');
    }
  });

  it('Android view: labelPosition and labelSpacing lay out the row (Platform mocked, isolated registry)', () => {
    jest.isolateModules(() => {
      jest.doMock('react-native/Libraries/Utilities/Platform', () => {
        const actual = jest.requireActual(
          'react-native/Libraries/Utilities/Platform',
        );
        return {
          ...actual,
          __esModule: true,
          default: {
            ...actual.default,
            OS: 'android',
            select: (map: Record<string, unknown>) =>
              map.android ?? map.default,
          },
        };
      });
      const ReactIsolated = require('react') as typeof React;
      const {Switch: AndroidSwitch} =
        require('./Switch.android') as typeof import('./Switch.android');
      const {renderWithTheme: render, flattenedStyle: flat} =
        require('../../test/render') as typeof import('../../test/render');
      const {act: isolatedAct} =
        require('react-test-renderer') as typeof import('react-test-renderer');
      const rowOf = (tree: renderer.ReactTestRenderer) =>
        tree.root.find(
          node => node.props.testID === 's' && typeof node.type === 'string',
        );
      const defaults = render(
        ReactIsolated.createElement(AndroidSwitch, {
          id: 's',
          label: 'x',
          value: true,
          onChange: () => undefined,
        }),
      );
      expect(flat(rowOf(defaults)).flexDirection).toBe('row');
      expect(flat(rowOf(defaults)).justifyContent).toBeUndefined();
      const spread = render(
        ReactIsolated.createElement(AndroidSwitch, {
          id: 's',
          label: 'x',
          value: true,
          onChange: () => undefined,
          labelPosition: 'start',
          labelSpacing: 'spread',
        }),
      );
      expect(flat(rowOf(spread)).flexDirection).toBe('row-reverse');
      expect(flat(rowOf(spread)).justifyContent).toBe('space-between');
      isolatedAct(() => {
        defaults.unmount();
        spread.unmount();
      });
    });
    jest.dontMock('react-native/Libraries/Utilities/Platform');
  });

  it('accessibility: the system switch is the one element, named label + required + error, hinted by the description', () => {
    const {tree} = renderSwitch(
      <Switch
        id="s"
        label="Terms"
        value={false}
        onChange={() => undefined}
        isRequired
        description="Read them first"
        status={{type: 'error', message: 'Accept to continue'}}
      />,
    );
    const sw = rnSwitch(tree.root);
    expect(sw.props.accessibilityLabel).toBe(
      'Terms, required, Accept to continue, invalid',
    );
    expect(sw.props.accessibilityHint).toBe('Read them first');
    expect(
      findByText(tree.root, 'Terms').props.accessibilityElementsHidden,
    ).toBe(true);
    expect(findByText(tree.root, 'Accept to continue')).toBeTruthy();
    const plain = renderWithTheme(
      optIn(<Switch label="x" value onChange={() => undefined} />),
    );
    expectSingleFocusable(plain.root);
    expectAccessible(rnSwitchHost(plain.root), {label: 'x', accessible: true});
  });

  it('base props: id → testID + nativeID on the root row; isHidden hides it', () => {
    expect(
      renderSwitch(
        <Switch id="s" label="x" value onChange={() => undefined} />,
      ).row().props.nativeID,
    ).toBe('s');
    const hidden = renderSwitch(
      <Switch id="s" label="x" value onChange={() => undefined} isHidden />,
    ).row();
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces a status once when it appears', () => {
    const tree = renderWithTheme(
      <Switch label="x" value={false} onChange={() => undefined} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <Switch
            label="x"
            value={false}
            onChange={() => undefined}
            status={{type: 'error', message: 'Required'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Required']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Switch id="s" label="Words" value onChange={() => undefined} />,
      root => [findByText(root, 'Words'), findByTestID(root, 's')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Switch id="s" label="x" value onChange={() => undefined} />,
      );
    });
    expect(queryByTestID(tree!.root, 's')).toBeTruthy();
  });
});

describe('Switch under a theme whose full radius is no pill (round T1: Y2K)', () => {
  const nodeOf = (root: ReactTestInstance, id: string) =>
    root.find(
      node => typeof node.type === 'string' && node.props.testID === id,
    );

  it('the rule: Y2K’s radius.full is 0, so its tokens ask for a square switch; every other theme’s is a pill, so an opt-in can show the system control', () => {
    expect(themeFixtures.y2k.light.radius.full).toBe(0);
    expect([
      switchKeepsSystemControl({tokens: themeFixtures.y2k.light}, 'md'),
      switchKeepsSystemControl({tokens: themeFixtures.y2k.light}, 'sm'),
    ]).toEqual([false, false]);
    for (const entry of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        expect([
          entry.name,
          mode,
          switchKeepsSystemControl({tokens: entry.theme[mode]}, 'md'),
        ]).toEqual([entry.name, mode, entry.name !== 'y2k']);
      }
    }
  });

  it('draws a square token track and thumb (core’s md box), named and stated like the system switch; activate toggles; the row still toggles', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Switch id="s" label="Wi-Fi" value onChange={onChange} />,
      {theme: 'y2k'},
    );
    expect(
      tree.root.findAll(
        node =>
          typeof node.type !== 'string' &&
          typeof node.props.onValueChange === 'function',
      ),
    ).toHaveLength(0);
    const track = nodeOf(tree.root, 's-track');
    // Core's md track box (40 × 24 px, padding 4) and its on-state thumb (20 px), in the surface colour: laid out at the
    // start, moved to the end by its transform (the layout never changes on a toggle).
    expect(flattenedStyle(track)).toMatchObject({
      width: SWITCH_TRACK_DP.md.width,
      height: SWITCH_TRACK_DP.md.height,
      padding: SWITCH_TRACK_DP.md.inset,
      borderRadius: 0,
      justifyContent: 'flex-start',
    });
    // The track's colour is a motion value (it fades on a value change): the same colour, in the node's own notation.
    expect(processColor(flattenedStyle(track).backgroundColor as string)).toBe(
      processColor(themeFixtures.y2k.light.color.accent),
    );
    expect([
      SWITCH_TRACK_DP.md.width,
      SWITCH_TRACK_DP.md.height,
      SWITCH_TRACK_DP.md.inset,
      SWITCH_THUMB_DP.md.on,
    ]).toEqual([40, 24, 4, 20]);
    const thumb = track.find(
      node => typeof node.type === 'string' && node !== track,
    );
    expect(flattenedStyle(thumb)).toMatchObject({
      width: SWITCH_THUMB_DP.md.on,
      height: SWITCH_THUMB_DP.md.on,
      borderRadius: 0,
      backgroundColor: themeFixtures.y2k.light.color.backgroundSurface,
    });
    expect(thumbTransform(thumb)).toEqual({
      translateX: 40 - 2 * 4 - 20,
      scale: 1,
    });
    expectAccessible(track, {
      role: 'switch',
      label: 'Wi-Fi',
      state: {checked: true, disabled: false, busy: false},
      accessible: true,
    });
    expectSingleFocusable(tree.root);
    act(() =>
      track.props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(false);
    press(findByTestID(tree.root, 's'));
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('off: thumb at the start, the off track; sm uses core’s sm box; disabled blocks activate', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Switch
        id="s"
        label="Wi-Fi"
        size="sm"
        value={false}
        isDisabled
        onChange={onChange}
      />,
      {theme: 'y2k'},
    );
    const track = nodeOf(tree.root, 's-track');
    expect(flattenedStyle(track)).toMatchObject({
      width: 32,
      height: 20,
      padding: 2,
      justifyContent: 'flex-start',
    });
    const thumb = track.find(
      node => typeof node.type === 'string' && node !== track,
    );
    // Core's sm off-state thumb is 14 px (16 px when on): the 16 px box scaled to 14 about its centre, shifted back 1 px
    // so its start edge meets the inset.
    expect(flattenedStyle(thumb)).toMatchObject({
      width: SWITCH_THUMB_DP.sm.on,
      height: 16,
    });
    expect(thumbTransform(thumb)).toEqual({
      translateX: -1,
      scale: SWITCH_THUMB_DP.sm.off / SWITCH_THUMB_DP.sm.on,
    });
    expect(SWITCH_THUMB_DP.sm.off).toBe(14);
    expectAccessible(track, {
      role: 'switch',
      state: {checked: false, disabled: true},
    });
    act(() =>
      track.props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('stays drawn under a native opt-in: the system control cannot take the square shape', () => {
    const tree = renderWithTheme(
      optIn(<Switch id="s" label="Wi-Fi" value onChange={() => undefined} />),
      {theme: 'y2k'},
    );
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.testID === 's-track',
      ),
    ).toHaveLength(1);
    expect(
      tree.root.findAll(
        node =>
          typeof node.type !== 'string' &&
          typeof node.props.onValueChange === 'function',
      ),
    ).toHaveLength(0);
  });
});

describe('Switch: drawn by default (Astryx draws; native only where a theme or the provider opts in)', () => {
  const systemSwitches = (root: ReactTestInstance) =>
    root.findAll(
      node =>
        typeof node.type !== 'string' &&
        typeof node.props.onValueChange === 'function',
    );
  const trackOf = (root: ReactTestInstance, id = 's') =>
    root.find(
      node =>
        typeof node.type === 'string' && node.props.testID === `${id}-track`,
    );
  const thumbOf = (track: ReactTestInstance) =>
    track.find(node => typeof node.type === 'string' && node !== track);

  it('every theme without an opt-in draws the token switch (Neutral, the pill themes, Y2K); iOS Default (native.presentation all) shows the system switch', () => {
    for (const entry of ASTRYX_THEMES) {
      const tree = renderWithTheme(
        <Switch id="s" label="Wi-Fi" value onChange={() => undefined} />,
        {theme: entry.name},
      );
      const isSystem = entry.name === 'iosDefault';
      expect([
        entry.name,
        systemSwitches(tree.root).length,
        tree.root.findAll(
          node =>
            typeof node.type === 'string' && node.props.testID === 's-track',
        ).length,
      ]).toEqual([entry.name, isSystem ? 1 : 0, isSystem ? 0 : 1]);
      act(() => tree.unmount());
    }
  });

  it('a pill theme draws core’s md box with full-radius corners, the accent track when on and the surface thumb at the end', () => {
    const tree = renderWithTheme(
      <Switch id="s" label="Wi-Fi" value onChange={() => undefined} />,
      {theme: 'matcha'},
    );
    const t = themeFixtures.matcha.light;
    const track = trackOf(tree.root);
    expect(flattenedStyle(track)).toMatchObject({
      width: 40,
      height: 24,
      padding: 4,
      borderRadius: t.radius.full,
      justifyContent: 'flex-start',
    });
    expect(processColor(flattenedStyle(track).backgroundColor as string)).toBe(
      processColor(t.color.accent),
    );
    expect(t.radius.full * 2).toBeGreaterThanOrEqual(24);
    expect(flattenedStyle(thumbOf(track))).toMatchObject({
      width: 20,
      height: 20,
      borderRadius: t.radius.full,
      backgroundColor: t.color.backgroundSurface,
    });
    expect(thumbTransform(thumbOf(track))).toEqual({translateX: 12, scale: 1});
    // Off: the theme's off track (dark: mixed to 3:1 over the surface), the thumb at the start.
    const off = renderWithTheme(
      <Switch id="s" label="Wi-Fi" value={false} onChange={() => undefined} />,
      {theme: 'matcha', mode: 'dark'},
    );
    const offTrack = trackOf(off.root);
    expect(flattenedStyle(offTrack).justifyContent).toBe('flex-start');
    // Off: core's 16 px thumb (the 20 px box at 0.8) with its start edge on the inset.
    expect(thumbTransform(thumbOf(offTrack))).toEqual({
      translateX: -2,
      scale: 0.8,
    });
    expect(
      contrastOf(
        hexOf(flattenedStyle(offTrack).backgroundColor),
        themeFixtures.matcha.dark.color.backgroundSurface,
      )!,
    ).toBeGreaterThanOrEqual(3);
  });

  it('accessibility: the drawn track is the one element (role switch, checked), named and hinted like the system switch; activate and a row tap toggle', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <Switch
        id="s"
        label="Terms"
        value={false}
        onChange={onChange}
        isRequired
        description="Read them first"
        status={{type: 'error', message: 'Accept to continue'}}
      />,
    );
    const track = trackOf(tree.root);
    expectAccessible(track, {
      role: 'switch',
      label: 'Terms, required, Accept to continue, invalid',
      state: {checked: false, disabled: false, busy: false},
      accessible: true,
    });
    expect(track.props.accessibilityHint).toBe('Read them first');
    expectSingleFocusable(
      renderWithTheme(<Switch label="x" value onChange={() => undefined} />)
        .root,
    );
    act(() =>
      track.props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith(true);
    press(findByTestID(tree.root, 's'));
    expect(onChange).toHaveBeenCalledTimes(2);
    // VoiceOver's double-tap on iOS (the new architecture's accessibilityActivate calls only onAccessibilityTap).
    act(() => track.props.onAccessibilityTap());
    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onChange).toHaveBeenLastCalledWith(true);
    onChange.mockClear();
    onChange.mockImplementation(() => undefined);
    // A disabled reason keeps the element enabled (hint + long press) but blocks the change; loading is busy.
    const explained = renderWithTheme(
      <Switch
        id="s"
        label="AirDrop"
        value={false}
        onChange={onChange}
        isDisabled
        disabledMessage="Set by IT"
      />,
    );
    const explainedTrack = trackOf(explained.root);
    expect(explainedTrack.props.accessibilityHint).toBe('Set by IT');
    expect(explainedTrack.props.accessibilityState).toMatchObject({
      disabled: false,
      checked: false,
    });
    act(() =>
      explainedTrack.props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    act(() => explainedTrack.props.onAccessibilityTap());
    expect(onChange).toHaveBeenCalledTimes(0);
    expect(
      trackOf(
        renderWithTheme(
          <Switch id="s" label="x" value onChange={onChange} isLoading />,
        ).root,
      ).props.accessibilityState,
    ).toMatchObject({busy: true});
  });

  it('the thumb slides without a layout change: one value eases translate and scale from rest to rest at the theme’s fast duration', () => {
    jest.useFakeTimers();
    try {
      const at = (value: boolean) => (
        <Switch id="s" label="Wi-Fi" value={value} onChange={() => undefined} />
      );
      const layoutOf = (root: ReactTestInstance) => {
        // Everything but the paint (track colour) and the transform (the slide): the layout a toggle must not change.
        const trackLayout: Record<string, unknown> = {
          ...flattenedStyle(trackOf(root)),
        };
        const thumbLayout: Record<string, unknown> = {
          ...flattenedStyle(thumbOf(trackOf(root))),
        };
        delete trackLayout.backgroundColor;
        delete thumbLayout.transform;
        return {trackLayout, thumbLayout};
      };
      const tree = renderWithTheme(at(false));
      const offLayout = layoutOf(tree.root);
      expect(thumbTransform(thumbOf(trackOf(tree.root)))).toEqual(
        switchThumbRest('md', false),
      );
      act(() => tree.update(themedElement(at(true))));
      // The same layout; the thumb starts where it was (the native driver moves it, nothing jumps to the new end first).
      expect(layoutOf(tree.root)).toEqual(offLayout);
      expect(thumbTransform(thumbOf(trackOf(tree.root)))).toEqual(
        switchThumbRest('md', false),
      );
      act(() => jest.advanceTimersByTime(1000));
      expect(thumbTransform(thumbOf(trackOf(tree.root)))).toEqual(
        switchThumbRest('md', true),
      );
      expect(layoutOf(tree.root)).toEqual(offLayout);
      act(() => tree.update(themedElement(at(false))));
      act(() => jest.advanceTimersByTime(1000));
      expect(thumbTransform(thumbOf(trackOf(tree.root)))).toEqual(
        switchThumbRest('md', false),
      );
      expect([
        switchThumbTravel('md'),
        switchThumbTravel('sm'),
        switchThumbRest('md', true).translateX,
      ]).toEqual([12, 12, 12]);
    } finally {
      jest.useRealTimers();
    }
  });

  it('right to left: the thumb sits at the start (the right) and the translate is mirrored', () => {
    const at = (value: boolean) =>
      renderWithTheme(
        <Switch
          id="s"
          label="الوضع الداكن"
          value={value}
          onChange={() => undefined}
        />,
        {strings: {locale: 'ar'}},
      );
    let isRTL = false;
    renderWithTheme(<Probe onValue={value => (isRTL = value.isRTL)} />, {
      strings: {locale: 'ar'},
    });
    expect(isRTL).toBe(true);
    expect(thumbTransform(thumbOf(trackOf(at(true).root)))).toEqual({
      translateX: -12,
      scale: 1,
    });
    expect(thumbTransform(thumbOf(trackOf(at(false).root)))).toEqual({
      translateX: 2,
      scale: 0.8,
    });
    expect(flattenedStyle(trackOf(at(true).root)).justifyContent).toBe(
      'flex-start',
    );
  });

  it('Reduce Motion: the thumb moves at once (no slide)', async () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const at = (value: boolean) => (
      <Switch id="s" label="Wi-Fi" value={value} onChange={() => undefined} />
    );
    const reduced = renderWithTheme(at(false));
    await act(async () => undefined);
    act(() => reduced.update(themedElement(at(true))));
    expect(thumbTransform(thumbOf(trackOf(reduced.root)))).toEqual(
      switchThumbRest('md', true),
    );
  });

  it('the provider decides: an opt-in shows the system switch on a pill theme, isPlatformEnabled={false} or none keeps the drawn one even under iOS Default', () => {
    const element = (
      <Switch id="s" label="Wi-Fi" value onChange={() => undefined} />
    );
    expect(
      systemSwitches(renderWithTheme(optIn(element), {theme: 'stone'}).root),
    ).toHaveLength(1);
    expect(
      systemSwitches(
        renderWithTheme(
          <AstryxCapabilitiesProvider nativePresentation="all">
            {element}
          </AstryxCapabilitiesProvider>,
        ).root,
      ),
    ).toHaveLength(1);
    expect(
      systemSwitches(
        renderWithTheme(
          <AstryxCapabilitiesProvider isPlatformEnabled={false}>
            {element}
          </AstryxCapabilitiesProvider>,
          {theme: 'iosDefault'},
        ).root,
      ),
    ).toHaveLength(0);
    expect(
      systemSwitches(
        renderWithTheme(
          <AstryxCapabilitiesProvider nativePresentation="none">
            {element}
          </AstryxCapabilitiesProvider>,
          {theme: 'iosDefault'},
        ).root,
      ),
    ).toHaveLength(0);
    expect(
      systemSwitches(
        renderWithTheme(
          <AstryxCapabilitiesProvider nativePresentation={{Switch: 'default'}}>
            {element}
          </AstryxCapabilitiesProvider>,
          {theme: 'iosDefault'},
        ).root,
      ),
    ).toHaveLength(0);
  });

  it('large text: the drawn switch moves under the label too', () => {
    const tree = renderWithTheme(
      <Switch id="s" label="Notifications" value onChange={() => undefined} />,
      {textScale: 3.1},
    );
    expect(flattenedStyle(findByTestID(tree.root, 's'))).toMatchObject({
      flexDirection: 'column-reverse',
      alignSelf: 'stretch',
    });
    expect(trackOf(tree.root).props.accessibilityLabel).toBe('Notifications');
  });
});

describe('Switch: dragging the drawn thumb (UISwitch and the Material switch allow it; responder-model facts, not device feel)', () => {
  const trackOf = (root: ReactTestInstance, id = 's') =>
    root.find(
      node =>
        typeof node.type === 'string' && node.props.testID === `${id}-track`,
    );
  const thumbOf = (track: ReactTestInstance) =>
    track.find(node => typeof node.type === 'string' && node !== track);
  const ON = switchThumbRest('md', true);
  const OFF = switchThumbRest('md', false);
  /** The thumb's position along its travel (0 off, 1 on) from its transform. */
  const progressOf = (track: ReactTestInstance) =>
    (thumbTransform(thumbOf(track)).translateX - OFF.translateX) /
    (ON.translateX - OFF.translateX);
  /** Lets every slide and the release's deferred check run. */
  const settle = () => act(() => jest.advanceTimersByTime(1000));
  let recording: RecordingPlatform;
  beforeEach(() => {
    jest.useFakeTimers();
    recording = createRecordingPlatform();
  });
  afterEach(() => {
    settle();
    recording.restore();
  });
  function mountSwitch(
    props: Partial<React.ComponentProps<typeof Switch>> = {},
    options: Parameters<typeof renderWithTheme>[1] = {},
  ) {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <recording.Provider>
        <Switch
          id="s"
          label="Wi-Fi"
          value={false}
          onChange={onChange}
          {...props}
        />
      </recording.Provider>,
      options,
    );
    return {tree, onChange, track: () => trackOf(tree.root)};
  }
  // Switch.styles: the thumb travels 12 dp between its rests at both sizes; the theme's touch slop is space.s2 (Neutral: 8).
  const TRAVEL = switchThumbTravel('md');
  const LOCK = themeFixtures.neutral.light.space.s2;
  const X = 100;

  it('the rules: the axis past the slop, the thumb clamped to the track, the midpoint or a flick deciding the release, the owned directions', () => {
    expect([
      switchDragAxis(LOCK, 0, LOCK),
      switchDragAxis(LOCK + 1, 2, LOCK),
      switchDragAxis(3, LOCK + 1, LOCK),
      switchDragAxis(-LOCK - 1, LOCK, LOCK),
    ]).toEqual(['pending', 'horizontal', 'vertical', 'horizontal']);
    expect([
      switchDragProgress(0, 6, 12),
      switchDragProgress(0, 30, 12),
      switchDragProgress(1, -30, 12),
      switchDragProgress(1, -3, 12),
      switchDragProgress(0.5, 1, 0),
    ]).toEqual([0.5, 1, 0, 0.75, 0.5]);
    const flick = SWITCH_DRAG.flickVelocity;
    expect([
      switchDragRelease({progress: 0.5, velocity: 0}),
      switchDragRelease({progress: 0.49, velocity: 0}),
      switchDragRelease({progress: 0.9, velocity: -flick}),
      switchDragRelease({progress: 0.1, velocity: flick}),
      switchDragRelease({progress: 0.1, velocity: flick / 2}),
    ]).toEqual([true, false, false, true, false]);
    expect(switchOwns({isEnabled: true})).toEqual({left: true, right: true});
    expect(switchOwns({isEnabled: false})).toEqual({});
    expect(TRAVEL).toBe(12);
    expect(LOCK).toBeGreaterThan(0);
  });

  it('drag past the midpoint and release: the thumb follows the finger from its rest, clamped to the track, then one onChange(true) with the toggle haptic', () => {
    const {onChange, track} = mountSwitch();
    const touch = finger(track(), X, 20);
    // The track takes the touch at its start (the row's press never sees it).
    expect(touch.responder()?.props.testID).toBe('s-track');
    // The thumb is under the finger from the first move, before the axis is decided (no jump at the slop).
    touch.move(X + 3, 20);
    expect(progressOf(track())).toBeCloseTo(3 / TRAVEL, 5);
    touch.move(X + 6, 20);
    expect(progressOf(track())).toBeCloseTo(6 / TRAVEL, 5);
    expect(recording.prepared).toEqual([]); // within the slop: no drag yet
    touch.move(X + LOCK + 1, 21);
    expect(progressOf(track())).toBeCloseTo((LOCK + 1) / TRAVEL, 5); // the drag began: still under the finger
    expect(recording.prepared).toEqual(['impactLight']); // the toggle haptic warmed as the drag begins
    touch.move(X + TRAVEL + 20, 22);
    expect(progressOf(track())).toBe(1); // clamped at the far end
    expect(onChange).not.toHaveBeenCalled(); // nothing per movement
    touch.release();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(recording.moments()).toEqual(['toggle:on']);
  });

  it('released short of the midpoint, the thumb slides back and nothing is reported; on and dragged past the midpoint toward off, one onChange(false)', () => {
    const {onChange, track} = mountSwitch();
    // A pause before the return, so the last 100 ms carry no flick.
    finger(track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .move(X + 4, 20, 200)
      .release(216);
    expect(progressOf(track())).toBeCloseTo(4 / TRAVEL, 5);
    expect(onChange).not.toHaveBeenCalled();
    settle();
    expect(thumbTransform(thumbOf(track()))).toEqual(OFF);
    expect(recording.moments()).toEqual([]);
    const on = mountSwitch({value: true});
    finger(on.track(), X, 20)
      .move(X - LOCK - 1, 20)
      .release();
    expect(on.onChange).toHaveBeenCalledTimes(1);
    expect(on.onChange).toHaveBeenLastCalledWith(false);
    expect(recording.moments()).toEqual(['toggle:off']);
  });

  it('a flick commits toward its direction wherever the thumb rests (the last 100 ms of the touch decide); a slow return is no flick', () => {
    // Dragged out, brought back short of the midpoint, then thrown toward on: on.
    const thrown = mountSwitch();
    finger(thrown.track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .move(X + 2, 20, 200)
      .move(X + 5, 20, 216)
      .release(232);
    expect(progressOf(thrown.track())).toBeCloseTo(5 / TRAVEL, 5);
    expect(thrown.onChange).toHaveBeenCalledTimes(1);
    expect(thrown.onChange).toHaveBeenLastCalledWith(true);
    // Past the midpoint, then thrown back toward off: nothing.
    const back = mountSwitch();
    finger(back.track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .move(X + 11, 20, 200)
      .move(X + 7, 20, 216)
      .release(232);
    expect(back.onChange).not.toHaveBeenCalled();
    // The same return over 100 ms is no flick: the midpoint decides (7 of 12: on).
    const slow = mountSwitch();
    finger(slow.track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .move(X + 11, 20, 200)
      .move(X + 7, 20, 300)
      .release(316);
    expect(slow.onChange).toHaveBeenLastCalledWith(true);
  });

  it('a finger that stopped before lifting throws nothing: the midpoint decides, however fast the last moves were', () => {
    // Thrown toward on short of the midpoint, then held: no flick, no change (the same moves released at once commit).
    const held = mountSwitch();
    finger(held.track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .move(X + 2, 20, 200)
      .move(X + 5, 20, 216)
      .release(216 + SWITCH_DRAG.stoppedMs + 1);
    expect(held.onChange).not.toHaveBeenCalled();
    settle();
    expect(thumbTransform(thumbOf(held.track()))).toEqual(OFF);
    const atOnce = mountSwitch();
    finger(atOnce.track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .move(X + 2, 20, 200)
      .move(X + 5, 20, 216)
      .release(216 + SWITCH_DRAG.stoppedMs);
    expect(atOnce.onChange).toHaveBeenLastCalledWith(true);
    // Held past the midpoint: the position commits, as it should.
    const past = mountSwitch();
    finger(past.track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .release(16 + 500);
    expect(past.onChange).toHaveBeenLastCalledWith(true);
  });

  it('a tap on the track toggles once (the track handles it; the row press never fires for the same touch); a touch that moved within the slop is a tap; the label keeps the row press', () => {
    const {onChange, track, tree} = mountSwitch();
    finger(track(), X, 20).release();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(recording.moments()).toEqual(['toggle:on']);
    finger(track(), X, 20)
      .move(X + LOCK - 2, 23)
      .release();
    expect(onChange).toHaveBeenCalledTimes(2);
    // The finger wiggled the thumb; the parent kept its value (a mock), so the thumb slides back.
    settle();
    expect(thumbTransform(thumbOf(track()))).toEqual(OFF);
    press(findByText(tree.root, 'Wi-Fi'));
    expect(onChange).toHaveBeenCalledTimes(3);
    // A touch that starts on the label is the row Pressable's.
    expect(
      finger(findByText(tree.root, 'Wi-Fi'), 10, 20).responder()?.props.testID,
    ).toBe('s');
  });

  it('a keyboard’s Space or Enter on the focused track toggles once per key (Android clicks the focusable view); a pointer’s click and a screen reader’s activate do not add a second toggle', () => {
    const {onChange, track} = mountSwitch();
    expect(track().props.focusable).toBe(true);
    const stopPropagation = jest.fn();
    act(() => track().props.onClick({nativeEvent: {}, stopPropagation}));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(true);
    expect(stopPropagation).toHaveBeenCalledTimes(1);
    // A click from pointer events belongs to the touch the track already handled.
    act(() =>
      track().props.onClick({
        nativeEvent: {pointerType: 'touch'},
        stopPropagation,
      }),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    act(() =>
      track().props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('a key on a disabled switch changes nothing', () => {
    const {onChange, track} = mountSwitch({isDisabled: true});
    act(() =>
      track().props.onClick?.({
        nativeEvent: {},
        stopPropagation: () => undefined,
      }),
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a vertical touch is the list’s: the responder is given up when asked and the travel is no tap; a drag holds the touch, and the system taking it anyway settles the thumb back silently', () => {
    const {onChange, track} = mountSwitch();
    const vertical = finger(track(), X, 20)
      .move(X + 3, 22)
      .move(X + 3, 20 + LOCK + 5);
    expect(track().props.onResponderTerminationRequest()).toBe(true);
    vertical.release();
    expect(onChange).not.toHaveBeenCalled();
    settle();
    expect(thumbTransform(thumbOf(track()))).toEqual(OFF); // the first point's wiggle went back when the touch read vertical
    const dragged = finger(track(), X, 20).move(X + LOCK + 1, 20);
    expect(track().props.onResponderTerminationRequest()).toBe(false);
    expect(progressOf(track())).toBeGreaterThan(0.5);
    dragged.cancel();
    settle();
    expect(thumbTransform(thumbOf(track()))).toEqual(OFF);
    expect(onChange).not.toHaveBeenCalled();
    expect(recording.moments()).toEqual([]);
  });

  it('disabled, disabled with a reason, or loading: the track takes no touch (the row press handles it: no change) and the thumb stays', () => {
    for (const props of [
      {isDisabled: true},
      {isDisabled: true, disabledMessage: 'Set by IT'},
      {isLoading: true},
    ] as const) {
      const {onChange, track, tree} = mountSwitch(props);
      const touch = finger(track(), X, 20);
      expect(touch.responder()?.props.testID).toBe('s'); // the row's Pressable
      touch.drag(X + TRAVEL + 20, 20).release();
      expect(onChange).not.toHaveBeenCalled();
      expect(thumbTransform(thumbOf(track()))).toEqual(OFF);
      expect(recording.moments()).toEqual([]);
      act(() => tree.unmount());
    }
  });

  it('right to left: toward on is leftward; a drag to the right from off leaves the thumb at its rest', () => {
    const {onChange, track} = mountSwitch(
      {label: 'الوضع الداكن'},
      {strings: {locale: 'ar'}},
    );
    const offRTL = {translateX: -OFF.translateX, scale: OFF.scale};
    expect(thumbTransform(thumbOf(track()))).toEqual(offRTL);
    finger(track(), X, 20)
      .move(X + LOCK + 1, 20)
      .move(X + TRAVEL + 20, 20)
      .release();
    expect(onChange).not.toHaveBeenCalled();
    expect(thumbTransform(thumbOf(track()))).toEqual(offRTL);
    const leftward = finger(track(), X, 20)
      .move(X - LOCK - 1, 20)
      .move(X - TRAVEL - 20, 20);
    expect(thumbTransform(thumbOf(track()))).toEqual({
      translateX: -ON.translateX,
      scale: ON.scale,
    });
    leftward.release();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(true);
  });

  it('Reduce Motion: the thumb still follows the finger (direct manipulation, no animation) and settles at once on release', () => {
    fakeAccessibilityInfo.set('reduceMotion', true);
    const {onChange, track} = mountSwitch();
    fakeAccessibilityInfo.set('reduceMotion', true); // the settings store heard it (set notifies inside act)
    const touch = finger(track(), X, 20)
      .move(X + LOCK + 1, 20, 16)
      .move(X + 4, 20, 200);
    expect(progressOf(track())).toBeCloseTo(4 / TRAVEL, 5);
    touch.release(216);
    expect(onChange).not.toHaveBeenCalled();
    expect(thumbTransform(thumbOf(track()))).toEqual(OFF); // no slide: back at once
  });

  it('a controlled parent that keeps its value gets the thumb back (a layout effect after the commit, as React Native’s Switch); one that accepts slides it on from where the finger left it, at once or later', async () => {
    const kept = mountSwitch();
    finger(kept.track(), X, 20)
      .move(X + LOCK + 1, 20)
      .release();
    expect(kept.onChange).toHaveBeenLastCalledWith(true);
    settle();
    expect(thumbTransform(thumbOf(kept.track()))).toEqual(OFF);
    function Controlled({
      onChange,
    }: {
      onChange?: (next: boolean, set: (value: boolean) => void) => void;
    }) {
      const [value, setValue] = React.useState(false);
      return (
        <Switch
          id="s"
          label="Wi-Fi"
          value={value}
          onChange={next =>
            onChange ? onChange(next, setValue) : setValue(next)
          }
        />
      );
    }
    const accepted = renderWithTheme(<Controlled />);
    const track = () => trackOf(accepted.root);
    finger(track(), X, 20)
      .move(X + LOCK + 1, 20)
      .release();
    expect(track().props.accessibilityState).toMatchObject({checked: true});
    expect(progressOf(track())).toBeCloseTo((LOCK + 1) / TRAVEL, 5); // the slide continues from here (no jump back first)
    settle();
    expect(thumbTransform(thumbOf(track()))).toEqual(ON);
    // A parent that accepts after an await: the thumb goes back first, then on to the value it set.
    const later = renderWithTheme(
      <Controlled
        onChange={(next, set) => void Promise.resolve().then(() => set(next))}
      />,
    );
    finger(trackOf(later.root), X, 20)
      .move(X + LOCK + 1, 20)
      .release();
    await act(async () => undefined);
    settle();
    expect(trackOf(later.root).props.accessibilityState).toMatchObject({
      checked: true,
    });
    expect(thumbTransform(thumbOf(trackOf(later.root)))).toEqual(ON);
  });

  it('gesture ownership: the track owns both horizontal directions while enabled and claims the touch as the drag begins; nothing when disabled or with isBackSwipeAllowed', () => {
    const registry = createGestureOwnerRegistry();
    const mountOwned = (
      props: Partial<React.ComponentProps<typeof Switch>> = {},
    ) =>
      renderWithTheme(
        <GestureOwnerContext.Provider value={registry}>
          <Switch
            id="s"
            label="Wi-Fi"
            value={false}
            onChange={() => undefined}
            {...props}
          />
        </GestureOwnerContext.Provider>,
      );
    const touch = finger(trackOf(mountOwned().root), X, 20, 7);
    expect([
      registry.wants(7, 'left'),
      registry.wants(7, 'right'),
      registry.wants(7, 'up'),
    ]).toEqual([true, true, false]);
    expect(registry.claimant(7)).toBeNull();
    touch.move(X + LOCK + 1, 20);
    expect(registry.claimant(7)).not.toBeNull();
    expect(registry.claimant(7)).not.toBe('navigator');
    touch.release();
    expect(
      finger(trackOf(mountOwned({isDisabled: true}).root), X, 20, 8).responder()
        ?.props.testID,
    ).toBe('s');
    expect(registry.wants(8, 'right')).toBe(false);
    finger(trackOf(mountOwned({isBackSwipeAllowed: true}).root), X, 20, 9);
    expect(registry.wants(9, 'right')).toBe(false);
    expect(SWITCH_CONTRACT.core.isBackSwipeAllowed).toEqual({
      kind: 'boolean',
      required: false,
    });
    expect(SWITCH_CONTRACT.divergesFromUpstream).toContain(
      'isBackSwipeAllowed',
    );
  });

  it('the track is padded to the touch floor (hitSlop) and keeps its accessibility (role switch, activate) beside the gesture handlers', () => {
    const {track} = mountSwitch();
    expect(track().props.hitSlop).toEqual({
      top: (MIN_TOUCH_TARGET - 24) / 2,
      bottom: (MIN_TOUCH_TARGET - 24) / 2,
      left: (MIN_TOUCH_TARGET - 40) / 2,
      right: (MIN_TOUCH_TARGET - 40) / 2,
    });
    expect(trackOf(mountSwitch({size: 'sm'}).tree.root).props.hitSlop).toEqual({
      top: (MIN_TOUCH_TARGET - 20) / 2,
      bottom: (MIN_TOUCH_TARGET - 20) / 2,
      left: (MIN_TOUCH_TARGET - 32) / 2,
      right: (MIN_TOUCH_TARGET - 32) / 2,
    });
    expectAccessible(track(), {
      role: 'switch',
      label: 'Wi-Fi',
      state: {checked: false, disabled: false, busy: false},
      accessible: true,
    });
    expect(track().props.accessibilityActions).toEqual([{name: 'activate'}]);
    expect(typeof track().props.onStartShouldSetResponder).toBe('function');
    expect(typeof track().props.onTouchStart).toBe('function');
  });
});

/** The host node the RN Switch renders. */
function rnSwitchHost(root: ReactTestInstance): ReactTestInstance {
  const component = rnSwitch(root);
  return component.find(node => typeof node.type === 'string');
}
