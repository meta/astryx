// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * HeaderSearchField — the stack header's search under `render="system"`: the library's SearchField (Astryx's design)
 * drawn by the router in a row under the native bar, in place of a native search controller's bar. The native bar
 * keeps what is not paint: the title and its large-title collapse, Back, the bar items, the scroll edge, keyboard
 * avoidance. The screen receives no search option.
 *
 * Position. The row sits at the host-reported bar inset at rest (status bar plus the expanded bar); its motion is
 * scroll-linked on the native driver through the screen's keyed chrome scroll source (`useChromeScroll({key})`, fed by
 * ScreenScroll / useScreenScrollProps). The travel from rest is the content offset plus the resting adjusted inset
 * (iOS content scrolls under the bars with `contentInsetAdjustmentBehavior="automatic"`, so the offset at rest is minus
 * that inset; the field's own row is the content's top padding, not part of it). Over the large title's collapse
 * the row follows the bar's bottom edge (UIKit moves it by the title row); with `hideWhenScrolling` it then shrinks
 * from its top edge as UIKit's search bar does (its bottom edge keeping with the content's top, its contents fading over
 * the first half), and comes back at the top; without it the row stays below the bar. A pull past the top moves it down
 * with the content and the stretching large title (UISearchController's bar is part of the navigation bar). Under Reduce
 * Motion the hide is a swap at the midpoint. A focused field never hides: focus collapses the large title (the content
 * scrolls to the inline bar) and holds the row whole at the inline bar's edge while editing; a focus at rest returns to
 * the top on blur. Known, where a drawn row cannot match UISearchController: UIKit hides the field before the title
 * collapses (the native bar collapses its large title from the scroll offset, so here the title goes first), and on
 * focus it hides the whole bar (the field moves under the status bar). Without a feeding
 * scroll view nothing can follow: the row stays at the bar's inset as the host reports it (one development warning).
 * Both platforms' screens report the bar's live bottom edge (`onBarEdge`, chrome/barEdge): iOS UIKit's collapse and snap,
 * Android the app bar's own collapse (its translation, which is not the 52 dp the arithmetic assumes); the row then sits
 * on that edge. On Android the bar stays while editing: focus moves nothing (from rest or from a collapsed list), and the
 * row keeps to the edge with Back and the bar items visible.
 *
 * Inset. The row's measured height (seeded with the AppHeader's search row, so the content relayouts at most once at large
 * text sizes) reaches `useScreenInsets()` (reported drawn chrome) and ScreenScroll's top padding (`useHeaderSearchInset`),
 * so content starts under it as it does under the bar. Padding, not a content inset: UIKit seats the scroll view's first
 * offset from the adjusted inset, and a top inset applied around that moment left the first frame overscrolled by the
 * row (the large title stretched and clipped). So the screen's sticky section headers pin under the row (it publishes
 * the band it covers below the bar's edge: chrome/stickyScroll.tsx). On a pull the row moves down with the content, so
 * the spinner stays clear of it on iOS (UIKit draws it above the large title); on Android it is offset by the row's
 * height (useScreenScrollProps).
 *
 * Field. SearchField with the options' placeholder (also its spoken name; "Search" when none), `text` (applied to the
 * field whenever it changes — a clear or a fill from JavaScript; typing is the field's own and reports through
 * `onChangeText`), `autoCapitalize`, `cancelButtonText`, `autoFocus`, and the events `onChangeText`, `onFocus`,
 * `onBlur`, `onCancelButtonPress`, `onSearchButtonPress`. `obscureBackground` (default true, React Navigation's) dims
 * the content below while editing (a tap cancels). Every `placement` draws this row in this release (`integrated` is
 * said once in development).
 */
import React from 'react';
import {Animated, StyleSheet, View, useWindowDimensions} from 'react-native';
import type {ColorValue, LayoutChangeEvent} from 'react-native';
import type {InputHandle} from '../../contract/base';
import {SEARCH_ROW, SOFT_EDGE_ALPHA} from '../../AppHeader/AppHeader.styles';
import {DRAWN_EDGE_FADE} from '../../AppHeader/internal/edge';
import {translucentFill} from '../../platform/capabilities/MaterialSurface.styles';
import {useStrings} from '../../i18n/strings';
import {HeaderSearchScrim} from '../../AppHeader/internal/searchScrim';
import {useScrollEdge} from '../../platform/capabilities/glassEngine';
import {useChromeScroll} from '../../platform/chromeScroll';
import {isIOS} from '../../platform/constants';
import {useMotion} from '../../platform/useMotion';
import {SearchBox} from '../../SearchField/internal/SearchBox';
import {createStyles} from '../../styles/createStyles';
import {useAstryx} from '../../theme/useAstryx';
import {useBarEdge} from '../chrome/barEdge';
import {setSearchActive} from '../chrome/searchActive';
import {setSearchRowInset} from '../chrome/searchRowInset';
import {useWindowInsetsSnapshot} from '../../platform/insets';
import {useComponentRevision} from '../../platform/capabilities/useComponentRevision';
import {useScrollTargetFed} from '../chrome/scrollTarget';
import {
  StickyScrollContext,
  stickyBaseNode,
  useRestTop,
} from '../chrome/stickyScroll';
import type {StickyScroll} from '../chrome/stickyScroll';
import {useReportChromeInset, useScreenBaseInsets} from '../core/insets';
import {RootContext} from '../core/contexts';
import {isNavigatorState, isRouteFocused} from '../router/tree';
import {useBackHandler} from '../../platform/backRegistry';
import {SearchFieldBackOwnedContext} from '../../SearchField/internal/back';
import {CoreSizeScope} from '../../internal/mobileSizing';
import type {SearchBarOptions} from './options';
import {meetsRevision} from '../../../platform/src/revisionEpoch';

/** The row's height ScreenScroll clears at the top (0: no header search field). */
const HeaderSearchInsetContext = React.createContext(0);
HeaderSearchInsetContext.displayName = 'AstryxHeaderSearchInsetContext';

/** The header search field's row height over this screen's content (0 when the screen has none). */
export function useHeaderSearchInset(): number {
  return React.useContext(HeaderSearchInsetContext);
}

/**
 * The large title's row: UIKit's bar is this much taller with the title expanded (measured on the iOS 26.2 simulator; the
 * same figure the native screen uses), so the row follows the bar's edge over this much travel before it hides.
 */
export const LARGE_TITLE_TRAVEL = 52;

/**
 * Motion of the row for a travel from rest (pure: tested without a renderer). Values in pt; `collapsed` is the a11y side.
 * A pull past the top (negative travel) moves the row down with the content and the stretching large title, as
 * UISearchController's bar moves with the navigation bar.
 */
export function headerSearchMotion(
  travel: number,
  largeTravel: number,
  rowHeight: number,
  hides: boolean,
): {shift: number; scale: number; opacity: number; collapsed: boolean} {
  const follow = travel < 0 ? travel : Math.min(travel, largeTravel);
  if (!hides) {
    return {shift: 0 - follow, scale: 1, opacity: 1, collapsed: false};
  }
  // The hide is UISearchController's shrink: the field flattens from its top edge (scaled about its centre, so the
  // centre moves up by half the height lost) while its contents fade over the first SHRINK_FADE of it; its bottom edge
  // tracks the content's top, which moves up by the same travel.
  const hide = Math.min(Math.max(travel - largeTravel, 0), rowHeight);
  const scale = rowHeight > 0 ? 1 - hide / rowHeight : 1;
  const fade =
    rowHeight > 0 ? Math.min(hide / (rowHeight * SHRINK_FADE), 1) : 0;
  return {
    shift: 0 - (follow + hide / 2),
    scale,
    opacity: 1 - fade,
    collapsed: hide >= rowHeight / 2,
  };
}

/** The share of the shrink over which the field's contents fade (UIKit's placeholder and glyph go before the capsule). */
export const SHRINK_FADE = 0.5;

/** The smallest scale the shrink reaches (a zero scale is a singular transform on iOS). */
const SHRINK_MIN = 0.01;
/** How far below the row the drawn soft edge keeps fading (native Files' bar search field: about 40 pt past the field). */
export const SOFT_TAIL = 36;
/** The tail's slices (a stepped gradient: no gradient view in the library), 4 pt each. */
const SOFT_TAIL_STEPS = 9;
/** How long an r7 screen's row waits for its first bar edge before it falls back to the offset arithmetic. */
export const EDGE_WAIT_MS = 1500;

/**
 * The band the row covers below the bar's edge for a travel from rest (pure; what the sticky headers pin under): its
 * height while it shows, less what has risen under the bar while hiding; under Reduce Motion it swaps just past the
 * midpoint of the hide, as its opacity does (the accessibility side flips at the midpoint itself: a 0.01 pt difference
 * nobody can see). Pinned (`hides` false) or editing: its height.
 */
export function headerSearchPin(
  travel: number,
  largeTravel: number,
  rowHeight: number,
  hides: boolean,
  reduced: boolean,
  editing: boolean,
): number {
  if (!hides || editing) {
    return rowHeight;
  }
  if (reduced) {
    return travel > largeTravel + Math.max(1, rowHeight) / 2 ? 0 : rowHeight;
  }
  return rowHeight - Math.min(Math.max(travel - largeTravel, 0), rowHeight);
}

const useStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    row: {
      position: 'absolute',
      left: 0,
      right: 0,
      paddingHorizontal: space.s4,
      paddingTop: space.s1,
      paddingBottom: space.s1,
      justifyContent: 'center',
    },
    // The band spans the row and its side gutters, out to the screen's edges (the row's padding is inside it).
    band: {
      position: 'absolute',
      top: -space.s1,
      bottom: -space.s1,
      left: -space.s4,
      right: -space.s4,
    },
    // Under the row, its full width.
    tail: {position: 'absolute', top: '100%', left: 0, right: 0},
    rowBacking: {position: 'absolute', top: 0, bottom: 0, left: 0, right: 0},
    // From the row's bottom edge up past the window's top: behind the field, the row's own padding and the status bar
    // (see the search-active band below).
    statusBand: {position: 'absolute', bottom: 0, left: 0, right: 0},
  };
});

