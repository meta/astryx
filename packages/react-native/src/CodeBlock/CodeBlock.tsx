// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CodeBlock — a multi-line code snippet with syntax colours (core CodeBlock).
 * @input code, language, title, hasLanguageLabel, hasLineNumbers, highlightLines, isDiff, hasCopyButton, onCopy,
 *   endContent, isWrapped, maxHeight, size, width, container, syntaxTheme, isCollapsible, collapsibleThreshold;
 *   id/isHidden
 * @output a block: an optional header (title, language label, collapse chevron, endContent), then one row per line
 *   (gutter number, diff glyph, coloured spans), scrolling sideways unless wrapped (then a line breaks between
 *   tokens where it can) and down past maxHeight
 * Lines mount in chunks: inside a chrome scroll source (the screen's, which the router's screen
 *   hosts provide; an app scroller's through `useChromeScrollSource`; or the block's own maxHeight / `scrollable`
 *   scroller) only the chunks within a viewport of what is in view mount, spacers of their measured or estimated height
 *   standing in for the rest. With no source, or while a screen reader runs (Markdown's rule), every chunk mounts. The
 *   same for every block size: no line count changes what is drawn. While a chunk is unmounted, a hidden ruler (the
 *   longest line) keeps the width.
 * Added here: `scrollable` + `scrollProps` (the block fills its parent and owns the vertical scroll of its rows:
 *   header and lines scroll together, its line window follows its own scroll, the screen's insets and scroll events
 *   come through `scrollProps`; it provides its own chrome scroll source to what it holds) and `firstLineNumber` (numbering,
 *   highlightLines and diff rows count from it, for an app that splits one file into blocks).
 * Accessibility: the code is one adjustable element whatever its length, beside the header's own elements (collapse
 *   toggle, copy): label "<language>, N lines"; value one page and its place ("Lines 120–159 of 20,000", or "Line 1,
 *   characters 1–4,000 of 5,000,000" in a long line; a window of 40 lines or 4,000 characters, whichever
 *   comes first), starting at the first line in view; increment / decrement page it (and scroll the block there),
 *   custom actions "First lines" / "Last lines" jump; the hint names the swipe. Same on iOS and Android, so the value
 *   stays small whatever the length or the line (one node of a whole 20,000-line code would exceed Android's Binder
 *   limit), and every character is reachable by paging. Rows are not elements (core's web block is a `pre`; core sets no per-line
 *   semantics). Windowing stays on under a screen reader (unlike Markdown, whose blocks are elements of their own).
 * @position standalone snippets, files, terminal commands (Code for inline terms)
 *   — with width="content" as wide as its content: in a stack it follows the stack's hAlign/vAlign, and it hugs the
 *   leading edge only where its parent stretches it (a default stack, or a plain View, whose alignment it cannot read:
 *   centre it there with an HStack/VStack or a style alignSelf).
 * RN/system control: none fits — no platform code view; RN `Text` spans (colours from SyntaxTheme), `ScrollView`
 *   for overflow, `Pressable` for the collapse toggle. Highlighting is this library's own lexer.
 * Composition: `syntaxTheme` wraps the body in SyntaxTheme (B02), as core's shorthand does; endContent sits in the
 *   header, else in its own column beside the first line. The copy button (after endContent) is drawn only when a
 *   capabilities clipboard engine is available (useCopy): it copies `code`, calls onCopy, shows a
 *   check and announces "Copied"; with no engine it is not drawn, as React Native core has no clipboard.
 * Gesture ownership: the sideways scroller sits in a `releasesScroll` touch frame owning only the
 *   directions it can still scroll, so at its leading edge a swipe toward the trailing side reaches the back swipe.
 */
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  useWindowDimensions,
} from 'react-native';
import {Pressable} from '../platform/Pressable';
import {logicalOffsetFromScrollEvent} from '../internal/horizontalScrollOffset';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import type {
  AccessibilityActionEvent,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ViewStyle,
} from 'react-native';
import {useDragOwner} from '../platform/dragOwner';
import {NO_OWNS, scrollOwns} from '../platform/gestureOwnerView';
import {useAstryx} from '../theme/useAstryx';
import type {HostInstance} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {
  composeLabel,
  useAnnounceOnChange,
  useTargetAudit,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useContentAlignSelf} from '../Stack/internal/selfAlign';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {formatCountMessage, formatMessage, useStrings} from '../i18n/strings';
