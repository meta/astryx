// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ContextMenu — a menu opened on a trigger area by a long press (core ContextMenu: right-click on the web).
 * @input children (the trigger area), items or menuContent, size, label, onOpenChange, presentation, isDisabled;
 *   id/isHidden
 * @output A wrapper View around the children; a long press (500 ms, B04's tooltip hold) opens the menu at the touch
 *   point: an anchored surface in the nearest LayerProvider, or a modal BottomSheet (`bottom-sheet`, or `adaptive` on a
 *   compact screen). While a screen reader runs, a "more" button after the children opens it too (a long press on a
 *   wrapper is a gesture a screen-reader user cannot aim; wave-2 reveal rule)
 * @position Around a card, a list row, a canvas object
 * RN/system control: none fits. iOS UIContextMenuInteraction and Android's context menu are not bridged by RN core
 *   and cannot carry the theme or the sheet presentation; so the wrapper reads raw touches and the menu is
 *   DropdownMenu's (rows from its options or menuContent).
 * The hold consumes the touch (UIKit `cancelsTouchesInView`): the children keep their own presses for
 *   taps, but once the hold opens the menu every library press under the wrapper is cancelled through the press-hold
 *   scope — its highlight goes and the release after the menu opened activates nothing.
 * System menu: with a SystemMenuProvider host and rows that describe as data, the area renders inside the host with a long-press trigger — on iOS
 *   UIContextMenuInteraction: the area lifts as the preview, the backdrop dims, the system plays its haptic, and the
 *   children's touches are cancelled once the hold is recognised. Unavailable rows are left out, as HIG
 *   › Context menus asks. The JS hold timer (and its hold scope) is off then; the screen-reader button asks the
 *   host to present. React content in the rows keeps the drawn menu.
 * Rows: `size` is the row density of the anchored menu; the sheet uses spacious touch rows. `label` names the menu
 *   (core default read from the generated contract) and the screen-reader button.
 */
import React from 'react';
import {useStrings} from '../i18n/strings';
import {
  ContextMenuActionContext,
  ContextMenuPressContext,
  mergeShowMenu,
  type ContextMenuActionValue,
} from '../internal/contextMenuAction';
import {isIOS} from '../platform/constants';
import {
  AnimatedPressable,
  Pressable as AstryxPressable,
} from '../platform/Pressable';
import {View} from 'react-native';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
  GestureResponderEvent,
  HostInstance,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useBackDismiss} from '../Dialog/internal/backDismiss';
import {MENU_METRICS} from '../DropdownMenu/DropdownMenu.styles';
import {MenuSurface} from '../DropdownMenu/internal/MenuSurface';
import {renderOptions} from '../DropdownMenu/internal/options';
import {describeMenuOrReason} from '../DropdownMenu/internal/describeMenu';
import {
  resolveMenuPresentation,
  warnNativeFallback,
} from '../DropdownMenu/internal/presentation';
import {
  useMenuOpenState,
  useOpenedAfterMount,
  useSurfaceKind,
} from '../DropdownMenu/internal/state';
import {
  useSystemMenuBinding,
  type SystemMenuBinding,
  type SystemMenuBindingOptions,
} from '../DropdownMenu/internal/systemMenuBinding';
import {IconButton} from '../IconButton/IconButton';
import {
  AccessibilityFocusTargetContext,
  useAccessibilityFocusReturn,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useOpenURL} from '../internal/link';
import {useLayerContext} from '../Layer/internal/context';
import {useHaptics} from '../platform/haptics';
import {
  PressHoldScopeContext,
  usePressHoldScope,
} from '../platform/pressController';
import {useSystemMenuHost} from '../platform/systemMenu';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {useAnchorSettle} from '../internal/anchorSettle';
import {useOutsideDismiss} from '../Popover/internal/anchored';
import type {Rect} from '../Tooltip/internal/place';
import {
  TOOLTIP_LONG_PRESS_MS,
  TOOLTIP_TOUCH_SLOP,
} from '../Tooltip/Tooltip.styles';
import {
  CONTEXT_MENU_CONTRACT,
  type ContextMenuCoreProps,
  type ContextMenuIOSProps,
} from './ContextMenu.contract';
import {useContextMenuStyles} from './ContextMenu.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';

