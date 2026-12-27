// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's gradients state every stop's position. React Native passes a stop without one to Android as a null
 * position, which Android's length reader rejects with a warning on every draw; these tests read each generated
 * gradient the way React Native processes it before it reaches native code (processBackgroundImage) and require a
 * position on every colour stop, at the place CSS would have put it, so the drawn gradient is unchanged.
 */
import {neutralTheme} from '../theme/generated/neutralTheme';
import {edgeFadeImage} from '../TopNav/internal/edgeFade';
import {linearGradientFill} from './gradient';
import {gradientFill} from './placeholderArt/PlaceholderArt.styles';

const light = neutralTheme.light;

// React Native's own processing of a `backgroundImage` style before it reaches native code (it has no type declaration).
const processBackgroundImage = jest.requireActual<{
  default: (backgroundImage: unknown) => unknown;
}>('react-native/Libraries/StyleSheet/processBackgroundImage').default;

type ProcessedStop = {color: unknown; position: unknown};
type ProcessedLayer = {colorStops: readonly ProcessedStop[]};

function processedStops(backgroundImage: unknown): ProcessedStop[] {
  const layers = processBackgroundImage(
    backgroundImage,
  ) as readonly ProcessedLayer[];
  expect(layers.length).toBeGreaterThan(0);
  return layers.flatMap(layer => [...layer.colorStops]);
}

function expectEveryStopPositioned(
  stops: readonly ProcessedStop[],
  positions: readonly string[],
) {
  expect(stops.map(stop => stop.position)).toEqual(positions);
  for (const stop of stops) {
    expect(stop.color).not.toBeNull();
  }
}

describe('gradient stop positions', () => {
  it('linearGradientFill: every stop carries its position, evenly spaced from 0% to 100% as CSS places them; colours and order unchanged', () => {
    const c = light.color;
    const cases: readonly [readonly string[], readonly string[]][] = [
      [
        [c.backgroundSurface, c.backgroundBody],
        ['0%', '100%'],
      ],
      [
        [c.dataBlue1, c.dataBlue2, c.dataBlue3],
        ['0%', '50%', '100%'],
      ],
      [
        [c.dataBlue1, c.dataBlue2, c.dataBlue3, c.dataBlue4],
        ['0%', '33.3333%', '66.6667%', '100%'],
      ],
      [
        [
          c.dataYellow1,
          c.dataYellow2,
          c.dataYellow3,
          c.dataYellow4,
          c.backgroundYellow,
        ],
        ['0%', '25%', '50%', '75%', '100%'],
      ],
    ];
    for (const [stops, positions] of cases) {
      const fill = linearGradientFill(stops, 135);
      expect(fill.backgroundColor).toBe(stops[0]);
      const layers = fill.backgroundImage as unknown as readonly {
        colorStops: readonly {color: unknown; positions?: readonly string[]}[];
      }[];
      expect(layers).toHaveLength(1);
      const colorStops = layers.flatMap(layer => layer.colorStops);
      expect(colorStops.map(stop => stop.color)).toEqual(stops);
      expect(colorStops.map(stop => stop.positions)).toEqual(
        positions.map(position => [position]),
      );
      expectEveryStopPositioned(
        processedStops(fill.backgroundImage),
        positions,
      );
    }
  });

  it('PlaceholderArt fills: both stops positioned', () => {
    const c = light.color;
    const fill = gradientFill(c.dataBlue1, c.dataBlue3, 160);
    expectEveryStopPositioned(processedStops(fill.backgroundImage), [
      '0%',
      '100%',
    ]);
  });

  it('TopNav edge fades: both stops positioned at each edge, in both directions', () => {
    const surface = light.color.backgroundSurface;
    for (const edge of ['start', 'end'] as const) {
      for (const isRTL of [false, true]) {
        const image = edgeFadeImage(surface, edge, isRTL);
        expect(image).toBeDefined();
        expectEveryStopPositioned(processedStops(image), ['0%', '100%']);
      }
    }
  });
});
