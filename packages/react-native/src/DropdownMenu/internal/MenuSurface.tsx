// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/MenuSurface.tsx
 * @input Whether the menu is open, the surface kind, the anchor, placement, the menu's name, rows, header/footer
 * @output The open menu: an anchored floating surface in the nearest LayerProvider (in place without one), or a
 *   modal BottomSheet (B09) with spacious touch rows
 * @position Drawn by DropdownMenu, MoreMenu and ContextMenu. Not exported.
 * RN/system control: none fits for the anchored form (RN exposes no popup menu view; iOS UIMenu and Android PopupMenu
 *   are not bridged and cannot carry the theme or header/footer content), so it reuses B09's floating surface and
 *   B04's placement (logical start/end, flip, clamp inside the safe area). The touch form is B09's BottomSheet
 *   (an RN `Modal`), as core's touch presentation is.
 * Outside taps (docs review rule R13; HIG › Popovers): in a LayerProvider the menu's light dismiss
 *   (Popover/internal/anchored useOutsideDismiss, in MenuButtonRoot/ContextMenu) holds the LayerProvider's dismiss
 *   shield, which covers the layer host under the anchored menu; a touch on it closes the menu on touch-down and goes
 *   nowhere else (no tap-through to the page or the trigger beneath). Without a LayerProvider the in-place surface
 *   cannot cover the screen and keeps the light-dismiss-only behaviour.
 * Platform look (internal/drawnLook): on iOS the anchored panel is UIMenu's (rounded popover-fill panel, the system
 *   width, grows from the trigger); on Android Material 3's (4 dp corners, level-2 shadow, grows from the trigger);
 *   the web keeps core's surface. Reduce Motion skips the growth.
 * Height: the web look keeps core's 300 dp row cap (`menuMaxHeight` lifts it). A platform look is as tall as its rows
 *   up to the room the layer's safe area leaves on the roomier side of the anchor, as UIMenu and Compose's
 *   DropdownMenu are, and scrolls only past that: a fixed 300 dp cap clipped Material 3 menus of seven or more rows
 *   with no scroll cue (M2: the compound example's "Export as" sub-menu row and the doc site's category menu were cut
 *   off below the fold). `menuMaxHeight` still wins when given.
 */
import React from 'react';
import {View} from 'react-native';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import type {LayerContextValue} from '../../Layer/internal/context';
import {SurfaceContent} from '../../Dialog/internal/SurfaceContent';
import {toHost, useLayerFrame} from '../../Layer/internal/context';
import {
  FloatingSurface,
  useLayerPresentation,
} from '../../Popover/internal/anchored';
import {usePopoverStyles} from '../../Popover/Popover.styles';
import type {
  Rect,
  TooltipAlignment,
  TooltipPlacement,
} from '../../Tooltip/internal/place';
import {useAstryx} from '../../theme/useAstryx';
import type {MenuRowDensity} from '../DropdownMenuItem.styles';
import {MENU_METRICS} from '../DropdownMenu.styles';
import {MATERIAL_MENU_METRICS, UIMENU_METRICS} from '../../platform/drawnMenu';
import {useDrawnMenuFor} from './drawnLook';
import {MenuViews} from './MenuViews';
import {MenuLayerIdContext, useMenuLayerId} from './menuLayerOwner';
import {SheetOwnTitleContext} from '../../internal/sheetTitle';
import {
  ASTRYX_PERFORMANCE_METRICS,
  beginMeasure,
  endMeasure,
} from '../../platform/performance/marks';
import type {PendingMeasure} from '../../platform/performance/marks';

export interface MenuSurfaceProps {
  open: boolean;
  kind: 'popover' | 'sheet';
  layer: LayerContextValue | null;
  layerKey: string;
  /** The trigger (or the touch point) in window coordinates, measured once the menu opens in a layer. */
  windowAnchor: Rect | null;
  /** The trigger's own box, for the in-place surface without a LayerProvider. */
  localAnchor: Rect;
  placement: TooltipPlacement;
  alignment: TooltipAlignment;
  minWidth: number;
  menuMaxHeight?: number | undefined;
  title: string;
  byline?: string | undefined;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  density: MenuRowDensity;
  close: () => void;
  markInside: () => void;
  escapeRef: React.MutableRefObject<() => void>;
  focusOnOpen: boolean;
  testID?: string | undefined;
  /** The component this surface draws for (its performance marks' `detail.component`; default DropdownMenu). */
  component?: string | undefined;
  children: React.ReactNode;
}

