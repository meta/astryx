// Copyright (c) Meta Platforms, Inc. and affiliates.

import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {InfinityScrollbar} from './InfinityScrollbar';

describe('InfinityScrollbar', () => {
  it('ends a drag when it unmounts mid-drag', () => {
    const onDragEnd = vi.fn();
    const {unmount} = render(
      <InfinityScrollbar
        geometry={{itemCount: 1_000, itemHeight: 32, viewportHeight: 320}}
        controls="viewport"
        label="Scroll rows"
        thumbHeight={24}
        thumbRef={{current: null}}
        readInlineSign={() => 1}
        navigate={() => true}
        move={() => true}
        step={() => true}
        onDragStart={() => {}}
        onDrag={() => true}
        onDragEnd={onDragEnd}
        readFraction={() => 0}
      />,
    );
    const thumb = screen.getByRole('scrollbar', {name: 'Scroll rows'});
    // jsdom dispatches pointer events but does not implement pointer capture.
    Object.defineProperty(thumb, 'setPointerCapture', {value: vi.fn()});
    fireEvent.pointerDown(thumb, {button: 0, pointerId: 1, clientY: 0});
    unmount();
    expect(onDragEnd).toHaveBeenCalledTimes(1);
  });

  it('hands the thumb to the caller ref and ends no drag at unmount once the drag ended', () => {
    const onDragEnd = vi.fn();
    const thumbRef = {current: null as HTMLDivElement | null};
    const {unmount} = render(
      <InfinityScrollbar
        geometry={{itemCount: 1_000, itemHeight: 32, viewportHeight: 320}}
        controls="viewport"
        label="Scroll rows"
        thumbHeight={24}
        thumbRef={thumbRef}
        readInlineSign={() => 1}
        navigate={() => true}
        move={() => true}
        step={() => true}
        onDragStart={() => {}}
        onDrag={() => true}
        onDragEnd={onDragEnd}
        readFraction={() => 0}
      />,
    );
    const thumb = screen.getByRole('scrollbar', {name: 'Scroll rows'});
    expect(thumbRef.current).toBe(thumb);
    Object.defineProperty(thumb, 'setPointerCapture', {value: vi.fn()});
    fireEvent.pointerDown(thumb, {button: 0, pointerId: 1, clientY: 0});
    fireEvent.lostPointerCapture(thumb, {pointerId: 1});
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    unmount();
    expect(onDragEnd).toHaveBeenCalledTimes(1);
    expect(thumbRef.current).toBeNull();
  });
});
