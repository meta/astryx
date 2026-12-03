// Copyright (c) Meta Platforms, Inc. and affiliates.
'use client';

/**
 * @file ContextMenu.tsx
 * @input Uses React, StyleX, useLayer, shared layer dismissal, the lazily
 *   loaded menu sheet (DropdownMenu/lazyMenuBottomSheet), useListFocus, the
 *   presentation resolver (usePresentation), useLongPress, and the touch layer
 *   (ContextMenuTouchLayer), which loads at the first press of a finger or a
 *   pen on a trigger
 * @output Exports ContextMenu with cursor-popover and touch-sheet presentations
 * @position Core implementation; consumed by index.ts
 *
 * Right-click context menu positioned at the cursor. The cursor point is
 * captured as an offset *inside the trigger* and materialized as a 1px
 * anchor element, so the menu is positioned relative to the trigger's context
 * (via CSS anchor positioning) rather than the viewport. It therefore follows
 * the content on scroll and auto-flips at viewport edges, while still appearing
 * under the cursor.
 * Reuses DropdownMenu item rendering and keyboard navigation.
 *
 * Supports two content modes with a single keyboard/focus path:
 * - **Data-driven**: pass `items` array (converted to components internally)
 * - **Compound-component**: pass `menuContent` JSX directly
 *
 * Both modes use useListFocus for DOM-based keyboard navigation.
 * Open state is managed internally — right-click opens, click-outside/Escape closes.
 * The menu's layer mounts at its first open, and shows as it attaches
 * (`useLayer`'s `lazyMount`, kept mounted after the first show): a closed
 * context menu that was never opened adds no popover element to the page (a
 * table with a menu on every cell would otherwise carry one per cell). Once
 * mounted it stays, so every later open and close, its exit animation
 * included, runs as before. A finger's hold mounts it, closed, at the
 * commit, so the show at 735 ms only reveals it. A hold that ends with no
 * menu unmounts it again.
 * The trigger wrapper is a `div` by default; `triggerAs` makes it an inline
 * `span`, so a reference inside prose can own a context menu without
 * breaking the text flow.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/ContextMenu/ContextMenu.doc.mjs
 * - /packages/core/src/ContextMenu/ContextMenu.test.tsx
 * - /packages/core/src/ContextMenu/ContextMenuTouchLayer.tsx (the touch layer)
 * - /packages/core/src/ContextMenu/contextMenuTouchLoader.ts (its load)
 * - /packages/core/src/ContextMenu/contextMenuPress.ts (touch timeline)
 * - /packages/core/src/ContextMenu/contextMenuPressFeedback.ts (press feedback)
 * - /packages/core/src/ContextMenu/index.ts
 * - /apps/storybook/stories/ContextMenu.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/ContextMenu/ (showcase blocks)
 */

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '../Button';
import {Heading} from '../Heading';
import {Icon} from '../Icon';
import {useLayerInternal} from '../Layer/useLayer';
import {LayerDepthProvider} from '../Layer/LayerDepthContext';
import {useLayerDismissal} from '../Layer/useLayerDismissal';
import {currentGesture} from '../Layer/gestureCounter';
import {useOutsidePress} from '../Layer/outsidePress';
import {
  MenuBottomSheet,
  MenuBottomSheetActionList,
  MenuBottomSheetWithoutActionList,
  preloadMenuBottomSheetActionList,
} from '../DropdownMenu/lazyMenuBottomSheet';
import {menuBottomSheetStyles} from '../DropdownMenu/menuBottomSheet.stylex';
import {renderDropdownItems} from '../DropdownMenu/renderDropdownItems';
import {
  DropdownMenuContext,
  DropdownMenuRootOpenContext,
  type DropdownMenuContextValue,
} from '../DropdownMenu/DropdownMenuContext';
import {
  MENU_ITEM_ROLES,
  MENU_ITEM_SELECTOR,
  MENU_ROW_SELECTOR,
  MENU_BOUNDARY_SELECTOR,
  activateMenuItem,
} from '../DropdownMenu/menuItemRoles';
import {useMenuOverflow} from '../DropdownMenu/useMenuOverflow';
import {useMenuDrillIn} from '../DropdownMenu/useMenuDrillIn';
import {useCommittedRefInto} from '../hooks/useCommittedRef';
import {subscribeInput} from '../utils/inputStream';
import {useInternalListFocus} from '../hooks/useListFocus';
import {useLongPress} from '../hooks/useLongPress';
import {pressableProps} from '../utils/pressFeedback';
import {useMenuPress} from '../hooks/useMenuPress';
import {useTypeahead} from '../hooks/useTypeahead';
import {shadowHostOf} from '../utils/flatTree';
import {usePresentation} from '../utils/presentation';
import {contextMenu} from '../motion/uikit/contextMenu';
import type {
  ContextMenuTouchHandle,
  LateTouch,
  TriggerGrowth,
} from './ContextMenuTouchLayer';
import {
  requestContextMenuTouchLayer,
  useContextMenuTouchLayer,
} from './contextMenuTouchLoader';
import {layerAnimations} from '../Layer/layerAnimations.stylex';
import {surfaceEdgeStyles} from '../Popover/surfaceEdge.stylex';
import {layerViewportInset} from '../Layer/layerViewportInset.stylex';
import {
  colorVars,
  spacingVars,
  radiusVars,
  durationVars,
  easeVars,
  shadowVars,
} from '../theme/tokens.stylex';
import {mergeProps} from '../utils';
import {menuDirectionMirror} from '../DropdownMenu/menuDirectionMirror.stylex';
import type {BaseProps} from '../BaseProps';
import type {StyleXStyles} from '../theme/types';
import {themeProps} from '../utils/themeProps';
import type {
  DropdownMenuOption,
  DropdownMenuItemData,
  DropdownMenuDividerData,
  DropdownMenuSection,
} from '../DropdownMenu/DropdownMenu';

import {useMergedRefs} from '../hooks/useMergedRefs';
import type {AdaptivePresentation} from '../hooks/useAdaptivePresentation';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/ContextMenu/ContextMenu.generated';

registerEnglishFallback(english);

