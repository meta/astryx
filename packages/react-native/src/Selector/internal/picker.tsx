// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Selector/internal/picker.tsx
 * @input Whether the panel is open, how it is presented, its name and role, and the panel content
 * @output usePicker: the anchor ref/layout handler and touch marker for the control, the in-place surface (no
 *   LayerProvider) and the sheet element, both to render beside the control
 * @position The presentation of every B13 option panel (Selector, MultiSelector, ComplexSelector, the typeahead
 *   results, PowerSearch's field suggestions and filter editor). Built on B09's Popover internals and BottomSheet:
 *   - `below`: anchored under the control (core's popover; Android `dropdown`; iOS `pullDown`), in the nearest
 *     LayerProvider (B04 layer, flip/clamp by placeTooltip), in place without one;
 *   - `over`: anchored with its top at the control's top (iOS `popUp`); the selected row is not moved over the trigger;
 *   - `sheet`: a modal B09 BottomSheet (Android `bottomSheet`, core `bottom-sheet`).
 *   Software keyboard (`below`/`over` in a layer): while the keyboard is up and the panel open, the field first asks the
 *   nearest scroll owner (platform/keyboardReveal) to scroll it and the panel's natural height above the keyboard, then
 *   measures itself again; the panel then fits in the room left above the keyboard (flips above the field, or caps its
 *   height so the list scrolls inside: Popover/internal/fit). Without a scroll owner only the fit applies.
 *   Light dismiss (a touch outside under the LayerProvider), Android back (useBackDismiss), the VoiceOver escape
 *   gesture, and initial screen-reader focus on `focusTarget` when it opens (src/internal/a11y; the event is sent, what
 *   a screen reader does with it is not measured). The panel is at least as wide as the control.
 *   Modality (M2: the open list was not reachable as a list by VoiceOver while the page stayed readable): with
 *   `isModal` (a list opened from a button-like trigger) the anchored panel is an accessibility modal, as UIKit's pop-up and pull-down menus are — the surface carries
 *   `accessibilityViewIsModal` and, in a LayerProvider, holds the layer's modal (the host becomes the modal, so the
 *   page beside it is skipped); focus moves to the selected or first row, and escape closes it. Android's TalkBack has
 *   no sibling-modal equivalent here: the page stays reachable there (a gap).
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance, LayoutChangeEvent, ViewProps} from 'react-native';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {useBackDismiss} from '../../Dialog/internal/backDismiss';
import {useAccessibilityFocus} from '../../internal/a11y';
import {useLayerContext} from '../../Layer/internal/context';
import {
  FloatingSurface,
  useAnchor,
  useLayerPresentation,
  useOutsideDismiss,
} from '../../Popover/internal/anchored';
import type {
  Rect,
  TooltipAlignment,
  TooltipPlacement,
} from '../../Tooltip/internal/place';
import {usePopoverStyles} from '../../Popover/Popover.styles';
import {useKeyboardFrame} from '../../platform/keyboard';
import {useRevealScrollerContext} from '../../platform/keyboardReveal';

export type PickerMode = 'below' | 'over' | 'sheet';

export interface PickerOptions {
  readonly isOpen: boolean;
  readonly mode: PickerMode;
  readonly onClose: () => void;
  /** The surface's accessible name (the field label). */
  readonly label: string;
  readonly role: NonNullable<ViewProps['role']>;
  /** Anchored placement for `below` (ComplexSelector passes its own; the rest use below/start). */
  readonly placement?: TooltipPlacement;
  readonly alignment?: TooltipAlignment;
  /** A fixed panel width in dp (BaseTypeahead `menuWidth`); otherwise at least the control's width. */
  readonly width?: number | undefined;
  /** The view that gets screen-reader focus when the panel opens (selected or first row). */
  readonly focusTarget?: () => HostInstance | null;
  /**
   * The anchored panel is an accessibility modal (a list opened from a button-like trigger: Selector, MultiSelector,
   * ComplexSelector). Off for results that hang off a text field the person keeps typing in (typeahead, suggestions).
   */
  readonly isModal?: boolean;
  /**
   * The dismiss shield leaves the trigger uncovered while the panel is open (results that hang off a text field: a tap
   * on the field reaches it, so its keyboard comes back, and the touch counts as inside). Off for button-like triggers.
   */
  readonly passesTrigger?: boolean;
  readonly testID?: string | undefined;
  readonly content: React.ReactNode;
}

