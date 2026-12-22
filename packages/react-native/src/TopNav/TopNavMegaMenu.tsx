// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TopNavMegaMenu — a bar item that opens a wide panel of items and featured content (core TopNavMegaMenu).
 * @input label, items, featured, delay, hideDelay, onOpenChange; id/isHidden
 * @output A bar item trigger (button, expanded, chevron) and, while open: on a wide window a panel below the TopNav
 *   bar, as wide as it, items in two columns beside the featured content (in place below the trigger without a
 *   LayerProvider); on a compact window (< 768 × 500 dp) the compact form, a BottomSheet with items then featured.
 *   In MobileNav's drawer (core's render mode context): an inline collapsible section.
 * @position TopNav `startContent`; MobileNav children
 * RN/system control: none fits (no RN full-width panel view; Modal would take the screen): RN `Pressable` trigger, B09 FloatingSurface + B04 placement, B09 BottomSheet.
 * Press toggles; pointer enter/leave after `delay`/`hideDelay` (not compact); light dismiss, back, escape or an item close.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import type {RNBaseProps} from '../contract/base';
import {useBackDismiss} from '../Dialog/internal/backDismiss';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {useMenuOpenState, useSurfaceKind} from '../DropdownMenu/internal/state';
import {useAccessibilityFocusReturn} from '../internal/a11y';
import {useLayerContext} from '../Layer/internal/context';
import {
  FloatingSurface,
  useAnchor,
  useLayerPresentation,
  useOutsideDismiss,
} from '../Popover/internal/anchored';
import type {Rect} from '../Tooltip/internal/place';
import {useAstryx} from '../theme/useAstryx';
import {
  MegaMenuContext,
  TopNavBarContext,
  useNavRenderMode,
  type MegaMenuValue,
} from './internal/context';
import {useHoverIntent} from './internal/hover';
import {NavItemFrame} from './internal/NavItemFrame';
import {
  TOP_NAV_MEGA_MENU_CONTRACT,
  type TopNavMegaMenuCoreProps,
} from './TopNavMegaMenu.contract';
import {useTopNavMegaMenuStyles} from './TopNavMegaMenu.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {inspectProps} from '../platform/inspect/registry';

export type TopNavMegaMenuProps = TopNavMegaMenuCoreProps & RNBaseProps;

const DEFAULT_DELAY = Number(
  TOP_NAV_MEGA_MENU_CONTRACT.core.delay?.default ?? 0,
);
const DEFAULT_HIDE_DELAY = Number(
  TOP_NAV_MEGA_MENU_CONTRACT.core.hideDelay?.default ?? 0,
);

const isPresent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;

export function TopNavMegaMenu(props: TopNavMegaMenuProps): React.JSX.Element {
  useInspectable('TopNavMegaMenu', props);
  const renderMode = useNavRenderMode();
  return renderMode.mode === 'drawer' ? (
    <DrawerSection {...inspectProps(props)} closeNav={renderMode.closeNav} />
  ) : (
    <BarMegaMenu {...inspectProps(props)} />
  );
}
TopNavMegaMenu.astryxPart = 'TopNavMegaMenu';

/** The panel's contents in one layout. */
function PanelBody({
  items,
  featured,
  layout,
  width,
}: {
  items: React.ReactNode;
  featured: React.ReactNode;
  layout: 'grid' | 'list';
  width?: number | undefined;
}): React.JSX.Element {
  const s = useTopNavMegaMenuStyles();
  return (
    <View
      style={[
        layout === 'grid' ? s.panel.row : s.panel.column,
        width !== undefined ? {width} : null,
      ]}>
      <View style={s.items[layout]}>{items}</View>
      {isPresent(featured) ? (
        <View style={s.featured[layout]}>{featured}</View>
      ) : null}
    </View>
  );
}

