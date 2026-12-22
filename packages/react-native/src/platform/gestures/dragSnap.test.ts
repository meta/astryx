// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The drag-and-snap rules (platform/gestures/dragSnap) that both native views port: held equal to the drawn
 * components' own rules — BottomSheet's release (internal/detents sheetRelease) and rubber band, Toast's release
 * (internal/swipe toastLeaves) — over a grid of releases, plus the scroll hand-off and the edges.
 */
import {Platform} from 'react-native';
import {
  SHEET_DETENTS,
  SHEET_MOTION,
} from '../../BottomSheet/BottomSheet.styles';
import {
  detentOffsets,
  dismissOffset,
  rubberBand,
  sheetRelease,
} from '../../BottomSheet/internal/detents';
import {SWITCH_DRAG, switchDragRelease} from '../../Switch/internal/drag';
import {toastLeaves} from '../../Toast/internal/swipe';
import {TOAST_SWIPE} from '../../Toast/Toast.styles';
import {
  DRAG_SNAP_FREE,
  DRAG_SNAP_UNBOUNDED,
  dragSnapBand,
  dragSnapHandoff,
  dragSnapLatchesContent,
  dragSnapRelease,
  dragSnapRubber,
  dragSnapSplit,
  dragSnapIdleUpdate,
  dragSnapReleaseVelocity,
  DRAG_SNAP_STOP_MS,
  dragSnapNearestIndex,
  dragSnapStepFlickIndex,
  type DragSnapMetrics,
} from './dragSnap';
import {iosSheetTarget} from './iosSheetRelease';

afterEach(() => jest.restoreAllMocks());

const SHEET = 700;
const sheetMetrics: DragSnapMetrics = {
  claim: 6,
  verticalIntent: 1,
  projectionFactor: SHEET_DETENTS.projectionFactor,
  projectionMinTravel: SHEET_DETENTS.projectionMinTravel,
  stepPerFling: true,
  flickVelocity: 0,
  flickMinTravel: 0,
  rubberDimension: SHEET,
  rubberCoefficient: SHEET_MOTION.rubberBand,
  spring: {stiffness: 158, damping: 25, mass: 1},
};

describe('dragSnapRelease ≡ BottomSheet sheetRelease', () => {
  const layouts = [
    detentOffsets(SHEET, undefined, 900),
    detentOffsets(SHEET, [0.5], 900),
    detentOffsets(SHEET, [0.5, 0.2], 900),
  ];
  it.each(['ios', 'android'] as const)(
    'agrees on every release in the grid on %s (settle stop, dismiss, and the attempt of an undismissable sheet)',
    os => {
      jest.replaceProperty(Platform, 'OS', os);
      let cases = 0;
      for (const offsets of layouts) {
        const dismissLine = dismissOffset(offsets, SHEET);
        for (const base of offsets) {
          for (const travel of [-300, -120, -30, 0, 20, 60, 140, 260, 420]) {
            for (const velocity of [-3, -1.2, -0.3, 0, 0.3, 1.2, 3]) {
              for (const canDismiss of [true, false]) {
                const raw = base + travel;
                const position = raw;
                const drawn = sheetRelease({
                  offset: position,
                  velocity,
                  travel,
                  base,
                  offsets,
                  sheetHeight: SHEET,
                  canDismiss,
                });
                const model = dragSnapRelease(
                  {
                    position,
                    raw,
                    velocity,
                    travel,
                    base,
                    detents: offsets,
                    edges: {
                      dismissBefore: Number.NaN,
                      dismissAfter: dismissLine,
                    },
                    canDismiss,
                  },
                  sheetMetrics,
                );
                if (drawn.kind === 'dismiss') {
                  expect(model).toEqual({kind: 'dismiss', direction: 1});
                } else {
                  expect(model.kind).toBe('settle');
                  expect(offsets[(model as {index: number}).index]).toBe(
                    drawn.offset,
                  );
                  const attempt =
                    !canDismiss &&
                    sheetRelease({
                      offset: raw,
                      velocity,
                      travel,
                      base,
                      offsets,
                      sheetHeight: SHEET,
                      canDismiss: true,
                    }).kind === 'dismiss';
                  expect((model as {attempted: boolean}).attempted).toBe(
                    attempt,
                  );
                }
                cases += 1;
              }
            }
          }
        }
      }
      expect(cases).toBeGreaterThan(500);
    },
  );

  it('bands like the drawn sheet: past the top stop at most the lift, below an undismissable lowest stop without limit', () => {
    const offsets = detentOffsets(SHEET, [0.5], 900);
    const lift = 48;
    for (const raw of [-200, -40, -5, 0, 120, 350, 500, 900]) {
      const lowest = offsets[offsets.length - 1]!;
      const drawnTop =
        raw >= 0 ? raw : -Math.min(lift, rubberBand(-raw, SHEET));
      const drawnUndismissable =
        drawnTop > lowest
          ? lowest + rubberBand(drawnTop - lowest, SHEET)
          : drawnTop;
      expect(
        dragSnapBand(
          raw,
          offsets,
          {before: lift, after: DRAG_SNAP_FREE},
          sheetMetrics,
        ),
      ).toBeCloseTo(drawnTop, 6);
      expect(
        dragSnapBand(
          raw,
          offsets,
          {before: lift, after: DRAG_SNAP_UNBOUNDED},
          sheetMetrics,
        ),
      ).toBeCloseTo(drawnUndismissable, 6);
    }
    expect(
      dragSnapBand(-30, [0], {before: 0, after: DRAG_SNAP_FREE}, sheetMetrics),
    ).toBe(0);
    expect(dragSnapRubber(0, sheetMetrics)).toBe(0);
  });
});

