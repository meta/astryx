// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MetadataList — labelled values (key/value pairs) in one column, several columns or a wrapping row (core MetadataList).
 * @input children (MetadataListItem entries), title, columns ('single' | 'multi'), label {position, width},
 *   maxNumOfItems, orientation; id/isHidden
 * @output the title, then the entries; past maxNumOfItems a Button toggles the rest ("Show more" / "Show less")
 * @position detail panels, settings summaries and record screens
 * RN/system control: none fits (no system description-list view); Views laid out with flex. `multi` measures its
 *   width (onLayout) and fits columns at least a.scaled(200) dp wide. The toggle is B03's Button (ghost, sm).
 * Composition: MetadataListContext carries label position/width, orientation and the column count to each entry.
 * Large text (useStackAtLargeText, AX1 and above): labels go on top of their values whatever `label.position` asks, so a
 *   long label word never runs into its value (a library divergence, listed in the upstream gaps).
 */
import React from 'react';
import {View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {Heading} from '../Heading/Heading';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {checkSlotChildren} from '../internal/composition';
import {
  MetadataListContext,
  multiColumnCount,
  resolveLabelPosition,
  type MetadataListContextValue,
} from './internal/context';
import type {MetadataListCoreProps} from './MetadataList.contract';
import {useMetadataListStyles} from './MetadataList.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {useStackAtLargeText} from '../platform/useSystemSettings';

export type MetadataListProps = MetadataListCoreProps & RNBaseProps;

export function MetadataList({
  children,
  columns = 'single',
  label,
  maxNumOfItems,
  orientation = 'vertical',
  title,
  ...base
}: MetadataListProps): React.JSX.Element {
  useInspectable('MetadataList', base);
  const s = useMetadataListStyles();
  const strings = useStrings();
  const [width, setWidth] = React.useState(0);
  const [isExpanded, setExpanded] = React.useState(false);
  const isMulti = columns === 'multi' && orientation === 'vertical';
  const minColumn = Number(s.multiColumnMin.width ?? 0);
  const columnCount = isMulti ? multiColumnCount(width, minColumn) : 1;
  // At large text sizes (AX1 and above) a start label stacks over its value: a label word wider than the third of the
  // row it is given would otherwise run into the value with no gutter (A3 #16), as Switch and FormLayout stack.
  const stackAtLargeText = useStackAtLargeText();
  const labelPosition = stackAtLargeText
    ? 'top'
    : resolveLabelPosition(orientation, columns, label?.position);
  const labelWidth = label?.width;
  const value = React.useMemo<MetadataListContextValue>(
    () => ({labelPosition, labelWidth, orientation, columnCount}),
    [labelPosition, labelWidth, orientation, columnCount],
  );

  checkSlotChildren('MetadataList', 'children', children, ['MetadataListItem']);
  const entries = React.Children.toArray(children);
  const limit =
    maxNumOfItems !== undefined &&
    maxNumOfItems >= 0 &&
    entries.length > maxNumOfItems
      ? maxNumOfItems
      : undefined;
  const shown =
    limit !== undefined && !isExpanded ? entries.slice(0, limit) : entries;
  const cellWidth = `${100 / columnCount}%` as const;
  const baseProps = baseTargetProps(base);
  const onLayout = isMulti
    ? (event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)
    : undefined;

  return (
    <MetadataListContext.Provider value={value}>
      <View {...baseProps} style={[s.root, baseProps.style]}>
        {title === undefined || title === null || title === false ? null : (
          <View style={s.title}>
            {typeof title === 'string' ? (
              <Heading level={4}>{title}</Heading>
            ) : (
              title
            )}
          </View>
        )}
        <View
          style={
            orientation === 'horizontal'
              ? s.horizontal
              : isMulti
                ? s.multi
                : s.vertical[labelPosition]
          }
          {...(onLayout ? {onLayout} : null)}>
          {isMulti
            ? shown.map((entry, index) => (
                <View
                  key={
                    React.isValidElement(entry) && entry.key != null
                      ? entry.key
                      : index
                  }
                  style={[s.multiCell, {width: cellWidth}]}>
                  {entry}
                </View>
              ))
            : shown}
        </View>
        {limit !== undefined ? (
          <View style={s.toggle}>
            <Button
              label={isExpanded ? strings.showLess : strings.showMore}
              variant="ghost"
              size="sm"
              onClick={() => setExpanded(!isExpanded)}
            />
          </View>
        ) : null}
      </View>
    </MetadataListContext.Provider>
  );
}
