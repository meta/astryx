// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PhotoGrid: the dense square-thumbnail grid of the Library and every album. The library's List in data mode: rows
 * (month headers and rows of cells) at the exact heights `gridLayout` gives, drawn by its recycling engine in recycled
 * slots (memory follows the screen, not the library), hairline gaps, each cell drawn by `PhotoArt` (the native thumbnail
 * for the person's photos, the library's PlaceholderArt for the generated ones); the next page is asked for near the end.
 *
 * - Pinch changes the column count (3 · 5 · 7). The List sits in the platform's PinchScaleView, which scales the grid
 *   about the fingers natively while they are down (no JavaScript per move) and holds the scroller still; its one
 *   `onPinchEnd` picks the new count (`columnsAfterPinch`), and the held scale is back at 1 in the commit that draws it.
 *   The photo under the fingers when the pinch began stays where the fingers left it. The same steps are accessibility
 *   actions on the grid and a header menu (rules R47: a custom gesture is never the only way). Every column change (a
 *   pinch, the menu, an accessibility action) jumps through the List's own handle, which draws the rows at the new
 *   offset in the same render: the new column count paints whole, with no frame of undrawn rows. With no fingers, the
 *   photo at the middle of the grid stays put. Rows are keyed by their place in a section and cells by column, so a
 *   column change updates them in place.
 * - A tap opens the viewer from the cell's on-screen frame (the shared-element-like grow); the cell of the item the
 *   viewer shows is hidden meanwhile, and `reveal(id)` scrolls an item into view before the viewer shrinks back to it.
 * - Select mode: a tap toggles a cell (a check on the accent, the art dimmed); a horizontal drag sweeps a range.
 * - Cells: a white heart bottom-leading on a favourite (selecting too), a video's length bottom-trailing (not while selecting).
 * - The large title: UIKit collapses it only when it finds the page's scroll view, and it found the grid only as the
 *   page's first native view. Any non-flattened wrapper in between — a testID, a background, responder or
 *   accessibility props, even the library's ScreenScrollTarget marker in a View — left the title drawn over the photos
 *   (iOS 27 simulator, Release). So the list carries the drag-select handlers and the accessibility actions itself, and
 *   `GridScreen` renders no wrapper; PinchScaleView adds no scroll view, so the lookup still finds the List's scroller.
 * - Month headers during the live pinch (iOS, where the content scales; `pinnedHeader`): each header row undoes the
 *   content scale for itself with a transform the pinch drives natively (resting size and leading edge), and one opaque
 *   sticky header outside the scaled content, shown only while pinching, keeps the first header below the bar at the
 *   pinch's begin readable and below the bar, pushed up by the next header. Android draws no live scale, so its header
 *   rows stay plain and it has no sticky header.
 */
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Platform,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  useWindowDimensions,
} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import {Heading, List, useAstryx} from '@astryxdesign/react-native';
import type {ListHandle} from '@astryxdesign/react-native';
import {PinchScaleView} from '@astryxdesign/react-native/controls';
import type {
  PinchScaleBeginEvent,
  PinchScaleEndEvent,
} from '@astryxdesign/react-native/controls';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {Pressable} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {scaledLineHeight, textStyle} from '@astryxdesign/react-native/theme';
import {
  anchorOffset,
  columnsAfterPinch,
  columnsForAction,
  createRestTracker,
  iosRestTop,
  formatDuration,
  paddedAnchorOffset,
  gridLayout,
  photoDay,
  photoTime,
  pinchAnchor,
  rowAt,
  COLUMN_STOPS,
} from '../data';
import type {GridLayout, GridRow, Photo} from '../data';
import {useGalleryStore, useIsLifted} from '../store';
import type {GalleryHero, ViewHandle, WindowRect} from '../store';
import {STRINGS} from '../strings';
import {Glyph} from '../_standins/Glyph';
import {PhotoArt} from './PhotoArt';
import {
  beginHeaderPinch,
  createHeaderPinch,
  firstHeaderBelow,
  nextHeaderPinch,
  headerPinTransform,
  nextHeaderGaps,
  stickyHeaderTop,
  HEADER_PIN_ORIGIN,
} from './pinnedHeader';
import type {HeaderPinch} from './pinnedHeader';
import {useGridGestures} from '../_standins/useGridGestures';
import type {GridFrame} from '../_standins/useGridGestures';
import {useScreenInsets, useScreenScrollProps} from '../../../../nav';

export const useGridStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  const supporting = textStyle(a, 'supporting');
  return {
    fill: {flex: 1},
    row: {flexDirection: 'row'},
    header: {
      justifyContent: 'flex-end',
      paddingHorizontal: space.s4,
      paddingBottom: space.s2,
    },
    // A cell clips its picture over a skeleton tile (distinct from the page): the frames before a native thumbnail
    // decodes, and the base a translucent generated art shows through. A generated art that is opaque (`isArtOpaque`)
    // covers the whole square in its first frame, so its cell paints no tile: a layer the art always hides, which every
    // visible cell paid for in every frame of a fling on a fill-bound Android renderer.
    cell: {overflow: 'hidden'},
    cellTile: {backgroundColor: color.skeleton},
    lifted: {opacity: 0},
    dim: {
      position: 'absolute',
      top: space.s0,
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
      backgroundColor: color.overlayPressed,
    },
    badges: {
      position: 'absolute',
      start: space.s1,
      end: space.s1,
      bottom: space.s1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    duration: {
      ...supporting,
      color: color.onDark,
      textShadowColor: color.shadow,
      textShadowRadius: space.s1,
    },
    check: {
      position: 'absolute',
      end: space.s1,
      bottom: space.s1,
      borderWidth: size.borderWidth * 1.5,
      borderColor: color.onDark,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkOn: {backgroundColor: color.accent},
  };
});