export type ContextMenuProps = ContextMenuCoreProps &
  ContextMenuIOSProps &
  RNBaseProps;

const DEFAULT_LABEL = String(CONTEXT_MENU_CONTRACT.core.label?.default ?? '');

export {
  useContextMenuAccessibilityActions,
  useContextMenuPressScope,
} from '../internal/contextMenuAction';

/**
 * React Native's own pressables and views (matched by display name: only platform/Pressable may import React Native's
 * Pressable or a Touchable), and the library's Pressable: they forward accessibility props to their native element. An
 * app's own wrapper may not (it can drop props it does not declare), so it counts only when it carries the action
 * itself through useContextMenuAccessibilityActions; until then the More button stays on iOS.
 */
const FORWARDER_NAMES: ReadonlySet<string> = new Set([
  'View',
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
]);
const isForwarder = (type: unknown): boolean => {
  if (
    typeof type === 'string' ||
    type === View ||
    type === AstryxPressable ||
    type === AnimatedPressable
  ) {
    return true;
  }
  const named = type as {
    displayName?: string;
    render?: {displayName?: string; name?: string};
  } | null;
  const name =
    named?.displayName ?? named?.render?.displayName ?? named?.render?.name;
  return name !== undefined && FORWARDER_NAMES.has(name);
};

/**
 * A single element child gets the "Show menu" action merged into its own accessibility actions (its existing actions
 * and handler kept and chained; nothing else added: the child keeps its own activation). Library components are skipped
 * (they carry it through the context themselves, so a future forwarder cannot add it twice). `claims`: the child is one
 * of React Native's own pressables or views, so the action certainly reaches its element. Several children, text or
 * nothing: unchanged.
 */
function withShowMenuAction(
  children: React.ReactNode,
  menu: ContextMenuActionValue | null,
  held: () => boolean,
): {trigger: React.ReactNode; claims: boolean} {
  if (menu === null) {
    return {trigger: children, claims: false};
  }
  const items = React.Children.toArray(children);
  const only = items.length === 1 ? items[0] : undefined;
  if (!React.isValidElement(only)) {
    return {trigger: children, claims: false};
  }
  if ((only.type as {astryxPart?: string}).astryxPart !== undefined) {
    return {trigger: children, claims: false};
  }
  const props = only.props as {
    accessibilityActions?: ReadonlyArray<AccessibilityActionInfo>;
    onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
    onPress?: (...args: unknown[]) => void;
    onClick?: (...args: unknown[]) => void;
  };
  const merged = mergeShowMenu(
    {
      ...(props.accessibilityActions !== undefined
        ? {accessibilityActions: props.accessibilityActions}
        : null),
      ...(props.onAccessibilityAction !== undefined
        ? {onAccessibilityAction: props.onAccessibilityAction}
        : null),
    },
    menu,
  );
  // The release of a touch that opened the menu by a hold presses nothing (Android's drawn menu; iOS's system menu
  // swallows it itself): the child's own press handlers skip it.
  const guard = (handler: ((...args: unknown[]) => void) | undefined) =>
    typeof handler === 'function'
      ? (...args: unknown[]) => (held() ? undefined : handler(...args))
      : undefined;
  const presses = {
    ...(typeof props.onPress === 'function'
      ? {onPress: guard(props.onPress)}
      : null),
    ...(typeof props.onClick === 'function'
      ? {onClick: guard(props.onClick)}
      : null),
  };
  return {
    trigger: React.cloneElement(
      only as React.ReactElement<Record<string, unknown>>,
      {...(merged as unknown as Record<string, unknown>), ...presses},
    ),
    claims: isForwarder(only.type),
  };
}

/** A drawn-only ContextMenu's binding (no system-menu host): nothing to bind, no hooks. */
function useDrawnBinding(): SystemMenuBinding {
  return DRAWN_BINDING;
}
const DRAWN_BINDING: SystemMenuBinding = {isSystem: false, wrap: node => node};

type BodyProps = ContextMenuProps & {
  readonly inspectBase: {id?: string; isHidden?: boolean};
  readonly hasSystemMenu: boolean;
  readonly useBinding: (options: SystemMenuBindingOptions) => SystemMenuBinding;
};

