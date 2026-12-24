// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A stack screen's sticky section headers (chrome/stickyScroll, chrome/stickyHeader): the virtual scroll value whose pin
 * line is the bottom of what covers the content, and the header that reads it. Checked with the platform's JS stand-in
 * hosts and a scripted chrome scroll source — not what a device draws.
 */
import React from 'react';
import {
  Animated,
  FlatList,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {peekKeyedChromeScroll} from '../../platform/chromeScroll';
import {
  NavigationRoot,
  ScreenScroll,
  createStack,
  useScreenScrollProps,
} from '../index';
import type {StackOptions} from '../index';
import {LARGE_TITLE_TRAVEL} from '../stack/HeaderSearchField';
import {ScreenStickyHeader, stickyTranslateRange} from './stickyHeader';
import {StickyScrollContext, stickyScrollValue} from './stickyScroll';
import type {StickyScroll} from './stickyScroll';

let hosts: NavigationHostsMock;
beforeEach(() => {
  jest.clearAllTimers();
  hosts = mockNavigationHosts();
});
afterEach(() => hosts.restore());

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

const valueOf = (node: unknown) =>
  Math.round((node as {__getValue(): number}).__getValue() * 100) / 100;

describe('stickyScrollValue (pure)', () => {
  it('travel less the large title collapse, plus the row band and other drawn chrome', () => {
    const L = LARGE_TITLE_TRAVEL;
    expect(stickyScrollValue(0, L, 52, 0)).toBe(52);
    expect(stickyScrollValue(30, L, 52, 0)).toBe(52);
    expect(stickyScrollValue(L + 100, L, 0, 0)).toBe(100);
    expect(stickyScrollValue(-40, L, 52, 0)).toBe(12);
    // No large title: the pin line moves with every point of travel; a drawn header adds its band.
    expect(stickyScrollValue(30, 0, 0, 60)).toBe(90);
  });
});

describe('stickyTranslateRange (pure)', () => {
  it('0 until the value reaches the header, then its travel past it, held where the next header pushes it off', () => {
    expect(stickyTranslateRange(100, 30, 400)).toEqual({
      inputRange: [99, 100, 370, 371],
      outputRange: [0, 0, 270, 270],
    });
    // No next header (the last one): it keeps following.
    expect(stickyTranslateRange(100, 30, undefined)).toEqual({
      inputRange: [99, 100, 101],
      outputRange: [0, 0, 1],
    });
    // A next header closer than this one's height: no hold point.
    expect(stickyTranslateRange(100, 30, 120)).toEqual({
      inputRange: [99, 100, 101],
      outputRange: [0, 0, 1],
    });
  });

  it("inverted (React Native's rule): sticks at the viewport's bottom past layoutY + height − viewport, held at the next header; never in the first viewport or before the viewport is known", () => {
    // Viewport 600: a header at 1000 (height 30) starts sticking at 430 and is pushed off by the next at 1500 (collision 870).
    expect(stickyTranslateRange(1000, 30, 1500, true, 600)).toEqual({
      inputRange: [-1, 0, 430, 431, 870, 871],
      outputRange: [0, 0, 0, 1, 440, 440],
    });
    // No next header: it keeps sticking.
    expect(stickyTranslateRange(1000, 30, undefined, true, 600)).toEqual({
      inputRange: [-1, 0, 430, 431],
      outputRange: [0, 0, 0, 1],
    });
    // In the first viewport: never sticks. Viewport unknown: never sticks.
    expect(stickyTranslateRange(200, 30, 1500, true, 600)).toEqual({
      inputRange: [-1, 0],
      outputRange: [0, 0],
    });
    expect(stickyTranslateRange(1000, 30, 1500, true, undefined)).toEqual({
      inputRange: [-1, 0],
      outputRange: [0, 0],
    });
  });
});

function header(tree: ReactTestRenderer, testID: string) {
  return tree.root.findAll(
    n =>
      typeof n.type !== 'string' &&
      n.props.testID === undefined &&
      n.props.collapsable === false &&
      n.findAll(c => c.props.testID === testID).length > 0,
  )[0]!;
}

function translateOf(node: ReactTestInstance): number {
  const style = StyleSheet.flatten(node.props.style as never) as {
    transform: Array<{translateY: unknown}>;
  };
  const value = style.transform[0]!.translateY;
  return typeof value === 'number' ? value : valueOf(value);
}

describe('ScreenStickyHeader', () => {
  it("outside a stack screen it reads the list's own scroll value, as React Native's header does; inside, the screen's", () => {
    const own = new Animated.Value(0);
    const onLayout = jest.fn();
    const tree = mount(
      <ScreenStickyHeader
        scrollAnimatedValue={own}
        nextHeaderLayoutY={400}
        onLayout={onLayout}
        inverted={false}
        scrollViewHeight={undefined}>
        <View testID="h1" />
      </ScreenStickyHeader>,
    );
    const node = header(tree, 'h1');
    act(() =>
      node.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 100, width: 390, height: 30}},
      }),
    );
    expect(onLayout).toHaveBeenCalled();
    act(() => own.setValue(50));
    expect(translateOf(header(tree, 'h1'))).toBe(0);
    act(() => own.setValue(150));
    expect(translateOf(header(tree, 'h1'))).toBe(50);
    act(() => own.setValue(380));
    expect(translateOf(header(tree, 'h1'))).toBe(270);

    // A screen's value (the pin line under the row): the list's own value is not read.
    const screen = new Animated.Value(52);
    const inScreen = mount(
      <StickyScrollContext.Provider value={Animated.add(screen, 0)}>
        <ScreenStickyHeader
          scrollAnimatedValue={own}
          nextHeaderLayoutY={undefined}
          onLayout={() => undefined}
          inverted={false}
          scrollViewHeight={undefined}>
          <View testID="h2" />
        </ScreenStickyHeader>
      </StickyScrollContext.Provider>,
    );
    act(() =>
      header(inScreen, 'h2').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 52, width: 390, height: 30}},
      }),
    );
    act(() => own.setValue(999));
    expect(translateOf(header(inScreen, 'h2'))).toBe(0);
    act(() => screen.setValue(80));
    expect(translateOf(header(inScreen, 'h2'))).toBe(28);
  });

  it("an inverted list reads its own scroll value with React Native's inverted rule, even inside a stack screen", () => {
    const own = new Animated.Value(0);
    const tree = mount(
      <StickyScrollContext.Provider
        value={Animated.add(new Animated.Value(9999), 0)}>
        <ScreenStickyHeader
          scrollAnimatedValue={own}
          nextHeaderLayoutY={1500}
          onLayout={() => undefined}
          inverted
          scrollViewHeight={600}>
          <View testID="inv" />
        </ScreenStickyHeader>
      </StickyScrollContext.Provider>,
    );
    act(() =>
      header(tree, 'inv').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 1000, width: 390, height: 30}},
      }),
    );
    act(() => own.setValue(400));
    expect(translateOf(header(tree, 'inv'))).toBe(0);
    act(() => own.setValue(500));
    expect(translateOf(header(tree, 'inv'))).toBe(70);
    act(() => own.setValue(900));
    expect(translateOf(header(tree, 'inv'))).toBe(440);
  });

  it("sets setNextHeaderY on its instance (React Native's ScrollView reports the next header through it)", () => {
    const ref = React.createRef<{setNextHeaderY?: (y: number) => void}>();
    mount(
      <ScreenStickyHeader
        ref={ref as never}
        scrollAnimatedValue={new Animated.Value(0)}
        nextHeaderLayoutY={undefined}
        onLayout={() => undefined}
        inverted={false}
        scrollViewHeight={undefined}>
        <View />
      </ScreenStickyHeader>,
    );
    expect(typeof ref.current?.setNextHeaderY).toBe('function');
  });
});

