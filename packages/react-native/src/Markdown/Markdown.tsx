// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Markdown — a Markdown string drawn with library components (core Markdown).
 * @input children (the Markdown source), display, density, headingLevelStart, isStreaming, onLinkClick, contentWidth,
 *   contentAlign, autolink, isSelectable and onCodeCopy (library additions); id/isHidden
 * @output block: a View of blocks — B03 Heading/Divider, B08 CodeBlock/Blockquote/Code, B06 Link and CheckboxIndicator,
 *   prose as RN Text with spans, RN Image for block images, Views for lists and tables; inline: one RN Text run
 * @position user-generated content, AI responses, documentation; Chat (B19) builds on it
 * RN/system control: none fits — React Native has no Markdown or rich-text view. The source is parsed by the library's
 *   own parser (no Markdown library dependency) and never as HTML: raw HTML stays
 *   written text. Links open through `useOpenURL` (LinkProvider, default `Linking`); a rejected href is plain words.
 * Composition: block parts are the library components above; links inside a sentence are pressable spans of the
 *   paragraph's RN Text (library Link is its own box, so it is used when a link is the whole paragraph).
 * Copy and selection: a fenced code block is CodeBlock with its Copy button (the clipboard
 *   capability; drawn only with an engine), reported through `onCodeCopy`. `isSelectable` makes each prose Text
 *   (paragraphs, headings, list items, table cells) React Native `selectable`: a block at a time, never across blocks,
 *   and not the code (CodeBlock draws a Text per line; its Copy takes the whole block). With the platform's selectable
 *   text view (NativeSelectableTextView) each run of prose blocks is one native text view
 *   instead, so a selection crosses paragraphs, headings and list items and copies as one text; code, tables, dividers,
 *   block images and task lists end a run. A selection's hold conflicts
 *   with a long-press context menu around the document (one touch-and-hold cannot open both): keep one of them,
 *   e.g. a "Select Text" menu row that turns `isSelectable` on.
 * Windowing: inside a screen whose scroll view feeds the screen's chrome
 *   scroll source (ScreenScroll / useScreenScrollProps; any ChromeScrollProvider), a document of more than one group
 *   of blocks composes only the groups near the viewport and holds the others' space, so a long document costs what is on screen. Nothing is refused or trimmed; a selection
 *   crosses blocks within a group, not from one group into the next. A screen reader running mounts every block.
 */
import React from 'react';
import {Animated, Text as RNText, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useSurroundingText} from '../internal/surroundingText';
import {useMotion} from '../platform/useMotion';
import {scaledLineHeight, textRamp, textStyle} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {
  Block,
  MarkdownRenderContext,
  Spans,
  isImageParagraph,
  type MarkdownRenderOptions,
} from './internal/render';
import {SelectableBlocks} from './internal/selectable';
import {useNativeSelectableText} from '../platform/text/selectableText';
import {useProvidedChromeScroll} from '../platform/chromeScroll';
import {useScreenReaderEnabled} from '../platform/useSystemSettings';
import {groupBlocks, groupOfBlock} from './internal/groups';
import {
  BlockTargetContext,
  blockTargetRef,
  useBlockTargets,
} from './internal/targets';
import {WindowedBlocks, type WindowedBlocksHandle} from './internal/windowed';
import {
  parseInlineMarkdown,
  parseMarkdown,
  type BlockNode,
} from './internal/parse';
import type {MarkdownCoreProps} from './Markdown.contract';
import {MARKDOWN_CONTRACT} from './Markdown.contract';
import {useMarkdownStyles} from './Markdown.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

/** Markdown's handle (`ref`): scrolling the screen to a block (an in-page anchor, a heading deep link, a search hit). */
export interface MarkdownHandle {
  /**
   * Scrolls the screen's scroll view (the chrome scroll source the document windows against) so block `index` (its
   * position among the document's top-level blocks as parsed: consecutive list items are one list block) starts at the
   * top of the viewport; inside a windowed document the block's group mounts first, then its measured frame is
   * scrolled to. A block inside a native selectable run lands at the run's top. An index past the last block lands on
   * the last block (a "jump to the end" needs no block count). Nothing happens without a scroll source, for a negative
   * index, or for an empty document.
   */
  scrollToBlock(index: number, options?: {animated?: boolean}): void;
}

export type MarkdownProps = MarkdownCoreProps &
  RNBaseProps & {ref?: React.Ref<MarkdownHandle>};

const DEFAULT_CONTENT_WIDTH = Number(
  MARKDOWN_CONTRACT.core.contentWidth?.default,
);

