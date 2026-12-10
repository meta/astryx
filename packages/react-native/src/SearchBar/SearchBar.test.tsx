// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchBar. Render-model facts: the starter and the field, the collapse (one
 * press target and one set of words in the tree at a time), the GlassView morph from the capsule to the circle on the
 * native driver's value. Not device feel.
 */
import React from 'react';
import {
  Animated,
  Dimensions,
  Platform,
  StyleSheet,
  TextInput,
} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  type RecordingPlatform,
} from '../../test/capabilities';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme, themedElement} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {BackRegistry} from '../platform/backRegistry';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../platform/src/testing/index';
import {SearchBar, searchBarShapes} from './SearchBar';
import {SEARCH_BAR_CONTRACT} from './SearchBar.contract';
import {examples} from './SearchBar.examples';
import {
  M3_SEARCH_BAR_HEIGHT,
  SEARCH_BAR_HEIGHT,
  searchBarHeight,
} from './SearchBar.styles';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {baseLineHeight, scaledLineHeight} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';

function Probe({onValue}: {onValue: (a: Astryx) => void}): null {
  onValue(useAstryx());
  return null;
}
const noop = () => undefined;

let recording: RecordingPlatform | null = null;
afterEach(() => {
  recording?.restore();
  recording = null;
});
/** The recording platform with its glass view registered (read once the platform root exports it). */
const withGlass = (node: React.ReactElement) => {
  recording?.restore();
  recording = createRecordingPlatform({glassView: true});
  return (
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      {node}
    </AstryxCapabilitiesProvider>
  );
};
const layout = (root: ReactTestInstance, id: string, width: number) => {
  const host = findByTestID(root, id);
  act(() =>
    host.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width, height: SEARCH_BAR_HEIGHT}},
    }),
  );
};

/** Host nodes a screen reader can reach: not under an ancestor that hides its descendants. */
const reachable = (root: ReactTestInstance) =>
  root.findAll(node => {
    if (typeof node.type !== 'string') return false;
    for (let at: ReactTestInstance | null = node; at; at = at.parent)
      if (
        at.props.accessibilityElementsHidden === true ||
        at.props.importantForAccessibility === 'no-hide-descendants'
      )
        return false;
    return true;
  });
/** Reachable hosts that carry `words` (as a label or as their text). */
const carrying = (root: ReactTestInstance, words: string) =>
  reachable(root).filter(
    node =>
      node.props.accessibilityLabel === words || node.props.children === words,
  );

