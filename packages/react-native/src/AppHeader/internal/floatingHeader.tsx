// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FloatingHeader — a screen's floating header that collapses as its list scrolls: the large title (optionally a title
 * menu) and a controls row moving continuously into one row of 44 pt glass circles.
 * @input title, titleMenuItems, titleMenuTitle, titleAccessibilityLabel, leading (a mark), search (placeholder, onPress), actions (key, label,
 *   icon, onClick or menuItems, rest "bar"/"controls", staysWhenCollapsed, isSelected, badge, isDisabled), scrollY, placement,
 *   groupsGlass, onHeightChange; id/isHidden
 * @output At rest: the mark and the bar buttons on one row, the large title under it, then the search field and the
 *   controls buttons (muted circles). Scrolling moves every part to its place in one collapsed row at the bar's height:
 *   the title shrinks into a glass pill at the leading edge, the field narrows into a Search circle, the controls rise
 *   into glass circles beside it, and a button that does not collapse (Settings) leaves. Nothing sits behind the row:
 *   each control has its own glass and the list scrolls under the gaps. Reversing the scroll reverses it exactly.
 * @position over the top of a screen whose list scrolls under it (`placement="screen"`, under the safe area); the list
 *   leaves `onHeightChange`'s height clear at its top and feeds `useFloatingHeaderScroll`'s `onScroll` (or the screen's
 *   chrome scroll source, `useChromeScroll()`, when `scrollY` is omitted)
 * RN/system control: none fits. UINavigationBar's large title collapses into a bar with a background and keeps its
 *   buttons in place; this header (a SwiftUI app's floating header) has no bar and morphs its controls. Every motion is
 *   an interpolation of the list's offset on the native driver (no JS per frame); the parts' frames come from the pure
 *   layout model. With the engine's GlassView (iOS 26) each part's glass reshapes natively: one
 *   GlassView per part whose frame and radius the platform lerps from rest to collapsed (morphFrom/morphTo, progress on
 *   the native driver), the part's glyph, words and press inside it; the glass is never moved, scaled or faded by the
 *   library (a leaving button dematerializes; the title's pill mounts past halfway at full opacity). Without it the
 *   drawn glass leaves move by transforms. Under Reduce Motion the two layouts swap halfway, each part fading out and back in
 *   place; under Reduce Transparency the glass is the opaque surface; larger text grows the title row (the rows below
 *   move down with it) and the field.
 * Composition: buttons press through the library's Pressable; a menu button is a DropdownMenu (icon-only, ghost) on
 *   the moving face; the title menu is DropdownMenu `triggerLook="large-title"`. A part that has left (collapsed away,
 *   or the field once collapsed) takes no touches and leaves the accessibility tree.
 * The search field (AppHeader variant="floating" with `search={<SearchInput …/>}`, internal/field): the app's own field
 *   takes the starter's place in the controls row and is edited there (its Cancel, Back, clear button, end content and
 *   presentation are its own). While it is edited the header holds its resting layout (the list scrolls under it, as
 *   under a search bar in use); while it shows its way out the controls row's buttons leave, so the field and Cancel
 *   have the row. Scrolling hands it over in the first points to the capsule (the field's height, the same muted fill),
 *   which narrows into the Search circle as the starter's does; the circle's press is the AppHeader's (back to the top,
 *   then focus). The field's width change when Cancel comes is a layout change, not animated; Cancel's own slide is
 *   the field's.
 */
import React from 'react';
import {
  Animated,
  Text as RNText,
  View,
  useWindowDimensions,
} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import {MenuButtonRoot} from '../../DropdownMenu/internal/MenuButtonRoot';
import {renderOptions} from '../../DropdownMenu/internal/options';
import {useStrings} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {IconFrameContext} from '../../internal/iconFrame';
import {Icon} from '../../Icon/Icon';
import {Badge} from '../../Badge/Badge';
import {LargeContentIcon, largeContentProps} from '../../internal/largeContent';
import {SurroundingText} from '../../internal/surroundingText';
import {Text} from '../../Text/Text';
import {baseTargetProps} from '../../internal/base';
import {
  GlassGroup,
  GlassSurface,
  useGlassPaint,
} from '../../platform/capabilities/GlassSurface';
import {useGlassView} from '../../platform/capabilities/glassEngine';
import {
  useChromeScroll,
  useWarnUnfedChromeScroll,
} from '../../platform/chromeScroll';
import {useInsets} from '../../platform/insets';
import {Pressable} from '../../platform/Pressable';
import {scaledLineHeight, textRamp} from '../../theme/typography';
import {SPRING_REST_UNITLESS} from '../../theme/springs';
import {useSpring} from '../../theme/useSpring';
import {useAstryx} from '../../theme/useAstryx';
import type {
  FloatingHeaderAction,
  FloatingHeaderCoreProps,
} from '../../FloatingHeader/internal/props';
import {useFloatingHeaderStyles} from '../../FloatingHeader/FloatingHeader.styles';
import {HeaderInterpolations} from '../../FloatingHeader/internal/interpolations';
import {
  collapsedTitleScale,
  collapsedTitleScaleForRoom,
  GUTTER,
  PILL_PADDING,
  TRAILING,
  REST_CIRCLE,
  REST_PILL,
  SPACING,
  TARGET,
  mirror,
  restingHeight,
  rows,
  searchField,
  slotFrame,
  titleLimit,
  titleOrigin,
  travel,
  type Frame,
} from '../../FloatingHeader/internal/layout';
import {pressHandler} from '../../internal/pressProps';
import type {InputHandle} from '../../contract/base';
import {
  FloatingSearchFieldContext,
  fieldShowsCancel,
  setRefs,
  type FloatingSearchFieldProps,
} from '../../FloatingHeader/internal/field';
import {
  FloatingMotionV2Context,
  MERGE_AT,
  SEARCH_IN,
  wordsKey,
  type FloatingWordsAction,
} from '../../FloatingHeader/internal/v2';
import {
  MATERIALIZE_FROM,
  floatingCollapsedRow,
  timedDuration,
  useCrossing,
  useOnChange,
  useTimed,
} from './motion';

export type FloatingHeaderProps = FloatingHeaderCoreProps & RNBaseProps;

/**
 * The list side of a FloatingHeader: `scrollY` for the header and `onScroll` for the list (an Animated.FlatList or
 * Animated.ScrollView with `scrollEventThrottle={16}`), on the native driver.
 */
export function useFloatingHeaderScroll(): {
  scrollY: Animated.Value;
  onScroll: (...args: unknown[]) => void;
} {
  // The chrome scroll source (platform/chromeScroll): the screen's when inside a ChromeScrollProvider, else this
  // component's own.
  const {scrollY, onScroll} = useChromeScroll();
  return {scrollY, onScroll};
}

const SEARCH = '\u0000search';
/** The starter's placeholder shrinks to fit its line down to this share of its size (the reference app's minimumScaleFactor). */
const SEARCH_PLACEHOLDER_MIN_SCALE = 0.5;
/** How long the scroll must rest before the parts' positions are written back for measuring (ms). */
const SETTLE_MS = 120;
/** A header circle's glyph side at every text size (Icon md). */
const GLYPH = 20;
/** The offset an Animated value holds now (the header mounted over an already scrolled list). */
function offsetOf(value: Animated.Value): number {
  const read = (value as unknown as {__getValue?: () => number}).__getValue;
  return typeof read === 'function' ? read.call(value) : 0;
}

/** How far (pt) the list scrolls before the controls' and the search's glass materialize. */
const MOVING_AT = 2;
/** A controls-row button's glyph at rest (the reference app's 17 pt, growing to 20 pt in the bar). */
const REST_GLYPH = 17;
/**
 * How far (pt) the list scrolls while an editable field hands over to the header's collapsing capsule: the field fades
 * out and the capsule (the same fill, the field's height) with its glyph fades in, then narrows into the Search circle.
 */
const FIELD_HANDOFF = 12;

/** AppHeader's floating variant. */
export function FloatingHeaderView({
  title,
  titleMenuItems,
  titleMenuTitle,
  titleAccessibilityLabel,
  collapsedTitleMenuItems,
  leading,
  search,
  actions: allActions = [],
  scrollY: ownScrollY,
  placement = 'screen',
  groupsGlass = false,
  onHeightChange,
  ...base
}: FloatingHeaderProps): React.JSX.Element {
  const chromeScroll = useChromeScroll();
  useWarnUnfedChromeScroll('FloatingHeader', ownScrollY !== undefined);
  // The search field (a floating AppHeader's `search={<SearchInput …/>}`): the app's own field drawn editable in the
  // controls row. While it is edited the header holds its resting layout (the field stays where it is typed in, as a
  // search bar in use does), and while it shows its way out (Cancel, Back) the controls row's buttons leave so the field
  // and Cancel have the row. Without it, `search` is the starter (its `onPress` starts the app's search).
  const field = React.useContext(FloatingSearchFieldContext);
  // A floating AppHeader written with the content props (internal/v2): the top row stays, the field keeps its capsule,
  // the Search button materializes at 30 % and the trailing glyphs merge at 98 %.
  const v2 = React.useContext(FloatingMotionV2Context);
  const words: readonly FloatingWordsAction[] = v2?.words ?? [];
  const isField = field !== null && search !== undefined;
  const fieldProps = (
    isField ? field.element.props : {}
  ) as FloatingSearchFieldProps;
  const [isEditing, setEditing] = React.useState(false);
  const showsCancel = isField && fieldShowsCancel(fieldProps, isEditing);
  const held = React.useMemo(() => new Animated.Value(0), []);
  const scrollY =
    isField && isEditing ? held : (ownScrollY ?? chromeScroll.scrollY);
  const actions = showsCancel
    ? allActions.filter(item => (item.rest ?? 'bar') !== 'controls')
    : allActions;
  const [fieldBoxHeight, setFieldBoxHeight] = React.useState(0);
  const latestField = React.useRef(fieldProps);
  latestField.current = fieldProps;
  const fieldRef = React.useCallback(
    (handle: InputHandle | null) => {
      if (field !== null) {
        setRefs(handle, field.input, latestField.current.ref);
      }
    },
    [field],
  );
  const s = useFloatingHeaderStyles();
  const a = useAstryx();
  const strings = useStrings();
  const insets = useInsets();
  const {width: windowWidth, fontScale} = useWindowDimensions();
  const [width, setWidth] = React.useState(windowWidth);
  const [titleSize, setTitleSize] = React.useState({width: 0, height: TARGET});
  const paintState = useGlassPaint();
  // With the engine's GlassView every part's glass is one GlassView whose shape follows the collapse natively (morph
  // frames + native-driver progress: frames and radii lerp in the platform, no transform on the glass); elsewhere the
  // drawn glass leaves move by transforms.
  const glassView = useGlassView();
  const morphs = paintState.paint === 'glass' && glassView !== null;
  const baseProps = baseTargetProps(base);
  const id = base.id;
  const reduced = a.isReduceMotion;
  const isScreen = placement === 'screen';
  const top = isScreen ? insets.top : 0;
  // Over a screen the header's content also clears the window's side insets (a vertical status bar or bar column on a
  // window that resizes while the app runs, a landscape notch).
  const sideLeft = isScreen ? insets.left : 0;
  const sideRight = isScreen ? insets.right : 0;

  // Rows: the title's line past 44 pt and the field's past 36 pt push the rows below down (larger text).
  const titleLine = scaledLineHeight(a, {heading: 1});
  const fieldHeight = Math.max(
    REST_CIRCLE,
    scaledLineHeight(a, 'body') + a.tokens.space.s3,
  );
  const r = rows(titleLine - TARGET, fieldHeight - REST_CIRCLE);
  const hasControls =
    search !== undefined ||
    (v2 !== null && actions.some(item => (item.rest ?? 'bar') === 'controls'));
  const T = Math.max(1, travel(r, hasControls));
  const height = restingHeight(r, hasControls);
  const latest = React.useRef(onHeightChange);
  latest.current = onHeightChange;
  React.useEffect(() => latest.current?.(top + height), [top, height]);

  // Slots: each row counted from its trailing end; the collapsed row is the search circle then the collapsing buttons.
  const inRow = (row: 'bar' | 'controls') =>
    actions.filter(action => (action.rest ?? 'bar') === row);
  const barRow = inRow('bar');
  const controlsRow = inRow('controls');
  // The words buttons' widths (measured; a first estimate until then).
  const [wordsWidths, setWordsWidths] = React.useState<Record<string, number>>(
    {},
  );
  const wordsWidthByKey: Record<string, number> = {};
  for (const item of words) {
    wordsWidthByKey[wordsKey(item.key)] =
      wordsWidths[item.key] ??
      Math.max(TARGET, item.label.length * 9 + PILL_PADDING * 2);
  }
  // Content props: collapsed, leading to trailing: search, the controls row's buttons, then the top row exactly as it
  // rests (its buttons never move); slots from the trailing edge at a 48 pt pitch, a words button its width plus 4.
  const v2Keys =
    v2 !== null
      ? [
          ...(search !== undefined ? [SEARCH] : []),
          ...controlsRow
            .filter(item => item.staysWhenCollapsed !== false)
            .map(item => item.key),
          ...v2.endOrder.filter(
            key =>
              key.startsWith('words:') || barRow.some(item => item.key === key),
          ),
        ]
      : [];
  const v2Row = floatingCollapsedRow(
    v2Keys,
    wordsWidthByKey,
    TRAILING,
    TARGET,
    SPACING,
  );
  const v2Frame = (key: string): Frame | null => {
    const fromTrailing = v2Row.fromTrailing[key];
    if (fromTrailing === undefined) {
      return null;
    }
    return {
      midX: width - fromTrailing,
      midY: r.barY,
      width: wordsWidthByKey[key] ?? TARGET,
      height: TARGET,
    };
  };
  const collapsedKeys =
    v2 !== null
      ? v2Keys.filter(
          key =>
            key === SEARCH ||
            actions.some(
              item => item.key === key && item.staysWhenCollapsed !== false,
            ),
        )
      : [
          ...(hasControls ? [SEARCH] : []),
          ...actions
            .filter(action => action.staysWhenCollapsed !== false)
            .map(action => action.key),
        ];
  const collapsedSlot = (key: string) => {
    if (v2 !== null) {
      return collapsedKeys.includes(key) ? v2Frame(key) : null;
    }
    const index = collapsedKeys.indexOf(key);
    return index < 0
      ? null
      : slotFrame(
          {row: 'bar', index: collapsedKeys.length - 1 - index},
          width,
          r,
        );
  };
  const restSlot = (action: FloatingHeaderAction) => {
    // Content props: a top-row button rests where it stays.
    if (v2 !== null && (action.rest ?? 'bar') === 'bar') {
      const frame = v2Frame(action.key);
      if (frame !== null) {
        return frame;
      }
    }
    const row = (action.rest ?? 'bar') === 'bar' ? barRow : controlsRow;
    return slotFrame(
      {row: action.rest ?? 'bar', index: row.length - 1 - row.indexOf(action)},
      width,
      r,
    );
  };
  const place = (frame: Frame) => (a.isRTL ? mirror(frame, width) : frame);
  // Collapsed: the row's buttons in their order on screen, then the ones that left (hidden from screen readers).
  const collapsedOrder = [
    ...actions.filter(item => item.staysWhenCollapsed !== false),
    ...actions.filter(item => item.staysWhenCollapsed === false),
  ];

  // The title's type at rest (heading 1) and collapsed (heading 4): the collapsed pill draws it at `scale`.
  const restType = s.title.fontSize ?? 1;
  const barType = s.titleBar.fontSize ?? restType;
  const barScale =
    typeof restType === 'number' && typeof barType === 'number' && restType > 0
      ? barType / restType
      : 1;
  // At rest the title has its whole row; collapsed it shrinks to the bar's title size, and further when that pill would
  // not clear the collapsed row (a long title, or the title at a large text size), instead of truncating at rest.
  const limit = titleLimit(width);
  // Content props: the pill has the room the whole collapsed row leaves (its words buttons at their widths).
  const v2Room =
    width -
    2 * TRAILING -
    (v2Keys.length > 0 ? v2Row.width + SPACING : 0) -
    2 * PILL_PADDING -
    SPACING;
  const scale =
    v2 !== null
      ? collapsedTitleScaleForRoom(
          v2Room,
          Math.min(titleSize.width, limit),
          barScale,
        )
      : collapsedTitleScale(
          width,
          collapsedKeys.length,
          Math.min(titleSize.width, limit),
          barScale,
        );

  // Progress on the native driver: `placed` moves a part from rest to collapsed (under Reduce Motion it swaps halfway);
  // `leaving` fades a part out by `by` of the travel; `fade` (Reduce Motion) dips a moving part out and back.
  // The nodes are kept across renders (internal/interpolations: one per range), so a re-render keeps every part's
  // animated graph.
  const half = T / 2;
  const interpolations = React.useMemo(
    () => new HeaderInterpolations(scrollY, T, reduced),
    [scrollY, T, reduced],
  );
  interpolations.begin();
  React.useLayoutEffect(() => interpolations.sweep());
  const placed = (from: number, to: number) => interpolations.placed(from, to);
  const leaving = (by: number) => interpolations.leaving(by);
  const fade = interpolations.fade;
  const faded = (opacity: Animated.AnimatedInterpolation<number> | number) =>
    interpolations.faded(opacity);

  // Collapsed (past halfway): what takes touches and what the screen reader reads. Moving (past the first points of the
  // collapse; under Reduce Motion, past halfway, where the muted fills swap): the controls' and the search's glass
  // materialize (at rest they are the muted fills alone, as the reference app's glass at opacity 0 is). Both seeded from
  // the offset at mount (a header mounted already scrolled is collapsed at once) and set only at a crossing.
  const movingAt = reduced ? half : MOVING_AT;
  const [collapsed, setCollapsed] = React.useState(
    () => offsetOf(scrollY) >= half,
  );
  const [moving, setMoving] = React.useState(
    () => offsetOf(scrollY) > movingAt,
  );
  const sides = React.useRef({collapsed, moving});
  // The parts move on the native driver, which leaves React's copy of their transforms (the one measureInWindow reads)
  // at the last render's values: a menu opened after the list scrolled hung from where its button was, not where it is
  // (device pass at AX5). Once the scroll rests, one render writes the current positions back (the listener keeps the
  // JS value current), so menus and anything else measuring a part read where it is.
  const [, setSettled] = React.useState(0);
  React.useEffect(() => {
    const sync = (value: number) => {
      const isCollapsed = value >= half;
      const isMoving = value > movingAt;
      if (isCollapsed !== sides.current.collapsed) {
        sides.current.collapsed = isCollapsed;
        setCollapsed(isCollapsed);
      }
      if (isMoving !== sides.current.moving) {
        sides.current.moving = isMoving;
        setMoving(isMoving);
      }
    };
    // A new offset value or new thresholds: start from where the list is now.
    sync(offsetOf(scrollY));
    // The settle write-back: one timer, re-checked when it fires (not re-armed on every scroll event).
    let timer: ReturnType<typeof setTimeout> | null = null;
    let lastAt = 0;
    const settle = () => {
      const wait = SETTLE_MS - (Date.now() - lastAt);
      if (wait > 0) {
        timer = setTimeout(settle, wait);
        return;
      }
      timer = null;
      setSettled(count => count + 1);
    };
    const listener = scrollY.addListener(({value}) => {
      sync(value);
      lastAt = Date.now();
      if (timer === null) {
        timer = setTimeout(settle, SETTLE_MS);
      }
    });
    return () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
      scrollY.removeListener(listener);
    };
  }, [scrollY, half, movingAt]);
  // Content props: the app hears the collapse at its crossings; the Search button materializes at 30 % of the collapse
  // and the trailing glyphs merge into one capsule at 98 % (timed: UIKit's materialize, a crossfade under Reduce Motion).
  useOnChange(collapsed, v2?.onCollapsedChange);
  const crossfades = reduced || a.prefersCrossFadeTransitions;
  const duration = timedDuration(true, crossfades);
  const imageKeys =
    v2 !== null ? collapsedKeys.filter(key => !key.startsWith('words:')) : [];
  const searchIn = useCrossing(
    scrollY,
    SEARCH_IN * T,
    v2 !== null && search !== undefined,
  );
  const merged = useCrossing(
    scrollY,
    MERGE_AT * T,
    v2 !== null && imageKeys.length > 1,
  );
  const searchTimed = useTimed(searchIn, duration);
  const mergeTimed = useTimed(merged, duration);
  const searchScale = React.useMemo(
    () =>
      crossfades
        ? 1
        : searchTimed.progress.interpolate({
            inputRange: [0, 1],
            outputRange: [MATERIALIZE_FROM, 1],
          }),
    [crossfades, searchTimed.progress],
  );
  const unmerged = React.useMemo(
    () =>
      mergeTimed.progress.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 0],
      }),
    [mergeTimed.progress],
  );

  // Each part's glass, two ways (the chrome glass either way: the surface tint at 0.6, the reference app's solid forms
  // under Reduce Transparency and Increase Contrast):
  //   - morphs (the engine's GlassView): one GlassView per part over the header's whole area, its shape lerped by the
  //     platform from the part's resting frame to its collapsed one (`morphShape`, progress on the native driver). The
  //     part's content (glyph, words, its press) moves inside it by transforms; the glass itself never moves or fades.
  //   - otherwise: a glass layer under the part, which moves it by transforms (`glass`).
  const progress = React.useMemo(
    () =>
      reduced
        ? scrollY.interpolate({
            inputRange: [0, T / 2, T / 2, T],
            outputRange: [0, 0, 1, 1],
            extrapolate: 'clamp',
          })
        : scrollY.interpolate({
            inputRange: [0, T],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
    [scrollY, reduced, T],
  );
  const cover = {left: 0, top: 0, width, height};
  const morphShape = (frame: Frame, w: number, h: number) => ({
    x: frame.midX - w / 2,
    y: frame.midY - h / 2,
    width: w,
    height: h,
    cornerRadius: 'capsule' as const,
  });
  const morphGlass = (
    key: string,
    from: ReturnType<typeof morphShape>,
    to: ReturnType<typeof morphShape>,
    children: React.ReactNode,
    isMaterialized = true,
    testID?: string,
  ) => (
    <GlassSurface
      key={key}
      paintState={paintState}
      isInteractive
      isMaterialized={isMaterialized}
      morph={{from, to}}
      progress={progress}
      // The glass spans the header; its touches go to the content inside it (the glass sees them and responds).
      pointerEvents="box-none"
      {...(testID !== undefined ? {testID} : null)}
      style={[s.part, cover]}>
      {children}
    </GlassSurface>
  );
  const glass = (radius: number) => (
    <GlassSurface
      paintState={paintState}
      pointerEvents="none"
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      cornerRadius={radius}
      isInteractive
      style={[s.layer, {borderRadius: radius}]}
    />
  );
  const hidden = (isHidden: boolean) =>
    isHidden
      ? {
          'aria-hidden': true,
          accessibilityElementsHidden: true,
          importantForAccessibility: 'no-hide-descendants' as const,
        }
      : null;

  // The title: its leading edge and centre move from under the bar to inside the pill, its type shrinking about the edge.
  const origin = titleOrigin(r);
  const titleX = (x: number) => (a.isRTL ? width - x - titleSize.width : x);
  // Collapsed, the title menu gains the items whose buttons left the row (after a divider), as the reference app's Settings.
  const menuItems =
    collapsed &&
    collapsedTitleMenuItems !== undefined &&
    collapsedTitleMenuItems.length > 0
      ? [
          ...(titleMenuItems ?? []),
          ...(titleMenuItems !== undefined && titleMenuItems.length > 0
            ? [{type: 'divider' as const}]
            : []),
          ...collapsedTitleMenuItems,
        ]
      : titleMenuItems;
  const titleNode =
    menuItems !== undefined && menuItems.length > 0 ? (
      <DropdownMenu
        {...(id !== undefined ? {id: `${id}-title`} : null)}
        button={{
          label: title,
          ...(titleAccessibilityLabel !== undefined
            ? {accessibilityLabel: titleAccessibilityLabel}
            : null),
        }}
        triggerLook="large-title"
        items={menuItems}
        {...(titleMenuTitle !== undefined ? {title: titleMenuTitle} : null)}
      />
    ) : (
      <RNText
        accessibilityRole="header"
        style={s.title}
        numberOfLines={1}
        {...textRamp({heading: 1})}
        {...(id !== undefined ? {testID: `${id}-title`} : null)}>
        {title}
      </RNText>
    );
  const onTitleLayout = (event: LayoutChangeEvent) => {
    const {width: w, height: h} = event.nativeEvent.layout;
    setTitleSize(previous =>
      Math.abs(previous.width - w) < 0.5 && Math.abs(previous.height - h) < 0.5
        ? previous
        : {width: w, height: h},
    );
  };
  // The capsule count's digits keep the reference app's 10 pt at every text size (divided by the window's font scale,
  // as TabBar's label does).
  const fixedCount =
    fontScale > 0 && typeof s.countDigits.fontSize === 'number'
      ? {fontSize: s.countDigits.fontSize / fontScale}
      : null;
  const pillWidth = Math.min(titleSize.width, limit) * scale + PILL_PADDING * 2;
  const pillLeftFor = (x: number, w: number) =>
    a.isRTL ? width - x + PILL_PADDING - w : x - PILL_PADDING;
  const pillLeft = (x: number) => pillLeftFor(x, pillWidth);
  // The pill's frames as the reference app lerps them: at rest the title's full width and 34 pt tall, collapsed the
  // shrunk title's width and 44 pt.
  const restPillWidth = Math.min(titleSize.width, limit) + PILL_PADDING * 2;
  const pillFrom = {
    x: pillLeftFor(origin.rest.x, restPillWidth),
    y: origin.rest.y - REST_PILL / 2,
    width: restPillWidth,
    height: REST_PILL,
    cornerRadius: 'capsule' as const,
  };
  const pillTo = {
    x: pillLeft(origin.collapsed.x),
    y: origin.collapsed.y - TARGET / 2,
    width: pillWidth,
    height: TARGET,
    cornerRadius: 'capsule' as const,
  };

  const action = (item: FloatingHeaderAction) => {
    const rest = place(restSlot(item));
    const end = collapsedSlot(item.key);
    const target = end ? place(end) : rest;
    const restsInControls = (item.rest ?? 'bar') === 'controls';
    const isShown = end !== null || !collapsed;
    // Content props: a top-row button that stays never moves (no Reduce Motion dip either).
    const staysPut = v2 !== null && !restsInControls && end !== null;
    // Content props: its own glass leaves as the trailing glyphs merge into one capsule.
    const mergesAway = v2 !== null && end !== null && imageKeys.length > 1;
    const selected = item.isSelected === true;
    // On: the blue text colour's glyph on the blue background (the reference app's FloatingCircle).
    const icon = selected ? (
      <SurroundingText color={a.tokens.color.textBlue}>
        <Icon icon={item.icon} size="md" color="inherit" />
      </SurroundingText>
    ) : (
      <Icon icon={item.icon} size="md" color="primary" />
    );
    const capsuleCount =
      item.badgeLook === 'capsule' && typeof item.badge === 'number';
    const glyph =
      item.badge === undefined || capsuleCount ? (
        icon
      ) : item.badge === 'dot' ? (
        <Badge
          isDot
          variant="info"
          {...(item.badgeId !== undefined ? {id: item.badgeId} : null)}>
          {icon}
        </Badge>
      ) : (
        <Badge
          count={item.badge}
          variant="info"
          {...(item.badgeId !== undefined ? {id: item.badgeId} : null)}>
          {icon}
        </Badge>
      );
    // The badge read as the button's value: its words, else the catalog word for new (a dot) or the count.
    const badgeWords =
      item.badge === undefined
        ? undefined
        : (item.badgeLabel ??
          (item.badge === 'dot'
            ? strings.badgeNew
            : formatNumber(strings, item.badge)));
    const hasMenu = item.menuItems !== undefined && item.menuItems.length > 0;
    // Its glass: all of it in the bar, growing in as a controls-row button rises into the bar.
    const glassIn = restsInControls ? placed(0, 1) : 1;
    // Only a controls-row button's circle, glass and glyph scale or fade with the collapse: a bar button's stay put, as
    // plain views (no Animated props, styles and transforms kept per action).
    const Moving = (
      restsInControls ? Animated.View : View
    ) as typeof Animated.View;
    const testID =
      item.id ?? (id !== undefined ? `${id}-action-${item.key}` : undefined);
    const content = (
      <Animated.View
        key={item.key}
        pointerEvents={isShown ? 'box-none' : 'none'}
        {...hidden(!isShown)}
        style={[
          s.target,
          {
            opacity: staysPut ? 1 : end !== null ? faded(1) : leaving(0.5),
            transform: [
              {
                translateX: placed(
                  rest.midX - TARGET / 2,
                  target.midX - TARGET / 2,
                ),
              },
              {
                translateY: placed(
                  rest.midY - TARGET / 2,
                  target.midY - TARGET / 2,
                ),
              },
            ],
          },
        ]}>
        {/* The face holds no animated value of its own (its parts animate): a plain view, one Animated node set fewer per action. */}
        <View pointerEvents="none" style={s.face}>
          {/* The circle: 36 pt at rest in the controls row, 44 pt in the bar. */}
          <Moving
            style={[
              s.layer,
              {
                transform: [
                  {
                    scale: restsInControls
                      ? placed(REST_CIRCLE / TARGET, 1)
                      : 1,
                  },
                ],
              },
            ]}>
            {selected ? <View style={[s.layer, s.selected]} /> : null}
            {selected || morphs ? null : mergesAway ? (
              <Moving style={[s.layer, {opacity: glassIn}]}>
                <Animated.View style={[s.layer, {opacity: unmerged}]}>
                  {glass(TARGET / 2)}
                </Animated.View>
              </Moving>
            ) : (
              <Moving style={[s.layer, {opacity: glassIn}]}>
                {glass(TARGET / 2)}
              </Moving>
            )}
            {/* At rest in the controls row: the muted circle (with the morphing glass, content inside it: one paint shows). */}
            {selected || !restsInControls ? null : (
              <Animated.View
                style={[s.layer, s.muted, {opacity: placed(1, 0)}]}
              />
            )}
          </Moving>
          {/* The glyph keeps its size at every text size (the large content viewer is the way to read it): 17 pt at rest
              in the controls row, 20 pt in the bar (the reference app's sizes), not the circle's scale. */}
          <Moving
            {...(item.glyphId !== undefined ? {testID: item.glyphId} : null)}
            style={{
              transform: [
                {scale: restsInControls ? placed(REST_GLYPH / GLYPH, 1) : 1},
              ],
            }}>
            <IconFrameContext.Provider value={GLYPH}>
              {glyph}
            </IconFrameContext.Provider>
          </Moving>
        </View>
        {capsuleCount ? (
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            {...(item.badgeId !== undefined ? {testID: item.badgeId} : null)}
            style={[
              s.countCapsule,
              item.badgePlacement === 'outside'
                ? s.countOutside
                : s.countInside,
            ]}>
            <RNText style={[s.countDigits, fixedCount]} numberOfLines={1}>
              {typeof item.badge === 'number'
                ? formatNumber(strings, item.badge)
                : null}
            </RNText>
          </View>
        ) : null}
        {hasMenu ? (
          // A menu button: the face above draws the glyph (badge, tint, growth with the face); the menu's own trigger is
          // bare over it (an empty glyph) and carries the name, the badge as its value and the expanded state.
          <View style={s.target}>
            <MenuButtonRoot
              trigger={{
                component: 'FloatingHeader',
                label: item.label,
                variant: 'ghost',
                size: 'md',
                icon: item.icon,
                isIconOnly: true,
                hasChevron: false,
                isDisabled: item.isDisabled === true,
                glyph: <View style={s.bareGlyph} />,
                // The circle's 44 pt at every text size: grown with the text it overlapped its neighbour and left the screen.
                fixedSide: TARGET,
                // Its glyph keeps the circle's size at every text size: the Large Content Viewer shows it enlarged.
                largeContentTitle: item.label,
                ...(badgeWords !== undefined
                  ? {spokenValue: badgeWords}
                  : null),
              }}
              title={item.label}
              byline={item.menuTitle}
              // 'auto' keeps the system menu (UIMenu) where a host is here; 'popover' would always draw.
              presentation="auto"
              placement="below"
              alignment="end"
              isOpen={undefined}
              onOpenChange={undefined}
              base={testID !== undefined ? {id: testID} : {}}>
              {renderOptions(item.menuItems ?? [], undefined, item.label)}
            </MenuButtonRoot>
          </View>
        ) : (
          <Pressable
            style={s.target}
            onPress={pressHandler(item.onPress, item.onClick)}
            disabled={item.isDisabled === true}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{
              disabled: item.isDisabled === true,
              ...(item.isSelected !== undefined ? {selected} : null),
            }}
            {...(badgeWords !== undefined
              ? {accessibilityValue: {text: badgeWords}}
              : null)}
            {...largeContentProps(item.label)}
            {...(testID !== undefined ? {testID} : null)}>
            {/* The face's glyph is drawn under this press, so the viewer's image is an undrawn copy inside it (iOS). */}
            <LargeContentIcon icon={item.icon} />
          </Pressable>
        )}
      </Animated.View>
    );
    if (!morphs || selected) {
      return content;
    }
    // Its glass reshapes from the resting circle (36 pt on the controls row) to its collapsed slot. A controls-row button
    // has no glass at rest (the muted circle alone: no glass under another fill edge to edge) and materializes once the
    // header moves; a button that leaves dematerializes at the crossing (never faded: a glass faded to 0 may not draw again).
    const side = restsInControls ? REST_CIRCLE : TARGET;
    return morphGlass(
      item.key,
      morphShape(rest, side, side),
      morphShape(target, TARGET, TARGET),
      content,
      isShown && (!restsInControls || moving) && !(mergesAway && merged),
      testID !== undefined ? `${testID}-glass` : undefined,
    );
  };

  let searchParts: React.ReactNode = null;
  if (search !== undefined && v2 !== null) {
    // Content props: the field keeps its capsule (never narrows), rises with its row and fades over the first 30 % of
    // the collapse; the Search button (its own 44 pt glass) materializes at 30 %, its centre moving with the collapse
    // from the controls row's slot just leading of the row's buttons to its collapsed slot.
    const laidField = searchField(width, controlsRow.length, r);
    const restField = place(
      isField
        ? {
            ...laidField,
            height:
              fieldBoxHeight > 0 ? fieldBoxHeight : Math.max(TARGET, r.field),
          }
        : laidField,
    );
    const rise = placed(0, r.barY - r.controlsY);
    const fieldFade = leaving(SEARCH_IN);
    const fieldBox = {
      left: restField.midX - restField.width / 2,
      top: restField.midY - restField.height / 2,
      width: restField.width,
      height: restField.height,
      borderRadius: restField.height / 2,
    };
    const buttonRest = place(
      slotFrame({row: 'controls', index: controlsRow.length}, width, r),
    );
    const end = place(collapsedSlot(SEARCH) ?? buttonRest);
    const buttonMove = [
      {translateX: placed(buttonRest.midX - TARGET / 2, end.midX - TARGET / 2)},
      {translateY: placed(buttonRest.midY - TARGET / 2, end.midY - TARGET / 2)},
    ];
    const name = search.accessibilityLabel ?? search.placeholder;
    const editableV2 =
      isField && field !== null ? (
        <Animated.View
          pointerEvents={searchIn ? 'none' : 'box-none'}
          {...hidden(searchIn)}
          style={[
            s.part,
            s.fieldSlot,
            {
              left: restField.midX - restField.width / 2,
              width: restField.width,
              top: r.controlsY - TARGET,
              height: TARGET * 2,
              opacity: fieldFade,
              transform: [{translateY: rise}],
            },
          ]}
          {...(id !== undefined ? {testID: `${id}-search-field-slot`} : null)}>
          <View
            onLayout={event => {
              const next = Math.round(event.nativeEvent.layout.height);
              setFieldBoxHeight(previous =>
                previous === next ? previous : next,
              );
            }}>
            {React.cloneElement(
              field.element as React.ReactElement<
                FloatingSearchFieldProps & {id?: string}
              >,
              {
                ref: fieldRef,
                onFocus: () => {
                  setEditing(true);
                  latestField.current.onFocus?.();
                },
                onBlur: () => {
                  setEditing(false);
                  latestField.current.onBlur?.();
                },
                ...(id !== undefined &&
                (field.element.props as {id?: string}).id === undefined
                  ? {id: `${id}-search-field`}
                  : null),
              },
            )}
          </View>
        </Animated.View>
      ) : null;
    const button = (
      <>
        {/* The scroll moves the button; its timer brings it in (separate views: a timed value never shares a view with
            the scroll's, so starting it never reaches the scroll's graph). */}
        <Animated.View
          pointerEvents="none"
          style={[s.target, {transform: buttonMove}]}>
          <Animated.View
            style={[
              s.face,
              {
                opacity: searchTimed.progress,
                transform: [{scale: searchScale}],
              },
            ]}
            {...(id !== undefined
              ? {testID: `${id}-search-button-face`}
              : null)}>
            {morphs ? null : imageKeys.length > 1 ? (
              <Animated.View style={[s.layer, {opacity: unmerged}]}>
                {glass(TARGET / 2)}
              </Animated.View>
            ) : (
              glass(TARGET / 2)
            )}
            <IconFrameContext.Provider value={GLYPH}>
              <Icon icon="search" size="md" color="primary" />
            </IconFrameContext.Provider>
          </Animated.View>
        </Animated.View>
        <Animated.View
          pointerEvents={searchIn ? 'box-none' : 'none'}
          {...hidden(!searchIn)}
          style={[s.target, {transform: buttonMove}]}>
          <Pressable
            onPress={search.onPress}
            accessibilityRole="search"
            accessibilityLabel={name}
            {...largeContentProps(name)}
            {...(id !== undefined ? {testID: `${id}-search-button`} : null)}
            style={s.target}>
            <LargeContentIcon icon="search" />
          </Pressable>
        </Animated.View>
      </>
    );
    searchParts = (
      <>
        {isField ? null : (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                s.part,
                s.muted,
                fieldBox,
                {opacity: fieldFade, transform: [{translateY: rise}]},
              ]}
            />
            <Animated.View
              pointerEvents="none"
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={[
                s.field,
                fieldBox,
                {opacity: fieldFade, transform: [{translateY: rise}]},
              ]}>
              {/* The field's glyph at rest: the bar's glyph at 85 %, as the search starter draws it. */}
              <View style={[s.fieldGlyph, {width: TARGET / 2}]}>
                <View style={{transform: [{scale: 0.85}]}}>
                  <IconFrameContext.Provider value={GLYPH}>
                    <Icon icon="search" size="md" color="secondary" />
                  </IconFrameContext.Provider>
                </View>
              </View>
              <View style={s.placeholderBox}>
                <Text
                  type="body"
                  color="secondary"
                  maxLines={1}
                  hasShrinkToFit
                  minimumScale={SEARCH_PLACEHOLDER_MIN_SCALE}
                  {...(id !== undefined
                    ? {id: `${id}-search-placeholder`}
                    : null)}>
                  {search.placeholder}
                </Text>
              </View>
            </Animated.View>
            <Pressable
              onPress={search.onPress}
              accessibilityRole="search"
              accessibilityLabel={name}
              pointerEvents={searchIn ? 'none' : 'auto'}
              {...hidden(searchIn)}
              {...(id !== undefined ? {testID: `${id}-search`} : null)}
              style={[
                s.part,
                fieldBox,
                {
                  height: Math.max(TARGET, restField.height),
                  top: restField.midY - Math.max(TARGET, restField.height) / 2,
                },
              ]}
            />
          </>
        )}
        {editableV2}
        {morphs
          ? morphGlass(
              'search-glass',
              morphShape(buttonRest, TARGET, TARGET),
              morphShape(end, TARGET, TARGET),
              button,
              searchIn && !(imageKeys.length > 1 && merged),
              id !== undefined ? `${id}-search-glass` : undefined,
            )
          : button}
      </>
    );
  } else if (search !== undefined) {
    const laidField = searchField(width, controlsRow.length, r);
    // An editable field's capsule takes the field's own height (measured), so the hand-over draws the same capsule.
    const restField = place(
      isField
        ? {
            ...laidField,
            height:
              fieldBoxHeight > 0 ? fieldBoxHeight : Math.max(TARGET, r.field),
          }
        : laidField,
    );
    const end = place(collapsedSlot(SEARCH) ?? restField);
    const dx = placed(0, end.midX - restField.midX);
    const dy = placed(0, end.midY - restField.midY);
    const fieldBox = {
      left: restField.midX - restField.width / 2,
      top: restField.midY - restField.height / 2,
      width: restField.width,
      height: restField.height,
      borderRadius: restField.height / 2,
    };
    const glyphRest = a.isRTL
      ? restField.midX + restField.width / 2 - a.tokens.space.s3 - TARGET / 4
      : restField.midX - restField.width / 2 + a.tokens.space.s3 + TARGET / 4;
    // An editable field hands over to the header's capsule over the first points of the scroll (under Reduce Motion at
    // the halfway swap): `handIn` brings the capsule and its glyph in, the field leaves as it comes.
    const handIn = isField
      ? reduced
        ? scrollY.interpolate({
            inputRange: [0, half, half + 0.01],
            outputRange: [0, 0, 1],
            extrapolate: 'clamp',
          })
        : scrollY.interpolate({
            inputRange: [0, Math.min(FIELD_HANDOFF, half)],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          })
      : null;
    const handOut =
      handIn !== null
        ? handIn.interpolate({inputRange: [0, 1], outputRange: [1, 0]})
        : null;
    const withHand = (
      opacity: Animated.AnimatedInterpolation<number> | number,
    ) => (handIn !== null ? Animated.multiply(handIn, opacity) : opacity);
    const editable =
      isField && field !== null ? (
        // The app's field as given (its Cancel, clear, end content and presentation are its own), centred on the controls
        // row from the gutter to the controls (to the row's end while it shows its way out).
        <Animated.View
          pointerEvents={collapsed ? 'none' : 'box-none'}
          {...hidden(collapsed)}
          style={[
            s.part,
            s.fieldSlot,
            {
              left: restField.midX - restField.width / 2,
              width: restField.width,
              top: r.controlsY - TARGET,
              height: TARGET * 2,
              opacity: handOut ?? 1,
              transform: [{translateX: dx}, {translateY: dy}],
            },
          ]}
          {...(id !== undefined ? {testID: `${id}-search-field-slot`} : null)}>
          <View
            onLayout={event => {
              const next = Math.round(event.nativeEvent.layout.height);
              setFieldBoxHeight(previous =>
                previous === next ? previous : next,
              );
            }}>
            {React.cloneElement(
              field.element as React.ReactElement<
                FloatingSearchFieldProps & {id?: string}
              >,
              {
                ref: fieldRef,
                onFocus: () => {
                  setEditing(true);
                  latestField.current.onFocus?.();
                },
                onBlur: () => {
                  setEditing(false);
                  latestField.current.onBlur?.();
                },
                ...(id !== undefined &&
                (field.element.props as {id?: string}).id === undefined
                  ? {id: `${id}-search-field`}
                  : null),
              },
            )}
          </View>
        </Animated.View>
      ) : null;
    searchParts = (
      <>
        {/* The muted capsule narrows toward the circle and fades as the glass circle takes its place. */}
        <Animated.View
          pointerEvents="none"
          style={[
            s.part,
            s.muted,
            fieldBox,
            {
              opacity: withHand(faded(placed(1, 0))),
              transform: [
                {translateX: dx},
                {translateY: dy},
                {scaleX: placed(1, TARGET / restField.width)},
                {scaleY: placed(1, TARGET / restField.height)},
              ],
            },
          ]}
        />
        {morphs ? null : (
          <Animated.View
            pointerEvents="none"
            style={[
              s.target,
              {
                opacity: faded(placed(0, 1)),
                transform: [
                  {translateX: end.midX - TARGET / 2},
                  {translateY: end.midY - TARGET / 2},
                  {scale: placed(REST_CIRCLE / TARGET, 1)},
                ],
              },
            ]}>
            <View style={s.face}>{glass(TARGET / 2)}</View>
          </Animated.View>
        )}
        {/* The placeholder is drawing only: the press targets below carry the search's spoken name (no second element). An
            editable field draws its own. */}
        {isField ? null : (
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              s.field,
              fieldBox,
              {
                opacity: faded(leaving(0.4)),
                transform: [{translateX: dx}, {translateY: dy}],
              },
            ]}>
            <View style={{width: TARGET / 2}} />
            {/* One line, shrinking to fit down to half its size (the reference app's .minimumScaleFactor(0.5)), so the full
              placeholder shows at large text sizes instead of being cut. */}
            <View style={s.placeholderBox}>
              <Text
                type="body"
                color="secondary"
                maxLines={1}
                hasShrinkToFit
                minimumScale={SEARCH_PLACEHOLDER_MIN_SCALE}
                {...(id !== undefined
                  ? {id: `${id}-search-placeholder`}
                  : null)}>
                {search.placeholder}
              </Text>
            </View>
          </Animated.View>
        )}
        <Animated.View
          pointerEvents="none"
          style={[
            s.target,
            {
              opacity: withHand(fade ?? 1),
              transform: [
                {
                  translateX: placed(
                    glyphRest - TARGET / 2,
                    end.midX - TARGET / 2,
                  ),
                },
                {
                  translateY: placed(
                    restField.midY - TARGET / 2,
                    end.midY - TARGET / 2,
                  ),
                },
                {scale: placed(0.85, 1)},
              ],
            },
          ]}>
          <IconFrameContext.Provider value={GLYPH}>
            <Icon
              icon="search"
              size="md"
              color={collapsed ? 'primary' : 'secondary'}
            />
          </IconFrameContext.Provider>
        </Animated.View>
        {/* One press target at a time: the field at rest (an editable field is its own target), the circle collapsed. */}
        {isField ? (
          editable
        ) : (
          <Pressable
            onPress={search.onPress}
            accessibilityRole="search"
            accessibilityLabel={search.accessibilityLabel ?? search.placeholder}
            pointerEvents={collapsed ? 'none' : 'auto'}
            {...hidden(collapsed)}
            {...(id !== undefined ? {testID: `${id}-search`} : null)}
            style={[
              s.part,
              fieldBox,
              {
                height: Math.max(TARGET, restField.height),
                top: restField.midY - Math.max(TARGET, restField.height) / 2,
              },
            ]}
          />
        )}
        <Pressable
          onPress={search.onPress}
          accessibilityRole="search"
          accessibilityLabel={search.accessibilityLabel ?? search.placeholder}
          pointerEvents={collapsed ? 'auto' : 'none'}
          {...hidden(!collapsed)}
          // The collapsed circle keeps its size at every text size (the resting field's words grow, so it needs none).
          {...largeContentProps(
            search.accessibilityLabel ?? search.placeholder,
          )}
          {...(id !== undefined ? {testID: `${id}-search-button`} : null)}
          style={[
            s.target,
            {
              transform: [
                {translateX: end.midX - TARGET / 2},
                {translateY: end.midY - TARGET / 2},
              ],
            },
          ]}>
          <LargeContentIcon icon="search" />
        </Pressable>
      </>
    );
    // With the morphing glass: one glass from the resting field's capsule to the collapsed circle, holding every part
    // above (the muted capsule as content, fading as the glass shows through).
    // At rest the muted capsule alone (no glass under it); the glass materializes once the header moves.
    if (morphs) {
      searchParts = morphGlass(
        'search-glass',
        morphShape(restField, restField.width, restField.height),
        morphShape(end, TARGET, TARGET),
        searchParts,
        moving,
        id !== undefined ? `${id}-search-glass` : undefined,
      );
    }
  }

  const titlePart = (
    <Animated.View
      key="title"
      pointerEvents="box-none"
      style={[
        s.part,
        a.isRTL ? s.fromEnd : s.fromStart,
        {
          maxWidth: limit,
          opacity: faded(1),
          transform: [
            {
              translateX: placed(
                titleX(origin.rest.x),
                titleX(origin.collapsed.x),
              ),
            },
            {
              translateY: placed(
                origin.rest.y - titleSize.height / 2,
                origin.collapsed.y - titleSize.height / 2,
              ),
            },
            {scale: placed(1, scale)},
          ],
        },
      ]}>
      <View onLayout={onTitleLayout} style={{maxWidth: limit}}>
        {titleNode}
      </View>
    </Animated.View>
  );
  const searchPart = (
    <React.Fragment key="search">{searchParts}</React.Fragment>
  );
  // Content props: a words button (a Button in endContent) rests and stays in the top row, its own glass capsule.
  const wordsPart = (item: FloatingWordsAction): React.ReactElement | null => {
    const key = wordsKey(item.key);
    const frame = v2Frame(key);
    if (frame === null) {
      return null;
    }
    const placedFrame = place(frame);
    const w = wordsWidthByKey[key] ?? TARGET;
    const disabled = item.isDisabled === true;
    return (
      <View
        key={key}
        pointerEvents="box-none"
        style={[
          s.part,
          {left: placedFrame.midX - w / 2, top: placedFrame.midY - TARGET / 2},
        ]}
        onLayout={event => {
          const next = Math.round(event.nativeEvent.layout.width);
          setWordsWidths(previous =>
            previous[item.key] === next
              ? previous
              : {...previous, [item.key]: next},
          );
        }}>
        <Pressable
          onPress={item.onClick}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={item.accessibilityLabel ?? item.label}
          accessibilityState={{disabled}}
          {...largeContentProps(item.label)}
          {...(item.id !== undefined ? {testID: item.id} : null)}>
          <GlassSurface
            paintState={paintState}
            isInteractive
            cornerRadius="capsule"
            {...(item.prominent === true
              ? {
                  tint: a.tokens.color.accent,
                  ...(paintState.paint !== 'glass' &&
                  paintState.paint !== 'native'
                    ? {fill: a.tokens.color.accent}
                    : null),
                }
              : null)}
            style={s.wordsTarget}>
            <RNText
              style={[
                s.words,
                item.prominent === true ? s.wordsProminent : null,
              ]}
              numberOfLines={1}
              {...textRamp('label')}>
              {item.label}
            </RNText>
          </GlassSurface>
        </Pressable>
      </View>
    );
  };
  const wordsParts = words
    .map(wordsPart)
    .filter((part): part is React.ReactElement => part !== null);
  // Content props: at 98 % the trailing glyphs become one capsule spanning their slots (the platform's glass union on
  // iOS, one outlined capsule on Android): it materializes as each glyph's own glass leaves; a words button stays apart.
  let mergeCapsule: React.ReactNode = null;
  if (v2 !== null && imageKeys.length > 1) {
    const frames = imageKeys
      .map(key => collapsedSlot(key))
      .filter((frame): frame is Frame => frame !== null)
      .map(place);
    if (frames.length > 1) {
      const left = Math.min(...frames.map(frame => frame.midX - TARGET / 2));
      const right = Math.max(...frames.map(frame => frame.midX + TARGET / 2));
      const box = {
        left,
        top: r.barY - TARGET / 2,
        width: right - left,
        height: TARGET,
      };
      mergeCapsule = morphs ? (
        <GlassSurface
          key="merged"
          paintState={paintState}
          pointerEvents="none"
          accessible={false}
          isInteractive
          isMaterialized={merged}
          cornerRadius="capsule"
          style={[s.part, s.capsule, box]}
          {...(id !== undefined ? {testID: `${id}-merged-capsule`} : null)}
        />
      ) : (
        <Animated.View
          key="merged"
          pointerEvents="none"
          style={[s.part, box, {opacity: mergeTimed.progress}]}
          {...(id !== undefined ? {testID: `${id}-merged-capsule`} : null)}>
          <GlassSurface
            paintState={paintState}
            pointerEvents="none"
            accessible={false}
            isInteractive
            cornerRadius="capsule"
            style={[s.capsule, {width: box.width}]}
          />
        </Animated.View>
      );
    }
  }
  // Reading order follows the rows on screen: at rest the bar's buttons, the title, the search, the controls; collapsed
  // the title, the search, then the collapsed row's buttons. One keyed list, so a button that changes place at the
  // collapse crossing is moved, not remounted.
  const parts = collapsed
    ? [titlePart, searchPart, ...collapsedOrder.map(action), ...wordsParts]
    : [
        ...barRow.map(action),
        ...wordsParts,
        titlePart,
        searchPart,
        ...controlsRow.map(action),
      ];

  return (
    <View
      {...baseProps}
      pointerEvents="box-none"
      style={[
        s.root,
        isScreen && s.screen,
        {
          paddingTop: top,
          paddingLeft: sideLeft,
          paddingRight: sideRight,
          height: top + height,
        },
        baseProps.style,
      ]}>
      <View
        pointerEvents="box-none"
        style={{height}}
        onLayout={event =>
          setWidth(Math.round(event.nativeEvent.layout.width))
        }>
        {leading !== undefined && leading !== null ? (
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              s.part,
              s.leading,
              {
                opacity: leaving(0.4),
                transform: [
                  {translateX: a.isRTL ? width - GUTTER - TARGET : GUTTER},
                  {translateY: r.barY - TARGET / 2},
                ],
              },
            ]}>
            {leading}
          </Animated.View>
        ) : null}
        {/* The collapsed title's pill: glass behind the shrunk title, travelling with it. Mounted once the header is past
            halfway (and the title measured), at full opacity: a glass view created inside a part at opacity 0 and faded
            in never draws its glass on iOS 26 (device probe: the pill painted, the list showed straight through it; opened
            already collapsed, the glass drew). It grows in from the title instead of fading. */}
        {titleSize.width > 0 && morphs ? (
          // The pill's glass reshaping natively from the title's resting frame to the collapsed pill (no transform on it),
          // kept mounted and materialized (UIKit's animation) once the header is past halfway.
          <GlassSurface
            key="pill"
            paintState={paintState}
            pointerEvents="none"
            isMaterialized={collapsed}
            morph={{from: pillFrom, to: pillTo}}
            progress={progress}
            {...(id !== undefined ? {testID: `${id}-title-pill`} : null)}
            style={[s.part, cover]}
          />
        ) : collapsed && titleSize.width > 0 ? (
          <Animated.View
            key={`pill-${Math.round(pillWidth)}`}
            pointerEvents="none"
            {...(id !== undefined ? {testID: `${id}-title-pill`} : null)}
            style={[
              s.part,
              {
                width: pillWidth,
                height: TARGET,
                transform: [
                  {
                    translateX: placed(
                      pillLeft(origin.rest.x),
                      pillLeft(origin.collapsed.x),
                    ),
                  },
                  {
                    translateY: placed(
                      origin.rest.y - TARGET / 2,
                      origin.collapsed.y - TARGET / 2,
                    ),
                  },
                ],
              },
            ]}>
            <PillFace
              style={[s.pillFace, {width: pillWidth}]}
              reduced={reduced}>
              {glass(TARGET / 2)}
            </PillFace>
          </Animated.View>
        ) : null}
        {mergeCapsule}
        {groupsGlass ? (
          // One glass container (the 4 pt gaps equal its spacing: separate at rest, blending as parts come together).
          <GlassGroup
            paintState={paintState}
            spacing={SPACING}
            pointerEvents="box-none"
            style={[s.part, cover]}
            {...(id !== undefined ? {testID: `${id}-glass-group`} : null)}>
            {parts}
          </GlassGroup>
        ) : (
          parts
        )}
      </View>
    </View>
  );
}

/** The pill's face: grows in from 0.85 when it mounts (never fades: its glass must be created visible). */
function PillFace({
  style,
  reduced,
  children,
}: {
  style: React.ComponentProps<typeof View>['style'];
  reduced: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const grow = React.useRef(new Animated.Value(reduced ? 1 : 0.85)).current;
  // The theme's `quick` spring (theme/springs), no overshoot; a scale, so unitless rest thresholds (it eases the whole way).
  const quick = useSpring('quick');
  React.useEffect(
    () => {
      if (reduced) {
        return;
      }
      Animated.spring(grow, {
        toValue: 1,
        useNativeDriver: true,
        ...quick.config({rest: SPRING_REST_UNITLESS}),
      }).start();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- grows once, on mount
    [grow, reduced],
  );
  return (
    <Animated.View style={[style, {transform: [{scale: grow}]}]}>
      {children}
    </Animated.View>
  );
}

FloatingHeaderView.astryxPart = 'FloatingHeader';
