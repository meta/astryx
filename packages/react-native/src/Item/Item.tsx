// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Item — the row atom: marker, start content, label and description, end content (core Item). At large text (AX1 and
 *   up) end content made of words moves under the label and description (UIKit's cells at accessibility sizes).
 * @input label, description, marker, startContent, endContent, labelEndContent (right after the
 *   label, wrapping to the next line when the label fills the line; never cuts the label), align, density, labelLines,
 *   descriptionLines, layout,
 *   onClick, href, isHighlighted, isSelected, isDisabled, swipeActions, swipeBehavior, onLongPress and stateLabel
 *   (library additions, gap wave 2); id/isHidden
 * @output a row; with onClick or href a Pressable read as one element (button, or link with href) named by the label,
 *   description and the end content's words (a current value such as "Neutral"), with selected/disabled state, and
 *   reported through AccessibilityFocusTargetContext; otherwise a View whose parts read on their own, except in a List
 *   row (ListItem, ListRowFrame: RowElementContext), where it is one element too (named the same way; a control in a
 *   slot stays its own stop after the row's words, which its text column then carries), as a UIKit cell and an Android
 *   list row read: one screen-reader stop per row
 * @position in lists, menus, selector options, palettes and notification rows (List, DropdownMenu, Selector …)
 * RN/system control: React Native `Pressable` (interactive) or `View`. No system list-row view fits outside a native
 *   list, so swipe actions are drawn here unless the engine set runs them natively (a UI-thread
 *   swipe row driving Animated's native driver), else a JavaScript swipe (responder handlers + Animated; the row claims a horizontal
 *   drag in the bubble phase, a vertical one stays the scroller's; a gesture owner, so a navigator defers its drags,
 *   and it follows a drag a scrolling list took first). The href opens through LinkProvider after onClick.
 * Swipe actions: each enabled entry is also an accessibility action on the row's element (a row without onClick/href
 *   becomes one element for that, named like a pressable row); a press on a row resting open closes it.
 * Press: core's touch press model for rows (useRowPressFeedback): iOS a fill under the content after a 150 ms onset,
 *   a flash for a quick tap, a fade on release; in a RowGroup (divided/bleed List, an app's grouped card) the row is
 *   square so the fill is full-bleed, otherwise it keeps `radius.element`. Android the bounded ripple. A touch that
 *   travels past PRESS_SLOP is cancelled by the shared press controller and activates nothing at the lift, on both
 *   platforms (supersedes M1's isDrag check).
 * Density: core's compact/balanced/spacious, plus the library's `table` (ahead of core): an iOS cell, text at `space.s4`
 *   and at least MIN_TOUCH_TARGET tall, grown with the text size and uncapped.
 * Text inset: inside a row frame that insets its separator to the text (List separatorInset="text", ListRowFrame) the row
 *   reports where its words start (padding, leading slots and gaps; an ItemGlyph's side from the theme, others measured).
 * Long press: `onLongPress` goes to the library Pressable, so the shared press controller consumes
 *   the hold: after LONG_PRESS_MS it fires and the release activates nothing; a row with only onLongPress is
 *   one element too. Screen readers reach it as the standard `longpress` action (TalkBack's long click). `stateLabel` is spoken, never drawn: the element's accessibility value, or hidden words after the text.
 * Status marks: a StatusDot or Badge in a slot of a centred row stays centred on the label's first line at every text
 *   size (the row measures itself once a mark mounts and the mark shifts by a transform, so a
 *   chevron beside it stays centred); the slot gap (the density's token) separates it from the text.
 * Composition: slots in core order; the row's foreground reaches slot children through SurroundingText.
 *   align="first-line" centres slots on the first label line and moves the text down for a taller slot (onLayout).
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {Pressable} from '../platform/Pressable';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
  HostInstance,
  LayoutChangeEvent,
} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {
  composeLabel,
  noteActivation,
  useAccessibilityFocusTarget,
  useTargetAudit,
  spokenText,
} from '../internal/a11y';
import {spokenWords} from '../internal/spokenWords';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {isAndroid} from '../platform/constants';
import {isWordContent} from '../internal/slots/wordContent';
import {baseTargetProps} from '../internal/base';
import {useOpenURL} from '../internal/link';
import {SurroundingText} from '../internal/surroundingText';
import {useStrings} from '../i18n/strings';
import {
  joinAccessibilityValue,
  useExpandedAccessibility,
} from '../internal/expandedTrigger';
import {useContextMenuAccessibilityActions} from '../internal/contextMenuAction';
import {isAcceptedHref} from '../internal/href';
import {ItemLineMarkContext} from '../internal/itemLineMark';
import {
  useReportItemTextInset,
  useWantsItemTextInset,
} from '../internal/itemTextInset';
import {
  RowMinHeightContext,
  useIsInRowGroup,
  useRowMinHeight,
} from '../internal/rowGroup';
import {RowElementContext, useIsRowElement} from './internal/rowElement';
import {useHitSlop} from '../platform/hitTarget';
import {
  useCornerRadii,
  useRowPressFeedback,
} from '../platform/useRowPressFeedback';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {resolveBackGesture} from '../platform/dragOwner';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import type {ItemCoreProps} from './Item.contract';
import {useItemStyles} from './Item.styles';
import {isItemGlyph} from './itemGlyph';
import {
  ItemInlineInsetContext,
  ItemLabelStyleContext,
} from './internal/inlineInset';
import {
  ItemSwipeFrame,
  SWIPE_ROW_BACK_GESTURE_REVISION,
  useItemSwipe,
  type ItemSwipeController,
} from './internal/swipe';
import {AstryxPlatformInfo} from '../../platform/src/platformInfo/platformInfo';
import type {ItemSwipeAction} from './itemSwipe';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {useNativeSwipeRow} from '../platform/gestures/useNativeSwipeRow';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {pressHandler} from '../internal/pressProps';
import {withInspectRef} from '../platform/inspect/registry';

export type ItemProps = ItemCoreProps & RNBaseProps;

export function Item({
  label,
  description,
  marker,
  startContent,
  endContent,
  labelEndContent,
  endValue,
  align = 'center',
  density = 'balanced',
  labelLines,
  descriptionLines,
  layout = 'stacked',
  onClick: onClickProp,
  onPress,
  href,
  isHighlighted = false,
  isSelected = false,
  isDisabled = false,
  tone = 'default',
  swipeActions,
  swipeBehavior = 'reveal',
  backGesture,
  onLongPress,
  stateLabel,
  labelWeight,
  isFullSwipeAllowed = true,
  ...base
}: ItemProps): React.JSX.Element {
  useInspectable('Item', base);
  const onClick = pressHandler(onPress, onClickProp);
  const s = useItemStyles();
  const a = useAstryx();
  const stackAtLargeText = useStackAtLargeText();
  const strings = useStrings();
  const openURL = useOpenURL();
  const accepted = href !== undefined && isAcceptedHref(href);
  const isInteractive =
    onClick !== undefined || accepted || onLongPress !== undefined;
  const hasStateLabel = stateLabel !== undefined && stateLabel !== '';
  const isFirstLine = align === 'first-line';
  // core: swipe actions on a row with entries that is not disabled (a hidden row has nothing to swipe either).
  // An entry with a `menu` opens it (an AlertDialog actions list titled by the entry) instead of firing.
  const [menuEntry, setMenuEntry] = React.useState<ItemSwipeAction | null>(
    null,
  );
  const leadingSwipe = useMenuEntries(swipeActions?.leading, setMenuEntry);
  const trailingSwipe = useMenuEntries(swipeActions?.trailing, setMenuEntry);
  const hasSwipe =
    (leadingSwipe.length > 0 || trailingSwipe.length > 0) &&
    !isDisabled &&
    base.isHidden !== true;
  // The swipe runs natively when the engine set provides a native swipe row (platform/gestures), drawn otherwise. A row
  // that declares backGesture needs a native row that honours it (revision 2); an older binary's row would keep its own
  // rule, so the row is drawn there.
  const resolvedBackGesture = resolveBackGesture('Item', backGesture);
  const isNativeSwipe =
    useNativeSwipeRow() !== null &&
    (resolvedBackGesture === undefined ||
      AstryxPlatformInfo.hasComponentRevision(
        'AstryxSwipeRow',
        SWIPE_ROW_BACK_GESTURE_REVISION,
      ));
  React.useEffect(() => {
    if (__DEV__ && !isFullSwipeAllowed && swipeBehavior === 'commit') {
      console.warn(
        "Astryx: Item swipeBehavior 'commit' needs a full swipe; with isFullSwipeAllowed={false} the row reveals its entries instead.",
      );
    }
  }, [isFullSwipeAllowed, swipeBehavior]);
  const swipe = useItemSwipe({
    leading: leadingSwipe,
    trailing: trailingSwipe,
    behavior: isFullSwipeAllowed ? swipeBehavior : 'reveal',
    enabled: hasSwipe,
    isNative: isNativeSwipe,
    backGesture: resolvedBackGesture,
    isFullSwipeAllowed,
  });
  const isInline = layout === 'inline';
  // In a row group (a divided or bleed List, an app's grouped card) the row is square: the group owns the shape.
  const isSquare = useIsInRowGroup();
  const groupMinHeight = useRowMinHeight();
  // In a List row (ListItem, ListRowFrame) a static row is one screen-reader stop (below); elsewhere its parts read on their own.
  const isRowElement = useIsRowElement();
  const inlineInset = React.useContext(ItemInlineInsetContext);
  const labelStyle = React.useContext(ItemLabelStyleContext);

  // align="first-line": the tallest slot decides how far the text moves down to stay centred on it.
  const [slotHeights, setSlotHeights] = React.useState<Record<string, number>>(
    {},
  );
  // A row frame that insets its separator to the text (List separatorInset="text", ListRowFrame) needs the width of
  // each slot before the text; an ItemGlyph's is known from the theme, any other is measured.
  const wantsInset = useWantsItemTextInset();
  const [slotWidths, setSlotWidths] = React.useState<Record<string, number>>(
    {},
  );
  const measure =
    (slot: string, heights: boolean, widths: boolean) =>
    (event: LayoutChangeEvent) => {
      const {height, width} = event.nativeEvent.layout;
      if (heights) {
        setSlotHeights(current =>
          current[slot] === height ? current : {...current, [slot]: height},
        );
      }
      if (widths) {
        setSlotWidths(current =>
          current[slot] === width ? current : {...current, [slot]: width},
        );
      }
    };
  const line =
    typeof s.firstLineSlot.minHeight === 'number'
      ? s.firstLineSlot.minHeight
      : 0;
  const tallest = Math.max(0, ...Object.values(slotHeights));
  const textOffset = isFirstLine ? Math.max(0, (tallest - line) / 2) : 0;

  // Status marks (StatusDot, Badge) in a centred slot stay on the label's first line (internal/itemLineMark): once one
  // registers, the row measures its height and its text's top, and hands the marks the lift.
  const [marks, setMarks] = React.useState(0);
  const registerMark = React.useCallback(() => {
    setMarks(count => count + 1);
    return () => setMarks(count => count - 1);
  }, []);
  const [rowHeight, setRowHeight] = React.useState<number | null>(null);
  const [textTop, setTextTop] = React.useState<number | null>(null);
  const measuresMarks = marks > 0 && align === 'center';
  const onRowLayout = measuresMarks
    ? (event: LayoutChangeEvent) =>
        setRowHeight(event.nativeEvent.layout.height)
    : undefined;
  const onTextLayout = measuresMarks
    ? (event: LayoutChangeEvent) => setTextTop(event.nativeEvent.layout.y)
    : undefined;
  const lift =
    measuresMarks && rowHeight !== null && textTop !== null
      ? Math.round((textTop + line / 2 - rowHeight / 2) * 2) / 2
      : 0;
  const lineMark = React.useMemo(
    () => ({lift, register: registerMark}),
    [lift, registerMark],
  );

  // Where the words start, from the row's leading edge: the inline padding, then each leading slot and the gap after it.
  const densityFrame = s.density[density];
  const slotGap = Number(densityFrame.gap ?? 0);
  let textInset = Number(
    inlineInset?.paddingHorizontal ?? densityFrame.paddingHorizontal ?? 0,
  );
  for (const [name, content] of [
    ['marker', marker],
    ['start', startContent],
  ] as const) {
    if (!hasContent(content)) {
      continue;
    }
    textInset +=
      (isItemGlyph(content)
        ? Number(s.glyph.width ?? 0)
        : (slotWidths[name] ?? 0)) + slotGap;
  }
  useReportItemTextInset(textInset);

  const words = isDisabled
    ? s.disabledWords
    : tone === 'destructive'
      ? s.destructiveWords
      : null;
  const slot = (name: string, content: React.ReactNode) => {
    if (!hasContent(content)) {
      return null;
    }
    const widths =
      wantsInset &&
      (name === 'marker' || name === 'start') &&
      !isItemGlyph(content);
    return (
      <View
        key={name}
        style={[
          s.slot,
          name === 'end' && hasEndValue && !stacksValue && s.slotShrink,
          isFirstLine && s.firstLineSlot,
        ]}
        {...(isFirstLine || widths
          ? {onLayout: measure(name, isFirstLine, widths)}
          : null)}
        {...(rowHidesSlots ? HIDDEN_FROM_ACCESSIBILITY : null)}>
        {/* tone="destructive": the leading slot (marker, start) takes the label's red; trailing content stays as drawn. */}
        {tone === 'destructive' &&
        !isDisabled &&
        (name === 'marker' || name === 'start') ? (
          <SurroundingText
            color={s.destructiveWords.color as `#${string}`}
            textStyle={s.label}>
            {content}
          </SurroundingText>
        ) : (
          content
        )}
      </View>
    );
  };
  const lines = (count: number | undefined) =>
    isInline
      ? {numberOfLines: 1, ellipsizeMode: 'tail' as const}
      : count !== undefined && count > 0
        ? {numberOfLines: count, ellipsizeMode: 'tail' as const}
        : null;
  const hasDescription =
    description !== undefined &&
    description !== null &&
    description !== '' &&
    description !== false;
  const descriptionWords =
    typeof description === 'string' || typeof description === 'number'
      ? String(description)
      : hasDescription
        ? (spokenWords(description) ?? undefined)
        : undefined;
  // The content after the label (an inline Beta badge) reads right after the label, as it is drawn.
  const hasLabelEnd = hasContent(labelEndContent);
  // Large text (AX1 and up): end content made of words moves under the label (see below); computed here because a
  // static row's reading (next) depends on it.
  const stacksEnd = stackAtLargeText && !isInline && isWordContent(endContent);
  // A static List row (no press, link, hold or swipe; RowElementContext from ListItem or ListRowFrame) reads as ONE element
  // too, as a UIKit cell and an Android list row do: one
  // screen-reader stop with the label, the content after it, the description and the end value and words (`row`). End or
  // start content that holds a control (a Switch, a Button) stays its own stop after the row's words: then the text column
  // is the element (`text`). Words that hold a control themselves (a node description or label-end content with a press)
  // keep today's reading, every part its own stop (`parts`). Being one focusable element also keeps a row's words out of
  // an Android container's computed description (a List's `list` role reads its non-focusable descendants otherwise).
  const staticReading =
    isInteractive || swipe.accessibility || !isRowElement
      ? 'parts'
      : staticRowReading(
          description,
          hasDescription,
          labelEndContent,
          hasLabelEnd,
          [marker, startContent, endContent],
          stacksEnd,
        );
  const readsAsOne =
    isInteractive || Boolean(swipe.accessibility) || staticReading !== 'parts';
  // Android: a focusable part inside the row's element (a Badge) would be a TalkBack stop of its own, so a one-element
  // row hides its slots (their words are in its name). iOS: an accessible element already hides its children from
  // VoiceOver, and hiding them as well exposed an ItemGlyph's letter as its own element (iOS 26.2 AX dump), so no.
  const rowHidesSlots = staticReading === 'row' && isAndroid();
  // A row read as one element: its end content's words (a current value, a status word) join its name after the
  // description (A §4.3 slot order); end content that holds a control or no words adds nothing.
  const endWords =
    isInteractive || swipe.accessibility || staticReading === 'row'
      ? (spokenWords(endContent) ?? undefined)
      : undefined;
  const labelEndWords =
    hasLabelEnd && readsAsOne
      ? (spokenWords(labelEndContent) ?? undefined)
      : undefined;
  // Large text (AX1 and up): end content that is words (a library Text, Badge or Timestamp, plain words, a group of
  // those such as a time over an unread badge) or a labelled Button moves under the label and description, as UIKit's
  // list cells put their secondary content under the primary at accessibility sizes, instead of squeezing the label
  // until it breaks mid-word ("Weeken|d trip"). A compact control or mark (a switch, a checkbox, an icon, a chevron, a
  // status dot) stays at the end.
  // endValue (UIKit's value cell): beside the end content, or under the label at large text (the accessory stays at the end).
  const hasEndValue = endValue !== undefined && endValue !== '';
  const stacksValue = hasEndValue && stackAtLargeText && !isInline;
  // A static row read by its text column: the value is in that element's name, so its drawn words in the end slot are no
  // stop of their own.
  const valueInName = staticReading === 'text' && !stacksValue;
  const valueText = hasEndValue ? (
    <RNText
      style={[
        s.endValue,
        isDisabled && s.disabledWords,
        stacksValue ? s.stackedEnd : s.endValueShrink,
      ]}
      {...textRamp('body')}
      {...(valueInName ? HIDDEN_FROM_ACCESSIBILITY : null)}>
      {endValue}
    </RNText>
  ) : null;
  const endSlotContent =
    hasEndValue && !stacksValue ? (
      hasContent(endContent) && !stacksEnd ? (
        <View style={s.endRow}>
          {valueText}
          {endContent}
        </View>
      ) : (
        valueText
      )
    ) : stacksEnd ? null : (
      endContent
    );
  const labelText = (
    <RNText
      style={[
        s.label,
        labelStyle,
        labelWeight !== undefined && s.labelWeight[labelWeight],
        isInline && s.inlineLabel,
        hasLabelEnd && !isInline && s.labelInRow,
        words,
      ]}
      {...textRamp('body')}
      {...lines(labelLines)}
      {...(stackAtLargeText ? LARGE_TEXT_BREAKS : null)}
      {...(label.includes('\u00AD')
        ? {accessibilityLabel: spokenText(label)}
        : null)}>
      {label}
    </RNText>
  );
  // Beside the label it is no first-line mark of the row: no lift (internal/itemLineMark). In a row read as one element
  // its words are in the row's name, so it is no stop of its own.
  const labelEndInName = labelEndWords !== undefined;
  const labelEnd = hasLabelEnd ? (
    <ItemLineMarkContext.Provider value={null}>
      <View
        style={s.labelEnd}
        {...(labelEndInName ? HIDDEN_FROM_ACCESSIBILITY : null)}>
        {labelEndContent}
      </View>
    </ItemLineMarkContext.Provider>
  ) : null;
  // A static row read by its text column (`text`): that element's name (the end content stays its own stop).
  const textName =
    staticReading === 'text'
      ? composeLabel(strings, [
          label,
          labelEndWords,
          descriptionWords,
          hasEndValue ? endValue : undefined,
        ])
      : '';
  const row = (
    <SurroundingText
      color={
        (isDisabled ? s.disabledWords : s.label).color ??
        a.tokens.color.textPrimary
      }
      textStyle={s.label}>
      <ItemLineMarkContext.Provider value={lineMark}>
        {/* The group's row floor and row reading are this row's alone: an Item drawn inside the row's content gets neither. */}
        <RowElementContext.Provider value={false}>
          <RowMinHeightContext.Provider value={null}>
            {slot('marker', marker)}
            {slot('start', startContent)}
            {/* A static row read as one element (`row`): its words are in the row's name, so the text column is hidden on both
          platforms and no text under the row is an accessibility element of its own (otherwise an iOS AX tree lists the title or
          the subtitle as a child of the merged row). */}
            <View
              style={[
                s.text,
                isInline && s.inline,
                textOffset > 0 && {paddingTop: textOffset},
              ]}
              onLayout={onTextLayout}
              {...(staticReading === 'text'
                ? staticElementProps(
                    textName,
                    isSelected,
                    isDisabled,
                    hasStateLabel ? stateLabel : undefined,
                  )
                : staticReading === 'row'
                  ? HIDDEN_FROM_ACCESSIBILITY
                  : null)}>
              {hasLabelEnd && !isInline ? (
                <View style={s.labelRow}>
                  {labelText}
                  {labelEnd}
                </View>
              ) : (
                <>
                  {labelText}
                  {hasLabelEnd ? labelEnd : null}
                </>
              )}
              {hasDescription &&
              descriptionWords !== undefined &&
              (typeof description === 'string' ||
                typeof description === 'number') ? (
                <RNText
                  style={[
                    s.description,
                    isInline && s.inlineDescription,
                    isDisabled && s.disabledWords,
                  ]}
                  {...textRamp('supporting')}
                  {...lines(descriptionLines)}>
                  {description}
                </RNText>
              ) : hasDescription ? (
                // A node description (detail lines, an accent status): drawn as given under the label, in the supporting words.
                <SurroundingText
                  color={
                    (isDisabled ? s.disabledWords : s.description).color ??
                    a.tokens.color.textSecondary
                  }
                  textStyle={s.description}>
                  <View style={s.descriptionNode}>{description}</View>
                </SurroundingText>
              ) : null}
              {stacksValue ? valueText : null}
              {stacksEnd ? (
                // Under the words it is no first-line mark: no lift to the label's first line.
                <ItemLineMarkContext.Provider value={null}>
                  <View
                    style={s.stackedEnd}
                    {...(rowHidesSlots ? HIDDEN_FROM_ACCESSIBILITY : null)}>
                    {endContent}
                  </View>
                </ItemLineMarkContext.Provider>
              ) : null}
              {hasStateLabel && !readsAsOne ? (
                <VisuallyHidden>{stateLabel}</VisuallyHidden>
              ) : null}
            </View>
            {slot('end', endSlotContent)}
          </RowMinHeightContext.Provider>
        </RowElementContext.Provider>
      </ItemLineMarkContext.Provider>
    </SurroundingText>
  );
  const frame = [
    s.root,
    isSquare && s.square,
    s.density[density],
    groupMinHeight !== null && {
      minHeight: Math.max(groupMinHeight, a.scaled(groupMinHeight)),
    },
    inlineInset,
    s.align[align],
    isSelected && s.selected,
    isHighlighted && s.highlighted,
  ];
  const baseProps = baseTargetProps(base);

  const name = composeLabel(strings, [
    label,
    labelEndWords,
    descriptionWords,
    readsAsOne && hasEndValue ? endValue : undefined,
    endWords,
  ]);
  const swipeAccessibility = swipe.accessibility;
  const element = !isInteractive ? (
    swipeAccessibility ? (
      // One element, so the swipe verbs have an element to hang on as accessibility actions.
      <View
        accessible
        accessibilityLabel={name}
        accessibilityState={{selected: isSelected}}
        {...(hasStateLabel ? {accessibilityValue: {text: stateLabel}} : null)}
        accessibilityActions={swipeAccessibility.actions}
        onAccessibilityAction={(event: AccessibilityActionEvent) =>
          swipeAccessibility.perform(event.nativeEvent.actionName)
        }
        {...baseProps}
        onLayout={onRowLayout}
        style={[...frame, baseProps.style]}>
        {row}
      </View>
    ) : staticReading === 'row' ? (
      <View
        {...staticElementProps(
          name,
          isSelected,
          isDisabled,
          hasStateLabel ? stateLabel : undefined,
        )}
        {...baseProps}
        onLayout={onRowLayout}
        style={[...frame, baseProps.style]}>
        {row}
      </View>
    ) : (
      <View
        accessible={false}
        {...baseProps}
        onLayout={onRowLayout}
        style={[...frame, baseProps.style]}>
        {row}
      </View>
    )
  ) : (
    <PressableItem
      label={name}
      role={accepted && !isDisabled ? 'link' : 'button'}
      isSelected={isSelected}
      isDisabled={isDisabled}
      stateLabel={hasStateLabel ? stateLabel : undefined}
      onLongPress={
        onLongPress !== undefined && !isDisabled ? onLongPress : undefined
      }
      onPress={() => {
        if (isDisabled) {
          return false;
        }
        // A row resting open (or held out) closes on a press instead of activating, as a platform list row does.
        if (swipe.enabled && swipe.isOpen()) {
          swipe.close();
          return false;
        }
        onClick?.();
        if (accepted) {
          openURL(href);
        }
        return true;
      }}
      swipe={swipe.enabled ? swipe : null}
      baseProps={baseProps}
      frame={frame}
      onLayout={onRowLayout}>
      {row}
    </PressableItem>
  );
  if (!hasSwipe) {
    return element;
  }
  const menu = menuEntry?.menu;
  return (
    <>
      <ItemSwipeFrame
        controller={swipe}
        isSquare={isSquare}
        {...(base.id !== undefined ? {testID: `${base.id}-swipe`} : null)}>
        {element}
      </ItemSwipeFrame>
      {menu !== undefined ? (
        <AlertDialog
          isOpen
          onOpenChange={isOpen => (isOpen ? undefined : setMenuEntry(null))}
          {...(menuEntry !== null ? {title: menuEntry.label} : null)}
          actions={menu.map(item => ({
            label: item.label,
            onClick: item.onActivate,
            ...(item.variant === 'destructive'
              ? {variant: 'destructive' as const}
              : null),
          }))}
          {...(base.id !== undefined ? {id: `${base.id}-swipe-menu`} : null)}
        />
      ) : null}
    </>
  );
}

/**
 * A library component that is not a collection row: the development slot checks name it when it stands where a row part
 * belongs. A separate marker from `astryxPart`, which other components read for behaviour (ContextMenu's trigger).
 */
Item.astryxComponent = 'Item';

type StaticRowReading = 'row' | 'text' | 'parts';

/** Words an owner composes into a name: '' for none, null for a control, undefined for words it cannot read (a Timestamp). */
function slotWords(content: React.ReactNode): string | null | undefined {
  if (!hasContent(content)) {
    return '';
  }
  const words = spokenWords(content);
  if (words === null) {
    return null;
  }
  return words.trim() === '' && isWordContent(content) ? undefined : words;
}

/**
 * How a static row (no press, link, hold or swipe) reads to a screen reader: `row` — one element named by its words
 * (label, label-end content, description, end value, end words); `text` — its text column is one element and the slots
 * keep their own reading (a slot holds a control, leading words, or words the name cannot read); `parts` — every part
 * on its own (the description or label-end content holds a control, or a control stacked under the words at large text).
 */
function staticRowReading(
  description: React.ReactNode,
  hasDescription: boolean,
  labelEndContent: React.ReactNode,
  hasLabelEnd: boolean,
  [marker, start, end]: readonly [
    React.ReactNode,
    React.ReactNode,
    React.ReactNode,
  ],
  stacksEnd: boolean,
): StaticRowReading {
  if (
    hasDescription &&
    typeof description !== 'string' &&
    typeof description !== 'number' &&
    slotWords(description) == null
  ) {
    return 'parts';
  }
  if (hasLabelEnd && slotWords(labelEndContent) == null) {
    return 'parts';
  }
  const endWords = slotWords(end);
  // Leading slots join the name only when they have no words (a glyph, an icon), as a pressable row's name skips them.
  const leadingQuiet = [marker, start].every(
    content => slotWords(content) === '',
  );
  if (leadingQuiet && endWords !== null && endWords !== undefined) {
    return 'row';
  }
  // The end content moved under the words at large text sits inside the text column: keep every part's own reading.
  return stacksEnd ? 'parts' : 'text';
}

/** One static element (a row or its text column): named, with its selected/disabled state and state label. */
function staticElementProps(
  name: string,
  isSelected: boolean,
  isDisabled: boolean,
  stateLabel: string | undefined,
) {
  return {
    accessible: true,
    accessibilityLabel: name,
    accessibilityState: {
      selected: isSelected,
      ...(isDisabled ? {disabled: true} : null),
    },
    ...(stateLabel !== undefined
      ? {accessibilityValue: {text: stateLabel}}
      : null),
  } as const;
}

/** Large text: a word too long for the line hyphenates on Android (iOS has no hyphenation for React Native text). */
const LARGE_TEXT_BREAKS = {android_hyphenationFrequency: 'normal'} as const;
/** A part whose words the row's own name already carries. */
const HIDDEN_FROM_ACCESSIBILITY = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;
const NO_ACTIONS: ReadonlyArray<never> = [];
const hasContent = (content: React.ReactNode) =>
  content !== undefined && content !== null && content !== false;
/** The activation a pressable row keeps beside its swipe verbs when it carries accessibility actions. */
const ACTIVATE: AccessibilityActionInfo = {name: 'activate'};
/** React Native's standard long-press action (TalkBack's long click; a VoiceOver custom action read by its label —
 *  iOS speaks the bare name otherwise — so the row gives it `strings.holdAction`). */
const LONG_PRESS: AccessibilityActionInfo = {name: 'longpress'};

interface PressableItemProps {
  label: string;
  role: 'link' | 'button';
  isSelected: boolean;
  isDisabled: boolean;
  /** Spoken after the name as the element's value (library addition). */
  stateLabel: string | undefined;
  /** The hold handler (library addition); the shared press controller consumes the hold. */
  onLongPress: (() => void) | undefined;
  /** Runs the press; true when the row activated (false when it only closed an open swipe row). */
  onPress: () => boolean;
  swipe: ItemSwipeController | null;
  baseProps: ReturnType<typeof baseTargetProps>;
  frame: React.ComponentProps<typeof View>['style'][];
  /** The row's height, for status marks on the first line (only while one is mounted). */
  onLayout: ((event: LayoutChangeEvent) => void) | undefined;
  children: React.ReactNode;
}

/**
 * The interactive row: one element, padded to the hit floor, audited, with the row press model (useRowPressFeedback):
 * iOS a delayed full-bleed fill under the content that fades on release, in the row's own corners (none when square);
 * Android the bounded ripple.
 */
function PressableItem({
  label,
  role,
  isSelected,
  isDisabled,
  stateLabel,
  onLongPress,
  onPress,
  swipe,
  baseProps,
  frame,
  onLayout,
  children,
}: PressableItemProps): React.JSX.Element {
  const strings = useStrings();
  const s = useItemStyles();
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {component: 'Item', ...(hitSlop ? {hitSlop} : null)});
  // An owner that moves or returns screen-reader focus here (a sheet's opener, a pushed page's row) learns the view.
  useAccessibilityFocusTarget(ref);
  const feedback = useRowPressFeedback({isDisabled});
  const corners = useCornerRadii([...frame, baseProps.style]);
  const [isFocused, setFocused] = React.useState(false);
  // As a DropdownMenu's custom trigger the row says the menu's open state and the menu word as its hint.
  const expanded = useExpandedAccessibility(undefined, strings);
  const accessibilityValue = joinAccessibilityValue(
    stateLabel !== undefined ? {text: stateLabel} : undefined,
    expanded.accessibilityValue,
  );
  const swipeAccessibility = swipe?.accessibility ?? null;
  const hold = onLongPress
    ? () => {
        noteActivation(ref.current);
        onLongPress();
      }
    : undefined;
  // With swipe verbs or a long press as accessibility actions the row names its activation too, so double-tap still
  // presses it.
  const ownActions =
    swipeAccessibility || hold
      ? {
          accessibilityActions: [
            ACTIVATE,
            ...(hold ? [{...LONG_PRESS, label: strings.holdAction}] : []),
            ...(swipeAccessibility?.actions ?? []),
          ],
          onAccessibilityAction: (event: AccessibilityActionEvent) => {
            const action = event.nativeEvent.actionName;
            if (action === 'activate') {
              noteActivation(ref.current);
              onPress();
            } else if (action === LONG_PRESS.name) {
              hold?.();
            } else {
              swipeAccessibility?.perform(action);
            }
          },
        }
      : null;
  // Inside a ContextMenu an interactive row carries its "Show menu" action (chained after its own).
  const menuActions = useContextMenuAccessibilityActions({
    ...(ownActions ?? {}),
    onActivate: () => {
      noteActivation(ref.current);
      onPress();
    },
  });
  const actions =
    menuActions.accessibilityActions !== undefined
      ? {
          accessibilityActions: menuActions.accessibilityActions,
          onAccessibilityAction: menuActions.onAccessibilityAction,
          ...(menuActions.onAccessibilityTap !== undefined
            ? {onAccessibilityTap: menuActions.onAccessibilityTap}
            : null),
        }
      : null;
  return (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={() => {
        noteActivation(ref.current);
        if (onPress()) {
          feedback.release();
        } else {
          feedback.cancel();
        }
      }}
      {...(hold ? {onLongPress: hold} : null)}
      onLayout={onLayout}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled ? {disabled: true} : feedback.pressableProps)}
      accessible
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{
        selected: isSelected,
        disabled: isDisabled,
        ...expanded.accessibilityState,
      }}
      {...(accessibilityValue !== undefined ? {accessibilityValue} : null)}
      {...(expanded.hint !== undefined
        ? {accessibilityHint: expanded.hint}
        : null)}
      {...actions}
      style={[...frame, isFocused && s.focusRing, baseProps.style]}>
      {state => (
        <>
          {isDisabled ? null : feedback.layer(state, corners)}
          {menuActions.provider(expanded.hide(children))}
        </>
      )}
    </Pressable>
  );
}

/** Swipe entries with a `menu` rewired to open it (setMenuEntry) instead of firing; others unchanged. */
function useMenuEntries(
  entries: ReadonlyArray<ItemSwipeAction> | undefined,
  setMenuEntry: (entry: ItemSwipeAction) => void,
): ReadonlyArray<ItemSwipeAction> {
  return React.useMemo(() => {
    if (entries === undefined) {
      return NO_ACTIONS;
    }
    if (
      !entries.some(entry => entry.menu !== undefined && entry.menu.length > 0)
    ) {
      return entries;
    }
    return entries.map(entry =>
      entry.menu !== undefined && entry.menu.length > 0
        ? {...entry, hasRemoval: false, onActivate: () => setMenuEntry(entry)}
        : entry,
    );
  }, [entries, setMenuEntry]);
}