const warned = new Set<string>();
function warnOnce(key: string, message: string): void {
  if (!__DEV__ || warned.has(key)) {
    return;
  }
  warned.add(key);
  console.warn(message);
}

/** Test seam: let the development warnings speak again. */
export function resetHeaderSearchWarnings(): void {
  warned.clear();
}

/** Development: a drawn stack's screen asked for a header search but draws no `header` (nothing shows it). */
export function warnDrawnSearchWithoutHeader(routeName: string): void {
  warnOnce(
    `drawn:${routeName}`,
    `Navigation: "${routeName}" sets headerSearchBarOptions under render="drawn" but has no \`header\`: a drawn stack shows the search through its header (AppHeader's \`search\`), so nothing is shown. Give the screen a header, or use render="system".`,
  );
}

export type HeaderSearchProps = {
  /** The screen's `headerSearchBarOptions`; undefined renders the children alone. */
  options: SearchBarOptions | undefined;
  routeKey: string;
  /** The screen shows a large title (its bar collapses by LARGE_TITLE_TRAVEL as the content scrolls). */
  hasLargeTitle: boolean;
  /** The screen's page fill (its `contentStyle` background), for the band above the row while search is active. */
  pageColor?: ColorValue | undefined;
  /** The screen's content, which the row covers at the top. */
  children: React.ReactNode;
};