/**
 * A closed ContextMenu is one cell of a long list: only what a closed cell needs mounts. Without a system-menu host
 * (Android, the drawn menu everywhere) it binds nothing: the iOS binding's state, refs and effects mount only where a
 * host can present. The body is keyed on the host, so a host that appears or goes remounts it with the other binding.
 */
export function ContextMenu(props: ContextMenuProps): React.JSX.Element {
  // One object: the registry tags the target it is given, and the body hands that same object to its area's root.
  const inspectBase = {
    ...(props.id !== undefined ? {id: props.id} : null),
    ...(props.isHidden !== undefined ? {isHidden: props.isHidden} : null),
  };
  useInspectable('ContextMenu', inspectBase, undefined, props.size ?? 'md');
  const hasSystemMenu = useSystemMenuHost() !== null;
  return (
    <ContextMenuBody
      key={hasSystemMenu ? 'system' : 'drawn'}
      {...props}
      inspectBase={inspectBase}
      hasSystemMenu={hasSystemMenu}
      useBinding={hasSystemMenu ? useSystemMenuBinding : useDrawnBinding}
    />
  );
}

function ContextMenuBody({
  children,
  items,
  menuContent,
  size = 'md',
  label = DEFAULT_LABEL,
  onOpenChange,
  presentation = 'auto',
  isDisabled = false,
  id,
  isHidden,
  preview,
  inspectBase,
  hasSystemMenu,
  useBinding,
}: BodyProps): React.JSX.Element {
  const s = useContextMenuStyles();
  const isScreenReader = useScreenReaderEnabled();
  // Whether the touch now ending opened the menu by a hold (set when the hold fires or a touch opens the system menu;
  // cleared after that touch ends, by the next touch, and when the menu closes: the system menu's open and the touch's
  // cancel can reach JavaScript in either order, and no activation of the cell can happen while the menu is open).
  const pressHeld = React.useRef(false);
  const state = useMenuOpenState(undefined, next => {
    if (!next) {
      pressHeld.current = false;
    }
    onOpenChange?.(next);
  });
  const openURL = useOpenURL();
  // 'auto'/'native' take the system menu when it can carry every row; 'native' warns when it cannot.
  const asksSystem =
    hasSystemMenu && (presentation === 'auto' || presentation === 'native');
  // The rows are drawn only where they are needed: described for the system menu (it is configured before it opens),
  // otherwise by the drawn surface once it opens.
  // Described once per rows (items, menuContent, label): a re-render hands the system menu the same description, so the
  // platform's JSON of it is not rebuilt either (NativeSystemMenu memoizes on the description's identity).
  // The link opener is read through a ref (its identity follows the host services), so it does not re-describe the rows.
  const openURLRef = React.useRef(openURL);
  openURLRef.current = openURL;
  const describedOrReason = React.useMemo(
    () =>
      asksSystem
        ? describeMenuOrReason(label, menuRows(items, menuContent, label), {
            openURL: (href: string) => openURLRef.current(href),
            hideDisabled: true,
          })
        : null,
    [asksSystem, label, items, menuContent],
  );
  const {kind: resolvedKind, reason: fallbackReason} = resolveMenuPresentation({
    presentation,
    hasSystemMenuHost: hasSystemMenu,
    rowsReason: describedOrReason?.reason,
  });
  // Development only, once per reason (warnNativeFallback dedupes): no effect per cell.
  warnNativeFallback('ContextMenu', presentation, {
    kind: resolvedKind,
    ...(fallbackReason !== undefined ? {reason: fallbackReason} : null),
  });
  const described =
    resolvedKind === 'native' ? (describedOrReason?.described ?? null) : null;
  // A touch that opened the system menu (iOS) ends like the drawn menu's hold: set below, once the hold scope exists.
  const onSystemOpen = React.useRef<() => void>(() => undefined);
  const system = useBinding({
    described,
    trigger: 'longPress',
    isDisabled,
    wanted: state.wanted && isHidden !== true,
    setOpen: state.setOpen,
    component: 'ContextMenu',
    preview,
    onSystemOpen: () => onSystemOpen.current(),
  });
  const open = state.wanted && isHidden !== true && !system.isSystem;
  // Closed, a ContextMenu is only its area, the hold and (iOS) the system-menu binding: the drawn surface, its anchor,
  // outside and back dismiss, the layer key and the rows mount the first time it opens (a long list of cells scrolls
  // without them) and stay mounted after, so a close plays out and the next open is immediate.
  // A ref written in render: a render React discards can only mount the surface a moment early (harmless), never late.
  const hasOpened = React.useRef(false);
  if (open) {
    hasOpened.current = true;
  }
  const focusOnOpen = useOpenedAfterMount(open);
  // A long press opens at the touch point; the screen-reader button opens against the whole area.
  const [point, setPoint] = React.useState<Rect | null>(null);
  const area = React.useRef<HostInstance | null>(null);
  // The open surface's outside-dismiss mark: a touch inside the area is not an outside touch.
  const markInside = React.useRef<(() => void) | null>(null);
  const buttonNode = React.useRef<HostInstance | null>(null);
  const reportButton = React.useCallback((node: HostInstance | null) => {
    buttonNode.current = node;
  }, []);

  // The named "Show menu" accessibility action (VoiceOver's Actions rotor, TalkBack's actions) on the trigger's own
  // element: a library pressable inside claims it (Item, PressableCard, or an app's pressable through
  // useContextMenuAccessibilityActions); a single element child also gets it merged into its own actions (chained). On
  // iOS a claimed action replaces the screen-reader More button, as native iOS exposes context menus; elsewhere, and
  // when nothing claims it, the More button stays.
  const strings = useStrings();
  // Claims are counted in a ref: they decide only the iOS More button, which exists only while a screen reader runs, so
  // a claim re-renders the ContextMenu only then (a long list of cells mounting with no screen reader renders each once).
  const claims = React.useRef(0);
  const [, setClaimTick] = React.useState(0);
  const screenReaderOn = React.useRef(isScreenReader);
  screenReaderOn.current = isScreenReader;
  const openRef = React.useRef<() => void>(() => undefined);
  openRef.current = () => {
    setPoint(null);
    state.setOpen(true);
  };
  const claim = React.useCallback(() => {
    const changed = () => {
      if (screenReaderOn.current) {
        setClaimTick(tick => tick + 1);
      }
    };
    claims.current += 1;
    changed();
    return () => {
      claims.current -= 1;
      changed();
    };
  }, []);
  const menuAction = React.useMemo<ContextMenuActionValue | null>(
    () =>
      isDisabled
        ? null
        : {label: strings.showMenuAction, open: () => openRef.current(), claim},
    [isDisabled, strings.showMenuAction, claim],
  );
  const pressScope = React.useMemo(() => ({held: () => pressHeld.current}), []);
  const {trigger, claims: cloneClaims} = withShowMenuAction(
    children,
    menuAction,
    pressScope.held,
  );
  const showsMoreButton =
    isScreenReader &&
    !isDisabled &&
    !(isIOS() && (claims.current > 0 || cloneClaims));

  // `open` haptic (capabilities/hapticMap): a long press that opens the menu plays it (R10); the screen-reader button
  // is a tap and plays nothing.
  const haptics = useHaptics();
  const holdScope = usePressHoldScope();
  const hold = React.useRef<{
    timer: ReturnType<typeof setTimeout> | null;
    x: number;
    y: number;
  }>({timer: null, x: 0, y: 0});
  const cancelHold = () => {
    if (hold.current.timer !== null) {
      clearTimeout(hold.current.timer);
    }
    hold.current.timer = null;
  };
  // The release a hold consumed: its press handlers (dispatched in the same touch end) still see it, then it clears, so
  // a later activation that is not a touch on the area (a keyboard, TalkBack, Switch Control, a programmatic press) runs.
  const releaseTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTouch = () => {
    cancelHold();
    if (!pressHeld.current) {
      return;
    }
    if (releaseTimer.current !== null) {
      clearTimeout(releaseTimer.current);
    }
    releaseTimer.current = setTimeout(() => {
      releaseTimer.current = null;
      pressHeld.current = false;
    }, 0);
  };
  React.useEffect(
    () => () => {
      cancelHold();
      if (releaseTimer.current !== null) {
        clearTimeout(releaseTimer.current);
      }
    },
    [],
  );
  const onTouchStart = (event: GestureResponderEvent) => {
    pressHeld.current = false;
    markInside.current?.();
    cancelHold();
    if ((event.nativeEvent.touches?.length ?? 1) > 1) {
      return;
    }
    const {pageX, pageY} = event.nativeEvent;
    hold.current = {
      x: pageX,
      y: pageY,
      timer: setTimeout(() => {
        hold.current.timer = null;
        // The hold is recognised: the child's press under the finger is cancelled before the menu opens.
        holdScope.consume();
        pressHeld.current = true;
        setPoint({x: pageX, y: pageY, width: 0, height: 0});
        haptics.open();
        state.setOpen(true);
      }, TOOLTIP_LONG_PRESS_MS),
    };
  };
  // The system menu (iOS) recognises the hold itself: when a touch opens it, the release under the open menu presses
  // nothing, as UIKit swallows it and as the drawn menu's hold does: library press targets are cancelled and the child's
  // own (and useContextMenuPressScope's) handlers skip that release. The menu's close clears it (no activation of the
  // cell can happen while the menu is open), so the area takes no touch handlers in system mode.
  onSystemOpen.current = () => {
    holdScope.consume();
    pressHeld.current = true;
  };
  const onTouchMove = (event: GestureResponderEvent) => {
    if (
      Math.hypot(
        event.nativeEvent.pageX - hold.current.x,
        event.nativeEvent.pageY - hold.current.y,
      ) > TOOLTIP_TOUCH_SLOP
    ) {
      cancelHold();
    }
  };

  const base = baseTargetProps(inspectBase);
  const content = (
    <PressHoldScopeContext.Provider value={isDisabled ? null : holdScope}>
      <ContextMenuActionContext.Provider value={menuAction}>
        <ContextMenuPressContext.Provider value={pressScope}>
          {trigger}
        </ContextMenuPressContext.Provider>
      </ContextMenuActionContext.Provider>
    </PressHoldScopeContext.Provider>
  );
  // A closed system-menu cell with nothing on its area (no id, not hidden, not inspected, no screen-reader button, no
  // drawn surface) is the menu host alone: the area view would be layout-only, so the cell adds one host node to its row,
  // not two (Fabric flattens a layout-only view on a device; this does it everywhere). Anything on the area keeps it.
  // A shape switch remounts the trigger: the inspector starting to record (dev tooling) and the screen-reader button
  // appearing do. `hasOpened` (the drawn surface, which anchors to the area) only turns true while `isSystem` is false
  // (`open` excludes the system menu), so the bare shape never meets a drawn menu.
  if (
    system.isSystem &&
    !showsMoreButton &&
    !hasOpened.current &&
    base.testID === undefined &&
    base.ref === undefined &&
    base.style === undefined
  ) {
    return <>{system.wrap(content, {style: s.area})}</>;
  }
  return (
    <View
      {...base}
      ref={withInspectRef(base, area)}
      style={[s.area, base.style]}
      {...(isDisabled || system.isSystem
        ? null
        : {
            onTouchStart,
            onTouchMove,
            onTouchEnd: endTouch,
            onTouchCancel: endTouch,
          })}>
      {system.wrap(content, {
        testID: id !== undefined ? `${id}-system-menu` : undefined,
      })}
      {showsMoreButton ? (
        <View style={s.screenReaderButton}>
          <AccessibilityFocusTargetContext.Provider value={reportButton}>
            <IconButton
              label={label}
              icon="moreHorizontal"
              variant="ghost"
              size="sm"
              onClick={() => {
                setPoint(null);
                state.toggle();
              }}
              {...(id !== undefined ? {id: `${id}-button`} : null)}
            />
          </AccessibilityFocusTargetContext.Provider>
        </View>
      ) : null}
      {hasOpened.current ? (
        <ContextMenuSurface
          open={open}
          presentation={presentation}
          area={area}
          point={point}
          label={label}
          size={size}
          items={items}
          menuContent={menuContent}
          close={state.close}
          focusOnOpen={focusOnOpen}
          markInside={markInside}
          buttonNode={buttonNode}
          id={id}
        />
      ) : null}
    </View>
  );
}