import {formatNumber} from '../i18n/numbers';
import {useCopy} from '../platform/capabilities/useCopy';
import {useHitSlop} from '../platform/hitTarget';
import {SyntaxTheme, useSyntaxColors} from '../theme/SyntaxTheme';
import {useSyntaxTokenStyles} from '../theme/SyntaxTheme.styles';
import {textRamp} from '../theme/typography';
import {
  CODE_BLOCK_CONTRACT,
  type CodeBlockCoreProps,
} from './CodeBlock.contract';
import {gutterMinWidth, useCodeBlockStyles} from './CodeBlock.styles';
import {classifyDiff, highlightLines as highlight} from './internal/tokenize';
import {
  CodeLine,
  LineChunk,
  longestRow,
  type LineLook,
  type Row,
} from './internal/lines';
import {useLineWindow} from './internal/lineWindow';
import {
  lastPage,
  nextPage,
  previousPage,
  readPage,
  type ReadPosition,
} from './internal/readWindow';
import {useChromeInsets} from '../platform/insets';
import {
  ChromeScrollAnchorContext,
  ChromeScrollProvider,
  createChromeScroll,
  useProvidedChromeScroll,
  type ChromeScroll,
} from '../platform/chromeScroll';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type CodeBlockProps = CodeBlockCoreProps & RNBaseProps;

const DEFAULT_THRESHOLD = Number(
  CODE_BLOCK_CONTRACT.core.collapsibleThreshold?.default ?? 10,
);

/** A code character's advance in a monospace face, in em (the gutter's estimate too: CodeBlock.styles). */
const CODE_CHAR_EM = 0.62;

/**
 * A wrapped block breaks its lines at token boundaries where it can (`internal/wrap`): its rows keep the lexer's tokens
 * and are marked `wrap`; a row's wrapped spans are made when the row mounts (CodeLine), so a long block prepares only
 * the lines near the screen, not all of them.
 */
function buildRows(
  code: string,
  language: string,
  isDiff: boolean,
  isWrapped: boolean,
  first: number,
): Row[] {
  const text = code.endsWith('\n') ? code.slice(0, -1) : code;
  const raw = text.split('\n');
  const lexed = (source: string) =>
    highlight(source, language, {keepTokens: isWrapped});
  const wrap = isWrapped ? {wrap: true as const} : null;
  if (!isDiff) {
    return lexed(text).map((spans, index) => ({
      number: first + index,
      raw: raw[index] ?? '',
      spans,
      ...wrap,
    }));
  }
  const diff = classifyDiff(raw);
  // Header lines are lexed as blank lines so the bodies keep their highlighting across the hunk.
  const bodies = lexed(
    diff.map(line => (line.kind === 'header' ? '' : line.body)).join('\n'),
  );
  return diff.map((line, index) => ({
    number: first + index,
    raw: raw[index] ?? '',
    // A header line is one unstyled run, never re-marked for wrapping (it wraps at its spaces, as prose).
    ...(line.kind === 'header'
      ? {spans: [{text: line.body}]}
      : {spans: bodies[index] ?? [], ...wrap}),
    diff: {kind: line.kind, glyph: line.glyph},
  }));
}

