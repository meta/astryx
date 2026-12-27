// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Typeahead/internal/ResultsPreview.tsx
 * @input The field's label, the result items, the picked value and the pick action
 * @output The open results panel (the real option rows: group headings, descriptions, the picked row's check) in an
 *   in-flow popover box under the field, live: a row press picks
 * @position The doc-site drawing of Typeahead's open results under its live field, so the list shows without a floating
 *   layer over the page (the panel floats under the field while it is open). Typeahead examples only; not exported.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {SearchableItem} from '../../internal/searchSource';
import {usePopoverStyles} from '../../Popover/Popover.styles';
import {OptionList, type PanelEntry} from '../../Selector/internal/OptionList';

export interface ResultsPreviewProps {
  readonly label: string;
  readonly items: ReadonlyArray<SearchableItem>;
  readonly value: SearchableItem | null;
  readonly onPick: (item: SearchableItem) => void;
}

const local = StyleSheet.create({fill: {alignSelf: 'stretch'}});

export function ResultsPreview({
  label,
  items,
  value,
  onPick,
}: ResultsPreviewProps): React.JSX.Element {
  const styles = usePopoverStyles();
  const entries: PanelEntry[] = [];
  let group: string | undefined;
  for (const item of items) {
    const next = item.auxiliaryData?.group;
    if (next !== undefined && next !== group) {
      entries.push({kind: 'heading', key: next, label: next});
    }
    group = next;
    entries.push({
      kind: 'option',
      value: item.id,
      label: item.label,
      isDisabled: false,
      description: item.auxiliaryData?.description,
    });
  }
  return (
    <View
      accessibilityRole="list"
      accessibilityLabel={label}
      style={[styles.surface.inFlow, local.fill]}>
      <OptionList
        component="Typeahead"
        entries={entries}
        isSelected={id => value?.id === id}
        onPick={id => {
          const item = items.find(candidate => candidate.id === id);
          if (item) {
            onPick(item);
          }
        }}
        isMultiple={false}
        size="md"
        indicatorPosition="end"
      />
    </View>
  );
}