/** Prose blocks take contentWidth; code, tables, dividers and block images use the full width (core). */
function isProse(node: BlockNode): boolean {
  if (
    node.type === 'code' ||
    node.type === 'table' ||
    node.type === 'thematicBreak'
  ) {
    return false;
  }
  return !isImageParagraph(node);
}

/** One top-level block; while streaming, a block that arrives after the first render fades in (not under Reduce Motion). */
function BlockFrame({
  node,
  index,
  style,
  fadeIn,
}: {
  node: BlockNode;
  index: number;
  style: React.ComponentProps<typeof View>['style'];
  fadeIn: boolean;
}): React.JSX.Element {
  const motion = useMotion();
  const register = blockTargetRef(
    React.useContext(BlockTargetContext),
    index,
    index,
  );
  // Decided once, when the block mounts, so the frame's element type never changes under the block.
  const [animate] = React.useState(
    () => fadeIn && !motion.reduced && motion.duration > 0,
  );
  const opacity = React.useRef(new Animated.Value(animate ? 0 : 1)).current;
  React.useEffect(
    () => {
      if (!animate) {
        return undefined;
      }
      const animation = Animated.timing(opacity, {
        toValue: 1,
        duration: motion.duration,
        easing: motion.easing,
        useNativeDriver: true,
      });
      animation.start();
      return () => animation.stop();
      // Runs once per block: a block fades in when it first appears, not again while its text grows.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  if (!animate) {
    return (
      <View
        {...(register !== undefined ? {ref: register} : null)}
        style={style}>
        <Block node={node} />
      </View>
    );
  }
  return (
    <Animated.View
      {...(register !== undefined ? {ref: register} : null)}
      style={[style, {opacity}]}>
      <Block node={node} />
    </Animated.View>
  );
}

export function Markdown({
  ref,
  children,
  display = 'block',
  density = 'default',
  headingLevelStart = 1,
  isStreaming = false,
  onLinkClick,
  images = 'load',
  contentWidth = DEFAULT_CONTENT_WIDTH,
  contentAlign = 'start',
  autolink,
  isSelectable = false,
  isWindowed = true,
  onCodeCopy,
  ...base
}: MarkdownProps): React.JSX.Element {
  useInspectable('Markdown', base);
  const a = useAstryx();
  const s = useMarkdownStyles();
  const surrounding = useSurroundingText();
  const selectableText = useNativeSelectableText();
  const scrollSource = useProvidedChromeScroll();
  const screenReader = useScreenReaderEnabled();
  // Windowing needs a scroll view feeding the source (a provided source nobody feeds would window against nothing). A
  // screen mounting with its document attaches its scroll view's ref in the same commit, after this first render, so
  // the first render takes a provided source as fed (the first window composes at once); the effect corrects an unfed
  // one to the whole document before anyone can scroll.
  const [isFed, setFed] = React.useState(() => scrollSource !== null);
  React.useEffect(() => {
    if (scrollSource === null) {
      return undefined;
    }
    setFed(scrollSource.isFed());
    return scrollSource.subscribeFed(setFed);
  }, [scrollSource]);
  const targets = useBlockTargets();
  const windowRef = React.useRef<WindowedBlocksHandle>(null);
  const baseProps = baseTargetProps(base);
  const options = React.useMemo<MarkdownRenderOptions>(
    () => ({
      density,
      headingLevelStart,
      onLinkClick,
      images,
      isSelectable,
      onCodeCopy,
    }),
    [density, headingLevelStart, onLinkClick, images, isSelectable, onCodeCopy],
  );
  const isInline = display === 'inline';
  // The whole source is re-parsed when it changes (streaming included): no incremental parse state is kept.
  const blocks = React.useMemo(
    () => (isInline ? [] : parseMarkdown(children, {autolink})),
    [children, autolink, isInline],
  );
  const spans = React.useMemo(
    () => (isInline ? parseInlineMarkdown(children, {autolink}) : []),
    [children, autolink, isInline],
  );

  // Blocks present at the first render (or while not streaming) appear at once; later ones fade in while streaming.
  const settled = React.useRef<number | null>(null);
  const settledCount = settled.current ?? blocks.length;
  React.useEffect(() => {
    settled.current = Math.max(settled.current ?? 0, blocks.length);
  });

  // Windowing: with the screen's fed scroll source and more than one group, only the groups near the viewport compose;
  // a screen reader reads mounted elements in order, so with one running every block mounts.
  const groups = React.useMemo(
    () =>
      !isInline && isWindowed && scrollSource !== null && isFed && !screenReader
        ? groupBlocks(blocks)
        : null,
    [blocks, isInline, isWindowed, scrollSource, isFed, screenReader],
  );
  const windowed =
    groups !== null && groups.length > 1 && scrollSource !== null;

  // The handle: the block's group mounts first (windowed), then the block's measured frame is scrolled to.
  const scrollToBlockRef = React.useRef<
    (index: number, options?: {animated?: boolean}) => void
  >(() => undefined);
  scrollToBlockRef.current = (wanted, options) => {
    if (
      scrollSource === null ||
      !Number.isInteger(wanted) ||
      wanted < 0 ||
      blocks.length === 0
    ) {
      return;
    }
    const index = Math.min(wanted, blocks.length - 1);
    const animated = options?.animated ?? true;
    const land = () => {
      const target = targets.get(index);
      if (target === null) {
        return;
      }
      scrollSource.measureInContent(target, f => {
        scrollSource.scrollTo(f.y, animated);
      });
    };
    const group =
      groups !== null && windowed ? groupOfBlock(groups, index) : -1;
    if (group >= 0 && windowRef.current !== null) {
      windowRef.current.reveal(group, land);
    } else {
      land();
    }
  };
  React.useImperativeHandle(
    ref,
    (): MarkdownHandle => ({
      scrollToBlock: (index, options) =>
        scrollToBlockRef.current(index, options),
    }),
    [],
  );

  if (isInline) {
    const inherited = surrounding.textStyle !== undefined;
    return (
      <MarkdownRenderContext.Provider value={options}>
        <RNText
          {...baseProps}
          {...(inherited ? null : textRamp('body'))}
          {...(isSelectable ? {selectable: true} : null)}
          style={[
            inherited ? surrounding.textStyle : s.paragraph,
            surrounding.color !== undefined
              ? {color: surrounding.color}
              : undefined,
            baseProps.style,
          ]}>
          <Spans nodes={spans} />
        </RNText>
      </MarkdownRenderContext.Provider>
    );
  }

  const prose = [s.prose[contentAlign], {maxWidth: contentWidth}];
  // Blocks `[start, end)` as the whole document draws them: native runs of prose (internal/selectable.tsx; a selection
  // crosses paragraphs, headings and list items, blocks that are not prose keep their components and end a run), or
  // a frame per block.
  const renderBlocks = (start: number, end: number): React.ReactNode => {
    if (isSelectable && selectableText !== null) {
      const slice =
        start === 0 && end === blocks.length
          ? blocks
          : blocks.slice(start, end);
      // While streaming, the run still being written stays a Text per block (internal/selectable.tsx): only the last
      // slice holds it.
      return (
        <SelectableBlocks
          nodes={slice}
          firstIndex={start}
          engine={selectableText}
          isStreaming={isStreaming && end === blocks.length}
          styleFor={node => (node === null || isProse(node) ? prose : s.wide)}
        />
      );
    }
    const frames: React.ReactNode[] = [];
    for (let index = start; index < end; index++) {
      const node = blocks[index]!;
      frames.push(
        <BlockFrame
          key={index}
          node={node}
          index={index}
          style={isProse(node) ? prose : s.wide}
          fadeIn={
            isStreaming && settled.current !== null && index >= settledCount
          }
        />,
      );
    }
    return frames;
  };

  if (windowed) {
    // The body face the height estimate reads (the paragraph's own type style).
    const gap = typeof s.gap[density].gap === 'number' ? s.gap[density].gap : 0;
    const body = textStyle(a, 'body');
    const lineHeight = scaledLineHeight(a, 'body');
    const fontSize =
      typeof body.fontSize === 'number' ? body.fontSize : lineHeight;
    return (
      <MarkdownRenderContext.Provider value={options}>
        <BlockTargetContext.Provider value={targets}>
          <WindowedBlocks
            ref={windowRef}
            blocks={blocks}
            groups={groups}
            source={scrollSource}
            gap={gap}
            fontSize={fontSize}
            lineHeight={lineHeight}
            contentWidth={contentWidth}
            renderGroup={renderBlocks}
            baseProps={baseProps}
            style={[s.root, s.gap[density], baseProps.style]}
            {...(baseProps.testID !== undefined
              ? {testID: baseProps.testID}
              : null)}
          />
        </BlockTargetContext.Provider>
      </MarkdownRenderContext.Provider>
    );
  }
  return (
    <MarkdownRenderContext.Provider value={options}>
      <BlockTargetContext.Provider value={targets}>
        <View {...baseProps} style={[s.root, s.gap[density], baseProps.style]}>
          {renderBlocks(0, blocks.length)}
        </View>
      </BlockTargetContext.Provider>
    </MarkdownRenderContext.Provider>
  );
}