describe('SearchBar', () => {
  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
    expect(SEARCH_BAR_CONTRACT.core.placeholder?.required).toBe(true);
    expect(SEARCH_BAR_CONTRACT.core.collapseEdge?.default).toBe('end');
  });

  it('shapes: the capsule spans the bar; the circle is its height, at the end (or the start)', () => {
    expect(searchBarShapes(300, 44, true)).toEqual({
      capsule: {x: 0, y: 0, width: 300, height: 44, cornerRadius: 'capsule'},
      circle: {x: 256, y: 0, width: 44, height: 44, cornerRadius: 'capsule'},
    });
    expect(searchBarShapes(300, 44, false).circle.x).toBe(0);
  });

  it('shapes with a grown capsule: the circle keeps its side, centred in the capsule’s height (one centre line for the morph)', () => {
    expect(searchBarShapes(300, 64, true, 44)).toEqual({
      capsule: {x: 0, y: 0, width: 300, height: 64, cornerRadius: 'capsule'},
      circle: {x: 256, y: 10, width: 44, height: 44, cornerRadius: 'capsule'},
    });
  });

  it("height: exactly 44 (iOS) / 56 (Android) at the default size in every theme; at AX5 the iOS capsule and its words keep their size (Settings' search, build 57), the Android one grows by its words' growth", () => {
    for (const {name} of ASTRYX_THEMES) {
      let a: Astryx | undefined;
      renderWithTheme(<Probe onValue={value => (a = value)} />, {theme: name});
      expect([
        name,
        searchBarHeight(a!, true),
        searchBarHeight(a!, false),
      ]).toEqual([name, SEARCH_BAR_HEIGHT, M3_SEARCH_BAR_HEIGHT]);
    }
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      // React Native's Jest window reports a font scale of 2: the drawn size is the style's size times it.
      const {fontScale} = Dimensions.get('window');
      let a: Astryx | undefined;
      const render = (textScale: number) =>
        renderWithTheme(
          <>
            <Probe onValue={value => (a = value)} />
            <SearchBar id="s" placeholder="Search files" onClick={noop} />
            <SearchBar
              id="f"
              placeholder="Search files"
              value="gyp"
              onChange={noop}
            />
          </>,
          {textScale},
        );
      const base = render(1);
      const drawn = (
        tree: ReturnType<typeof render>,
        node: (t: ReturnType<typeof render>) => ReactTestInstance,
      ) =>
        (StyleSheet.flatten(node(tree).props.style).fontSize as number) *
        fontScale;
      const placeholderText = (t: ReturnType<typeof render>) =>
        t.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.children === 'Search files',
        )[0]!;
      const input = (t: ReturnType<typeof render>) =>
        findByTestID(t.root, 'f-field');
      const large = render(53 / 17);
      expect(searchBarHeight(a!, true)).toBe(SEARCH_BAR_HEIGHT);
      expect(searchBarHeight(a!, false)).toBe(
        M3_SEARCH_BAR_HEIGHT +
          Math.ceil(
            scaledLineHeight(a!, 'body') - baseLineHeight(a!, 'body') - 0.01,
          ),
      );
      const root = large.root.findAll(
        node => node.props.testID === 's' && typeof node.type === 'string',
      )[0]!;
      expect(StyleSheet.flatten(root.props.style).height).toBe(
        SEARCH_BAR_HEIGHT,
      );
      // The words (the starter's placeholder, the field's typed text) keep their default size; no Dynamic Type ramp.
      expect(drawn(large, placeholderText)).toBeCloseTo(
        drawn(base, placeholderText),
        5,
      );
      expect(drawn(large, input)).toBeCloseTo(drawn(base, input), 5);
      expect(placeholderText(large).props.dynamicTypeRamp).toBeUndefined();
      // The circle keeps its side, at the capsule's top.
      expect(
        StyleSheet.flatten(findByTestID(large.root, 's-circle').props.style),
      ).toMatchObject({width: SEARCH_BAR_HEIGHT, height: SEARCH_BAR_HEIGHT});
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('a starter on iOS: one search field named by the placeholder (the reference app\u2019s search-field trait, pressable); collapsed, the circle is the one search control', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const onPress = jest.fn();
      const tree = renderWithTheme(
        <SearchBar id="s" placeholder="Search files" onClick={onPress} />,
      );
      const field = findByTestID(tree.root, 's-field');
      expect(field.props).toMatchObject({
        accessibilityRole: 'search',
        accessibilityLabel: 'Search files',
        pointerEvents: 'auto',
      });
      expect(findByTestID(tree.root, 's-circle').props).toMatchObject({
        pointerEvents: 'none',
        accessibilityElementsHidden: true,
      });
      press(field);
      expect(onPress).toHaveBeenCalledTimes(1);
      act(() =>
        tree.update(
          <SearchBar
            id="s"
            placeholder="Search files"
            onClick={onPress}
            isCollapsed
          />,
        ),
      );
      expect(findByTestID(tree.root, 's-field').props).toMatchObject({
        pointerEvents: 'none',
        accessibilityElementsHidden: true,
      });
      const circle = findByTestID(tree.root, 's-circle');
      expect(circle.props).toMatchObject({
        pointerEvents: 'auto',
        accessibilityRole: 'search',
        accessibilityLabel: 'Search files',
      });
      press(circle);
      expect(onPress).toHaveBeenCalledTimes(2);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('a starter on Android: a button (Material\u2019s search bar opens the search), the collapsed icon button too', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const tree = renderWithTheme(
        <SearchBar
          id="s"
          placeholder="Search files"
          onClick={() => undefined}
        />,
      );
      expect(findByTestID(tree.root, 's-field').props).toMatchObject({
        accessibilityRole: 'button',
        accessibilityLabel: 'Search files',
      });
      act(() =>
        tree.update(
          <SearchBar
            id="s"
            placeholder="Search files"
            onClick={() => undefined}
            isCollapsed
          />,
        ),
      );
      expect(findByTestID(tree.root, 's-circle').props).toMatchObject({
        accessibilityRole: 'button',
        accessibilityLabel: 'Search files',
      });
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('Android: Material 3’s filled pill stands out from the page (SearchField’s `auto` fill: muted, or the surface where muted is the page’s colour)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      let a: Astryx | undefined;
      const tree = renderWithTheme(
        <>
          <Probe onValue={value => (a = value)} />
          <SearchBar
            id="s"
            placeholder="Search files"
            value=""
            onChange={noop}
          />
        </>,
      );
      const fill = StyleSheet.flatten(
        findByTestID(tree.root, 's-capsule').props.style,
      ) as {backgroundColor?: unknown; borderRadius?: number};
      const c = a!.tokens.color;
      expect(fill.backgroundColor).toBeDefined();
      expect([c.backgroundMuted, c.backgroundSurface]).toContain(
        fill.backgroundColor,
      );
      expect(
        fill.backgroundColor === c.backgroundMuted &&
          c.backgroundMuted === c.backgroundBody &&
          c.backgroundSurface !== c.backgroundBody,
      ).toBe(false);
      expect(fill.borderRadius).toBe(M3_SEARCH_BAR_HEIGHT / 2);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  itWithGlassView(
    'every press sits inside its glass in the morph path (interactive glass sees the touch)',
    () => {
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      try {
        const progress = new Animated.Value(0);
        const morph = renderWithTheme(
          withGlass(
            <SearchBar
              id="m"
              placeholder="Search files"
              onClick={() => undefined}
              collapseProgress={progress}
            />,
          ),
        );
        const glass = glassViews(morph.root)[0]!;
        expect(
          glass.findAll(
            node =>
              node.props.testID === 'm-field' && typeof node.type === 'string',
          ),
        ).toHaveLength(1);
        expect(
          glass.findAll(
            node =>
              node.props.testID === 'm-circle' && typeof node.type === 'string',
          ),
        ).toHaveLength(1);
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    },
  );

  it('every press sits inside its glass in the drawn path, and without the platform’s glass view', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const progress = new Animated.Value(0);
      const fallback = renderWithTheme(
        withGlass(
          <SearchBar
            id="f"
            placeholder="Search files"
            onClick={() => undefined}
            collapseProgress={progress}
          />,
        ),
      );
      if (glassViews(fallback.root).length === 0) {
        expect(
          findByTestID(fallback.root, 'f-glass').findAll(
            node =>
              node.props.testID === 'f-field' && typeof node.type === 'string',
          ),
        ).toHaveLength(1);
        expect(
          findByTestID(fallback.root, 'f-circle-glass').findAll(
            node =>
              node.props.testID === 'f-circle' && typeof node.type === 'string',
          ),
        ).toHaveLength(1);
      }
      const drawn = renderWithTheme(
        <SearchBar
          id="d"
          placeholder="Search files"
          onClick={() => undefined}
          isCollapsed
        />,
      );
      const circleGlass = findByTestID(drawn.root, 'd-circle-glass');
      expect(
        circleGlass.findAll(
          node =>
            node.props.testID === 'd-circle' && typeof node.type === 'string',
        ),
      ).toHaveLength(1);
      const capsuleGlass = findByTestID(drawn.root, 'd-glass');
      expect(
        capsuleGlass.findAll(
          node =>
            node.props.testID === 'd-field' && typeof node.type === 'string',
        ),
      ).toHaveLength(1);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('the field is not remounted when the bar is first laid out (the structure never depends on the width)', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
    try {
      const progress = new Animated.Value(0);
      const tree = renderWithTheme(
        withGlass(
          <SearchBar
            id="w"
            placeholder="Search"
            value=""
            onChange={() => undefined}
            collapseProgress={progress}
          />,
        ),
      );
      const before = tree.root.findAll(
        node =>
          node.props.testID === 'w-field' && typeof node.type === 'string',
      )[0]!.instance;
      layout(tree.root, 'w', 320);
      const after = tree.root.findAll(
        node =>
          node.props.testID === 'w-field' && typeof node.type === 'string',
      )[0]!.instance;
      expect(after).toBe(before);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('a field: a search text input with the value; typing calls onChange, return calls onSubmit; not editable collapsed', () => {
    const onChange = jest.fn();
    const onSubmit = jest.fn();
    const tree = renderWithTheme(
      <SearchBar
        id="f"
        placeholder="Search messages"
        value="lunch"
        onChange={onChange}
        onSubmit={onSubmit}
      />,
    );
    const input = findByTestID(tree.root, 'f-field');
    expect(input.props).toMatchObject({
      value: 'lunch',
      accessibilityRole: 'search',
      accessibilityLabel: 'Search messages',
      returnKeyType: 'search',
      editable: true,
    });
    act(() => input.props.onChangeText('lunch plans'));
    act(() => input.props.onSubmitEditing());
    expect(onChange).toHaveBeenCalledWith('lunch plans');
    expect(onSubmit).toHaveBeenCalledWith('lunch');
  });

  it('a field reports focus and blur; with onCancel, a Cancel control shows while it has focus and ends the search', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onCancel = jest.fn();
    const tree = renderWithTheme(
      <SearchBar
        id="f"
        placeholder="Search messages"
        value="lunch"
        onChange={() => {}}
        onFocus={onFocus}
        onBlur={onBlur}
        onCancel={onCancel}
      />,
    );
    const input = () => findByTestID(tree.root, 'f-field');
    expect(queryByTestID(tree.root, 'f-cancel')).toBeNull();
    act(() => input().props.onFocus({nativeEvent: {}}));
    expect(onFocus).toHaveBeenCalledTimes(1);
    const cancel = findByTestID(tree.root, 'f-cancel');
    expect(cancel.props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: 'Cancel',
    });
    // iOS: the word Cancel, beside the capsule (outside the glass), as UISearchBar's; the field was not remounted.
    expect(
      cancel.findAll(node => node.props.children === 'Cancel').length,
    ).toBeGreaterThan(0);
    expect(
      findByTestID(tree.root, 'f-glass').findAll(
        node => node.props.testID === 'f-cancel',
      ),
    ).toHaveLength(0);
    // iOS draws no × of its own in the bar (unchanged; the Android clear is Material's).
    expect(queryByTestID(tree.root, 'f-clear')).toBeNull();
    expect(input().props.value).toBe('lunch');
    press(cancel);
    expect(onCancel).toHaveBeenCalledTimes(1);
    act(() => input().props.onBlur({nativeEvent: {}}));
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(queryByTestID(tree.root, 'f-cancel')).toBeNull();
    // Android: Material's back arrow in place of the magnifier, named Cancel (no word).
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const m3 = renderWithTheme(
        <SearchBar
          id="m"
          placeholder="Search"
          value=""
          onChange={() => {}}
          onCancel={onCancel}
        />,
      );
      act(() =>
        findByTestID(m3.root, 'm-field').props.onFocus({nativeEvent: {}}),
      );
      const backArrow = findByTestID(m3.root, 'm-cancel');
      expect(backArrow.props.accessibilityLabel).toBe('Cancel');
      expect(
        backArrow.findAll(node => node.props.children === 'Cancel'),
      ).toHaveLength(0);
      expect(
        backArrow.findAll(node => node.props.icon === 'arrowLeft').length,
      ).toBeGreaterThan(0);
      // Material 3's 48 dp touch target around the 24 dp glyph, as the ×: 24 + 2 × 12.
      expect(backArrow.props.hitSlop).toBe(12);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
    // Without onCancel there is no Cancel control, focused or not.
    const plain = renderWithTheme(
      <SearchBar id="g" placeholder="Search" value="" onChange={() => {}} />,
    );
    act(() =>
      findByTestID(plain.root, 'g-field').props.onFocus({nativeEvent: {}}),
    );
    expect(queryByTestID(plain.root, 'g-cancel')).toBeNull();
  });

  it('Android (Material 3 search): × clears the query and keeps the search; empty, no ×; the back arrow and the system Back end it', () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const onChange = jest.fn();
      const onCancel = jest.fn();
      const bar = (value: string) => (
        <SearchBar
          id="m"
          placeholder="Search components"
          value={value}
          onChange={onChange}
          onCancel={onCancel}
        />
      );
      const tree = renderWithTheme(bar('but'));
      act(() =>
        findByTestID(tree.root, 'm-field').props.onFocus({nativeEvent: {}}),
      );
      // × with a query: clears it, does not cancel; the back arrow stays (still searching).
      const clear = findByTestID(tree.root, 'm-clear');
      expect(
        clear.findAll(
          node =>
            typeof node.props.accessibilityLabel === 'string' &&
            /Clear/.test(node.props.accessibilityLabel) &&
            /Search components/.test(node.props.accessibilityLabel),
        ).length,
      ).toBeGreaterThan(0);
      press(clear);
      expect(onChange).toHaveBeenCalledWith('');
      expect(onCancel).not.toHaveBeenCalled();
      act(() => tree.update(themedElement(bar(''))));
      expect(queryByTestID(tree.root, 'm-clear')).toBeNull();
      expect(queryByTestID(tree.root, 'm-cancel')).not.toBeNull();
      // The system Back while editing ends the search as the back arrow does.
      act(() => {
        BackRegistry.dispatch();
      });
      expect(onCancel).toHaveBeenCalledTimes(1);
      // The back arrow ends it too.
      press(findByTestID(tree.root, 'm-cancel'));
      expect(onCancel).toHaveBeenCalledTimes(2);
      // Unfocused: no back arrow, no Back consumer.
      act(() =>
        findByTestID(tree.root, 'm-field').props.onBlur({nativeEvent: {}}),
      );
      expect(queryByTestID(tree.root, 'm-cancel')).toBeNull();
      act(() => {
        BackRegistry.dispatch();
      });
      expect(onCancel).toHaveBeenCalledTimes(2);
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it('Android: every field shows the × while it has a query (no onCancel, or unfocused), 24 dp in a 48 dp target; it only clears', () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const onChange = jest.fn();
      // A field without onCancel, unfocused, with a query: the × shows (fields without onCancel gain it).
      const plain = (value: string) => (
        <SearchBar
          id="p"
          placeholder="Search messages"
          value={value}
          onChange={onChange}
        />
      );
      const tree = renderWithTheme(plain('lunch'));
      const clear = findByTestID(tree.root, 'p-clear');
      expect(clear.props).toMatchObject({
        accessibilityRole: 'button',
        accessibilityLabel: expect.stringMatching(/Clear.*Search messages/),
      });
      // TalkBack says "Clear" once: the name carries it, no hint repeats it.
      expect(clear.props.accessibilityHint).toBeUndefined();
      // Material 3's trailing icon: the 24 dp glyph frame with a 48 dp touch target.
      expect(clear.props.hitSlop).toBe(12);
      expect(
        clear.findAll(
          node => node.props.icon === 'close' && node.props.size === 'lg',
        ).length,
      ).toBeGreaterThan(0);
      // No Cancel control without onCancel, and the × does not need focus.
      expect(queryByTestID(tree.root, 'p-cancel')).toBeNull();
      press(clear);
      expect(onChange).toHaveBeenCalledWith('');
      act(() => tree.update(themedElement(plain(''))));
      expect(queryByTestID(tree.root, 'p-clear')).toBeNull();
      // A field with onCancel, unfocused, with a query: the × shows; no back arrow until it is edited.
      const onCancel = jest.fn();
      const withCancel = renderWithTheme(
        <SearchBar
          id="u"
          placeholder="Search"
          value="tea"
          onChange={onChange}
          onCancel={onCancel}
        />,
      );
      expect(queryByTestID(withCancel.root, 'u-clear')).not.toBeNull();
      expect(queryByTestID(withCancel.root, 'u-cancel')).toBeNull();
      press(findByTestID(withCancel.root, 'u-clear'));
      expect(onCancel).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it('a continuous collapse switches the press target at halfway (a listener on the native-driver value)', () => {
    const progress = new Animated.Value(0);
    const tree = renderWithTheme(
      <SearchBar
        id="c"
        placeholder="Search files"
        onClick={() => undefined}
        collapseProgress={progress}
      />,
    );
    act(() => progress.setValue(0.4));
    expect(findByTestID(tree.root, 'c-field').props.pointerEvents).toBe('auto');
    act(() => progress.setValue(0.6));
    expect(findByTestID(tree.root, 'c-field').props.pointerEvents).toBe('none');
    expect(findByTestID(tree.root, 'c-circle').props.pointerEvents).toBe(
      'auto',
    );
  });

  itWithGlassView(
    'iOS with the platform’s glass view: one glass reshaping from the capsule to the circle by the progress (no second glass)',
    () => {
      const progress = new Animated.Value(0);
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      try {
        const tree = renderWithTheme(
          withGlass(
            <SearchBar
              id="m"
              placeholder="Search files"
              onClick={() => undefined}
              collapseProgress={progress}
            />,
          ),
        );
        layout(tree.root, 'm', 320);
        const views = glassViews(tree.root);
        expect(views).toHaveLength(1);
        const shapes = searchBarShapes(320, SEARCH_BAR_HEIGHT, true);
        expect(views[0]!.props).toMatchObject({
          morphFrom: shapes.capsule,
          morphTo: shapes.circle,
        });
        // Through the GlassView's Animated wrapper: the value at this point of the collapse.
        expect(views[0]!.props.progress).toBe(0);
        expect(queryByTestID(tree.root, 'm-circle-glass')).toBeNull();
      } finally {
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    },
  );

  it('a spoken name apart from the placeholder: the starter, the circle and the field say it', () => {
    const starter = renderWithTheme(
      <SearchBar
        id="s"
        placeholder="Search"
        accessibilityLabel="Search artifacts"
        onClick={() => undefined}
      />,
    );
    expect(findByTestID(starter.root, 's-field').props.accessibilityLabel).toBe(
      'Search artifacts',
    );
    expect(
      findByTestID(starter.root, 's-circle').props.accessibilityLabel,
    ).toBe('Search artifacts');
    // The only reachable element with the words is the starter (the placeholder is drawing only; the circle is hidden at rest).
    expect(
      carrying(starter.root, 'Search').map(node => node.props.testID),
    ).toEqual([]);
    expect(
      carrying(starter.root, 'Search artifacts').map(node => node.props.testID),
    ).toEqual(['s-field']);
    const field = renderWithTheme(
      <SearchBar
        id="f"
        placeholder="Search"
        accessibilityLabel="Search artifacts"
        value=""
        onChange={() => undefined}
      />,
    );
    expect(
      field.root.findAll(
        node =>
          node.props.testID === 'f-field' &&
          typeof node.props.onChangeText === 'function',
      )[0]!.props.accessibilityLabel,
    ).toBe('Search artifacts');
  });

  itWithGlassView(
    'Reduce Motion with Prefer Cross-Fade Transitions: the drawn crossfade of two glasses instead of the morph',
    () => {
      const progress = new Animated.Value(0);
      const original = Platform.OS;
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      const settings = mockPlatform({accessibilitySettings: 'current'});
      scriptAccessibilitySettings({
        isReduceMotion: true,
        prefersCrossFadeTransitions: true,
      });
      try {
        const tree = renderWithTheme(
          withGlass(
            <SearchBar
              id="m"
              placeholder="Search files"
              onClick={() => undefined}
              collapseProgress={progress}
            />,
          ),
        );
        layout(tree.root, 'm', 320);
        const views = glassViews(tree.root);
        expect(views).toHaveLength(2);
        for (const view of views) expect(view.props.morphFrom).toBeUndefined();
        expect(queryByTestID(tree.root, 'm-circle-glass')).not.toBeNull();
      } finally {
        settings.restore();
        Object.defineProperty(Platform, 'OS', {
          value: original,
          configurable: true,
        });
      }
    },
  );

  it('Large Content Viewer (iOS): the collapsed circle (fixed size) shows its words enlarged; the capsule (its words grow) does not', () => {
    const tree = renderWithTheme(
      <SearchBar
        id="l"
        placeholder="Search"
        accessibilityLabel="Search artifacts"
        onClick={() => undefined}
      />,
    );
    expect(findByTestID(tree.root, 'l-circle').props).toMatchObject({
      accessibilityShowsLargeContentViewer: true,
      accessibilityLargeContentTitle: 'Search artifacts',
    });
    expect(
      findByTestID(tree.root, 'l-field').props
        .accessibilityShowsLargeContentViewer,
    ).toBeUndefined();
  });
});

describe('SearchBar field options (autoCapitalize, cancelLabel, hasAutoFocus)', () => {
  it('autoCapitalize: sentences by default (as UISearchBar), the given value otherwise; no AutoFill (textContentType none, autoComplete off) unless given', () => {
    const plain = renderWithTheme(
      <SearchBar id="a" placeholder="Search" value="" onChange={noop} />,
    );
    expect(findByTestID(plain.root, 'a-field').props).toMatchObject({
      autoCapitalize: 'sentences',
      textContentType: 'none',
      autoComplete: 'off',
    });
    const words = renderWithTheme(
      <SearchBar
        id="w"
        placeholder="Search"
        value=""
        onChange={noop}
        autoCapitalize="words"
      />,
    );
    expect(findByTestID(words.root, 'w-field').props.autoCapitalize).toBe(
      'words',
    );
    expect(SEARCH_BAR_CONTRACT.core.autoCapitalize?.default).toBe('sentences');
    const given = renderWithTheme(
      <SearchBar
        id="g"
        placeholder="Search"
        value=""
        onChange={noop}
        textContentType="location"
        autoComplete="street-address"
      />,
    );
    expect(findByTestID(given.root, 'g-field').props).toMatchObject({
      textContentType: 'location',
      autoComplete: 'street-address',
    });
  });

  it("the field's one-line input carries no line height on iOS (the typed line stays centred, as UISearchTextField's)", () => {
    const plain = renderWithTheme(
      <SearchBar id="lh" placeholder="Search" value="" onChange={noop} />,
    );
    expect(
      StyleSheet.flatten(findByTestID(plain.root, 'lh-field').props.style)
        .lineHeight,
    ).toBeUndefined();
  });

  it("cancelLabel: Cancel's words and spoken name (iOS), the back arrow's spoken name (Android)", () => {
    const tree = renderWithTheme(
      <SearchBar
        id="c"
        placeholder="Search"
        value="q"
        onChange={noop}
        onCancel={noop}
        cancelLabel="Done"
      />,
    );
    act(() =>
      findByTestID(tree.root, 'c-field').props.onFocus({nativeEvent: {}}),
    );
    const cancel = findByTestID(tree.root, 'c-cancel');
    expect(cancel.props.accessibilityLabel).toBe('Done');
    expect(
      cancel.findAll(node => node.props.children === 'Done').length,
    ).toBeGreaterThan(0);
    expect(
      cancel.findAll(node => node.props.children === 'Cancel'),
    ).toHaveLength(0);
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const m3 = renderWithTheme(
        <SearchBar
          id="m"
          placeholder="Search"
          value=""
          onChange={noop}
          onCancel={noop}
          cancelLabel="Done"
        />,
      );
      act(() =>
        findByTestID(m3.root, 'm-field').props.onFocus({nativeEvent: {}}),
      );
      expect(findByTestID(m3.root, 'm-cancel').props.accessibilityLabel).toBe(
        'Done',
      );
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it('hasAutoFocus: focuses the field once at mount, never on a later render; a starter never', async () => {
    const tree = renderWithTheme(
      <SearchBar
        id="f"
        placeholder="Search"
        value=""
        onChange={noop}
        hasAutoFocus
      />,
    );
    const field = tree.root.findByType(TextInput).instance as {
      focus: () => void;
    };
    // React Native's TextInput mock shares one focus mock between instances: count from here.
    const focus = jest
      .spyOn(field, 'focus')
      .mockImplementation(() => undefined);
    focus.mockClear();
    await act(async () => {});
    expect(focus).toHaveBeenCalledTimes(1);
    act(() =>
      tree.update(
        themedElement(
          <SearchBar
            id="f"
            placeholder="Search"
            value="q"
            onChange={noop}
            hasAutoFocus
          />,
        ),
      ),
    );
    await act(async () => {});
    // The same field (not remounted), not focused again.
    expect(tree.root.findByType(TextInput).instance).toBe(field);
    expect(focus).toHaveBeenCalledTimes(1);
    // Without it: no focus.
    const plain = renderWithTheme(
      <SearchBar id="p" placeholder="Search" value="" onChange={noop} />,
    );
    const plainFocus = jest
      .spyOn(
        plain.root.findByType(TextInput).instance as {focus: () => void},
        'focus',
      )
      .mockImplementation(() => undefined);
    plainFocus.mockClear();
    await act(async () => {});
    expect(plainFocus).not.toHaveBeenCalled();
    // A starter has no field to focus.
    const starter = renderWithTheme(
      <SearchBar id="s" placeholder="Search" onClick={noop} hasAutoFocus />,
    );
    expect(starter.root.findAllByType(TextInput)).toHaveLength(0);
    await act(async () => {});
  });

  it('hasAutoFocus on Android: focuses on the next frame (keys typed at once land), again once settled only if focus was lost; nothing once unmounted', async () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    jest.useFakeTimers();
    try {
      const tree = renderWithTheme(
        <SearchBar
          id="a"
          placeholder="Search"
          value=""
          onChange={noop}
          hasAutoFocus
        />,
      );
      const instance = tree.root.findByType(TextInput).instance as {
        focus: () => void;
        isFocused: () => boolean;
      };
      const focus = jest
        .spyOn(instance, 'focus')
        .mockImplementation(() => undefined);
      jest.spyOn(instance, 'isFocused').mockImplementation(() => true);
      focus.mockClear();
      await act(async () => {});
      await act(async () => {
        jest.advanceTimersByTime(20);
      });
      expect(focus).toHaveBeenCalledTimes(1);
      for (let i = 0; i < 6; i += 1) {
        await act(async () => {
          jest.advanceTimersByTime(40);
        });
      }
      // Still focused: no second focus.
      expect(focus).toHaveBeenCalledTimes(1);
      // Unmounted before the frame: no focus.
      const gone = renderWithTheme(
        <SearchBar
          id="g"
          placeholder="Search"
          value=""
          onChange={noop}
          hasAutoFocus
        />,
      );
      const goneFocus = jest
        .spyOn(
          gone.root.findByType(TextInput).instance as {focus: () => void},
          'focus',
        )
        .mockImplementation(() => undefined);
      goneFocus.mockClear();
      await act(async () => {});
      act(() => gone.unmount());
      for (let i = 0; i < 6; i += 1) {
        await act(async () => {
          jest.advanceTimersByTime(40);
        });
      }
      expect(goneFocus).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
  });

  it('hasAutoFocus under a screen reader: the field is not focused (the screen reader keeps its place)', async () => {
    fakeAccessibilityInfo.set('screenReader', true);
    const tree = renderWithTheme(
      <SearchBar
        id="r"
        placeholder="Search"
        value=""
        onChange={noop}
        hasAutoFocus
      />,
    );
    const focus = jest
      .spyOn(
        tree.root.findByType(TextInput).instance as {focus: () => void},
        'focus',
      )
      .mockImplementation(() => undefined);
    focus.mockClear();
    await act(async () => {});
    expect(focus).not.toHaveBeenCalled();
  });
});
