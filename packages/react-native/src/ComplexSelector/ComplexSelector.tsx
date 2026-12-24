// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ComplexSelector — a field trigger that opens a panel of caller content for a custom selection (core ComplexSelector).
 * @input label, value + onChange, children (the panel content), triggerLabel, placeholder, isDisabled, isLoading,
 *   status + statusVariant, size, variant, startIcon, placement, alignment, onOpenChange; id/isHidden on the trigger
 * @output label block, the painted control (start icon, triggerLabel or placeholder, spinner, status icon or chevron), the
 *   status; the anchored panel holding `children`
 * @position forms and toolbars, when a choice needs richer content than Selector rows (a date range, a colour grid)
 * RN/system control: none fits — no system popover holds arbitrary content on both platforms; the selector family's
 *   control and B09's anchored floating surface in B04's layer.
 * Accessibility: the trigger is one combobox element named by the field (label, error); its value is the trigger words;
 *   the panel is a dialog named by the label (Android back and the VoiceOver escape close it); focus returns to the
 *   trigger on close. Content reaches value/onChange/close through useComplexSelectorContext() (core passes them to a
 *   render function, which is web-only here).
 * Composition: Selector/internal (field, SelectorControl, picker) + a context for the panel content.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {useInputGroupFocusReport} from '../InputGroup/internal/context';
import {useAccessibilityFocusReturn} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormInteraction} from '../internal/interaction';
import {useSelectorField} from '../Selector/internal/field';
import {usePicker} from '../Selector/internal/picker';
import {SelectorControl} from '../Selector/internal/SelectorControl';
import {SurfaceContent} from '../Dialog/internal/SurfaceContent';
import {
  COMPLEX_SELECTOR_CONTRACT,
  type ComplexSelectorCoreProps,
} from './ComplexSelector.contract';
import {useComplexSelectorStyles} from './ComplexSelector.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type ComplexSelectorProps = ComplexSelectorCoreProps & RNBaseProps;

/** What the panel content reads: core's render-function arguments (value, onChange, close) and the open state. */
export interface ComplexSelectorContextValue {
  readonly value: string;
  /** Commits a value: calls the selector's onChange and marks the form interacted. Does not close. */
  readonly onChange: (value: string) => void;
  /** Closes the panel; focus returns to the trigger. */
  readonly close: () => void;
  readonly isOpen: boolean;
}

const ComplexSelectorContext =
  React.createContext<ComplexSelectorContextValue | null>(null);
ComplexSelectorContext.displayName = 'AstryxComplexSelectorContext';

/** For the panel content of a ComplexSelector (null outside one). Exported from the folder, not the root barrel. */
export function useComplexSelectorContext(): ComplexSelectorContextValue | null {
  return React.useContext(ComplexSelectorContext);
}

const DEFAULT_PLACEHOLDER = String(
  COMPLEX_SELECTOR_CONTRACT.core.placeholder?.default ?? '',
);

export function ComplexSelector({
  label,
  value,
  onChange,
  children,
  triggerLabel,
  placeholder = DEFAULT_PLACEHOLDER,
  isDisabled = false,
  isLoading = false,
  status,
  statusVariant,
  size,
  variant = 'input',
  startIcon,
  placement = 'below',
  alignment = 'start',
  onOpenChange,
  id,
  isHidden,
}: ComplexSelectorProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('ComplexSelector', inspectBase, variant, size);
  useControlledWarning('ComplexSelector', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const styles = useComplexSelectorStyles();
  const form = useFormInteraction();
  const field = useSelectorField({
    label,
    isLabelHidden: false,
    isOptional: false,
    isRequired: false,
    status,
    statusVariant,
    variant,
    size,
    isDisabled,
    isHidden,
  });
  const [isOpen, setOpen] = React.useState(false);
  const open = isOpen && !field.isDisabled && isHidden !== true;
  useInputGroupFocusReport(field.group, open);
  const latest = React.useRef(onOpenChange);
  latest.current = onOpenChange;
  const openRef = React.useRef(false);
  const setOpenState = React.useCallback((next: boolean) => {
    if (openRef.current === next) {
      return;
    }
    openRef.current = next;
    setOpen(next);
    latest.current?.(next);
  }, []);
  const close = React.useCallback(() => setOpenState(false), [setOpenState]);

  const triggerRef = React.useRef<HostInstance>(null);
  useAccessibilityFocusReturn(triggerRef, open);
  const context = React.useMemo<ComplexSelectorContextValue>(
    () => ({
      value,
      isOpen: open,
      close,
      onChange: next => {
        form.markInteracted();
        onChange?.(next);
      },
    }),
    [value, open, close, form, onChange],
  );
  const picker = usePicker({
    isModal: true,
    isOpen: open,
    mode: 'below',
    onClose: close,
    label,
    role: 'dialog',
    placement,
    alignment,
    testID: id !== undefined ? `${id}-panel` : undefined,
    content: (
      <ComplexSelectorContext.Provider value={context}>
        <View style={styles.content}>
          <SurfaceContent>{children}</SurfaceContent>
        </View>
      </ComplexSelectorContext.Provider>
    ),
  });

  const words =
    triggerLabel !== undefined && triggerLabel !== ''
      ? triggerLabel
      : undefined;
  return field.wrap(
    <View style={styles.anchor}>
      <SelectorControl
        component="ComplexSelector"
        size={field.size}
        variant={variant}
        isGrouped={field.group !== null}
        isOpen={open}
        isDisabled={field.isDisabled}
        isReadOnly={false}
        isLoading={isLoading}
        status={field.status}
        statusVariant={field.statusVariant}
        startIcon={startIcon}
        valueText={words}
        placeholder={placeholder}
        a11y={field.a11y}
        onToggle={() => setOpenState(!open)}
        anchorRef={picker.anchorRef}
        onAnchorLayout={picker.onAnchorLayout}
        onTouchStart={picker.markInside}
        triggerRef={triggerRef}
        baseProps={baseTargetProps(inspectBase)}
      />
      {picker.element}
    </View>,
  );
}