describe("dragSnapRelease: UIKit's sheet on iOS, one stop per fling (Material) on Android", () => {
  // Showcase Maps' full-screen InlineSheet: stops 0 / 367 / 692 (offsets of its tall panel).
  const stops = [0, 367, 692];
  const release = (position: number, velocity: number, base: number) =>
    dragSnapRelease(
      {
        position,
        raw: position,
        velocity,
        travel: position - base,
        base,
        detents: stops,
        edges: {dismissBefore: Number.NaN, dismissAfter: Number.NaN},
        canDismiss: false,
      },
      sheetMetrics,
    );
  const landed = (r: ReturnType<typeof dragSnapRelease>) =>
    r.kind === 'settle' ? r.index : -1;

  it('iOS: a fling short of the middle stop keeps it; one past the middle stop carries on to the far stop', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    // Half-way down at a medium or a fast speed: the middle stop, not past it.
    expect(landed(release(183, 1, 0))).toBe(1);
    expect(landed(release(183, 2.5, 0))).toBe(1);
    expect(landed(release(520, -2.5, 692))).toBe(1);
    // Well past the middle stop at speed: on to the far stop; just past it (under 25 pt): kept.
    expect(landed(release(420, 2.5, 0))).toBe(2);
    expect(landed(release(300, -2.5, 692))).toBe(0);
    expect(landed(release(400, 1.2, 0))).toBe(2);
    expect(landed(release(375, 1.2, 0))).toBe(1);
    // A slow long drag still reaches the far stop.
    expect(landed(release(680, 0.05, 0))).toBe(2);
    expect(landed(release(20, -0.05, 692))).toBe(0);
  });

  it("iOS: a slow short release returns to its stop, as UIKit's sheet (150 pt at ~200 pt/s, 41-46 % of the way)", () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    // XCUITest 150 pt at 200 pt/s: the pan reads ~0.1 pt/ms at the lift (SheetProbe readout, iOS 26.2).
    expect(landed(release(150, 0.1, 0))).toBe(0);
    expect(landed(release(692 - 150, -0.1, 692))).toBe(2);
    expect(landed(release(170, 0.1, 0))).toBe(0);
    // Android keeps Material's projection: the same release moves on.
    jest.replaceProperty(Platform, 'OS', 'android');
    expect(landed(release(150, 0.1, 0))).toBe(1);
  });

  it("iOS: lands where UIKit's sheet lands over its measured releases (SheetProbe, four stop spacings)", () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    // UIKit's non-modal sheet under the XCUITest finger (the example app's UI test InlineSheetDragTests on iPhone 17 Pro,
    // iOS 26.2, cloud-Mac new-366b/f/g/h): per row the release position as the pan places it (its translation; offsets
    // from the top stop) and the stop the drag began at, the pan's release velocity (pt/ms, the probe's readout) and the
    // stop UIKit settled on.
    const at = (
      detents: number[],
      position: number,
      velocity: number,
      base: number,
    ) =>
      landed(
        dragSnapRelease(
          {
            position,
            raw: position,
            velocity,
            travel: position - base,
            base,
            detents,
            edges: {dismissBefore: Number.NaN, dismissAfter: Number.NaN},
            canDismiss: false,
          },
          sheetMetrics,
        ),
      );
    const spacings: Array<
      [string, number[], Array<[number, number, number, number]>]
    > = [
      [
        'SheetProbe 14 % / medium / large (353 / 314 pt apart)',
        [0, 353, 667],
        [
          // (a): 150 pt at ~800 pt/s from the top stop moves on; up from the middle stop it moves on too.
          [140, 0.54, 0, 1],
          [139.3, 0.484, 0, 1],
          [213, -0.484, 353, 0],
          [213, -0.678, 353, 0],
          // (b): 350 pt at 1500-2500 pt/s from the top stop ends short of the middle stop and keeps it;
          // from the lowest stop it ends past the middle stop and carries on to the top (short of it: kept).
          [330.3, 1.176, 0, 1],
          [340, 1.307, 0, 1],
          [327, -1.176, 667, 0],
          [327, -1.392, 667, 0],
          [360.3, -1.176, 667, 1],
          // Near the middle stop at speed (the d1/d3 rows, with the readout): kept.
          [280, 1.228, 0, 1],
          [290, 1.228, 0, 1],
          // Past the middle stop at speed: the far stop; a short fast drag from the top: one stop; slow: back.
          [390, 1.124, 0, 2],
          [390, 1.628, 0, 2],
          [327, -1.116, 667, 0],
          [90, 1.576, 0, 1],
          [90, 2.164, 0, 1],
          [60.7, 0.052, 0, 0],
          [96, 0.04, 0, 0],
        ],
      ],
      [
        // The same families at Showcase Maps' spacing: (a) goes back, (b) keeps the middle stop, as UIKit's sheet does there.
        "custom detents 365 / 325 pt apart (Showcase Maps' spacing)",
        [0, 365, 690],
        [
          [140, 0.471, 0, 0],
          [140, 0.484, 0, 0],
          [225, -0.484, 365, 1],
          [340, 1.176, 0, 1],
          [340, 1.248, 0, 1],
          [383.3, -1.176, 690, 1],
          [359.7, -1.176, 690, 1],
          [390, 2.378, 0, 2],
          [332.3, -1.124, 690, 0],
        ],
      ],
      [
        'custom detents 75 / 112 pt apart',
        [0, 75, 187],
        [
          [150, 0.116, 0, 2],
          [190, 0.116, 0, 2],
          [90, 0.664, 0, 2],
          [12.7, 0.076, 0, 0],
          [20, 0.079, 0, 0],
        ],
      ],
      [
        "the doc card's spacing (131 / 81 pt apart)",
        [0, 131, 212],
        [
          [30, 0.168, 0, 0],
          [50, 0.136, 0, 0],
          [70, 0.124, 0, 1],
          [90, 0.132, 0, 1],
          [190, 0.121, 0, 2],
          [50, 0.356, 0, 1],
        ],
      ],
    ];
    for (const [name, detents, rows] of spacings) {
      for (const [position, velocity, base, stop] of rows) {
        expect([
          name,
          position,
          velocity,
          base,
          at(detents, position, velocity, base),
        ]).toEqual([name, position, velocity, base, stop]);
      }
    }
  });

  it("iOS: a drag up from a stop near the window's bottom edge goes back where the same finger higher on screen moves on, as UIKit's sheet", () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    // UIKit's sheet (SheetProbe, InlineSheetDragTests P1/P2 dense grids: 100-200 pt x 400-1000 pt/s, eight runs per cell,
    // iPhone 17 Pro iOS 26.2, cloud-Mac new-402/402b): per row the pan's translation as a position (offsets from the top
    // stop), the readout velocity (pt/ms), the stop the drag began at, the touch-down's height above the window's bottom
    // edge, and the stop UIKit settled on in 8 of 8 runs. A stop's grabber 80 pt above the edge (Showcase Maps' spacing,
    // its lowest stop where UIKit's smallest sheet sits) goes back; 137 pt above it (353 / 314) the same finger moves on.
    const rows: Array<
      [string, number[], number, number, number, number, number]
    > = [
      // 150 pt up from the lowest stop at a map sheet's spacing (365 / 325), lowest stop 794 pt down.
      ['maps 150 pt @500', [0, 365, 690], 550, -0.364, 690, 80, 2],
      ['maps 150 pt @700', [0, 365, 690], 550, -0.536, 690, 80, 1],
      ['maps 175 pt @500', [0, 365, 690], 525, -0.36, 690, 80, 1],
      ['maps 125 pt @700', [0, 365, 690], 575, -0.524, 690, 80, 2],
      // The same spacing placed at Maps' own place on screen (stops 66 / 444 / 786 pt down).
      ['maps place 150 pt @500', [0, 378, 720], 580, -0.364, 720, 80, 2],
      ['maps place 175 pt @700', [0, 378, 720], 555, -0.532, 720, 80, 1],
      // 353 / 314 with the lowest stop 145 pt above the edge: the same fingers move on.
      ['353/314 150 pt @500', [0, 353, 667], 527, -0.364, 667, 137, 1],
      ['353/314 125 pt @1000', [0, 353, 667], 552, -0.764, 667, 137, 1],
      ['353/314 125 pt @500', [0, 353, 667], 552, -0.38, 667, 137, 2],
      // Down from the top stop (far from the bottom edge) at Maps' spacing: unchanged.
      ['maps top 150 pt @500', [0, 365, 690], 140, 0.364, 0, 750, 0],
      ['maps top 150 pt @700', [0, 365, 690], 140, 0.536, 0, 750, 1],
    ];
    for (const [
      name,
      offsets,
      offset,
      velocity,
      base,
      fromBottom,
      stop,
    ] of rows) {
      expect([
        name,
        iosSheetTarget(
          offset,
          velocity,
          Math.sign(offset - base),
          base,
          offsets,
          fromBottom,
        ),
      ]).toEqual([name, stop]);
      const drawn = sheetRelease({
        offset,
        velocity,
        travel: offset - base,
        base,
        offsets,
        sheetHeight: 800,
        canDismiss: false,
        fromBottom,
      });
      expect([
        name,
        drawn.kind === 'settle' ? offsets.indexOf(drawn.offset) : -1,
      ]).toEqual([name, stop]);
    }
    // Without the window's place (dragSnapRelease absent) the release keeps the general rule: 150 pt @500 moves on.
    expect(iosSheetTarget(550, -0.364, -1, 690, [0, 365, 690])).toBe(1);
  });

  it('Android keeps the neighbour of the stop nearest the release (Material: a release at the half state flings on)', () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    expect(landed(release(367, 1, 0))).toBe(2);
    expect(landed(release(367, -1, 692))).toBe(0);
    expect(landed(release(680, 0.05, 0))).toBe(2);
  });

  it('sheetRelease (the drawn sheets) holds the same rule on each platform', () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    expect(
      sheetRelease({
        offset: 367,
        velocity: 1,
        travel: 367,
        base: 0,
        offsets: stops,
        sheetHeight: 700,
        canDismiss: false,
      }),
    ).toEqual({kind: 'settle', offset: 367});
    jest.replaceProperty(Platform, 'OS', 'android');
    expect(
      sheetRelease({
        offset: 367,
        velocity: 1,
        travel: 367,
        base: 0,
        offsets: stops,
        sheetHeight: 700,
        canDismiss: false,
      }),
    ).toEqual({kind: 'settle', offset: 692});
  });
});

