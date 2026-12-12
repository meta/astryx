// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useSegmentedTouchTracking.test.ts
 * @input useSegmentedTouchTracking.ts's segment resolution
 * @output Proof of which segment a finger counts for, the rule the
 *   action-group tracker resolves the highlight and the commit with, and when
 *   a cancelled press reveals its segment
 * @position Testing for /packages/core/src/SegmentedControl/useSegmentedTouchTracking.ts
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {createActionGroupTracker} from '../hooks/actionGroupTracker';
import {HIT_INSET_PROPERTIES} from '../utils/hitArea';
import {SEGMENT_SELECTOR} from './useSegmentedSelectionMotion';
import {
  cancelRevealsFocus,
  createSegmentLiftTarget,
  liftTargetAt,
  measureLiftArea,
  measureSegments,
  revealFocusedIn,
  segmentTargetAt,
  type SegmentSpan,
} from './useSegmentedTouchTracking';

function spans(
  layout: ReadonlyArray<[string, number, number]>,
  disabled: ReadonlyArray<string> = [],
): SegmentSpan[] {
  return layout.map(([value, left, right]) => {
    const element = document.createElement('button');
    element.dataset.value = value;
    if (disabled.includes(value)) {
      element.setAttribute('aria-disabled', 'true');
    }
    return {element, left, right};
  });
}

const valueAt = (x: number, segments: SegmentSpan[]) =>
  segmentTargetAt(x, segments)?.dataset.value ?? null;

describe('segmentTargetAt', () => {
  // Gaps of 4 px, and a narrow segment beside a wide one.
  const layout: ReadonlyArray<[string, number, number]> = [
    ['grid', 12, 108],
    ['list', 112, 152],
    ['table', 156, 314],
  ];

  it('counts a finger over a segment for that segment, however near a narrower neighbour’s center', () => {
    const segments = spans(layout);
    // Inside Table, nearer List's center (132) than Table's own (235).
    expect(valueAt(160, segments)).toBe('table');
    expect(valueAt(60, segments)).toBe('grid');
  });

  it('splits a gap at its middle', () => {
    const segments = spans(layout);
    expect(valueAt(109, segments)).toBe('grid');
    expect(valueAt(111, segments)).toBe('list');
    expect(valueAt(153, segments)).toBe('list');
    expect(valueAt(155, segments)).toBe('table');
  });

  it('counts a finger on the padding past either end for the end segment', () => {
    const segments = spans(layout);
    expect(valueAt(-40, segments)).toBe('grid');
    expect(valueAt(400, segments)).toBe('table');
  });

  it('counts a finger over a disabled segment for nothing', () => {
    const segments = spans(layout, ['list']);
    expect(valueAt(130, segments)).toBeNull();
    expect(valueAt(111, segments)).toBeNull();
    expect(valueAt(109, segments)).toBe('grid');
  });
});

describe('liftTargetAt', () => {
  // The control's box: the segments plus 2 px of padding all round.
  const bounds = {left: 10, top: 20, right: 316, bottom: 51};
  const layout: ReadonlyArray<[string, number, number]> = [
    ['grid', 12, 108],
    ['list', 110, 208],
    ['table', 210, 314],
  ];
  const liftAt = (x: number, y: number, segments: SegmentSpan[]) =>
    liftTargetAt(x, y, [bounds], segments)?.dataset.value ?? null;

  it('commits the segment a lift inside the control counts for, the padding included', () => {
    const segments = spans(layout);
    expect(liftAt(250, 35, segments)).toBe('table');
    expect(liftAt(109, 35, segments)).toBe('grid');
    expect(liftAt(11, 21, segments)).toBe('grid');
    expect(liftAt(315, 50, segments)).toBe('table');
  });

  it('counts nothing outside the control: the tracker reads a held pointer on its center line', () => {
    const segments = spans(layout);
    // Past either end, above, below.
    expect(liftAt(5, 35, segments)).toBeNull();
    expect(liftAt(330, 35, segments)).toBeNull();
    expect(liftAt(250, 10, segments)).toBeNull();
    expect(liftAt(250, 90, segments)).toBeNull();
  });

  it('commits nothing over a disabled segment', () => {
    expect(liftAt(150, 35, spans(layout, ['list']))).toBeNull();
  });

  it("commits on a segment's own touch band, never on the box around every band", () => {
    const segments = spans(layout);
    // Grid's band stops 4 px above the control (a neighbor clamped it);
    // Table's reaches 8 px above.
    const area = [
      bounds,
      {left: 12, top: 18 - 4, right: 108, bottom: 49},
      {left: 210, top: 18 - 8, right: 314, bottom: 49},
    ];
    const lift = (x: number, y: number) =>
      liftTargetAt(x, y, area, segments)?.dataset.value ?? null;
    expect(lift(60, 15)).toBe('grid');
    expect(lift(250, 11)).toBe('table');
    // Above Grid, past its band but within Table's reach: nothing.
    expect(lift(60, 11)).toBeNull();
  });
});

