// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/searchSheet.tsx
 * @input A search field's presentation policy (core's stable `presentation`), the window size and the pointer seen over
 *   the field; a sheet page's title and its leading and trailing actions; the sheet's query; a confirmation's words
 * @output useSearchPresentation (popover or sheet, held while the sheet is open, plus the pointer handlers that notice a
 *   mouse or trackpad), SheetToolbar, SheetSearchField, SheetConfirmation, FocusTarget and useBlurOnListDrag
 * @position Shared by the Tokenizer and PowerSearch touch sheets only; not exported. The layout follows core main's sheets
 *   (d34fe915: a bordered search field fixed above the list, a footer pinned below it, confirmations with a title, a
 *   description and two stacked full-width actions, destructive first). Kept platform conventions (HIG rules): the
 *   toolbar is Apple's sheet toolbar on iOS (Cancel or Back leading, centred title, the commit action trailing; R18) and
 *   the M3 full-screen dialog bar on Android (close or back icon, start-aligned title, text action); a confirmation is an
 *   action sheet over the sheet (R16, R21).
 */
import React from 'react';
import {
  Platform,
  Text,
  TextInput as RNTextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type {
  GestureResponderEvent,
  HostInstance,
  PointerEvent,
  TextInputInstance,
} from 'react-native';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Button} from '../Button/Button';
import {useFieldStyles} from '../Field/Field.styles';
import {CheckboxIndicator} from '../Indicator/CheckboxIndicator';
import {RadioIndicator} from '../Indicator/RadioIndicator';
import {Pressable} from '../platform/Pressable';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useAstryx} from '../theme/useAstryx';
import {Heading} from '../Heading/Heading';
import {InputClearButton} from '../Field/InputClearButton';
import {useEditableTextName} from '../Field/internal/textFieldName';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {formatMessage, useStrings} from '../i18n/strings';
import {POPOVER_COMPACT} from '../Popover/Popover.styles';
import {textRamp} from '../theme/typography';
import {
  AccessibilityFocusTargetContext,
  composeLabel,
  setAccessibilityFocus,
  useTargetAudit,
} from './a11y';
import {SlotSizeContext} from './size';
import {SurroundingText} from './surroundingText';
import {useSearchSheetStyles} from './searchSheet.styles';

export type SearchPresentation = 'popover' | 'bottom-sheet' | 'adaptive';

/**
 * Resolves core's presentation policy. 'adaptive' (core's default for Tokenizer and PowerSearch) is the sheet on a
 * compact screen (narrower than 768 dp or shorter than 500 dp: core's md width point and height rule) until a mouse or
 * trackpad pointer is seen over the field (iPad pointer, Android mouse: core's coarse-pointer test); then, and on a wide
 * window, the anchored popover. The kind is held while the sheet is open, so a rotation never swaps a live sheet.
 */
export function useSearchPresentation(
  presentation: SearchPresentation,
  isSheetOpen: boolean,
): {
  kind: 'popover' | 'sheet';
  pointerProps: {
    onPointerEnter: (event: PointerEvent) => void;
    onPointerMove: (event: PointerEvent) => void;
  };
} {
  const window = useWindowDimensions();
  const [hasFinePointer, setFinePointer] = React.useState(false);
  const compact =
    window.width < POPOVER_COMPACT.width ||
    window.height < POPOVER_COMPACT.height;
  const wanted: 'popover' | 'sheet' =
    presentation === 'bottom-sheet'
      ? 'sheet'
      : presentation === 'popover'
        ? 'popover'
        : compact && !hasFinePointer
          ? 'sheet'
          : 'popover';
  const held = React.useRef(wanted);
  if (!isSheetOpen) {
    held.current = wanted;
  }
  const notice = React.useCallback((event: PointerEvent) => {
    if (event.nativeEvent.pointerType === 'mouse') {
      setFinePointer(true);
    }
  }, []);
  const pointerProps = React.useMemo(
    () => ({onPointerEnter: notice, onPointerMove: notice}),
    [notice],
  );
  return {kind: held.current, pointerProps};
}

export interface SheetAction {
  readonly onPress: () => void;
  readonly testID?: string | undefined;
}

export interface SheetToolbarProps {
  readonly title: string;
  /** The root page's title repeats the sheet's own name (BottomSheet's heading), so screen readers skip it there. */
  readonly isTitleAccessible: boolean;
  readonly titleRef?: React.Ref<HostInstance>;
  /** Cancel on a root page, Back on a pushed step (HIG: never both, and never all three with Done). */
  readonly leading: SheetAction & {readonly kind: 'cancel' | 'back'};
  readonly trailing?:
    | (SheetAction & {
        readonly label: string;
        readonly isDisabled?: boolean;
        readonly tooltip?: string;
      })
    | null;
  readonly testID?: string | undefined;
}