/** The month header's height: one line of the heading face plus its padding (fixed, so the layout needs no measuring). */
export function headerHeight(a: ReturnType<typeof useAstryx>): number {
  return scaledLineHeight(a, {heading: 4}) + a.tokens.space.s6;
}

/** A month header row. On iOS its transform (built once, driven natively) keeps it unscaled at the leading edge during a pinch. */
const HeaderRow = React.memo(function HeaderRowView({
  title,
  height,
  pinch,
}: {
  title: string;
  height: number;
  pinch: HeaderPinch | null;
}): React.JSX.Element {
  const s = useGridStyles();
  const transform = useMemo(
    () => (pinch ? headerPinTransform(pinch) : null),
    [pinch],
  );
  const content = (
    <Heading level={4} maxLines={1}>
      {title}
    </Heading>
  );
  if (!transform) {
    return <View style={[s.header, {height}]}>{content}</View>;
  }
  return (
    <Animated.View
      style={[
        s.header,
        {height, transformOrigin: HEADER_PIN_ORIGIN, transform},
      ]}>
      {content}
    </Animated.View>
  );
});

/** The header the sticky header shows: its title, its row's top in the content, the distance to the next header, its height. */
interface StickyHeaderShape {
  key: string;
  title: string;
  contentY: number;
  nextGap: number;
  height: number;
}

/**
 * The sticky month header (iOS, while pinching): outside the scaled content, so it draws above the photos; clipped at the
 * bar's bottom; opaque on the page colour; hidden at rest. Hidden from assistive technology (the header row it covers
 * stays in the tree).
 */
const StickyHeader = React.memo(function StickyHeaderView({
  pinch,
  header,
}: {
  pinch: HeaderPinch;
  header: StickyHeaderShape | null;
}): React.JSX.Element | null {
  const a = useAstryx();
  const s = useGridStyles();
  const top = useMemo(
    () =>
      header
        ? stickyHeaderTop(pinch, header.contentY, header.nextGap, header.height)
        : null,
    [pinch, header],
  );
  if (!header || !top) {
    return null;
  }
  return (
    <Animated.View
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        StyleSheet.absoluteFill,
        {
          overflow: 'hidden',
          opacity: pinch.active,
          transform: [{translateY: pinch.barBottom}],
        },
      ]}>
      <Animated.View
        style={[
          s.header,
          {
            height: header.height,
            backgroundColor: a.tokens.color.backgroundBody,
            transform: [{translateY: top}],
          },
        ]}>
        <Heading level={4} maxLines={1}>
          {header.title}
        </Heading>
      </Animated.View>
    </Animated.View>
  );
});

interface CellProps {
  photo: Photo;
  side: number;
  hero: GalleryHero;
  isFavorite: boolean;
  selecting: boolean;
  isSelected: boolean;
  onPress: (photo: Photo) => void;
  /** The theme's generated art is opaque (`isArtOpaque`): a generated photo's cell paints no tile under it. */
  isArtOpaque: boolean;
  testID: string;
}

/** The screen's scroll props without their ref, layout and scroll handlers, plus stable merged versions of those three. */
export function useScrollPassthrough<
  P extends {ref?: unknown; onLayout?: unknown; onScroll?: unknown},
>(
  screen: P,
  own: React.MutableRefObject<ScrollHandle | null>,
  onLayout: (event: LayoutChangeEvent) => void,
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void,
): {
  rest: Omit<P, 'ref' | 'onLayout' | 'onScroll'>;
  ref: (node: ScrollHandle | null) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
} {
  const latest = useRef(screen);
  latest.current = screen;
  const layoutRef = useRef(onLayout);
  layoutRef.current = onLayout;
  const scrollRef = useRef(onScroll);
  scrollRef.current = onScroll;
  const ref = useCallback(
    (node: ScrollHandle | null) => {
      own.current = node;
      const target = latest.current.ref as React.Ref<ScrollHandle> | undefined;
      if (typeof target === 'function') {
        target(node);
      } else if (target) {
        (target as React.MutableRefObject<ScrollHandle | null>).current = node;
      }
    },
    [own],
  );
  const mergedLayout = useCallback((event: LayoutChangeEvent) => {
    (latest.current.onLayout as ((e: LayoutChangeEvent) => void) | undefined)?.(
      event,
    );
    layoutRef.current(event);
  }, []);
  const mergedScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      (
        latest.current.onScroll as
          ((e: NativeSyntheticEvent<NativeScrollEvent>) => void) | undefined
      )?.(event);
      scrollRef.current(event);
    },
    [],
  );
  const rest: Record<string, unknown> = {...screen};
  delete rest.ref;
  delete rest.onLayout;
  delete rest.onScroll;
  return {
    rest: rest as Omit<P, 'ref' | 'onLayout' | 'onScroll'>,
    ref,
    onLayout: mergedLayout,
    onScroll: mergedScroll,
  };
}

