// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useGroupedListMetrics, ListGroupedHeader and ListGroupedFooter (library addition): insetGrouped's page metrics and
 * header/footer words for a grouped page that draws its own rows (a windowed FlatList), and List insetGrouped reading the
 * same values. iOS 26.2 Settings (UIKit's system minimum layout margin): the card 16 pt in on phones up to 402 pt wide, the
 * text 16 pt in from the card (x 32); 20 pt from 414 (captured 20 on 420 and 440); Android and the web add no margin. These check what the view tree sets, not a device.
 */
import React from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {Text} from '../Text/Text';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {List} from './List';
import {ListItem} from './ListItem';
import {
  ListGroupedFooter,
  ListGroupedHeader,
  ListGroupedPage,
  useGroupedListMetrics,
  type GroupedListMetrics,
} from './groupedListMetrics';
import {groupedBackground} from '../theme/contrast';
import type {ItemDensity} from '../Item/Item.styles';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({width: 402, height: 874, scale: 3, fontScale: 1})),
}));
const windowMock = useWindowDimensions as unknown as jest.Mock;
const atWidth = (width: number) =>
  windowMock.mockImplementation(() => ({
    width,
    height: 874,
    scale: 3,
    fontScale: 1,
  }));

const style = (node: ReactTestInstance) =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;

function onPlatform<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

function metricsOf(density?: ItemDensity): {
  metrics: GroupedListMetrics;
  a: Astryx;
} {
  let metrics: GroupedListMetrics | undefined;
  let a: Astryx | undefined;
  function Probe() {
    metrics = useGroupedListMetrics(density);
    a = useAstryx();
    return null;
  }
  renderWithTheme(<Probe />);
  return {metrics: metrics!, a: a!};
}

/** The nearest host ancestor (or self) that sets `key` in its style. */
function styledAncestor(
  node: ReactTestInstance,
  key: string,
): ReactTestInstance | null {
  let at: ReactTestInstance | null = node;
  while (at) {
    if (isHost(at) && style(at)[key] !== undefined) {
      return at;
    }
    at = at.parent;
  }
  return null;
}

afterEach(() => atWidth(402));

describe('useGroupedListMetrics (library addition)', () => {
  it('iOS 402 pt: card 16 pt in, text inset = the table density inline padding (16 pt: text x 32, as Settings), gaps s2', () => {
    const {metrics, a} = metricsOf();
    expect(metrics).toEqual({
      marginHorizontal: 16,
      textInset: a.tokens.space.s4,
      headerGap: a.tokens.space.s2,
      footerGap: a.tokens.space.s2,
      pageInset: 16,
      pagePadding: 0,
    });
    expect(metrics.marginHorizontal + metrics.textInset).toBe(32);
  });

  it.each([375, 390, 402])('iOS %i pt: 16 pt (Settings)', width => {
    atWidth(width);
    expect(metricsOf().metrics).toMatchObject({
      marginHorizontal: 16,
      pageInset: 16,
      pagePadding: 0,
    });
  });

  it.each([414, 420, 440])('iOS %i pt: 20 pt (Settings)', width => {
    atWidth(width);
    expect(metricsOf().metrics).toMatchObject({
      marginHorizontal: 20,
      pageInset: 20,
      pagePadding: 0,
    });
  });

  it('Android adds no margin', () => {
    onPlatform('android', () => {
      const {metrics, a} = metricsOf();
      // The List adds none, so the page pads the screen gutter: the card still stands s4 from the screen.
      expect(metrics).toMatchObject({
        marginHorizontal: 0,
        pageInset: a.tokens.space.s4,
        pagePadding: a.tokens.space.s4,
      });
    });
  });

  it('the text inset follows the density', () => {
    const {metrics, a} = metricsOf('balanced');
    expect(metrics.textInset).toBe(a.tokens.space.s2);
  });
});

describe('ListGroupedHeader / ListGroupedFooter', () => {
  it('iOS: the header is body-size secondary words on the text line, a heading; the footer supporting words', () => {
    const tree = renderWithTheme(
      <>
        <ListGroupedHeader id="h">Open times</ListGroupedHeader>
        <ListGroupedFooter id="f">Kept on this device.</ListGroupedFooter>
      </>,
    );
    const {metrics} = metricsOf();
    const header = findByTestID(tree.root, 'h');
    expect(header.props.accessibilityRole).toBe('header');
    expect(style(header)).toMatchObject({
      paddingHorizontal: metrics.textInset,
      marginBottom: metrics.headerGap,
    });
    expect(header.findByType(Text).props).toMatchObject({
      type: 'body',
      color: 'secondary',
    });
    const footer = findByTestID(tree.root, 'f');
    expect(style(footer)).toMatchObject({
      paddingHorizontal: metrics.textInset,
      marginTop: metrics.footerGap,
    });
    expect(footer.findByType(Text).props).toMatchObject({
      type: 'supporting',
      color: 'secondary',
    });
  });

  it('Android: the header is supporting words, still a heading', () => {
    onPlatform('android', () => {
      const tree = renderWithTheme(
        <ListGroupedHeader id="h">General</ListGroupedHeader>,
      );
      const header = findByTestID(tree.root, 'h');
      expect(header.props.accessibilityRole).toBe('header');
      expect(header.findByType(Text).props.type).toBe('supporting');
    });
  });

  it('a non-text child is drawn as given (no heading role imposed)', () => {
    const tree = renderWithTheme(
      <ListGroupedHeader id="h">
        <Text type="label">Custom</Text>
      </ListGroupedHeader>,
    );
    const header = findByTestID(tree.root, 'h');
    expect(header.props.accessibilityRole).toBeUndefined();
    expect(header.findByType(Text).props.type).toBe('label');
  });
});

