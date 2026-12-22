// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Layout. These tests check what the view tree sets (region order, padding, dividers, insets), not what a device
 * lays out or what VoiceOver or TalkBack read.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, textContent} from '../../test/tree';
import {AppShell} from '../AppShell/AppShell';
import {HStack} from '../HStack/HStack';
import {InsetsProvider} from '../platform/insets';
import {Section} from '../Section/Section';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {examples} from './Layout.examples';
import {Layout} from './Layout';
import {LAYOUT_CONTRACT} from './Layout.contract';
import {LayoutContent} from './LayoutContent';
import {LayoutFooter} from './LayoutFooter';
import {LayoutHeader} from './LayoutHeader';
import {LayoutPanel} from './LayoutPanel';
import {SampleFrame} from './internal/samples';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  fakeKeyboard,
  hostChildren,
  hostParent,
  render,
} from './__tests__/layoutTestUtils';

const INSETS = {top: 47, right: 3, bottom: 34, left: 5};

describe('Layout', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: height defaults to fill; contentWidth is web-only; slots are content', () => {
    expect(LAYOUT_CONTRACT.core.height?.default).toBe('fill');
    expect(LAYOUT_CONTRACT.webOnly).toEqual([
      'contentWidth',
      'children',
      'ref',
    ]);
    for (const slot of ['content', 'header', 'footer', 'start', 'end']) {
      expect(LAYOUT_CONTRACT.core[slot]?.kind).toBe('content');
    }
  });

  it('height: fill grows into its parent; auto keeps the content height', () => {
    expect(render(<Layout id="x" />).style()).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
    });
    expect(
      render(<Layout id="x" height="auto" />).style().flexGrow,
    ).toBeUndefined();
  });

  it('takes its parent’s full width in both heights, so a centring parent (a doc-site stage) cannot shrink it', () => {
    // Round-5 review: the root collapsed to its content's width in a bounded parent that centres its children.
    const fill = render(<Layout id="x" />).style();
    expect(fill).toMatchObject({
      alignSelf: 'stretch',
      flexGrow: 1,
      flexShrink: 1,
    });
    expect(fill.flexBasis).toBeUndefined();
    const auto = render(<Layout id="x" height="auto" />).style();
    expect(auto.alignSelf).toBe('stretch');
    expect(auto.flexGrow).toBeUndefined();
    expect(auto.height).toBeUndefined();
    // Its regions stretch too, and so does the examples' preview frame around it.
    expect(
      render(<Layout id="x" header={<LayoutHeader id="h" />} />).style('h')
        .alignSelf,
    ).toBe('stretch');
    const framed = render(
      <SampleFrame height="short">
        <Layout id="x" />
      </SampleFrame>,
    );
    expect(
      StyleSheet.flatten(hostParent(framed.host()).props.style),
    ).toMatchObject({alignSelf: 'stretch'});
  });

  it('has a width floor of its parent’s offered width in a column, never a fixed width, and none in a row', () => {
    // Round-7 review: in a doc-site tile the Layout's parent is only as wide as its content, so `alignSelf: 'stretch'`
    // alone left the Layout (and its header) about 180 dp wide. A percentage minimum resolves against the width the
    // parent is offered (unbounded: nothing), so it fills a bounded tile and cannot overflow a shrink-wrapped parent.
    for (const height of ['fill', 'auto'] as const) {
      const style = render(<Layout id="x" height={height} />).style();
      expect(style).toMatchObject({alignSelf: 'stretch', minWidth: '100%'});
      expect(style.width).toBeUndefined();
      expect(style.maxWidth).toBeUndefined();
    }
    // The regions and the examples' preview frame carry the same floor, alone or inside a Layout.
    for (const region of [
      <LayoutHeader id="r" />,
      <LayoutFooter id="r" />,
      <LayoutContent id="r" />,
      <LayoutContent id="r" isScrollable={false} />,
    ]) {
      expect(render(region).style('r')).toMatchObject({
        alignSelf: 'stretch',
        minWidth: '100%',
      });
    }
    const whole = render(
      <Layout
        id="x"
        header={<LayoutHeader id="h" />}
        content={<LayoutContent id="c" />}
        footer={<LayoutFooter id="f" />}
      />,
    );
    for (const id of ['h', 'c', 'f']) {
      expect(whole.style(id).minWidth).toBe('100%');
    }
    const framed = render(
      <SampleFrame height="short">
        <Layout id="x" />
      </SampleFrame>,
    );
    expect(
      StyleSheet.flatten(hostParent(framed.host()).props.style),
    ).toMatchObject({alignSelf: 'stretch', minWidth: '100%'});
    // In a row a 100 % floor would push siblings out: the round-5 stretch and flexGrow apply instead.
    const inRow = render(
      <HStack>
        <Layout id="x" />
        <Text>Side</Text>
      </HStack>,
    ).style();
    expect(inRow).toMatchObject({alignSelf: 'stretch', flexGrow: 1});
    expect(inRow.minWidth).toBeUndefined();
    const frameInRow = render(
      <HStack>
        <SampleFrame>
          <Layout id="x" />
        </SampleFrame>
      </HStack>,
    );
    expect(
      StyleSheet.flatten(hostParent(frameInRow.host()).props.style).minWidth,
    ).toBeUndefined();
    // A column stack, or a Layout region's own column inside a row, restores it.
    expect(
      render(
        <VStack>
          <Layout id="x" />
        </VStack>,
      ).style().minWidth,
    ).toBe('100%');
    expect(
      render(
        <HStack>
          <LayoutContent>
            <Layout id="x" height="auto" />
          </LayoutContent>
        </HStack>,
      ).style().minWidth,
    ).toBe('100%');
  });

  it('places header, then start | content | end in a row, then footer', () => {
    const {host} = render(
      <Layout
        id="x"
        header={<Text>H</Text>}
        start={<Text>S</Text>}
        content={<Text>C</Text>}
        end={<Text>E</Text>}
        footer={<Text>F</Text>}
      />,
    );
    const [header, middle, footer] = hostChildren(host()) as [
      ReactTestInstance,
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(textContent(header)).toBe('H');
    expect(textContent(footer)).toBe('F');
    expect(hostChildren(middle).map(node => textContent(node))).toEqual([
      'S',
      'C',
      'E',
    ]);
  });

  it('regions default to the core inset (spacing 4); Layout padding sets them; a nested Layout does not inherit it', () => {
    const header = (node: React.ReactElement) =>
      render(node).style('h').padding;
    const {a} = render(<Layout />);
    expect(header(<Layout header={<LayoutHeader id="h" />} />)).toBe(
      a.tokens.space.s4,
    );
    expect(
      header(<Layout padding={2} header={<LayoutHeader id="h" />} />),
    ).toBe(a.tokens.space.s2);
    expect(
      header(
        <Layout
          padding={2}
          content={<Layout header={<LayoutHeader id="h" />} />}
        />,
      ),
    ).toBe(a.tokens.space.s4);
  });

  it('without padding, regions use the enclosing Section padding', () => {
    const {style, a} = render(
      <Section padding={6}>
        <Layout header={<LayoutHeader id="h" />} />
      </Section>,
    );
    expect(style('h').padding).toBe(a.tokens.space.s6);
  });

  it('defaultHasDividers sets header/footer dividers; their own hasDivider wins; nested layouts inherit it', () => {
    const {a, style} = render(
      <Layout
        defaultHasDividers
        header={<LayoutHeader id="h" />}
        footer={<LayoutFooter id="f" hasDivider={false} />}
        content={<Layout header={<LayoutHeader id="n" />} />}
      />,
    );
    expect(style('h').borderBottomWidth).toBe(a.tokens.size.borderWidth);
    expect(style('f').borderTopWidth).toBeUndefined();
    expect(style('n').borderBottomWidth).toBe(a.tokens.size.borderWidth);
  });

  it('a fill Layout with no frame around it pads by the app-fed insets (logical sides)', () => {
    const {style} = render(
      <InsetsProvider insets={INSETS}>
        <Layout id="x" />
      </InsetsProvider>,
    );
    expect(style()).toMatchObject({
      paddingTop: 47,
      paddingBottom: 34,
      paddingStart: 5,
      paddingEnd: 3,
    });
  });

  it('applies no insets when auto, nested in a fill Layout, or inside AppShell', () => {
    expect(
      render(
        <InsetsProvider insets={INSETS}>
          <Layout id="x" height="auto" />
        </InsetsProvider>,
      ).style().paddingTop,
    ).toBeUndefined();
    expect(
      render(
        <InsetsProvider insets={INSETS}>
          <Layout content={<Layout id="x" />} />
        </InsetsProvider>,
      ).style().paddingTop,
    ).toBeUndefined();
    expect(
      render(
        <InsetsProvider insets={INSETS}>
          <AppShell>
            <Layout id="x" />
          </AppShell>
        </InsetsProvider>,
      ).style().paddingTop,
    ).toBeUndefined();
  });

  it('lifts its bottom edge above the keyboard (the shared keyboard frame: one Keyboard subscription) and drops the listeners on unmount', () => {
    const keyboard = fakeKeyboard();
    try {
      const {style, tree} = render(
        <InsetsProvider insets={INSETS}>
          <Layout id="x" />
        </InsetsProvider>,
      );
      // The shared frame's six listeners (will/did show, hide and change-frame), once for the app.
      expect(keyboard.count()).toBe(6);
      keyboard.emit('keyboardDidShow', 300);
      expect(style().paddingBottom).toBe(300);
      keyboard.emit('keyboardDidHide');
      expect(style().paddingBottom).toBe(34);
      keyboard.emit('keyboardWillShow', 20);
      expect(style().paddingBottom).toBe(34);
      act(() => tree.unmount());
      expect(keyboard.count()).toBe(0);
      render(<Layout id="x" height="auto" />);
      expect(keyboard.count()).toBe(0);
    } finally {
      keyboard.restore();
    }
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => <Layout {...base} content={child} />);
  });

  it('accessibility: layout only; regions stay separate', () => {
    expectLayoutOnly(
      <Layout
        id="x"
        header={
          <LayoutHeader>
            <Text>H</Text>
          </LayoutHeader>
        }
        content={
          <LayoutContent isScrollable={false}>
            <Text>C</Text>
          </LayoutContent>
        }
      />,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <Layout height="fill" />,
      <Layout height="auto" padding={2} />,
    );
  });

  it('reads the theme through its regions: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Layout
        defaultHasDividers
        header={
          <LayoutHeader id="h">
            <Text>H</Text>
          </LayoutHeader>
        }
        start={
          <LayoutPanel id="p" hasDivider width={120} isScrollable={false} />
        }
      />,
      root => [findByTestID(root, 'h'), findByTestID(root, 'p')],
      {allowEqual: ['width']},
    );
    expectRendersWithoutProvider(
      <Layout
        id="x"
        header={<LayoutHeader />}
        content={<LayoutContent />}
        footer={<LayoutFooter />}
      />,
    );
  });
});