export function SheetToolbar({
  title,
  isTitleAccessible,
  titleRef,
  leading,
  trailing,
  testID,
}: SheetToolbarProps): React.JSX.Element {
  const styles = useSearchSheetStyles();
  const strings = useStrings();
  const isIOS = Platform.select({ios: true, default: false});
  const leadingLabel = leading.kind === 'back' ? strings.back : strings.cancel;
  const leadingControl = isIOS ? (
    <Button
      label={leadingLabel}
      variant="ghost"
      size="sm"
      {...(leading.kind === 'back' ? {icon: 'chevronLeft' as const} : null)}
      onClick={leading.onPress}
      {...(leading.testID !== undefined ? {id: leading.testID} : null)}
    />
  ) : (
    <IconButton
      label={leadingLabel}
      icon={leading.kind === 'back' ? 'chevronLeft' : 'close'}
      variant="ghost"
      size="md"
      onClick={leading.onPress}
      {...(leading.testID !== undefined ? {id: leading.testID} : null)}
    />
  );
  const trailingControl = trailing ? (
    <Button
      label={trailing.label}
      variant={isIOS ? 'primary' : 'ghost'}
      size="sm"
      isDisabled={trailing.isDisabled === true}
      {...(trailing.tooltip !== undefined ? {tooltip: trailing.tooltip} : null)}
      onClick={trailing.onPress}
      {...(trailing.testID !== undefined ? {id: trailing.testID} : null)}
    />
  ) : null;
  const heading = (
    <Text
      ref={titleRef}
      style={[styles.title, isIOS ? styles.titleCentered : styles.titleStart]}
      numberOfLines={1}
      {...textRamp({heading: 4})}
      {...(isTitleAccessible
        ? {accessibilityRole: 'header' as const}
        : {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants' as const,
          })}
      {...(testID !== undefined ? {testID: `${testID}-title`} : null)}>
      {title}
    </Text>
  );
  if (!isIOS) {
    return (
      <View style={styles.toolbar}>
        {leadingControl}
        {heading}
        {trailingControl}
      </View>
    );
  }
  return (
    <View style={styles.toolbar}>
      <View style={styles.toolbarSide}>{leadingControl}</View>
      {heading}
      <View style={[styles.toolbarSide, styles.toolbarSideEnd]}>
        {trailingControl}
      </View>
    </View>
  );
}

/** Moves screen-reader focus to a pushed step's title each time the step changes (not at mount, not for the root page). */
export function useStepFocus(
  titleRef: React.RefObject<HostInstance | null>,
  stepKey: string,
  isRoot: boolean,
): void {
  const isFirst = React.useRef(true);
  React.useEffect(
    () => {
      if (isFirst.current) {
        isFirst.current = false;
        return;
      }
      if (!isRoot) {
        setAccessibilityFocus(titleRef.current);
      }
    }, // eslint-disable-next-line react-hooks/exhaustive-deps -- only a step change moves focus
    [stepKey],
  );
}

/**
 * Hands the press control inside (a library Button or IconButton, which report their Pressable through
 * AccessibilityFocusTargetContext) to `nodeRef`, so a focus move lands on the control itself: a wrapper view that is not
 * an accessibility element is no focus target for TalkBack, and VoiceOver's landing there is not defined.
 */
export function FocusTarget({
  nodeRef,
  children,
}: {
  nodeRef:
    | React.MutableRefObject<HostInstance | null>
    | ((node: HostInstance | null) => void);
  children: React.ReactNode;
}): React.JSX.Element {
  const latest = React.useRef(nodeRef);
  latest.current = nodeRef;
  const report = React.useCallback((node: HostInstance | null) => {
    const target = latest.current;
    if (typeof target === 'function') {
      target(node);
    } else {
      target.current = node;
    }
  }, []);
  return (
    <AccessibilityFocusTargetContext.Provider value={report}>
      {children}
    </AccessibilityFocusTargetContext.Provider>
  );
}

export interface SheetSearchFieldProps {
  /** The field's name ('Search Teams'); the placeholder is separate and only shown. */
  readonly label: string;
  readonly placeholder: string;
  readonly query: string;
  readonly onQuery: (query: string) => void;
  readonly inputRef?: React.RefObject<TextInputInstance | null>;
  readonly testID?: string | undefined;
}