describe('dragSnapRelease ≡ Toast toastLeaves', () => {
  const toastMetrics: DragSnapMetrics = {
    ...sheetMetrics,
    projectionFactor: 0,
    stepPerFling: false,
    flickVelocity: TOAST_SWIPE.flickVelocity,
    flickMinTravel: TOAST_SWIPE.flickMin,
  };
  it('sideways either way, and toward the edge only vertically', () => {
    for (const size of [80, 320]) {
      const line =
        Math.max(size * TOAST_SWIPE.dismissRatio, TOAST_SWIPE.flickMin) - 1e-9;
      for (const travel of [-200, -60, -30, 10, 47, 49, 100, 200]) {
        for (const velocity of [-2, -1.3, -0.5, 0, 0.5, 1.3, 2]) {
          const drawn = toastLeaves({
            travel: Math.abs(travel),
            speed: velocity * Math.sign(travel || 1),
            size,
          });
          const x = dragSnapRelease(
            {
              position: travel,
              raw: travel,
              velocity,
              travel,
              base: 0,
              detents: [0],
              edges: {dismissBefore: -line, dismissAfter: line},
              canDismiss: true,
            },
            toastMetrics,
          );
          expect(x.kind === 'dismiss').toBe(drawn);
          // Vertically at a bottom region: only down leaves (the card does not move up: its `before` edge holds).
          const down = Math.max(0, travel);
          const drawnY = toastLeaves({travel: down, speed: velocity, size});
          const y = dragSnapRelease(
            {
              position: down,
              raw: down,
              velocity,
              travel: down,
              base: 0,
              detents: [0],
              edges: {dismissBefore: Number.NaN, dismissAfter: line},
              canDismiss: true,
            },
            toastMetrics,
          );
          expect(y.kind === 'dismiss').toBe(drawnY && down > 0);
        }
      }
    }
  });
});