export function MenuSurface(props: MenuSurfaceProps): React.JSX.Element | null {
  const {
    open,
    kind,
    layer,
    layerKey,
    windowAnchor,
    localAnchor,
    placement,
    alignment,
    minWidth,
    menuMaxHeight,
    title,
    byline,
    header,
    footer,
    density,
    close,
    markInside,
    escapeRef,
    focusOnOpen,
    testID,
    component = 'DropdownMenu',
    children,
  } = props;
  const a = useAstryx();
  const drawn = useDrawnMenuFor(density === 'touch' ? null : 'popover');
  // Each opening starts at the root view; the sheet keeps its last rows while it slides away.
  const openings = React.useRef(0);
  const wasOpen = React.useRef(false);
  // Performance marks (platform/performance): a drawn opening is measured to the surface's in-place layout (a
  // sheet-kind opening is the BottomSheet's own `astryx.sheet.open`).
  const opening = React.useRef<PendingMeasure | null>(null);
  if (open && !wasOpen.current) {
    openings.current += 1;
    opening.current =
      kind === 'popover'
        ? beginMeasure(ASTRYX_PERFORMANCE_METRICS.menuOpen, {
            component,
            presentation: 'drawn',
          })
        : null;
  }
  wasOpen.current = open;
  const onLaidOut = React.useCallback(() => {
    endMeasure(opening.current);
    opening.current = null;
  }, []);
  // The rows' room is the room on the anchor's roomier side less what the panel draws besides the rows (a title, a byline,
  // a header or footer), measured once laid out: so the whole panel fits that side, attached to its anchor, instead of
  // overflowing it and being clamped over the trigger or away from it.
  const [rowsHeight, setRowsHeight] = React.useState<number | null>(null);
  const [panelHeight, setPanelHeight] = React.useState<number | null>(null);
  const besideRows = besideRowsHeight(panelHeight, rowsHeight);
  // A new opening measures again (the rows can differ, and the hold below waits for this opening's layouts).
  React.useEffect(() => {
    if (open) {
      return;
    }
    setRowsHeight(null);
    setPanelHeight(null);
  }, [open]);
  // The id this menu's surfaces carry, its flyout sub-menus' too (menuLayerOwner).
  const menuLayerId = useMenuLayerId();
  const views = (surface: 'popover' | 'sheet', rowsMaxHeight?: number) => (
    <MenuLayerIdContext.Provider value={menuLayerId}>
      <MenuViews
        key={openings.current}
        surface={surface}
        density={surface === 'sheet' ? 'touch' : density}
        title={title}
        byline={byline}
        header={header}
        footer={footer}
        rowsMaxHeight={
          surface === 'popover'
            ? (menuMaxHeight ?? rowsMaxHeight ?? MENU_METRICS.maxHeight)
            : undefined
        }
        canFlyOut={surface === 'popover' && layer !== null}
        close={close}
        markInside={markInside}
        escapeRef={escapeRef}
        focusOnOpen={focusOnOpen}
        menuTestID={testID}
        {...(surface === 'popover' ? {onRowsHeight: setRowsHeight} : null)}>
        {children}
      </MenuViews>
    </MenuLayerIdContext.Provider>
  );
  // Until the panel and its rows have both laid out the rows' room is provisional (`besideRows` 0): the panel is held
  // transparent for that first frame instead of showing at a height that may overflow its side. Both layouts always
  // arrive on a device (the panel's onLayout, the rows' content size).
  const sizesRoom = (inLayer: boolean) =>
    drawn !== null && inLayer && menuMaxHeight === undefined;
  const isMeasured = rowsHeight !== null && panelHeight !== null;
  // Bounded: a hold that has not released after MENU_HOLD_MAX_MS shows the panel anyway (a menu whose rows never report
  // their height must not stay invisible).
  const [holdExpired, setHoldExpired] = React.useState(false);
  // The timer runs only where a hold applies (a drawn menu sizing its rows' room in a layer), and stops when the panel is
  // measured, closed or unmounted.
  const holds =
    open &&
    kind === 'popover' &&
    sizesRoom(layer !== null) &&
    !isMeasured &&
    !holdExpired;
  React.useEffect(() => {
    if (!holds) {
      return undefined;
    }
    const timer = setTimeout(() => setHoldExpired(true), MENU_HOLD_MAX_MS);
    return () => clearTimeout(timer);
  }, [holds]);
  React.useEffect(() => {
    if (!open) {
      setHoldExpired(false);
    }
  }, [open]);
  const isHeldIn = (inLayer: boolean) =>
    sizesRoom(inLayer) && !isMeasured && !holdExpired;
  const floating = (inLayer: boolean, anchor: Rect) => (
    <FloatingSurface
      isHeld={isHeldIn(inLayer)}
      // Fits a side or is capped to the roomier one, never clamped over its own trigger. Only where the rows are sized to
      // the room (they scroll inside it); a `menuMaxHeight` or core-look menu keeps its rows whole (clamped, all reachable).
      capsContent={sizesRoom(inLayer)}
      anchor={anchor}
      inLayer={inLayer}
      placement={placement}
      alignment={alignment}
      padding={drawn ? 0 : a.tokens.space.s1}
      surfaceStyle={drawn?.s.surface}
      // Opaque (no glass) for now: on device the menu's text read through the clear glass to what was behind it. Glass
      // returns once a capture shows it readable over busy content.
      appear={
        drawn
          ? {
              fromScale:
                drawn.look === 'ios'
                  ? UIMENU_METRICS.appearScale
                  : MATERIAL_MENU_METRICS.appearScale,
            }
          : undefined
      }
      // A pull-down hangs from its trigger (Popover/internal/hang): at large text sizes its rows wrap inside the room on
      // its side instead of the panel spreading across the screen away from the trigger.
      hangsFromAnchor={{
        minWidth: drawn
          ? drawn.look === 'ios'
            ? UIMENU_METRICS.minWidth
            : MATERIAL_MENU_METRICS.minWidth
          : MENU_METRICS.flyoutMinWidth,
      }}
      onTouchStart={markInside}
      onLaidOut={onLaidOut}
      a11y={{onAccessibilityEscape: () => escapeRef.current()}}
      nativeID={menuLayerId}
      {...(testID !== undefined ? {testID: `${testID}-surface`} : null)}>
      <SurfaceContent>
        <View
          style={{minWidth}}
          onLayout={event =>
            setPanelHeight(Math.round(event.nativeEvent.layout.height))
          }
          {...(testID !== undefined ? {testID: `${testID}-width`} : null)}>
          {drawn && inLayer && menuMaxHeight === undefined ? (
            <PlatformRowsRoom
              anchor={anchor}
              panelPaddingBlock={
                drawn.look === 'ios'
                  ? UIMENU_METRICS.containerPaddingBlock
                  : MATERIAL_MENU_METRICS.containerPaddingBlock
              }>
              {room => views('popover', rowsRoom(room, besideRows))}
            </PlatformRowsRoom>
          ) : (
            views('popover')
          )}
        </View>
      </SurfaceContent>
    </FloatingSurface>
  );
  const isPopover = open && kind === 'popover';
  useLayerPresentation(
    layer,
    layerKey,
    isPopover && windowAnchor !== null,
    () => (windowAnchor ? floating(true, windowAnchor) : null),
  );
  if (kind === 'sheet') {
    return (
      // The menu draws its title as a visible heading (MenuViews): the sheet keeps `title` as the dialog's name only.
      <SheetOwnTitleContext.Provider value={title !== ''}>
        <BottomSheet
          isOpen={open}
          onOpenChange={next => (next ? undefined : close())}
          label={title}
          height="hug"
          {...(testID !== undefined ? {id: `${testID}-sheet`} : null)}>
          {openings.current > 0 ? views('sheet') : null}
        </BottomSheet>
      </SheetOwnTitleContext.Provider>
    );
  }
  return isPopover && !layer ? floating(false, localAnchor) : null;
}

