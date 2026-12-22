// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Animated, Text as RNText, View} from 'react-native';
import type {AccessibilityActionEvent} from 'react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {
  useDragOwner,
  MIN_TOUCH_TARGET,
  ownsFrom,
  Pressable,
} from '@astryxdesign/react-native';
import {PanZoomView} from '@astryxdesign/react-native/controls';
import type {PanZoomCameraChangeEvent} from '@astryxdesign/react-native/controls';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  lineHeightForMaxFontScale,
  textStyle,
} from '@astryxdesign/react-native/theme';
import type {CameraController} from './camera';
import {
  BRIDGES,
  COLS,
  DIAGONAL,
  HORIZONTAL_STREETS,
  PARKS,
  RIVER_NAME,
  RIVER_ROW,
  ROWS,
  TRANSIT_LINES,
  VERTICAL_STREETS,
  WIDE_AVENUES,
} from './data';
import type {Place} from './data';
import {
  blocksRect,
  drawnExtent,
  nodePoint,
  pinsCoveredBySelection,
  placePoint,
  worldAt,
} from './geo';
import type {MapMetrics, PinExtent, Point, Rect, Size} from './geo';
import type {MapType} from './state';
import {CATEGORY_LABELS, STRINGS} from './strings';
import {mapPalette, pinSize, toneColors, useMapsStyles} from './styles';

const MAP_OWNS = ownsFrom(() => true);
/** Zoom step for the accessibility increment / decrement, and pan step as a share of the viewport. */
const ZOOM_STEP = 1.4;
const PAN_STEP = 0.4;

export interface MapPin {
  readonly place: Place;
  readonly isSelected: boolean;
}

export interface MapRoute {
  readonly primary: readonly Rect[];
  readonly alternative: readonly Rect[];
}

export interface MapCanvasProps {
  camera: CameraController;
  metrics: MapMetrics;
  world: Size;
  viewport: Size;
  mapType: MapType;
  pins: readonly MapPin[];
  route: MapRoute | null;
  user: Point;
  onPinPress: (placeId: string) => void;
  /** A tap on empty map (not a pan, a pinch, a long press or a pin): the screen clears the selection. */
  onMapTap?: () => void;
  /** The person moved the map (stops following). */
  onInteract: () => void;
  /** The selected pin's name laid out: its frame in the pin's box (screen dp) and the box's side, once per selection. */
  onSelectedLabelLayout?: (placeId: string, label: Rect, box: number) => void;
  testID?: string;
}

/**
 * The most the reader's text size may grow a label drawn on the map (street, river and park names, the selected pin's
 * name): none. Apple Maps does not scale map labels like UI text either (iOS 26.2 reference: ~1.8x at AX5 where body
 * text grows ~3x, decluttered, never ellipsized), but it lets a grown label run off the screen edge, which the no-cut
 * rule rules out here, and hiding labels that do not fit would need per-camera layout. A label grown with the text size
 * overran its fixed box and the screen edge at AX5 and showed cut ("d…"); at map size it is the default label, so the
 * default is unchanged.
 */
export const MAP_LABEL_MAX_SCALE = 1;

/**
 * The map label type: the 'supporting' style at the map's own size. textStyle() multiplies by the app's text-size
 * override (a.typeScale, the Labs text size), which maxFontSizeMultiplier does not cap, so it is divided back out here.
 * With no override (typeScale 1) this is textStyle(a, 'supporting') unchanged. The line height follows the capped size
 * (lineHeightForMaxFontScale: React Native's Android text otherwise grows it with the full system text size under
 * MAP_LABEL_MAX_SCALE); the labels stay React Native Text because the library Text would apply the override again.
 */
export function mapLabelStyle(
  a: ReturnType<typeof useAstryx>,
): ReturnType<typeof textStyle> {
  const base = textStyle(a, 'supporting');
  const scale = a.typeScale > 0 ? a.typeScale : 1;
  const lineHeight =
    typeof base.lineHeight === 'number'
      ? lineHeightForMaxFontScale(base.lineHeight / scale, MAP_LABEL_MAX_SCALE)
      : base.lineHeight;
  if (scale === 1 && lineHeight === base.lineHeight) {
    return base;
  }
  return {
    ...base,
    fontSize:
      typeof base.fontSize === 'number' ? base.fontSize / scale : base.fontSize,
    lineHeight,
  };
}

