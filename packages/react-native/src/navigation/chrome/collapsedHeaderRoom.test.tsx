// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A collapsed large title's room (Android): the drawn header keeps reporting its expanded height, so the screen's insets
 * and inset chrome do not jump, but its container rises with the collapse. A layer host inside the screen takes the
 * collapsed room once the collapse is whole: a popover over a field low on the screen then fits above it whole instead
 * of being capped at the expanded header's edge. Other top chrome in the screen keeps the room; iOS is unchanged.
 */
import React from 'react';
import {Dimensions, Platform, StyleSheet, Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../../test/render';
import {LayerProvider} from '../../Layer/LayerProvider';
import {AstryxCapabilitiesProvider} from '../../platform/capabilities';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../../platform/chromeScroll';
import type {ChromeScroll} from '../../platform/chromeScroll';
import {InsetsProvider} from '../../platform/insets';
import {Popover} from '../../Popover/Popover';
import {
  ScreenInsetsProvider,
  useReportChromeInset,
  useScreenBaseInsets,
} from '../core/insets';
import {AppHeader, headerLayout} from '../../AppHeader/AppHeader';
import {HeaderHeightReportContext} from '../../AppHeader/internal/heightReport';

const os = Platform.OS;
// A wide window: there a popover that fits neither side slides over its field (a compact one opens as a sheet,
// Popover/noSideSheet.test), which these cases read to tell a freed room from a covered one.
beforeEach(() => {
  const get = Dimensions.get.bind(Dimensions);
  jest
    .spyOn(Dimensions, 'get')
    .mockImplementation(dim =>
      dim === 'window' ? {...get('window'), width: 1024} : get(dim),
    );
});
afterEach(() => {
  jest.restoreAllMocks();
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
});
const onOS = (value: 'ios' | 'android') =>
  Object.defineProperty(Platform, 'OS', {value, configurable: true});

const WINDOW = {top: 24, right: 0, bottom: 24, left: 0};
const GAP = 4;
const MARGIN = 8;

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

/** A stack's drawn header slot: the header lays out absolutely and reports its height, which the slot reports as top chrome. */
function Slot({children}: {children: React.ReactNode}) {
  const [height, setHeight] = React.useState(0);
  const baseTop = useScreenBaseInsets().top;
  useReportChromeInset('top', Math.max(0, height - baseTop));
  return (
    <HeaderHeightReportContext.Provider value={setHeight}>
      <View style={styles.slot}>{children}</View>
    </HeaderHeightReportContext.Provider>
  );
}

/** A drawn search row under the header, reported as top chrome of its own. */
function SearchRow() {
  useReportChromeInset('top', 72);
  return null;
}

function mount(source: ChromeScroll, extraTopChrome = false) {
  return renderWithTheme(
    <AstryxCapabilitiesProvider
      isPlatformEnabled={false}
      isHapticsEnabled={false}>
      <InsetsProvider insets={WINDOW}>
        <ChromeScrollProvider source={source}>
          <ScreenInsetsProvider base={{...WINDOW}} isFocused>
            <Slot>
              <AppHeader
                id="h"
                title="DateInput"
                titleDisplayMode="large"
                placement="screen"
              />
            </Slot>
            {extraTopChrome ? <SearchRow /> : null}
            <LayerProvider id="screen-layers">
              <Popover id="p" label="Calendar" content={<Text>Month</Text>}>
                <Text>Field</Text>
              </Popover>
            </LayerProvider>
          </ScreenInsetsProvider>
        </ChromeScrollProvider>
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
}

/** Opens the popover over a field whose top is at `fieldTop` and lays the panel out at `panel`; the placed box's style. */
function open(tree: ReactTestRenderer, fieldTop: number, panel: number) {
  return openLive(tree, fieldTop, panel)();
}

/** Opens the popover as `open` does; reads the placed box's style each call (it re-fits while open). */
function openLive(tree: ReactTestRenderer, fieldTop: number, panel: number) {
  const wrapper = tree.root.findAll(
    node => typeof node.type === 'string' && node.props.testID === 'p',
  )[0]!;
  const owner = wrapper.instance ? wrapper : wrapper.parent!;
  (owner.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(16, fieldTop, 200, 40);
  act(() =>
    wrapper.props.onTouchStart({
      nativeEvent: {pageX: 20, pageY: fieldTop + 20, touches: [{}]},
    }),
  );
  act(() => wrapper.props.onTouchEnd({nativeEvent: {}}));
  act(() =>
    wrapper.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}},
    }),
  );
  let node: ReactTestInstance | null = tree.root.findAll(
    candidate =>
      typeof candidate.type === 'string' &&
      candidate.props.testID === 'p-surface',
  )[0]!;
  while (
    node &&
    !(
      typeof node.type === 'string' &&
      StyleSheet.flatten(node.props.style)?.position === 'absolute'
    )
  ) {
    node = node.parent;
  }
  act(() =>
    node!.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 240, height: panel}},
    }),
  );
  const box = node!;
  return () => StyleSheet.flatten(box.props.style);
}

