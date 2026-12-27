// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TreeList — an expandable hierarchy of rows with guide lines (core TreeList).
 * @input items (id, label, description, start/end content, children, isExpanded, isSelected, isDisabled), density,
 *   variant ('lineGuides' | 'noGuides'), header; id/isHidden
 * @output the header, then one row per visible item: a parent row is one button element with its expanded state that
 *   shows or hides its children; a leaf row is one element; indent and guides show the nesting
 * @position file browsers, nested categories, outlines
 * RN/system control: React Native `FlatList` over the visible rows as its own scroller, a `View` in flow inside an
 *   owner's ScrollView (List's RowList); rows are `Pressable`/`View` around B06's Item. No system tree view in RN core.
 * Composition: data-driven; expansion is managed internally from each item's initial `isExpanded`. The chevron sits in
 *   Item's marker slot so the row's fills cover it.
 */
import React from 'react';
import {View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {composeLabel, useTargetAudit} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useStrings} from '../i18n/strings';
import {Item} from '../Item/Item';
import {ItemInlineInsetContext} from '../Item/internal/inlineInset';
import {RowList} from '../List/internal/RowList';
import {useHitSlop} from '../platform/hitTarget';
import {usePressFeedback} from '../platform/usePressFeedback';
import {useAstryx} from '../theme/useAstryx';
import {
  hasAnyExpandable,
  initiallyExpanded,
  visibleRows,
  type TreeRow,
} from './internal/flatten';
import type {TreeListCoreProps} from './TreeList.contract';
import {useTreeListStyles} from './TreeList.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type TreeListProps = TreeListCoreProps & RNBaseProps;
type Density = NonNullable<TreeListCoreProps['density']>;

/** A row's key: its item's id. */
const treeRowKey = (row: TreeRow): string => row.item.id;

export function TreeList({
  items,
  density = 'balanced',
  variant = 'lineGuides',
  header,
  ...base
}: TreeListProps): React.JSX.Element {
  useInspectable('TreeList', base, variant);
  const s = useTreeListStyles();
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(() =>
    initiallyExpanded(items),
  );
  // Memoised on its inputs: the row objects keep their identity across renders that change neither, so unchanged rows are not drawn again.
  const rows = React.useMemo(
    () => visibleRows(items, expanded),
    [items, expanded],
  );
  const reserveChevron = hasAnyExpandable(items);
  const toggle = React.useCallback((id: string) => {
    setExpanded(current => {
      const next = new Set(current);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);
  const hasHeader = header !== undefined && header !== null && header !== false;
  const hasGuides = variant === 'lineGuides';
  // Stable while its inputs are: RowList memoises each row on its row object, position and this drawer.
  const renderRow = React.useCallback(
    (row: TreeRow, index: number) => (
      <TreeListRow
        row={row}
        isFirst={index === 0}
        density={density}
        hasGuides={hasGuides}
        reserveChevron={reserveChevron}
        onToggle={toggle}
      />
    ),
    [density, hasGuides, reserveChevron, toggle],
  );
  return (
    <RowList
      rows={rows}
      keyOf={treeRowKey}
      renderRow={renderRow}
      header={hasHeader ? <View style={s.header}>{header}</View> : undefined}
      baseProps={baseTargetProps(base)}
      role="tree"
      style={s.root}
    />
  );
}

interface TreeListRowProps {
  row: TreeRow;
  isFirst: boolean;
  density: Density;
  hasGuides: boolean;
  reserveChevron: boolean;
  onToggle: (id: string) => void;
}

/** Memoised on its props: a row whose row object, place and settings are unchanged is not drawn again when the tree renders (a toggle elsewhere, the owner's render). */
const TreeListRow = React.memo(function TreeListRowView({
  row,
  isFirst,
  density,
  hasGuides,
  reserveChevron,
  onToggle,
}: TreeListRowProps): React.JSX.Element {
  const s = useTreeListStyles();
  const strings = useStrings();
  const {item, depth, isExpandable, isExpanded} = row;
  const isDisabled = item.isDisabled === true;
  const isSelected = item.isSelected === true;

  const indent = Number(s.indent.width ?? 0);
  const rowPadding = Number(s.rowInset[density].paddingHorizontal ?? 0);
  const chevronWidth = Number(s.chevron.width ?? 0);
  const guides = hasGuides
    ? Array.from({length: depth}, (_, level) => (
        <View
          key={level}
          style={[
            s.guide,
            {start: level * indent + rowPadding + chevronWidth / 2},
          ]}
        />
      ))
    : null;
  const chevron = reserveChevron ? (
    <View style={s.chevron}>
      {isExpandable ? (
        <Icon
          icon={isExpanded ? 'chevronDown' : 'chevronRight'}
          size="sm"
          color={isDisabled ? 'disabled' : 'secondary'}
        />
      ) : null}
    </View>
  ) : undefined;
  const content = (
    <>
      {guides}
      {depth > 0 ? <View style={{width: depth * indent}} /> : null}
      <View style={s.item}>
        <ItemInlineInsetContext.Provider value={s.rowInset[density]}>
          <Item
            label={item.label}
            {...(item.description !== undefined
              ? {description: item.description}
              : null)}
            {...(chevron !== undefined ? {marker: chevron} : null)}
            {...(item.startContent !== undefined
              ? {startContent: item.startContent}
              : null)}
            {...(item.endContent !== undefined
              ? {endContent: item.endContent}
              : null)}
            density={density}
            isSelected={isSelected}
            isDisabled={isDisabled}
          />
        </ItemInlineInsetContext.Provider>
      </View>
    </>
  );
  const label = composeLabel(strings, [item.label, item.description]);
  const frame = [s.row, !isFirst && s.rowGap];
  if (!isExpandable) {
    return (
      <View
        {...screenReaderElementProps()}
        accessibilityLabel={label}
        accessibilityState={{selected: isSelected, disabled: isDisabled}}
        style={frame}>
        {content}
      </View>
    );
  }
  return (
    <PressableRow
      label={label}
      isExpanded={isExpanded}
      isSelected={isSelected}
      isDisabled={isDisabled}
      onPress={() => onToggle(item.id)}
      frame={frame}>
      {content}
    </PressableRow>
  );
});

interface PressableRowProps {
  label: string;
  isExpanded: boolean;
  isSelected: boolean;
  isDisabled: boolean;
  onPress: () => void;
  frame: React.ComponentProps<typeof View>['style'][];
  children: React.ReactNode;
}

/** A parent row: one button element with its expanded state, padded to the hit floor, audited, with press feedback. */
function PressableRow({
  label,
  isExpanded,
  isSelected,
  isDisabled,
  onPress,
  frame,
  children,
}: PressableRowProps): React.JSX.Element {
  const s = useTreeListStyles();
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'TreeList',
    part: 'row',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);
  const [isFocused, setFocused] = React.useState(false);
  return (
    <Pressable
      ref={ref}
      hitSlop={hitSlop}
      onPress={() => {
        if (!isDisabled) {
          onPress();
        }
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled
        ? {disabled: true}
        : {android_ripple: feedback.androidRipple})}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{
        expanded: isExpanded,
        selected: isSelected,
        disabled: isDisabled,
      }}
      style={[...frame, isFocused && s.focusRing]}>
      {state => (
        <>
          {children}
          {isDisabled ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );
}
