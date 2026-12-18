// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/MenuButtonRoot.tsx
 * @input A trigger description, the menu's name and rows, presentation and placement, the open pair, header/footer
 * @output A trigger button and, while open, the menu surface (anchored or sheet), with light dismiss, Android back /
 *   escape, first-row focus on open and focus return to the trigger on close
 * @position The body of DropdownMenu and MoreMenu (one behaviour for both). Not exported.
 * Trigger: a press toggles (onClick first, then the open request); every request goes through onOpenChange, and a
 *   controlled `isOpen` stays the truth. Light dismiss: a touch outside the surface under the LayerProvider closes it
 *   and reaches nothing under it — the layer's dismiss shield takes it, as a native menu swallows its dismiss tap (a tap
 *   on the trigger lands on the shield too and closes the menu). Escape: Android back (BackHandler) and the VoiceOver escape gesture leave a drilled-in view first,
 *   then close the menu.
 * System menu (src/platform/systemMenu.tsx): with a SystemMenuProvider host, a menu whose rows describe as data
 *   (internal/describeMenu: no endContent, no React header/footer, one submenu level) and that is not forced into the
 *   bottom sheet renders its trigger inside the host — on iOS the system UIMenu opens from it as a pull-down — and the
 *   drawn surface stays closed. A plain-text `header` becomes the system menu's title. Anything else draws.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {useBackDismiss} from '../../Dialog/internal/backDismiss';
import {useAccessibilityFocusReturn} from '../../internal/a11y';
import {useOpenURL} from '../../internal/link';
import {useStrings} from '../../i18n/strings';
import {useSystemMenuHost} from '../../platform/systemMenu';
import {useLayerContext} from '../../Layer/internal/context';
import {useAnchor, useOutsideDismiss} from '../../Popover/internal/anchored';
import type {
  TooltipAlignment,
  TooltipPlacement,
} from '../../Tooltip/internal/place';
import {useContentAlignSelf} from '../../Stack/internal/selfAlign';
import {MenuSurface} from './MenuSurface';
import {describeMenuOrReason} from './describeMenu';
import {
  HEADER_AND_TITLE,
  resolveMenuPresentation,
  warnNativeFallback,
} from './presentation';
import {MenuTrigger, type MenuTriggerProps} from './MenuTrigger';
import type {DropdownMenuTriggerRenderer} from '../triggerRenderer';
import {useSystemMenuBinding} from './systemMenuBinding';
import {
  useMenuOpenState,
  useNextSurfaceKind,
  useOpenedAfterMount,
  useSurfaceKind,
  type MenuPresentation,
} from './state';

export interface MenuButtonRootProps {
  trigger: Omit<
    MenuTriggerProps,
    'isExpanded' | 'opensDialog' | 'onActivate' | 'base' | 'triggerRef'
  >;
  title: string;
  presentation: MenuPresentation;
  placement: TooltipPlacement;
  alignment: TooltipAlignment;
  isOpen: boolean | undefined;
  onOpenChange: ((isOpen: boolean) => void) | undefined;
  menuMaxHeight?: number | undefined;
  /** The menu's visible title (DropdownMenu/MoreMenu `title`): the system menu's title, else a line above the rows. */
  byline?: string | undefined;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  onClick?: (() => void) | undefined;
  /** DropdownMenu `renderTrigger`: a caller-drawn control instead of MenuTrigger (it takes onClick and isExpanded). */
  renderTrigger?: DropdownMenuTriggerRenderer | undefined;
  base: RNBaseProps;
  children: React.ReactNode;
}

/** As core: `null`, `undefined`, booleans and the empty string draw no header or footer region. */
function drawsRegion(node: React.ReactNode): boolean {
  return (
    node !== undefined &&
    node !== null &&
    typeof node !== 'boolean' &&
    node !== ''
  );
}

