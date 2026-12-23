// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader — the screen header an app draws with any router (or none), on the chrome glass. `variant="floating"` draws
 * it with nothing behind it: the app's mark in `startContent`, the top row's buttons in `endContent`, a row of
 * `controls`.
 * @input title, variant ("standard", "floating"), titleDisplayMode ("large", "inline"), subtitle, titleMenu, titleMenuTitle, titleAccessibilityLabel,
 *   titleContent (large/inline: custom content in the bar's title position, e.g. a capsule title),
 *   startContent / endContent (the app's IconButton, Button, ButtonGroup and DropdownMenu, drawn in the bar's glass look),
 *   controls (floating), search (placeholder; onPress or
 *   value/onChange/onSubmit/onCancel, autoCapitalize, cancelLabel, hasAutoFocus, hidesWhenScrolling — false keeps the row
 *   below the bar and draws no circle — and obscuresBackground: a dim under the row while the field is edited and empty),
 *   searchEndContent (icon buttons beside the search field; it wins over `controls`), scrollEdge ("soft",
 *   "hard", "none"), scrollSource / scrollY, placement, onHeightChange, onCollapsedChange (at the collapse crossings);
 *   id/isHidden
 * @output iOS: the bar row (the start and end content on the chrome glass, a ButtonGroup as one capsule, the title centred), the large
 *   title's row under it and the search row (the search field). As the screen scrolls the large title rises away and the
 *   bar's title fades in; the search capsule rises and reshapes into a circle (GlassView `morph` + `progress` on the
 *   native driver where the engine has it) while the bar's own search circle materializes beside the trailing group
 *   (UIKit's materialize). Nothing is drawn behind the bar but the scroll edge: the platform's (ScrollEdgeView: the
 *   scroll view's edge effect follows the bar) or a drawn page-colour band fading in. Android: Material 3's top app bar
 *   (64 dp; large: an 88 dp expanded row collapsing with the scroll; the container turns muted once content passes
 *   under). `floating`: the same parts with nothing behind them, the controls row's circles rising into the collapsed
 *   row; a field element in `search` (`<SearchInput>`) is drawn in its controls row and edited there. With the content
 *   props (`startContent`, `endContent`, a `search` element) the field instead keeps its whole capsule as it rises and
 *   fades, and at the collapse crossing the search button and `searchEndContent`'s buttons materialize in the bar (timed,
 *   never scrubbed), sharing `endContent`'s glass capsule on iOS (iOS 26's one glass per bar edge) and as plain icon
 *   buttons on Android, whose 72 dp search row keeps 8 dp around the field and whose band closes only once the field has
 *   faded; the floating variant keeps `endContent` in its top-row slots, materializes its Search button at 30 % of the
 *   collapse and merges the trailing glyphs into one capsule at 98 %. A heading for the title (a title-menu trigger when
 *   it has a menu); every button is the app's own IconButton or Button in the bar's look; parts that rose away take no
 *   touches and leave the accessibility tree.
 * @position over the top of a screen whose content scrolls under it (`placement="screen"`), the content leaving
 *   `onHeightChange`'s height clear and feeding the screen's chrome scroll source (`useChromeScroll`); a stack
 *   navigator's `header` render prop returns `AppHeader.ForNavigation`
 * RN/system control: UINavigationBar (a router's native stack) is the system's to draw and takes only its own items;
 *   this header is drawn with the library's parts on the platform's glass, and asks the platform for the scroll edge.
 * Composition: the app's IconButton, Button and ButtonGroup (in the bar's look), the search field, DropdownMenu (title
 *   menu), GlassSurface; every scroll-linked motion is an
 *   interpolation of the screen's offset on the native driver. Under Reduce Motion each part swaps halfway instead of
 *   moving; under Reduce Transparency / Increase Contrast the glass is solid (GlassSurface).
 */
