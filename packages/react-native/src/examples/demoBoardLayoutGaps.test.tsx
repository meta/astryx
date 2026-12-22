// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Demo-board layout gaps (branch demo-lib-layout): Markdown tables sized to their content and scrolling
 * sideways, LayoutPanel driven by useResizable, useResizable defaultFraction, ChatLayout fillsScreen. View-tree facts.
 */
import React from 'react';
import {Dimensions, Text as RNText, View} from 'react-native';
import {act} from 'react-test-renderer';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {ChatLayout, screenFillHeight} from '../Chat/ChatLayout';
import {isSettledFillTop} from '../Chat/internal/fillRules';
import {LayoutPanel} from '../Layout/LayoutPanel';
import {Markdown} from '../Markdown/Markdown';
import {
  percent,
  useResizable,
  type UseResizableResult,
} from '../Resizable/useResizable';
import {pixel} from '../Table/Table';

const layout = (width: number) => ({
  nativeEvent: {layout: {x: 0, y: 0, width, height: 20}},
});

describe('demo-board layout gaps', () => {
  it('Markdown table: cells measure at natural width, then each column takes its widest cell; the table scrolls sideways', () => {
    const tree = renderWithTheme(
      <Markdown>
        {
          '| Item | Qty |\n|---|---|\n| Trail running shoes | 2 |\n| Socks | 10 |'
        }
      </Markdown>,
    );
    const scroll = tree.root.findAll(
      node => node.props.horizontal === true && typeof node.type === 'string',
    )[0];
    expect(scroll).toBeDefined();
    const cells = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        node.findAllByType(RNText).length > 0 &&
        node.findAll(n => typeof n.props.onLayout === 'function').length === 1,
    );
    expect(cells).toHaveLength(6);
    const widths = [60, 30, 150, 20, 50, 25];
    act(() =>
      cells.forEach((cell, index) =>
        cell.props.onLayout(layout(widths[index]!)),
      ),
    );
    const sized = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof flattenedStyle(node)?.width === 'number' &&
        node.findAllByType(RNText).length > 0,
    );
    const columnWidths = sized.map(node => flattenedStyle(node).width);
    expect(columnWidths).toEqual([150, 30, 150, 30, 150, 30]);
    // A streamed reply re-parses the document: an equal table keeps its widths; a changed one is measured again.
    const md =
      '| Item | Qty |\n|---|---|\n| Trail running shoes | 2 |\n| Socks | 10 |';
    act(() =>
      tree.update(
        themedElement(
          <Markdown>{`${md}\n\nThe streamed words go on.`}</Markdown>,
        ),
      ),
    );
    expect(
      tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof flattenedStyle(node)?.width === 'number' &&
            node.findAllByType(RNText).length > 0,
        )
        .map(node => flattenedStyle(node).width),
    ).toEqual([150, 30, 150, 30, 150, 30]);
    act(() =>
      tree.update(themedElement(<Markdown>{`${md}\n| Hat | 1 |`}</Markdown>)),
    );
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          typeof flattenedStyle(node)?.width === 'number' &&
          node.findAllByType(RNText).length > 0,
      ),
    ).toHaveLength(0);
  });

  it('LayoutPanel follows useResizable; a percent defaultSize applies once the container is known, before any drag', () => {
    let hook: UseResizableResult | undefined;
    function Probe({container}: {container?: number}) {
      hook = useResizable({
        defaultSize: percent(40, {min: pixel(200)}),
        minSize: 100,
        maxSize: 600,
        ...(container !== undefined ? {containerSize: container} : null),
      });
      return (
        <LayoutPanel id="side" resizable={hook.props} isScrollable={false}>
          <View />
        </LayoutPanel>
      );
    }
    const tree = renderWithTheme(<Probe />);
    const panel = () =>
      tree.root.findAll(
        node => node.props.testID === 'side' && typeof node.type === 'string',
      )[0]!;
    expect(flattenedStyle(panel()).width).toBe(200);
    act(() => tree.update(<Probe container={1000} />));
    expect(hook!.size).toBe(400);
    expect(flattenedStyle(panel()).width).toBe(400);
    act(() => hook!.setSize(300));
    act(() => tree.update(<Probe container={1200} />));
    expect(hook!.size).toBe(300);
  });

  it('ChatLayout fillsScreen sizes the frame to the rest of the window below its measured top', () => {
    // The height rule (the test renderer has no host views to measure): the rest of the window below the frame's top.
    expect(screenFillHeight(844, 120)).toBe(724);
    expect(screenFillHeight(400, 500)).toBe(0);
    const tree = renderWithTheme(
      <ChatLayout id="chat" fillsScreen composer={<View />}>
        <View />
      </ChatLayout>,
    );
    expect(
      tree.root.findAll(
        node =>
          node.props.testID === 'chat' &&
          typeof node.props.onLayout === 'function',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('ChatLayout fillsScreen drops a measurement taken mid-transition (the frame still below the screen) and measures again until it settles', () => {
    // A top at the window's bottom leaves no room: not the frame's place. A top inside the window is — once two
    // consecutive frames agree on it (a view sliding up passes the room test while it still moves).
    expect(isSettledFillTop(844, 844, 844)).toBe(false);
    expect(isSettledFillTop(844, 800, 800)).toBe(false);
    expect(isSettledFillTop(844, 120, null)).toBe(false);
    expect(isSettledFillTop(844, 120, 200)).toBe(false);
    expect(isSettledFillTop(844, 120, 120)).toBe(true);
    expect(isSettledFillTop(844, 120, 120.4)).toBe(true);
    expect(isSettledFillTop(844, -5, -5)).toBe(false);
    expect(isSettledFillTop(844, Number.NaN, Number.NaN)).toBe(false);
    const frames: Array<() => void> = [];
    const originalRaf = global.requestAnimationFrame;
    const originalCancel = global.cancelAnimationFrame;
    global.requestAnimationFrame = ((callback: () => void) => {
      frames.push(callback);
      return frames.length;
    }) as unknown as typeof requestAnimationFrame;
    global.cancelAnimationFrame = (() =>
      undefined) as unknown as typeof cancelAnimationFrame;
    try {
      const H = Dimensions.get('window').height; // Jest's window (useWindowDimensions reads the same mock)
      // The presented route sliding up: the frame's top reads at the window's bottom, then on its way up, then at rest.
      const readings = [H, H - 300, H - 200, 120, 120, 120];
      const tree = renderWithTheme(
        <ChatLayout id="chat" fillsScreen composer={<View />}>
          <View />
        </ChatLayout>,
      );
      const frame = () =>
        tree.root.findAll(
          node => node.props.testID === 'chat' && typeof node.type === 'string',
        )[0]!;
      const host = tree.root.findAll(
        node =>
          node.props.testID === 'chat' &&
          typeof node.props.onLayout === 'function',
      )[0]!;
      const instance = frame().parent!.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      };
      jest
        .spyOn(instance, 'measureInWindow')
        .mockImplementation(cb =>
          cb(0, readings.length > 1 ? readings.shift()! : readings[0]!, 390, 0),
        );
      act(() =>
        host.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 0}},
        }),
      );
      // At the window's bottom: no height applied, a re-measure queued for the next frame.
      expect(flattenedStyle(frame()).height).toBeUndefined();
      expect(frames.length).toBe(1);
      // On its way up (H − 300, H − 200): in the window, but moving — still nothing, still asking.
      act(() => frames.splice(0).forEach(callback => callback()));
      expect(flattenedStyle(frame()).height).toBeUndefined();
      act(() => frames.splice(0).forEach(callback => callback()));
      expect(flattenedStyle(frame()).height).toBeUndefined();
      // At rest (120), first reading: not yet; the second agreeing frame settles it.
      act(() => frames.splice(0).forEach(callback => callback()));
      expect(flattenedStyle(frame()).height).toBeUndefined();
      act(() => frames.splice(0).forEach(callback => callback()));
      expect(flattenedStyle(frame()).height).toBe(screenFillHeight(H, 120));
      expect(frames.length).toBe(0);
      act(() => tree.unmount());
    } finally {
      global.requestAnimationFrame = originalRaf;
      global.cancelAnimationFrame = originalCancel;
      jest.restoreAllMocks();
    }
  });
});
