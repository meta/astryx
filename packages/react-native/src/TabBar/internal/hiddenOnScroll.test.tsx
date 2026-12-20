// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {createChromeScroll} from '../../platform/chromeScroll';
import {hideOnScrollTravel, useHiddenOnScroll} from './hiddenOnScroll';

describe('useHiddenOnScroll', () => {
  it('hideOnScrollTravel is the diffClamp: it adds the change and stays within 0 and the distance', () => {
    expect(hideOnScrollTravel(0, 50, 100)).toBe(50);
    expect(hideOnScrollTravel(50, 80, 100)).toBe(100);
    expect(hideOnScrollTravel(100, -30, 100)).toBe(70);
    expect(hideOnScrollTravel(20, -60, 100)).toBe(0);
  });

  it('is true only while the view is wholly away, from the offset when the reading starts; null reads false', () => {
    const source = createChromeScroll();
    const seen: boolean[] = [];
    function Reader({
      from,
    }: {
      from: ReturnType<typeof createChromeScroll> | null;
    }): null {
      seen.push(useHiddenOnScroll(from, 100));
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<Reader from={source} />);
    });
    const last = () => seen[seen.length - 1];
    expect(last()).toBe(false);
    act(() => source.scrollY.setValue(60));
    expect(last()).toBe(false);
    act(() => source.scrollY.setValue(160));
    expect(last()).toBe(true);
    act(() => source.scrollY.setValue(400));
    expect(last()).toBe(true);
    act(() => source.scrollY.setValue(350));
    expect(last()).toBe(false);
    act(() => source.scrollY.setValue(500));
    expect(last()).toBe(true);
    act(() => tree.update(<Reader from={null} />));
    expect(last()).toBe(false);
    act(() => tree.unmount());
  });
});
