// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TableSelectionToolbar — the bulk-action bar shown while table rows are selected (core TableSelectionToolbar).
 * @input selection ({selectedKeys, selectedCount, hasSelection, clearSelection}), startContent (product actions), label,
 *   clearLabel, size, variant; id/isHidden
 * @output nothing without a selection; otherwise a toolbar surface: the actions at the start, then the count words and a
 *   button that clears the whole selection. The count is announced when it changes after it first appears
 * @position above or below a Table; placement (sticky, floating) stays with the caller
 * RN/system control: none fits (no system toolbar view in React Native core). It composes B03's Button and React
 *   Native Text directly, not Toolbar (another batch). Group name: X5 pattern, a leading VisuallyHidden `label`.
 * Composition: `size` cascades to the actions through SlotSizeContext and sizes the clear button.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {formatCountMessage, useStrings} from '../i18n/strings';
import {textRamp} from '../theme/typography';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import type {TableSelectionToolbarCoreProps} from './TableSelectionToolbar.contract';
import {useTableSelectionToolbarStyles} from './TableSelectionToolbar.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TableSelectionToolbarProps = TableSelectionToolbarCoreProps &
  RNBaseProps;

export function TableSelectionToolbar({
  selection,
  startContent,
  label: labelProp,
  clearLabel: clearLabelProp,
  size = 'sm',
  variant = 'muted',
  ...base
}: TableSelectionToolbarProps): React.JSX.Element | null {
  useInspectable('TableSelectionToolbar', base, variant, size);
  const s = useTableSelectionToolbarStyles();
  const strings = useStrings();
  const label = labelProp ?? strings.bulkActions;
  const clearLabel = clearLabelProp ?? strings.unselectAll;
  const countWords = formatCountMessage(
    strings,
    strings.selectedCount,
    selection.selectedCount,
  );
  useAnnounceOnChange(selection.hasSelection ? countWords : undefined);
  if (!selection.hasSelection) {
    return null;
  }
  const baseProps = baseTargetProps(base);
  const hasActions =
    startContent !== undefined &&
    startContent !== null &&
    startContent !== false;
  return (
    <View
      {...baseProps}
      accessibilityRole="toolbar"
      accessible={false}
      style={[s.root, s.variant[variant], s.size[size], baseProps.style]}>
      <VisuallyHidden>{label}</VisuallyHidden>
      {hasActions ? (
        <SlotSizeContext.Provider value={size}>
          <View style={s.actions}>{startContent}</View>
        </SlotSizeContext.Provider>
      ) : null}
      <View style={s.spacer} />
      <RNText style={s.count} {...textRamp('label')}>
        {countWords}
      </RNText>
      <Button
        label={clearLabel}
        variant="ghost"
        size={size}
        onClick={selection.clearSelection}
      />
    </View>
  );
}
