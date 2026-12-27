// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * horizontalScrollOffset: the start-edge ↔ reported conversion of a horizontal scroll offset. These are arithmetic
 * facts about the model (React Native hands JavaScript the offset from the content's left edge on iOS and Android, as
 * the module's header cites); what a device scrolls is evidence for the Simulator and emulator.
 */
import {Platform} from 'react-native';
import {
  horizontalScrollRange,
  logicalOffsetFromScrollEvent,
  logicalScrollOffset,
  reportedScrollOffset,
} from './horizontalScrollOffset';

// Five pages of 300: the range is 1200.
const extent = {content: 1500, viewport: 300};
const event = (x: number) => ({
  contentOffset: {x},
  contentSize: {width: extent.content},
  layoutMeasurement: {width: extent.viewport},
});

describe.each(['ios', 'android'] as const)(
  'horizontalScrollOffset on %s',
  os => {
    let replaced: {restore(): void} | undefined;
    beforeEach(() => {
      replaced = jest.replaceProperty(Platform, 'OS', os);
    });
    afterEach(() => replaced?.restore());

    it('runs as the platform it names', () => {
      expect(Platform.OS).toBe(os);
    });

    it('left to right: every conversion is the identity', () => {
      for (const x of [0, 300, 450, 1200]) {
        expect(logicalScrollOffset(x, extent, false)).toBe(x);
        expect(reportedScrollOffset(x, extent, false)).toBe(x);
        expect(logicalOffsetFromScrollEvent(event(x), false)).toBe(x);
      }
      // Left to right only the offset is read: an event without sizes converts too.
      expect(
        logicalOffsetFromScrollEvent({contentOffset: {x: 120}}, false),
      ).toBe(120);
    });

    it('right to left: the first page is reported at the range, the last at 0', () => {
      expect(logicalScrollOffset(1200, extent, true)).toBe(0);
      expect(logicalScrollOffset(900, extent, true)).toBe(300);
      expect(logicalScrollOffset(0, extent, true)).toBe(1200);
      expect(logicalOffsetFromScrollEvent(event(1200), true)).toBe(0);
      expect(logicalOffsetFromScrollEvent(event(600), true)).toBe(600);
      expect(logicalOffsetFromScrollEvent(event(300), true)).toBe(900);
      // scrollTo: page 2 (logical 300) is reported offset 900.
      expect(reportedScrollOffset(300, extent, true)).toBe(900);
      expect(reportedScrollOffset(0, extent, true)).toBe(1200);
    });

    it('right to left: the conversion is its own inverse, overscroll included', () => {
      for (const x of [-40, 0, 1, 299.5, 600, 1200, 1250]) {
        expect(
          reportedScrollOffset(
            logicalScrollOffset(x, extent, true),
            extent,
            true,
          ),
        ).toBe(x);
        expect(
          logicalScrollOffset(
            reportedScrollOffset(x, extent, true),
            extent,
            true,
          ),
        ).toBe(x);
      }
    });

    it('a scroll event converts with its own sizes (content that grew since the last size change)', () => {
      expect(
        logicalOffsetFromScrollEvent(
          {
            contentOffset: {x: 1500},
            contentSize: {width: 1800},
            layoutMeasurement: {width: 300},
          },
          true,
        ),
      ).toBe(0);
    });

    it('content that fits reads 0 at rest: iOS reports content − viewport (its unclamped sum), Android 0', () => {
      const fits = {content: 200, viewport: 300};
      expect(horizontalScrollRange(fits)).toBe(0);
      // What each platform sends at rest right to left (RCTScrollViewComponentView `_scrollViewMetrics` with the mirrored
      // offset 0; Android's scrollX 0).
      const reported = os === 'ios' ? -100 : 0;
      expect(logicalScrollOffset(reported, fits, true)).toBe(0);
      expect(
        logicalOffsetFromScrollEvent(
          {
            contentOffset: {x: reported},
            contentSize: {width: 200},
            layoutMeasurement: {width: 300},
          },
          true,
        ),
      ).toBe(0);
      // scrollTo clamps to the left-edge range on both before converting.
      expect(reportedScrollOffset(0, fits, true)).toBe(0);
    });

    it('the platform is a parameter too (the default is the running platform)', () => {
      const fits = {content: 200, viewport: 300};
      expect(logicalScrollOffset(-100, fits, true, 'ios')).toBe(0);
      expect(logicalScrollOffset(0, fits, true, 'android')).toBe(0);
      // While the content overflows the two agree.
      expect(logicalScrollOffset(900, extent, true, 'ios')).toBe(
        logicalScrollOffset(900, extent, true, 'android'),
      );
    });

    it('an event without sizes converts with the fallback extent', () => {
      expect(
        logicalOffsetFromScrollEvent({contentOffset: {x: 900}}, true, extent),
      ).toBe(300);
    });
  },
);
