// Copyright (c) Meta Platforms, Inc. and affiliates.

// platform/bottomAccessory: the store keeps the highest reported top and clears an accessory's entry; the hooks are
// inert outside a provider. Render-model facts (the test renderer measures nothing).
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {
  BottomAccessoryProvider,
  createBottomAccessoryStore,
  useBottomAccessoryReport,
  useBottomAccessoryTop,
} from './bottomAccessory';

describe('bottomAccessory', () => {
  it('keeps the highest top, clears one accessory, notifies only on change', () => {
    const store = createBottomAccessoryStore();
    const listener = jest.fn();
    store.subscribe(listener);
    expect(store.top()).toBeNull();
    store.report(1, 700.4);
    store.report(2, 640);
    expect(store.top()).toBe(640);
    store.report(1, 720);
    expect(listener).toHaveBeenCalledTimes(2);
    store.report(2, null);
    expect(store.top()).toBe(720);
    store.report(1, Number.NaN);
    expect(store.top()).toBeNull();
  });

  it('a dock reports its measured top inside a provider and clears it when it unmounts; inert outside one', () => {
    let top: number | null = -1;
    let layout: (() => void) | null = null;
    function Dock() {
      const report = useBottomAccessoryReport();
      report.ref.current = {
        measureInWindow: (
          callback: (x: number, y: number, w: number, h: number) => void,
        ) => callback(0, 610, 390, 120),
      } as never;
      layout = () => report.onLayout();
      return null;
    }
    function Reader() {
      top = useBottomAccessoryTop();
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <BottomAccessoryProvider>
          <Dock />
          <Reader />
        </BottomAccessoryProvider>,
      );
    });
    expect(top).toBeNull();
    act(() => layout!());
    expect(top).toBe(610);
    act(() =>
      tree!.update(
        <BottomAccessoryProvider>
          <Reader />
        </BottomAccessoryProvider>,
      ),
    );
    expect(top).toBeNull();
    // Outside a provider: nothing to report to, nothing to read.
    act(() =>
      tree!.update(
        <>
          <Dock />
          <Reader />
        </>,
      ),
    );
    act(() => layout!());
    expect(top).toBeNull();
    act(() => tree!.unmount());
  });
});