export interface Picker {
  readonly anchorRef: React.RefObject<HostInstance | null>;
  readonly onAnchorLayout: (event: LayoutChangeEvent) => void;
  /** Call from the control's onTouchStart: a touch on the control is not an outside touch. */
  readonly markInside: () => void;
  /** Rendered beside the control: the in-place surface (no LayerProvider) or the sheet. */
  readonly element: React.ReactNode;
}

export function usePicker(options: PickerOptions): Picker {
  const {
    isOpen,
    mode,
    onClose,
    label,
    role,
    placement = 'below',
    alignment = 'start',
    width,
    focusTarget,
    isModal = false,
    passesTrigger = false,
    testID,
    content,
  } = options;
  const layer = useLayerContext();
  const styles = usePopoverStyles();
  const key = `astryx-selector-${React.useId()}`;
  // The presentation is chosen as it opens and kept until it closes (as Popover does).
  const kind = React.useRef<PickerMode>(mode);
  const wasOpen = React.useRef(false);
  if (isOpen && !wasOpen.current) {
    kind.current = mode;
  }
  wasOpen.current = isOpen;
  const isSheet = kind.current === 'sheet';
  const floating = isOpen && !isSheet;

  const anchor = useAnchor(floating, layer);
  // useOutsideDismiss ignores marks while closed, so the touch that opens the panel cannot swallow the first
  // outside touch.
  const {markInside} = useOutsideDismiss(
    floating,
    onClose,
    passesTrigger ? anchor.windowAnchor : null,
  );
  useBackDismiss(floating, onClose);
  useAccessibilityFocus(() => focusTarget?.() ?? null, floating);
  // The open anchored panel is modal for assistive technology: the layer host takes the modal while it is open.
  const modal = floating && isModal;
  React.useEffect(
    () => (modal && layer ? layer.holdModal() : undefined),
    [modal, layer],
  );

  const gap = styles.metrics.offset.gap;
  // Scroll first: with the keyboard up, the field and the panel's natural height go above it (then the field measures
  // itself again, and the panel fits in what is left).
  const scroller = useRevealScrollerContext();
  const keyboardTop = useKeyboardFrame().top;
  const [panelHeight, setPanelHeight] = React.useState(0);
  const remeasure = anchor.remeasure;
  React.useEffect(
    () => {
      if (
        !floating ||
        !layer ||
        scroller === null ||
        keyboardTop === null ||
        panelHeight <= 0
      ) {
        return undefined;
      }
      let live = true;
      anchor.ref.current?.measureInWindow((x, y, measuredWidth, height) => {
        scroller
          .reveal({x, y, width: measuredWidth, height}, panelHeight + gap)
          .then(scrolled => {
            if (live && scrolled) {
              remeasure();
            }
          });
      });
      return () => {
        live = false;
      };
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- anchor.ref is stable
    [floating, layer, scroller, keyboardTop, panelHeight, gap, remeasure],
  );
  React.useEffect(() => {
    if (!floating) {
      setPanelHeight(0);
    }
  }, [floating]);
  const surface = (inLayer: boolean, rect: Rect) => {
    // `over`: an anchor of no height one gap above the control's top puts the panel's top on the control's top.
    const placed =
      kind.current === 'over'
        ? {x: rect.x, y: rect.y - gap, width: rect.width, height: 0}
        : rect;
    const sizing = width !== undefined ? {width} : {minWidth: rect.width};
    return (
      <FloatingSurface
        anchor={placed}
        inLayer={inLayer}
        placement={kind.current === 'over' ? 'below' : placement}
        alignment={kind.current === 'over' ? 'start' : alignment}
        padding={0}
        testID={testID}
        onTouchStart={markInside}
        onNaturalHeight={setPanelHeight}
        capsContent
        a11y={{
          role,
          accessibilityLabel: label,
          ...(isModal ? {accessibilityViewIsModal: true} : null),
          onAccessibilityEscape: onClose,
        }}>
        <View style={sizing}>{content}</View>
      </FloatingSurface>
    );
  };
  const windowAnchor = anchor.windowAnchor;
  useLayerPresentation(layer, key, floating && windowAnchor !== null, () =>
    windowAnchor ? surface(true, windowAnchor) : null,
  );

  const element = (
    <>
      {floating && !layer ? surface(false, anchor.localAnchor) : null}
      {isSheet ? (
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={next => (next ? undefined : onClose())}
          label={label}
          height="capped"
          padding={0}
          {...(testID !== undefined ? {id: testID} : null)}>
          {content}
        </BottomSheet>
      ) : null}
    </>
  );
  return {
    anchorRef: anchor.ref,
    onAnchorLayout: anchor.onLayout,
    markInside,
    element,
  };
}