import React from 'react';
import {
  Animated,
  Text as RNText,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {BarButtonGroupView, renderBarButton} from './internal/barButtonGroup';
import {BarButtonSharedContext} from './internal/barButton';
import {BAR_TARGET} from '../BarButton/BarButton.styles';
import type {BarButtonItem} from '../BarButton/internal/props';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {useStrings} from '../i18n/strings';
import {FloatingHeaderView} from './internal/floatingHeader';
import type {FloatingHeaderAction} from '../FloatingHeader/internal/props';
import {FloatingSearchFieldContext} from '../FloatingHeader/internal/field';
import {FloatingMotionV2Context, wordsKey} from '../FloatingHeader/internal/v2';
import type {InputHandle} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {CoreSizeScope} from '../internal/mobileSizing';
import {baseTargetProps} from '../internal/base';
import {IconFrameContext} from '../internal/iconFrame';
import {
  GlassSurface,
  useGlassPaint,
} from '../platform/capabilities/GlassSurface';
import type {ResolvedChromeConfig} from '../platform/chromeConfig';
import {
  useChromeScroll,
  useWarnUnfedChromeScroll,
} from '../platform/chromeScroll';
import {BarGroupLayoutContext} from '../internal/barGroupLayout';
import {BarTitleMeasureContext} from '../internal/barTitleMeasure';
import {LargeContentIcon, largeContentProps} from '../internal/largeContent';
import {isIOS} from '../platform/constants';
import {useInsets} from '../platform/insets';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {Pressable} from '../platform/Pressable';
import {SearchBarView} from './internal/searchBar';
import {searchBarHeight} from '../SearchBar/SearchBar.styles';
import {
  SearchFieldRefContext,
  type SearchFieldInstance,
} from '../SearchBar/internal/fieldRef';
import {SearchBarFillContext} from '../SearchBar/internal/fill';
import {searchFieldFill} from '../SearchField/internal/fill';
import {
  JOINED_GLYPH,
  MATERIALIZE_FROM,
  m3BarFills,
  timedDuration,
  useLeaving,
  useOnChange,
  useTimed,
  useTimedNumber,
} from './internal/motion';
import {HeaderSearchScrim} from './internal/searchScrim';
import {
  atDefaultTextSize,
  scaledLineHeight,
  textRamp,
} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import type {AppHeaderCoreProps} from './AppHeader.contract';
import {BarContentContext} from '../internal/barContent';
import {
  BAR_CONTENT,
  becomesScreenBar,
  resolveHeaderProps,
  usesDeprecatedProps,
} from './internal/content';
import {
  createHeaderStore,
  HeaderPlacementContext,
  HeaderScreenContext,
  HeaderSlotContext,
  resolvedHeaderRenderer,
  type HeaderScreenBar,
  type ResolvedHeaderProps,
} from './internal/screenBar';
import {
  BAR_ROW,
  HEADER_ROW_ROOM,
  JOINED_CAPSULE_PAD,
  LARGE_ROW,
  M3_BAR_ROW,
  M3_LARGE_ROW,
  M3_SEARCH_ROW_ROOM,
  SEARCH_ROW,
  useHeaderStyles,
} from './AppHeader.styles';
import {HeaderScrollEdge} from './internal/edge';
import {HeaderHeightReportContext} from './internal/heightReport';
import {HeaderCollapseReportContext} from '../internal/headerCollapse';
import {sameProps} from './internal/sameProps';
import {barTitlePlacement} from './internal/barSides';
import {requiredPress} from '../internal/pressProps';
import type {AppHeaderInternalProps} from './internal/dataProps';

export type AppHeaderProps = AppHeaderCoreProps & RNBaseProps;

let warnedNoScroll = false;

/** One development warning: the collapsed search circle cannot scroll back, as no scroll view is known to the source. */
function warnNoScrollView(): void {
  if (warnedNoScroll) {
    return;
  }
  warnedNoScroll = true;
  console.warn(
    'Astryx: AppHeader could not scroll back to its search field: no scroll view is known to the chrome scroll source. Spread `scrollProps` on the list (merge your own ref with `scrollProps.ref`), or give it `ref={scroll.scrollViewRef}`.',
  );
}

let warnedInert = false;

/** One development warning for a search that does nothing (neither a starter's `onPress` nor a field's `value`). */
function warnInertSearch(): void {
  if (warnedInert) {
    return;
  }
  warnedInert = true;
  console.warn(
    "Astryx: AppHeader `search` has neither `onPress` (a starter) nor `value` and `onChange` (a field), so pressing it does nothing. In a navigator, pass AppHeader.ForNavigation `onSearch` or the screen's `astryxHeader.search`.",
  );
}

/**
 * The header's rows and its collapse travel (pure: tested without a renderer). The large title's and the search's rows
 * keep their base heights unless their content (`measured`: the large title's words plus the row's room; the search
 * bar's height plus its room) is more than a dp taller, as at large text sizes; then they grow to it. Within a dp of
 * the base is the base: a laid-out line is a third of a dp over its token on a 3× screen, and the default size must
 * lay out at the base height. The bar row keeps its height at every size, as UIKit's inline bar does (its title
 * truncates; its controls show the large content viewer). A search that does not hide when scrolling
 * (`searchHides` false) stays below the bar: its row is not part of the travel.
 */
export function headerLayout(
  ios: boolean,
  variant: 'large' | 'inline',
  hasSearch: boolean,
  measured: {
    readonly large?: number | undefined;
    readonly search?: number | undefined;
  } = {},
  searchHides = true,
): {bar: number; large: number; search: number; rest: number; travel: number} {
  const bar = ios ? BAR_ROW : M3_BAR_ROW;
  const grow = (base: number, content: number | undefined) =>
    content !== undefined && content > base + 1
      ? Math.ceil(content - 0.01)
      : base;
  const large =
    variant === 'large'
      ? grow(ios ? LARGE_ROW : M3_LARGE_ROW, measured.large)
      : 0;
  const search = hasSearch ? grow(SEARCH_ROW, measured.search) : 0;
  return {
    bar,
    large,
    search,
    rest: bar + large + search,
    travel: large + (searchHides ? search : 0),
  };
}

/** A bar item that draws a button (not a spacer, not hidden). */
function isButtonItem(
  item: BarButtonItem,
): item is Exclude<BarButtonItem, {type: 'spacer'}> {
  return item.type !== 'spacer' && item.hidden !== true;
}

/** An icon button that shares the trailing edge's glass (iOS 26): a glyph, neither prominent nor drawing its own glass. */
function isCapsuleImage(item: BarButtonItem): boolean {
  return (
    isButtonItem(item) &&
    item.icon !== undefined &&
    item.prominent !== true &&
    item.sharesBackground !== false &&
    item.hidesSharedBackground !== true
  );
}

/** Bar items as FloatingHeader actions (the floating variant): items with a glyph, not spacers; `rest` is their row. */
export function floatingActions(
  items: readonly BarButtonItem[],
  rest: 'bar' | 'controls',
): FloatingHeaderAction[] {
  const actions: FloatingHeaderAction[] = [];
  for (const item of items) {
    if (
      item.type === 'spacer' ||
      item.icon === undefined ||
      item.hidden === true
    ) {
      continue;
    }
    const common = {
      key: item.id,
      label: item.accessibilityLabel ?? item.label,
      icon: item.icon,
      rest,
      ...(item.isSelected !== undefined ? {isSelected: item.isSelected} : null),
      ...(item.badge !== undefined ? {badge: item.badge} : null),
      ...(item.badgeLabel !== undefined ? {badgeLabel: item.badgeLabel} : null),
      ...(item.isDisabled !== undefined ? {isDisabled: item.isDisabled} : null),
      ...(item.staysWhenCollapsed !== undefined
        ? {staysWhenCollapsed: item.staysWhenCollapsed}
        : null),
      ...(item.badgeLook !== undefined ? {badgeLook: item.badgeLook} : null),
      ...(item.badgePlacement !== undefined
        ? {badgePlacement: item.badgePlacement}
        : null),
      ...(item.glyphId !== undefined ? {glyphId: item.glyphId} : null),
      ...(item.badgeId !== undefined ? {badgeId: item.badgeId} : null),
      // The item's id is the action's test id (an app's own: `library-filter`).
      id: item.id,
    };
    actions.push(
      item.type === 'menu'
        ? {
            ...common,
            menuItems: item.menu,
            ...(item.menuTitle !== undefined
              ? {menuTitle: item.menuTitle}
              : null),
          }
        : {...common, onClick: requiredPress(item)},
    );
  }
  return actions;
}

/**
 * One side of the bar: its items as one BarButtonGroup (unchanged from the item-data header), then the views the content
 * hosts (anything that is not a bar button), measured together for the title's placement. Null when the side is empty.
 */
function barSide(
  items: readonly BarButtonItem[] | undefined,
  views: readonly React.ReactElement[] | undefined,
  onLayout: (event: LayoutChangeEvent) => void,
  id: string | undefined,
  hostedStyle: StyleProp<ViewStyle>,
): React.JSX.Element | null {
  const hasItems = items !== undefined && items.length > 0;
  const hasViews = views !== undefined && views.length > 0;
  if (!hasItems && !hasViews) {
    return null;
  }
  const group = hasItems ? (
    <BarButtonGroupView
      items={[...items]}
      {...(id !== undefined ? {id} : null)}
    />
  ) : null;
  if (!hasViews) {
    return (
      <BarGroupLayoutContext.Provider value={onLayout}>
        {group}
      </BarGroupLayoutContext.Provider>
    );
  }
  return (
    <View pointerEvents="box-none" style={hostedStyle} onLayout={onLayout}>
      <BarGroupLayoutContext.Provider value={null}>
        {group}
      </BarGroupLayoutContext.Provider>
      <BarContentContext.Provider value={BAR_CONTENT}>
        {views.map((view, index) =>
          view.key !== null
            ? view
            : React.cloneElement(view, {key: `view-${index}`}),
        )}
      </BarContentContext.Provider>
    </View>
  );
}

/** The expanded row's frame: a clipping frame of the row's height where it `clips` (Android), else the row alone. */
function LargeRowFrame({
  clips,
  height,
  style,
  testID,
  children,
}: {
  clips: boolean;
  height: number;
  style: StyleProp<ViewStyle>;
  testID?: string;
  children: React.ReactNode;
}): React.JSX.Element {
  if (!clips) {
    return <>{children}</>;
  }
  return (
    <View
      pointerEvents="box-none"
      style={[style, {height}]}
      {...(testID !== undefined ? {testID} : null)}>
      {children}
    </View>
  );
}

// The rest binding gives the inspector a props object of its own to tag (React's props object is frozen).
export function AppHeader({
  ...props
}: AppHeaderProps): React.JSX.Element | null {
  // The base props (tagged by the inspector) pass on to the variant's host (FloatingHeader's, or the bar's root).
  useInspectable('AppHeader', props);
  const screen = React.useContext(HeaderScreenContext);
  const inSlot = React.useContext(HeaderSlotContext);
  // In a sheet or a layer a content header is the sheet's top (in the layout flow); a data-props header keeps its own.
  const placement = React.useContext(HeaderPlacementContext);
  // The header as the library's own callers may hand it data (internal/dataProps.ts).
  const data = props as AppHeaderInternalProps;
  const resolved = useResolvedHeader(
    data,
    placement !== undefined &&
      props.placement === undefined &&
      props.collapseWith === undefined &&
      !usesDeprecatedProps(data)
      ? placement
      : undefined,
  );
  // Inside a stack screen's content the header is the screen's bar: the stack draws it (the platform's bar under
  // render="system"). A header that names where it draws (`placement`, `collapseWith`) or uses the item-data props
  // draws in place.
  if (screen !== null && !inSlot && becomesScreenBar(data)) {
    return (
      <ScreenBarHeader
        resolved={resolved}
        render={props.render ?? 'auto'}
        screen={screen}
      />
    );
  }
  if (__DEV__ && props.render === 'system' && !inSlot) {
    warnSystemOutsideStack();
  }
  return <ResolvedHeader {...resolved} />;
}

AppHeader.astryxPart = 'AppHeader';

/** AppHeader as the library's own callers render it with data (internal/dataProps.ts): the router's drawn header. */
const AppHeaderWithData = AppHeader as unknown as (
  props: AppHeaderInternalProps,
) => React.JSX.Element | null;

/** The header drawn from its resolved props (the variants), in place or in a stack's header slot. */
function ResolvedHeader(props: ResolvedHeaderProps): React.JSX.Element {
  // The bar and what it holds keep the theme's sizes and type without the mobile size layer (internal/mobileSizing).
  return (
    <CoreSizeScope>
      <ResolvedHeaderBody {...props} />
    </CoreSizeScope>
  );
}

function ResolvedHeaderBody({
  variant,
  subtitle,
  leading,
  leadingViews,
  trailingViews,
  controls,
  mark,
  titleContent,
  searchElement,
  ...shared
}: ResolvedHeaderProps): React.JSX.Element {
  if (variant === 'floating') {
    if (__DEV__ && trailingViews !== undefined && trailingViews.length > 0) {
      warnFloatingViews();
    }
    return (
      <MemoFloatingVariant
        {...shared}
        {...(controls !== undefined ? {controls} : null)}
        {...(mark !== undefined ? {mark} : null)}
        {...(searchElement !== undefined ? {searchElement} : null)}
      />
    );
  }
  return (
    <MemoBarVariant
      {...shared}
      variant={variant}
      {...(controls !== undefined && controls.length > 0 ? {controls} : null)}
      {...(subtitle !== undefined ? {subtitle} : null)}
      {...(leading !== undefined ? {leading} : null)}
      {...(titleContent !== undefined ? {titleContent} : null)}
      {...(leadingViews !== undefined && leadingViews.length > 0
        ? {leadingViews}
        : null)}
      {...(trailingViews !== undefined && trailingViews.length > 0
        ? {trailingViews}
        : null)}
    />
  );
}

/** The resolved props, kept while the props are the same in content (so a screen's re-render with equal props reuses them). */
function useResolvedHeader(
  props: AppHeaderInternalProps,
  placement: 'screen' | 'inline' | undefined,
): ResolvedHeaderProps {
  const last = React.useRef<{
    props: AppHeaderInternalProps;
    placement: 'screen' | 'inline' | undefined;
    resolved: ResolvedHeaderProps;
  } | null>(null);
  if (
    last.current === null ||
    last.current.placement !== placement ||
    !sameProps(last.current.props, props)
  ) {
    const resolved = resolveHeaderProps(props);
    last.current = {
      props,
      placement,
      resolved: placement !== undefined ? {...resolved, placement} : resolved,
    };
  }
  return last.current.resolved;
}

let warnedSystem = false;
/** One development warning: `render="system"` outside a stack (no platform bar to give it). */
function warnSystemOutsideStack(): void {
  if (warnedSystem) {
    return;
  }
  warnedSystem = true;
  console.warn(
    'Astryx: AppHeader render="system" is drawn here: outside a stack screen the platform has no bar to give it. Render the header inside a stack screen for the platform\'s bar.',
  );
}

let warnedFloatingViews = false;
/** One development warning: views in a floating header's `endContent` (its top row draws bar buttons only). */
function warnFloatingViews(): void {
  if (warnedFloatingViews) {
    return;
  }
  warnedFloatingViews = true;
  console.warn(
    'Astryx: AppHeader variant="floating" draws only IconButton, Button and DropdownMenu in `endContent`; other elements there are not shown.',
  );
}

/**
 * A header that is its stack screen's bar: declares itself to the screen (the stack draws the bar from its newest
 * props) and draws nothing here, or draws in place over the screen with the platform's bar hidden (`floating`, or
 * `render="drawn"` in a stack of platform bars).
 */
function ScreenBarHeader({
  resolved,
  render,
  screen,
}: {
  resolved: ResolvedHeaderProps;
  render: 'auto' | 'system' | 'drawn';
  screen: HeaderScreenBar;
}): React.JSX.Element | null {
  const inPlace =
    screen.render === 'system' &&
    (resolved.variant === 'floating' || render === 'drawn');
  if (__DEV__ && screen.render === 'drawn' && render === 'system') {
    warnSystemInDrawnStack();
  }
  const store = React.useRef<ReturnType<typeof createHeaderStore> | null>(null);
  if (store.current === null) {
    store.current = createHeaderStore(resolved);
  }
  const own = store.current;
  React.useLayoutEffect(() => {
    own.set(resolved);
  });
  const mode = inPlace ? 'inPlace' : 'bar';
  React.useLayoutEffect(() => {
    screen.declare(own, mode);
  }, [screen, own, mode]);
  React.useLayoutEffect(() => () => screen.declare(null, 'bar'), [screen]);
  return inPlace ? <ResolvedHeader {...resolved} /> : null;
}

let warnedSystemInDrawn = false;
/** One development warning: `render="system"` in a drawn stack (the stack draws every screen's bar). */
function warnSystemInDrawnStack(): void {
  if (warnedSystemInDrawn) {
    return;
  }
  warnedSystemInDrawn = true;
  console.warn(
    'Astryx: AppHeader render="system" in a drawn stack is drawn: the stack draws its screens\' bars. Give the navigator render="system" for the platform\'s bar.',
  );
}

// The variants re-render only when their props change in content (internal/sameProps): a screen re-rendering with new
// arrays or objects of the same items (a store update; an inline `search` object or `mark` element) leaves the header
// alone, so no part redoes its work (its icons, glass, presses and animated bindings) on each screen render.
const MemoFloatingVariant = React.memo(FloatingVariant, sameProps);
const MemoBarVariant = React.memo(BarVariant, sameProps);

// The stack's header slot draws a screen's AppHeader from its resolved props (navigation/stack/headerScreenBar).
resolvedHeaderRenderer.render = props => <ResolvedHeader {...props} />;

type FloatingVariantProps = Omit<
  ResolvedHeaderProps,
  | 'variant'
  | 'subtitle'
  | 'leading'
  | 'titleContent'
  | 'leadingViews'
  | 'trailingViews'
>;
type BarVariantProps = Omit<
  ResolvedHeaderProps,
  'variant' | 'mark' | 'searchElement'
> & {variant: 'large' | 'inline'};

function FloatingVariant({
  title,
  titleMenu,
  titleMenuTitle,
  titleAccessibilityLabel,
  collapsedTitleMenu,
  trailing = [],
  controls = [],
  mark,
  search,
  searchElement,
  scrollEdge = 'none',
  scrollSource,
  scrollY,
  placement,
  onHeightChange,
  onCollapsedChange,
  motion,
  ...base
}: FloatingVariantProps): React.JSX.Element {
  const own = useChromeScroll();
  useWarnUnfedChromeScroll(
    'AppHeader',
    scrollSource !== undefined || scrollY !== undefined,
  );
  const source = scrollSource ?? own;
  const reduced = useAstryx().isReduceMotion;
  // A field in the controls row (`search={<SearchInput …/>}`): drawn editable there; the collapsed Search circle scrolls
  // the list back to the top (the field's row returns) and then focuses it, as the standard header's circle does.
  const input = React.useRef<InputHandle | null>(null);
  const startField = React.useCallback(() => {
    if (!source.scrollToTop(!reduced) && __DEV__) {
      warnNoScrollView();
    }
    setTimeout(() => input.current?.focus(), reduced ? 0 : 350);
  }, [source, reduced]);
  const field = React.useMemo(
    () =>
      searchElement !== undefined ? {element: searchElement, input} : null,
    [searchElement],
  );
  const starterPress = field !== null ? startField : search?.onPress;
  // With a scroll edge the header sits inside the edge's wrapper, which spans its height (its parts stay inside it).
  const [height, setHeight] = React.useState(0);
  const latest = React.useRef(onHeightChange);
  latest.current = onHeightChange;
  // A drawn header slot around a screen-placed header (it lays out absolutely, so the slot measures nothing).
  const sink = React.useContext(HeaderHeightReportContext);
  const slot = React.useRef(placement !== 'inline' ? sink : null);
  slot.current = placement !== 'inline' ? sink : null;
  const reportHeight = React.useCallback((next: number) => {
    setHeight(next);
    latest.current?.(next);
    slot.current?.(next);
  }, []);
  const drawn = (
    <FloatingHeaderView
      {...base}
      title={title}
      {...(titleMenu !== undefined ? {titleMenuItems: titleMenu} : null)}
      {...(titleMenuTitle !== undefined ? {titleMenuTitle} : null)}
      {...(collapsedTitleMenu !== undefined
        ? {collapsedTitleMenuItems: collapsedTitleMenu}
        : null)}
      {...(titleAccessibilityLabel !== undefined
        ? {titleAccessibilityLabel}
        : null)}
      {...(mark !== undefined ? {leading: mark} : null)}
      {...(search !== undefined && starterPress !== undefined
        ? {
            search: {
              placeholder: search.placeholder,
              ...(search.accessibilityLabel !== undefined
                ? {accessibilityLabel: search.accessibilityLabel}
                : null),
              onPress: starterPress,
            },
          }
        : null)}
      actions={[
        ...floatingActions(trailing, 'bar'),
        ...floatingActions(controls, 'controls'),
      ]}
      scrollY={scrollY ?? source.scrollY}
      {...(placement !== undefined ? {placement} : null)}
      onHeightChange={reportHeight}
    />
  );
  // Content props (internal/v2): the top row stays, the field keeps its capsule, the Search button materializes and the
  // trailing glyphs merge (FloatingHeader reads the context); its words buttons are drawn in the top row too.
  const motionV2 = React.useMemo(() => {
    if (motion !== 'v2') {
      return null;
    }
    const buttons = trailing.filter(isButtonItem);
    const words = buttons
      .filter(item => item.icon === undefined && item.type !== 'menu')
      .map(item => ({
        key: item.id,
        label: item.label,
        ...(item.accessibilityLabel !== undefined
          ? {accessibilityLabel: item.accessibilityLabel}
          : null),
        onClick: requiredPress(item as Parameters<typeof requiredPress>[0]),
        ...(item.isDisabled === true ? {isDisabled: true} : null),
        ...(item.prominent === true ? {prominent: true} : null),
        id: item.id,
      }));
    const endOrder = buttons
      .filter(item => item.icon !== undefined || item.type !== 'menu')
      .map(item => (item.icon !== undefined ? item.id : wordsKey(item.id)));
    return {
      words,
      endOrder,
      ...(onCollapsedChange !== undefined ? {onCollapsedChange} : null),
    };
  }, [motion, trailing, onCollapsedChange]);
  const withField =
    field !== null ? (
      <FloatingSearchFieldContext.Provider value={field}>
        {drawn}
      </FloatingSearchFieldContext.Provider>
    ) : (
      drawn
    );
  const header =
    motionV2 !== null ? (
      <FloatingMotionV2Context.Provider value={motionV2}>
        {withField}
      </FloatingMotionV2Context.Provider>
    ) : (
      withField
    );
  if (scrollEdge === 'none') {
    return header;
  }
  return (
    <HeaderScrollEdge
      effect={scrollEdge}
      scrollViewNativeID={source.nativeID}
      scrollY={scrollY ?? source.scrollY}
      isScreen={placement !== 'inline'}
      height={height}>
      {header}
    </HeaderScrollEdge>
  );
}

function BarVariant({
  title,
  titleContent,
  variant,
  subtitle,
  titleMenu,
  titleMenuTitle,
  titleAccessibilityLabel,
  collapsedTitleMenu: _collapsedTitleMenu,
  leading,
  trailing,
  leadingViews,
  trailingViews,
  controls,
  search,
  scrollEdge = 'soft',
  scrollSource,
  scrollY: ownScrollY,
  placement = 'screen',
  onHeightChange,
  onCollapsedChange,
  motion,
  ...base
}: BarVariantProps): React.JSX.Element {
  const s = useHeaderStyles();
  const a = useAstryx();
  const ios = isIOS();
  const insets = useInsets();
  const paintState = useGlassPaint();
  const own = useChromeScroll();
  useWarnUnfedChromeScroll(
    'AppHeader',
    scrollSource !== undefined || ownScrollY !== undefined,
  );
  const source = scrollSource ?? own;
  const scrollY = ownScrollY ?? source.scrollY;
  const baseProps = baseTargetProps(base);
  const id = base.id;
  const isScreen = placement === 'screen';
  const top = isScreen ? insets.top : 0;
  // The large title's words (and subtitle), measured on the words themselves (no wrapper, so the default size lays out
  // at the base height): the row grows at large text sizes, where the title may wrap to two lines. A title menu's
  // trigger stays one line, so its row grows by its line's growth. The search bar's height is its own (`searchBarHeight`).
  const [words, setWords] = React.useState<{title?: number; subtitle?: number}>(
    {},
  );
  // The bar's groups' laid-out widths (BarGroupLayoutContext), with a half-dp hysteresis so a subpixel change never
  // re-lays the bar.
  const [groupWidths, setGroupWidths] = React.useState<{
    leading?: number;
    trailing?: number;
    bar?: number;
    title?: number;
    subtitle?: number;
  }>({});
  const measureGroup = React.useCallback(
    (key: 'leading' | 'trailing' | 'bar' | 'title' | 'subtitle') =>
      (event: LayoutChangeEvent) => {
        const next = event.nativeEvent.layout.width;
        setGroupWidths(previous =>
          previous[key] !== undefined &&
          Math.abs((previous[key] ?? 0) - next) < 0.5
            ? previous
            : {...previous, [key]: next},
        );
      },
    [],
  );
  const onLeadingLayout = React.useMemo(
    () => measureGroup('leading'),
    [measureGroup],
  );
  const onTrailingLayout = React.useMemo(
    () => measureGroup('trailing'),
    [measureGroup],
  );
  const onBarLayout = React.useMemo(() => measureGroup('bar'), [measureGroup]);
  const onTitleMeasure = React.useMemo(
    () => measureGroup('title'),
    [measureGroup],
  );
  const onSubtitleMeasure = React.useMemo(
    () => measureGroup('subtitle'),
    [measureGroup],
  );
  const measureWords =
    (key: 'title' | 'subtitle') => (event: LayoutChangeEvent) => {
      const next = event.nativeEvent.layout.height;
      setWords(previous =>
        previous[key] !== undefined &&
        Math.abs((previous[key] ?? 0) - next) < 0.5
          ? previous
          : {...previous, [key]: next},
      );
    };
  const largeRoom = ios
    ? HEADER_ROW_ROOM * 2
    : HEADER_ROW_ROOM + (s.m3LargeRow.paddingBottom as number);
  const hasTitleMenu = titleMenu !== undefined && titleMenu.length > 0;
  const titleHeight = hasTitleMenu
    ? scaledLineHeight(a, {heading: 1})
    : words.title;
  const subtitleHeight = subtitle !== undefined ? words.subtitle : 0;
  const measuredLarge =
    titleHeight !== undefined && subtitleHeight !== undefined
      ? titleHeight + subtitleHeight + largeRoom
      : undefined;
  // `hidesWhenScrolling` false: the search row rises with the large title, then stays below the bar (it never collapses
  // into the bar's circle, which is then not drawn).
  const searchHides = search?.hidesWhenScrolling !== false;
  // The content props' motion (internal/motion): the field keeps its capsule, and the buttons that take its place join
  // the bar at the collapse crossing (timed). `searchEndContent`'s buttons sit beside the field; with them alone the
  // search row is theirs.
  const v2 = motion === 'v2';
  const rowItems = v2 ? (controls ?? []).filter(isButtonItem) : [];
  const hasSearchRow = search !== undefined || rowItems.length > 0;
  const crossfades = a.isReduceMotion || a.prefersCrossFadeTransitions;
  // Over a screen the bar's content also clears the window's side insets (a vertical status bar or bar column on a
  // window that resizes while the app runs, a landscape notch); its background keeps spanning the whole edge.
  const sideLeft = isScreen ? insets.left : 0;
  const sideRight = isScreen ? insets.right : 0;
  // Android (content props): the search row keeps 8 dp above and below the field, so the field never meets the band's edge.
  const searchRoom = v2 && !ios ? M3_SEARCH_ROW_ROOM : HEADER_ROW_ROOM;
  const rows = headerLayout(
    ios,
    variant,
    hasSearchRow,
    {large: measuredLarge, search: searchBarHeight(a, ios) + searchRoom * 2},
    searchHides,
  );
  const isLargeText = useStackAtLargeText();
  const {fontScale, height: windowHeight} = useWindowDimensions();
  const reduced = a.isReduceMotion;
  const latest = React.useRef(onHeightChange);
  latest.current = onHeightChange;
  React.useEffect(() => latest.current?.(top + rows.rest), [top, rows.rest]);
  // A drawn header slot around a screen-placed header (it lays out absolutely, so the slot measures nothing).
  const sink = React.useContext(HeaderHeightReportContext);
  React.useEffect(() => {
    if (isScreen) {
      sink?.(top + rows.rest);
    }
  }, [sink, isScreen, top, rows.rest]);
  // Android: the container's lower edge rises with the collapse, so the collapsed rows cover nothing. The slot's screen
  // hears the travel once the collapse is whole and 0 when the rows start to return; its inset keeps the room.
  const reportCollapse = React.useContext(HeaderCollapseReportContext);
  const collapseSink =
    isScreen && sink !== null && !ios && rows.travel > 0
      ? reportCollapse
      : null;
  React.useEffect(() => {
    if (collapseSink === null) {
      return undefined;
    }
    let whole = false;
    const listener = scrollY.addListener(({value}) => {
      if (value >= rows.travel !== whole) {
        whole = value >= rows.travel;
        collapseSink(whole ? rows.travel : 0);
      }
    });
    return () => {
      scrollY.removeListener(listener);
      collapseSink(0);
    };
  }, [collapseSink, scrollY, rows.travel]);

  // Scroll-linked values on the native driver; under Reduce Motion each swaps at its midpoint instead of moving. Built
  // once per offset, rows and motion setting (a new interpolation each render re-attaches the animated node).
  const {
    largeShift,
    largeFade,
    barTitleFade,
    searchShift,
    searchCollapse,
    searchFade,
    m3Shift,
  } = React.useMemo(() => {
    const link = (from: number, to: number, start: number, end: number) => {
      const span = Math.max(1, end - start);
      if (reduced) {
        const mid = start + span / 2;
        return scrollY.interpolate({
          inputRange: [start, mid, mid + 0.01, start + span],
          outputRange: [from, from, to, to],
          extrapolate: 'clamp',
        });
      }
      return scrollY.interpolate({
        inputRange: [start, start + span],
        outputRange: [from, to],
        extrapolate: 'clamp',
      });
    };
    return {
      // The large title rises with the content and fades; the bar's title fades in as it passes under the bar. iOS: the
      // large title is gone by 80 % of its row and the bar's title comes in over the row's last 40 %. Android (Material
      // 3 top app bar, medium/large): the expanded title scrolls up under the bar, cut at the bar's lower edge (its row
      // clips), while the collapsed title fades in over 35–60 % of the row, before the expanded words have gone under
      // the edge (at about 77 %: they sit at the row's foot), so no frame of the collapse shows neither title and none
      // shows the two stacked.
      largeShift: link(0, -rows.large, 0, rows.large),
      largeFade: ios
        ? link(1, 0, 0, Math.max(1, rows.large * 0.8))
        : link(1, 0, rows.large * 0.6, Math.max(1, rows.large)),
      barTitleFade:
        variant === 'large'
          ? ios
            ? link(0, 1, rows.large * 0.6, Math.max(rows.large, 1))
            : link(0, 1, rows.large * 0.35, Math.max(1, rows.large * 0.6))
          : 1,
      // Android: the container's lower edge follows the collapse (Material 3: the top app bar collapses to its 64 dp bar,
      // plus a search row that stays), so no band of the expanded height is left over the content.
      // Content props with a search row that hides: the large row's part of the band rises with the scroll, the search
      // row's part stays whole until the field has faded, then closes over the rest of the row (m3BandLift).
      m3Shift:
        v2 && !ios && hasSearchRow && searchHides
          ? Animated.add(
              link(0, -rows.large, 0, Math.max(1, rows.large)),
              link(
                0,
                -rows.search,
                rows.large + rows.search * 0.6,
                rows.large + rows.search,
              ),
            )
          : link(0, -rows.travel, 0, Math.max(1, rows.travel)),
      // The search row rises with the large title only as far as the bar (it never reaches the bar's row, so its circle
      // never lies over the bar's buttons), then stays and fades while its capsule reshapes into a circle; the bar's own
      // search circle materializes at the crossing and takes the search.
      searchShift: link(0, -rows.large, 0, Math.max(1, rows.large)),
      // A search that stays (hidesWhenScrolling false) keeps its capsule: no collapse, no fade.
      // The content props: the field keeps its whole capsule at every offset (no capsule-to-circle collapse).
      searchCollapse:
        searchHides && !v2
          ? link(0, 1, rows.large, rows.large + rows.search)
          : undefined,
      // Android (content props): the field and its buttons fade over the row's middle fifth, before the band closes.
      searchFade: searchHides
        ? v2 && !ios
          ? link(
              1,
              0,
              rows.large + rows.search * 0.4,
              rows.large + rows.search * 0.6,
            )
          : link(1, 0, rows.large + rows.search * 0.4, rows.large + rows.search)
        : 1,
    };
  }, [
    scrollY,
    reduced,
    rows.large,
    rows.search,
    rows.travel,
    variant,
    searchHides,
    ios,
    v2,
    hasSearchRow,
  ]);
  // Android: the container takes its scrolled colour once content passes under it.
  const m3Lift = React.useMemo(
    () =>
      scrollY.interpolate({
        inputRange: [0, 4],
        outputRange: [0, 1],
        extrapolate: 'clamp',
      }),
    [scrollY],
  );
  // Android (content props): the scrolled container one step off the page and the search bar a step above it (Material
  // 3's surfaceContainer and surfaceContainerHigh), in every theme (Neutral's muted is its page).
  const m3Fills = React.useMemo(() => {
    if (!v2 || ios) {
      return null;
    }
    const {backgroundMuted, backgroundSurface, overlayPressed, backgroundBody} =
      a.tokens.color;
    const fieldTheme =
      searchFieldFill({
        fill: 'auto',
        muted: backgroundMuted,
        surface: backgroundSurface,
        overlay: overlayPressed,
        page: backgroundBody,
        mode: a.mode,
      }).color ?? backgroundMuted;
    return m3BarFills({
      page: backgroundBody,
      muted: backgroundMuted,
      fieldTheme,
      mode: a.mode,
    });
  }, [v2, ios, a]);
  // Collapsed past the search row's midpoint, the large title gone past 80 % of its row: JavaScript state set only at a
  // crossing (refs hold the last side; no listener at all when nothing crosses).
  const threshold = rows.large + rows.search / 2;
  const titleAt = rows.large * 0.8;
  const [collapsed, setCollapsed] = React.useState(false);
  const [titleIn, setTitleIn] = React.useState(variant === 'inline');
  const sides = React.useRef({collapsed: false, titleIn: variant === 'inline'});
  const watchesCollapse =
    (v2 ? hasSearchRow : search !== undefined) && searchHides;
  const watchesTitle = variant === 'large';
  React.useEffect(() => {
    if (!watchesCollapse && !watchesTitle) {
      return undefined;
    }
    const listener = scrollY.addListener(({value}) => {
      if (watchesCollapse && value >= threshold !== sides.current.collapsed) {
        sides.current.collapsed = value >= threshold;
        setCollapsed(sides.current.collapsed);
      }
      if (watchesTitle && value >= titleAt !== sides.current.titleIn) {
        sides.current.titleIn = value >= titleAt;
        setTitleIn(sides.current.titleIn);
      }
    });
    return () => scrollY.removeListener(listener);
  }, [scrollY, threshold, titleAt, watchesCollapse, watchesTitle]);
  // The app hears the collapse at its crossings: past the search row's middle with a search row that hides; else past
  // 80 % of a large title; an inline header with no such row never collapses.
  useOnChange(
    watchesCollapse ? collapsed : variant === 'large' ? titleIn : false,
    onCollapsedChange,
  );
  // Content props: the search button and the search row's buttons join the bar at the collapse crossing, timed (UIKit's
  // materialize on iOS, Material's fade on Android; a crossfade under Reduce Motion), and leave the same way.
  const joinsSearch = v2 && search !== undefined && searchHides;
  const joinItems = v2 && searchHides ? rowItems : [];
  const joinCount = (joinsSearch ? 1 : 0) + joinItems.length;
  const join = useTimed(
    v2 && collapsed && joinCount > 0,
    timedDuration(ios, crossfades),
  );
  const joinScale = React.useMemo(
    () =>
      crossfades
        ? 1
        : join.progress.interpolate({
            inputRange: [0, 1],
            outputRange: [MATERIALIZE_FROM, 1],
          }),
    [crossfades, join.progress],
  );
  // iOS (content props): an endContent icon button removed while collapsed dematerializes out of the shared capsule.
  const capsuleImages = React.useMemo(
    () => (v2 && ios ? (trailing ?? []).filter(isCapsuleImage) : []),
    [v2, ios, trailing],
  );
  const leavingImages = useLeaving(
    capsuleImages as readonly Exclude<BarButtonItem, {type: 'spacer'}>[],
    v2 && ios && collapsed,
    timedDuration(ios, crossfades),
  );

  if (
    __DEV__ &&
    search !== undefined &&
    search.onPress === undefined &&
    search.value === undefined
  ) {
    warnInertSearch();
  }
  // The collapsed circle's press: the app's search starter, else (a field) back to the top and into the field.
  const fieldRef = React.useRef<SearchFieldInstance | null>(null);
  const startSearch = React.useCallback(() => {
    if (search?.onPress !== undefined) {
      search.onPress();
      return;
    }
    // The feeding scroll view (scrollProps' ref or scrollViewRef: a list with its own ref merges it with `scrollProps.ref`).
    if (!source.scrollToTop(!reduced) && __DEV__) {
      warnNoScrollView();
    }
    // Once the row is back (the scroll's own animation), the field takes focus.
    setTimeout(() => fieldRef.current?.focus(), reduced ? 0 : 350);
  }, [search, source, reduced]);
  const hidden = (isHidden: boolean) =>
    isHidden
      ? {
          'aria-hidden': true,
          accessibilityElementsHidden: true,
          importantForAccessibility: 'no-hide-descendants' as const,
        }
      : null;
  // A field being edited and still empty: `obscuresBackground` dims the content below (HeaderSearchScrim, shared with the
  // router's system-bar search row); a tap on the dim, or the screen reader's escape gesture, ends the search as Cancel.
  const isSearchField = search !== undefined && search.value !== undefined;
  const [editing, setEditing] = React.useState(false);
  // Ending the search (Cancel, the dim, escape): the query clears (UISearchController's, as the system row), then the
  // owner hears the cancel.
  const endSearch = () => {
    if (search?.value !== undefined && search.value !== '') {
      search.onChange?.('');
    }
    search?.onCancel?.();
  };
  const cancelSearch = () => {
    fieldRef.current?.blur();
    setEditing(false);
    endSearch();
  };

  const titleWords = (style: object, testID: string, isLarge: boolean) =>
    titleMenu !== undefined && titleMenu.length > 0 ? (
      <DropdownMenu
        {...(id !== undefined ? {id: testID} : null)}
        button={{
          label: title,
          ...(titleAccessibilityLabel !== undefined
            ? {accessibilityLabel: titleAccessibilityLabel}
            : null),
        }}
        triggerLook={isLarge ? 'large-title' : 'title'}
        items={titleMenu}
        {...(titleMenuTitle !== undefined ? {title: titleMenuTitle} : null)}
      />
    ) : (
      // The large title wraps to two lines at accessibility text sizes (UIKit's large title does); the bar's stays one.
      // iOS: the bar's title keeps its size at every text size (UINavigationBar's; a long press shows the large content
      // viewer). Android's top app bar title grows (Material's), truncating in its 64 dp bar.
      <RNText
        accessibilityRole="header"
        style={
          !isLarge && ios
            ? [style, atDefaultTextSize(a, style as TextStyle, fontScale)]
            : style
        }
        numberOfLines={isLarge && isLargeText ? 2 : 1}
        {...(isLarge ? {onLayout: measureWords('title')} : null)}
        {...(!isLarge && ios
          ? largeContentProps(title)
          : textRamp(isLarge ? {heading: 1} : {heading: ios ? 4 : 3}))}
        {...(id !== undefined ? {testID} : null)}>
        {title}
      </RNText>
    );

  // The bar's search circle: materializes as the search row's capsule collapses (UIKit's materialize with GlassView). Its
  // press is inside its glass (interactive glass responds), named by the placeholder: on iOS the search-field trait (role
  // `search`, pressable), as the reference app's search control; on Android a button.
  const searchPress =
    search !== undefined ? (
      // Out of the accessibility tree (and untouchable) until the row has collapsed into the circle, on the press itself as
      // well as its slot: some accessibility queries read the element without its ancestors' hiding.
      <Pressable
        onPress={startSearch}
        accessibilityRole={ios ? 'search' : 'button'}
        accessibilityLabel={search.accessibilityLabel ?? search.placeholder}
        {...largeContentProps(search.accessibilityLabel ?? search.placeholder)}
        {...(collapsed ? null : {accessible: false, ...hidden(true)})}
        {...(id !== undefined ? {testID: `${id}-bar-search`} : null)}
        style={s.edge}>
        {/* The circle's glyph is drawn beside this press: the viewer's image is an undrawn copy inside it (iOS). */}
        <LargeContentIcon icon="search" />
      </Pressable>
    ) : null;
  const searchCircle =
    search !== undefined && searchHides && !v2 ? (
      <View
        style={s.circleSlot}
        pointerEvents={collapsed ? 'box-none' : 'none'}
        {...hidden(!collapsed)}>
        {ios ? (
          <GlassSurface
            paintState={paintState}
            isInteractive
            cornerRadius="capsule"
            isMaterialized={collapsed}
            style={[
              s.circleSlot,
              s.centred,
              collapsed || paintState.paint === 'glass' ? null : s.invisible,
            ]}
            {...(id !== undefined ? {testID: `${id}-bar-search-glass`} : null)}>
            {/* The glass stays mounted to materialize, but its glyph shows only with it: at rest nothing is drawn there. */}
            <View
              pointerEvents="none"
              style={collapsed ? null : s.invisible}
              {...(id !== undefined
                ? {testID: `${id}-bar-search-glyph`}
                : null)}>
              <IconFrameContext.Provider value={20}>
                <Icon icon="search" size="md" color="primary" />
              </IconFrameContext.Provider>
            </View>
            {searchPress}
          </GlassSurface>
        ) : (
          <View
            style={[s.circleSlot, s.centred, collapsed ? null : s.invisible]}>
            <IconFrameContext.Provider value={24}>
              <Icon icon="search" size="lg" color="primary" />
            </IconFrameContext.Provider>
            {searchPress}
          </View>
        )}
      </View>
    ) : null;

  const leadingGroup = barSide(
    leading,
    leadingViews,
    onLeadingLayout,
    id !== undefined ? `${id}-leading` : undefined,
    s.hosted,
  );
  // Content props: the trailing edge as iOS 26 draws it (image items on one edge share one glass): the joining buttons
  // and endContent's icon buttons in ONE capsule (growing by 40 pt per joining glyph as they materialize; the glass
  // springs to its new width while the buttons stay put), words buttons and prominent ones in their own glass after it,
  // then the hosted views. With no icon buttons the joining ones form their own capsule (a circle for search alone),
  // materializing at the crossing. Android: the joining buttons as plain 48 dp icon buttons before endContent's.
  const joinedFaces = (): React.ReactNode[] => {
    const faces: React.ReactNode[] = [];
    const ownCapsule =
      ios && (trailing ?? []).filter(isCapsuleImage).length === 0;
    const width = ownCapsule && joinCount === 1 ? BAR_TARGET : JOINED_GLYPH;
    const face = (key: string, child: React.ReactNode) => (
      <Animated.View
        key={key}
        pointerEvents={collapsed ? 'box-none' : 'none'}
        {...hidden(!collapsed)}
        style={[
          ios ? [s.joined, {width}] : null,
          {opacity: join.progress, transform: [{scale: joinScale}]},
        ]}>
        {child}
      </Animated.View>
    );
    if (joinsSearch && search !== undefined) {
      const name = search.accessibilityLabel ?? search.placeholder;
      faces.push(
        face(
          'search',
          ios ? (
            <View style={[s.joinedTarget, s.centred]}>
              {/* The glyph is drawn beside the press: the viewer's image is an undrawn copy inside it (iOS). */}
              <View
                pointerEvents="none"
                style={s.centred}
                {...(id !== undefined
                  ? {testID: `${id}-bar-search-glyph`}
                  : null)}>
                <IconFrameContext.Provider value={20}>
                  <Icon icon="search" size="md" color="primary" />
                </IconFrameContext.Provider>
              </View>
              <Pressable
                onPress={startSearch}
                accessibilityRole="search"
                accessibilityLabel={name}
                {...largeContentProps(name)}
                {...(collapsed ? null : {accessible: false})}
                {...(id !== undefined ? {testID: `${id}-bar-search`} : null)}
                style={s.edge}>
                <LargeContentIcon icon="search" />
              </Pressable>
            </View>
          ) : (
            renderBarButton({
              id: id !== undefined ? `${id}-bar-search` : 'bar-search',
              icon: 'search',
              label: name,
              onClick: startSearch,
            })
          ),
        ),
      );
    }
    for (const item of joinItems) {
      faces.push(
        face(item.id, renderBarButton({...item, id: `${item.id}-bar`})),
      );
    }
    return faces;
  };
  let trailingGroup: React.ReactElement | null;
  let ownCapsuleRest = 0;
  if (!v2) {
    trailingGroup = barSide(
      trailing,
      trailingViews,
      onTrailingLayout,
      id !== undefined ? `${id}-trailing` : undefined,
      s.hosted,
    );
  } else if (!ios) {
    // One frame for the joining buttons and endContent's group, so the group is never remounted at the crossing.
    const group = barSide(
      trailing,
      trailingViews,
      onTrailingLayout,
      id !== undefined ? `${id}-trailing` : undefined,
      s.hosted,
    );
    trailingGroup =
      group !== null || joinCount > 0 ? (
        <View pointerEvents="box-none" style={s.hosted}>
          {join.present ? (
            <View pointerEvents="box-none" style={s.m3Joined}>
              {joinedFaces()}
            </View>
          ) : null}
          {group}
        </View>
      ) : null;
  } else {
    const endItems = (trailing ?? []).filter(isButtonItem);
    const images = endItems.filter(isCapsuleImage);
    const others = endItems.filter(item => !isCapsuleImage(item));
    const ownCapsule = images.length === 0;
    const views = trailingViews ?? [];
    const hasCapsule = images.length > 0 || joinCount > 0;
    // A capsule of joining buttons alone keeps its place at rest (dematerialized, its buttons invisible), so it
    // materializes in place; the title's room leaves it out until then.
    if (ownCapsule && joinCount > 0 && !collapsed) {
      ownCapsuleRest =
        (joinCount === 1
          ? BAR_TARGET
          : JOINED_GLYPH * joinCount + JOINED_CAPSULE_PAD * 2) +
        (others.length > 0 || views.length > 0 ? a.tokens.space.s2 : 0);
    }
    // Leaving buttons drawn back where they stood, their glyph running out (out of the tree and touches at once).
    const withLeaving = (nodes: React.ReactNode[]): React.ReactNode[] => {
      if (leavingImages.length === 0) {
        return nodes;
      }
      const out = [...nodes];
      for (const entry of [...leavingImages].sort(
        (x, y) => x.index - y.index,
      )) {
        out.splice(
          Math.min(entry.index, out.length),
          0,
          <Animated.View
            key={`leaving-${entry.item.id}`}
            pointerEvents="none"
            {...hidden(true)}
            style={{opacity: entry.progress}}>
            {renderBarButton({...entry.item, id: `${entry.item.id}-leaving`})}
          </Animated.View>,
        );
      }
      return out;
    };
    const capsule =
      hasCapsule || leavingImages.length > 0 ? (
        <GlassSurface
          key="capsule"
          paintState={paintState}
          isInteractive
          cornerRadius="capsule"
          animatesLayout={!crossfades}
          isMaterialized={ownCapsule ? collapsed : true}
          style={[
            s.capsuleRow,
            ownCapsule && joinCount > 1 ? s.capsulePad : null,
          ]}
          {...(id !== undefined ? {testID: `${id}-trailing-capsule`} : null)}>
          {ownCapsule || join.present ? joinedFaces() : null}
          <BarButtonSharedContext.Provider value>
            {withLeaving(images.map(item => renderBarButton(item)))}
          </BarButtonSharedContext.Provider>
        </GlassSurface>
      ) : null;
    trailingGroup =
      hasCapsule ||
      leavingImages.length > 0 ||
      others.length > 0 ||
      views.length > 0 ? (
        <View
          pointerEvents="box-none"
          style={s.hosted}
          onLayout={onTrailingLayout}
          {...(id !== undefined ? {testID: `${id}-trailing`} : null)}>
          {capsule}
          {others.map(item => renderBarButton(item))}
          <BarContentContext.Provider value={BAR_CONTENT}>
            {views.map((view, index) =>
              view.key !== null
                ? view
                : React.cloneElement(view, {key: `view-${index}`}),
            )}
          </BarContentContext.Provider>
        </View>
      ) : null;
  }
  // iOS: the sides share the bar equally, so the title is centred whenever it fits centred with the gap on both sides
  // (the base layout, untouched). Otherwise (barTitlePlacement) the title alone moves off centre, a relative shift that
  // leaves the sides' shares and so every item exactly where it was, only as far as the wider side needs, and narrows
  // (truncating) only with no room left; it never touches an item (UINavigationBar's). The title's own width comes from
  // an invisible measuring copy outside the row's flow.
  const gap = a.tokens.space.s2;
  const leadingContent = groupWidths.leading ?? 0;
  const trailingContent = Math.max(
    0,
    [searchCircle !== null ? s.circleSlot.width : 0, groupWidths.trailing ?? 0]
      .filter(width => width > 0)
      .reduce((sum, width, index) => sum + width + (index > 0 ? gap : 0), 0) -
      ownCapsuleRest,
  );
  const measuredAll =
    (leadingGroup === null || groupWidths.leading !== undefined) &&
    (trailingGroup === null || groupWidths.trailing !== undefined) &&
    groupWidths.bar !== undefined &&
    groupWidths.title !== undefined &&
    (subtitle === undefined ||
      titleContent !== undefined ||
      groupWidths.subtitle !== undefined);
  // A title menu's trigger: its words, the gap and the small chevron, inside its own padding (DropdownMenu titleTrigger).
  const menuExtra =
    hasTitleMenu && titleContent === undefined
      ? a.tokens.space.s1 * 3 + ICON_SIZE_DP.sm
      : 0;
  const titleWidth =
    titleContent !== undefined
      ? (groupWidths.title ?? 0)
      : Math.max(
          (groupWidths.title ?? 0) + menuExtra,
          groupWidths.subtitle ?? 0,
        );
  const titleShift =
    ios && measuredAll
      ? barTitlePlacement({
          bar: groupWidths.bar ?? 0,
          padding: a.tokens.space.s4,
          gap,
          title: titleWidth,
          leading: leadingContent,
          trailing: trailingContent,
        })
      : null;
  // `start`: the offset is logical (negative = toward the leading side), so it follows a right-to-left row.
  // Content props: the title moves to its new place on the trailing capsule's timer (a transform on the native driver)
  // instead of jumping as the capsule grows.
  const titleOffset = useTimedNumber(
    titleShift !== null
      ? a.isRTL
        ? -titleShift.offset
        : titleShift.offset
      : 0,
    timedDuration(ios, crossfades),
    v2 && ios && measuredAll,
  );
  const titlePlacement = v2
    ? {
        transform: [{translateX: titleOffset}],
        ...(titleShift?.maxWidth !== undefined
          ? {maxWidth: titleShift.maxWidth}
          : null),
      }
    : titleShift !== null
      ? {
          start: titleShift.offset,
          ...(titleShift.maxWidth !== undefined
            ? {maxWidth: titleShift.maxWidth}
            : null),
        }
      : null;
  const titleContentNode = (
    <>
      {titleContent !== undefined
        ? titleContent
        : titleWords(
            ios ? s.title : s.m3Title,
            `${id ?? 'header'}-title`,
            false,
          )}
      {subtitle !== undefined && titleContent === undefined ? (
        <RNText
          style={
            ios
              ? [s.subtitle, atDefaultTextSize(a, s.subtitle, fontScale)]
              : s.m3Subtitle
          }
          numberOfLines={1}
          {...(ios ? null : textRamp('supporting'))}>
          {subtitle}
        </RNText>
      ) : null}
    </>
  );
  // Content props: the title's timed offset and its scroll-linked fade on separate views (starting the timer never
  // reaches the scroll's graph).
  const barTitle = v2 ? (
    <Animated.View
      pointerEvents={titleIn ? 'box-none' : 'none'}
      {...hidden(!titleIn)}
      style={[ios ? s.centreTitle : s.startTitle, titlePlacement]}
      {...(id !== undefined ? {testID: `${id}-bar-title`} : null)}>
      <Animated.View
        pointerEvents="box-none"
        style={[ios ? s.titleColumn : null, {opacity: barTitleFade}]}>
        {titleContentNode}
      </Animated.View>
    </Animated.View>
  ) : (
    <Animated.View
      pointerEvents={titleIn ? 'box-none' : 'none'}
      {...hidden(!titleIn)}
      style={[
        ios ? s.centreTitle : s.startTitle,
        titlePlacement,
        {opacity: barTitleFade},
      ]}
      {...(id !== undefined ? {testID: `${id}-bar-title`} : null)}>
      {titleContentNode}
    </Animated.View>
  );

  // With the iOS scroll edge the header sits inside the edge's wrapper (which lies over the screen instead).
  const wrapped = scrollEdge !== 'none' && ios;
  const content = (
    // While its field is edited, the screen reader's escape gesture ends the search (UISearchController's), not the screen.
    <View
      {...baseProps}
      pointerEvents="box-none"
      {...(isSearchField && editing
        ? {onAccessibilityEscape: cancelSearch}
        : null)}
      style={[
        s.root,
        isScreen && !wrapped && s.screen,
        {
          paddingTop: top,
          paddingLeft: sideLeft,
          paddingRight: sideRight,
          height: top + rows.rest,
        },
        baseProps.style,
      ]}>
      {/* Android: the container (Material 3), its colour once content scrolls under it. Its lower edge rises with the
          collapse (the part under the bar row moves up by the travel; the status bar and bar row part stays), so the
          collapsed header covers only the bar and a search row that stays. */}
      {!ios ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[s.edge, {transform: [{translateY: m3Shift}]}]}
            {...(id !== undefined ? {testID: `${id}-m3-container`} : null)}>
            <View style={[s.edge, s.m3Rest]} />
            <Animated.View
              style={[
                s.edge,
                s.m3Scrolled,
                m3Fills !== null ? {backgroundColor: m3Fills.scrolled} : null,
                {opacity: m3Lift},
              ]}
            />
          </Animated.View>
          <View
            pointerEvents="none"
            style={[s.edge, {bottom: undefined, height: top + rows.bar}]}>
            <View style={[s.edge, s.m3Rest]} />
            <Animated.View
              style={[
                s.edge,
                s.m3Scrolled,
                m3Fills !== null ? {backgroundColor: m3Fills.scrolled} : null,
                {opacity: m3Lift},
              ]}
            />
          </View>
        </>
      ) : null}
      <View
        pointerEvents="box-none"
        onLayout={ios ? onBarLayout : undefined}
        style={[s.bar, {height: rows.bar}]}>
        {/* Reading order follows the bar: leading, title, trailing (iOS centres the title between equal sides). */}
        <View pointerEvents="box-none" style={[s.side, ios && s.sideStart]}>
          {leadingGroup}
        </View>
        {barTitle}
        <View pointerEvents="box-none" style={[s.side, ios && s.sideEnd]}>
          {searchCircle}
          {trailingGroup}
        </View>
        {ios ? (
          // The title's own width (and the subtitle's), unconstrained: an invisible copy laid out absolutely, outside
          // the row's flow and every screen reader's tree.
          <View
            pointerEvents="none"
            style={s.measure}
            accessible={false}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            aria-hidden>
            {titleContent !== undefined ? (
              // Custom title content (titleContent): measured as it lays out unconstrained; content that draws a native
              // view draws a plain stand-in here (BarTitleMeasureContext).
              <BarTitleMeasureContext.Provider value>
                <View
                  onLayout={onTitleMeasure}
                  {...(id !== undefined
                    ? {testID: `${id}-title-measure`}
                    : null)}>
                  {titleContent}
                </View>
              </BarTitleMeasureContext.Provider>
            ) : (
              <RNText
                style={[s.title, atDefaultTextSize(a, s.title, fontScale)]}
                numberOfLines={1}
                onLayout={onTitleMeasure}
                {...(id !== undefined
                  ? {testID: `${id}-title-measure`}
                  : null)}>
                {title}
              </RNText>
            )}
            {subtitle !== undefined && titleContent === undefined ? (
              <RNText
                style={[
                  s.subtitle,
                  atDefaultTextSize(a, s.subtitle, fontScale),
                ]}
                numberOfLines={1}
                onLayout={onSubtitleMeasure}>
                {subtitle}
              </RNText>
            ) : null}
          </View>
        ) : null}
      </View>
      {rows.large > 0 ? (
        // Android: the expanded row clips at the bar's lower edge, so its title scrolls under the bar (Material 3).
        <LargeRowFrame
          clips={!ios}
          height={rows.large}
          style={s.m3LargeClip}
          {...(id !== undefined ? {testID: `${id}-large-clip`} : null)}>
          <Animated.View
            pointerEvents={titleIn ? 'none' : 'box-none'}
            {...hidden(titleIn)}
            style={[
              ios ? s.largeRow : s.m3LargeRow,
              {
                height: rows.large,
                opacity: largeFade,
                transform: [{translateY: largeShift}],
              },
            ]}>
            {titleWords(s.largeTitle, `${id ?? 'header'}-large-title`, true)}
            {subtitle !== undefined ? (
              <RNText
                style={s.largeSubtitle}
                numberOfLines={1}
                onLayout={measureWords('subtitle')}
                {...textRamp('supporting')}
                {...(id !== undefined
                  ? {testID: `${id}-large-subtitle`}
                  : null)}>
                {subtitle}
              </RNText>
            ) : null}
          </Animated.View>
        </LargeRowFrame>
      ) : null}
      {search !== undefined && !v2 ? (
        <Animated.View
          pointerEvents={collapsed ? 'none' : 'box-none'}
          {...hidden(collapsed)}
          style={[
            s.searchRow,
            {
              height: rows.search,
              opacity: searchFade,
              transform: [{translateY: searchShift}],
            },
          ]}>
          <SearchFieldRefContext.Provider value={fieldRef}>
            <SearchBarView
              {...(id !== undefined ? {id: `${id}-search`} : null)}
              placeholder={search.placeholder}
              {...(search.accessibilityLabel !== undefined
                ? {accessibilityLabel: search.accessibilityLabel}
                : null)}
              {...(search.onPress !== undefined
                ? {onClick: search.onPress}
                : null)}
              {...(search.value !== undefined ? {value: search.value} : null)}
              {...(search.onChange !== undefined
                ? {onChange: search.onChange}
                : null)}
              {...(search.onSubmit !== undefined
                ? {onSubmit: search.onSubmit}
                : null)}
              {...(isSearchField
                ? {
                    onFocus: () => {
                      setEditing(true);
                      search?.onFocus?.();
                    },
                    onBlur: () => {
                      setEditing(false);
                      search?.onBlur?.();
                    },
                  }
                : null)}
              {...(search.onCancel !== undefined
                ? {onCancel: isSearchField ? endSearch : search.onCancel}
                : null)}
              {...(search.autoCapitalize !== undefined
                ? {autoCapitalize: search.autoCapitalize}
                : null)}
              {...(search.cancelLabel !== undefined
                ? {cancelLabel: search.cancelLabel}
                : null)}
              {...(search.hasAutoFocus !== undefined
                ? {hasAutoFocus: search.hasAutoFocus}
                : null)}
              {...(searchCollapse !== undefined
                ? {collapseProgress: searchCollapse}
                : null)}
            />
          </SearchFieldRefContext.Provider>
        </Animated.View>
      ) : null}
      {v2 && hasSearchRow ? (
        // Content props: the field (its whole capsule at every offset) and `searchEndContent`'s buttons beside it, 8 apart.
        <Animated.View
          pointerEvents={collapsed ? 'none' : 'box-none'}
          {...hidden(collapsed)}
          style={[
            s.searchRow,
            s.searchRowLine,
            {
              height: rows.search,
              opacity: searchFade,
              transform: [{translateY: searchShift}],
            },
          ]}
          {...(id !== undefined ? {testID: `${id}-search-row`} : null)}>
          <View pointerEvents="box-none" style={s.fieldSlot}>
            {search !== undefined ? (
              <SearchBarFillContext.Provider
                value={m3Fills !== null ? m3Fills.field : null}>
                <SearchFieldRefContext.Provider value={fieldRef}>
                  <SearchBarView
                    {...(id !== undefined ? {id: `${id}-search`} : null)}
                    placeholder={search.placeholder}
                    {...(search.accessibilityLabel !== undefined
                      ? {accessibilityLabel: search.accessibilityLabel}
                      : null)}
                    {...(search.onPress !== undefined
                      ? {onClick: search.onPress}
                      : null)}
                    {...(search.value !== undefined
                      ? {value: search.value}
                      : null)}
                    {...(search.onChange !== undefined
                      ? {onChange: search.onChange}
                      : null)}
                    {...(search.onSubmit !== undefined
                      ? {onSubmit: search.onSubmit}
                      : null)}
                    {...(isSearchField
                      ? {
                          onFocus: () => {
                            setEditing(true);
                            search?.onFocus?.();
                          },
                          onBlur: () => {
                            setEditing(false);
                            search?.onBlur?.();
                          },
                        }
                      : null)}
                    {...(search.onCancel !== undefined
                      ? {onCancel: isSearchField ? endSearch : search.onCancel}
                      : null)}
                    {...(search.autoCapitalize !== undefined
                      ? {autoCapitalize: search.autoCapitalize}
                      : null)}
                    {...(search.cancelLabel !== undefined
                      ? {cancelLabel: search.cancelLabel}
                      : null)}
                    {...(search.hasAutoFocus !== undefined
                      ? {hasAutoFocus: search.hasAutoFocus}
                      : null)}
                    {...(searchCollapse !== undefined
                      ? {collapseProgress: searchCollapse}
                      : null)}
                  />
                </SearchFieldRefContext.Provider>
              </SearchBarFillContext.Provider>
            ) : null}
          </View>
          {rowItems.length > 0 ? (
            <View pointerEvents="box-none" style={ios ? s.rowEnd : s.m3RowEnd}>
              {rowItems.map(item => renderBarButton(item))}
            </View>
          ) : null}
        </Animated.View>
      ) : null}
    </View>
  );
  // The dim starts under the search row at rest and rises with it (the row's own shift). Only while the field is empty
  // (StackScreen revision 16's rule, iOS's): once there is text the content shows the results and takes taps.
  const scrim =
    isSearchField &&
    editing &&
    search?.obscuresBackground === true &&
    search.value === '' ? (
      <Animated.View
        pointerEvents="box-none"
        style={[s.scrimFrame, {transform: [{translateY: searchShift}]}]}>
        <HeaderSearchScrim
          top={top + rows.rest}
          onPress={cancelSearch}
          style={{bottom: undefined, height: windowHeight}}
          {...(id !== undefined ? {testID: `${id}-search-scrim`} : null)}
        />
      </Animated.View>
    ) : null;
  if (!wrapped) {
    return scrim !== null ? (
      <>
        {content}
        {scrim}
      </>
    ) : (
      content
    );
  }
  const edged = (
    <HeaderScrollEdge
      effect={scrollEdge}
      scrollViewNativeID={source.nativeID}
      scrollY={scrollY}
      isScreen={isScreen}
      height={top + rows.rest}
      bandHeight={top + rows.bar + (searchHides ? 0 : rows.search)}>
      {content}
    </HeaderScrollEdge>
  );
  return scrim !== null ? (
    <>
      {edged}
      {scrim}
    </>
  ) : (
    edged
  );
}

