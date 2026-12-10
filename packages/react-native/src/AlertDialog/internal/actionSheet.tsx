// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Action sheet — Alert Dialog's actions list (also the deprecated ActionSheet): the choices that follow an intentional
 *   action, with Cancel, presented from the bottom of a phone screen.
 * @input isOpen, onOpenChange, actions ({label, onClick, variant}), title, description, cancelLabel; id/isHidden; the
 *   inspector name and the one-choice dialog (Alert Dialog's own, passed in so this module does not import it)
 * @output iOS: the system action sheet (UIKit `UIAlertController`, `.actionSheet` style) through an action sheet host
 *   (the platform package's `nativeActionSheet`), else a drawn hugging BottomSheet — title and
 *   description centred, a full-width Button per choice (destructive in red), then Cancel. Android: one choice is
 *   Material 3's dialog (the library AlertDialog: the choice confirms, Cancel dismisses); two or more are Material's
 *   modal bottom sheet of Buttons (Android has no action sheet).
 * @position Above a sheet whose dismissal it guards (BottomSheet `onDismissAttempt`), or after any intentional action
 * RN/system control: `UIAlertController` (system, words only) when a host is available; otherwise library BottomSheet,
 *   AlertDialog and Button (every press through the press controller).
 * Lifecycle: shown while `isOpen`; a choice closes the sheet (`onOpenChange(false)`) and then runs its `onClick`;
 *   Cancel, a swipe down, a tap outside and Android back close it with no choice. The system sheet cannot be closed
 *   from code once shown: setting `isOpen` false while it is up waits for the person's answer, which is then ignored.
 * Haptics: none (the system sheet plays none either).
 */
import React from 'react';
import {Platform, Text, View} from 'react-native';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {Button} from '../../Button/Button';
import type {RNBaseProps} from '../../contract/base';
import {useStrings} from '../../i18n/strings';
import {useActionSheetHost} from '../../platform/actionSheet';
import {
  beginDismissal,
  DISMISS_SETTLE_MS,
} from '../../platform/presentationSettle';
import {useSurfaceRootTag} from '../../platform/surface';
import {textRamp} from '../../theme/typography';
import type {
  AlertDialogAction,
  AlertDialogActionsCoreProps,
  AlertDialogClassicProps,
} from '../AlertDialog';
import {useActionSheetStyles} from './actionSheet.styles';
import {pressHandler} from '../../internal/pressProps';

export type ActionSheetSurfaceProps = AlertDialogActionsCoreProps &
  RNBaseProps & {
    /** The component name its warnings use: AlertDialog, or the deprecated ActionSheet. */
    inspectName: 'AlertDialog' | 'ActionSheet';
    /** The one-choice dialog on Android: Alert Dialog's own dialog form. */
    Dialog: React.ComponentType<AlertDialogClassicProps>;
  };

export function ActionSheetSurface({
  isOpen,
  onOpenChange,
  actions,
  title,
  description,
  cancelLabel,
  inspectName,
  Dialog,
  ...inspectBase
}: ActionSheetSurfaceProps): React.JSX.Element | null {
  // The base props (id, isHidden) as the component received them: they carry its inspector registration to the sheet.
  const {id} = inspectBase;
  const s = useActionSheetStyles();
  const strings = useStrings();
  const host = useActionSheetHost();
  const cancel = cancelLabel ?? strings.cancel;
  const latest = React.useRef({actions, onOpenChange});
  latest.current = {actions, onOpenChange};
  const choose = React.useCallback((action: AlertDialogAction | undefined) => {
    latest.current.onOpenChange(false);
    pressHandler(action?.onPress, action?.onClick)?.();
  }, []);
  const childID = (part: string) =>
    id !== undefined ? {id: `${id}-${part}`} : null;
  const isIOS = Platform.select({ios: true, default: false});

  // The system sheet: shown once per opening; its answer is ignored once the component has unmounted or was closed.
  const showing = React.useRef(false);
  const opened = React.useRef(isOpen);
  opened.current = isOpen;
  const mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const useSystem = isIOS && host !== null;
  // The system sheet presents over this surface (the project host's second runtime presents over itself).
  const rootTag = useSurfaceRootTag();
  const words = React.useRef({title, description, cancel});
  words.current = {title, description, cancel};
  React.useEffect(() => {
    if (!useSystem || !isOpen || showing.current || host === null) return;
    showing.current = true;
    const {
      title: heading,
      description: message,
      cancel: cancelWords,
    } = words.current;
    const sheet = {
      ...(heading !== undefined ? {title: heading} : null),
      ...(message !== undefined ? {message} : null),
      actions: latest.current.actions.map(action => ({
        label: action.label,
        ...(action.variant === 'destructive' ? {isDestructive: true} : null),
      })),
      cancelLabel: cancelWords,
      ...(rootTag !== undefined ? {rootTag} : null),
    };
    const settle = (index: number | null) => {
      showing.current = false;
      // UIKit is still dismissing the alert: a picker an action opens waits for it (gap gap-art-sheet-then-picker).
      const end = beginDismissal();
      setTimeout(end, DISMISS_SETTLE_MS);
      if (!mounted.current || !opened.current) return;
      choose(index === null ? undefined : latest.current.actions[index]);
    };
    // The host settles with an `AstryxResult`: the index, or a reason — Cancel is `cancelled` (not an error; nothing to
    // log); any other failure closes the sheet with no choice too, and is worth a development warning.
    host.show(sheet).then(result => {
      if (result.ok) settle(result.index);
      else {
        if (result.reason !== 'cancelled' && __DEV__)
          console.warn(
            `[${inspectName}] the system action sheet did not show: ${result.reason}${result.message ? ` (${result.message})` : ''}`,
          );
        settle(null);
      }
    });
  }, [useSystem, isOpen, host, choose, rootTag, inspectName]);
  if (useSystem) return null;

  const base = inspectBase;
  // Android, one choice: Material 3's dialog.
  if (!isIOS && actions.length === 1) {
    const only = actions[0]!;
    return (
      <Dialog
        {...base}
        isOpen={isOpen}
        onOpenChange={next => (next ? undefined : choose(undefined))}
        title={title ?? only.label}
        description={description ?? ''}
        actionLabel={only.label}
        actionVariant={
          only.variant === 'destructive' ? 'destructive' : 'primary'
        }
        cancelLabel={cancel}
        onAction={() => choose(only)}
      />
    );
  }
  return (
    <BottomSheet
      {...base}
      isOpen={isOpen}
      onOpenChange={next => (next ? undefined : choose(undefined))}
      label={title ?? cancel}
      height="hug"
      hasCloseButton={false}>
      <View style={s.column}>
        {title !== undefined || description !== undefined ? (
          <View style={s.heading}>
            {title !== undefined ? (
              <Text
                style={s.title}
                accessibilityRole="header"
                {...textRamp('supporting')}>
                {title}
              </Text>
            ) : null}
            {description !== undefined ? (
              <Text style={s.description} {...textRamp('supporting')}>
                {description}
              </Text>
            ) : null}
          </View>
        ) : null}
        {actions.map((action, index) => (
          <Button
            key={index}
            label={action.label}
            variant={
              action.variant === 'destructive' ? 'destructive' : 'secondary'
            }
            width="fill"
            onClick={() => choose(action)}
            {...childID(`action-${index}`)}
          />
        ))}
        <View style={s.cancel}>
          <Button
            label={cancel}
            variant="secondary"
            width="fill"
            onClick={() => choose(undefined)}
            {...childID('cancel')}
          />
        </View>
      </View>
    </BottomSheet>
  );
}
