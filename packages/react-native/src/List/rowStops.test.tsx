// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List rows as screen-reader stops, per mode and platform: every row is one stop (title, subtitle and trailing value in
 * one element), a control in a row stays its own stop, and an app's own row is framed as one TalkBack stop on Android
 * (internal/rowStop) so the List's `list` role computes no container description that reads every row. These tests
 * check what the view tree sets, not what TalkBack or VoiceOver read (the emulator and simulator dumps do that).
 */
import React from 'react';
import {Platform, ScrollView, Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {Switch} from '../Switch/Switch';
import {List} from './List';
import {ListItem} from './ListItem';
import {Recycler} from '../internal/recycler/Recycler';

const ScrollContext = (
  ScrollView as unknown as {
    Context: React.Context<{horizontal: boolean} | null>;
  }
).Context;
const FILES = Array.from({length: 40}, (_, index) => ({
  id: `f${index}`,
  name: `Notes ${index + 1}`,
  detail: `Edited ${index + 1} days ago`,
}));

/** Inside an owner's vertical ScrollView: the rows draw in flow. */
const inFlow = (node: React.ReactElement) => (
  <ScrollContext.Provider value={{horizontal: false}}>
    {node}
  </ScrollContext.Provider>
);
const withOS = <T,>(os: 'ios' | 'android', run: () => T): T => {
  const restore = jest.replaceProperty(
    Platform,
    'OS',
    os as typeof Platform.OS,
  );
  try {
    return run();
  } finally {
    restore.restore();
  }
};
/** Host views framed as one TalkBack stop (internal/rowStop). */
const stopFrames = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      (node.props as {screenReaderFocusable?: boolean})
        .screenReaderFocusable === true,
    {deep: true},
  );
const layout = (root: ReactTestInstance) =>
  act(() =>
    findByTestID(root, 'list').props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: 600}},
    }),
  );
const labels = (root: ReactTestInstance) =>
  focusableNodes(root).map(
    node => node.props.accessibilityLabel as string | undefined,
  );

const fileRow = (file: (typeof FILES)[number]) => (
  <ListItem label={file.name} description={file.detail} />
);
const textRow = (file: (typeof FILES)[number]) => <Text>{file.name}</Text>;

describe.each(['ios', 'android'] as const)('List rows as stops (%s)', os => {
  it('data mode (its own scroller): each ListItem row is ONE element "title, subtitle"; no frame around library rows', () => {
    withOS(os, () => {
      const tree = renderWithTheme(
        <List
          id="list"
          data={FILES}
          itemHeight={56}
          keyOf={file => file.id}
          renderItem={fileRow}
        />,
      );
      layout(tree.root);
      const read = labels(tree.root);
      expect(read.length).toBeGreaterThan(0);
      expect(read[0]).toBe('Notes 1, Edited 1 days ago');
      expect(
        read.every(
          label =>
            label !== undefined &&
            /^Notes \d+, Edited \d+ days ago$/.test(label),
        ),
      ).toBe(true);
      expect(stopFrames(tree.root)).toHaveLength(0);
    });
  });

  it('data mode: slots keep their child places (stable slot order): a recycle moves no native view, so TalkBack never loses the row it focused', () => {
    withOS(os, () => {
      const tree = renderWithTheme(
        <List
          id="list"
          data={FILES}
          itemHeight={56}
          keyOf={file => file.id}
          renderItem={fileRow}
        />,
      );
      expect(tree.root.findByType(Recycler).props.slotOrder).toBe('stable');
    });
  });

  it('children mode (its own scroller and in flow): each ListItem row is one element; a trailing Switch is its own stop after the row words', () => {
    withOS(os, () => {
      const rows = (
        <List id="list" header="Connections">
          <ListItem label="Wi-Fi" description="Home network" endValue="On" />
          <ListItem
            label="Bluetooth"
            endContent={
              <Switch
                label="Bluetooth"
                value
                onChange={() => undefined}
                isLabelHidden
              />
            }
          />
          <ListItem label="About" onClick={() => undefined} />
        </List>
      );
      for (const node of [rows, inFlow(rows)]) {
        const tree = renderWithTheme(node);
        if (node === rows) {
          layout(tree.root);
        }
        const stops = focusableNodes(tree.root);
        expect(stops.map(stop => stop.props.accessibilityLabel)).toEqual([
          'Wi-Fi, Home network, On',
          'Bluetooth',
          'Bluetooth',
          'About',
        ]);
        expect(stops.map(stop => stop.props.accessibilityRole ?? null)).toEqual(
          [null, null, 'switch', 'button'],
        );
        // The header is framed as its own stop on Android (it would join a computed container description otherwise).
        expect(stopFrames(tree.root)).toHaveLength(os === 'android' ? 1 : 0);
      }
    });
  });

  it("an app's own rows (Labs perf list: a Text per row) in flow and windowed: framed one stop each on Android, untouched on iOS; the list role stays", () => {
    withOS(os, () => {
      const flow = renderWithTheme(
        inFlow(<List id="list" data={FILES} renderItem={textRow} />),
      );
      expect(findByTestID(flow.root, 'list').props.role).toBe('list');
      expect(stopFrames(flow.root)).toHaveLength(
        os === 'android' ? FILES.length : 0,
      );
      const windowed = renderWithTheme(
        <List id="list" data={FILES} itemHeight={44} renderItem={textRow} />,
      );
      layout(windowed.root);
      const frames = stopFrames(windowed.root);
      if (os === 'ios') {
        expect(frames).toHaveLength(0);
      } else {
        expect(frames.length).toBeGreaterThan(0);
        // Each frame holds exactly one row and is kept native (never flattened away).
        for (const frame of frames) {
          expect(frame.props.collapsable).toBe(false);
          expect(frame.findAll(node => node.type === Text)).toHaveLength(1);
        }
      }
    });
  });

  it('a grid in flow: each cell is framed on Android; ListItem cells are one element on their own', () => {
    withOS(os, () => {
      const tree = renderWithTheme(
        inFlow(
          <List
            id="list"
            data={FILES.slice(0, 6)}
            numColumns={2}
            renderItem={file => (
              <View>
                <Text>{file.name}</Text>
              </View>
            )}
          />,
        ),
      );
      expect(stopFrames(tree.root)).toHaveLength(os === 'android' ? 6 : 0);
      const items = renderWithTheme(
        inFlow(
          <List
            id="list"
            data={FILES.slice(0, 6)}
            numColumns={2}
            renderItem={fileRow}
          />,
        ),
      );
      expect(stopFrames(items.root)).toHaveLength(0);
      expect(labels(items.root)).toHaveLength(6);
    });
  });
});