// ---------------------------------------------------------------------------------------------------------------
// AppHeader.ForNavigation: the header in a stack navigator's `header` render prop, with the
// navigator's transparent header option so the content scrolls under it. Typed against a minimal local shape (route,
// options, back, goBack), so it needs no navigation import: the Astryx router's `createStack` hands exactly this.
// ---------------------------------------------------------------------------------------------------------------

/** What a stack navigator hands its `header` render prop. */
export interface HeaderNavigatorProps {
  readonly navigation: {goBack(): void};
  readonly route: {readonly key: string; readonly name: string};
  /** The screen's options: its `title` (or a string `headerTitle`), and `astryxHeader` for its own header props and items. */
  readonly options: {
    readonly title?: string;
    readonly headerTitle?: unknown;
    readonly astryxHeader?: Partial<AppHeaderProps>;
  };
  /** Set when the screen sits above another (its title is the Back button's). */
  readonly back?: {readonly title?: string | undefined} | undefined;
}

export type AppHeaderForNavigationProps = HeaderNavigatorProps & {
  /** The app's chrome (`defineChrome`): the header's variant, scroll edge, search and default items. */
  readonly chrome: ResolvedChromeConfig;
  /** Starts the search the chrome's `search` describes (the app shows its search UI). A screen's own `astryxHeader.search` wins. */
  readonly onSearch?: () => void;
} & Partial<Pick<AppHeaderProps, 'onHeightChange' | 'id'>>;

