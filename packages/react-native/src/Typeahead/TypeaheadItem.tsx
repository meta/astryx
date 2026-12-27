// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TypeaheadItem — the default content of one typeahead result: icon or avatar, label, description (core TypeaheadItem).
 * @input item ({id, label, auxiliaryData?}), icon (a part: Icon, Avatar), description, isDisabled, group (no effect, as
 *   in core); id/isHidden on the row
 * @output a static B06 Item row: the icon in the start slot, the item's label, the description (else the item's
 *   `auxiliaryData.description`), disabled words
 * @position content for custom result rows; BaseTypeahead and Typeahead draw the same Item for each result inside the
 *   panel's press target (core's `renderItem` is web-only here)
 * RN/system control: none fits (no system list row outside a native list); B06 Item, whose parts read on their own.
 * Composition: a part (`astryxPart`); the icon slot's colour reaches Icon children through SurroundingText.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {Item} from '../Item/Item';
import type {TypeaheadItemCoreProps} from './TypeaheadItem.contract';
import {useTypeaheadItemStyles} from './TypeaheadItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type TypeaheadItemProps = TypeaheadItemCoreProps & RNBaseProps;

export function TypeaheadItem({
  item,
  icon,
  description,
  isDisabled = false,
  group,
  id,
  isHidden,
}: TypeaheadItemProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('TypeaheadItem', inspectBase);
  const styles = useTypeaheadItemStyles();
  // Core: `group` has no effect; results are grouped by `item.auxiliaryData.group` in the search source.
  // eslint-disable-next-line no-void -- read on purpose: core documents the prop as having no effect
  void group;
  const words = description ?? item.auxiliaryData?.description;
  const start =
    icon !== undefined && icon !== null ? (
      <SurroundingText
        color={
          (isDisabled ? styles.optionIconDisabled : styles.optionIcon).color
        }>
        <SlotSizeContext.Provider value="sm">{icon}</SlotSizeContext.Provider>
      </SurroundingText>
    ) : undefined;
  return (
    <Item
      label={item.label}
      {...(words !== undefined ? {description: words} : null)}
      {...(start !== undefined ? {startContent: start} : null)}
      isDisabled={isDisabled}
      {...inspectBase}
    />
  );
}

TypeaheadItem.astryxPart = 'TypeaheadItem';
