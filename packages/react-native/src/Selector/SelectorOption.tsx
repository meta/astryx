// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SelectorOption — the content of one option row: icon, label, description, end content (core SelectorOption).
 * @input label, icon, description, layout (stacked | inline), endContent; id/isHidden on the row
 * @output a static B06 Item row (not a press target): the icon in the start slot, the words, the end content
 * @position the default content of Selector and MultiSelector option rows (the panel's press target and indicator wrap
 *   it); standalone it is a plain row. Core uses it inside `renderOption`, which is web-only here (it returns web UI),
 *   so a caller places it directly.
 * RN/system control: none fits (no system list row outside a native list); B06 Item, whose parts read on their own.
 * Composition: a part (`astryxPart`); words through Item's text tables, the icon through SurroundingText.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {Item} from '../Item/Item';
import type {SelectorOptionCoreProps} from './SelectorOption.contract';
import {useSelectorOptionStyles} from './SelectorOption.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type SelectorOptionProps = SelectorOptionCoreProps & RNBaseProps;

export function SelectorOption({
  label,
  icon,
  description,
  layout = 'stacked',
  endContent,
  id,
  isHidden,
}: SelectorOptionProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('SelectorOption', inspectBase);
  const styles = useSelectorOptionStyles();
  const start =
    icon !== undefined ? (
      <SurroundingText color={styles.optionIcon.color}>
        <SlotSizeContext.Provider value="sm">
          <Icon icon={icon} />
        </SlotSizeContext.Provider>
      </SurroundingText>
    ) : undefined;
  return (
    <Item
      label={label}
      {...(description !== undefined ? {description} : null)}
      {...(start !== undefined ? {startContent: start} : null)}
      {...(endContent !== undefined ? {endContent} : null)}
      layout={layout}
      {...inspectBase}
    />
  );
}

SelectorOption.astryxPart = 'SelectorOption';