/**
 * The header's leading items: Back when the screen sits above another (named by its title, said as Back), then the
 * chrome's and the screen's. Back's glyph is the platform's: iOS's chevron (UINavigationBar's back indicator); Android's
 * arrow (Material 3 top app bar: the leading navigation icon is `arrow_back`, a 24 dp icon in a 48 dp target).
 */
export function headerLeadingItems(
  back: HeaderNavigatorProps['back'],
  goBack: () => void,
  backWord: string,
  chrome: readonly BarButtonItem[],
  own: readonly BarButtonItem[] = [],
): BarButtonItem[] {
  const items: BarButtonItem[] = [];
  if (back !== undefined) {
    items.push({
      id: 'back',
      icon: isIOS() ? 'chevronLeft' : 'arrowLeft',
      label:
        back.title !== undefined && back.title !== '' ? back.title : backWord,
      accessibilityLabel: backWord,
      onClick: goBack,
    });
  }
  return [...items, ...chrome, ...own];
}

/** The drawn AppHeader for a stack navigator's `header` render prop: `header={props => <AppHeader.ForNavigation {...props} chrome={chrome} />}`. */
export function AppHeaderForNavigation({
  navigation,
  route,
  options,
  back,
  chrome,
  onSearch,
  onHeightChange,
  id,
}: AppHeaderForNavigationProps): React.JSX.Element {
  const strings = useStrings();
  // The screen's scroll view feeds the source under its route key (ScreenScroll); the header reads the same one.
  const scroll = useChromeScroll({key: route.key});
  const own: Partial<AppHeaderInternalProps> = options.astryxHeader ?? {};
  const {leading: ownLeading, trailing: ownTrailing, ...rest} = own;
  const title =
    own.title ??
    (typeof options.headerTitle === 'string'
      ? options.headerTitle
      : undefined) ??
    options.title ??
    route.name;
  const {header} = chrome;
  return (
    <AppHeaderWithData
      // The chrome's `large` / `inline` name the title display mode; `floating` is the variant.
      {...(header.variant === 'floating'
        ? {variant: 'floating' as const}
        : {titleDisplayMode: header.variant})}
      scrollEdge={header.scrollEdge}
      {...(header.search !== undefined
        ? {
            search: {
              placeholder: header.search.placeholder,
              ...(header.search.accessibilityLabel !== undefined
                ? {accessibilityLabel: header.search.accessibilityLabel}
                : null),
              ...(onSearch !== undefined ? {onPress: onSearch} : null),
            },
          }
        : null)}
      {...rest}
      title={title}
      leading={headerLeadingItems(
        back,
        () => navigation.goBack(),
        strings.back,
        header.leading,
        ownLeading,
      )}
      trailing={[...header.trailing, ...(ownTrailing ?? [])]}
      scrollSource={scroll}
      {...(onHeightChange !== undefined ? {onHeightChange} : null)}
      {...(id !== undefined ? {id} : null)}
    />
  );
}

AppHeader.ForNavigation = AppHeaderForNavigation;