/** The menu's rows: from data items, or the app's own menu content. */
function menuRows(
  items: ContextMenuProps['items'],
  menuContent: React.ReactNode,
  label: string,
): React.ReactNode {
  return items !== undefined && items.length > 0
    ? renderOptions(items, undefined, label)
    : menuContent;
}

interface ContextMenuSurfaceProps {
  open: boolean;
  presentation: NonNullable<ContextMenuProps['presentation']>;
  area: React.RefObject<HostInstance | null>;
  point: Rect | null;
  label: string;
  size: NonNullable<ContextMenuProps['size']>;
  items: ContextMenuProps['items'];
  menuContent: React.ReactNode;
  close: () => void;
  focusOnOpen: boolean;
  markInside: React.MutableRefObject<(() => void) | null>;
  buttonNode: React.RefObject<HostInstance | null>;
  id: string | undefined;
}

/**
 * The drawn menu: mounted the first time the ContextMenu opens (see there). It measures the area itself (the anchor a
 * screen-reader open uses), holds the outside and back dismiss while open, returns focus to the More button on close
 * and draws the rows.
 */
function ContextMenuSurface({
  open,
  presentation,
  area,
  point,
  label,
  size,
  items,
  menuContent,
  close,
  focusOnOpen,
  markInside,
  buttonNode,
  id,
}: ContextMenuSurfaceProps): React.JSX.Element {
  const layer = useLayerContext();
  const key = `astryx-context-menu-${React.useId()}`;
  const kind = useSurfaceKind(open, presentation);
  // The area in the window: where it was when the menu opened, and where it is now. A scroll container the area sits in
  // (a ChatMessageList) sends a settle notice when its scroll comes to rest, and the area is measured again, so the menu
  // follows its message.
  const [anchor, setAnchor] = React.useState<{
    opened: Rect;
    now: Rect;
  } | null>(null);
  const [localSize, setLocalSize] = React.useState({width: 0, height: 0});
  const measure = React.useCallback(() => {
    area.current?.measureInWindow((x, y, width, height) => {
      setAnchor(previous => {
        if (
          previous &&
          previous.now.x === x &&
          previous.now.y === y &&
          previous.now.width === width &&
          previous.now.height === height
        ) {
          return previous;
        }
        const now = {x, y, width, height};
        return {opened: previous?.opened ?? now, now};
      });
      setLocalSize(previous =>
        previous.width === width && previous.height === height
          ? previous
          : {width, height},
      );
    });
  }, [area]);
  React.useEffect(() => {
    if (!open) {
      setAnchor(previous => (previous === null ? previous : null));
      return;
    }
    measure();
  }, [open, measure]);
  useAnchorSettle(open && kind === 'popover', measure);
  const windowAnchor = anchor?.now ?? null;
  // A long press opens at the touch point: it moves with the area.
  const openedPoint =
    point && anchor
      ? {
          ...point,
          x: point.x + anchor.now.x - anchor.opened.x,
          y: point.y + anchor.now.y - anchor.opened.y,
        }
      : point;
  // The touch that dismisses the menu reaches nothing under it: useOutsideDismiss holds the layer's dismiss shield (R13).
  const outside = useOutsideDismiss(open && kind === 'popover', close);
  markInside.current = outside.markInside;
  const escapeRef = React.useRef<() => void>(close);
  useBackDismiss(open && kind === 'popover', () => escapeRef.current());
  useAccessibilityFocusReturn(buttonNode, open);
  return (
    <MenuSurface
      open={open}
      kind={kind}
      component="ContextMenu"
      layer={layer}
      layerKey={key}
      windowAnchor={openedPoint ?? windowAnchor}
      localAnchor={{x: 0, y: 0, ...localSize}}
      placement="below"
      alignment="start"
      minWidth={MENU_METRICS.contextMinWidth}
      title={label}
      density={size}
      close={close}
      markInside={outside.markInside}
      escapeRef={escapeRef}
      focusOnOpen={focusOnOpen}
      testID={id !== undefined ? `${id}-menu` : undefined}>
      {menuRows(items, menuContent, label)}
    </MenuSurface>
  );
}
