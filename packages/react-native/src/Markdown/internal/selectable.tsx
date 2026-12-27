// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/selectable.tsx
 * @input The parsed Markdown blocks of a selectable document (`isSelectable`) and the platform’s selectable text view
 *   (platform/text/selectableText: one native text view across blocks)
 * @output Runs of prose blocks (headings, paragraphs, list items, raw HTML as words) composed into one
 *   SelectableTextView each, so a selection crosses paragraph, heading and list-item boundaries and copies as one text;
 *   the blocks that are not prose (code, tables, dividers, block images, task lists) stay library components and end a
 *   run; a blockquote keeps its frame with its own runs inside.
 * @position Private to Markdown; used only when the engine is present (otherwise each prose Text is `selectable`,
 *   a block at a time). Styles are the Markdown/Heading/Code tables resolved to concrete runs (the native view draws
 *   them with React Native's own font resolution); a link run opens through `useOpenURL` like a link span.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {
  LayoutChangeEvent,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native';
import {Blockquote} from '../../Blockquote/Blockquote';
import {useCodeStyles} from '../../Code/Code.styles';
import {useHeadingStyles} from '../../Heading/Heading.styles';
import {isAcceptedHref} from '../../internal/href';
import {useOpenURL} from '../../internal/link';
import {useSurroundingText} from '../../internal/surroundingText';
import {
  ASTRYX_PERFORMANCE_METRICS,
  beginMeasure,
  endMeasure,
} from '../../platform/performance/marks';
import type {PendingMeasure} from '../../platform/performance/marks';
import type {
  NativeSelectableText,
  SelectableTextBlock,
  SelectableTextRun,
} from '../../platform/text/selectableText';
import {
  DYNAMIC_TYPE_RAMP,
  typeStyleKey,
  type HeadingLevel,
} from '../../theme/typography';
import {BULLETS, useMarkdownStyles} from '../Markdown.styles';
import type {InlineNode} from './inline';
import type {BlockNode} from './parse';
import {
  Block,
  headingLevel,
  isImageParagraph,
  MarkdownRenderContext,
} from './render';
import {BlockTargetContext, blockTargetRef} from './targets';
import {WindowGroupContext} from './windowed';

type Styles = ReturnType<typeof useMarkdownStyles>;

/** The resolved styles one document draws with. */
export interface SelectableStyles {
  readonly paragraph: TextStyle;
  readonly heading: (level: HeadingLevel) => TextStyle;
  readonly marker: TextStyle;
  readonly strong: TextStyle;
  readonly emphasis: TextStyle;
  readonly delete: TextStyle;
  readonly link: TextStyle;
  readonly code: TextStyle;
  /** Space between blocks, list items (tight, loose) and the list marker column (dp). */
  readonly blockGap: number;
  readonly itemGap: number;
  readonly looseItemGap: number;
  readonly markerColumn: number;
}

/** A style as one object (never null). */
const flat = (style: Parameters<typeof StyleSheet.flatten>[0]): TextStyle =>
  (StyleSheet.flatten(style) as TextStyle | null | undefined) ?? {};

const numberOf = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

/** A list whose items hold only paragraphs and lists like it (no task boxes) is prose. */
function isProseList(node: Extract<BlockNode, {type: 'list'}>): boolean {
  return node.items.every(
    item =>
      item.checked === null &&
      item.children.every(
        child =>
          (child.type === 'paragraph' && !isImageParagraph(child)) ||
          (child.type === 'list' && isProseList(child)),
      ),
  );
}

/** A block that can join a selectable run. */
export function isSelectableProse(node: BlockNode): boolean {
  switch (node.type) {
    case 'heading':
    case 'html':
      return true;
    case 'paragraph':
      return !isImageParagraph(node);
    case 'list':
      return isProseList(node);
    default:
      return false;
  }
}

function runFrom(
  text: string,
  style: TextStyle,
  extra?: Partial<SelectableTextRun>,
): SelectableTextRun {
  const run: {-readonly [K in keyof SelectableTextRun]: SelectableTextRun[K]} =
    {text};
  if (typeof style.fontFamily === 'string') {
    run.fontFamily = style.fontFamily;
  }
  if (typeof style.fontSize === 'number') {
    run.fontSize = style.fontSize;
  }
  if (style.fontWeight !== undefined) {
    run.fontWeight = String(style.fontWeight);
  }
  if (style.fontStyle === 'italic' || style.fontStyle === 'normal') {
    run.fontStyle = style.fontStyle;
  }
  if (typeof style.color === 'string' || typeof style.color === 'number') {
    run.color = style.color;
  }
  if (
    typeof style.backgroundColor === 'string' ||
    typeof style.backgroundColor === 'number'
  ) {
    run.backgroundColor = style.backgroundColor;
  }
  if (style.textDecorationLine !== undefined) {
    run.textDecorationLine = style.textDecorationLine;
  }
  if (typeof style.letterSpacing === 'number') {
    run.letterSpacing = style.letterSpacing;
  }
  return {...run, ...extra};
}

/** Inline nodes as runs on `base` (the same marks as render.tsx's Spans). */
export function inlineRuns(
  nodes: readonly InlineNode[],
  base: TextStyle,
  styles: SelectableStyles,
  href?: string,
): SelectableTextRun[] {
  const out: SelectableTextRun[] = [];
  const add = (text: string, style: TextStyle) => {
    if (text !== '') {
      out.push(runFrom(text, style, href === undefined ? undefined : {href}));
    }
  };
  for (const node of nodes) {
    switch (node.type) {
      case 'text':
        add(node.value, base);
        break;
      case 'softbreak':
        add(' ', base);
        break;
      case 'break':
        add('\n', base);
        break;
      case 'strong':
      case 'emphasis':
      case 'delete':
        out.push(
          ...inlineRuns(
            node.children,
            flat([base, styles[node.type]]),
            styles,
            href,
          ),
        );
        break;
      case 'code':
        // Code color="inherit": the code face and fill, the surrounding colour.
        add(
          node.value,
          flat([
            styles.code,
            base.color !== undefined ? {color: base.color} : null,
          ]),
        );
        break;
      case 'link':
        out.push(
          ...inlineRuns(
            node.children,
            isAcceptedHref(node.href) ? flat([base, styles.link]) : base,
            styles,
            isAcceptedHref(node.href) ? node.href : href,
          ),
        );
        break;
      case 'image':
        add(node.alt, base);
        break;
      default:
        break;
    }
  }
  return out;
}

function lineHeightOf(style: TextStyle): {lineHeight?: number} {
  return typeof style.lineHeight === 'number'
    ? {lineHeight: style.lineHeight}
    : {};
}

/**
 * Prose blocks as selectable blocks. `gapAfter` is the space after the last one (the container's next sibling);
 * list items are spaced by the list's own gap.
 */
export function selectableBlocks(
  nodes: readonly BlockNode[],
  styles: SelectableStyles,
  options: {
    headingLevelStart: HeadingLevel;
    gapAfter: number;
    listLevel?: number;
    indent?: number;
  },
): SelectableTextBlock[] {
  const out: SelectableTextBlock[] = [];
  const indent = options.indent ?? 0;
  const bodyRamp = DYNAMIC_TYPE_RAMP.body;
  nodes.forEach((node, index) => {
    const gap = index === nodes.length - 1 ? options.gapAfter : styles.blockGap;
    switch (node.type) {
      case 'heading': {
        const level = headingLevel(node.depth, options.headingLevelStart);
        const style = styles.heading(level);
        out.push({
          role: 'heading',
          level,
          runs: inlineRuns(node.children, style, styles),
          ...lineHeightOf(style),
          spacingAfter: gap,
          indent,
          dynamicTypeRamp: DYNAMIC_TYPE_RAMP[typeStyleKey({heading: level})],
        });
        break;
      }
      case 'paragraph':
        out.push({
          role: 'paragraph',
          runs: inlineRuns(node.children, styles.paragraph, styles),
          ...lineHeightOf(styles.paragraph),
          spacingAfter: gap,
          indent,
          dynamicTypeRamp: bodyRamp,
        });
        break;
      case 'html':
        out.push({
          role: 'paragraph',
          runs: [runFrom(node.value, styles.paragraph)],
          ...lineHeightOf(styles.paragraph),
          spacingAfter: gap,
          indent,
          dynamicTypeRamp: bodyRamp,
        });
        break;
      case 'list': {
        const level = options.listLevel ?? 0;
        const itemGap = node.isTight ? styles.itemGap : styles.looseItemGap;
        node.items.forEach((item, itemIndex) => {
          const lastItem = itemIndex === node.items.length - 1;
          const marker = node.ordered
            ? `${node.start + itemIndex}${node.delimiter ?? '.'}`
            : (BULLETS[level % BULLETS.length] as string);
          item.children.forEach((child, childIndex) => {
            const lastChild = childIndex === item.children.length - 1;
            const after = lastChild
              ? lastItem
                ? gap
                : itemGap
              : styles.blockGap;
            if (child.type === 'list') {
              out.push(
                ...selectableBlocks([child], styles, {
                  headingLevelStart: options.headingLevelStart,
                  gapAfter: after,
                  listLevel: level + 1,
                  indent: indent + styles.markerColumn,
                }),
              );
              return;
            }
            if (child.type !== 'paragraph') {
              return;
            }
            const runs = inlineRuns(child.children, styles.paragraph, styles);
            const words = runs.map(run => run.text).join('');
            const isFirst = childIndex === 0;
            out.push({
              role: 'listItem',
              level,
              runs: isFirst
                ? [
                    runFrom(`${marker} `, styles.marker, {isMarker: true}),
                    ...runs,
                  ]
                : runs,
              ...lineHeightOf(styles.paragraph),
              spacingAfter: after,
              // A first paragraph starts at the marker; a later one lines up with the words after it.
              indent: isFirst ? indent : indent + styles.markerColumn,
              dynamicTypeRamp: bodyRamp,
              // A bullet carries no words for a screen reader (render.tsx hides it); a number does.
              ...(isFirst && !node.ordered
                ? {accessibilityLabel: words}
                : null),
            });
          });
        });
        break;
      }
      default:
        break;
    }
  });
  return out;
}

export function useSelectableStyles(): SelectableStyles {
  const s: Styles = useMarkdownStyles();
  const h = useHeadingStyles();
  const code = useCodeStyles();
  const surrounding = useSurroundingText();
  return React.useMemo(() => {
    const paragraph = flat([
      surrounding.textStyle ?? s.paragraph,
      surrounding.color !== undefined ? {color: surrounding.color} : null,
    ]);
    return {
      paragraph,
      heading: (level: HeadingLevel) =>
        flat([h.root, h.level[`h${level}`], h.color.primary]),
      marker: flat(s.markerText),
      strong: flat(s.strong),
      emphasis: flat(s.emphasis),
      delete: flat(s.delete),
      link: flat(s.link),
      code: flat(code.root),
      blockGap: 0,
      itemGap: numberOf(flat(s.list.default).gap),
      looseItemGap: numberOf(flat(s.listLoose.default).gap),
      markerColumn:
        numberOf(flat(s.marker).minWidth) + numberOf(flat(s.item).gap),
    };
  }, [s, h, code, surrounding.textStyle, surrounding.color]);
}

type Segment =
  {kind: 'prose'; nodes: BlockNode[]} | {kind: 'block'; node: BlockNode};

/** Consecutive prose blocks together; anything else on its own. */
export function segments(nodes: readonly BlockNode[]): Segment[] {
  const out: Segment[] = [];
  for (const node of nodes) {
    const last = out[out.length - 1];
    if (isSelectableProse(node)) {
      if (last?.kind === 'prose') {
        last.nodes.push(node);
      } else {
        out.push({kind: 'prose', nodes: [node]});
      }
    } else {
      out.push({kind: 'block', node});
    }
  }
  return out;
}

/** One run of prose blocks in one native view. */
function SelectableProse({
  nodes,
  engine,
  estimatedHeight,
}: {
  nodes: readonly BlockNode[];
  engine: NativeSelectableText;
  estimatedHeight?: number | undefined;
}): React.JSX.Element {
  const styles = useSelectableStyles();
  const {density, headingLevelStart, onLinkClick} = React.useContext(
    MarkdownRenderContext,
  );
  const s = useMarkdownStyles();
  const openURL = useOpenURL();
  const blockGap = numberOf(flat(s.gap[density]).gap);
  const densityStyles = React.useMemo<SelectableStyles>(
    () => ({
      ...styles,
      blockGap,
      itemGap: numberOf(flat(s.list[density]).gap),
      looseItemGap: numberOf(flat(s.listLoose[density]).gap),
    }),
    [styles, blockGap, s, density],
  );
  const blocks = React.useMemo(
    () =>
      selectableBlocks(nodes, densityStyles, {headingLevelStart, gapAfter: 0}),
    [nodes, densityStyles, headingLevelStart],
  );
  // Performance marks (platform/performance): the run's first render to its first layout at a height (the native
  // view's reported height, or an `estimatedHeight` hold), once per mount; the layout handler exists only while that
  // measure is pending (a run mounted while recording).
  const opening = React.useRef<PendingMeasure | null | undefined>(undefined);
  if (opening.current === undefined) {
    let chars = 0;
    for (const block of blocks) {
      for (const run of block.runs) {
        chars += run.text.length;
      }
    }
    opening.current = beginMeasure(
      ASTRYX_PERFORMANCE_METRICS.selectableTextLayout,
      {component: 'Markdown', blocks: blocks.length, chars},
    );
  }
  const onLaidOut = React.useCallback((event: LayoutChangeEvent) => {
    if (event.nativeEvent.layout.height <= 0) {
      return;
    }
    endMeasure(opening.current, {
      height: Math.round(event.nativeEvent.layout.height),
    });
    opening.current = null;
  }, []);
  // Inside a windowed document (internal/windowed.tsx): a run that holds a selection keeps its group mounted.
  const windowGroup = React.useContext(WindowGroupContext);
  const heldSelection = React.useRef(false);
  React.useEffect(
    () => () => {
      if (heldSelection.current) {
        windowGroup?.holdSelection(false);
      }
    },
    [windowGroup],
  );
  const NativeView = engine.View;
  return (
    <NativeView
      blocks={blocks}
      {...(estimatedHeight !== undefined ? {estimatedHeight} : null)}
      {...(opening.current ? {onLayout: onLaidOut} : null)}
      {...(windowGroup !== null
        ? {
            onSelectionChange: (selection: {start: number; end: number}) => {
              const held = selection.start !== selection.end;
              if (held === heldSelection.current) {
                return;
              }
              heldSelection.current = held;
              windowGroup.holdSelection(held);
            },
          }
        : null)}
      onLinkPress={({href}) => {
        if (!isAcceptedHref(href)) {
          return;
        }
        onLinkClick?.(href);
        openURL(href);
      }}
    />
  );
}

/** A selectable document's blocks: prose runs in native views, the rest as library components (blockquotes recurse). */
/**
 * `firstIndex`: the document index of `nodes[0]` when these are the document's top-level blocks (Markdown passes it),
 * so each segment's wrapper stands for its blocks in Markdown's block registry (`scrollToBlock`: a block inside a
 * run lands at the run's top); absent for blocks nested in another block.
 */
export function SelectableBlocks({
  nodes,
  firstIndex,
  engine,
  styleFor,
  isStreaming = false,
}: {
  nodes: readonly BlockNode[];
  firstIndex?: number;
  engine: NativeSelectableText;
  styleFor?: (node: BlockNode | null) => StyleProp<ViewStyle>;
  isStreaming?: boolean;
}): React.JSX.Element {
  const s = useMarkdownStyles();
  const {density} = React.useContext(MarkdownRenderContext);
  const targets = React.useContext(BlockTargetContext);
  const all = segments(nodes);
  // Each segment's first block index in the document (-1 when not top-level).
  const starts: number[] = [];
  let at = firstIndex ?? -1;
  for (const segment of all) {
    starts.push(at);
    if (at >= 0) {
      at += segment.kind === 'prose' ? segment.nodes.length : 1;
    }
  }
  // The height each streaming run measured while it was drawn as Text, by segment index: the native view that takes
  // its place holds it until it reports its own (no collapsed frame when the run settles).
  const measured = React.useRef(new Map<number, number>());
  const wrap = (
    node: BlockNode | null,
    child: React.ReactNode,
    key: number,
    count: number,
  ) => {
    if (styleFor === undefined) {
      return <React.Fragment key={key}>{child}</React.Fragment>;
    }
    const ref = blockTargetRef(targets, starts[key]!, starts[key]! + count - 1);
    return (
      <View
        key={key}
        {...(ref !== undefined ? {ref} : null)}
        style={styleFor(node)}>
        {child}
      </View>
    );
  };
  return (
    <>
      {all.map((segment, index) => {
        // The run a streaming reply is still writing keeps a selectable Text per block: rebuilding one native text
        // view for every chunk would cost a full re-layout each time and drop a selection the reader holds. It becomes
        // a native view once the stream ends (or a later block closes the run).
        if (
          segment.kind === 'prose' &&
          isStreaming &&
          index === all.length - 1
        ) {
          const ref = blockTargetRef(
            targets,
            starts[index]!,
            starts[index]! + segment.nodes.length - 1,
          );
          return (
            <View
              key={`${index}.streaming`}
              {...(ref !== undefined ? {ref} : null)}
              style={[styleFor?.(null), s.gap[density]]}
              onLayout={event => {
                measured.current.set(index, event.nativeEvent.layout.height);
              }}>
              {segment.nodes.map((node, i) => (
                <Block key={i} node={node} />
              ))}
            </View>
          );
        }
        if (segment.kind === 'prose') {
          return wrap(
            null,
            <SelectableProse
              nodes={segment.nodes}
              engine={engine}
              estimatedHeight={measured.current.get(index)}
            />,
            index,
            segment.nodes.length,
          );
        }
        const node = segment.node;
        if (node.type === 'blockquote') {
          return wrap(
            node,
            <Blockquote>
              <View style={s.gap[density]}>
                <SelectableBlocks nodes={node.children} engine={engine} />
              </View>
            </Blockquote>,
            index,
            1,
          );
        }
        return wrap(node, <Block node={node} />, index, 1);
      })}
    </>
  );
}