describe('dragSnapRelease ≡ Switch switchDragRelease (the step flick)', () => {
  const TRAVEL = 20;
  const switchMetrics: DragSnapMetrics = {
    ...sheetMetrics,
    projectionFactor: 0,
    stepPerFling: false,
    flickVelocity: 0,
    stepFlickVelocity: SWITCH_DRAG.flickVelocity,
    stepFlickMinTravel: 0,
    nearestTie: 'higher',
  };
  it('a flick toward an end commits that way wherever the thumb is; otherwise the midpoint decides', () => {
    for (const base of [0, TRAVEL]) {
      for (const at of [0, 2, 6, 9.9, TRAVEL / 2, 10.1, 14, 18, TRAVEL]) {
        for (const velocity of [
          -1, -0.2, -0.125, -0.1, 0, 0.1, 0.125, 0.2, 1,
        ]) {
          const drawn = switchDragRelease({progress: at / TRAVEL, velocity});
          const x = dragSnapRelease(
            {
              position: at,
              raw: at,
              velocity,
              travel: at - base,
              base,
              detents: [0, TRAVEL],
              edges: {dismissBefore: Number.NaN, dismissAfter: Number.NaN},
              canDismiss: false,
            },
            switchMetrics,
          );
          expect({
            at,
            base,
            velocity,
            on: x.kind === 'settle' && x.index === 1,
          }).toEqual({
            at,
            base,
            velocity,
            on: drawn,
          });
        }
      }
    }
  });

  it('right to left (on is the lower detent, the tie the lower too) the midpoint turns the switch on as well', () => {
    for (const velocity of [-0.1, 0, 0.1]) {
      for (const base of [-TRAVEL, 0]) {
        const at = -TRAVEL / 2;
        const x = dragSnapRelease(
          {
            position: at,
            raw: at,
            velocity,
            travel: at - base,
            base,
            detents: [-TRAVEL, 0],
            edges: {dismissBefore: Number.NaN, dismissAfter: Number.NaN},
            canDismiss: false,
          },
          {...switchMetrics, nearestTie: 'lower'},
        );
        // Mirrored: progress toward on is −at / TRAVEL; the drawn rule turns it on at 0.5.
        expect(x).toMatchObject({kind: 'settle', index: 0});
        expect(switchDragRelease({progress: 0.5, velocity: -velocity})).toBe(
          true,
        );
      }
    }
  });

  it('the nearest detent breaks an exact tie toward the higher index when asked, else the lower', () => {
    expect(dragSnapNearestIndex(10, [0, 20], false)).toBe(0);
    expect(dragSnapNearestIndex(10, [0, 20], true)).toBe(1);
    expect(dragSnapNearestIndex(9.99, [0, 20], true)).toBe(0);
    expect(dragSnapNearestIndex(150, [0, 100, 200], true)).toBe(2);
    expect(dragSnapNearestIndex(50, [0, 100, 200], false)).toBe(0);
  });

  it('the step flick picks the first detent beyond the release that way, else the end', () => {
    const stops = [0, 100, 200];
    expect(dragSnapStepFlickIndex(40, 1, stops)).toBe(1);
    expect(dragSnapStepFlickIndex(140, 1, stops)).toBe(2);
    expect(dragSnapStepFlickIndex(200, 1, stops)).toBe(2);
    expect(dragSnapStepFlickIndex(100.2, 1, stops)).toBe(2);
    expect(dragSnapStepFlickIndex(160, -1, stops)).toBe(1);
    expect(dragSnapStepFlickIndex(60, -1, stops)).toBe(0);
    expect(dragSnapStepFlickIndex(-5, -1, stops)).toBe(0);
    expect(dragSnapStepFlickIndex(5, 1, [])).toBe(0);
  });

  it('a slower release, or one short of the minimum travel, is no step flick', () => {
    const release = (velocity: number, minTravel: number) =>
      dragSnapRelease(
        {
          position: 6,
          raw: 6,
          velocity,
          travel: 6,
          base: 0,
          detents: [0, TRAVEL],
          edges: {dismissBefore: Number.NaN, dismissAfter: Number.NaN},
          canDismiss: false,
        },
        {...switchMetrics, stepFlickMinTravel: minTravel},
      );
    expect(release(0.124, 0)).toMatchObject({index: 0});
    expect(release(0.125, 0)).toMatchObject({index: 1});
    expect(release(0.5, 8)).toMatchObject({index: 0});
  });
});