/**
 * Whole and above the field at the gap (held by its bottom edge), not slid over the field or capped: the room above
 * holds it.
 */
function clearAbove(style: {
  top?: unknown;
  bottom?: unknown;
  maxHeight?: unknown;
}): boolean {
  return style.bottom !== undefined && style.maxHeight === undefined;
}

/**
 * A field low on the screen: little room below; above, room for the panel once the collapsed rows are free, but not
 * under the expanded header's edge.
 */
function lowField(extraTop = 0) {
  const {height: H} = Dimensions.get('window');
  const rows = headerLayout(false, 'large', false);
  const expandedEdge = WINDOW.top + rows.rest + extraTop;
  const collapsedEdge = expandedEdge - rows.travel;
  const fieldTop = H - WINDOW.bottom - MARGIN - GAP - 40 - 100;
  const roomCollapsed = fieldTop - GAP - (collapsedEdge + MARGIN);
  const panel = roomCollapsed - Math.floor(rows.travel / 2);
  return {fieldTop, panel, travel: rows.travel};
}

describe('the collapsed large title’s room', () => {
  it('Android: once the collapse is whole, a popover low on the screen fits above whole (slid over the field under the expanded edge before)', () => {
    onOS('android');
    const {fieldTop, panel, travel} = lowField();
    expect(travel).toBeGreaterThan(0);
    const expanded = mount(createChromeScroll());
    const before = open(expanded, fieldTop, panel);
    expect(clearAbove(before)).toBe(false);
    act(() => expanded.unmount());

    const source = createChromeScroll();
    const collapsed = mount(source);
    act(() => source.scrollY.setValue(travel + 40));
    const placed = open(collapsed, fieldTop, panel);
    expect(clearAbove(placed)).toBe(true);
  });

  it('Android: a header that mounts while the screen is already scrolled past the collapse frees the room at once', () => {
    onOS('android');
    const {fieldTop, panel, travel} = lowField();
    const source = createChromeScroll();
    source.scrollY.setValue(travel + 40);
    const tree = mount(source);
    expect(clearAbove(open(tree, fieldTop, panel))).toBe(true);
  });

  it('Android: a partial collapse frees nothing; an open popover re-fits as the collapse becomes whole and as the rows come back', () => {
    onOS('android');
    const {fieldTop, panel, travel} = lowField();
    const source = createChromeScroll();
    const tree = mount(source);
    act(() => source.scrollY.setValue(travel / 2));
    const style = openLive(tree, fieldTop, panel);
    expect(clearAbove(style())).toBe(false);
    act(() => source.scrollY.setValue(travel));
    expect(clearAbove(style())).toBe(true);
    act(() => source.scrollY.setValue(travel - 1));
    expect(clearAbove(style())).toBe(false);
  });

  it('Android: other top chrome reported in the screen (a drawn search row) keeps the room', () => {
    onOS('android');
    const {fieldTop, panel, travel} = lowField(72);
    const source = createChromeScroll();
    const tree = mount(source, true);
    act(() => source.scrollY.setValue(travel + 40));
    expect(clearAbove(open(tree, fieldTop, panel))).toBe(false);
  });

  it('iOS: the header’s container keeps its height, so nothing is freed', () => {
    onOS('ios');
    const {height: H} = Dimensions.get('window');
    const rows = headerLayout(true, 'large', false);
    const expandedEdge = WINDOW.top + rows.rest;
    const fieldTop = H - WINDOW.bottom - MARGIN - GAP - 40 - 100;
    const panel =
      fieldTop -
      GAP -
      (expandedEdge - rows.travel + MARGIN) -
      Math.floor(rows.travel / 2);
    const source = createChromeScroll();
    const tree = mount(source);
    act(() => source.scrollY.setValue(rows.travel + 40));
    expect(clearAbove(open(tree, fieldTop, panel))).toBe(false);
  });
});

const styles = StyleSheet.create({
  slot: {position: 'absolute', top: 0, left: 0, right: 0},
});