/** The numeric top padding of a content style (paddingTop, then paddingVertical, then padding), 0 when none. */
function paddingTopOf(style: unknown): number {
  const flat = (StyleSheet.flatten(style as never) ?? {}) as {
    paddingTop?: unknown;
    paddingVertical?: unknown;
    padding?: unknown;
  };
  const value = flat.paddingTop ?? flat.paddingVertical ?? flat.padding;
  return typeof value === 'number' ? value : 0;
}

/** The numeric bottom padding of a content style (paddingBottom, then paddingVertical, then padding), 0 when none. */
function paddingBottomOf(style: unknown): number {
  const flat = (StyleSheet.flatten(style as never) ?? {}) as {
    paddingBottom?: unknown;
    paddingVertical?: unknown;
    padding?: unknown;
  };
  const value = flat.paddingBottom ?? flat.paddingVertical ?? flat.padding;
  return typeof value === 'number' ? value : 0;
}

/**
 * The photo at the middle of the visible grid and its distance from the list's top: what a column change with no
 * fingers keeps in place. `y` is the list's offset, `contentTop` the content padding above the rows, `visible` the
 * height between the insets. A header there gives the first photo below it.
 */
export function middleAnchor(
  layout: GridLayout,
  y: number,
  insetTop: number,
  contentTop: number,
  visible: number,
): {index: number; focalY: number} | null {
  const focalY = insetTop + visible / 2;
  for (
    let at = rowAt(layout, y + focalY - contentTop);
    at >= 0 && at < layout.rows.length;
    at += 1
  ) {
    const row = layout.rows[at]!;
    if (row.kind === 'photos') {
      return {index: row.start + Math.floor((row.count - 1) / 2), focalY};
    }
  }
  return null;
}

/** What a column commit keeps in place: the photo, where its row centres, the offset it began at, and whether fingers chose it (a pinch). */
type GridAnchor = {
  index: number | null;
  focalY: number;
  startOffset: number;
  followsFingers?: boolean;
};

const rowKey = (row: GridRow): string => row.key;
const rowHeight = (row: GridRow): number => row.height;
const rowType = (row: GridRow): string => row.kind;
/** The person's-photos grid's draw distance in viewports each way (recycled slots, so memory follows it, not the library). */
export const DEVICE_GRID_OVERSCAN = 3;
/** The generated grid's draw distance in viewports each way. */
export const SAMPLE_GRID_OVERSCAN = 2;
/**
 * Whether the grid's scroller stays an Animated.ScrollView (an undriven Animated identity style). An Animated.ScrollView's
 * ref follows its array and object props (React Native keys its animated node on them by identity), so every render of
 * the List's rows (each window tick while scrolling, a column change, a selection tap) detaches and re-attaches it, and
 * the screen's chrome scroll tracker restarts at the top. On Android that kept the drawn header from ever reaching its
 * scrolled state and expanded it at a mid-list column change, so Android uses a plain ScrollView (header held 20/20
 * mid-list changes, 0 blank frames in 36 Your photos changes). iOS draws its large title natively from the scroll view,
 * so the restarts do not show there, and the plain scroller left the rows unmounted for 9-10 frames after a column change
 * in 6 of 30 Your photos runs against 0 of 30 (iOS 26.2 simulator); it stays Animated until that is fixed. Read when the
 * grid mounts.
 */
export function keepsAnimatedScroller(os: string = Platform.OS): boolean {
  return os === 'ios';
}
/** A mounted scroll view (React Native 0.88's instance type). */
type ScrollHandle = React.ComponentRef<typeof ScrollView>;

/** The generated art's base colours: each tone's `color.background<Tone>` (PlaceholderArt's slot 0, its frame fill). */
const ART_BASE_TOKENS = [
  'backgroundBlue',
  'backgroundCyan',
  'backgroundGreen',
  'backgroundOrange',
  'backgroundPink',
  'backgroundPurple',
  'backgroundRed',
  'backgroundTeal',
  'backgroundYellow',
] as const;

/** A colour value known to be fully opaque: `#rgb`, `#rrggbb`, `#rgba`/`#rrggbbaa` with full alpha, or `rgb()`/`rgba(…, 1)`. Anything else (a platform colour, a name, a translucent value) is not. */
export function isOpaqueColor(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false;
  }
  const v = value.trim().toLowerCase();
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(v);
  if (hex) {
    const digits = hex[1]!;
    if (digits.length === 3 || digits.length === 6) {
      return true;
    }
    return digits.length === 4 ? digits[3] === 'f' : digits.slice(6) === 'ff';
  }
  if (/^rgb\(/.test(v)) {
    return true;
  }
  const rgba = /^rgba\(([^)]*)\)$/.exec(v);
  if (rgba) {
    const alpha = Number(rgba[1]!.split(',')[3]);
    return Number.isFinite(alpha) && alpha >= 1;
  }
  return false;
}