/** A place name's width on the map before it lays out: its length at ~0.6 em a character (the label is one line). */
const estimatedNameWidth = (name: string, fontSize: number) =>
  name.length * fontSize * 0.6;

/**
 * What a place's pin draws on screen about its tip when selected (the larger marker, and its name centred under it), in
 * dp: the room a camera fit keeps for it so the marker and the name show whole (54552). Pins and map labels keep their
 * size at every zoom and text size (MAP_LABEL_MAX_SCALE), so this is fixed per theme. The marker is its touch box
 * (`Pin`), drawn above the tip.
 */
export function pinExtent(
  a: ReturnType<typeof useAstryx>,
  name: string,
): PinExtent {
  const label = mapLabelStyle(a);
  const fontSize =
    typeof label.fontSize === 'number' ? label.fontSize : a.tokens.space.s4;
  const lineHeight =
    typeof label.lineHeight === 'number' ? label.lineHeight : fontSize * 1.3;
  const box = Math.max(pinSize(a, true) + a.tokens.space.s4, MIN_TOUCH_TARGET);
  const half = Math.max(box, estimatedNameWidth(name, fontSize)) / 2;
  return {
    left: half,
    right: half,
    above: box,
    below: a.tokens.space.s0_5 + lineHeight,
  };
}

/**
 * Memoised: the map is the screen's largest tree (every block, street, label and pin). Its props are stable across a
 * sheet stop change (the screen keeps its callbacks, pins, route and user point stable), so it renders only when what it
 * draws changes; the camera moves it natively (the surface), not through renders.
 */