/** Whether two colours are the same paint (hex case and the short forms aside); anything not a plain colour string: no. */
function samePaint(
  x: ColorValue | undefined,
  y: ColorValue | undefined,
): boolean {
  if (typeof x !== 'string' || typeof y !== 'string') {
    return false;
  }
  const norm = (c: string) => {
    const v = c.trim().toLowerCase();
    return /^#[0-9a-f]{3}$/.test(v)
      ? `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`
      : /^#[0-9a-f]{6}ff$/.test(v)
        ? v.slice(0, 7)
        : v;
  };
  return norm(x) === norm(y);
}

/** Wraps a system-rendered screen's content with its header search field (none without options). */
export function HeaderSearch({
  options,
  routeKey,
  hasLargeTitle,
  pageColor,
  children,
}: HeaderSearchProps): React.JSX.Element {
  if (options === undefined) {
    return <>{children}</>;
  }
  return (
    <HeaderSearchField
      options={options}
      routeKey={routeKey}
      hasLargeTitle={hasLargeTitle}
      pageColor={pageColor}>
      {children}
    </HeaderSearchField>
  );
}

/** Whether the route is focused in its navigation tree (true outside a NavigationRoot). */
function useRouteFocused(routeKey: string): boolean {
  const root = React.useContext(RootContext);
  const store = root?.store;
  const subscribe = React.useCallback(
    (listener: () => void) => (store ? store.subscribe(listener) : () => {}),
    [store],
  );
  const read = () => {
    if (!store) {
      return true;
    }
    const tree = store.getTree();
    return isNavigatorState(tree) ? isRouteFocused(tree, routeKey) : false;
  };
  return React.useSyncExternalStore(subscribe, read, read);
}