/**
 * The sheet's search field (core PanelSearchInput `hasInputBox`): the shared input box at the `lg` element height — its
 * border, surface, element radius and focus ring — with the magnifier, the RN TextInput and a clear button that resets
 * the query and keeps focus. It never takes focus when the sheet opens (core: the keyboard rises only when the person
 * reaches for the search). Return picks nothing (core's sheet search has no Enter action); it only lowers the keyboard
 * so the rows come into view (R36).
 */
export function SheetSearchField({
  label,
  placeholder,
  query,
  onQuery,
  inputRef,
  testID,
}: SheetSearchFieldProps): React.JSX.Element {
  const styles = useSearchSheetStyles();
  const field = useFieldStyles();
  const strings = useStrings();
  const own = React.useRef<TextInputInstance>(null);
  const input = inputRef ?? own;
  const named = useEditableTextName(label);
  const [isFocused, setFocused] = React.useState(false);
  return (
    <View style={styles.searchRow}>
      <View
        style={[
          field.box,
          field.boxSize.lg,
          isFocused && field.boxFocused,
          isFocused && field.boxFocusInset,
        ]}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <SurroundingText color={styles.searchIcon.color}>
            <SlotSizeContext.Provider value="sm">
              <Icon icon="search" />
            </SlotSizeContext.Provider>
          </SurroundingText>
        </View>
        <RNTextInput
          ref={input}
          {...(testID !== undefined ? {testID} : null)}
          value={query}
          onChangeText={onQuery}
          placeholder={placeholder}
          placeholderTextColor={field.placeholder.color}
          accessibilityLabel={label}
          {...named.inputProps}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          submitBehavior="blurAndSubmit"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[field.input, styles.searchInput]}
        />
        {named.element}
        {query !== '' ? (
          <InputClearButton
            label={composeLabel(strings, [strings.clear, label])}
            onClick={() => {
              onQuery('');
              input.current?.focus();
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

/** The search field's name: 'Search <label>'. */
export function searchFieldLabel(
  strings: ReturnType<typeof useStrings>,
  label: string,
): string {
  return formatMessage(strings.searchIn, {label});
}

/** The 8 pt a finger travels on the results before the search field lets go of focus (core's distance). */
const LIST_DRAG_BLUR_DISTANCE = 8;

/**
 * Core's results drag (`useDismissSearchOnTouchDrag`): while a search field holds focus, a one-finger vertical drag of at
 * least 8 pt on the results blurs it, so the keyboard leaves and the rows come into view; the query stays. A tap, a
 * shorter move or a second finger leaves focus where it is. The handlers only observe touches (no responder), so rows
 * and the sheet's own drag keep theirs.
 */
export function useBlurOnListDrag(
  inputs: () => ReadonlyArray<TextInputInstance | null>,
): {
  onTouchStart: (event: GestureResponderEvent) => void;
  onTouchMove: (event: GestureResponderEvent) => void;
} {
  const start = React.useRef<number | null>(null);
  const read = React.useRef(inputs);
  read.current = inputs;
  return React.useMemo(
    () => ({
      onTouchStart: (event: GestureResponderEvent) => {
        start.current =
          event.nativeEvent.touches.length === 1
            ? event.nativeEvent.pageY
            : null;
      },
      onTouchMove: (event: GestureResponderEvent) => {
        if (start.current === null) {
          return;
        }
        if (event.nativeEvent.touches.length !== 1) {
          start.current = null;
          return;
        }
        if (
          Math.abs(event.nativeEvent.pageY - start.current) <
          LIST_DRAG_BLUR_DISTANCE
        ) {
          return;
        }
        start.current = null;
        read.current().forEach(input => {
          if (input?.isFocused()) {
            input.blur();
          }
        });
      },
    }),
    [],
  );
}

export interface SheetConfirmationProps {
  readonly isOpen: boolean;
  readonly title: string;
  readonly description: string;
  /** The destructive action: Discard changes, Clear selection, Clear filters. */
  readonly actionLabel: string;
  /** The safe action: Keep editing, Cancel, Keep filters. */
  readonly cancelLabel: string;
  readonly onAction: () => void;
  /** The safe action, and the confirmation's own swipe, scrim tap, Android back or VoiceOver escape. */
  readonly onCancel: () => void;
  readonly id?: string | undefined;
}

/**
 * Core's SheetConfirmation (main d34fe915): a title, a description, and two full-width large actions stacked in reading
 * order, the destructive one first; every dismissal takes the safe action. Presented as an action sheet over the sheet
 * on both platforms (HIG Sheets: confirm unsaved changes with an action sheet, R16, R21): a hugging BottomSheet whose own
 * swipe or scrim tap cancels. Screen-reader focus starts at the title (R45), not on the safe action as core's dialog does.
 * The title is the sheet's own name, which a screen reader hears first, so the visible heading is not read again.
 */
export function SheetConfirmation({
  isOpen,
  title,
  description,
  actionLabel,
  cancelLabel,
  onAction,
  onCancel,
  id,
}: SheetConfirmationProps): React.JSX.Element {
  const styles = useSearchSheetStyles();
  const childID = (part: string) =>
    id !== undefined ? {id: `${id}-${part}`} : null;
  return (
    <BottomSheet
      isOpen={isOpen}
      onOpenChange={next => (next ? undefined : onCancel())}
      label={title}
      height="hug"
      closeButton="hidden"
      {...childID('sheet')}>
      <View style={styles.confirmation}>
        <View style={styles.confirmationWords}>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <Heading level={2} accessibilityLevel={2}>
              {title}
            </Heading>
          </View>
          <Text style={styles.confirmationDescription} {...textRamp('body')}>
            {description}
          </Text>
        </View>
        <View style={styles.actions}>
          <Button
            label={actionLabel}
            variant="destructive"
            size="lg"
            width="fill"
            onClick={onAction}
            {...childID('action')}
          />
          <Button
            label={cancelLabel}
            variant="secondary"
            size="lg"
            width="fill"
            onClick={onCancel}
            {...childID('cancel')}
          />
        </View>
      </View>
    </BottomSheet>
  );
}

export interface SheetChoiceRowProps {
  readonly component: string;
  readonly label: string;
  /** `checkbox`: a multi-select row (Tokenizer, PowerSearch enum_list); `radio`: one of a group (operators, enum). */
  readonly role: 'checkbox' | 'radio';
  readonly isChecked: boolean;
  /** `row` (Tokenizer's checkbox rows, core `row`) or `choice` (PowerSearch's operator and value rows, core `choiceRow`). */
  readonly frame?: 'row' | 'choice';
  /** Core's `aria-disabled`: the row stays focusable, says it is unavailable and ignores activation. */
  readonly isDisabled?: boolean;
  readonly onClick: () => void;
  readonly rowRef?: React.Ref<HostInstance>;
  readonly testID?: string | undefined;
}

/**
 * One full-width choice row of the touch sheets (core TokenizerBottomSheet `row`, PowerSearchBottomSheet `choiceRow`):
 * the label, then the trailing indicator; 44 pt tall; the library Pressable (the press controller: a row that becomes a
 * scroll never activates, R6/R7) with the platform press feedback. Its state is `checked`, as core's `aria-checked`.
 */
export function SheetChoiceRow({
  component,
  label,
  role,
  isChecked,
  frame = 'row',
  isDisabled = false,
  onClick,
  rowRef,
  testID,
}: SheetChoiceRowProps): React.JSX.Element {
  const styles = useSearchSheetStyles();
  const a = useAstryx();
  const own = React.useRef<HostInstance>(null);
  useTargetAudit(own, {component, part: 'row'});
  const feedback = usePressFeedback(a.tokens.radius.element);
  const setRef = (node: HostInstance | null) => {
    own.current = node;
    if (typeof rowRef === 'function') {
      rowRef(node);
    } else if (rowRef) {
      (rowRef as React.MutableRefObject<HostInstance | null>).current = node;
    }
  };
  return (
    <Pressable
      ref={setRef}
      {...(testID !== undefined ? {testID} : null)}
      accessible
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{checked: isChecked, disabled: isDisabled}}
      onPress={isDisabled ? undefined : onClick}
      {...(isDisabled ? null : {android_ripple: feedback.androidRipple})}
      style={frame === 'choice' ? styles.choiceRow : styles.row}>
      {state => (
        <>
          <Text
            style={[styles.rowLabel, isDisabled && styles.rowLabelDisabled]}
            {...textRamp('body')}>
            {label}
          </Text>
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            {role === 'checkbox' ? (
              <CheckboxIndicator
                state={isChecked ? 'checked' : 'unchecked'}
                size="md"
                isDisabled={isDisabled}
              />
            ) : (
              <RadioIndicator
                state={isChecked ? 'checked' : 'unchecked'}
                size="md"
                isDisabled={isDisabled}
              />
            )}
          </View>
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
