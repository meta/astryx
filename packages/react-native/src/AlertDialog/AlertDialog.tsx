// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AlertDialog — a modal question before a destructive or irreversible action (core AlertDialog), or, with `actions`,
 *   the choices that follow an intentional action presented from the bottom of a phone screen (the actions list).
 * @input isOpen, onOpenChange, title, description, actionLabel, onAction, cancelLabel, actionVariant,
 *   isActionLoading, isInline; id/isHidden. Actions list (`actions` set): isOpen, onOpenChange, actions ({label,
 *   onClick, variant}), title, description (both optional), cancelLabel; id/isHidden
 * @output actions list: iOS the system action sheet (UIAlertController, .actionSheet) when an action sheet host is
 *   available, else a drawn hugging BottomSheet (title and description centred, a full-width Button per choice, then
 *   Cancel); Android one choice is this dialog form, two or more a Material bottom sheet of Buttons. The dialog form:
 *   an RN `Modal` (Dialog's host) with a `role="alertdialog"` surface: title (Heading), description (Text),
 *   Cancel and the action (B03 Buttons); stacked action-above-Cancel at 640 dp and below, a row above it
 * @position Anywhere; `isInline` draws the surface in place (`role="group"`, no Modal) for previews, in Dialog's inline
 *   frame: never wider than its parent, the surface filling it up to core's default dialog width
 * RN/system control: RN `Modal` (as Dialog). `Alert.alert` was considered and rejected: it cannot carry the theme,
 *   a loading action, or a variant, and it closes itself on any button, while core's action does NOT auto-close.
 * Dismissal: never by the scrim; Android back and the VoiceOver escape gesture cancel (`onOpenChange(false)`),
 *   as core's Escape does. Cancel calls `onOpenChange(false)`; the action calls `onAction` only.
 * Composition: fixed anatomy, no slots; the body scrolls when the window is short. Core's "two actions tracked as one
 *   pointer group" is not built (see the examples' gaps). "Cancel takes initial focus": a focus event for Cancel is sent
 *   after the modal opens (useAccessibilityFocus; Cancel reports its view through AccessibilityFocusTargetContext).
 */
import React from 'react';
import {ScrollView, View, useWindowDimensions} from 'react-native';
import type {HostInstance} from 'react-native';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {
  useDialogStyles,
  DIALOG_CONTAINER_INSET,
  DIALOG_MAX_HEIGHT_FRACTION,
} from '../Dialog/Dialog.styles';
import {ModalHost} from '../Dialog/internal/ModalHost';
import {
  OverlayBackdrop,
  overlayRadius,
  useOverlayMaterial,
  useOverlayPaintStyle,
} from '../platform/capabilities/MaterialSurface';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {useOverflowScroll} from '../Dialog/internal/overflowScroll';
import {Heading} from '../Heading/Heading';
import {
  AccessibilityFocusTargetContext,
  useAccessibilityFocus,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {Text} from '../Text/Text';
import {
  ALERT_DIALOG_CONTRACT,
  type AlertDialogCoreProps,
} from './AlertDialog.contract';
import {
  ALERT_DIALOG_STACK_WIDTH,
  useAlertDialogStyles,
} from './AlertDialog.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';
import type {AstryxSharedBaseProps} from '../contract/base';
import type {OneOfPress} from '../internal/pressProps';
import {ActionSheetSurface} from './internal/actionSheet';

/** One choice of an Alert Dialog's actions list. */
export type AlertDialogAction = {
  /** The choice's words, title case (Discard Draft). */
  label: string;
  /** `destructive` draws it in red (destructive choices go on top). Default `default`. */
  variant?: 'default' | 'destructive';
  /** Runs after the dialog has closed: `onClick` or `onPress`, the same press (`onPress` runs when both are given). */
} & OneOfPress;

/** Alert Dialog's actions list: the choices that follow an intentional action, with Cancel added last. */
export interface AlertDialogActionsCoreProps extends AstryxSharedBaseProps {
  /** Whether the dialog is shown. */
  isOpen: boolean;
  /** Called with false when it closes: a choice, Cancel, a swipe or a tap outside. */
  onOpenChange: (isOpen: boolean) => void;
  /** The choices, top to bottom; Cancel is added last. Put a destructive choice first. */
  actions: ReadonlyArray<AlertDialogAction>;
  /** A short question above the choices (optional; keep it brief). */
  title?: string;
  /** One line of context under the title. */
  description?: string;
  /** The Cancel button's words. Defaults to the catalog's "Cancel". */
  cancelLabel?: string;
}

/** The dialog form (core AlertDialog): a title, a description, Cancel and one action. */
export type AlertDialogClassicProps = AlertDialogCoreProps &
  RNBaseProps & {actions?: undefined};
/** The actions list: a choice per action, then Cancel, presented from the bottom of a phone screen. */
export type AlertDialogActionsProps = AlertDialogActionsCoreProps &
  RNBaseProps & {
    [
      K in Exclude<
        keyof AlertDialogCoreProps,
        keyof AlertDialogActionsCoreProps
      >
    ]?: undefined;
  };
export type AlertDialogProps =
  AlertDialogClassicProps | AlertDialogActionsProps;

export function AlertDialog(props: AlertDialogProps): React.JSX.Element | null {
  const {...base} = props;
  useInspectable('AlertDialog', base);
  if (base.actions !== undefined) {
    return (
      <ActionSheetSurface
        {...base}
        inspectName="AlertDialog"
        Dialog={DialogForm}
      />
    );
  }
  return <DialogForm {...base} />;
}

// Core's English default ('Cancel'), read from the generated contract rather than restated.
const DEFAULT_CANCEL = String(
  ALERT_DIALOG_CONTRACT.core.cancelLabel?.default ?? '',
);

function DialogForm({
  isOpen,
  onOpenChange,
  title,
  description,
  actionLabel,
  onAction,
  cancelLabel = DEFAULT_CANCEL,
  actionVariant = 'destructive',
  isActionLoading = false,
  isInline = false,
  onDismissed,
  ...inspectBase
}: AlertDialogClassicProps): React.JSX.Element | null {
  // The base props (id, isHidden) as AlertDialog received them: they carry its inspector registration to the surface.
  const {id, isHidden} = inspectBase;
  const dialog = useDialogStyles();
  const styles = useAlertDialogStyles();
  const window = useWindowDimensions();
  // Glass on iOS 26+ (useOverlayMaterial), as UIAlertController; an inline preview stays opaque.
  const overlay = useOverlayMaterial();
  const paint = isInline ? 'opaque' : overlay;
  const paintStyle = useOverlayPaintStyle(paint);
  const radius = overlayRadius(dialog.surface.standard);
  const base = baseTargetProps(inspectBase);
  const isStacked = window.width <= ALERT_DIALOG_STACK_WIDTH;
  const cancel = () => onOpenChange(false);
  const idFor = (part: string) =>
    id !== undefined ? {id: `${id}-${part}`} : null;
  // Core: Cancel takes initial focus. The Button reports its view through context; focus moves when the modal opens.
  const cancelNode = React.useRef<HostInstance | null>(null);
  const reportCancel = React.useCallback((node: HostInstance | null) => {
    cancelNode.current = node;
  }, []);
  useAccessibilityFocus(
    () => cancelNode.current,
    isOpen && !isInline && isHidden !== true,
  );

  const cancelButton = (
    <AccessibilityFocusTargetContext.Provider key="cancel" value={reportCancel}>
      <Button
        label={cancelLabel}
        variant="ghost"
        width={isStacked ? 'fill' : 'content'}
        onClick={cancel}
        {...idFor('cancel')}
      />
    </AccessibilityFocusTargetContext.Provider>
  );
  const actionButton = (
    <Button
      key="action"
      label={actionLabel}
      variant={actionVariant}
      isLoading={isActionLoading}
      width={isStacked ? 'fill' : 'content'}
      onClick={() => onAction()}
      {...idFor('action')}
    />
  );
  // Inline in a page: the body scrolls only when its content overflows (Dialog's rule), so page swipes pass through.
  const overflowScroll = useOverflowScroll(isInline);
  const content = (
    <SurfaceContent inset={DIALOG_CONTAINER_INSET}>
      <ScrollView
        {...KEYBOARD_PERSIST_TAPS}
        style={dialog.body.scroll}
        contentContainerStyle={styles.content.box}
        {...overflowScroll}>
        <Heading level={4} accessibilityLevel={2}>
          {title}
        </Heading>
        <Text type="body" color="secondary">
          {description}
        </Text>
        <View style={isStacked ? styles.actions.stacked : styles.actions.row}>
          {isStacked
            ? [actionButton, cancelButton]
            : [cancelButton, actionButton]}
        </View>
      </ScrollView>
    </SurfaceContent>
  );

  if (isInline) {
    if (!isOpen) {
      return null;
    }
    return (
      <View
        {...base}
        role="group"
        style={[dialog.surface.inlineFrame, base.style]}>
        <View style={dialog.surface.inline}>{content}</View>
      </View>
    );
  }
  return (
    <ModalHost
      isOpen={isOpen}
      animation="fade"
      onEscape={cancel}
      onBackdrop={undefined}
      contentStyle={dialog.layout.standard}
      isHidden={isHidden === true}
      {...(id !== undefined ? {testID: `${id}-modal`} : null)}
      {...(onDismissed ? {onDismissed} : null)}>
      <View
        {...base}
        role="alertdialog"
        accessibilityViewIsModal
        style={[
          dialog.surface.standard,
          paintStyle,
          {maxHeight: window.height * DIALOG_MAX_HEIGHT_FRACTION},
          base.style,
        ]}>
        <OverlayBackdrop
          paint={paint}
          {...(radius !== undefined ? {cornerRadius: radius} : null)}
          {...(id !== undefined ? {testID: `${id}-material`} : null)}
        />
        {content}
      </View>
    </ModalHost>
  );
}