const styles = stylex.create({
  // Trigger wrapper. `position: relative` makes the containing block for the
  // absolutely positioned cursor anchor below. So the anchor point follows
  // the trigger, and scrolls with it, instead of the page. The iOS callout and
  // text selection stay off. A long press or a right-click then opens this
  // menu instead of selecting the trigger's text. The
  // gesture host adds its own lock for a held press.
  trigger: {
    position: 'relative',
    WebkitTouchCallout: 'none',
    WebkitUserSelect: 'none',
    userSelect: 'none',
  },
  // The trigger's own visual, which the press feedback grows. It is a box
  // only while a press grows it, on a block trigger whose menu opens at the
  // finger. At rest it is no box, so the trigger lays out, clips and cuts its
  // children itself.
  triggerVisualNone: {
    display: 'contents',
  },
  // As a box it lays its children out as the trigger would, and fills the
  // trigger in block, flex and grid layout. A full-height child then keeps a
  // set-height trigger's height. The cursor anchor stays outside it, so a
  // layer never takes the press's scale.
  triggerVisual: {
    display: 'inherit',
    flexDirection: 'inherit',
    flexWrap: 'inherit',
    alignItems: 'inherit',
    alignContent: 'inherit',
    justifyContent: 'inherit',
    justifyItems: 'inherit',
    rowGap: 'inherit',
    columnGap: 'inherit',
    gridTemplateColumns: 'inherit',
    gridTemplateRows: 'inherit',
    gridTemplateAreas: 'inherit',
    gridAutoFlow: 'inherit',
    gridAutoColumns: 'inherit',
    gridAutoRows: 'inherit',
    flexGrow: 1,
    alignSelf: 'stretch',
    gridColumn: '1 / -1',
    gridRow: '1 / -1',
    minWidth: 0,
    height: '100%',
    borderRadius: 'inherit',
  },
  // The text of a trigger that cuts its own text sits in the box, so the box
  // clips and cuts it as the trigger would. Any other trigger keeps its own
  // clip, its children's rings and its own scrolling.
  triggerVisualCut: {
    overflow: 'inherit',
    textOverflow: 'inherit',
  },
  // 1px anchor placed at the cursor point within the trigger. The menu is
  // anchored to this element, so it sits under the cursor yet is positioned
  // relative to the trigger's context — it follows the content on scroll and
  // the browser can auto-flip it against the viewport edges. It owns a box
  // because WebKit counts an empty anchor box as clipped, and the default
  // `position-visibility: anchors-visible` then hides the menu.
  cursorAnchor: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    pointerEvents: 'none',
  },
  menu: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-0-5'],
    // 300 px, and no taller than its layer's block-size cap, which folds in
    // the software keyboard's.
    maxHeight: stylex.firstThatWorks(
      `min(300px, ${layerViewportInset.maxBlockSize})`,
      `min(300px, ${layerViewportInset.maxBlockSizeFallback})`,
    ),
    overflowY: 'auto',
    '--_dropdown-menu-radius': radiusVars['--radius-container'],
    // Theme corner variables inherit. Reset them, so a nested surface that the
    // theme does not style hands out its own radius.
    '--_dropdown-menu-radius-top-left': 'initial',
    '--_dropdown-menu-radius-top-right': 'initial',
    '--_dropdown-menu-radius-bottom-right': 'initial',
    '--_dropdown-menu-radius-bottom-left': 'initial',
    '--_dropdown-menu-radius-start-start': 'initial',
    '--_dropdown-menu-radius-start-end': 'initial',
    '--_dropdown-menu-radius-end-start': 'initial',
    '--_dropdown-menu-radius-end-end': 'initial',
    '--_dropdown-menu-padding': spacingVars['--spacing-1'],
    padding: spacingVars['--spacing-1'],
    borderRadius: 'var(--_dropdown-menu-radius)',
    backgroundColor: colorVars['--color-background-popover'],
    boxShadow: shadowVars['--shadow-low'],
    // Its forced-colors edge is surfaceEdgeStyles.edgeKeepingFocus.
    opacity: 1,
    transitionProperty: 'opacity',
    transitionDuration: durationVars['--duration-fast'],
    transitionTimingFunction: easeVars['--ease-standard'],
    userSelect: 'none',
    WebkitTouchCallout: 'none',
    // A touch open focuses the menu itself, so no row is lit. The menu is an
    // internal focus target, not a control, so it shows no browser ring.
    // Keyboard focus moves to an item instead.
    outline: 'none',
  },
  // Scroll ownership by the browser's own signal; see DropdownMenu.
  touchPinchZoom: {
    touchAction: 'pinch-zoom',
  },
  touchPanYPinchZoom: {
    touchAction: 'pan-y pinch-zoom',
    overscrollBehavior: 'contain',
  },
  popover: {
    minWidth: '160px',
  },
  popoverCustomWidth: (width: string | number) => ({
    minWidth: typeof width === 'number' ? `${width}px` : width,
  }),
  sheetMenu: {
    boxSizing: 'border-box',
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-0-5'],
    width: '100%',
    '--_dropdown-menu-radius': radiusVars['--radius-container'],
    // Theme corner variables inherit. Reset them, so a nested surface that the
    // theme does not style hands out its own radius.
    '--_dropdown-menu-radius-top-left': 'initial',
    '--_dropdown-menu-radius-top-right': 'initial',
    '--_dropdown-menu-radius-bottom-right': 'initial',
    '--_dropdown-menu-radius-bottom-left': 'initial',
    '--_dropdown-menu-radius-start-start': 'initial',
    '--_dropdown-menu-radius-start-end': 'initial',
    '--_dropdown-menu-radius-end-start': 'initial',
    '--_dropdown-menu-radius-end-end': 'initial',
    '--_dropdown-menu-padding': spacingVars['--spacing-1'],
    padding: spacingVars['--spacing-1'],
    borderRadius: 'var(--_dropdown-menu-radius)',
    backgroundColor: colorVars['--color-background-surface'],
    outline: 'none',
    userSelect: 'none',
  },
  // The menu's own inset inside the sheet content box (menuBottomSheetStyles
  // .content): the 4px at the sides the content box keeps plus the menu's
  // 4px padding; above the first row, the menu's 4px below the band the sheet
  // keeps under its grab bar.
  sheetMenuInset: {
    paddingBlockStart: spacingVars['--spacing-1'],
    paddingBlockEnd: spacingVars['--spacing-1'],
    paddingInline: `calc(${spacingVars['--spacing-1']} + ${spacingVars['--spacing-1']})`,
    // Bleeding rows read the padding this element applies.
    '--container-padding-block-start': spacingVars['--spacing-1'],
    '--container-padding-block-end': spacingVars['--spacing-1'],
    '--container-padding-inline-start': `calc(${spacingVars['--spacing-1']} + ${spacingVars['--spacing-1']})`,
    '--container-padding-inline-end': `calc(${spacingVars['--spacing-1']} + ${spacingVars['--spacing-1']})`,
  },
  sheetHeader: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    marginBottom: spacingVars['--spacing-2'],
  },
  sheetRootHeading: {
    marginInlineStart: spacingVars['--spacing-3'],
  },
  sheetViewHeading: {
    outline: 'none',
  },
});

/**
 * Keeps the 1px cursor anchor inside the trigger along one axis. A point in
 * the trigger's last pixel (Shift+F10 opens on its bottom edge) steps back by
 * that pixel: past the edge the anchor would add scrollable overflow, and a
 * scroller whose edge meets the trigger's would clip it and hide the menu.
 * Any other point, inside the trigger or not, stays where it is.
 */