describe('dragSnapReleaseVelocity (both native views port it; the drawn Switch drag calls it)', () => {
  it('is the drawn drag’s stop time', () => {
    expect(DRAG_SNAP_STOP_MS).toBe(SWITCH_DRAG.stoppedMs);
  });

  it.each([
    [1.2, 0, 1.2],
    [-0.8, 39, -0.8],
    [1.2, DRAG_SNAP_STOP_MS, 1.2],
    [1.2, 41, 0],
    [-0.8, 99, 0],
    [-0.8, 1300, 0],
  ])('velocity %p, still for %p ms before lifting → %p', (v, still, out) => {
    expect(dragSnapReleaseVelocity(v, still)).toBe(out);
  });
});

describe('dragSnapIdleUpdate (a prop update; both native views port it)', () => {
  it.each([
    [
      'first props anchor',
      {
        isDragging: false,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: false,
        isAnchored: false,
        wanted: 0,
        restIndex: 0,
        isOffRest: false,
        hasTimedMove: true,
      },
      'anchor',
    ],
    [
      'an index change moves on the timed curve',
      {
        isDragging: false,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 1,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'move',
    ],
    [
      'an index change without a timed move anchors',
      {
        isDragging: false,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 1,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: false,
      },
      'anchor',
    ],
    [
      'detents that moved anchor',
      {
        isDragging: false,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 0,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'anchor',
    ],
    [
      'at rest: nothing',
      {
        isDragging: false,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 1,
        restIndex: 1,
        isOffRest: false,
        hasTimedMove: true,
      },
      'none',
    ],
    [
      'a second toggle retargets the view’s own timed move',
      {
        isDragging: false,
        isMoving: true,
        isOwnTimedMove: true,
        goalIndex: 1,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 0,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'retarget',
    ],
    [
      'the same index during the move: nothing',
      {
        isDragging: false,
        isMoving: true,
        isOwnTimedMove: true,
        goalIndex: 1,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 1,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'none',
    ],
    [
      'a release’s settle is not retargeted',
      {
        isDragging: false,
        isMoving: true,
        isOwnTimedMove: false,
        goalIndex: 1,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 0,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'none',
    ],
    [
      'a drag: nothing',
      {
        isDragging: true,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: false,
        isAnchored: true,
        wanted: 1,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'none',
    ],
    [
      'after a dismissal the view holds',
      {
        isDragging: false,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: true,
        isAnchored: true,
        wanted: 0,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'none',
    ],
    [
      'after a dismissal an index change holds too',
      {
        isDragging: false,
        isMoving: false,
        isOwnTimedMove: false,
        goalIndex: 0,
        isDismissHeld: true,
        isAnchored: true,
        wanted: 1,
        restIndex: 0,
        isOffRest: true,
        hasTimedMove: true,
      },
      'none',
    ],
  ] as const)('%s', (_name, state, expected) => {
    expect(dragSnapIdleUpdate(state)).toBe(expected);
  });
});

describe('dragSnapHandoff (scroll-to-expand)', () => {
  it('moves the sheet below its top stop either way, and at it only pulling down with the content at its top', () => {
    expect(
      dragSnapHandoff({
        delta: -5,
        position: 200,
        firstDetent: 0,
        contentAtTop: true,
      }),
    ).toBe('view');
    expect(
      dragSnapHandoff({
        delta: 5,
        position: 200,
        firstDetent: 0,
        contentAtTop: false,
      }),
    ).toBe('view');
    expect(
      dragSnapHandoff({
        delta: -5,
        position: 0,
        firstDetent: 0,
        contentAtTop: true,
      }),
    ).toBe('content');
    expect(
      dragSnapHandoff({
        delta: 5,
        position: 0,
        firstDetent: 0,
        contentAtTop: true,
      }),
    ).toBe('view');
    expect(
      dragSnapHandoff({
        delta: 5,
        position: 0,
        firstDetent: 0,
        contentAtTop: false,
      }),
    ).toBe('content');
  });

  it('a drag that raises the sheet to the top and keeps going hands over to the content; scrolled back to its top, pulling down hands back', () => {
    let position = 300;
    let scroll = 0;
    const steps: string[] = [];
    for (const delta of [-100, -100, -100, -50, -50, 30, 50, 40, 40]) {
      const who = dragSnapHandoff({
        delta,
        position,
        firstDetent: 0,
        contentAtTop: scroll <= 0.5,
      });
      steps.push(who);
      if (who === 'view') {
        position = Math.max(0, position + delta);
      } else {
        scroll = Math.max(0, scroll - delta);
      }
    }
    expect(steps).toEqual([
      'view',
      'view',
      'view',
      'content',
      'content',
      'content',
      'content',
      'content',
      'view',
    ]);
    expect(position).toBe(40);
    expect(scroll).toBe(0);
  });
});

describe("dragSnapSplit (one finger step shared between the sheet and its list, as UIKit's tracked scroll view)", () => {
  it('gives the whole step to one side away from the boundary', () => {
    expect(
      dragSnapSplit({
        delta: -5,
        position: 200,
        firstDetent: 0,
        contentOffset: 0,
      }),
    ).toEqual({view: -5, content: 0});
    expect(
      dragSnapSplit({
        delta: 5,
        position: 200,
        firstDetent: 0,
        contentOffset: 40,
      }),
    ).toEqual({view: 5, content: 0});
    expect(
      dragSnapSplit({delta: -5, position: 0, firstDetent: 0, contentOffset: 0}),
    ).toEqual({view: 0, content: -5});
    expect(
      dragSnapSplit({delta: 5, position: 0, firstDetent: 0, contentOffset: 0}),
    ).toEqual({view: 5, content: 0});
    expect(
      dragSnapSplit({delta: 5, position: 0, firstDetent: 0, contentOffset: 40}),
    ).toEqual({view: 0, content: 5});
  });

  it('splits the step that crosses the top stop going up: the rest of it scrolls the list (no lost travel)', () => {
    expect(
      dragSnapSplit({
        delta: -40,
        position: 15,
        firstDetent: 0,
        contentOffset: 0,
      }),
    ).toEqual({view: -15, content: -25});
    expect(
      dragSnapSplit({
        delta: -40,
        position: 115,
        firstDetent: 100,
        contentOffset: 0,
      }),
    ).toEqual({view: -15, content: -25});
  });

  it('splits the step that brings the list back to its top going down: the rest of it moves the sheet', () => {
    expect(
      dragSnapSplit({
        delta: 30,
        position: 0,
        firstDetent: 0,
        contentOffset: 12,
      }),
    ).toEqual({view: 18, content: 12});
  });

  it('treats a view within half a point of its stop as at it, and an overscrolled list as at its top', () => {
    expect(
      dragSnapSplit({
        delta: -5,
        position: 0.4,
        firstDetent: 0,
        contentOffset: 0,
      }),
    ).toEqual({view: 0, content: -5});
    expect(
      dragSnapSplit({
        delta: 5,
        position: 0,
        firstDetent: 0,
        contentOffset: -12,
      }),
    ).toEqual({view: 5, content: 0});
  });

  it('conserves travel with a first detent below the top (a sheet whose tallest stop is not full height)', () => {
    let position = 420;
    let offset = 0;
    let finger = 0;
    for (const delta of [-90, -110, -150, 40, 60, 80, -33]) {
      const {view, content} = dragSnapSplit({
        delta,
        position,
        firstDetent: 120,
        contentOffset: offset,
      });
      expect(view + content).toBeCloseTo(delta, 9);
      position += view;
      offset -= content;
      finger += delta;
      expect(position).toBeGreaterThanOrEqual(120);
      expect(offset).toBeGreaterThanOrEqual(0);
    }
    expect(position - 420 - offset).toBeCloseTo(finger, 9);
  });

  it('conserves travel over a whole drag: finger = sheet + list, both ways', () => {
    let position = 300;
    let offset = 0;
    let finger = 0;
    for (const delta of [
      -37, -41, -53, -61, -77, -29, 13, 44, 52, 66, 31, -18,
    ]) {
      const {view, content} = dragSnapSplit({
        delta,
        position,
        firstDetent: 0,
        contentOffset: offset,
      });
      expect(view + content).toBeCloseTo(delta, 9);
      position += view;
      offset -= content;
      finger += delta;
      expect(position).toBeGreaterThanOrEqual(0);
      expect(offset).toBeGreaterThanOrEqual(0);
    }
    expect(position - 300 - offset).toBeCloseTo(finger, 9);
  });
});

describe("dragSnapLatchesContent (decided once at touch-down, as UIKit's tracked scroll view)", () => {
  it('gives a drag that begins at the top stop with the list scrolled to the list for its whole life', () => {
    expect(
      dragSnapLatchesContent({position: 0, firstDetent: 0, contentOffset: 200}),
    ).toBe(true);
    expect(
      dragSnapLatchesContent({
        position: 100,
        firstDetent: 100,
        contentOffset: 1,
      }),
    ).toBe(true);
  });

  it('shares a drag that begins with the list at its top, or with the sheet below its top stop', () => {
    expect(
      dragSnapLatchesContent({position: 0, firstDetent: 0, contentOffset: 0}),
    ).toBe(false);
    expect(
      dragSnapLatchesContent({position: 0, firstDetent: 0, contentOffset: -20}),
    ).toBe(false);
    expect(
      dragSnapLatchesContent({
        position: 300,
        firstDetent: 0,
        contentOffset: 200,
      }),
    ).toBe(false);
  });
});