export function MenuButtonRoot({
  trigger,
  title,
  byline,
  presentation,
  placement,
  alignment,
  isOpen,
  onOpenChange,
  menuMaxHeight,
  header,
  footer,
  onClick,
  renderTrigger,
  base,
  children,
}: MenuButtonRootProps): React.JSX.Element {
  const selfAlign = useContentAlignSelf();
  const layer = useLayerContext();
  const key = `astryx-menu-${React.useId()}`;
  const state = useMenuOpenState(isOpen, onOpenChange);
  const openURL = useOpenURL();
  const strings = useStrings();
  const textHeader = typeof header === 'string' ? header : undefined;
  const hasByline = byline !== undefined && byline !== '';
  // The system menu has one title: `title` (the byline) takes it; a plain-text `header` beside it then draws.
  const reactContent =
    (header !== undefined && header !== null && textHeader === undefined) ||
    (footer !== undefined && footer !== null);
  const hasSystemMenu = useSystemMenuHost() !== null;
  // 'auto'/'native' take the system menu when it can carry every row; 'native' warns when it cannot.
  // A plain-text header beside a title: the system menu has one title (the byline takes it), so the menu draws.
  const headerBesideTitle = textHeader !== undefined && hasByline;
  const asksSystem =
    hasSystemMenu &&
    (presentation === 'auto' || presentation === 'native') &&
    !reactContent &&
    !headerBesideTitle;
  const describedOrReason = asksSystem
    ? describeMenuOrReason(title, children, {
        openURL,
        heading: hasByline ? byline : textHeader,
      })
    : null;
  const resolution = resolveMenuPresentation({
    presentation,
    hasSystemMenuHost: hasSystemMenu,
    hasReactHeaderOrFooter: reactContent,
    rowsReason: headerBesideTitle
      ? HEADER_AND_TITLE
      : describedOrReason?.reason,
  });
  const {kind: resolvedKind, reason: fallbackReason} = resolution;
  const component = trigger.component;
  React.useEffect(
    () =>
      warnNativeFallback(component, presentation, {
        kind: resolvedKind,
        ...(fallbackReason !== undefined ? {reason: fallbackReason} : null),
      }),
    [component, presentation, resolvedKind, fallbackReason],
  );
  const described =
    resolution.kind === 'native'
      ? (describedOrReason?.described ?? null)
      : null;
  const system = useSystemMenuBinding({
    described,
    trigger: 'tap',
    isDisabled: trigger.isDisabled || trigger.isLoading === true,
    wanted: state.wanted && base.isHidden !== true,
    setOpen: state.setOpen,
    onSystemOpen: onClick,
    component,
  });
  const open = state.wanted && base.isHidden !== true;
  const drawnOpen = open && !system.isSystem;
  const kind = useSurfaceKind(drawnOpen, presentation);
  const anchor = useAnchor(drawnOpen && kind === 'popover', layer);
  // The touch that dismisses the menu reaches nothing under it: useOutsideDismiss holds the layer's dismiss shield (R13).
  const {markInside} = useOutsideDismiss(
    drawnOpen && kind === 'popover',
    state.close,
  );
  const escapeRef = React.useRef<() => void>(state.close);
  useBackDismiss(drawnOpen && kind === 'popover', () => escapeRef.current());
  const focusOnOpen = useOpenedAfterMount(drawnOpen);
  const triggerRef = React.useRef<HostInstance>(null);
  useAccessibilityFocusReturn(triggerRef, open);
  // React Native has no aria-haspopup, so the hint names what opens: the menu word for an anchored or system menu, none
  // for a menu that opens as a dialog (a bottom sheet, or a drawn menu whose header or footer renders something).
  const nextKind = useNextSurfaceKind(presentation);
  const hasRegions = drawsRegion(header) || drawsRegion(footer);
  const opensDialog =
    resolution.kind === 'drawn' && (hasRegions || nextKind === 'sheet');
  const menuHint = opensDialog ? '' : strings.menu;

  return (
    <View
      ref={anchor.ref}
      style={selfAlign}
      onLayout={anchor.onLayout}
      onTouchStart={markInside}
      {...(base.id !== undefined ? {testID: `${base.id}-anchor`} : null)}>
      {system.wrap(
        renderTrigger !== undefined ? (
          // A caller-drawn control: it presses through onClick; the View is the focus-return and test target.
          <View
            ref={triggerRef}
            collapsable={false}
            {...(base.id !== undefined ? {testID: base.id} : null)}>
            {renderTrigger({
              onClick: () => {
                if (trigger.isDisabled) {
                  return;
                }
                onClick?.();
                state.toggle();
              },
              isExpanded: open,
              isDisabled: trigger.isDisabled,
              accessibilityState: {
                expanded: open,
                disabled: trigger.isDisabled,
              },
              accessibilityHint: menuHint,
            })}
          </View>
        ) : (
          <MenuTrigger
            {...trigger}
            isExpanded={open}
            opensDialog={opensDialog}
            triggerRef={triggerRef}
            base={base}
            onActivate={() => {
              onClick?.();
              state.toggle();
            }}
          />
        ),
        {testID: base.id !== undefined ? `${base.id}-system-menu` : undefined},
      )}
      <MenuSurface
        open={drawnOpen}
        kind={kind}
        layer={layer}
        layerKey={key}
        windowAnchor={anchor.windowAnchor}
        localAnchor={anchor.localAnchor}
        placement={placement}
        alignment={alignment}
        minWidth={anchor.localAnchor.width}
        menuMaxHeight={menuMaxHeight}
        title={title}
        byline={byline}
        header={header}
        footer={footer}
        density="md"
        close={state.close}
        markInside={markInside}
        escapeRef={escapeRef}
        focusOnOpen={focusOnOpen}
        component={component}
        testID={base.id !== undefined ? `${base.id}-menu` : undefined}>
        {children}
      </MenuSurface>
    </View>
  );
}
