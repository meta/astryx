// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingHeader's menu buttons at AX5 in a layer: the pull-down hangs from the button (its end edge on the button's
 * end for a trailing button), with the rows wrapping inside the room on that side. Jest's measureInWindow never answers,
 * so the layer host and the anchor are stubbed; the surface reports the width its cap allowed.
 */
import React from 'react';
import {Animated, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {LayerProvider} from '../Layer/LayerProvider';
import {InsetsProvider} from '../platform/insets';
import {FloatingHeader} from './FloatingHeader';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
const byTestID = (root: ReactTestInstance, testID: string) =>
  root.findAll(
    node => node.props.testID === testID && typeof node.type === 'string',
  )[0];

it('at AX5 a trailing menu button’s pull-down hangs with its end on the button’s end, on screen', () => {
  const tree = renderWithTheme(
    <LayerProvider id="layers">
      <InsetsProvider insets={{top: 0, right: 0, bottom: 0, left: 0}}>
        <FloatingHeader
          id="h"
          title="Library"
          actions={[
            {
              key: 'filter',
              label: 'Filter',
              icon: 'funnel',
              menuItems: [
                {label: 'Documents'},
                {label: 'Images'},
                {label: 'Slides'},
              ],
            },
          ]}
          scrollY={new Animated.Value(0)}
        />
      </InsetsProvider>
    </LayerProvider>,
    {textScale: 3.1},
  );
  const host = byTestID(tree.root, 'astryx-layer-host')!;
  (host.parent?.instance ?? host.instance).measureInWindow = (callback =>
    callback(0, 0, 402, 874)) as Measure;
  act(() =>
    host.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 402, height: 874}},
    }),
  );
  const trigger = byTestID(tree.root, 'h-action-filter')!;
  // The anchor: the trigger's wrapper (the node MenuButtonRoot measures).
  let anchor: ReactTestInstance | null = trigger;
  while (anchor && !anchor.props.onLayout) anchor = anchor.parent;
  const owner = anchor!.instance ? anchor! : anchor!.parent!;
  (owner.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(270, 100, 44, 44);
  act(
    () =>
      trigger.props.onPress?.({nativeEvent: {}}) ?? trigger.props.onClick?.(),
  );
  act(() =>
    anchor!.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 44, height: 44}},
    }),
  );
  const surface = byTestID(tree.root, 'h-action-filter-menu-surface');
  expect(surface).toBeDefined();
  const cap = (StyleSheet.flatten(surface!.props.style) as {maxWidth?: number})
    .maxWidth;
  act(() =>
    surface!.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: cap ?? 600, height: 300}},
    }),
  );
  const style = StyleSheet.flatten(
    byTestID(tree.root, 'h-action-filter-menu-surface')!.props.style,
  ) as {left: number; maxWidth?: number};
  expect({cap, left: style.left, right: style.left + (cap ?? 600)}).toEqual({
    cap: 314 - 8,
    left: 8,
    right: 314,
  });
});