describe('List insetGrouped reads the same values', () => {
  function grouped(density: ItemDensity = 'table') {
    return renderWithTheme(
      <List
        id="g"
        variant="insetGrouped"
        hasDividers
        density={density}
        header="General"
        footer="Signing out keeps your files.">
        <ListItem id="r0" label="About" />
      </List>,
    );
  }

  for (const [label, os, width] of [
    ['iOS 402', 'ios', 402],
    ['iOS 375', 'ios', 375],
    ['Android', 'android', 402],
  ] as const) {
    it(`${label}: List's margin, header and footer styles equal the hook's`, () => {
      atWidth(width);
      onPlatform(os, () => {
        const {metrics} = metricsOf('table');
        const tree = grouped('table');
        const root = findByTestID(tree.root, 'g');
        expect(style(root).marginHorizontal ?? 0).toBe(
          metrics.marginHorizontal,
        );
        const words = root.findAllByType(Text);
        const header = styledAncestor(
          words.find(n => n.props.children === 'General')!,
          'paddingHorizontal',
        )!;
        const footer = styledAncestor(
          words.find(
            n => n.props.children === 'Signing out keeps your files.',
          )!,
          'paddingHorizontal',
        )!;
        expect(style(header)).toMatchObject({
          paddingHorizontal: metrics.textInset,
          marginBottom: metrics.headerGap,
        });
        expect(header.props.accessibilityRole).toBe('header');
        expect(style(footer)).toMatchObject({
          paddingHorizontal: metrics.textInset,
          marginTop: metrics.footerGap,
        });
      });
    });
  }
});

describe('ListGroupedPage (library addition): owns the page edge', () => {
  function page(contentContainerStyle?: object) {
    return renderWithTheme(
      <ListGroupedPage
        id="p"
        {...(contentContainerStyle ? {contentContainerStyle} : null)}>
        <List
          id="g1"
          variant="insetGrouped"
          hasDividers
          density="table"
          header="Connections">
          <ListItem label="Wi-Fi" />
        </List>
        <List
          id="g2"
          variant="insetGrouped"
          hasDividers
          density="table"
          footer="Kept on this device.">
          <ListItem label="About" />
        </List>
      </ListGroupedPage>,
    );
  }
  const content = (tree: ReturnType<typeof page>) =>
    (StyleSheet.flatten(
      tree.root.findByType(ScrollView).props.contentContainerStyle,
    ) ?? {}) as Record<string, unknown>;
  /** The card's edge from the screen: the page's horizontal padding plus the List's own margin. */
  const cardEdge = (tree: ReturnType<typeof page>, id: string) =>
    Number(content(tree).paddingHorizontal ?? 0) +
    Number(style(findByTestID(tree.root, id)).marginHorizontal ?? 0);

  for (const [label, os, width, edge] of [
    ['iOS 402', 'ios', 402, 16],
    ['iOS 440', 'ios', 440, 20],
    ['iOS 375', 'ios', 375, 16],
    ['Android', 'android', 402, 16],
  ] as const) {
    it(`${label}: every card sits ${edge} from the screen, text at ${edge + 16}`, () => {
      atWidth(width);
      onPlatform(os, () => {
        const tree = page();
        const {metrics} = metricsOf();
        expect(cardEdge(tree, 'g1')).toBe(edge);
        expect(cardEdge(tree, 'g2')).toBe(edge);
        expect(edge + metrics.textInset).toBe(edge + 16);
        expect(content(tree).paddingHorizontal).toBe(metrics.pagePadding);
      });
    });
  }

  it('a scroll view on the grouped page colour; the groups a section gap apart', () => {
    const tree = page();
    const {a} = metricsOf();
    // The page is the outermost scroll view (Jest's ScrollView stand-in gives the Lists no scroller context, so there they
    // draw their own; in an app they render in flow inside it).
    const outer = tree.root.findAllByType(ScrollView)[0]!;
    expect(StyleSheet.flatten(outer.props.style)).toMatchObject({
      backgroundColor: groupedBackground(a),
    });
    expect(content(tree)).toMatchObject({
      gap: a.tokens.space.s6,
      paddingVertical: a.tokens.space.s6,
    });
  });

  it('a content style with horizontal padding warns and the page keeps its edge (the double inset cannot happen)', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const tree = page({
        paddingHorizontal: 16,
        paddingStart: 8,
        marginHorizontal: 4,
        paddingBottom: 40,
      });
      const own = warn.mock.calls.filter(call =>
        String(call[0]).includes('ListGroupedPage owns the page edge'),
      );
      expect(own).toHaveLength(1);
      expect(String(own[0]![0])).toContain('paddingHorizontal');
      const c = content(tree);
      expect(c.paddingHorizontal).toBe(0);
      expect(c.paddingStart).toBeUndefined();
      expect(c.marginHorizontal).toBe(0);
      expect(cardEdge(tree, 'g1')).toBe(16);
    } finally {
      warn.mockRestore();
    }
  });

  it('vertical room in the content style is kept, with no warning', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const tree = page({paddingBottom: 40});
      expect(content(tree).paddingBottom).toBe(40);
      expect(
        warn.mock.calls.some(call =>
          String(call[0]).includes('ListGroupedPage'),
        ),
      ).toBe(false);
    } finally {
      warn.mockRestore();
    }
  });
});