function HeaderSearchField({
  options,
  routeKey,
  hasLargeTitle,
  pageColor,
  children,
}: HeaderSearchProps & {options: SearchBarOptions}): React.JSX.Element {
  const s = useStyles();
  const a = useAstryx();
  const strings = useStrings();
  const motion = useMotion();
  const ios = isIOS();
  const base = useScreenBaseInsets();
  const {width} = useWindowDimensions();
  const fed = useScrollTargetFed(routeKey);
  const barEdge = useBarEdge(routeKey);
  const scroll = useChromeScroll({key: routeKey});
  const hides = options.hideWhenScrolling === true;
  const largeTravel = hasLargeTitle ? LARGE_TITLE_TRAVEL : 0;

  if (
    options.placement === 'integrated' ||
    options.placement === 'integratedButton'
  ) {
    warnOnce(
      'integrated',
      "Navigation: headerSearchBarOptions.placement 'integrated' is drawn as the row under the title in this release (the bar's own search circle is not drawn yet); 'stacked' says the same without this note.",
    );
  }

  // The row's height: the AppHeader's search row until measured (scaled with the text size, so the content inset starts
  // near its final value: a scroll view keeps its offset when the inset changes), then what the field needs.
  const [height, setHeight] = React.useState(() =>
    Math.round(SEARCH_ROW * Math.max(1, a.textScale)),
  );
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.height);
    if (next > 0) {
      setHeight(previous => (previous === next ? previous : next));
    }
  }, []);
  const stackRevision = useComponentRevision('AstryxStackScreen');
  // Revision 10 (iOS): the native screen makes room for the row in its own top safe area (searchRowInset), so UIKit's
  // scroll edge covers bar and row and the reported top inset already includes the row: no chrome report, no padding.
  const nativeRowInset = ios && meetsRevision(stackRevision, 10);
  useReportChromeInset('top', nativeRowInset ? 0 : height);
  React.useEffect(() => {
    setSearchRowInset(routeKey, nativeRowInset ? height : 0);
    return () => setSearchRowInset(routeKey, 0);
  }, [routeKey, nativeRowInset, height]);

  // The bar's inset at rest: the largest the host reported since the width or the title mode last changed (the expanded
  // large title; a collapsed report is smaller). Unfed, the latest report places the row (it cannot follow the edge).
  const restTop = useRestTop(base.top, width, hasLargeTitle);
  // The bar's own resting bottom: with the native row inset the reported top includes the row.
  const rowInNative = nativeRowInset ? height : 0;
  const barRestTop = restTop - rowInNative;
  const top = fed ? barRestTop : base.top - rowInNative;
  // Anchored (below), the row's position is the reported edge itself: its style top is 0.

  // The travel from rest on the native driver: the offset plus the resting adjusted inset (iOS), once the source has
  // delivered an offset (before that the value is 0, which would read as a travel of the whole inset).
  const scrollY = scroll.scrollY;
  const [restOffset] = React.useState(() => new Animated.Value(0));
  const [armed, setArmed] = React.useState(false);
  const travel = React.useMemo(
    () => Animated.add(scrollY, restOffset),
    [scrollY, restOffset],
  );
  // At rest the offset is minus the adjusted inset, which is the host's top alone (the row is the content's padding, not
  // part of the inset: ScreenScroll), so the travel from rest is the offset plus restTop.
  const restValue = armed && fed ? (ios ? restTop : 0) : 0;
  React.useEffect(() => {
    restOffset.setValue(restValue);
  }, [restOffset, restValue]);
  // Editing (the field has focus): the row holds its resting place and never hides (UISearchController's active rule).
  const [editing, setEditing] = React.useState(false);
  const editingRef = React.useRef(false);
  editingRef.current = editing;
  // The hidden side (touches and the accessibility tree) flips at the midpoint of the hide; the arming happens at the
  // first offset. JavaScript hears the offset only for these crossings (the AppHeader's pattern); the motion stays native.
  const [collapsed, setCollapsed] = React.useState(false);
  const side = React.useRef(false);
  const armedRef = React.useRef(false);
  const rowHeight = React.useRef(height);
  rowHeight.current = height;
  const restRef = React.useRef(restValue);
  restRef.current = restValue;
  /** The last travel from rest JavaScript heard (for the reveal on focus). */
  const lastTravel = React.useRef(0);
  React.useEffect(() => {
    if (!fed) {
      return undefined;
    }
    const listener = scrollY.addListener(({value}) => {
      if (!armedRef.current && value !== 0) {
        armedRef.current = true;
        setArmed(true);
      }
      lastTravel.current = value + restRef.current;
      if (!hides || editingRef.current) {
        return;
      }
      const next = headerSearchMotion(
        lastTravel.current,
        largeTravel,
        rowHeight.current,
        true,
      ).collapsed;
      if (next !== side.current) {
        side.current = next;
        setCollapsed(next);
      }
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY, fed, hides, largeTravel]);
  React.useEffect(() => {
    if (!fed) {
      // Nothing feeds the source: the row is placed by the inset report and is never hidden.
      armedRef.current = false;
      setArmed(false);
      side.current = false;
      setCollapsed(false);
      if (hides) {
        const timer = setTimeout(
          () =>
            warnOnce(
              `unfed:${routeKey}`,
              "Navigation: the header search field cannot follow the screen's scroll: no scroll view feeds its scroll target. Make the screen's main scroll view a ScreenScroll (or spread useScreenScrollProps() on it); until then the field stays below the bar.",
            ),
          1000,
        );
        return () => clearTimeout(timer);
      }
    }
    return undefined;
  }, [fed, hides, routeKey]);

  // Scroll-linked values (native driver): the row follows the bar's edge over the large title, then shrinks
  // (headerSearchMotion); under Reduce Motion the hide swaps at its midpoint instead of shrinking. While editing the row
  // sits at the collapsed bar's edge (the focus collapsed the large title), whole.
  type Value = number | Animated.AnimatedInterpolation<number>;
  // Anchoring: once the native screen reports its bar's live bottom edge (onBarEdge, per frame on the UI thread,
  // UIKit's large-title snap included), the row sits ON it (`follow` = edge − the row's resting top) and its hide is the
  // travel PAST the bar's own collapse (`past` = travel − (restTop − edge)); UIKit holds the large title expanded for
  // part of the scroll and then snaps it, which no arithmetic on the offset can follow. Before the first report (an older
  // binary, a simulation) the offset arithmetic: the bar's edge assumed to move 1:1 over the large title's 52 pt.
  // The edge places the row whether or not anything scrolls yet (a list mounted after a fetch feeds the scroll target
  // late); only the hide needs the travel, and an unfed travel is 0, so nothing hides.
  const anchored = barEdge !== null;
  // A binary that reports the bar's edge (stack screen revision 7+) places the row only from the route's first valid
  // edge: until then the row is not shown at all (a cold launch can lay the screen out before its bar, and a row placed
  // from that frame sat over the status bar). Older binaries keep the offset arithmetic, shown at once.
  const [edgeOverdue, setEdgeOverdue] = React.useState(false);
  const awaitsEdge =
    ios && meetsRevision(stackRevision, 7) && barEdge === null && !edgeOverdue;
  // A safety net: an r7 screen that never reports its edge (a host path that does not send one) must not lose its search
  // field; after EDGE_WAIT_MS the row falls back to the offset arithmetic, with a development warning.
  React.useEffect(() => {
    if (!awaitsEdge) {
      return undefined;
    }
    const timer = setTimeout(() => {
      if (__DEV__) {
        console.warn(
          `Navigation: route "${routeKey}" has a header search row but its screen reported no bar edge within ${EDGE_WAIT_MS} ms; the row is placed from the screen's insets instead.`,
        );
      }
      setEdgeOverdue(true);
    }, EDGE_WAIT_MS);
    return () => clearTimeout(timer);
  }, [awaitsEdge, routeKey]);
  // The window's top inset (the status bar): with the bar hidden (search active) the edge reads 0 and the row stops here.
  const safeTop = useWindowInsetsSnapshot().insets.top;
  const {follow, past} = React.useMemo((): {
    follow: Value;
    past: Animated.AnimatedInterpolation<number>;
  } => {
    if (anchored) {
      const edge = barEdge!.interpolate({
        inputRange: [safeTop, safeTop + 1],
        outputRange: [safeTop, safeTop + 1],
        extrapolateLeft: 'clamp',
        extrapolateRight: 'extend',
      });
      // The row is placed at the edge itself (its style top is 0 while anchored), so a resting top the host has not reported
      // yet (a fresh launch) cannot offset it; only the hide reads the collapse so far (restTop − edge).
      return {
        follow: edge,
        past: Animated.add(travel, Animated.subtract(edge, barRestTop)),
      };
    }
    // A pull past the top (negative travel) moves the row down with the content and the stretching large title.
    return {
      follow: travel.interpolate({
        inputRange: [0, Math.max(1, largeTravel)],
        outputRange: [0, -largeTravel],
        extrapolateLeft: 'extend',
        extrapolateRight: 'clamp',
      }),
      past: travel.interpolate({
        inputRange: [largeTravel, largeTravel + 1],
        outputRange: [0, 1],
        extrapolateLeft: 'clamp',
        extrapolateRight: 'extend',
      }),
    };
  }, [anchored, barEdge, barRestTop, travel, largeTravel, safeTop]);
  const {shift, scale, opacity} = React.useMemo((): {
    shift: Value;
    scale: Value;
    opacity: Value;
  } => {
    if (editing) {
      return {shift: anchored ? follow : -largeTravel, scale: 1, opacity: 1};
    }
    if (!hides) {
      return {shift: follow, scale: 1, opacity: 1};
    }
    const end = Math.max(1, height);
    const mid = end / 2;
    if (motion.reduced) {
      return {
        shift: follow,
        scale: 1,
        opacity: past.interpolate({
          inputRange: [0, mid, mid + 0.01, end],
          outputRange: [1, 1, 0, 0],
          extrapolate: 'clamp',
        }),
      };
    }
    const lift = past.interpolate({
      inputRange: [0, end],
      outputRange: [0, -height / 2],
      extrapolate: 'clamp',
    });
    return {
      shift: Animated.add(follow, lift),
      scale: past.interpolate({
        inputRange: [0, end],
        outputRange: [1, SHRINK_MIN],
        extrapolate: 'clamp',
      }),
      opacity: past.interpolate({
        inputRange: [0, end * SHRINK_FADE],
        outputRange: [1, 0],
        extrapolate: 'clamp',
      }),
    };
  }, [
    follow,
    past,
    anchored,
    largeTravel,
    hides,
    height,
    motion.reduced,
    editing,
  ]);

  // Where the screen's sticky section headers pin (stickyScroll.tsx): the bar's edge plus the band this row covers below
  // it, from the same travel as the row's shift and opacity (headerSearchPin is the pure form).
  const sticky = React.useMemo(() => {
    if (!fed) {
      return null;
    }
    // Anchored, the bar's collapse so far is the reported edge's (travel − collapse = `past`), not an assumed 52 pt.
    const base = anchored ? past : stickyBaseNode(travel, largeTravel);
    // Revision 10: the rest (restTop) already includes the row the native screen makes room for, so the row's band is
    // counted once: the visible band less the room (the pin line is the row's bottom at rest, the bar's once it hides).
    const withRoom = (value: StickyScroll): StickyScroll =>
      rowInNative > 0 ? Animated.add(value, -rowInNative) : value;
    if (!hides || editing) {
      return withRoom(Animated.add(base, height));
    }
    const end = Math.max(1, height);
    const mid = end / 2;
    const pin = motion.reduced
      ? past.interpolate({
          inputRange: [mid, mid + 0.01],
          outputRange: [height, 0],
          extrapolate: 'clamp',
        })
      : past.interpolate({
          inputRange: [0, end],
          outputRange: [height, 0],
          extrapolate: 'clamp',
        });
    return withRoom(Animated.add(base, pin));
  }, [
    fed,
    anchored,
    past,
    travel,
    largeTravel,
    hides,
    height,
    motion.reduced,
    editing,
    rowInNative,
  ]);

  // The field's text is its own; `text` is applied whenever the option changes (a clear or a fill from JavaScript), or
  // when `textRevision` changes (the same value applied again over what was typed).
  const [own, setOwn] = React.useState(options.text ?? '');
  const optionText = options.text;
  const textRevision = options.textRevision;
  React.useEffect(() => {
    if (optionText !== undefined) {
      setOwn(optionText);
    }
  }, [optionText, textRevision]);
  const value = own;
  const onChange = (text: string) => {
    setOwn(text);
    options.onChangeText?.(text);
  };
  const field = React.useRef<InputHandle>(null);
  const label = options.placeholder ?? strings.search;
  // Focus reveals a field the scroll had hidden: the content goes back to its top (the resting offset, which under
  // iOS's automatic inset adjustment is minus the adjusted inset) and the row rests while editing.
  const onFocus = () => {
    editingRef.current = true;
    setEditing(true);
    if (side.current) {
      side.current = false;
      setCollapsed(false);
    }
    // Focus takes the bar as far as a drawn row can: the content scrolls so the large title collapses to the inline bar
    // and the row sits at its edge (UISearchController hides the whole bar; that needs the native screen). Focused at rest,
    // the blur scrolls back to the top.
    // With a binary that reports the bar's edge (revision 7) the screen hides its bar instead (searchActive, below) and
    // the row follows the edge up: nothing scrolls.
    if (fed && !anchoredRef.current) {
      const collapsedOffset = (ios ? -restRef.current : 0) + largeTravel;
      focusFrom.current = lastTravel.current;
      if (Math.abs(lastTravel.current - largeTravel) > 0.5) {
        scroll.scrollToTop(!motion.reduced, collapsedOffset);
      }
    }
    options.onFocus?.();
  };
  /** The travel when the field took focus (null when not editing): a focus at rest returns there on blur. */
  const focusFrom = React.useRef<number | null>(null);
  const anchoredRef = React.useRef(anchored);
  anchoredRef.current = anchored;
  // While the field is edited the screen's native bar hides (UISearchController's), with a binary that has it (iOS).
  // Android's app bar stays while editing (Back and the bar items keep working): the row stays on its live edge, wherever
  // the collapse left it, and nothing scrolls.
  const barHidesWhileEditing = ios;
  React.useEffect(() => {
    setSearchActive(routeKey, editing && anchored && barHidesWhileEditing);
    return () => setSearchActive(routeKey, false);
  }, [routeKey, editing, anchored, barHidesWhileEditing]);
  const endEditing = () => {
    setEditing(false);
    const from = focusFrom.current;
    focusFrom.current = null;
    if (fed && from !== null && from <= 0.5) {
      scroll.scrollToTop(!motion.reduced, ios ? -restRef.current : 0);
    }
  };
  // The bar's material reaches the row: on iOS 26+ the platform's scroll edge view registers the row as one of the
  // scroll view's top-edge elements (UIScrollEdgeElementContainerInteraction), so UIKit's soft edge shapes around the
  // field as it does around the bar's own items; elsewhere a plain container.
  const ScrollEdge = useScrollEdge();
  const nativeID = scroll.nativeID;
  // Without the platform's scroll edge view (iOS before 26, Android, a simulation): the bar's scrolled material behind
  // the row (the drawn AppHeader's band: the body colour at the soft edge's alpha), in once content scrolls under it, so a
  // row that stays below the bar reads as part of it, never as a field floating over the content.
  // Android: Material's top app bar has no soft edge; a pinned row sits on an opaque surface in the bar's colour (the
  // page fill, as stackOptions paints the bar), so content never shows through around the field.
  const band =
    !ios || a.isReduceTransparency
      ? (pageColor ?? a.tokens.color.backgroundBody)
      : translucentFill(a.tokens.color.backgroundBody, SOFT_EDGE_ALPHA);
  const bandOpacity = React.useMemo(
    () =>
      travel.interpolate({
        inputRange: [0, DRAWN_EDGE_FADE],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [travel],
  );
  // The wrapper is called as a function, not rendered as a component made here: a component type built per render (it
  // closed over the band's colour) changed with the appearance, so every Light/Dark flip remounted the whole field (its
  // text input included) under a new type.
  const edgeWrap = (inner: React.ReactNode): React.ReactNode =>
    // The row is one of the scroll view's top-edge elements (UIScrollEdgeElementContainerInteraction): UIKit's soft top edge
    // covers the bars and the registered element containers, not the adjusted inset, so with revision 10's inset alone the
    // fade still ended at the bar's bottom. While the row is hidden (shrunk past its midpoint) the pocket goes with it.
    ScrollEdge !== null && fed && !collapsed ? (
      <ScrollEdge
        edge="top"
        effect="soft"
        scrollViewNativeID={nativeID}
        pointerEvents="box-none">
        {inner}
      </ScrollEdge>
    ) : nativeRowInset ? (
      // Revision 10 without the scroll-edge view (a collapsed row): the screen's own edge, no drawn band.
      <View pointerEvents="box-none">{inner}</View>
    ) : (
      <View pointerEvents="box-none">
        {fed ? (
          <Animated.View
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[s.band, {backgroundColor: band, opacity: bandOpacity}]}
            testID={`astryx-header-search-band:${routeKey}`}
          />
        ) : null}
        {inner}
      </View>
    );
  const hidden = collapsed
    ? {
        'aria-hidden': true,
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants' as const,
      }
    : null;
  // The dim covers the content only while the field is empty: once the person types, the screen's content is the
  // results (filtered by the query), and dimmed they read as disabled (UISearchController dims the presenting content,
  // which a screen filtering itself must not).
  const dims = options.obscureBackground !== false && editing && value === '';
  // As Cancel: the query goes, the keyboard goes, the screen hears a cancel (the dim's tap and the escape gesture).
  const cancelSearch = () => {
    if (value !== '') {
      onChange('');
    }
    field.current?.blur();
    setEditing(false);
    options.onCancelButtonPress?.();
  };
  // Android Back while search is active (Material's search): the first press hides the keyboard (the back registry's
  // keyboard rule; the field keeps focus, so `editing` stays true), the next ends the search as Cancel does, the one after
  // goes back. A query left after a blur is still search. Only while this route is focused, so a page pushed from a
  // result goes back natively (with predictive back); while registered, the consumer also turns the native stack's
  // `backEnabled` off (useBackEnabled), so no gesture pops the page with search open.
  const routeFocused = useRouteFocused(routeKey);
  useBackHandler(
    () => {
      cancelSearch();
      return true;
    },
    !ios && routeFocused && (editing || value !== ''),
  );

  return (
    <HeaderSearchInsetContext.Provider value={nativeRowInset ? 0 : height}>
      <StickyScrollContext.Provider value={sticky}>
        {children}
      </StickyScrollContext.Provider>
      {dims && anchored && !barHidesWhileEditing ? (
        // The bar stays (Android): the dim starts under the row, which sits on the bar's live edge.
        <Animated.View
          pointerEvents="box-none"
          style={[
            StyleSheet.absoluteFill,
            {transform: [{translateY: follow}]},
          ]}>
          <HeaderSearchScrim
            top={height}
            onPress={cancelSearch}
            testID={`astryx-header-search-scrim:${routeKey}`}
          />
        </Animated.View>
      ) : dims ? (
        <HeaderSearchScrim
          top={anchored ? safeTop + height : top + height - largeTravel}
          onPress={cancelSearch}
          testID={`astryx-header-search-scrim:${routeKey}`}
        />
      ) : null}
      <Animated.View
        pointerEvents={collapsed || awaitsEdge ? 'none' : 'box-none'}
        {...(awaitsEdge
          ? {
              'aria-hidden': true,
              accessibilityElementsHidden: true,
              importantForAccessibility: 'no-hide-descendants' as const,
            }
          : hidden)}
        {...(editing ? {onAccessibilityEscape: cancelSearch} : null)}
        onLayout={onLayout}
        style={[
          s.row,
          {
            top: anchored ? 0 : top,
            left: base.left,
            right: base.right,
            opacity: awaitsEdge ? 0 : opacity,
            transform: [{translateY: shift}, {scaleY: scale}],
          },
        ]}
        testID={`astryx-header-search:${routeKey}`}>
        {editing && anchored && barHidesWhileEditing ? (
          // Search active: the bar is hidden and the row rides up to the status bar; the row itself (its padding around the
          // field) and the band above it up to the window's top are the page's own fill, as UISearchController's active bar
          // paints under the status bar, so content never shows behind the clock or around the field, from rest or from a
          // collapsed list alike. Under the bar (while it animates out) it is not seen.
          <View
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              s.statusBand,
              {
                height: barRestTop + 2 * height,
                backgroundColor: pageColor ?? a.tokens.color.backgroundBody,
              },
            ]}
            testID={`astryx-header-search-status-band:${routeKey}`}
          />
        ) : null}
        {ScrollEdge !== null && fed && !collapsed && !editing ? (
          // Behind the row (its margins beside the field), with UIKit's edge (the fallback branch draws its own band): the page's fill at the soft edge's alpha, as the bar's own soft
          // edge above it, in once content scrolls under the row, so nothing reads crisply beside the field.
          <Animated.View
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              s.rowBacking,
              {
                backgroundColor: a.isReduceTransparency
                  ? (pageColor ?? a.tokens.color.backgroundBody)
                  : translucentFill(
                      pageColor ?? a.tokens.color.backgroundBody,
                      SOFT_EDGE_ALPHA,
                    ),
                opacity: bandOpacity,
              },
            ]}
            testID={`astryx-header-search-backing:${routeKey}`}
          />
        ) : null}
        {ios && fed && !collapsed && !a.isReduceTransparency ? (
          // The soft edge's tail under the row (iOS; none under Reduce Transparency: UIKit's edge goes solid there, and so does the
          // row's backing): the page's fill at the soft edge's alpha, fading to nothing over SOFT_TAIL
          // in steps (UIKit's own soft edge stops at the row's bottom); in once content scrolls under the row, and always
          // while searching (the results scroll right up to the row).
          <Animated.View
            pointerEvents="none"
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              s.tail,
              {height: SOFT_TAIL, opacity: editing ? 1 : bandOpacity},
            ]}
            testID={`astryx-header-search-tail:${routeKey}`}>
            {Array.from({length: SOFT_TAIL_STEPS}, (_, i) => (
              <View
                key={i}
                style={{
                  height: SOFT_TAIL / SOFT_TAIL_STEPS,
                  backgroundColor: translucentFill(
                    pageColor ?? a.tokens.color.backgroundBody,
                    SOFT_EDGE_ALPHA * (1 - (i + 0.5) / SOFT_TAIL_STEPS),
                  ),
                }}
              />
            ))}
          </Animated.View>
        ) : null}
        {edgeWrap(
          // The bar's field keeps the theme's sizes and type without the platform layers (internal/mobileSizing).
          <CoreSizeScope>
            <SearchFieldBackOwnedContext.Provider value>
              <SearchBox
                ref={field}
                id={`astryx-header-search-field:${routeKey}`}
                label={label}
                placeholder={label}
                value={value}
                onChange={onChange}
                autoCapitalize={options.autoCapitalize ?? 'sentences'}
                // Under the bar the row sits on the page: `auto` takes the fill that differs from the theme's body (a theme's muted
                // fill can be the body's own colour: Neutral, Matcha light). A screen whose page is the surface colour (its
                // contentStyle) takes muted, the system search field on a white page (unless muted is that colour too).
                fill={
                  samePaint(pageColor, a.tokens.color.backgroundSurface) &&
                  !samePaint(
                    a.tokens.color.backgroundSurface,
                    a.tokens.color.backgroundBody,
                  ) &&
                  !samePaint(
                    a.tokens.color.backgroundMuted,
                    a.tokens.color.backgroundSurface,
                  )
                    ? 'muted'
                    : 'auto'
                }
                {...(options.cancelButtonText !== undefined
                  ? {cancelLabel: options.cancelButtonText}
                  : null)}
                // Autofocus waits for the row to be placed (a hidden field must not take the keyboard); the field mounts again then.
                key={awaitsEdge ? 'awaiting-edge' : 'placed'}
                {...(options.autoFocus !== undefined && !awaitsEdge
                  ? {hasAutoFocus: options.autoFocus}
                  : null)}
                onFocus={onFocus}
                onBlur={() => {
                  endEditing();
                  options.onBlur?.();
                }}
                onCancel={() => {
                  setEditing(false);
                  options.onCancelButtonPress?.();
                }}
                {...(options.onSearchButtonPress !== undefined
                  ? {onEnter: () => options.onSearchButtonPress?.(value)}
                  : null)}
              />
            </SearchFieldBackOwnedContext.Provider>
          </CoreSizeScope>,
        )}
      </Animated.View>
    </HeaderSearchInsetContext.Provider>
  );
}
