// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The cover's rest rule on a stack screen (chrome/stickyCover, chrome/stickyScroll): the row a pinned sticky header's
 * edge crosses gets the edge (its covered parts leave the accessibility tree, on Android through the native row) only
 * while the screen's scroll rests and the screen is focused. Any move of the offset takes it back at once: a drag,
 * momentum, or TalkBack's or VoiceOver's own scroll action, which moves the offset with no touch. The native row is the
 * platform's CoverRowView, stood in by a host view here; checked with the platform's JS stand-in hosts.
 */
import React from 'react';
import {Animated, FlatList, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {peekKeyedChromeScroll} from '../../platform/chromeScroll';
import {CHROME_SCROLL_REST_MS} from '../../platform/internal/chromeScrollRest';
import {NavigationRoot, createStack, useScreenScrollProps} from '../index';
import type {NavigationRef} from '../index';
import {createNavigationRef} from '../index';
import {ScreenStickyHeader} from './stickyHeader';

jest.mock('../../../platform/src/coverRow/CoverRowView', () => {
  const ReactNative = jest.requireActual('react-native');
  const ReactModule = jest.requireActual('react');
  const Host = 'AstryxCoverRowView';
  return {
    COVER_ROW_VIEW_NAME: Host,
    isCoverRowViewAvailable: () => true,
    CoverRowView: ({children, ...rest}: {children?: React.ReactNode}) =>
      ReactModule.createElement(
        Host,
        rest,
        ReactModule.createElement(ReactNative.View, null, children),
      ),
  };
});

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
  return (
    <View {...rest}>
      {React.Children.toArray(children).map((child, index) =>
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

const ROWS = Array.from({length: 8}, (_, i) => `row ${i}`);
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
      renderScrollComponent={(props: object) => <StickyScrollView {...props} />}
    />
  );
}
function Other() {
  return <Text>other</Text>;
}

const rowOf = (tree: ReactTestRenderer, label: string): ReactTestInstance => {
  let node: ReactTestInstance | null = tree.root.find(
    n => (n.type as unknown) === 'Text' && n.props.children === label,
  );
  while (node !== null && (node.type as unknown) !== 'AstryxCoverRowView') {
    node = node.parent;
  }
  return node!;
};

describe('the row a pinned header crosses: covered parts only at rest', () => {
  it('rest sets the edge; a scroll with no touch (an accessibility scroll action) clears it at once; the next rest sets it again; leaving the screen clears it', () => {
    const S = createStack<{Feed: undefined; Other: undefined}>();
    const nav: NavigationRef = createNavigationRef();
    const tree = mount(
      themedElement(
        <NavigationRoot ref={nav}>
          <S.Navigator render="system">
            <S.Screen name="Feed" component={Feed} />
            <S.Screen name="Other" component={Other} />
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
    const headerHost = tree.root
      .findByType(ScreenStickyHeader)
      .find(
        n =>
          typeof n.type === 'string' && typeof n.props.onLayout === 'function',
      );
    act(() =>
      headerHost.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 60}},
      }),
    );
    ROWS.forEach((row, i) =>
      act(() =>
        rowOf(tree, row).props.onLayout({
          nativeEvent: {
            layout: {x: 0, y: 60 + i * 300, width: 390, height: 300},
          },
        }),
      ),
    );
    const source = peekKeyedChromeScroll(key);
    const edges = () =>
      ROWS.map(row => rowOf(tree, row).props.coverBottom as number);
    // A row the edge crosses gets it inside the row; a row covered in full gets one past its bottom.
    const crossing = () => edges().filter(edge => edge >= 0 && edge < 300);
    const whole = () => edges().filter(edge => edge >= 300);
    // Deep: the header pins; while the offset moves nothing inside a row is covered.
    act(() => source.scrollY.setValue(700));
    act(() => jest.advanceTimersByTime(20));
    expect(crossing()).toEqual([]);
    expect(whole()).toEqual([]);
    // At rest: exactly one row, the one the edge crosses, gets the edge inside it, and the rows above it are covered in full.
    act(() => jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + 50));
    expect(crossing().length).toBe(1);
    expect(whole().length).toBeGreaterThan(0);
    // An accessibility scroll action moves the offset with no touch: the edge goes (the native row holds its tree while
    // TalkBack's focus is in the list).
    act(() => source.scrollY.setValue(760));
    expect(crossing()).toEqual([]);
    act(() => jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + 50));
    expect(crossing().length).toBe(1);
    // Another screen pushed on top: the covered screen's rows clear at once (−2), TalkBack's hold or not.
    act(() => nav.navigate('Other'));
    act(() => jest.advanceTimersByTime(CHROME_SCROLL_REST_MS + 50));
    expect(crossing()).toEqual([]);
    expect(edges().every(edge => edge === -2)).toBe(true);
  });
});