describe('a stack screen without a header search row', () => {});

describe('a screen whose scroll target moves between two lists', () => {
  // Two feeds on one screen, as a feed switch draws them: only the shown list carries the screen's scroll target.
  const ROWS = Array.from({length: 40}, (_, i) => ({id: String(i)}));
  let setShown: (feed: 'a' | 'b' | 'none') => void = () => undefined;
  function Feeds() {
    const [shown, set] = React.useState<'a' | 'b' | 'none'>('a');
    setShown = set;
    const scroll = useScreenScrollProps();
    const target = {
      nativeID: scroll.nativeID,
      ref: scroll.ref,
      onLayout: scroll.onLayout,
      onContentSizeChange: scroll.onContentSizeChange,
    };
    const list = (feed: 'a' | 'b') => (
      <FlatList
        testID={`feed-${feed}`}
        data={ROWS}
        keyExtractor={row => `${feed}-${row.id}`}
        renderItem={({item}) => <Text>{item.id}</Text>}
        stickyHeaderIndices={[0]}
        {...(shown === feed ? target : null)}
      />
    );
    return (
      <>
        {list('a')}
        {list('b')}
      </>
    );
  }
  const host = (tree: ReactTestRenderer, feed: 'a' | 'b') =>
    tree.root
      .findAll(
        n =>
          n.props.testID === `feed-${feed}` &&
          typeof n.props.onScroll === 'function',
      )
      .at(-1)!;
  const scrollTo = (tree: ReactTestRenderer, feed: 'a' | 'b', y: number) =>
    act(() =>
      host(tree, feed).props.onScroll({
        nativeEvent: {
          contentOffset: {x: 0, y},
          contentSize: {width: 390, height: 6000},
          layoutMeasurement: {width: 390, height: 700},
          zoomScale: 1,
        },
        timeStamp: Date.now(),
      }),
    );

  it("the screen's sticky value and the chrome follow a list that comes back where it was, at once, and a list at its top starts at 0", () => {
    const sticky: {value: StickyScroll | null} = {value: null};
    function Page() {
      sticky.value = React.useContext(StickyScrollContext);
      return <Feeds />;
    }
    const S = createStack<{Page: undefined}>();
    const tree = mount(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen name="Page" component={Page} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const key = tree.root
      .findAll(
        n =>
          typeof n.props.testID === 'string' &&
          n.props.testID.startsWith('astryx-stack-screen:'),
      )[0]!
      .props.testID.split(':')[1];
    act(() =>
      hosts.screenInsets(key, {top: 116, right: 0, bottom: 34, left: 0}),
    );
    for (const feed of ['a', 'b'] as const) {
      act(() =>
        host(tree, feed).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 700}},
        }),
      );
    }
    const source = peekKeyedChromeScroll(key);
    // Header chrome reads the direction and top state while it subscribes.
    const off = source.subscribe(() => undefined);
    // Feed A deep: the list reports its offset, and the native mapping writes the same offset into the source.
    scrollTo(tree, 'a', 3100);
    act(() => source.scrollY.setValue(3100));
    const deep = valueOf(sticky.value);
    expect(valueOf(source.scrollY)).toBe(3100);
    // B is shown (at its top): the source starts at B's offset, 0.
    act(() => setShown('b'));
    expect(valueOf(source.scrollY)).toBe(0);
    expect(source.getState().isAtTop).toBe(true);
    // A comes back: the source and the sticky value are where A is, before A scrolls again.
    act(() => setShown('a'));
    expect(valueOf(source.scrollY)).toBe(3100);
    expect(valueOf(sticky.value)).toBe(deep);
    expect(source.getState().isAtTop).toBe(false);
    // A moment with no list feeding the source, then A again: the value is A's at once.
    act(() => setShown('none'));
    act(() => setShown('a'));
    expect(valueOf(source.scrollY)).toBe(3100);
    expect(valueOf(sticky.value)).toBe(deep);
    off();
  });
});

