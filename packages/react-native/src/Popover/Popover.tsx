// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Popover — interactive content anchored to a trigger, opened by a tap (core Popover).
 * @input children (the trigger), content, placement, alignment, isOpen, onOpenChange, isEnabled, padding, label,
 *   isModal, hasCloseButton, closeButtonLabel, hasAutoFocus, hasLightDismiss, hasEscapeDismiss, presentation; id/isHidden
 * @output A wrapper View around the trigger (the anchor) and the surface in the nearest LayerProvider (in place
 *   without one); `presentation="bottom-sheet"` (or `adaptive` on a compact screen) presents the content in a modal
 *   BottomSheet instead, chosen when it opens and kept until it closes
 * @position Around a trigger control (a Button)
 * RN/system control: none fits for the anchored form — RN exposes no popover view (iOS UIPopoverPresentationController
 *   is not bridged and has no Android counterpart), so the surface floats in B04's layer, not in a `Modal` (a Modal
 *   would take the whole screen and its touches). The sheet form is BottomSheet (an RN `Modal`).
 * Trigger: a tap on the wrapper toggles it (raw touch events, so the child control keeps its own press), calling
 *   onOpenChange in both modes. A screen reader's activation of the child sends no touch, so while one runs the
 *   trigger box becomes the element instead: role button, named by the child's `label` prop (else Popover's
 *   `label`), with the expanded state and an `activate` action that toggles. Light dismiss: a touch outside under the LayerProvider. Escape:
 *   Android back (BackHandler) and the VoiceOver escape gesture (onAccessibilityEscape on the surface).
 * Open surface (role dialog, modal per isModal): its name (`label`) is its first element, a visually hidden Text
 *   (a container label names nothing in RN, A §4.2); then the close button, always in the tree so every assistive
 *   technology has a dismiss, drawn only while a screen reader runs (core keeps it out of sight for touch and pointer);
 *   then the content.
 * Focus: with hasAutoFocus, once the surface is drawn in place focus moves to its name (else the
 *   close button). iOS: in the next task after placing. Android (round T1): once the placed surface has laid out (its
 *   onLayout at its position, else the next frame), then once more on the following frame; and under assistive
 *   technology a modal popover (isModal) moves focus in even with hasAutoFocus={false}, as Android has no modal flag
 *   for a view (iOS confines VoiceOver with accessibilityViewIsModal). On close it returns to the trigger: the trigger
 *   box while assistive technology runs, else the child press control's view (reported through
 *   AccessibilityFocusTargetContext). What VoiceOver/TalkBack do is not measured.
 * Assistive technology = useAssistiveTechnologyEnabled(): iOS a screen reader; Android a screen reader or any enabled
 *   accessibility service (React Native's Android screen-reader flag is touch exploration only).
 * Android close under assistive technology: a button element at least MIN_TOUCH_TARGET (48 dp) square, laid out in the
 *   surface's flow around the drawn IconButton (the T1 inspection found a 1 dp clipped close node), activated through
 *   its `activate` action; iOS keeps the IconButton.
 */
import React from 'react';
import {Platform, StyleSheet, View, useWindowDimensions} from 'react-native';
import type {
  AccessibilityActionEvent,
  GestureResponderEvent,
  HostInstance,
} from 'react-native';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {useStrings} from '../i18n/strings';
import {Button} from '../Button/Button';
import {Heading} from '../Heading/Heading';
import type {RNBaseProps} from '../contract/base';
import {useBackDismiss} from '../Dialog/internal/backDismiss';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {IconButton} from '../IconButton/IconButton';
import {
  AccessibilityFocusTargetContext,
  lastActivation,
  noteActivation,
  useAccessibilityFocus,
  useAccessibilityFocusReturn,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useLayerContext} from '../Layer/internal/context';
import {chromeScrollReveal} from '../internal/chromeScrollReveal';
import {useProvidedChromeScroll} from '../platform/chromeScroll';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {useInsets} from '../platform/insets';
import {useRevealScrollerContext} from '../platform/keyboardReveal';
import {useMotion} from '../platform/useMotion';
import {useAssistiveTechnologyEnabled} from '../platform/useSystemSettings';
import {spaceValue} from '../Stack/Stack.styles';
import {TOOLTIP_TOUCH_SLOP} from '../Tooltip/Tooltip.styles';
import {useAstryx} from '../theme/useAstryx';
import {useVisuallyHiddenStyles} from '../VisuallyHidden/VisuallyHidden.styles';
import {SurfaceName} from '../Dialog/internal/SurfaceName';
import {
  FloatingSurface,
  PopoverAnchorContext,
  useAnchor,
  useLayerPresentation,
  useOutsideDismiss,
} from './internal/anchored';
import {CappedBody} from './internal/cappedBody';
import {
  ASTRYX_PERFORMANCE_METRICS,
  beginMeasure,
  endMeasure,
} from '../platform/performance/marks';
import type {PendingMeasure} from '../platform/performance/marks';
import {POPOVER_CONTRACT, type PopoverCoreProps} from './Popover.contract';
import {POPOVER_COMPACT, usePopoverStyles} from './Popover.styles';
import {
  FloatingReserveContext,
  SwitchesWhileOpenContext,
} from '../internal/floatingReserve';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import {
  activateTapProps,
  CentreTapContext,
} from '../internal/accessibility/activateTap';

export type PopoverProps = PopoverCoreProps & RNBaseProps;

// Core's English default ('Close popover'), read from the generated contract rather than restated.
const DEFAULT_CLOSE_LABEL = String(
  POPOVER_CONTRACT.core.closeButtonLabel?.default ?? '',
);

export function Popover({
  children,
  content,
  placement = 'below',
  alignment = 'start',
  isOpen,
  onOpenChange,
  isEnabled = true,
  padding = 3,
  label,
  isModal = true,
  hasCloseButton = true,
  closeButtonLabel = DEFAULT_CLOSE_LABEL,
  hasAutoFocus = true,
  hasLightDismiss = true,
  hasEscapeDismiss = true,
  presentation = 'popover',
  triggerWidth = 'hug',
  sheetTitle,
  id,
  isHidden,
}: PopoverProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('Popover', inspectBase);
  const styles = usePopoverStyles();
  const hiddenStyles = useVisuallyHiddenStyles();
  const a = useAstryx();
  const layer = useLayerContext();
  const window = useWindowDimensions();
  const isScreenReader = useAssistiveTechnologyEnabled();
  const key = `astryx-popover-${React.useId()}`;

  const [own, setOwn] = React.useState(false);
  const wanted = isOpen ?? own;
  const open = wanted && isHidden !== true;
  const openRef = React.useRef(wanted);
  openRef.current = wanted;
  const callbacks = React.useRef({
    onOpenChange,
    controlled: isOpen !== undefined,
  });
  callbacks.current = {onOpenChange, controlled: isOpen !== undefined};
  const setOpen = React.useCallback((next: boolean) => {
    if (next === openRef.current) {
      return;
    }
    // Controlled: ask again on every request; the owner's isOpen stays the truth until it re-renders.
    if (!callbacks.current.controlled) {
      openRef.current = next;
      setOwn(next);
    }
    callbacks.current.onOpenChange?.(next);
  }, []);
  const close = React.useCallback(() => setOpen(false), [setOpen]);

  // The surface is chosen as it opens and kept until it closes (core).
  const compact =
    window.width < POPOVER_COMPACT.width ||
    window.height < POPOVER_COMPACT.height;
  const kind = React.useRef<'popover' | 'sheet'>('popover');
  const wasOpen = React.useRef(false);
  // Performance marks (platform/performance): an anchored opening is measured to the surface's in-place layout (a
  // sheet-kind opening is the BottomSheet's own `astryx.sheet.open`).
  const opening = React.useRef<PendingMeasure | null>(null);
  if (open && !wasOpen.current) {
    kind.current =
      presentation === 'bottom-sheet' ||
      (presentation === 'adaptive' && compact)
        ? 'sheet'
        : 'popover';
    opening.current =
      kind.current === 'popover'
        ? beginMeasure(ASTRYX_PERFORMANCE_METRICS.popoverOpen, {
            component: 'Popover',
            presentation: 'drawn',
          })
        : null;
  }
  wasOpen.current = open;
  // On a compact window, content that fits neither side moves to the bottom sheet as it opens. A popover whose owner keeps
  // its content's state (SwitchesWhileOpenContext: a date field) also moves later, when its room shrinks or it grows; the
  // content remounts there. Any other popover already on screen stays a popover and slides.
  const switchesWhileOpen = React.useContext(SwitchesWhileOpenContext);
  const [noSideSheet, setNoSideSheet] = React.useState(false);
  if (!open && noSideSheet) {
    setNoSideSheet(false);
  }
  const isSheet = kind.current === 'sheet' || noSideSheet;

  // A field that owns this popover (a date field's calendar button) anchors it to the whole field in a layer.
  const anchorTarget = React.useContext(PopoverAnchorContext);
  const anchor = useAnchor(open && !isSheet, layer, anchorTarget);
  const {markInside} = useOutsideDismiss(
    open && !isSheet && hasLightDismiss,
    close,
  );
  const onEscape = hasEscapeDismiss ? close : undefined;
  useBackDismiss(open && !isSheet, onEscape);
  // hasAutoFocus: once the surface is drawn in place (it is invisible while it measures itself), focus moves to its
  // first element: the name (label), else the close button.
  const [isPlaced, setPlaced] = React.useState(false);
  const [isLaidOut, setLaidOut] = React.useState(false);
  if (!open && isPlaced) {
    setPlaced(false);
  }
  if (!open && isLaidOut) {
    setLaidOut(false);
  }
  const onPlaced = React.useCallback(() => setPlaced(true), []);
  const onLaidOut = React.useCallback(() => {
    setLaidOut(true);
    endMeasure(opening.current);
    opening.current = null;
  }, []);

  const nameNode = React.useRef<HostInstance | null>(null);
  const closeNode = React.useRef<HostInstance | null>(null);
  const reportClose = React.useCallback((node: HostInstance | null) => {
    closeNode.current = node;
  }, []);
  // Android under assistive technology: the close is a 48 dp button element around the IconButton (closeTarget).
  const isAndroid = Platform.select({ios: false, default: true});
  const isAndroidReader = isScreenReader && isAndroid;
  const closeTarget = React.useRef<HostInstance | null>(null);
  const firstElement = () =>
    nameNode.current ??
    (isAndroidReader ? closeTarget.current : closeNode.current);
  const isAnchoredOpen = open && !isSheet;
  // iOS: unchanged (next task after placing). Android: after the placed layout, retried on the next frame; a modal
  // popover under assistive technology takes focus whatever hasAutoFocus says.
  useAccessibilityFocus(
    firstElement,
    !isAndroid && isAnchoredOpen && hasAutoFocus && isPlaced,
  );
  useAccessibilityFocus(
    firstElement,
    isAndroid &&
      isAnchoredOpen &&
      isLaidOut &&
      (hasAutoFocus || (isAndroidReader && isModal)),
    0,
    {retryNextFrame: true},
  );

  // A tap on the trigger: a still, short touch toggles (the child keeps its own press).
  const touch = React.useRef({x: 0, y: 0, moved: false, wasOpen: false});
  const onTouchStart = (event: GestureResponderEvent) => {
    markInside();
    touch.current = {
      x: event.nativeEvent.pageX,
      y: event.nativeEvent.pageY,
      moved: (event.nativeEvent.touches?.length ?? 1) > 1,
      wasOpen: openRef.current,
    };
  };
  const onTouchMove = (event: GestureResponderEvent) => {
    const t = touch.current;
    if (
      Math.hypot(event.nativeEvent.pageX - t.x, event.nativeEvent.pageY - t.y) >
      TOOLTIP_TOUCH_SLOP
    ) {
      t.moved = true;
    }
  };
  const onTouchEnd = () => {
    if (touch.current.moved) {
      return;
    }
    setOpen(!touch.current.wasOpen);
  };

  const step = spaceValue(a, padding);
  const surfaceId = id !== undefined ? `${id}-surface` : undefined;
  // The close button is always in the tree (a dismiss any assistive technology can reach, also under isModal, which
  // hides the page); it is drawn only while a screen reader runs, as core keeps it out of sight for touch and pointer.
  const body = (
    <SurfaceContent
      surface={StyleSheet.flatten(styles.surface.box)?.backgroundColor}>
      {label !== undefined && label !== '' ? (
        <SurfaceName
          label={label}
          nameRef={nameNode}
          testID={id !== undefined ? `${id}-name` : undefined}
        />
      ) : null}
      {hasCloseButton ? (
        <View
          style={isScreenReader ? styles.close.row : hiddenStyles.root.clip}
          {...(id !== undefined ? {testID: `${id}-close-row`} : null)}>
          {isAndroidReader ? (
            <View
              ref={closeTarget}
              accessible
              accessibilityRole="button"
              accessibilityLabel={closeButtonLabel}
              accessibilityActions={[{name: 'activate'}]}
              onAccessibilityAction={(event: AccessibilityActionEvent) => {
                if (event.nativeEvent.actionName === 'activate') {
                  close();
                }
              }}
              style={styles.close.target}
              {...(id !== undefined ? {testID: `${id}-close-target`} : null)}>
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants">
                <IconButton
                  label={closeButtonLabel}
                  icon="close"
                  variant="ghost"
                  size="sm"
                  onClick={close}
                  {...(id !== undefined ? {id: `${id}-close`} : null)}
                />
              </View>
            </View>
          ) : (
            <AccessibilityFocusTargetContext.Provider value={reportClose}>
              <IconButton
                label={closeButtonLabel}
                icon="close"
                variant="ghost"
                size="sm"
                onClick={close}
                {...(id !== undefined ? {id: `${id}-close`} : null)}
              />
            </AccessibilityFocusTargetContext.Provider>
          )}
        </View>
      ) : null}
      <SwitchesWhileOpenContext.Provider value={false}>
        {content}
      </SwitchesWhileOpenContext.Provider>
    </SurfaceContent>
  );
  const surface = (
    inLayer: boolean,
    rect: {x: number; y: number; width: number; height: number},
  ) => (
    <FloatingSurface
      anchor={rect}
      inLayer={inLayer}
      placement={placement}
      alignment={alignment}
      padding={step}
      // Opaque (no glass): on device its text read through the clear glass to the labels behind it. Glass returns once a
      // capture shows it readable over busy content.
      // It fits a side, else it slides over its trigger and shows whole. Content taller than the layer is capped and scrolls.
      // While open it keeps its last side while its content fits there. It moves across when only the other side fits.
      capsContent
      keepsSide
      testID={surfaceId}
      onTouchStart={markInside}
      onPlaced={onPlaced}
      onLaidOut={onLaidOut}
      {...(compact && (switchesWhileOpen || !isPlaced) ? {onNoSideFits} : null)}
      onNaturalHeight={onNaturalHeight}
      a11y={{
        role: 'dialog',
        accessibilityViewIsModal: isModal,
        ...(onEscape ? {onAccessibilityEscape: onEscape} : null),
      }}>
      <CappedBody
        fadeColor={StyleSheet.flatten(styles.surface.box)?.backgroundColor}
        {...(surfaceId !== undefined ? {testID: surfaceId} : null)}>
        {body}
      </CappedBody>
    </FloatingSurface>
  );
  const windowAnchor = anchor.windowAnchor;
  useLayerPresentation(
    layer,
    key,
    open && !isSheet && windowAnchor !== null,
    () => (windowAnchor ? surface(true, windowAnchor) : null),
  );

  // Under a screen reader the trigger box is one button element (the child's own activation sends no touch).
  const childLabel =
    React.isValidElement<{label?: unknown}>(children) &&
    typeof children.props.label === 'string'
      ? children.props.label
      : undefined;
  const triggerName = childLabel ?? label;
  const srTrigger = isScreenReader && isEnabled;
  const triggerRef = React.useRef<HostInstance>(null);
  // Focus returns to the trigger on close: the trigger box while it is the element (a screen reader runs), else the
  // child's own press control when it reports its view (Button, IconButton), passed on to any outer listener.
  const childNode = React.useRef<HostInstance | null>(null);
  const outerReport = React.useContext(AccessibilityFocusTargetContext);
  const reportChild = React.useCallback(
    (node: HostInstance | null) => {
      childNode.current = node;
      outerReport?.(node);
    },
    [outerReport],
  );
  // Focus returns to the trigger when the popover closes, and when the sheet it opened as closes (BottomSheet sends it
  // to the same trigger, noted as its opener).
  const sheetOpener = React.useRef<HostInstance | null>(null);
  useAccessibilityFocusReturn(
    () =>
      (srTrigger ? triggerRef.current : childNode.current) ??
      sheetOpener.current,
    open && (!isSheet || noSideSheet),
  );

  // The sheet hugs the same content. Its head is the handle strip (BottomSheet.styles `handle.strip`) and the close row
  // tucked up into it (a 44 dp target). The page scrolls the trigger up by what the sheet takes, as far as it can.
  // A reveal provider scrolls the page, else the chrome scroll source does, and only for a trigger that measures against
  // its scroll view. A modal surface provides neither to its content, so a trigger there leaves the page alone.
  const chromeSource = useProvidedChromeScroll();
  const provided = useRevealScrollerContext();
  const reduced = useMotion().reduced;
  const naturalHeight = React.useRef(0);
  const onNaturalHeight = React.useCallback((height: number) => {
    naturalHeight.current = height;
  }, []);
  const windowBottom = useInsets().bottom;
  const sheetRoom =
    a.tokens.space.s6 +
    (MIN_TOUCH_TARGET - (a.tokens.space.s6 - a.tokens.space.s1)) +
    windowBottom +
    styles.metrics.offset.gap;
  const onNoSideFits = React.useCallback(() => {
    // The sheet returns focus to the control noted last (BottomSheet's opener): the trigger.
    sheetOpener.current =
      (srTrigger ? triggerRef.current : childNode.current) ?? lastActivation();
    noteActivation(sheetOpener.current);
    opening.current = null;
    setNoSideSheet(true);
    const below = naturalHeight.current + sheetRoom;
    const node = anchor.ref.current;
    if (node === null) {
      return;
    }
    if (provided !== null) {
      node.measureInWindow((x, y, width, height) => {
        void provided.reveal({x, y, width, height}, below, node);
      });
      return;
    }
    const reveal = chromeScrollReveal(chromeSource);
    if (chromeSource === null || reveal === null) {
      return;
    }
    // measureInContent calls back only when the trigger measures against the source's scroll view.
    chromeSource.measureInContent(node, () =>
      node.measureInWindow((x, y, width, height) => {
        void reveal({x, y, width, height}, below, !reduced);
      }),
    );
  }, [srTrigger, provided, chromeSource, reduced, sheetRoom, anchor.ref]);
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'activate') {
      setOpen(!openRef.current);
    }
  };

  // An opener-on-touch ancestor (a Popover around this) still needs the centre tap.
  const keepsCentreTap = React.useContext(CentreTapContext);
  const base = baseTargetProps(inspectBase);
  return (
    <View
      {...base}
      ref={withInspectRef(base, anchor.ref)}
      style={[
        styles.trigger.wrapper,
        triggerWidth === 'fill' && styles.trigger.fill,
        base.style,
      ]}
      onLayout={anchor.onLayout}
      {...(isEnabled ? {onTouchStart, onTouchMove, onTouchEnd} : null)}>
      <View
        ref={triggerRef}
        {...(id !== undefined ? {testID: `${id}-trigger`} : null)}
        {...(srTrigger
          ? {
              accessible: true,
              role: 'button' as const,
              accessibilityState: {expanded: open},
              accessibilityActions: [{name: 'activate' as const}],
              onAccessibilityAction,
              ...activateTapProps(() => setOpen(!openRef.current)),
              ...(triggerName !== undefined
                ? {accessibilityLabel: triggerName}
                : null),
            }
          : null)}>
        <View
          {...(srTrigger
            ? {
                importantForAccessibility: 'no-hide-descendants' as const,
                accessibilityElementsHidden: true,
              }
            : null)}>
          <AccessibilityFocusTargetContext.Provider value={reportChild}>
            <CentreTapContext.Provider value={keepsCentreTap || isEnabled}>
              <PopoverAnchorContext.Provider value={null}>
                <SwitchesWhileOpenContext.Provider value={false}>
                  {children}
                </SwitchesWhileOpenContext.Provider>
              </PopoverAnchorContext.Provider>
            </CentreTapContext.Provider>
          </AccessibilityFocusTargetContext.Provider>
        </View>
      </View>
      {open && !isSheet && !layer ? surface(false, anchor.localAnchor) : null}
      {isSheet ? (
        <BottomSheet
          isOpen={open}
          onOpenChange={next => setOpen(next)}
          label={label ?? sheetTitle ?? ''}
          height="hug"
          padding={padding}
          {...(sheetTitle !== undefined && sheetTitle !== ''
            ? {
                header: (
                  <SheetTitleBar
                    title={sheetTitle}
                    onDone={() => setOpen(false)}
                    testID={
                      surfaceId !== undefined ? `${surfaceId}-done` : undefined
                    }
                  />
                ),
                closeButton: 'hidden',
              }
            : null)}
          {...(surfaceId !== undefined ? {id: surfaceId} : null)}>
          {/* The sheet is not laid out in an enclosing popover's surface: its content reports no reserve there. */}
          <FloatingReserveContext.Provider value={null}>
            <SwitchesWhileOpenContext.Provider value={false}>
              {content}
            </SwitchesWhileOpenContext.Provider>
          </FloatingReserveContext.Provider>
        </BottomSheet>
      ) : null}
    </View>
  );
}

/** The sheet form's header (sheetTitle): the title, and Done at the end (AstryxKit's compact popover sheet). */
function SheetTitleBar({
  title,
  onDone,
  testID,
}: {
  title: string;
  onDone: () => void;
  testID: string | undefined;
}): React.JSX.Element {
  const styles = usePopoverStyles();
  const strings = useStrings();
  return (
    <View style={styles.sheetHeader}>
      <View style={styles.sheetTitle}>
        <Heading level={3}>{title}</Heading>
      </View>
      <Button
        label={strings.done}
        variant="ghost"
        onClick={onDone}
        {...(testID !== undefined ? {id: testID} : null)}
      />
    </View>
  );
}