describe('a lift through the tracker, when a caller wraps the segments', () => {
  type Box = {left: number; top: number; right: number; bottom: number};
  function withRect<T extends Element>(element: T, box: Box): T {
    element.getBoundingClientRect = () => ({
      ...box,
      x: box.left,
      y: box.top,
      width: box.right - box.left,
      height: box.bottom - box.top,
      toJSON: () => box,
    });
    return element;
  }
  /** A track of rows of three 96 px segments, 36 px tall, 4 px apart. */
  function wrappedTrack(rows: ReadonlyArray<ReadonlyArray<string>>) {
    const track = document.createElement('div');
    rows.forEach((row, r) => {
      row.forEach((value, c) => {
        const segment = document.createElement('button');
        segment.setAttribute('role', 'radio');
        segment.dataset.value = value;
        const left = 12 + c * 100;
        const top = 22 + r * 40;
        track.append(
          withRect(segment, {left, top, right: left + 96, bottom: top + 36}),
        );
      });
    });
    withRect(track, {
      left: 10,
      top: 20,
      right: 310,
      bottom: 22 + rows.length * 40,
    });
    document.body.append(track);
    return track;
  }
  /** Gives each segment a touch band of `inset` px on every side. */
  function withBands(track: HTMLElement, inset: number): HTMLElement {
    for (const segment of track.querySelectorAll<HTMLElement>(
      '[role="radio"]',
    )) {
      for (const property of Object.values(HIT_INSET_PROPERTIES)) {
        segment.style.setProperty(property, `${inset}px`);
      }
    }
    return track;
  }
  function liftAt(track: HTMLElement, x: number, y: number): string | null {
    const segments = measureSegments(track);
    const area = measureLiftArea(track, segments);
    // One lift target for the press, as the hook keeps one for its tracker.
    const liftTarget = createSegmentLiftTarget(
      () => area,
      () => segments,
    );
    const tracker = createActionGroupTracker(() => ({
      roots: () => [track],
      itemSelector: SEGMENT_SELECTOR,
      highlightExpansion: 0,
      tracksAlong: 'x',
      paintsHighlight: () => false,
      ...liftTarget,
    }));
    tracker.begin(x, y);
    const lifted = tracker.end();
    tracker.dispose();
    track.remove();
    return lifted?.dataset.value ?? null;
  }

  it('commits the second-row segment a tap lands on in two rows', () => {
    const rows = [
      ['a', 'b', 'c'],
      ['d', 'e'],
    ];
    // E sits under B; the tracker's center line falls between the rows.
    expect(liftAt(wrappedTrack(rows), 160, 80)).toBe('e');
    expect(liftAt(wrappedTrack(rows), 60, 80)).toBe('d');
    expect(liftAt(wrappedTrack(rows), 160, 40)).toBe('b');
  });

  it('commits the second-row segment a tap lands on its touch band', () => {
    const rows = [
      ['a', 'b', 'c'],
      ['d', 'e'],
    ];
    // 2 px below E (its box ends at 98), inside E's 4 px band and the control.
    expect(liftAt(withBands(wrappedTrack(rows), 4), 160, 100)).toBe('e');
    // On the 4 px gap between B and E, B's own band holds the lift first.
    expect(liftAt(withBands(wrappedTrack(rows), 4), 160, 59)).toBe('b');
  });

  it('commits the first-row segment a tap lands on in three rows', () => {
    const rows = [['a', 'b', 'c'], ['d', 'e', 'f'], ['g']];
    // The center line falls inside the second row.
    expect(liftAt(wrappedTrack(rows), 160, 40)).toBe('b');
    expect(liftAt(wrappedTrack(rows), 160, 80)).toBe('e');
    expect(liftAt(wrappedTrack(rows), 60, 120)).toBe('g');
  });
});

describe('a cancelled press on a scrolling track', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reveals its focused segment for a mouse, or for any pointer once the window has lost focus', () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    expect(cancelRevealsFocus('mouse', document)).toBe(true);
    // The browser took the touch or the pen to scroll: the track stays.
    expect(cancelRevealsFocus('touch', document)).toBe(false);
    expect(cancelRevealsFocus('pen', document)).toBe(false);
    // A window blur ended the press.
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    expect(cancelRevealsFocus('pen', document)).toBe(true);
    expect(cancelRevealsFocus('touch', document)).toBe(true);
  });
});

describe('a press that commits nothing on a scrolling track', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reveals the focused segment of a control in another window's document", () => {
    // An app can render the control into a same-origin iframe or a popup.
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const frameDocument = frame.contentDocument;
    if (frameDocument == null) {
      throw new Error('The frame has no document.');
    }
    const track = frameDocument.createElement('div');
    const segment = frameDocument.createElement('button');
    segment.setAttribute('role', 'radio');
    track.append(segment);
    frameDocument.body.append(track);
    const box = (left: number, right: number) => () =>
      DOMRect.fromRect({x: left, y: 0, width: right - left, height: 32});
    track.getBoundingClientRect = box(0, 100);
    // Cut off past the track's end.
    segment.getBoundingClientRect = box(120, 180);
    const scrollBy = vi.fn();
    track.scrollBy = scrollBy;
    segment.focus();

    revealFocusedIn(track, false);

    expect(scrollBy).toHaveBeenCalledWith({left: 80, behavior: 'instant'});
    frame.remove();
  });
});