export const MapCanvas = React.memo(function MapCanvas({
  camera,
  metrics: m,
  world,
  viewport,
  mapType,
  pins,
  route,
  user,
  onPinPress,
  onMapTap,
  onInteract,
  onSelectedLabelLayout,
  testID = 'maps-canvas',
}: MapCanvasProps): React.JSX.Element {
  const a = useAstryx();
  const s = useMapsStyles();
  const palette = mapPalette(a, mapType);
  const owner = useDragOwner({owns: MAP_OWNS});
  const OwnerFrame = owner.Frame;

  // ——— Gestures: the surface's own. A gesture that comes to rest is the camera now, and stops following you.
  const onCameraChange = React.useCallback(
    (event: PanZoomCameraChangeEvent) => {
      camera.surface.onCameraChange(event);
      if (event.isSettled && event.reason === 'gesture') {
        onInteract();
      }
    },
    [camera.surface, onInteract],
  );

  // ——— A tap on empty map: the surface's native single tap (never a double-tap's, a pan's, a pinch's or a pin's).
  const live = React.useRef({onMapTap});
  live.current = {onMapTap};
  const onTap = React.useCallback(() => live.current.onMapTap?.(), []);

  // ——— Accessibility: zoom by increment / decrement, pan by custom actions.
  const settled = camera.settled;
  const centre = worldAt(
    {x: viewport.width / 2, y: viewport.height / 2},
    settled,
    viewport,
  );
  const nearestAvenue =
    VERTICAL_STREETS[
      Math.max(
        0,
        Math.min(COLS, Math.round((centre.x - m.street / 2) / m.pitch)),
      )
    ] ?? '';
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const c = camera.current();
    const step = (PAN_STEP * viewport.height) / c.zoom;
    const next = (() => {
      switch (event.nativeEvent.actionName) {
        case 'increment':
          return {...c, zoom: c.zoom * ZOOM_STEP};
        case 'decrement':
          return {...c, zoom: c.zoom / ZOOM_STEP};
        case 'panNorth':
          return {...c, cy: c.cy - step};
        case 'panSouth':
          return {...c, cy: c.cy + step};
        case 'panEast':
          return {...c, cx: c.cx + step};
        case 'panWest':
          return {...c, cx: c.cx - step};
        default:
          return null;
      }
    })();
    if (next) {
      onInteract();
      camera.set(next, true);
    }
  };

  const labelStyle = mapLabelStyle(a);

  // ——— The selected pin's room: pins its marker or name would cover are left out while it is selected, as Apple Maps
  // clears places around a selection, so its name is never drawn through a neighbour (or under one: on Android a
  // neighbour's elevated marker drew over the name). Judged at the camera's zoom when the map renders (a selection, an
  // eased move's end and a gesture's end all render it; a jump without an end does not change the zoom), from the
  // name's measured size (an estimate from its length until it lays out); the camera never moves for it.
  const selectedPin = pins.find(p => p.isSelected);
  const [nameSize, setNameSize] = React.useState<{
    id: string;
    width: number;
    height: number;
    top: number;
  } | null>(null);
  const onNameLayout = React.useCallback((id: string, layout: Rect) => {
    setNameSize(prev =>
      prev &&
      prev.id === id &&
      Math.abs(prev.width - layout.width) < 1 &&
      Math.abs(prev.height - layout.height) < 1 &&
      Math.abs(prev.top - layout.y) < 1
        ? prev
        : {id, width: layout.width, height: layout.height, top: layout.y},
    );
  }, []);
  // The live zoom: `camera` is a new object whenever it settles, so those ends re-render the map.
  const zoomNow = camera.current().zoom;
  const covered = React.useMemo(() => {
    if (!selectedPin) {
      return null;
    }
    const fontSize =
      typeof labelStyle.fontSize === 'number'
        ? labelStyle.fontSize
        : a.tokens.space.s4;
    const lineHeight =
      typeof labelStyle.lineHeight === 'number'
        ? labelStyle.lineHeight
        : fontSize * 1.3;
    const name =
      nameSize && nameSize.id === selectedPin.place.id
        ? nameSize
        : {
            width: estimatedNameWidth(selectedPin.place.name, fontSize),
            height: lineHeight,
            top: a.tokens.space.s0_5,
          };
    const tail = a.tokens.space.s1_5;
    return pinsCoveredBySelection(
      placePoint(selectedPin.place, m),
      pins
        .filter(p => !p.isSelected)
        .map(p => ({id: p.place.id, at: placePoint(p.place, m)})),
      zoomNow,
      {
        marker: {width: pinSize(a, true), height: pinSize(a, true) + tail},
        label: name,
      },
      {width: pinSize(a, false), height: pinSize(a, false) + tail},
      a.tokens.space.s1,
    );
  }, [
    selectedPin,
    pins,
    nameSize,
    zoomNow,
    m,
    a,
    labelStyle.fontSize,
    labelStyle.lineHeight,
  ]);

  // The street grid, the avenues and the river run on past the world's edge over the drawn margin (plain blocks), so the
  // camera, held inside the drawn map, never shows an edge of the world. The margin follows the viewport (drawnExtent).
  const extent = drawnExtent(world, m, viewport);
  const streets = React.useMemo(() => {
    const out: React.ReactNode[] = [];
    const mx = Math.round(-extent.x / m.pitch);
    const my = Math.round(-extent.y / m.pitch);
    for (let k = -mx; k <= COLS + mx; k++) {
      out.push(
        <View
          key={`v${k}`}
          style={rect(
            {
              x: k * m.pitch,
              y: extent.y,
              width: m.street,
              height: extent.height,
            },
            palette.street,
          )}
        />,
      );
    }
    for (let l = -my; l <= ROWS + my; l++) {
      out.push(
        <View
          key={`h${l}`}
          style={rect(
            {
              x: extent.x,
              y: l * m.pitch,
              width: extent.width,
              height: m.street,
            },
            palette.street,
          )}
        />,
      );
    }
    return out;
  }, [m, extent.x, extent.y, extent.width, extent.height, palette.street]);

  const edge = a.tokens.space.s1;
  const avenueRects = WIDE_AVENUES.map(k => ({
    x: k * m.pitch - edge,
    y: extent.y,
    width: m.street + edge * 2,
    height: extent.height,
  }));
  const river: Rect = {
    x: extent.x,
    y: RIVER_ROW * m.pitch + m.street,
    width: extent.width,
    height: m.block,
  };
  const diagonalFrom = nodePoint(DIAGONAL.from[0], DIAGONAL.from[1], m);
  const diagonalTo = nodePoint(DIAGONAL.to[0], DIAGONAL.to[1], m);
  const diagonalLength = Math.hypot(
    diagonalTo.x - diagonalFrom.x,
    diagonalTo.y - diagonalFrom.y,
  );
  const diagonalAngle = Math.atan2(
    diagonalTo.y - diagonalFrom.y,
    diagonalTo.x - diagonalFrom.x,
  );
  const transitWidth = a.tokens.space.s1_5;

  const labelBox = m.pitch * 3;
  // Map labels keep their map size at every reader text size (MAP_LABEL_MAX_SCALE), so a label never outgrows its box.
  const label = (
    key: string,
    text: string,
    at: Point,
    color: typeof palette.label,
    rotate?: string,
  ) => (
    <Animated.View
      key={key}
      pointerEvents="none"
      style={[
        s.streetLabel,
        {
          left: at.x - labelBox / 2,
          top: at.y - labelBox / 2,
          width: labelBox,
          height: labelBox,
          transform: [{scale: camera.inverse}, ...(rotate ? [{rotate}] : [])],
        },
      ]}>
      <RNText
        numberOfLines={1}
        maxFontSizeMultiplier={MAP_LABEL_MAX_SCALE}
        style={[labelStyle, s.labelText, {color}]}>
        {text}
      </RNText>
    </Animated.View>
  );

  return (
    <OwnerFrame
      {...owner.frameProps}
      testID={testID}
      style={s.absolute}
      {...owner.touchProps}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={STRINGS.mapLabel}
        accessibilityHint={STRINGS.mapHint}
        accessibilityValue={{
          text: formatMessage(STRINGS.mapValue, {
            zoom: settled.zoom.toFixed(1),
            street: nearestAvenue,
          }),
        }}
        accessibilityActions={[
          {name: 'increment'},
          {name: 'decrement'},
          {name: 'panNorth', label: STRINGS.panNorth},
          {name: 'panSouth', label: STRINGS.panSouth},
          {name: 'panEast', label: STRINGS.panEast},
          {name: 'panWest', label: STRINGS.panWest},
        ]}
        onAccessibilityAction={onAccessibilityAction}
        pointerEvents="none"
        style={s.mapA11y}
        testID={`${testID}-a11y`}
      />
      <PanZoomView
        ref={camera.ref}
        {...camera.surface}
        values={camera.values}
        doubleTapScale={ZOOM_STEP}
        onCameraChange={onCameraChange}
        onTap={onTap}
        style={s.absolute}
        testID={`${testID}-surface`}>
        <View
          style={[
            s.world,
            {
              left: -camera.origin.x,
              top: -camera.origin.y,
              width: world.width,
              height: world.height,
              backgroundColor: palette.land,
            },
          ]}
          testID={`${testID}-world`}
          accessibilityElementsHidden={false}>
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={s.absolute}>
            <View
              style={rect(extent, palette.land)}
              testID={`${testID}-land`}
            />
            {streets}
            {avenueRects.map((r, index) => (
              <View
                key={`ave${index}`}
                style={[
                  rect(r, palette.avenue),
                  {
                    borderLeftWidth: a.tokens.size.borderWidth,
                    borderRightWidth: a.tokens.size.borderWidth,
                    borderColor: palette.avenueEdge,
                  },
                ]}
              />
            ))}
            <View
              style={[
                s.diagonal,
                {
                  backgroundColor: palette.avenue,
                  width: diagonalLength,
                  left:
                    (diagonalFrom.x + diagonalTo.x) / 2 - diagonalLength / 2,
                  top: (diagonalFrom.y + diagonalTo.y) / 2 - m.street / 2,
                  transform: [{rotate: `${diagonalAngle}rad`}],
                },
              ]}
            />
            <View
              style={rect(river, palette.water)}
              testID={`${testID}-river`}
            />
            {BRIDGES.map(k => (
              <View
                key={`bridge${k}`}
                style={rect(
                  {
                    x: k * m.pitch,
                    y: river.y - m.street,
                    width: m.street,
                    height: river.height + m.street * 2,
                  },
                  WIDE_AVENUES.includes(k) ? palette.avenue : palette.street,
                )}
              />
            ))}
            {PARKS.map(park => {
              const r = blocksRect(park.cols, park.rows, m);
              return (
                <View
                  key={park.id}
                  style={[
                    rect(r, palette.park),
                    {borderRadius: a.tokens.radius.container},
                  ]}
                  testID={`${testID}-${park.id}`}>
                  {park.pond ? (
                    <View
                      style={[
                        rect(
                          {
                            x: park.pond[0] * r.width,
                            y: park.pond[1] * r.height,
                            width: park.pond[2] * r.width,
                            height: park.pond[3] * r.height,
                          },
                          palette.water,
                        ),
                        {borderRadius: a.tokens.radius.full},
                      ]}
                    />
                  ) : null}
                </View>
              );
            })}
            {mapType === 'transit'
              ? TRANSIT_LINES.map((line, index) => {
                  const color = palette.transit[index % 2]!;
                  const along =
                    line.axis === 'vertical'
                      ? {
                          x:
                            line.line * m.pitch +
                            m.street / 2 -
                            transitWidth / 2,
                          y: 0,
                          width: transitWidth,
                          height: world.height,
                        }
                      : {
                          x: 0,
                          y:
                            line.line * m.pitch +
                            m.street / 2 -
                            transitWidth / 2,
                          width: world.width,
                          height: transitWidth,
                        };
                  return (
                    <React.Fragment key={line.id}>
                      <View
                        style={rect(along, color)}
                        testID={`${testID}-${line.id}`}
                      />
                      {line.stations.map(stop => {
                        const p =
                          line.axis === 'vertical'
                            ? nodePoint(line.line, stop, m)
                            : nodePoint(stop, line.line, m);
                        const size = a.tokens.space.s3;
                        return (
                          <View
                            key={stop}
                            style={[
                              s.station,
                              {
                                left: p.x - size / 2,
                                top: p.y - size / 2,
                                borderColor: color,
                              },
                            ]}
                          />
                        );
                      })}
                    </React.Fragment>
                  );
                })
              : null}
            {route?.alternative.map((r, index) => (
              <View
                key={`alt${index}`}
                style={[
                  rect(r, palette.routeAlt),
                  {borderRadius: a.tokens.radius.full},
                ]}
              />
            ))}
            {route?.primary.map((r, index) => (
              <View
                key={`route${index}`}
                style={[
                  rect(r, palette.route),
                  {borderRadius: a.tokens.radius.full},
                ]}
                testID={index === 0 ? `${testID}-route` : undefined}
              />
            ))}
            {WIDE_AVENUES.map(k =>
              label(
                `la${k}`,
                VERTICAL_STREETS[k]!,
                {x: k * m.pitch + m.street / 2, y: (k === 4 ? 5 : 3) * m.pitch},
                palette.label,
                '-90deg',
              ),
            )}
            {[2, 6, 13].map(l =>
              label(
                `lh${l}`,
                HORIZONTAL_STREETS[l]!,
                {x: (l === 6 ? 7 : 2) * m.pitch, y: l * m.pitch + m.street / 2},
                palette.label,
              ),
            )}
            {label(
              'river',
              RIVER_NAME,
              {x: world.width * 0.62, y: river.y + river.height / 2},
              palette.waterLabel,
            )}
            {PARKS.map(park => {
              const r = blocksRect(park.cols, park.rows, m);
              return label(
                `lp${park.id}`,
                park.name,
                {
                  x: r.x + r.width / 2,
                  y: r.y + (park.pond ? r.height * 0.85 : r.height / 2),
                },
                palette.parkLabel,
              );
            })}
          </View>
          <UserDot
            at={user}
            camera={camera}
            color={palette.user}
            halo={palette.userHalo}
          />
          {pins.map(pin =>
            covered?.has(pin.place.id) ? null : (
              <Pin
                key={pin.place.id}
                pin={pin}
                metrics={m}
                camera={camera}
                onPress={onPinPress}
                onLabelLayout={onSelectedLabelLayout}
                onNameLayout={onNameLayout}
              />
            ),
          )}
        </View>
      </PanZoomView>
    </OwnerFrame>
  );
});