function keepAnchorInside(offset: number, size: number): number {
  return offset > size - 1 && offset <= size ? Math.max(size - 1, 0) : offset;
}

/**
 * Whether a move takes a kept finger or pen past the press's drift tolerance
 * on either axis, from where it landed. A touch move names its finger by
 * `identifier`; a pointer move names none. The touch layer judges later moves
 * itself; this judges the moves before it loads.
 */
function driftsPastTolerance(
  late: LateTouch,
  to: {readonly clientX: number; readonly clientY: number},
  identifier?: number,
): boolean {
  const {allowableMovement} = contextMenu.press;
  const landings =
    late.kind === 'pen'
      ? [late.pointerDown]
      : Array.from(late.touchStart.changedTouches).filter(
          landed =>
            identifier === undefined || landed.identifier === identifier,
        );
  return landings.some(
    landed =>
      Math.abs(to.clientX - landed.clientX) > allowableMovement ||
      Math.abs(to.clientY - landed.clientY) > allowableMovement,
  );
}

/**
 * Watches a kept pen through its window's shared input stream until it lifts,
 * is cancelled or drifts past the press's tolerance, and then calls `onGone`.
 * A pen has no implicit capture, so the window hears it wherever it goes.
 * Returns the function that stops it.
 */
function watchLatePen(
  view: Window,
  late: Extract<LateTouch, {kind: 'pen'}>,
  onGone: () => void,
): () => void {
  const isThisPen = (event: PointerEvent) =>
    event.pointerId === late.pointerDown.pointerId;
  const stops = [
    subscribeInput(view, 'pointerup', event => {
      if (isThisPen(event)) {
        onGone();
      }
    }),
    subscribeInput(view, 'pointercancel', event => {
      if (isThisPen(event)) {
        onGone();
      }
    }),
    subscribeInput(view, 'pointermove', event => {
      if (isThisPen(event) && driftsPastTolerance(late, event)) {
        onGone();
      }
    }),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
  };
}

/**
 * Watches a finger whose pointerdown reached the trigger before the touch
 * layer loaded, through its window's shared input stream: React hears no
 * event on content that another React root slots into the trigger. The
 * finger's touchstart on the trigger keeps it. Its lift, its cancel, a second
 * finger on the trigger or a drift past the press's tolerance calls `onGone`.
 * Returns the function that stops it.
 */
function watchLateFinger(
  view: Window,
  trigger: Element,
  pointerId: number,
  keep: (late: LateTouch) => void,
  kept: () => LateTouch | null,
  onGone: () => void,
): () => void {
  const isKeptFinger = (event: TouchEvent) => {
    const late = kept();
    return (
      late?.kind === 'finger' &&
      Array.from(event.changedTouches).some(touch =>
        Array.from(late.touchStart.changedTouches).some(
          landed => landed.identifier === touch.identifier,
        ),
      )
    );
  };
  const stops = [
    subscribeInput(view, 'touchstart', event => {
      const path = event.composedPath();
      if (!path.includes(trigger)) {
        return;
      }
      if (event.touches.length !== 1) {
        onGone();
        return;
      }
      keep({
        kind: 'finger',
        touchStart: event,
        pointerId,
        target: path[0] ?? event.target,
      });
    }),
    subscribeInput(view, 'touchmove', event => {
      const late = kept();
      if (
        late?.kind === 'finger' &&
        Array.from(event.changedTouches).some(touch =>
          driftsPastTolerance(late, touch, touch.identifier),
        )
      ) {
        onGone();
      }
    }),
    subscribeInput(view, 'pointermove', event => {
      const late = kept();
      if (
        late?.kind === 'finger' &&
        event.pointerId === pointerId &&
        driftsPastTolerance(late, event)
      ) {
        onGone();
      }
    }),
    subscribeInput(view, 'touchend', event => {
      if (isKeptFinger(event)) {
        onGone();
      }
    }),
    subscribeInput(view, 'touchcancel', event => {
      if (isKeptFinger(event)) {
        onGone();
      }
    }),
    subscribeInput(view, 'pointerup', event => {
      if (event.pointerId === pointerId) {
        onGone();
      }
    }),
    subscribeInput(view, 'pointercancel', event => {
      if (event.pointerId === pointerId) {
        onGone();
      }
    }),
  ];
  return () => {
    for (const stop of stops) {
      stop();
    }
  };
}

// =============================================================================
// Types
// =============================================================================

export type ContextMenuItemData = DropdownMenuItemData;

export type ContextMenuDividerData = DropdownMenuDividerData;

export type ContextMenuSection = DropdownMenuSection;

export type ContextMenuOption = DropdownMenuOption;

// =============================================================================
// Props
// =============================================================================

interface ContextMenuBaseProps extends BaseProps {
  /** Ref forwarded to the trigger wrapper element. */
  ref?: React.Ref<HTMLElement>;
  /**
   * The element the trigger wrapper renders as. `div` is a block; `span` an
   * inline wrapper, so a reference inside prose can own a context menu
   * without breaking the text flow.
   * @default 'div'
   */
  triggerAs?: 'div' | 'span';
  /**
   * Styles applied to the trigger wrapper element (the right-click target).
   * By default the trigger is a plain block that hugs its content — pass a
   * fill style (e.g. `width/height: 100%`) when the whole parent area should
   * be right-clickable (as the Table does for full-cell context menus).
   */
  triggerXstyle?: StyleXStyles | StyleXStyles[];
  /** The trigger area — right-click on this to open the menu. */
  children: ReactNode;
  /** Custom menu width. @default '160px' */
  menuWidth?: number | string;
  /** Size of menu items. @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /**
   * Accessible name for the menu surface, announced when it opens.
   * @default 'Context menu'
   */
  label?: string;
  /** When true, right-click shows the native browser context menu instead. */
  isDisabled?: boolean;
  /** Called when the menu opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * Presentation policy for the menu.
   * - omitted: the menu at the pointer. Under a finger, a held finger opens it
   *   on iOS's timeline (the touch model).
   * - `popover`: the menu at the pointer on every device, as before. A held
   *   finger opens it at 500 ms through today's long press.
   * - `bottom-sheet`: open as an action sheet.
   * - `adaptive`: use a BottomSheet on compact coarse-pointer viewports and
   *   the cursor-positioned popover elsewhere.
   */
  presentation?: AdaptivePresentation;
  'data-testid'?: string;
}

interface ContextMenuDataProps extends ContextMenuBaseProps {
  /** Array of menu entries (data-driven mode). */
  items: ContextMenuOption[];
  menuContent?: undefined;
}