/**
 * The theme's generated art covers its square: every tone's base colour is opaque (PlaceholderArt fills its frame with
 * it, under a gradient that starts at it). Several themes give those tokens a low alpha (the page shows through the art),
 * so their generated cells keep the skeleton tile under it.
 */
export function isArtOpaque(a: ReturnType<typeof useAstryx>): boolean {
  const color = a.tokens.color as unknown as Record<string, unknown>;
  return ART_BASE_TOKENS.every(name => isOpaqueColor(color[name]));
}

const GridCell = React.memo(function GridCellView({
  photo,
  side,
  hero,
  isFavorite,
  selecting,
  isSelected,
  onPress,
  isArtOpaque: artOpaque,
  testID,
}: CellProps): React.JSX.Element {
  const a = useAstryx();
  const s = useGridStyles();
  const isBare = artOpaque && photo.assetId === undefined;
  const isLifted = useIsLifted(hero, photo.id);
  const setRef = useCallback(
    (node: ViewHandle | null) => {
      hero.register(photo.id, node);
    },
    [hero, photo.id],
  );
  const time = photoTime(photo);
  const date = time ? `${photoDay(photo)}, ${time}` : photoDay(photo);
  const label =
    photo.kind === 'video'
      ? formatMessage(STRINGS.videoAlt, {
          duration: formatDuration(photo.durationMs),
          date,
        })
      : formatMessage(STRINGS.photoAlt, {date});
  const mark = a.scaled(a.tokens.space.s3);
  const checkSide = a.scaled(a.tokens.space.s5);
  return (
    <View ref={setRef} collapsable={false} style={isLifted ? s.lifted : null}>
      <Pressable
        testID={testID}
        accessibilityRole={selecting ? 'checkbox' : 'imagebutton'}
        accessibilityLabel={
          isFavorite ? `${label}, ${STRINGS.favoriteMark}` : label
        }
        accessibilityState={selecting ? {checked: isSelected} : undefined}
        onPress={() => onPress(photo)}
        style={[
          s.cell,
          isBare ? null : s.cellTile,
          {width: side, height: side},
        ]}>
        <PhotoArt photo={photo} side={side} />
        {selecting && isSelected ? (
          <View style={s.dim} pointerEvents="none" />
        ) : null}
        {/* The heart stays while selecting (Favourite in the select toolbar shows on the cells); the length makes room for
            the check circle, bottom-trailing. */}
        {isFavorite || (!selecting && photo.kind === 'video') ? (
          <View
            style={s.badges}
            pointerEvents="none"
            testID={isFavorite ? `${testID}-favorite` : undefined}>
            {isFavorite ? (
              <Glyph
                icon="heartFill"
                size={mark}
                color={a.tokens.color.onDark}
              />
            ) : (
              <View />
            )}
            {!selecting && photo.kind === 'video' ? (
              <RNText
                style={s.duration}
                numberOfLines={1}
                allowFontScaling={false}>
                {formatDuration(photo.durationMs)}
              </RNText>
            ) : null}
          </View>
        ) : null}
        {selecting ? (
          <View
            style={[
              s.check,
              isSelected ? s.checkOn : null,
              {
                width: checkSide,
                height: checkSide,
                borderRadius: checkSide / 2,
              },
            ]}
            pointerEvents="none">
            {isSelected ? (
              <Glyph
                icon="check"
                size={checkSide * 0.7}
                color={a.tokens.color.onAccent}
              />
            ) : null}
          </View>
        ) : null}
      </Pressable>
    </View>
  );
});

export interface PhotoGridProps {
  photos: readonly Photo[];
  sectioned: boolean;
  columns: number;
  onColumnsChange: (columns: number) => void;
  selecting: boolean;
  selected: ReadonlySet<string>;
  onSelectedChange: (next: Set<string>) => void;
  onOpen: (photo: Photo, from: WindowRect | null) => void;
  /** The list's end is near: load the next page (the person's library pages; the generated one is whole). */
  onEndReached?: () => void;
  /** The cells are the person's photos (native thumbnails): a switch of source mounts a new scroller, which starts at its top. */
  nativeCells?: boolean;
  /**
   * A row above the first month (the List's header, scrolling with the photos), e.g. the Library's photos-access row. Its
   * measured height (plus the List's header gap) joins the content top, so the pinch anchor and touches stay exact.
   */
  notice?: React.ReactNode;
  testID: string;
}