describe('the accessibility order under a pinned sticky header', () => {
  // React Native's ScrollView wraps each sticky child in StickyHeaderComponent; the test renderer's ScrollView does not.
  function StickyScrollView({
    children,
    stickyHeaderIndices = [],
    StickyHeaderComponent,
    ...rest
  }: {
    children?: React.ReactNode;
    stickyHeaderIndices?: number[];
    StickyHeaderComponent?: typeof ScreenStickyHeader;
  }) {
    const own = React.useRef(new Animated.Value(0)).current;
    const items = React.Children.toArray(children);
    return (
      <View {...rest}>
        {items.map((child, index) =>
          StickyHeaderComponent && stickyHeaderIndices.includes(index) ? (
            <StickyHeaderComponent
              key={`sticky-${index}`}
              scrollAnimatedValue={own}
              nextHeaderLayoutY={undefined}
              onLayout={() => undefined}
              inverted={false}
              scrollViewHeight={undefined}>
              {child as React.ReactElement}
            </StickyHeaderComponent>
          ) : (
            child
          ),
        )}
      </View>
    );
  }
  const ROWS = Array.from({length: 12}, (_, i) => `row ${i}`);
  function Feed() {
    const scroll = useScreenScrollProps();
    return (
      <FlatList
        {...scroll}
        data={ROWS}
        initialNumToRender={ROWS.length}
        keyExtractor={row => row}
        renderItem={({item}) => <Text>{item}</Text>}
        ListHeaderComponent={<Text>feed switch</Text>}
        stickyHeaderIndices={[0]}
        renderScrollComponent={(props: object) => (
          <StickyScrollView {...props} />
        )}
      />
    );
  }
  // What TalkBack and VoiceOver reach, in order: text not inside a subtree hidden from assistive technology.
  function accessibilityOrder(tree: ReactTestRenderer): string[] {
    const out: string[] = [];
    const walk = (node: ReactTestInstance | string) => {
      if (typeof node === 'string') {
        return;
      }
      if (
        node.props.importantForAccessibility === 'no-hide-descendants' ||
        node.props.accessibilityElementsHidden === true
      ) {
        return;
      }
      if (
        (node.type as unknown) === 'Text' &&
        typeof node.props.children === 'string'
      ) {
        out.push(node.props.children);
        return;
      }
      node.children.forEach(walk);
    };
    walk(tree.root);
    return out;
  }
  // The host view around a row that reports its layout (React Native's cell, or the screen's cell renderer).
  function cellOf(tree: ReactTestInstance, label: string): ReactTestInstance {
    let node: ReactTestInstance | null = tree.find(
      n => (n.type as unknown) === 'Text' && n.props.children === label,
    );
    while (
      node !== null &&
      !(
        typeof node.type === 'string' &&
        typeof node.props.onFocusCapture === 'function'
      )
    ) {
      node = node.parent;
    }
    return node!;
  }

  it('while the header is pinned, rows fully under it leave the order: the order goes header -> first row in view; unpinned, nothing changes', () => {
    const S = createStack<{Feed: undefined}>();
    const tree = mount(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen name="Feed" component={Feed} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const key = tree.root
      .findAll(
        n =>
          typeof n.props.testID === 'string' &&
          n.props.testID.startsWith('astryx-stack-screen:'),
      )[0]!
      .props.testID.split(':')[1];
    act(() =>
      hosts.screenInsets(key, {top: 116, right: 0, bottom: 34, left: 0}),
    );
    const sticky = tree.root.findByType(ScreenStickyHeader);
    const headerHost = sticky.find(
      n => typeof n.type === 'string' && typeof n.props.onLayout === 'function',
    );
    act(() =>
      headerHost.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 60}},
      }),
    );
    ROWS.forEach((row, i) =>
      act(() =>
        cellOf(tree.root, row).props.onLayout?.({
          nativeEvent: {
            layout: {x: 0, y: 60 + i * 100, width: 390, height: 100},
          },
        }),
      ),
    );
    const source = peekKeyedChromeScroll(key);
    // At rest: every row is in the order after the header.
    expect(accessibilityOrder(tree).slice(0, 3)).toEqual([
      'feed switch',
      'row 0',
      'row 1',
    ]);
    // Scrolled deep: the header pins (its value travels past its layout), and the rows above its bottom are under it.
    act(() => source.scrollY.setValue(450));
    act(() => jest.advanceTimersByTime(100));
    const order = accessibilityOrder(tree);
    expect(order[0]).toBe('feed switch');
    expect(order[1]).not.toBe('row 0');
    // The first row after the header is the first one that ends below the header's pinned bottom edge.
    const translation = translateOf(headerHost);
    expect(translation).toBeGreaterThan(0);
    const pinnedBottom = 60 + translation;
    const firstInView = ROWS.findIndex(
      (_, i) => 60 + i * 100 + 100 > pinnedBottom,
    );
    expect(order[1]).toBe(`row ${firstInView}`);
    expect(order.length).toBe(1 + ROWS.length - firstInView);
    // Back at the top: unpinned, every row comes back.
    act(() => source.scrollY.setValue(-116));
    act(() => jest.advanceTimersByTime(100));
    expect(accessibilityOrder(tree).length).toBe(1 + ROWS.length);
  });

  it('a SectionList: the pinned section header stays, the rows under it leave, and the section headers still below it stay', () => {
    const SECTIONS = ['A', 'B', 'C'].map(name => ({
      title: `header ${name}`,
      data: [1, 2, 3].map(n => `${name}${n}`),
    }));
    function Sections() {
      const scroll = useScreenScrollProps();
      return (
        <SectionList
          {...scroll}
          sections={SECTIONS}
          initialNumToRender={20}
          keyExtractor={item => item}
          renderItem={({item}) => <Text>{item}</Text>}
          renderSectionHeader={({section}: {section: {title: string}}) => (
            <Text>{section.title}</Text>
          )}
          stickySectionHeadersEnabled
          renderScrollComponent={(props: object) => (
            <StickyScrollView {...props} />
          )}
        />
      );
    }
    const S = createStack<{Sections: undefined}>();
    const tree = mount(
      themedElement(
        <NavigationRoot>
          <S.Navigator render="system">
            <S.Screen name="Sections" component={Sections} />
          </S.Navigator>
        </NavigationRoot>,
      ),
    );
    const key = tree.root
      .findAll(
        n =>
          typeof n.props.testID === 'string' &&
          n.props.testID.startsWith('astryx-stack-screen:'),
      )[0]!
      .props.testID.split(':')[1];
    act(() =>
      hosts.screenInsets(key, {top: 116, right: 0, bottom: 34, left: 0}),
    );
    // Each section: a 40 pt header, then three 100 pt rows (340 pt in all). A header's wrapper reports its list position;
    // its cell, inside the wrapper, reports the wrapper's top (0), as React Native lays a sticky header out.
    const wrappers = tree.root
      .findAllByType(ScreenStickyHeader)
      .map(sticky =>
        sticky.find(
          n =>
            typeof n.type === 'string' &&
            typeof n.props.onLayout === 'function',
        ),
      );
    expect(wrappers.length).toBe(3);
    SECTIONS.forEach((section, s) => {
      act(() =>
        wrappers[s]!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: s * 340, width: 390, height: 40}},
        }),
      );
      act(() =>
        cellOf(tree.root, section.title).props.onLayout?.({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 40}},
        }),
      );
      section.data.forEach((row, r) =>
        act(() =>
          cellOf(tree.root, row).props.onLayout?.({
            nativeEvent: {
              layout: {
                x: 0,
                y: s * 340 + 40 + r * 100,
                width: 390,
                height: 100,
              },
            },
          }),
        ),
      );
    });
    const source = peekKeyedChromeScroll(key);
    // Header A pins about 200 pt into section A; B and C are still below it.
    act(() => source.scrollY.setValue(84));
    act(() => jest.advanceTimersByTime(100));
    const edge = translateOf(wrappers[0]!) + 40;
    expect(translateOf(wrappers[1]!)).toBe(0);
    const order = accessibilityOrder(tree);
    expect(order).toContain('header A');
    expect(order).toContain('header B');
    expect(order).toContain('header C');
    const coveredA = SECTIONS[0]!.data.filter(
      (_, r) => 40 + r * 100 + 100 <= edge,
    );
    expect(coveredA.length).toBeGreaterThan(0);
    coveredA.forEach(row => expect(order).not.toContain(row));
    expect(order).toEqual([
      'header A',
      ...SECTIONS[0]!.data.filter(row => !coveredA.includes(row)),
      'header B',
      ...SECTIONS[1]!.data,
      'header C',
      ...SECTIONS[2]!.data,
    ]);
  });
});