interface ContextMenuCompoundProps extends ContextMenuBaseProps {
  items?: undefined;
  /** Custom JSX menu content (compound mode). */
  menuContent: ReactNode;
}

export type ContextMenuProps = ContextMenuDataProps | ContextMenuCompoundProps;

// =============================================================================
// ContextMenu
// =============================================================================

/**
 * A context menu component that appears on right-click at cursor position.
 *
 * Supports two modes:
 * - **Data-driven**: pass `items` for static menus
 * - **Compound-component**: pass `menuContent` JSX for dynamic menus
 *
 * Both modes share the same DOM-based keyboard navigation via useListFocus.
 *
 * @example
 * ```
 * <ContextMenu
 *   items={[
 *     { label: 'Cut', onClick: () => handleCut() },
 *     { label: 'Copy', onClick: () => handleCopy() },
 *     { type: 'divider' },
 *     { label: 'Paste', onClick: () => handlePaste() },
 *   ]}
 * >
 *   <div>Right-click this area</div>
 * </ContextMenu>
 * ```
 */
export function ContextMenu({
  children,
  menuWidth,
  size = 'md',
  label: labelFromProps,
  isDisabled = false,
  onOpenChange,
  presentation,
  triggerAs = 'div',
  ref,
  className,
  style,
  xstyle,
  triggerXstyle,
  onContextMenu: onContextMenuProp,
  onTouchStart: onTouchStartProp,
  onTouchMove: onTouchMoveProp,
  onTouchEnd: onTouchEndProp,
  onTouchCancel: onTouchCancelProp,
  onPointerMove: onPointerMoveProp,
  onPointerDown: onPointerDownProp,
  'data-testid': testId,
  ...rest
}: ContextMenuProps) {
  const t = useComponentTranslator();
  const label = labelFromProps ?? t('@astryx.contextMenu.label');
  const backLabel = t('@astryx.dropdownMenu.back');
  // The surface, and whether the touch model applies: under a finger, unless
  // the caller pins `presentation="popover"`.
  const {surface, touchModes} = usePresentation(presentation, {
    whenOmitted: 'touch',
  });
  const usesBottomSheet = surface === 'bottom-sheet';
  // Separate content props (union discriminant) from DOM pass-through attrs.
  // The union means exactly one of items/menuContent exists in rest; destructure
  // both so triggerProps contains only DOM-safe attributes.
  const {
    items: itemsProp,
    menuContent: menuContentProp,
    ...triggerProps
  } = rest as {items?: ContextMenuOption[]; menuContent?: ReactNode} & Omit<
    typeof rest,
    'items' | 'menuContent'
  >;
  const items = itemsProp ?? [];
  const menuContent = menuContentProp;

  const usesSheetActionList = usesBottomSheet && itemsProp !== undefined;
  // Syncs the touch sheet's action list with the presentation: a data-driven
  // sheet menu loads its rows at rest, so its first open shows them at once. A
  // pointer menu never loads them.
  useEffect(() => {
    if (usesSheetActionList) {
      void preloadMenuBottomSheetActionList();
    }
  }, [usesSheetActionList]);

  const menuId = useId();
  // Cursor point in the trigger's local coordinate space (offset from the
  // trigger's top-left, in-flow). Stored here and written to the cursor
  // anchor element so the menu is positioned relative to the trigger context
  // — it scrolls with the content instead of sitting at a fixed viewport point.
  const positionRef = useRef({x: 0, y: 0});
  const cursorAnchorRef = useRef<HTMLSpanElement>(null);
  // The trigger's own visual: what the press feedback grows.
  const visualRef = useRef<HTMLDivElement>(null);
  // The box the trigger's visual needs while a press grows it, from the
  // touch layer; null at rest.
  const [growth, setGrowth] = useState<TriggerGrowth | null>(null);
  const triggerRef = useRef<HTMLElement>(null);
  // Element focused before the menu opened, restored when it closes so focus
  // does not fall to <body> after Escape or outside-click dismissal.
  const triggerFocusRef = useRef<HTMLElement | null>(null);
  // The gesture of the finger press that opened the menu (`Layer/
  // gestureCounter`), null when a mouse or the keyboard opened it: the
  // browser's compatibility mouse events for that same press are not presses
  // outside.
  const openingGestureRef = useRef<number | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  // An open from the trigger moves focus into the menu once it shows: a frame
  // after the show, which for a first open comes as its layer attaches. A
  // touch open focuses the menu itself; other opens focus its first row.
  const focusOnShowRef = useRef<'first' | 'menu' | null>(null);
  const focusFirstRef = useRef<() => void>(() => {});
  const focusMenuRef = useRef<() => void>(() => {});
  const [submenuPath, setSubmenuPath] = useState<ContextMenuItemData[]>([]);
  // The row reads a node label's text as the level opens. That text names the
  // sheet.
  const [submenuTitles, setSubmenuTitles] = useState<(string | undefined)[]>(
    [],
  );
  const currentSubmenu = submenuPath.at(-1);
  const currentItems = currentSubmenu?.items ?? items;
  const currentTitle = currentSubmenu?.label ?? label;
  const sheetLabel =
    typeof currentTitle === 'string'
      ? currentTitle
      : submenuTitles.at(-1) || label;

  // The mounted touch layer, for its press feedback and whether it times a
  // finger.
  const touchHandleRef = useRef<ContextMenuTouchHandle | null>(null);
  // The menu closed: a finger's menu is over, and the trigger returns with
  // the close itself (run by every close handler below).
  const endTouchOpen = useCallback(() => {
    touchHandleRef.current?.release();
  }, []);
  // The touch layer loads at the first press of a finger or a pen on a
  // trigger, and only while the touch model applies.
  const {layer: TouchLayer, hasFailed: hasTouchLayerFailed} =
    useContextMenuTouchLayer(touchModes && !isDisabled);
  // A finger or a pen that lands before the touch layer has loaded. The layer
  // begins it as it mounts, if it is still down.
  const lateTouchRef = useRef<LateTouch | null>(null);
  // Stops the watch on a kept press's lift and drift.
  const stopLateWatchRef = useRef<(() => void) | null>(null);
  const keepLate = useCallback((late: LateTouch | null) => {
    stopLateWatchRef.current?.();
    stopLateWatchRef.current = null;
    lateTouchRef.current = late;
  }, []);
  // The latest touch pointer to go down on the trigger. Chromium sends a
  // finger's pointerdown before its touchstart.
  const touchPointerIdRef = useRef<number | null>(null);
  const takeLateTouch = useCallback(() => {
    const late = lateTouchRef.current;
    keepLate(null);
    return late;
  }, [keepLate]);
  // What the interest listener below reads at each press.
  const interestRef = useRef({
    isWanted: false,
    hasLayer: false,
    hasFailed: false,
  });
  useCommittedRefInto(interestRef, {
    isWanted: touchModes && !isDisabled,
    hasLayer: TouchLayer != null,
    hasFailed: hasTouchLayerFailed,
  });
  // The first press that could open the menu loads the touch layer: a
  // finger's or a pen's, not a mouse's. A native listener hears it where React
  // does not: on content slotted into the trigger from another React root.
  // Until the layer loads, the press is watched through the window's shared
  // input stream: a pen until it lifts or drifts, and a finger from its
  // touchstart, as the touch handlers below keep a finger React hears.
  const listenForInterest = useCallback(
    (trigger: HTMLElement | null) => {
      if (trigger == null) {
        return;
      }
      const onPointerDown = (event: PointerEvent) => {
        const {isWanted, hasLayer, hasFailed} = interestRef.current;
        const view = trigger.ownerDocument.defaultView;
        if (
          event.pointerType === 'mouse' ||
          !isWanted ||
          hasLayer ||
          view == null
        ) {
          return;
        }
        if (hasFailed || !event.isPrimary) {
          if (event.pointerType === 'pen') {
            keepLate(null);
          }
        } else if (event.pointerType === 'pen') {
          const late = {
            kind: 'pen',
            pointerDown: event,
            target: event.composedPath()[0] ?? event.target,
          } as const;
          keepLate(late);
          stopLateWatchRef.current = watchLatePen(view, late, () =>
            keepLate(null),
          );
        } else {
          // A finger keeps a touchstart React already kept. Anything else
          // kept before goes.
          if (lateTouchRef.current?.kind === 'finger') {
            stopLateWatchRef.current?.();
          } else {
            keepLate(null);
          }
          stopLateWatchRef.current = watchLateFinger(
            view,
            trigger,
            event.pointerId,
            late => {
              lateTouchRef.current = late;
            },
            () => lateTouchRef.current,
            () => keepLate(null),
          );
        }
        requestContextMenuTouchLayer();
      };
      trigger.addEventListener('pointerdown', onPointerDown, {passive: true});
      return () => {
        trigger.removeEventListener('pointerdown', onPointerDown);
        keepLate(null);
      };
    },
    [keepLate],
  );

  const updateOpenState = useCallback(
    (nextIsOpen: boolean) => {
      if (!nextIsOpen) {
        setSubmenuPath([]);
        setSubmenuTitles([]);
        endTouchOpen();
      }
      setIsOpen(nextIsOpen);
      onOpenChange?.(nextIsOpen);
    },
    [endTouchOpen, onOpenChange],
  );

  const outsidePress = useOutsidePress();
  // Starts the outside-press watch as the menu shows. It is set below, where
  // the menu's list and its close exist.
  const watchOutsideRef = useRef<() => void>(() => {});
  const layer = useLayerInternal({
    mode: 'context',
    // Mounted at the first open and kept (see the file header).
    lazyMount: true,
    keepsMountAfterShow: true,
    onHide: useCallback(() => {
      outsidePress.stop();
      endTouchOpen();
      setIsOpen(false);
      onOpenChange?.(false);
      // Restore focus to the element that was focused before opening.
      const toRestore = triggerFocusRef.current;
      triggerFocusRef.current = null;
      if (toRestore && document.contains(toRestore)) {
        toRestore.focus();
      }
    }, [endTouchOpen, onOpenChange, outsidePress]),
    onShow: useCallback(() => {
      setIsOpen(true);
      onOpenChange?.(true);
      watchOutsideRef.current();
      const focusTarget = focusOnShowRef.current;
      if (focusTarget != null) {
        focusOnShowRef.current = null;
        requestAnimationFrame(() =>
          focusTarget === 'menu'
            ? focusMenuRef.current()
            : focusFirstRef.current(),
        );
      }
    }, [onOpenChange]),
    lightDismiss: false,
  });

  const closeMenu = useCallback(() => {
    if (usesBottomSheet) {
      updateOpenState(false);
    } else {
      layer.hide();
    }
  }, [layer, updateOpenState, usesBottomSheet]);

  const handleBottomSheetSelect = useCallback(
    (item: ContextMenuItemData, event: React.MouseEvent) => {
      if (item.isDisabled) {
        return;
      }
      item.onClick?.(event);
      if (item.hasCloseOnSelect !== false) {
        closeMenu();
      }
    },
    [closeMenu],
  );

  const setSheetHeadingRef = useCallback(
    (node: HTMLHeadingElement | null) => {
      if (node && isOpen && submenuPath.length > 0) {
        node.focus({preventScroll: true});
      }
    },
    [isOpen, submenuPath.length],
  );

  const {
    listRef,
    handleKeyDown: listNavKeyDown,
    focusFirst,
    focusItem,
    ownsEvent,
    getItems: getMenuItems,
  } = useInternalListFocus<HTMLDivElement>({
    itemSelector: MENU_ROW_SELECTOR,
    reachesDisabledItems: true,
    boundarySelector: MENU_BOUNDARY_SELECTOR,
    // Menus wrap from the last row to the first and back.
    wrap: true,
    hasPaging: true,
    // A right-click or long-press focuses the first row without the keyboard
    // ring; the context-menu key or Shift+F10 shows it.
    focusFollowsLastInput: true,
  });
  focusFirstRef.current = focusFirst;
  const focusMenu = useCallback(
    () => listRef.current?.focus({preventScroll: true}),
    [listRef],
  );
  useCommittedRefInto(focusMenuRef, focusMenu);

  // Join the shared stack so an Escape press dismisses exactly one top-most
  // surface. BottomSheet owns its own dismissal path.
  useLayerDismissal({
    isActive: isOpen && !usesBottomSheet,
    onDismiss: closeMenu,
    getContainer: () => listRef.current,
  });

  // Typeahead over the menu items, disabled ones included, matched on each
  // row's LABEL alone.
  // Reuses the hook's scoped item collection so an inline submenu flyout's
  // items aren't swept in.
  const typeahead = useTypeahead({
    getItemLabels: () => getMenuItems().map(el => el.textContent),
    onMatch: focusItem,
    getCurrentIndex: () =>
      getMenuItems().findIndex(
        el =>
          el === document.activeElement || el.contains(document.activeElement),
      ),
  });

  // The menu is a manual popover: native light dismiss would read the mouseup
  // of the opening right-click as a press outside. So one watch closes it. A
  // mouse or a pen closes it at the press. Under the touch model, a touch
  // closes it as it begins to pan, or at its lift, and the page stays free to
  // scroll. Otherwise a touch closes it at its compatibility mousedown. The
  // press that opened the menu keeps it open.
  const watchOutside = useCallback(() => {
    const trigger = triggerRef.current;
    if (trigger == null) {
      return;
    }
    // The menu mounts after its first show, so each press reads it then. It
    // renders in the trigger's own root, which may be another window's.
    const root = trigger.getRootNode();
    outsidePress.start(
      trigger,
      path => listRef.current != null && path.includes(listRef.current),
      () => {
        if (currentGesture() !== openingGestureRef.current) {
          closeMenu();
        }
      },
      {
        pointerTypes: touchModes ? ['touch'] : [],
        closesOnPan: touchModes,
        pressTypes: touchModes ? ['mouse', 'pen'] : ['mouse', 'pen', 'touch'],
        root: shadowHostOf(root) != null ? root : null,
      },
    );
  }, [closeMenu, listRef, outsidePress, touchModes]);
  useCommittedRefInto(watchOutsideRef, watchOutside);

  const listKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      // A submenu flyout renders inline inside this menu; its key events bubble
      // up here. Let that level own them — only handle events from this level.
      // Except Tab: each open flyout has closed itself as the key bubbled up,
      // and the menu closes as Tab from one of its own rows would (APG).
      if (!ownsEvent(e)) {
        if (e.key === 'Tab') {
          closeMenu();
        }
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        // A held key's auto-repeat never activates.
        if (e.repeat) {
          return;
        }
        const focused = document.activeElement as HTMLElement | null;
        if (
          focused &&
          MENU_ITEM_ROLES.has(focused.getAttribute('role') ?? '')
        ) {
          // The synthesized click keeps the key's modifiers, so a modified
          // Enter on a link row opens the way a modified click would.
          activateMenuItem(focused, e);
        }
        return;
      }
      // APG menu pattern: Tab closes the menu. Menu items are tabIndex={-1}
      // so Tab would otherwise leak focus into the page while the menu stayed
      // open (menus-5). Do NOT preventDefault — closing restores focus to the
      // previously focused element, and the browser's default Tab then
      // continues from there to the next element.
      if (e.key === 'Tab') {
        closeMenu();
        return;
      }
      if (typeahead.onKeyDown(e)) {
        e.preventDefault();
        return;
      }
      listNavKeyDown(e);
    },
    [listNavKeyDown, closeMenu, typeahead, ownsEvent],
  );

  // The box the cursor anchor's offsets are measured from: its containing
  // block. That is the trigger, unless a caller's triggerXstyle leaves the
  // trigger unpositioned so that another box holds the anchor.
  const getAnchorBaseRect = useCallback((): DOMRect | undefined => {
    const base = cursorAnchorRef.current?.offsetParent;
    return (
      base instanceof HTMLElement ? base : triggerRef.current
    )?.getBoundingClientRect();
  }, []);

  // Place the 1px cursor anchor at a point in the trigger's local
  // coordinate space and open the menu. Positioning the anchor inside the
  // trigger (rather than storing viewport coordinates on the menu itself) is
  // what makes the menu context-relative: it scrolls with the content and the
  // browser auto-flips it against the viewport edges via CSS anchor positioning.
  const openAtLocalPoint = useCallback(
    (
      localX: number,
      localY: number,
      focusEl: HTMLElement | null,
      // A touch open focuses the menu itself: UIKit lights no row until the
      // finger moves onto one. Pointer and keyboard opens focus the first
      // item (APG menu pattern); arrow keys reach the items from the menu.
      focusTarget: 'first' | 'menu' = 'first',
    ) => {
      const rect = getAnchorBaseRect();
      const x = rect ? keepAnchorInside(localX, rect.width) : localX;
      const y = rect ? keepAnchorInside(localY, rect.height) : localY;
      positionRef.current = {x, y};
      const anchorEl = cursorAnchorRef.current;
      if (anchorEl) {
        anchorEl.style.left = `${x}px`;
        anchorEl.style.top = `${y}px`;
      }
      // Remember the element focused before opening so we can restore it on
      // close (Escape or outside-click), instead of dropping focus to <body>.
      triggerFocusRef.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : focusEl;
      if (usesBottomSheet) {
        updateOpenState(true);
      } else {
        // A first open mounts the layer, and the show runs from the popover
        // element's callback ref as it attaches, in the same commit, before
        // the browser paints; a later one shows at once.
        focusOnShowRef.current = focusTarget;
        layer.show();
      }
    },
    [getAnchorBaseRect, layer, updateOpenState, usesBottomSheet],
  );

  // The hold's commit: the menu shows at its moment or at the lift, so its
  // layer mounts now, closed, and the show only reveals it.
  const prepareMenu = useCallback(() => {
    if (!usesBottomSheet) {
      layer.prepare();
    }
  }, [layer, usesBottomSheet]);

  // A client point in the cursor anchor's coordinates: measured from its
  // containing block, as `openAtLocalPoint` reads them. The press feedback
  // grows only the trigger's visual, so that box is as laid out. The point
  // stays inside that box.
  const toTriggerLocal = useCallback(
    (point: {x: number; y: number}): {x: number; y: number} => {
      const rect = getAnchorBaseRect();
      if (rect == null) {
        return point;
      }
      return {
        x: Math.min(Math.max(point.x - rect.left, 0), rect.width),
        y: Math.min(Math.max(point.y - rect.top, 0), rect.height),
      };
    },
    [getAnchorBaseRect],
  );

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      if (isDisabled) {
        return;
      }
      e.preventDefault();
      const rect = getAnchorBaseRect();
      // A keyboard-initiated contextmenu (Shift+F10 / the Menu key) fires a
      // `contextmenu` event whose coordinates are (0, 0) in several browsers.
      // Detect that and anchor the menu to the trigger's bottom-left instead,
      // so the menu is reachable without a pointer (menus-8).
      const isKeyboardInvoked =
        e.clientX === 0 && e.clientY === 0 && e.detail === 0;
      // Convert the viewport cursor point into the trigger's local space so
      // the anchor lives inside the (scrollable) trigger context.
      const trigger = triggerRef.current?.getBoundingClientRect();
      let localX = 0;
      let localY = rect?.height ?? 0;
      if (rect && isKeyboardInvoked && trigger) {
        localX = trigger.left - rect.left;
        localY = trigger.bottom - rect.top;
      } else if (rect && !isKeyboardInvoked) {
        localX = e.clientX - rect.left;
        localY = e.clientY - rect.top;
      }
      // A finger's long press reaches here as a pointer `contextmenu` where
      // the browser sends one (Chromium); its compatibility mousedown then
      // belongs to the opening press. A mouse or the keyboard opens without
      // one, so every later mousedown is a press outside.
      openingGestureRef.current =
        (e.nativeEvent as Partial<PointerEvent>).pointerType === 'touch'
          ? currentGesture()
          : null;
      openAtLocalPoint(localX, localY, e.currentTarget as HTMLElement);
    },
    [isDisabled, openAtLocalPoint, getAnchorBaseRect],
  );

  // Touch invocation. Under the touch model, the touch layer runs UIKit's long
  // press and asks for the menu here, at the client point where the finger
  // landed.
  const openFromFinger = useCallback(
    (point: {x: number; y: number}) => {
      const local = toTriggerLocal(point);
      // The finger is still down: its lift belongs to the press that opened
      // the menu, so it does not close it.
      openingGestureRef.current = currentGesture();
      openAtLocalPoint(local.x, local.y, triggerRef.current, 'menu');
    },
    [openAtLocalPoint, toTriggerLocal],
  );

  // Today's long press for a finger outside the touch model: under a fine
  // primary pointer, or with `presentation="popover"`, the way back. Safari on
  // iOS never sends a `contextmenu` event for a long press. So the menu opens
  // at the touch point once the finger is held for 500 ms. The useLongPress
  // hook owns the timer, the move cancel and the cleanup. Under the touch
  // model, the touch layer's recognizer owns the finger instead.
  const {
    onTouchStart: handleLongPressTouchStart,
    onTouchMove: handleLongPressTouchMove,
    onTouchEnd: handleLongPressTouchEnd,
    onTouchCancel: handleLongPressTouchCancel,
  } = useLongPress({
    // After a failed touch-layer load, a finger gets today's 500 ms long press.
    disabled: isDisabled || (touchModes && !hasTouchLayerFailed),
    onLongPress: useCallback(
      (point: {x: number; y: number}) => {
        const rect = getAnchorBaseRect();
        // The finger is still down: the compatibility mousedown iOS sends
        // mid-hold, or Chromium as it lifts, belongs to this press.
        openingGestureRef.current = currentGesture();
        openAtLocalPoint(
          rect ? point.x - rect.left : point.x,
          rect ? point.y - rect.top : point.y,
          triggerRef.current,
        );
      },
      [openAtLocalPoint, getAnchorBaseRect],
    ),
  });
  const handleTriggerTouchStart = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      handleLongPressTouchStart(event);
      if (touchModes && !isDisabled && TouchLayer == null) {
        // Kept while the touch layer loads: one finger, until it lifts. After a
        // failed load the trigger keeps none, so the long press and the
        // browser's own menu open the menu meanwhile. An Apple Pencil's touch
        // keeps the pen its pointerdown kept: the host follows a pen by its
        // pointer events.
        const isPencil = Array.from(event.nativeEvent.changedTouches).some(
          touch =>
            (touch as Touch & {touchType?: string}).touchType === 'stylus',
        );
        if (!isPencil) {
          keepLate(
            !hasTouchLayerFailed && event.touches.length === 1
              ? {
                  kind: 'finger',
                  touchStart: event.nativeEvent,
                  pointerId: touchPointerIdRef.current,
                  target: event.nativeEvent.composedPath()[0] ?? event.target,
                }
              : null,
          );
        }
        // This touch is the intent that loads the layer.
        requestContextMenuTouchLayer();
      }
      onTouchStartProp?.(event);
    },
    [
      handleLongPressTouchStart,
      onTouchStartProp,
      touchModes,
      isDisabled,
      TouchLayer,
      hasTouchLayerFailed,
      keepLate,
    ],
  );
  const handleTriggerTouchMove = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      const late = lateTouchRef.current;
      if (
        late?.kind === 'finger' &&
        Array.from(event.nativeEvent.changedTouches).some(touch =>
          driftsPastTolerance(late, touch, touch.identifier),
        )
      ) {
        // A finger that drifts too far before the layer loads gets no menu.
        keepLate(null);
      }
      handleLongPressTouchMove(event);
      onTouchMoveProp?.(event);
    },
    [handleLongPressTouchMove, onTouchMoveProp, keepLate],
  );
  const handleTriggerTouchEnd = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      keepLate(null);
      touchPointerIdRef.current = null;
      handleLongPressTouchEnd(event);
      onTouchEndProp?.(event);
    },
    [handleLongPressTouchEnd, onTouchEndProp, keepLate],
  );
  const handleTriggerTouchCancel = useCallback(
    (event: React.TouchEvent<HTMLElement>) => {
      keepLate(null);
      touchPointerIdRef.current = null;
      handleLongPressTouchCancel(event);
      onTouchCancelProp?.(event);
    },
    [handleLongPressTouchCancel, onTouchCancelProp, keepLate],
  );
  const handleTriggerPointerDown = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      if (event.pointerType === 'touch' && event.isPrimary) {
        touchPointerIdRef.current = event.pointerId;
        // A finger whose pointerdown follows its touchstart.
        const late = lateTouchRef.current;
        if (late?.kind === 'finger' && late.pointerId == null) {
          lateTouchRef.current = {...late, pointerId: event.pointerId};
        }
      }
      onPointerDownProp?.(event);
    },
    [onPointerDownProp],
  );
  const handleTriggerPointerMove = useCallback(
    (event: React.PointerEvent<HTMLElement>) => {
      const late = lateTouchRef.current;
      // Before the touch layer loads, Chromium sends a small drift's
      // pointermove but not its touchmove.
      if (
        late?.kind === 'finger' &&
        event.pointerType === 'touch' &&
        event.isPrimary &&
        driftsPastTolerance(late, event)
      ) {
        keepLate(null);
      }
      onPointerMoveProp?.(event);
    },
    [onPointerMoveProp, keepLate],
  );

  // ContextMenu owns invocation. Consumer handlers are notified too, but
  // preventing their default does not cancel component-owned behavior that
  // the public API does not promise as cancelable.
  const handleTriggerContextMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      if (touchHandleRef.current?.isTracking() === true) {
        // The browser's own long-press menu (Android Chrome) for a finger the
        // recognizer is timing: the recognizer decides, not this event.
        event.preventDefault();
      } else {
        // No recognizer times this finger yet: its layer still loads, or its
        // load failed. The browser's long press opens the menu, once, and the
        // layer that lands later takes no finger or pen.
        keepLate(null);
        handleContextMenu(event);
      }
      onContextMenuProp?.(event);
    },
    [handleContextMenu, onContextMenuProp, keepLate],
  );

  const popoverXstyle = menuWidth
    ? styles.popoverCustomWidth(menuWidth)
    : styles.popover;

  // The drill-in view stack for sub-menus on a phone; the bottom sheet has
  // its own drill-in.
  const {drillIn, isDrilled, wrapContent} = useMenuDrillIn(
    isOpen && !usesBottomSheet,
  );
  const contextValue = useMemo<DropdownMenuContextValue>(
    () => ({closeMenu, menuSize: size, drillIn, menuLabel: label}),
    [closeMenu, size, drillIn, label],
  );

  const resolvedMenuContent = wrapContent(
    itemsProp !== undefined ? renderDropdownItems(items) : menuContent,
  );

  const hasOverflow = useMenuOverflow(
    listRef,
    resolvedMenuContent,
    isOpen && !usesBottomSheet,
  );

  // The press model: the row under a release acts, the highlight follows a
  // held pointer, a mouse released outside dismisses and a finger leaves the
  // menu open.
  const menuPress = useMenuPress({
    menuRef: listRef,
    itemSelector: MENU_ITEM_SELECTOR,
    onDismiss: closeMenu,
    isEnabled: !usesBottomSheet,
  });

  const renderedMenu = (
    <div
      ref={listRef}
      id={menuId}
      // While a sub-menu's view shows in place of the rows, that view is the
      // one menu, so this box stops being a menu around it.
      role={isDrilled ? 'none' : 'menu'}
      data-autofocus={usesBottomSheet ? '' : undefined}
      tabIndex={usesBottomSheet ? 0 : -1}
      aria-label={isDrilled ? undefined : label}
      onKeyDown={listKeyDown}
      onContextMenu={e => e.preventDefault()}
      {...menuPress.menuProps}
      {...mergeProps(
        themeProps('context-menu'),
        stylex.props(
          usesBottomSheet
            ? [
                styles.sheetMenu,
                menuBottomSheetStyles.content,
                styles.sheetMenuInset,
              ]
            : [styles.menu, surfaceEdgeStyles.edgeKeepingFocus],
          !usesBottomSheet &&
            (hasOverflow ? styles.touchPanYPinchZoom : styles.touchPinchZoom),
          xstyle,
        ),
        className,
        style,
      )}>
      <DropdownMenuContext value={contextValue}>
        <DropdownMenuRootOpenContext value={isOpen}>
          {resolvedMenuContent}
        </DropdownMenuRootOpenContext>
      </DropdownMenuContext>
    </div>
  );

  // The root view's heading stands alone; a sub-menu's sits in a row with its
  // back button.
  const sheetViewHeading = (
    <Heading
      ref={setSheetHeadingRef}
      level={3}
      tabIndex={-1}
      xstyle={[
        styles.sheetViewHeading,
        submenuPath.length === 0 && [
          styles.sheetRootHeading,
          menuBottomSheetStyles.headingAlone,
        ],
      ]}>
      {currentTitle}
    </Heading>
  );

  const renderedBottomSheetContent =
    itemsProp !== undefined ? (
      <div
        ref={listRef}
        data-autofocus=""
        tabIndex={0}
        {...mergeProps(
          themeProps('context-menu'),
          stylex.props(
            styles.sheetMenu,
            menuBottomSheetStyles.content,
            styles.sheetMenuInset,
            xstyle,
          ),
          className,
          style,
        )}>
        {submenuPath.length > 0 ? (
          <div {...stylex.props(styles.sheetHeader)}>
            <Button
              label={backLabel}
              variant="ghost"
              size="sm"
              icon={
                <Icon
                  icon="chevronLeft"
                  size="sm"
                  xstyle={menuDirectionMirror.mirror}
                />
              }
              isIconOnly
              onClick={() => {
                setSubmenuPath(path => path.slice(0, -1));
                setSubmenuTitles(titles => titles.slice(0, -1));
              }}
            />
            {sheetViewHeading}
          </div>
        ) : (
          sheetViewHeading
        )}
        <MenuBottomSheetActionList
          items={currentItems}
          onSelect={handleBottomSheetSelect}
          onOpenSubmenu={(item, title) => {
            setSubmenuPath(path => [...path, item]);
            setSubmenuTitles(titles => [...titles, title]);
          }}
        />
      </div>
    ) : (
      renderedMenu
    );

  // An inline trigger (`span`) lets prose own a context menu without
  // breaking its flow.
  const TriggerElement = triggerAs === 'div' ? 'div' : 'span';
  // A block trigger whose menu opens at the finger has a box for its visual
  // while a press grows it.
  const growsVisual =
    TouchLayer != null &&
    triggerAs === 'div' &&
    !usesBottomSheet &&
    growth != null;
  const SheetForContent = usesSheetActionList
    ? MenuBottomSheet
    : MenuBottomSheetWithoutActionList;

  return (
    <>
      <TriggerElement
        ref={useMergedRefs(ref, triggerRef, listenForInterest)}
        {...triggerProps}
        // Under the touch model, an enabled trigger is a pressable surface of
        // core's one press machine, so a press on it marks no surface around
        // it. Its press feedback follows a finger's or a pen's landing.
        {...(touchModes && !isDisabled ? pressableProps : null)}
        onContextMenu={handleTriggerContextMenu}
        onTouchStart={handleTriggerTouchStart}
        onTouchMove={handleTriggerTouchMove}
        onTouchEnd={handleTriggerTouchEnd}
        onTouchCancel={handleTriggerTouchCancel}
        onPointerMove={handleTriggerPointerMove}
        onPointerDown={handleTriggerPointerDown}
        data-testid={testId}
        {...stylex.props(
          styles.trigger,
          ...(triggerXstyle
            ? Array.isArray(triggerXstyle)
              ? triggerXstyle
              : [triggerXstyle]
            : []),
        )}>
        {triggerAs === 'div' ? (
          <div
            ref={visualRef}
            {...stylex.props(
              growsVisual ? styles.triggerVisual : styles.triggerVisualNone,
              growsVisual && growth.cutsText && styles.triggerVisualCut,
            )}>
            {children}
          </div>
        ) : (
          children
        )}
        <span
          ref={useMergedRefs(cursorAnchorRef, layer.ref)}
          aria-hidden="true"
          {...mergeProps(stylex.props(styles.cursorAnchor), {
            style: {
              left: `${positionRef.current.x}px`,
              top: `${positionRef.current.y}px`,
            },
          })}
        />
      </TriggerElement>
      {TouchLayer != null ? (
        <TouchLayer
          ref={touchHandleRef}
          triggerRef={triggerRef}
          visualRef={visualRef}
          isShown={triggerAs !== 'span' && !usesBottomSheet}
          onGrowth={setGrowth}
          onOpen={openFromFinger}
          onCommit={prepareMenu}
          onCancel={layer.releasePrepared}
          takeLateTouch={takeLateTouch}
        />
      ) : null}

      {usesBottomSheet ? (
        <SheetForContent
          isOpen={isOpen}
          onOpenChange={updateOpenState}
          label={sheetLabel}>
          {renderedBottomSheetContent}
        </SheetForContent>
      ) : (
        layer.render(<LayerDepthProvider>{renderedMenu}</LayerDepthProvider>, {
          placement: 'below',
          alignment: 'start',
          xstyle: [popoverXstyle, layerAnimations.below],
        })
      )}
    </>
  );
}

ContextMenu.displayName = 'ContextMenu';
