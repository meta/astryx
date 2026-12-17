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
import {
  InsetsProvider,
  useReportChromeInset,
  type Insets4,
} from '../platform/insets';
import {ScreenInsetsProvider} from '../navigation/core/insets';
import {useScreenScrollProps} from '../navigation/chrome/screen';
import {ModalWindow} from '../internal/modalWindow';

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

describe('ListGroupedPage (library addition): bottom room on Android', () => {
  // Android ignores contentInsetAdjustmentBehavior and an app runs edge to edge (React Native 0.88), so the page pads
  // the window's bottom inset itself: on a 3-button navigation bar (48 dp) the last group otherwise ended under the bar
  // when scrolled to the end. iOS keeps UIKit's automatic adjustment and pads nothing more.
  const WINDOW: Insets4 = {top: 24, right: 0, bottom: 48, left: 0};
  function groups() {
    return [
      <List key="g1" id="g1" variant="insetGrouped" header="Connections">
        <ListItem label="Wi-Fi" />
      </List>,
      <List key="g2" id="g2" variant="insetGrouped" footer="Kept.">
        <ListItem label="About" />
      </List>,
    ];
  }
  const bottomOf = (tree: ReturnType<typeof renderWithTheme>) => {
    const flat = (StyleSheet.flatten(
      tree.root.findAllByType(ScrollView)[0]!.props.contentContainerStyle,
    ) ?? {}) as Record<string, unknown>;
    return Number(flat.paddingBottom ?? flat.paddingVertical ?? 0);
  };
  const gap = () => metricsOf().a.tokens.space.s6;
  function ScreenPage(props: {testID: string}) {
    // A screen's scroll props spread in, as the router's typecheck promises they fit.
    return (
      <ListGroupedPage {...useScreenScrollProps()} id={props.testID}>
        {groups()}
      </ListGroupedPage>
    );
  }

  for (const [label, navigationBar] of [
    ['gesture navigation', 24],
    ['3-button navigation', 48],
  ] as const) {
    it(`Android, ${label}: the content's bottom padding is the section gap plus the window's bottom inset`, () => {
      onPlatform('android', () => {
        const tree = renderWithTheme(
          <InsetsProvider insets={{...WINDOW, bottom: navigationBar}}>
            <ListGroupedPage contentInsetAdjustmentBehavior="automatic">
              {groups()}
            </ListGroupedPage>
          </InsetsProvider>,
        );
        expect(bottomOf(tree)).toBe(gap() + navigationBar);
      });
    });
  }

  it("Android: the chrome over the bottom edge (an app's tab bar) is cleared too", () => {
    onPlatform('android', () => {
      const tree = renderWithTheme(
        <InsetsProvider insets={WINDOW} chrome={{bottom: 80}}>
          <ListGroupedPage>{groups()}</ListGroupedPage>
        </InsetsProvider>,
      );
      expect(bottomOf(tree)).toBe(gap() + 48 + 80);
    });
  });

  it('Android: bottom room in the content style counts as room the page has (the larger, never both)', () => {
    onPlatform('android', () => {
      const small = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ListGroupedPage contentContainerStyle={{paddingBottom: 40}}>
            {groups()}
          </ListGroupedPage>
        </InsetsProvider>,
      );
      expect(bottomOf(small)).toBe(gap() + 48);
      const large = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ListGroupedPage contentContainerStyle={{paddingBottom: 200}}>
            {groups()}
          </ListGroupedPage>
        </InsetsProvider>,
      );
      expect(bottomOf(large)).toBe(200);
    });
  });

  it('Android: a non-numeric bottom padding of the caller (a percentage) stays as given, with no room added', () => {
    onPlatform('android', () => {
      const flatBottom = (tree: ReturnType<typeof renderWithTheme>) =>
        (
          StyleSheet.flatten(
            tree.root.findAllByType(ScrollView)[0]!.props.contentContainerStyle,
          ) as Record<string, unknown>
        ).paddingBottom;
      const percent = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ListGroupedPage contentContainerStyle={{paddingBottom: '30%'}}>
            {groups()}
          </ListGroupedPage>
        </InsetsProvider>,
      );
      expect(flatBottom(percent)).toBe('30%');
      // `paddingVertical` as a percentage is the caller's bottom too (no paddingBottom set).
      const padding = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ListGroupedPage contentContainerStyle={{paddingVertical: '5%'}}>
            {groups()}
          </ListGroupedPage>
        </InsetsProvider>,
      );
      expect(flatBottom(padding)).not.toBe(gap() + 48);
      expect(
        (
          StyleSheet.flatten(
            padding.root.findAllByType(ScrollView)[0]!.props
              .contentContainerStyle,
          ) as Record<string, unknown>
        ).paddingVertical,
      ).toBe('5%');
    });
  });

  it("Android: the caller's logical bottom padding counts as the caller's bottom, in React Native's order", () => {
    onPlatform('android', () => {
      const flat = (style: object) =>
        StyleSheet.flatten(
          renderWithTheme(
            <InsetsProvider insets={WINDOW}>
              <ListGroupedPage contentContainerStyle={style}>
                {groups()}
              </ListGroupedPage>
            </InsetsProvider>,
          ).root.findAllByType(ScrollView)[0]!.props.contentContainerStyle,
        ) as Record<string, unknown>;
      // A number is compared with the gap plus the room (24 + 48): the larger wins.
      for (const key of ['paddingBlockEnd', 'paddingBlock'] as const) {
        expect([key, flat({[key]: 200}).paddingBottom]).toEqual([key, 200]);
        expect([key, flat({[key]: 40}).paddingBottom]).toEqual([
          key,
          gap() + 48,
        ]);
        // A non-numeric one stays as given: no paddingBottom is laid over it.
        const percent = flat({[key]: '5%'});
        expect([key, percent[key], percent.paddingBottom]).toEqual([
          key,
          '5%',
          undefined,
        ]);
      }
      // React Native's order for the bottom edge: paddingBottom, then paddingBlockEnd, then paddingBlock or
      // paddingVertical.
      expect(
        flat({paddingBottom: 200, paddingBlockEnd: '5%'}).paddingBottom,
      ).toBe(200);
      expect(
        flat({paddingBlockEnd: 200, paddingBlock: '5%'}).paddingBottom,
      ).toBe(200);
      expect(
        flat({paddingBlockEnd: '5%', paddingBlock: 200}).paddingBlockEnd,
      ).toBe('5%');
    });
  });

  it("Android: inside a modal window opened from a screen, the page takes the window's bottom room, not the screen's bars", () => {
    onPlatform('android', () => {
      // A system-tabs screen reports its bar and the navigation bar under it (128); the modal covers that bar.
      const tree = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 24, right: 0, bottom: 128, left: 0}}
            nativeBars>
            <ModalWindow
              isPresented
              animation="none"
              onRequestClose={() => undefined}>
              <ListGroupedPage>{groups()}</ListGroupedPage>
            </ModalWindow>
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(bottomOf(tree)).toBe(gap() + 48);
    });
  });

  it('Android: a `padding` shorthand of the caller does not set the bottom; the page pads its gap plus the room', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      onPlatform('android', () => {
        // The page's own paddingVertical comes before the caller's style and beats `padding`, so neither a number nor a
        // percentage there is the page's bottom.
        for (const padding of [100, '5%'] as const) {
          const tree = renderWithTheme(
            <InsetsProvider insets={WINDOW}>
              <ListGroupedPage contentContainerStyle={{padding}}>
                {groups()}
              </ListGroupedPage>
            </InsetsProvider>,
          );
          expect([padding, bottomOf(tree)]).toEqual([padding, gap() + 48]);
        }
      });
    } finally {
      warn.mockRestore();
    }
  });

  it("Android, inside a screen: once with a screen's scroll props spread in, nothing on an edge the host pads", () => {
    onPlatform('android', () => {
      // A stack screen with no bottom bar: the screen's scroll props carry the navigation bar; the page adds its gap once.
      const stack = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 88, right: 0, bottom: 48, left: 0}}
            nativeBars>
            <ScreenPage testID="stack" />
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(bottomOf(stack)).toBe(gap() + 48);
      // A screen in system tabs: the host reports the tab bar and the navigation bar under it (128); the screen's scroll
      // props pad that, and the page adds its gap once, not the bar twice.
      const tabs = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 24, right: 0, bottom: 128, left: 0}}
            nativeBars>
            <ScreenPage testID="tabs" />
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(bottomOf(tabs)).toBe(gap() + 128);
      // The same tab screen without the scroll props: the page reads the same bar through the library's insets.
      const bare = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 24, right: 0, bottom: 128, left: 0}}
            nativeBars>
            <ListGroupedPage>{groups()}</ListGroupedPage>
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(bottomOf(bare)).toBe(gap() + 128);
      // A host that pads the bottom natively (`safeAreaEdges`): the content is inside that padding, so only the gap.
      const padded = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 88, right: 0, bottom: 48, left: 0}}
            paddedEdges={['bottom']}
            nativeBars>
            <ListGroupedPage>{groups()}</ListGroupedPage>
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(bottomOf(padded)).toBe(gap());
    });
  });

  it("Android, by the screen scroll helpers' rule: no extra room above an in-flow composer or in a sheet that stops short of the bottom", () => {
    // A keyboard composer (KeyboardAccessoryView) reports in-flow chrome: it rests above the window's inset, and the page
    // ends above it, so the page adds nothing (as ScreenScroll pads nothing there).
    function Composer() {
      useReportChromeInset('bottom', 56, {ridesKeyboard: true});
      return null;
    }
    onPlatform('android', () => {
      const composer = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 88, right: 0, bottom: 48, left: 0}}
            nativeBars>
            <Composer />
            <ListGroupedPage>{groups()}</ListGroupedPage>
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(bottomOf(composer)).toBe(gap());
      // A presented sheet whose frame stops short of the window's bottom: its base bottom is 0, so the navigation bar is
      // not under it and the page adds nothing.
      const sheet = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 0, right: 0, bottom: 0, left: 0}}
            nativeBars
            isPresented>
            <ListGroupedPage>{groups()}</ListGroupedPage>
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(bottomOf(sheet)).toBe(gap());
      // The same two places with a screen scroll view: the same bottom room (0).
      const scrollBottom = (tree: ReturnType<typeof renderWithTheme>) =>
        Number(
          (
            StyleSheet.flatten(
              tree.root.findAllByType(ScrollView)[0]!.props
                .contentContainerStyle,
            ) as Record<string, unknown> | undefined
          )?.paddingBottom ?? 0,
        );
      function ScreenList() {
        return <ScrollView {...useScreenScrollProps()} />;
      }
      const composerScroll = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 88, right: 0, bottom: 48, left: 0}}
            nativeBars>
            <Composer />
            <ScreenList />
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(scrollBottom(composerScroll)).toBe(0);
      const sheetScroll = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ScreenInsetsProvider
            base={{top: 0, right: 0, bottom: 0, left: 0}}
            nativeBars
            isPresented>
            <ScreenList />
          </ScreenInsetsProvider>
        </InsetsProvider>,
      );
      expect(scrollBottom(sheetScroll)).toBe(0);
    });
  });

  it('Android: contentInsetAdjustmentBehavior="never" opts out, as on iOS', () => {
    onPlatform('android', () => {
      const tree = renderWithTheme(
        <InsetsProvider insets={WINDOW}>
          <ListGroupedPage contentInsetAdjustmentBehavior="never">
            {groups()}
          </ListGroupedPage>
        </InsetsProvider>,
      );
      expect(bottomOf(tree)).toBe(gap());
    });
  });

  it('iOS: unchanged — the automatic adjustment clears the bottom; the content style is the gap alone', () => {
    onPlatform('ios', () => {
      const tree = renderWithTheme(
        <InsetsProvider insets={{...WINDOW, bottom: 34}} chrome={{bottom: 49}}>
          <ListGroupedPage contentInsetAdjustmentBehavior="automatic">
            {groups()}
          </ListGroupedPage>
        </InsetsProvider>,
      );
      const flat = (StyleSheet.flatten(
        tree.root.findAllByType(ScrollView)[0]!.props.contentContainerStyle,
      ) ?? {}) as Record<string, unknown>;
      expect(flat.paddingBottom).toBeUndefined();
      expect(flat.paddingVertical).toBe(gap());
    });
  });
});