/** The longest a drawn menu's first frame is held transparent while it measures its rows' room. */
export const MENU_HOLD_MAX_MS = 150;

/** What the panel draws besides its rows (title, byline, header, footer): its laid-out height less the rows'. */
export function besideRowsHeight(
  panelHeight: number | null,
  rowsHeight: number | null,
): number {
  return panelHeight !== null && rowsHeight !== null
    ? Math.max(0, panelHeight - rowsHeight)
    : 0;
}

/** Slack under the rows' cap, so rounding (a rounded panel height, a floored room, a hairline edge) never tips the panel past its side. */
export const MENU_ROOM_SLACK = 2;

/** The rows' cap: the room on the roomier side less what the panel draws besides them and the slack, never under one row. */
export function rowsRoom(
  room: number | undefined,
  besideRows: number,
): number | undefined {
  return room === undefined
    ? undefined
    : Math.max(
        MATERIAL_MENU_METRICS.rowMinHeight,
        room - besideRows - MENU_ROOM_SLACK,
      );
}

/**
 * The rows' height budget of a platform-look menu in a layer: the room between the anchor and the safe area's edge on
 * the roomier side (less the anchor gap, the edge margin and the panel's own padding), which is where the placement
 * puts a panel that does not fit on its preferred side. Rendered inside the layer host, where the layer frame is known;
 * before the frame is known it passes `undefined` (the caller's default).
 */
function PlatformRowsRoom({
  anchor,
  panelPaddingBlock,
  children,
}: {
  anchor: Rect;
  panelPaddingBlock: number;
  children: (room: number | undefined) => React.ReactNode;
}): React.JSX.Element {
  const frame = useLayerFrame();
  const {gap, margin} = usePopoverStyles().metrics.offset;
  if (!frame) {
    return <>{children(undefined)}</>;
  }
  const local = toHost(anchor, frame);
  const bounds = frame.clear ?? frame.safe;
  const above = local.y - gap - (bounds.y + margin);
  const below =
    bounds.y + bounds.height - margin - (local.y + local.height + gap);
  const room = Math.max(above, below) - 2 * panelPaddingBlock;
  return (
    <>
      {children(Math.max(MATERIAL_MENU_METRICS.rowMinHeight, Math.floor(room)))}
    </>
  );
}