function rect(r: Rect, backgroundColor: ReturnType<typeof mapPalette>['land']) {
  return {
    position: 'absolute' as const,
    left: r.x,
    top: r.y,
    width: r.width,
    height: r.height,
    backgroundColor,
  };
}

function UserDot({
  at,
  camera,
  color,
  halo,
}: {
  at: Point;
  camera: CameraController;
  color: ReturnType<typeof mapPalette>['user'];
  halo: ReturnType<typeof mapPalette>['user'];
}): React.JSX.Element {
  const a = useAstryx();
  const s = useMapsStyles();
  const size = a.tokens.space.s8;
  return (
    <Animated.View
      pointerEvents="none"
      accessible
      accessibilityLabel={STRINGS.youAreHere}
      testID="maps-user"
      style={[
        s.user,
        {
          left: at.x - size / 2,
          top: at.y - size / 2,
          backgroundColor: halo,
          transform: [{scale: camera.inverse}],
        },
      ]}>
      <View style={[s.userDot, {backgroundColor: color}]} />
    </Animated.View>
  );
}

function Pin({
  pin,
  metrics,
  camera,
  onPress,
  onLabelLayout,
  onNameLayout,
}: {
  pin: MapPin;
  metrics: MapMetrics;
  camera: CameraController;
  onPress: (id: string) => void;
  onLabelLayout?: MapCanvasProps['onSelectedLabelLayout'];
  onNameLayout: (placeId: string, name: Rect) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useMapsStyles();
  const {place, isSelected} = pin;
  const at = placePoint(place, metrics);
  const head = pinSize(a, isSelected);
  const colors = toneColors(a, place.tone);
  const fill = isSelected ? a.tokens.color.accent : colors.solid;
  const box = Math.max(head + a.tokens.space.s4, MIN_TOUCH_TARGET);
  const category = CATEGORY_LABELS[place.category];
  return (
    <Animated.View
      pointerEvents="box-none"
      testID={`maps-pin-hit-${place.id}`}
      style={[
        s.pinHit,
        isSelected ? s.pinOnTop : null,
        {
          left: at.x - box / 2,
          top: at.y - box,
          width: box,
          height: box,
          transform: [{scale: camera.inverse}],
        },
      ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={formatMessage(
          isSelected ? STRINGS.selectedPin : STRINGS.pinLabel,
          {name: place.name, category},
        )}
        accessibilityState={{selected: isSelected}}
        onPress={() => onPress(place.id)}
        hitSlop={a.tokens.space.s1}
        testID={`maps-pin-${place.id}`}
        style={s.pinPress}>
        {({pressed}) => (
          <>
            <View
              style={[
                s.pinHead,
                {width: head, height: head, backgroundColor: fill},
              ]}>
              <View style={s.pinDot} />
              {pressed ? <View style={s.pinPressed} /> : null}
            </View>
            <View style={[s.pinTail, {backgroundColor: fill}]} />
          </>
        )}
      </Pressable>
      {isSelected ? (
        <View
          style={s.pinLabel}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          testID="maps-pin-label"
          onLayout={
            onLabelLayout
              ? event => onLabelLayout(place.id, event.nativeEvent.layout, box)
              : undefined
          }>
          <RNText
            testID="maps-pin-name"
            onLayout={event => onNameLayout(place.id, event.nativeEvent.layout)}
            numberOfLines={2}
            maxFontSizeMultiplier={MAP_LABEL_MAX_SCALE}
            style={[
              mapLabelStyle(a),
              {
                color: a.tokens.color.textPrimary,
                fontWeight: a.tokens.font.weight.semibold,
              },
              s.centerText,
            ]}>
            {place.name}
          </RNText>
        </View>
      ) : null}
    </Animated.View>
  );
}