function CodeBlockFrame(
  props: Omit<CodeBlockProps, 'syntaxTheme'>,
): React.JSX.Element {
  const {
    code,
    language = 'plaintext',
    title,
    hasLanguageLabel = true,
    hasLineNumbers = false,
    highlightLines,
    isDiff = false,
    hasCopyButton = true,
    onCopy,
    endContent,
    isWrapped = false,
    maxHeight,
    size = 'md',
    width: widthProp,
    container = 'card',
    isCollapsible = false,
    collapsibleThreshold = DEFAULT_THRESHOLD,
    scrollable = false,
    scrollProps,
    firstLineNumber = 1,
    ...base
  } = props;
  // Round-1 review: a section block (embedded in a panel) or a wrapped one fills its parent unless `width` says
  // otherwise, so its header rule spans the panel; a standalone card keeps core's shrink-to-content default.
  const width =
    widthProp ??
    (container === 'section' || isWrapped || scrollable ? 'fill' : 'content');
  const first = Number.isFinite(firstLineNumber)
    ? Math.trunc(firstLineNumber)
    : 1;
  const s = useCodeBlockStyles();
  const selfAlign = useContentAlignSelf();
  const spans = useSyntaxTokenStyles();
  const colors = useSyntaxColors();
  const strings = useStrings();
  // React Native core has no clipboard: the copy button exists only with a capabilities clipboard engine.
  const copyAction = useCopy(
    onCopy !== undefined ? {onCopied: onCopy} : undefined,
  );
  const showsCopy = hasCopyButton && copyAction.isAvailable;
  useAnnounceOnChange(copyAction.isCopied ? strings.copied : undefined);

  const isPlain = language.toLowerCase() === 'plaintext';
  const languageLabel = isDiff
    ? isPlain
      ? 'diff'
      : `${language} diff`
    : isPlain
      ? undefined
      : language;
  const visibleLanguage = hasLanguageLabel ? languageLabel : undefined;
  const hasHeader = Boolean(title) || visibleLanguage !== undefined;
  const rows = React.useMemo(
    () => buildRows(code, language, isDiff, isWrapped, first),
    [code, language, isDiff, isWrapped, first],
  );
  const highlighted = React.useMemo(
    () => new Set(highlightLines ?? []),
    [highlightLines],
  );
  const canCollapse =
    isCollapsible && hasHeader && rows.length >= collapsibleThreshold;
  const [isOpen, setOpen] = React.useState(true);
  const isCollapsed = canCollapse && !isOpen;

  const toggleRef = React.useRef<HostInstance>(null);
  const toggleHitSlop = useHitSlop(toggleRef);
  useTargetAudit(canCollapse ? toggleRef : NO_TARGET, {
    component: 'CodeBlock',
    part: 'collapse',
    hitSlop: toggleHitSlop,
  });

  const codeStyle = s.code[size];
  const gutterDigits = Math.max(
    String(first).length,
    String(first + rows.length - 1).length,
  );
  const hasEndContent = endContent !== undefined && endContent !== null;
  const end =
    hasEndContent || showsCopy ? (
      <SlotSizeContext.Provider value="sm">
        <View style={s.endContent}>
          {hasEndContent ? endContent : null}
          {showsCopy ? (
            <IconButton
              label={copyAction.isCopied ? strings.copied : strings.copyCode}
              icon={copyAction.isCopied ? 'check' : 'copy'}
              variant="ghost"
              size="sm"
              onClick={() => copyAction.copy(code)}
              {...(base.id !== undefined ? {id: `${base.id}-copy`} : null)}
            />
          ) : null}
        </View>
      </SlotSizeContext.Provider>
    ) : null;

  const headerContent = (
    <>
      <View style={s.headerTitle}>
        {canCollapse ? (
          <SurroundingText color={colors.comment}>
            <Icon icon={isOpen ? 'chevronDown' : 'chevronRight'} size="sm" />
          </SurroundingText>
        ) : null}
        {title ? (
          <RNText
            style={[s.title, spans.comment]}
            numberOfLines={1}
            {...textRamp('supporting')}>
            {title}
          </RNText>
        ) : null}
        {visibleLanguage !== undefined ? (
          <RNText
            style={[s.language, spans.comment]}
            {...textRamp('supporting')}>
            {visibleLanguage}
          </RNText>
        ) : null}
      </View>
      {end}
    </>
  );
  const header = !hasHeader ? null : canCollapse ? (
    <Pressable
      ref={toggleRef}
      hitSlop={toggleHitSlop}
      onPress={() => setOpen(open => !open)}
      accessibilityRole="button"
      accessibilityLabel={composeLabel(strings, [title, visibleLanguage])}
      accessibilityState={{expanded: isOpen}}
      style={[
        s.header,
        hasLineNumbers && s.headerDivider,
        isCollapsed && s.headerCollapsed,
      ]}>
      {headerContent}
    </Pressable>
  ) : (
    <View style={[s.header, hasLineNumbers && s.headerDivider]}>
      {headerContent}
    </View>
  );

  const gutterPx = gutterMinWidth(gutterDigits, codeStyle);
  const look = React.useMemo<LineLook>(
    () => ({
      s,
      spans,
      colors,
      codeStyle,
      isWrapped,
      isDiff,
      hasLineNumbers,
      gutterWidth: gutterPx,
    }),
    [s, spans, colors, codeStyle, isWrapped, isDiff, hasLineNumbers, gutterPx],
  );
  // What lineWindow estimates unmounted chunks from: the code line height, a character's advance, a row's non-text width.
  const metrics = React.useMemo(() => {
    const flat = (style: unknown): ViewStyle =>
      (StyleSheet.flatten(style as ViewStyle) ?? {}) as ViewStyle;
    const line = flat(s.line);
    const body = flat(s.body);
    const gutter = flat(s.gutter);
    const glyph = flat(s.glyph);
    const charWidth = (codeStyle.fontSize ?? 0) * CODE_CHAR_EM;
    const num = (value: unknown) => (typeof value === 'number' ? value : 0);
    const inset =
      2 * num(line.paddingHorizontal) +
      (hasLineNumbers ? gutterPx + num(gutter.paddingEnd) : 0) +
      (isDiff ? charWidth + num(glyph.paddingEnd) : 0);
    return {
      lineHeight: codeStyle.lineHeight ?? (codeStyle.fontSize ?? 0) * 1.5,
      charWidth,
      inset,
      padTop: num(body.paddingTop ?? body.paddingVertical),
    };
  }, [s, codeStyle, hasLineNumbers, isDiff, gutterPx]);
  const rowLengths = React.useMemo(
    () => rows.map(row => row.raw.length),
    [rows],
  );
  // The scroll the lines window against: the block's own scroller's source (maxHeight, scrollable), else the provided
  // one (the screen's or an app scroller's); none mounts every line. A screen reader changes nothing: the code is one
  // element whose value pages through the lines (below), so mounting every line would give it nothing.
  const provided = useProvidedChromeScroll();
  const {fontScale} = useWindowDimensions();
  // Drawn chrome over the top of the screen (a translucent header): paging scrolls a line to just below it.
  const chromeInsets = useChromeInsets();
  // Inside windowed Markdown, its group anchors height changes while it lies above the viewport (one owner per change).
  const enclosingAnchor = React.useContext(ChromeScrollAnchorContext);
  const ownsScroll = scrollable || maxHeight !== undefined;
  const ownSource = React.useRef<ChromeScroll | null>(null);
  if (ownsScroll) {
    ownSource.current ??= createChromeScroll();
  }
  const scrollSource = ownsScroll ? ownSource.current : provided;
  // The screen's scroll-view props apply with `scrollable` only; their ref, onLayout and onContentSizeChange run beside
  // the block's own (a screen source's `boundsProps` keep learning the viewport).
  const {
    ref: screenRef,
    onLayout: screenLayout,
    onContentSizeChange: screenContentSize,
    ...screenScroll
  } = scrollable ? (scrollProps ?? {}) : {};
  const own = ownSource.current;
  const ownScrollProps = React.useMemo(() => {
    if (own === null) {
      return null;
    }
    return {
      ref: (node: React.ComponentRef<typeof ScrollView> | null) => {
        own.scrollViewRef(node);
        assignRef(screenRef, node);
      },
      onLayout: (event: LayoutChangeEvent) => {
        own.boundsProps.onLayout(event);
        screenLayout?.(event);
      },
      onContentSizeChange: (width: number, height: number) => {
        own.boundsProps.onContentSizeChange(width, height);
        screenContentSize?.(width, height);
      },
    };
  }, [own, screenRef, screenLayout, screenContentSize]);
  const lineWindow = useLineWindow({
    rowLengths,
    isWrapped,
    lineHeight: metrics.lineHeight,
    charWidth: metrics.charWidth,
    textInset: metrics.inset,
    padTop: metrics.padTop,
    fontScale,
    topInset: ownsScroll ? 0 : chromeInsets.top,
    source: scrollSource,
    // The enclosing part's anchor applies to the provided (page) source only, not to the block's own scroller.
    anchor: ownsScroll ? null : enclosingAnchor,
  });
  const ruler = React.useMemo(() => longestRow(rows), [rows]);
  const chunks: React.ReactNode[] = [];
  for (
    let index = lineWindow.range.first;
    index <= lineWindow.range.last;
    index++
  ) {
    chunks.push(
      <LineChunk
        key={index}
        index={index}
        rows={rows}
        look={look}
        highlighted={highlighted}
        onChunkLayout={lineWindow.onChunkLayout}
      />,
    );
  }
  const lines = (
    <View
      ref={lineWindow.bodyRef}
      style={s.body}
      onLayout={lineWindow.onBodyLayout}>
      {ruler !== undefined &&
      !isWrapped &&
      (lineWindow.range.first > 0 ||
        lineWindow.range.last < lineWindow.count - 1) ? (
        // While some chunk is not mounted, the longest line, drawn at no height: the lines keep its width.
        <View
          style={s.ruler}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <CodeLine row={ruler} look={look} isHighlighted={false} isRuler />
        </View>
      ) : null}
      {lineWindow.before > 0 ? (
        <View style={{height: lineWindow.before}} />
      ) : null}
      {chunks}
      {lineWindow.after > 0 ? (
        <View style={{height: lineWindow.after}} />
      ) : null}
    </View>
  );
  const sideways = isWrapped ? lines : <SidewaysScroll>{lines}</SidewaysScroll>;
  const codeLabel = composeLabel(strings, [
    languageLabel,
    formatCountMessage(
      strings,
      strings.codeLineCount,
      rows.length,
      strings.codeLineCountOne,
    ),
  ]);
  // The screen reader's reading page (internal/readWindow): whole lines up to READ_WINDOW_LINES and
  // READ_WINDOW_CHARS characters, a long line in character windows; it starts at the first line in view, and a page the
  // reader turned to (increment / decrement, "First lines" / "Last lines", which scroll the block there) holds until the
  // screen scrolls away. Copy still takes the whole code.
  const rawLines = React.useMemo(() => rows.map(row => row.raw), [rows]);
  const [reading, setReading] = React.useState<ReadPosition | null>(null);
  const readLine =
    reading !== null && lineWindow.readerHeld
      ? reading.line
      : lineWindow.visibleLine;
  const readChar = reading !== null && lineWindow.readerHeld ? reading.char : 0;
  const readAt: ReadPosition = {line: readLine, char: readChar};
  const readValue = React.useMemo(() => {
    if (rows.length === 0) {
      return '';
    }
    const page = readPage(rawLines, {line: readLine, char: readChar});
    const place = page.place;
    const total = formatNumber(strings, rows.length);
    let words: string;
    if (place.kind === 'chars') {
      words = formatMessage(strings.codeLineChars, {
        line: formatNumber(strings, rows[place.line]!.number),
        first: formatNumber(strings, place.from + 1),
        last: formatNumber(strings, place.to),
        total: formatNumber(strings, place.length),
        count: total,
      });
    } else if (place.first === place.last) {
      words = formatMessage(strings.codeLineOne, {
        line: formatNumber(strings, rows[place.first]!.number),
        count: total,
      });
    } else {
      words = formatMessage(strings.codeLinesRange, {
        first: formatNumber(strings, rows[place.first]!.number),
        last: formatNumber(strings, rows[place.last]!.number),
        count: total,
      });
    }
    return `${words}\n${page.text}`;
  }, [rows, rawLines, readLine, readChar, strings]);
  const readTo = (at: ReadPosition) => {
    setReading(at);
    lineWindow.scrollToLine(at.line, chromeInsets.top);
  };
  const onReadAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'increment') {
      readTo(nextPage(rawLines, readAt));
    } else if (name === 'decrement') {
      readTo(previousPage(rawLines, readAt));
    } else if (name === 'first') {
      readTo({line: 0, char: 0});
    } else if (name === 'last') {
      readTo(lastPage(rawLines));
    }
  };
  const readActions = React.useMemo(
    () => [
      {name: 'increment'},
      {name: 'decrement'},
      {name: 'first', label: strings.codeFirstLines},
      {name: 'last', label: strings.codeLastLines},
    ],
    [strings],
  );
  const body = isCollapsed ? null : (
    <View style={[s.bodyRow, hasHeader && !hasLineNumbers && s.bodyCompact]}>
      <View
        style={[s.bodyColumn, width === 'fill' && s.bodyColumnFill]}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={codeLabel}
        accessibilityValue={{text: readValue}}
        accessibilityHint={strings.codeReadHint}
        accessibilityActions={readActions}
        onAccessibilityAction={onReadAction}>
        {maxHeight !== undefined && !scrollable ? (
          <ChromeScrollProvider source={ownSource.current!}>
            <ScrollView
              {...KEYBOARD_PERSIST_TAPS}
              style={{maxHeight}}
              nestedScrollEnabled
              {...ownScrollProps}>
              {sideways}
            </ScrollView>
          </ChromeScrollProvider>
        ) : (
          sideways
        )}
      </View>
      {!hasHeader && end ? <View style={s.sideColumn}>{end}</View> : null}
    </View>
  );

  const baseProps = baseTargetProps(base);
  if (scrollable) {
    return (
      <View
        {...baseProps}
        style={[
          s.root,
          s.scrollContainer,
          spans.background,
          s.container[container],
          baseProps.style,
        ]}>
        <ChromeScrollProvider source={ownSource.current!}>
          <ScrollView
            {...KEYBOARD_PERSIST_TAPS}
            nestedScrollEnabled
            {...screenScroll}
            {...ownScrollProps}
            style={[s.scrollContainerView, screenScroll.style]}>
            {header}
            {body}
          </ScrollView>
        </ChromeScrollProvider>
      </View>
    );
  }
  return (
    <View
      {...baseProps}
      style={[
        s.root,
        width === 'fill' ? s.width.fill : selfAlign,
        spans.background,
        s.container[container],
        baseProps.style,
      ]}>
      {header}
      {body}
    </View>
  );
}