export function PhotoGrid({
  photos,
  sectioned,
  columns,
  onColumnsChange,
  selecting,
  selected,
  onSelectedChange,
  onOpen,
  onEndReached,
  nativeCells = false,
  notice,
  testID,
}: PhotoGridProps): React.JSX.Element {
  const a = useAstryx();
  const s = useGridStyles();
  const {width} = useWindowDimensions();
  const {state, hero} = useGalleryStore();
  const scrollProps = useScreenScrollProps();
  const gap = a.tokens.size.borderWidth * 2;
  const layout = useMemo(
    () => gridLayout(photos, columns, width, gap, headerHeight(a), sectioned),
    [photos, columns, width, gap, a, sectioned],
  );
  const ids = useMemo(() => photos.map(photo => photo.id), [photos]);
  const artOpaque = useMemo(() => isArtOpaque(a), [a]);
  // The List's handle: its scrolls draw the target rows in the same render (a column change paints at the anchor at once).
  const list = useRef<ListHandle>(null);
  // The List's recycled scroller (its ScrollView, from scrollProps' ref).
  const recycled = useRef<ScrollHandle | null>(null);
  const scrollToOffset = useCallback((offset: number) => {
    list.current?.scrollToOffset({offset, animated: false});
  }, []);
  const frame = useRef<GridFrame>({x: 0, y: 0, width, height: 0});
  const scroll = useRef({y: 0, insetTop: 0, insetBottom: 0, contentTop: 0});
  // The list's top inset. iOS seats the page's scroll view under the bars by its adjusted inset, which the scroll event
  // does not carry (its contentInset is the list's own, 0 here): the screen's top inset stands in for it. Elsewhere the
  // bars are content padding, so the top is offset 0.
  // The screen's content padding above the rows (the bars on Android, drawn chrome on iOS): the rows' offsets start below
  // it, so page points and anchor offsets add it.
  // A notice row sits above the rows too: its measured height plus the List's header gap (core List: the header sits
  // `space.s2` above the rows), 0 until it lays out and with no notice.
  const [noticeHeight, setNoticeHeight] = useState(0);
  const hasNotice = notice !== undefined && notice !== null && notice !== false;
  const onNoticeLayout = useCallback(
    (event: LayoutChangeEvent) =>
      setNoticeHeight(event.nativeEvent.layout.height),
    [],
  );
  const contentTop =
    paddingTopOf(scrollProps.contentContainerStyle) +
    (hasNotice ? noticeHeight + a.tokens.space.s2 : 0);
  useLayoutEffect(() => {
    scroll.current.contentTop = contentTop;
  }, [contentTop]);
  // The content padding below the rows: part of the new content's end a column commit clamps to.
  const contentBottomRef = useRef(0);
  contentBottomRef.current = paddingBottomOf(scrollProps.contentContainerStyle);
  const screenInsets = useScreenInsets();
  const chromeTop = Platform.OS === 'ios' ? screenInsets.top : 0;
  const chromeTopRef = useRef(chromeTop);
  const ownTop = useRef(0);
  // The highest offset the list has come to rest at (iOS: its resting top under the bars, once it has rested there).
  const [restTracker] = useState(createRestTracker);
  const [scrollerScale] = useState(() =>
    keepsAnimatedScroller()
      ? {transform: [{scale: new Animated.Value(1)}]}
      : null,
  );
  // The live pinch's values the month headers read (iOS only: Android draws no live content scale).
  // Each pinch end moves to a fresh scale and `active` in the update that carries it (nextHeaderPinch), so the headers go
  // back to identity in the same mount as the content's held scale and the new layout; the view drives the fresh scale
  // from the next pinch's first frame.
  const [headerPinch, setHeaderPinch] = useState<HeaderPinch | null>(() =>
    Platform.OS === 'ios' ? createHeaderPinch() : null,
  );
  const headerPinchRef = useRef(headerPinch);
  headerPinchRef.current = headerPinch;
  const pinchValues = useMemo(
    () =>
      headerPinch
        ? {
            scale: headerPinch.scale,
            focalX: headerPinch.focalX,
            focalY: headerPinch.focalY,
          }
        : undefined,
    [headerPinch],
  );
  const headerGaps = useMemo(
    () => nextHeaderGaps(layout.rows, layout.total),
    [layout],
  );
  // The header the sticky header shows (the first one at or below the bar), kept as the list scrolls and its layout
  // changes; it changes only when another header reaches the bar, never during a pinch (the list holds still then).
  const [sticky, setSticky] = useState<StickyHeaderShape | null>(null);
  const stickyFor = useRef<(y: number, insetTop: number) => void>(() => {});
  stickyFor.current = (y: number, insetTop: number) => {
    if (!headerPinch) {
      return;
    }
    const top = y + insetTop - contentTop;
    const row = firstHeaderBelow(layout.rows, top, rowAt(layout, top));
    const next: StickyHeaderShape | null =
      row && row.kind === 'header'
        ? {
            key: row.key,
            title: row.title,
            contentY: contentTop + row.offset,
            nextGap: headerGaps.get(row.key) ?? 1e6,
            height: row.height,
          }
        : null;
    setSticky(previous =>
      previous?.key === next?.key &&
      previous?.contentY === next?.contentY &&
      previous?.nextGap === next?.nextGap &&
      previous?.title === next?.title
        ? previous
        : next,
    );
  };
  useLayoutEffect(() => {
    if (Platform.OS !== 'ios') {
      return;
    }
    chromeTopRef.current = chromeTop;
    scroll.current.insetTop = Math.max(ownTop.current, chromeTop);
    restTracker.reset();
  }, [chromeTop, restTracker]);
  // New content (a source switch, sections on or off) rests anew.
  useLayoutEffect(() => {
    restTracker.reset();
  }, [photos, sectioned, restTracker]);

  // Keep the item under the fingers in place across a column change, within the list's reach (a pinch at the top stays
  // at the top, so the first month header stays below the bars).
  const anchorFor = useCallback(
    (next: GridLayout, anchor: GridAnchor): number | null => {
      const row =
        anchor.index === null
          ? undefined
          : next.rows[next.rowOf[anchor.index] ?? -1];
      if (Platform.OS !== 'ios') {
        // The content is padded below the bars here, so the top is offset 0: centre the focal row within the new
        // content's reach. A pinch keeps its photo under the fingers wherever it began; a change with no fingers that
        // began at the top stays at the top (the first month header below the bars).
        const end = Math.max(
          0,
          scroll.current.contentTop +
            next.total +
            contentBottomRef.current -
            frame.current.height +
            scroll.current.insetBottom,
        );
        return row
          ? paddedAnchorOffset({
              rowOffset: scroll.current.contentTop + row.offset,
              rowHeight: row.height,
              focalY: anchor.focalY,
              top: -scroll.current.insetTop,
              startOffset: anchor.startOffset,
              end: frame.current.height > 0 ? end : undefined,
              followsFingers: anchor.followsFingers === true,
            })
          : null;
      }
      const restTop = iosRestTop({
        chromeTop: chromeTopRef.current,
        insetTop: scroll.current.insetTop,
        minSeen: restTracker.value,
        startOffset: anchor.startOffset,
      });
      return anchorOffset({
        rowOffset: row
          ? scroll.current.contentTop + row.offset
          : scroll.current.y + anchor.focalY,
        rowHeight: row?.height ?? 0,
        focalY: anchor.focalY,
        restTop,
        startOffset: anchor.startOffset,
        total: next.total,
        viewport: frame.current.height,
        insetBottom: scroll.current.insetBottom,
      });
    },
    [restTracker],
  );
  // The anchor of the commit in flight (a pinch's end), applied once the new layout is in (the layout effect).
  const pendingAnchor = useRef<GridAnchor | null>(null);
  // Where the pinch began, in the grid's own coordinates, and the list's offset then (the scroller holds still during it).
  const pinchStart = useRef<{x: number; y: number; offset: number} | null>(
    null,
  );
  // A pinch's column change and the touches that land while it renders: not taps. A finger that lands while the change
  // renders (a slow JavaScript thread) is handled either before that render (a discrete event runs first, against the
  // layout the fingers left) or after its commit, against a cell that now holds another photo than the one under the
  // finger when it landed. So the grid is settling until two frames after the commit that carries the change, by which
  // time the touches queued during the render have been handled; a touch sequence whose first finger landed while it
  // was settling is not a tap however late it lifts (useGridGestures' `isSettling`). The grid's own commit counter
  // moves in the same update as the change, so settling ends whatever the parent did with the new count.
  const awaitingCommit = useRef(false);
  const [pinchCommits, setPinchCommits] = useState(0);
  useLayoutEffect(() => {
    if (!awaitingCommit.current) {
      return undefined;
    }
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        awaitingCommit.current = false;
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [pinchCommits]);
  const onPinchBegin = useCallback((event: PinchScaleBeginEvent) => {
    pinchStart.current = {
      x: event.focalX,
      y: event.focalY,
      offset: scroll.current.y,
    };
    // Values only (no render): the headers' transforms read them natively from the next frame.
    const pinch = headerPinchRef.current;
    if (pinch) {
      beginHeaderPinch(pinch, {
        focalX: event.focalX,
        focalY: event.focalY,
        scrollY: scroll.current.y,
        barBottom: scroll.current.insetTop,
      });
    }
  }, []);
  // The pinch's one end: the new column count, with the photo under the fingers when the pinch began kept where the
  // scaled grid shows it as the fingers lift (its row centred there in the new layout).
  const onPinchEnd = useCallback(
    (end: PinchScaleEndEvent) => {
      const start = pinchStart.current;
      pinchStart.current = null;
      // The content's held scale goes back to 1 with this end's commit (a kept count and a cancel included): so do the
      // headers, in that same commit.
      setHeaderPinch(pinch => (pinch ? nextHeaderPinch(pinch) : pinch));
      const next = columnsAfterPinch(columns, end);
      if (next === columns) {
        return;
      }
      const begin = start ?? {
        x: end.focalX,
        y: end.focalY,
        offset: scroll.current.y,
      };
      pendingAnchor.current = pinchAnchor(
        layout,
        begin,
        end,
        scroll.current,
        a.isRTL,
        width,
      );
      awaitingCommit.current = true;
      setPinchCommits(count => count + 1);
      onColumnsChange(next);
    },
    [columns, layout, a.isRTL, width, onColumnsChange],
  );
  // The layout the grid last drew: a column change with no fingers (the thumbnail-size menu, an accessibility action)
  // keeps the photo at the middle of the visible grid in place, read from the layout it leaves.
  const shown = useRef(layout);
  useLayoutEffect(() => {
    const previous = shown.current;
    shown.current = layout;
    let anchor = pendingAnchor.current;
    pendingAnchor.current = null;
    if (
      !anchor &&
      previous.columns !== layout.columns &&
      previous.rowOf.length === layout.rowOf.length
    ) {
      const {y, insetTop, insetBottom, contentTop: top} = scroll.current;
      const middle = middleAnchor(
        previous,
        y,
        insetTop,
        top,
        Math.max(0, frame.current.height - insetTop - insetBottom),
      );
      if (middle) {
        anchor = {...middle, startOffset: y};
      }
    }
    const offset = anchor ? anchorFor(layout, anchor) : null;
    if (offset === null) {
      return;
    }
    // The List's handle draws the rows at the offset in this commit and clamps it to the new content's end.
    scrollToOffset(offset);
    scroll.current.y = offset;
    restTracker.reset();
  }, [layout, scrollToOffset, restTracker, anchorFor]);
  // A new layout (columns, content, sections) moves the headers: find the sticky one again.
  useLayoutEffect(() => {
    stickyFor.current(scroll.current.y, scroll.current.insetTop);
  }, [layout, contentTop]);

  const scrollTo = scrollToOffset;
  const isSettling = useCallback(() => awaitingCommit.current, []);
  const gestures = useGridGestures({
    layout,
    ids,
    width,
    isRTL: a.isRTL,
    slop: a.tokens.space.s2,
    edge: a.tokens.space.s12,
    autoStep: a.tokens.space.s3,
    selecting,
    selected,
    onSelectedChange,
    frame,
    scroll,
    scrollTo,
    isSettling,
  });

  // The viewer asks for an item to be on screen before it shrinks back to it.
  useEffect(() => {
    const reveal = (id: string) => {
      const index = ids.indexOf(id);
      const row = layout.rows[layout.rowOf[index] ?? -1];
      if (!row) {
        return;
      }
      const top = scroll.current.y + scroll.current.insetTop;
      const bottom =
        scroll.current.y + frame.current.height - scroll.current.insetBottom;
      if (row.offset >= top && row.offset + row.height <= bottom) {
        return;
      }
      const visible =
        frame.current.height -
        scroll.current.insetTop -
        scroll.current.insetBottom;
      const offset = Math.max(
        -scroll.current.insetTop,
        row.offset + row.height / 2 - scroll.current.insetTop - visible / 2,
      );
      scrollToOffset(offset);
      scroll.current.y = offset;
    };
    hero.setRevealer(reveal);
    return () => hero.setRevealer(null);
  }, [hero, ids, layout, scrollToOffset]);

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const {contentOffset, contentInset} = event.nativeEvent;
      ownTop.current = contentInset?.top ?? 0;
      scroll.current = {
        y: contentOffset.y,
        insetTop:
          Platform.OS === 'ios'
            ? Math.max(contentInset?.top ?? 0, chromeTopRef.current)
            : (contentInset?.top ?? 0),
        insetBottom: contentInset?.bottom ?? 0,
        contentTop: scroll.current.contentTop,
      };
      stickyFor.current(scroll.current.y, scroll.current.insetTop);
    },
    [],
  );
  // The scroll event is throttled, so its last position before the list stops can be dropped (a bounce back from a pull
  // ends between two events): the end of a drag and the end of a glide or bounce carry the final position.
  const onDragEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      (
        scrollProps as {
          onScrollEndDrag?: (
            e: NativeSyntheticEvent<NativeScrollEvent>,
          ) => void;
        }
      ).onScrollEndDrag?.(event);
      onScroll(event);
    },
    [scrollProps, onScroll],
  );
  // A glide or a bounce back from a pull came to rest: a resting offset.
  const onRest = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      (
        scrollProps as {
          onMomentumScrollEnd?: (
            e: NativeSyntheticEvent<NativeScrollEvent>,
          ) => void;
        }
      ).onMomentumScrollEnd?.(event);
      onScroll(event);
      restTracker.rest(event.nativeEvent.contentOffset.y);
    },
    [scrollProps, onScroll, restTracker],
  );
  // The list's frame in the window, the base the touches' page coordinates are read against, measured on the view that
  // laid out (the event's own target; the refs are the fallback).
  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const target = event.currentTarget as unknown as
        ViewHandle | null | undefined;
      const native =
        target && typeof target.measureInWindow === 'function'
          ? target
          : (recycled.current as unknown as ViewHandle | null);
      native?.measureInWindow((x, y, w, h) => {
        frame.current = {x, y, width: w || width, height: h};
      });
    },
    [width],
  );

  const isNotATap = gestures.isNotATap;
  const onPressCell = useCallback(
    (photo: Photo) => {
      // Two fingers were down (a pinch too small to begin), the finger landed while a pinch's new columns rendered, or
      // they have not drawn yet: not a tap.
      if (isNotATap() || awaitingCommit.current) {
        return;
      }
      if (selecting) {
        const next = new Set(selected);
        if (next.has(photo.id)) {
          next.delete(photo.id);
        } else {
          next.add(photo.id);
        }
        onSelectedChange(next);
        return;
      }
      hero.measure(photo.id).then(rect => onOpen(photo, rect));
    },
    [selecting, selected, onSelectedChange, onOpen, hero, isNotATap],
  );

  const renderItem = useCallback(
    ({item}: {item: GridRow}) => {
      if (item.kind === 'header') {
        return (
          <HeaderRow
            title={item.title}
            height={item.height}
            pinch={headerPinch}
          />
        );
      }
      const cells: React.JSX.Element[] = [];
      for (let k = 0; k < item.count; k++) {
        const photo = photos[item.start + k]!;
        cells.push(
          // Keyed by column, not photo: a column change updates the cells in place, so the views under the fingers stay
          // mounted (a pinch that spreads and comes back keeps receiving its moves) and nothing is created again.
          <View
            key={k}
            style={k < layout.columns - 1 ? {marginEnd: layout.gap} : null}>
            <GridCell
              photo={photo}
              side={layout.cell}
              hero={hero}
              isFavorite={state.favorites[photo.id] === true}
              selecting={selecting}
              isSelected={selected.has(photo.id)}
              onPress={onPressCell}
              isArtOpaque={artOpaque}
              testID={`gallery-cell-${photo.id}`}
            />
          </View>,
        );
      }
      return (
        <View style={[s.row, {height: item.height, paddingBottom: layout.gap}]}>
          {cells}
        </View>
      );
    },
    [
      s,
      photos,
      layout,
      hero,
      state.favorites,
      selecting,
      selected,
      onPressCell,
      artOpaque,
      headerPinch,
    ],
  );

  const renderRow = useCallback(
    (row: GridRow) => renderItem({item: row}),
    [renderItem],
  );
  const rowsExtra = useMemo(
    () => [state.favorites, selecting, selected],
    [state.favorites, selecting, selected],
  );

  const onAccessibilityAction = useCallback(
    (event: {nativeEvent: {actionName: string}}) => {
      const next = columnsForAction(columns, event.nativeEvent.actionName);
      if (next !== null && next !== columns) {
        onColumnsChange(next);
      }
    },
    [columns, onColumnsChange],
  );

  // Stable across renders: a new ref callback would detach and re-attach the scroll view on every render (a selection
  // tap, a favourite, a pinch), and each re-attach resets the screen's chrome scroll to "at top".
  const passthrough = useScrollPassthrough(
    scrollProps,
    recycled,
    onLayout,
    onScroll,
  );

  const accessibilityActions = [
    ...(columns > COLUMN_STOPS[0]!
      ? [{name: 'larger', label: STRINGS.largerThumbs}]
      : []),
    ...(columns < COLUMN_STOPS[COLUMN_STOPS.length - 1]!
      ? [{name: 'smaller', label: STRINGS.smallerThumbs}]
      : []),
  ];

  // The library's List in data mode, its recycling engine drawing only the visible rows plus a fixed lead each way, each
  // row a recycled slot (memory follows the screen, not the library). Every row's height is known (`gridLayout`), so
  // nothing is measured and a month header never sits at a photo row's pitch; headers and photo rows recycle only within
  // their kind. The List's scroller is the page's first native view (scrollProps), so the large title still collapses.
  // One scroller per source: a switch mounts a new one, which starts at its top. PinchScaleView wraps it and adds no
  // scroll view (the lookup above still finds the List's).
  return (
    <PinchScaleView
      style={s.fill}
      values={pinchValues}
      onPinchBegin={onPinchBegin}
      onPinchEnd={onPinchEnd}>
      <List
        key={nativeCells ? 'device' : 'sample'}
        ref={list}
        id={testID}
        data={layout.rows as GridRow[]}
        keyOf={rowKey}
        renderItem={renderRow}
        extraData={rowsExtra}
        itemHeight={rowHeight}
        itemType={rowType}
        header={
          hasNotice ? (
            <View onLayout={onNoticeLayout}>{notice}</View>
          ) : undefined
        }
        // A fixed draw distance (viewports each way), so a fast fling into rows not drawn yet stays ahead of the window
        // ticks (the adaptive lead left whole empty pages mid-fling on iOS at 6,000 pt/s, and on Android's generated grid).
        // The generated grid's cells draw at once, so two screens each way keep its flings drawn for less memory.
        overscan={nativeCells ? DEVICE_GRID_OVERSCAN : SAMPLE_GRID_OVERSCAN}
        hasRowReuse
        onEndReached={onEndReached}
        scrollProps={{
          ...passthrough.rest,
          ...gestures.handlers,
          ref: passthrough.ref,
          onLayout: passthrough.onLayout,
          onScroll: passthrough.onScroll,
          onScrollEndDrag: onDragEnd,
          onMomentumScrollEnd: onRest,
          // Android: a plain style, so the List's scroller is a plain ScrollView whose ref stays the List's stable
          // callback. iOS keeps an undriven Animated style (an Animated.ScrollView); see keepsAnimatedScroller.
          // The Animated value never moves (PinchScaleView scales the content while pinching).
          style: scrollerScale ? [s.fill, scrollerScale] : s.fill,
          scrollEventThrottle: 16,
          automaticallyAdjustKeyboardInsets: false,
          accessibilityLabel: STRINGS.photoGrid,
          accessibilityHint: selecting
            ? STRINGS.selectHint
            : STRINGS.photoGridHint,
          accessibilityActions,
          onAccessibilityAction,
        }}
      />
      {headerPinch ? (
        <StickyHeader pinch={headerPinch} header={sticky} />
      ) : null}
    </PinchScaleView>
  );
}
