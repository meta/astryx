// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ExpandableText — text cut after a few lines with an inline "…more" that expands it in place, and "less" to cut it
 * again; entities can be pressable spans through the RichText addition.
 * @input children, maxLines, isExpanded, defaultIsExpanded, onExpandedChange, moreLabel, lessLabel, type, color,
 *   entities, onEntityPress, lead, isSelectable (RichText's, gap wave 3); id/isHidden
 * @output collapsed: the first `maxLines` lines, the last shortened to fit "… more"; expanded: the whole text and
 *   " less"; text that fits shows whole with no control. Expand/collapse actions and the expanded state on the paragraph.
 *   The control is one unbreakable unit (its spaces and the space after the ellipsis are no-break spaces), so "See more"
 *   never splits across lines; if the cut line still spills, a layout pass shortens it a few characters at a time
 *   until the control fits (no per-frame work).
 * @position feed post bodies, captions, comments, reviews, release notes
 * RN/system control: React Native `Text` with nested spans; an invisible measuring copy reports the line breaks
 *   (`onTextLayout`) at the frame's width. No system expandable label exists in React Native.
 * Composition: one paragraph element with the entity spans (role link) and the control span (role button) inside;
 *   screen readers also get expand/collapse actions on the paragraph.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {
  textPressProps,
  textRamp,
  usePressControl,
  useStrings,
} from '@astryxdesign/react-native';
import type {AccessibilityActionEvent, TextLayoutEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {
  parseEntities,
  truncateSegments,
  withLead,
  type TextSegment,
} from '../RichText/internal/entities';
import {EntitySpans} from '../RichText/internal/spans';
import {useRichTextStyles} from '../RichText/RichText.styles';
import type {ExpandableTextCoreProps} from './ExpandableText.contract';
import {useExpandableTextStyles} from './ExpandableText.styles';
import {useRecordedTextLayout} from '../internal/textLines';

export type ExpandableTextProps = ExpandableTextCoreProps & RNBaseProps;

const NO_ENTITIES: ReadonlyArray<'mention' | 'hashtag' | 'link'> = [];

/** U+00A0: the control's label and the space before it never break, so the control stays on one line, whole. */
export const NO_BREAK_SPACE = '\u00A0';

/** The control's label as one unbreakable unit ("See more" -> "See\u00A0more"). */
export function unbreakable(label: string): string {
  return label.replace(/ +/g, NO_BREAK_SPACE);
}

/**
 * The characters the cut line keeps free for the ellipsis, the space and the control: one per character (the estimate
 * the cut used before the phone sizing; it keeps the most words). The control is drawn semibold, a little wider than
 * the body characters it replaces, so when the drawn line still spills, the layout pass gives back a few characters at
 * a time (spillStep) until the control fits on the last line.
 */
export function reservedChars(ellipsis: string, control: string): number {
  return ellipsis.length + 1 + control.length + 1;
}

/**
 * Characters to give back after the drawn cut line spilled `spilled` characters past the limit (pure; exported for
 * tests). The control moves to the next line whole (it never breaks), so the spill is at least the unit of ellipsis,
 * space and control, yet only the few characters it was short by need to go: give back what spilled beyond that unit,
 * and at least one character, so each pass keeps every word that fits.
 */
export function spillStep(
  spilled: number,
  ellipsis: string,
  control: string,
): number {
  return Math.max(1, spilled - (ellipsis.length + 1 + control.length));
}

/** Drops trailing spaces from the last segment, so the ellipsis follows the last word. */
function trimEnd(segments: TextSegment[]): TextSegment[] {
  const last = segments[segments.length - 1];
  if (!last) {
    return segments;
  }
  const text = last.text.replace(/\s+$/, '');
  return [
    ...segments.slice(0, -1),
    {kind: last.kind, text, value: last.kind === 'text' ? text : last.value},
  ];
}

export function ExpandableText({
  children,
  maxLines = 3,
  isExpanded,
  defaultIsExpanded = false,
  onExpandedChange,
  moreLabel,
  lessLabel,
  type = 'body',
  color,
  entities = NO_ENTITIES,
  onEntityPress,
  lead,
  isSelectable = false,
  ...base
}: ExpandableTextProps): React.JSX.Element {
  const rich = useRichTextStyles();
  const s = useExpandableTextStyles();
  const strings = useStrings();
  const [own, setOwn] = React.useState(defaultIsExpanded);
  const expanded = isExpanded ?? own;
  const [lines, setLines] = React.useState<readonly string[] | null>(null);
  // The lead run is part of the words the lines are measured over (the measuring copy draws it too).
  const segments = React.useMemo(
    () => withLead(lead, parseEntities(children, entities)),
    [children, entities, lead],
  );
  const limit = Math.max(1, Math.round(maxLines));
  const more = moreLabel ?? strings.expandInline;
  const less = lessLabel ?? strings.collapseInline;
  const overflows = lines !== null && lines.length > limit;
  // Characters the drawn cut text gave back after it still spilled past `limit` lines (fonts differ from the estimate);
  // tied to the measured lines it was found for, so a new width or text starts again from the estimate.
  const [spill, setSpill] = React.useState<{
    lines: readonly string[] | null;
    chars: number;
  }>({lines: null, chars: 0});
  const extra = spill.lines === lines ? spill.chars : 0;

  const setExpanded = (next: boolean) => {
    if (isExpanded === undefined) {
      setOwn(next);
    }
    onExpandedChange?.(next);
  };

  let shown: readonly TextSegment[] = segments;
  // How far the kept characters of the last line fall short of the estimate: spaces the cut drops after its last word.
  let slack = 0;
  if (overflows && !expanded) {
    const kept = lines.slice(0, limit);
    const before = kept.slice(0, -1).join('').length;
    const last = kept[kept.length - 1] ?? '';
    // Leave room on the last line for the ellipsis, a space and the control (an estimate in characters), less what a
    // spilled layout already gave back.
    const estimate = Math.max(
      0,
      last.replace(/\s+$/, '').length -
        reservedChars(strings.truncationEllipsis, more) -
        extra,
    );
    // The cut ends on its last word (trailing spaces dropped), so a give-back always removes drawn characters.
    const room = last.slice(0, estimate).replace(/\s+$/, '').length;
    slack = estimate - room;
    shown = trimEnd(truncateSegments(segments, before + room));
  }

  const isCut = overflows && !expanded;
  const onShownLayout = isCut
    ? (event: TextLayoutEvent) => {
        const drawn = event.nativeEvent.lines;
        if (drawn.length <= limit) {
          return;
        }
        // The cut text plus "… See more" took more than `limit` lines: give back what it was short by and lay out again
        // (a layout-time pass that ends once the control fits, never per frame).
        const spilled = drawn
          .slice(limit)
          .reduce((sum, line) => sum + line.text.length, 0);
        // Counted from the drawn cut (the estimate less its dropped spaces), so every pass draws fewer characters.
        const step =
          slack + spillStep(spilled, strings.truncationEllipsis, more);
        setSpill(current => ({
          lines,
          chars: (current.lines === lines ? current.chars : 0) + step,
        }));
      }
    : undefined;

  // Under a host that keeps a floating control off pressable spans, the drawn lines are recorded too (internal/textLines).
  const onTextLayout = useRecordedTextLayout(onShownLayout);

  const tone =
    (color ?? (type === 'supporting' ? 'secondary' : 'primary')) === 'secondary'
      ? rich.secondary
      : rich.primary;
  const baseProps = baseTargetProps(base);
  return (
    <View {...baseProps} style={[s.root, baseProps.style]}>
      <RNText
        style={[rich.type[type], tone]}
        {...(isSelectable ? {selectable: true} : null)}
        {...textRamp(type)}
        {...(onTextLayout ? {onTextLayout} : null)}
        {...(overflows
          ? {
              accessibilityState: {expanded},
              accessibilityActions: [
                expanded
                  ? {name: 'collapse', label: strings.showLess}
                  : {name: 'expand', label: strings.showMore},
              ],
              onAccessibilityAction: (event: AccessibilityActionEvent) => {
                if (event.nativeEvent.actionName === 'expand') {
                  setExpanded(true);
                }
                if (event.nativeEvent.actionName === 'collapse') {
                  setExpanded(false);
                }
              },
            }
          : null)}>
        <EntitySpans
          segments={shown}
          onEntityPress={onEntityPress}
          isSelectable={isSelectable}
        />
        {isCut ? `${strings.truncationEllipsis}${NO_BREAK_SPACE}` : null}
        {overflows && expanded ? ' ' : null}
        {overflows ? (
          <ExpandControl
            style={s.control}
            label={expanded ? less : more}
            isSelectable={isSelectable}
            onPress={() => setExpanded(!expanded)}
          />
        ) : null}
      </RNText>
      <RNText
        style={[rich.type[type], s.measure]}
        {...textRamp(type)}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        onTextLayout={(event: TextLayoutEvent) => {
          const next = event.nativeEvent.lines.map(line => line.text);
          setLines(current =>
            current &&
            current.length === next.length &&
            current.every((line, index) => line === next[index])
              ? current
              : next,
          );
        }}>
        {lead ? <RNText style={rich.lead}>{lead}</RNText> : null}
        {lead ? ' ' : null}
        {children}
      </RNText>
    </View>
  );
}

const CONSUME_HOLD = () => undefined;

/** The More / Less control: a nested button Text whose press the shared controller decides (R1, R6). */
function ExpandControl({
  style,
  onPress,
  isSelectable,
  label,
}: {
  style: React.ComponentProps<typeof RNText>['style'];
  onPress: () => void;
  isSelectable: boolean;
  label: string;
}): React.JSX.Element {
  // In a selectable paragraph a hold is the system selection's: consume it so the release never toggles (R1, R2).
  const press = usePressControl(
    isSelectable ? {onPress, onLongPress: CONSUME_HOLD} : {onPress},
  );
  return (
    // One text node; screen readers hear the label with its plain spaces.
    <RNText
      accessibilityRole="button"
      accessibilityLabel={label}
      style={style}
      {...textPressProps(press)}>
      {unbreakable(label)}
    </RNText>
  );
}