const NO_TARGET: React.RefObject<HostInstance | null> = {current: null};

/** Hands `node` to a caller's ref (a callback or an object ref). */
function assignRef<T>(ref: React.Ref<T> | undefined, node: T | null): void {
  if (typeof ref === 'function') {
    ref(node);
  } else if (ref != null) {
    (ref as React.MutableRefObject<T | null>).current = node;
  }
}

const EDGE_EPSILON = 0.5;

/**
 * The unwrapped lines' sideways scroller in a gesture-owner frame (platform/dragOwner, `releasesScroll`, as ChipGroup's
 * and Carousel's): it owns only the directions it can still scroll, so at its leading edge a swipe toward the trailing
 * side goes to the back swipe (iOS 26's full-width content pop, a JavaScript navigator) instead of dying in the scroller.
 */
// a11y-alternative: the lines hidden past the sideways scroller's edge are read without the swipe: the code is one
// adjustable accessibility element whose value carries whole lines, paged with increment / decrement.
function SidewaysScroll({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  // The offset itself lives in a ref: state keeps only what the frame's ownership reads (whether the scroller can still
  // move each way), so a scroll re-renders only when an edge is reached or left, not on every scroll event.
  const metrics = React.useRef({offset: 0, viewport: 0, content: 0});
  const [edges, setEdges] = React.useState({
    scrolls: false,
    prev: false,
    next: false,
  });
  const update = (patch: Partial<typeof metrics.current>) => {
    const m = (metrics.current = {...metrics.current, ...patch});
    const range = m.content - m.viewport;
    const next = {
      scrolls: range > EDGE_EPSILON,
      prev: m.offset > EDGE_EPSILON,
      next: m.offset < range - EDGE_EPSILON,
    };
    setEdges(current =>
      current.scrolls === next.scrolls &&
      current.prev === next.prev &&
      current.next === next.next
        ? current
        : next,
    );
  };
  const drag = useDragOwner({
    owns: edges.scrolls
      ? scrollOwns({
          canScrollPrev: edges.prev,
          canScrollNext: edges.next,
          isRTL: a.isRTL,
        })
      : NO_OWNS,
    releasesScroll: true,
    // Its own default, so an enclosing BackGestureView's value does not reach the code's sideways scroller.
    backGesture: 'atLeadingEdge',
    isRTL: a.isRTL,
  });
  const OwnerView = drag.Frame;
  return (
    <OwnerView {...drag.frameProps} accessible={false}>
      <OwnedScrollView
        horizontal
        showsHorizontalScrollIndicator
        nestedScrollEnabled
        scrollEventThrottle={16}
        onLayout={(event: LayoutChangeEvent) =>
          update({viewport: event.nativeEvent.layout.width})
        }
        onContentSizeChange={(width: number) => update({content: width})}
        // The offset from the start edge (internal/horizontalScrollOffset: React Native reports it from the left).
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) =>
          update({
            offset: logicalOffsetFromScrollEvent(event.nativeEvent, a.isRTL),
          })
        }>
        {children}
      </OwnedScrollView>
    </OwnerView>
  );
}

export function CodeBlock({
  syntaxTheme,
  ...rest
}: CodeBlockProps): React.JSX.Element {
  useInspectable('CodeBlock', rest);
  if (syntaxTheme === undefined) {
    return <CodeBlockFrame {...rest} />;
  }
  return (
    <SyntaxTheme theme={syntaxTheme}>
      <CodeBlockFrame {...rest} />
    </SyntaxTheme>
  );
}