function BarMegaMenu({
  label,
  items,
  featured,
  delay = DEFAULT_DELAY,
  hideDelay = DEFAULT_HIDE_DELAY,
  onOpenChange,
  ...base
}: TopNavMegaMenuProps): React.JSX.Element {
  const s = useTopNavMegaMenuStyles();
  const a = useAstryx();
  const layer = useLayerContext();
  const bar = React.useContext(TopNavBarContext);
  const key = `astryx-mega-menu-${React.useId()}`;
  const state = useMenuOpenState(undefined, onOpenChange);
  const open = state.wanted && base.isHidden !== true;
  const kind = useSurfaceKind(open, 'adaptive');
  const isPanel = open && kind === 'popover';
  const anchor = useAnchor(isPanel, layer);
  const {markInside} = useOutsideDismiss(isPanel, state.close);
  useBackDismiss(isPanel, state.close);
  const triggerRef = React.useRef<HostInstance>(null);
  useAccessibilityFocusReturn(triggerRef, open);
  const intent = useHoverIntent(delay, hideDelay, state.setOpen);
  const pointer = {onPointerEnter: intent.enter, onPointerLeave: intent.leave};

  // The panel spans the TopNav bar: measured in the window when it opens in a layer.
  const [barRect, setBarRect] = React.useState<Rect | null>(null);
  React.useEffect(() => {
    if (!isPanel || !layer || !bar) {
      return;
    }
    bar.barRef.current?.measureInWindow((x, y, width, height) =>
      setBarRect({x, y, width, height}),
    );
  }, [isPanel, layer, bar]);

  const context = React.useMemo<{grid: MegaMenuValue; list: MegaMenuValue}>(
    () => ({
      grid: {layout: 'grid', close: state.close},
      list: {layout: 'list', close: state.close},
    }),
    [state.close],
  );
  const testID = base.id !== undefined ? `${base.id}-panel` : undefined;
  const floating = (inLayer: boolean, at: Rect, width: number | undefined) => {
    const layout = width !== undefined ? 'grid' : 'list';
    return (
      <FloatingSurface
        anchor={at}
        inLayer={inLayer}
        placement="below"
        alignment="start"
        padding={a.tokens.space.s1}
        onTouchStart={markInside}
        a11y={{
          accessibilityLabel: label,
          onAccessibilityEscape: state.close,
          ...pointer,
        }}
        {...(testID !== undefined ? {testID} : null)}>
        <SurfaceContent>
          <MegaMenuContext.Provider value={context[layout]}>
            <PanelBody
              items={items}
              featured={featured}
              layout={layout}
              width={width}
            />
          </MegaMenuContext.Provider>
        </SurfaceContent>
      </FloatingSurface>
    );
  };
  const windowAnchor = barRect ?? anchor.windowAnchor;
  const panelWidth = barRect
    ? Math.max(0, barRect.width - 2 * a.tokens.space.s1)
    : undefined;
  useLayerPresentation(layer, key, isPanel && windowAnchor !== null, () =>
    windowAnchor ? floating(true, windowAnchor, panelWidth) : null,
  );

  return (
    <View
      ref={anchor.ref}
      style={s.host.inline}
      onLayout={anchor.onLayout}
      onTouchStart={markInside}
      {...pointer}
      {...(base.id !== undefined ? {testID: `${base.id}-anchor`} : null)}>
      <NavItemFrame
        component="TopNavMegaMenu"
        part="trigger"
        label={label}
        isIconOnly={false}
        isSelected={false}
        isDisabled={false}
        role="button"
        isExpanded={open}
        onActivate={() => {
          intent.cancel();
          state.toggle();
        }}
        base={base}
        pressRef={triggerRef}
      />
      {isPanel && !layer
        ? floating(false, anchor.localAnchor, undefined)
        : null}
      {kind === 'sheet' ? (
        <BottomSheet
          isOpen={open}
          onOpenChange={next => (next ? undefined : state.close())}
          label={label}
          height="capped"
          {...(base.id !== undefined ? {id: `${base.id}-sheet`} : null)}>
          <MegaMenuContext.Provider value={context.list}>
            <View style={s.sheet}>
              <PanelBody items={items} featured={featured} layout="list" />
            </View>
          </MegaMenuContext.Provider>
        </BottomSheet>
      ) : null}
    </View>
  );
}

function DrawerSection({
  label,
  items,
  featured,
  onOpenChange,
  closeNav,
  ...base
}: TopNavMegaMenuProps & {
  closeNav: (() => void) | undefined;
}): React.JSX.Element {
  const s = useTopNavMegaMenuStyles();
  const [isExpanded, setExpanded] = React.useState(false);
  const context = React.useMemo<MegaMenuValue>(
    () => ({layout: 'drawer', close: () => closeNav?.()}),
    [closeNav],
  );
  const shown = isExpanded && base.isHidden !== true;
  return (
    <View style={s.section}>
      <NavItemFrame
        component="TopNavMegaMenu"
        part="trigger"
        label={label}
        isIconOnly={false}
        isSelected={false}
        isDisabled={false}
        role="button"
        isExpanded={shown}
        isStretched
        onActivate={() => {
          setExpanded(!isExpanded);
          onOpenChange?.(!isExpanded);
        }}
        base={base}
      />
      {shown ? (
        <MegaMenuContext.Provider value={context}>
          <View
            style={s.drawer}
            {...(base.id !== undefined
              ? {testID: `${base.id}-section`}
              : null)}>
            <View style={s.items.list}>{items}</View>
            {isPresent(featured) ? (
              <View style={s.featured.list}>{featured}</View>
            ) : null}
          </View>
        </MegaMenuContext.Provider>
      ) : null}
    </View>
  );
}
