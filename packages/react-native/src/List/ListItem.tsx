// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ListItem — one List row: label, description, start and end content, press or link (core ListItem).
 * @input label, description, startContent, endContent, labelEndContent (library addition; passed to Item), onClick, href, align, isDisabled, isSelected, swipeActions,
 *   swipeBehavior, onLongPress and stateLabel (library additions, gap wave 2; passed to Item); id/isHidden
 * @output B06's Item at its List's density; with onClick or an accepted href one element (button or link) named by
 *   label and description, with selected/disabled state; otherwise one element too (RowElementContext): "label,
 *   description, value, end words", a control in a slot (a trailing Switch or Button) its own stop after the row's
 *   words — one screen-reader stop per row, as UIKit cells and Android list rows
 * @position inside List (reads ListContext: density, divider above it after the first row, edge offset); alone it uses
 *   core's defaults
 * RN/system control: none of its own; Item is a React Native `Pressable` or `View` (B06). Swipe actions pass to Item,
 *   which draws them (responder handlers + Animated), since no system swipe exists outside a native list view.
 * Composition: the divider (inset by the List's separatorInset; `text` follows the Item's reported text inset,
 *   `content` sits inside the List density's inline padding at both ends) and
 *   edge offset live on this frame so they move with the row; slots pass to Item unchanged.
 *   In a divided or bleed List the row is square (core: `borderRadius: 0`), through RowGroupContext, so its fills and
 *   the press fill reach the row's edges.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {RowCountContext, useRowIndex} from '../internal/composition';
import {
  RowGroupContext,
  RowMinHeightContext,
  useIsInRowGroup,
} from '../internal/rowGroup';
import {RowElementContext} from '../Item/internal/rowElement';
import {Item} from '../Item/Item';
import {isIOS} from '../platform/constants';
import {Switch} from '../Switch/Switch';
import {useListContext} from './internal/context';
import {useRowSeparator} from './internal/separator';
import type {ListItemCoreProps} from './ListItem.contract';
import {useListItemStyles} from './ListItem.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {activateTapProps} from '../internal/accessibility/activateTap';
import {composeLabel} from '../internal/a11y';
import {spokenWords} from '../internal/spokenWords';
import {useStrings} from '../i18n/strings';

export type ListItemProps = ListItemCoreProps & RNBaseProps;

/** React.memo's shallow compare, spelled out (see ListItem). */
function sameProps(previous: ListItemProps, next: ListItemProps): boolean {
  const keys = Object.keys(previous);
  if (keys.length !== Object.keys(next).length) {
    return false;
  }
  for (const key of keys) {
    if (
      !Object.prototype.hasOwnProperty.call(next, key) ||
      !Object.is(
        previous[key as keyof ListItemProps],
        next[key as keyof ListItemProps],
      )
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Memoised on its props (shallow): a row whose props are unchanged — strings, booleans, the same handler and slot
 * elements — is not drawn again when its List or the screen renders; context changes (the List's density or dividers,
 * the theme, the row's index) still reach it. The compare is passed explicitly: React then keeps the memo as the
 * rendered node's type (a "simple" memo renders the inner function as the type), so a test or tool that finds rows by
 * `node.type === ListItem` keeps finding them.
 */
const warnedToggle = new Set<string>();
/** `__DEV__` only: warns once per prop set when a toggle row also gets props it does not draw. */
function warnToggleOnce(ignored: string[]): void {
  const key = ignored.join(',');
  if (warnedToggle.has(key)) {
    return;
  }
  warnedToggle.add(key);
  console.warn(
    `ListItem: a toggle row ignores ${ignored.join(', ')} (the switch is its end content and its only action).`,
  );
}

/** `auto`'s bottom separator, drawn unless this is the collection's last row (reads the row count only here). */
function BelowUnlessLast({
  index,
  children,
}: {
  index: number;
  children: React.ReactNode;
}): React.ReactNode {
  const count = React.useContext(RowCountContext);
  return index < count - 1 ? children : null;
}

export const ListItem = React.memo(function ListItemView({
  label,
  description,
  startContent,
  endContent,
  onClick: onClickProp,
  onPress,
  href,
  align = 'center',
  isDisabled = false,
  isSelected = false,
  swipeActions,
  swipeBehavior,
  onLongPress,
  stateLabel,
  labelWeight,
  isFullSwipeAllowed,
  tone,
  toggle,
  endValue,
  labelEndContent,
  ...base
}: ListItemProps): React.JSX.Element {
  useInspectable('ListItem', base);
  const onClick = pressHandler(onPress, onClickProp);
  const list = useListContext();
  // The row's index alone (not the count): a row after the first draws its divider or gap above itself, and rows
  // appended to the List do not draw it again.
  const index = useRowIndex();
  // Outside a List the row keeps whatever group it sits in; a List decides for its own rows.
  const inGroup = useIsInRowGroup();
  const s = useListItemStyles();
  const baseProps = baseTargetProps(base);
  const offset = list?.inlineOffset ?? 0;
  // `auto`: a row's separator is its own bottom line, as UIKit's (the upper row of a boundary decides: below a glyph row it
  // starts at that row's text, even when the next row is plain); every other inset draws the line above the row.
  const isAuto = list?.separatorInset === 'auto';
  const showDivider =
    list?.hasDividers === true && index !== null && (isAuto || index > 0);
  const showGap = list != null && list.rowGaps && index !== null && index > 0;
  const strings = useStrings();
  const separator = useRowSeparator(
    showDivider,
    list?.separatorInset ?? 'full',
    list?.density ?? 'balanced',
    list?.separatorColor ?? 'auto',
  );
  // A toggle row: the platform Switch at the end; the row is one switch element to screen readers (activating it flips
  // it). iOS (Settings): only the switch flips it, the row body is inert; Android (Material): the whole row flips it.
  if (__DEV__ && toggle !== undefined) {
    const ignored = Object.entries({
      endContent,
      endValue,
      onClick: onClickProp,
      onPress,
      href,
      swipeActions,
      onLongPress,
      isFullSwipeAllowed,
      stateLabel,
    })
      .filter(([, value]) => value !== undefined)
      .map(([key]) => key);
    if (ignored.length > 0) {
      warnToggleOnce(ignored);
    }
  }
  // A toggle row is one switch element named here, so the content after the label (a Beta badge) joins its name right
  // after the label, as Item reads it in a pressable row.
  const hasLabelEnd =
    labelEndContent !== undefined &&
    labelEndContent !== null &&
    labelEndContent !== false;
  const toggleName =
    toggle !== undefined && hasLabelEnd
      ? composeLabel(strings, [
          label,
          spokenWords(labelEndContent) ?? undefined,
        ])
      : label;
  const toggleRow =
    toggle !== undefined ? (
      <View
        accessible
        accessibilityRole="switch"
        accessibilityLabel={toggleName}
        {...(typeof description === 'string'
          ? {accessibilityHint: description}
          : null)}
        accessibilityState={{checked: toggle.isOn, disabled: isDisabled}}
        accessibilityActions={[{name: 'activate'}]}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'activate' && !isDisabled) {
            toggle.onChange(!toggle.isOn);
          }
        }}
        {...activateTapProps(() => {
          if (!isDisabled) {
            toggle.onChange(!toggle.isOn);
          }
        })}>
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden>
          <Item
            label={label}
            {...(description !== undefined ? {description} : null)}
            {...(startContent !== undefined ? {startContent} : null)}
            {...(labelEndContent !== undefined ? {labelEndContent} : null)}
            endContent={
              <Switch
                label={label}
                value={toggle.isOn}
                onChange={toggle.onChange}
                isLabelHidden
                isDisabled={isDisabled}
              />
            }
            {...(isIOS() || isDisabled
              ? null
              : {onClick: () => toggle.onChange(!toggle.isOn)})}
            align={align}
            density={list?.density ?? 'balanced'}
            isDisabled={isDisabled}
            isSelected={isSelected}
            {...(labelWeight !== undefined ? {labelWeight} : null)}
            {...(tone !== undefined ? {tone} : null)}
          />
        </View>
      </View>
    ) : null;
  return (
    <View
      {...baseProps}
      style={[
        s.frame,
        showGap && s.rowGap,
        offset !== 0 && {marginHorizontal: -offset},
        baseProps.style,
      ]}>
      {isAuto ? null : separator.separator}
      {separator.wrap(
        <RowMinHeightContext.Provider value={list?.rowMinHeight ?? null}>
          <RowGroupContext.Provider value={list ? list.squareRows : inGroup}>
            {toggle !== undefined ? toggleRow : null}
            {toggle === undefined ? (
              <RowElementContext.Provider value>
                <Item
                  label={label}
                  {...(description !== undefined ? {description} : null)}
                  {...(startContent !== undefined ? {startContent} : null)}
                  {...(endContent !== undefined ? {endContent} : null)}
                  {...(labelEndContent !== undefined
                    ? {labelEndContent}
                    : null)}
                  {...(endValue !== undefined ? {endValue} : null)}
                  {...(onClick !== undefined ? {onClick} : null)}
                  {...(href !== undefined ? {href} : null)}
                  align={align}
                  density={list?.density ?? 'balanced'}
                  isDisabled={isDisabled}
                  isSelected={isSelected}
                  {...(swipeActions !== undefined ? {swipeActions} : null)}
                  {...(swipeBehavior !== undefined ? {swipeBehavior} : null)}
                  {...(onLongPress !== undefined ? {onLongPress} : null)}
                  {...(stateLabel !== undefined ? {stateLabel} : null)}
                  {...(labelWeight !== undefined ? {labelWeight} : null)}
                  {...(tone !== undefined ? {tone} : null)}
                  {...(isFullSwipeAllowed !== undefined
                    ? {isFullSwipeAllowed}
                    : null)}
                />
              </RowElementContext.Provider>
            ) : null}
          </RowGroupContext.Provider>
        </RowMinHeightContext.Provider>,
      )}
      {isAuto && index !== null ? (
        <BelowUnlessLast index={index}>{separator.separator}</BelowUnlessLast>
      ) : null}
    </View>
  );
}, sameProps) as React.MemoExoticComponent<
  (props: ListItemProps) => React.JSX.Element
> & {astryxPart: string};
ListItem.displayName = 'ListItem';
ListItem.astryxPart = 'ListItem';
