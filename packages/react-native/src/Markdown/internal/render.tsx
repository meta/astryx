// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Markdown/internal/render.tsx
 * @input The parsed Markdown tree (parse.ts) and the Markdown props that steer drawing (MarkdownRenderContext)
 * @output React Native elements built from library components: B03 Heading/Divider, B08 Code/CodeBlock/Blockquote,
 *   B06 Link/CheckboxIndicator, RN Text spans for prose, RN Image for block images, Views for lists and tables
 * @position Private to Markdown. Raw HTML is never rendered (HTML blocks and inline tags are written text). Every
 *   link opens through `useOpenURL` and a destination `isAcceptedHref` rejects is drawn as plain words.
 */
import React from 'react';
import {Image, Text as RNText, View} from 'react-native';
import type {LayoutChangeEvent, TextStyle} from 'react-native';
import {Blockquote} from '../../Blockquote/Blockquote';
import {Code} from '../../Code/Code';
import {CodeBlock} from '../../CodeBlock/CodeBlock';
import {Divider} from '../../Divider/Divider';
import {Heading} from '../../Heading/Heading';
import {useHeadingStyles} from '../../Heading/Heading.styles';
import {CheckboxIndicator} from '../../Indicator/CheckboxIndicator';
import {composeLabel} from '../../internal/a11y';
import {isAcceptedHref, isAcceptedImageSource} from '../../internal/href';
import {OwnedScrollView} from '../../internal/OwnedScrollView';
import {useAstryx} from '../../theme/useAstryx';
import {useOpenURL} from '../../internal/link';
import {useSurroundingText} from '../../internal/surroundingText';
import {useStrings} from '../../i18n/strings';
import {Link} from '../../Link/Link';
import {textPressProps, usePressControl} from '../../platform/pressController';
import {textRamp, type HeadingLevel} from '../../theme/typography';
import {
  BULLETS,
  IMAGE_PLACEHOLDER_RATIO,
  useMarkdownStyles,
} from '../Markdown.styles';
import {plainText, type InlineNode} from './inline';
import type {BlockNode, ListItem, TableAlign} from './parse';
import {untrustedImageSource} from '../../../platform/src/network/untrusted';
import {screenReaderElementProps} from '../../internal/screenReaderElement';

export interface MarkdownRenderOptions {
  readonly density: 'default' | 'compact';
  readonly headingLevelStart: HeadingLevel;
  readonly onLinkClick: ((href: string) => void) | undefined;
  /** `'alt'`: every image node draws as its alt words and nothing is requested (Markdown `images`). */
  readonly images?: 'load' | 'alt';
  /** Prose Texts are `selectable` (Markdown `isSelectable`, library addition). */
  readonly isSelectable?: boolean;
  /** A fenced code block's Copy reports here (Markdown `onCodeCopy`, library addition). */
  readonly onCodeCopy?: ((code: string) => void) | undefined;
}

export const MarkdownRenderContext = React.createContext<MarkdownRenderOptions>(
  {density: 'default', headingLevelStart: 1, onLinkClick: undefined},
);

/** `selectable` for a prose Text when the document is selectable. */
function useSelectable(): {selectable?: true} {
  return React.useContext(MarkdownRenderContext).isSelectable === true
    ? {selectable: true}
    : {};
}

/** A selectable document's hold belongs to the system selection: a link span consumes it and opens nothing (R1, R2). */
const SELECTION_HOLD = () => undefined;

/** The heading level a `#` depth draws at, shifted by headingLevelStart and clamped to 6 (core). */
export function headingLevel(depth: number, start: HeadingLevel): HeadingLevel {
  return Math.min(6, depth + start - 1) as HeadingLevel;
}

/** A link inside a sentence: a span of the paragraph's RN Text, pressable, with the link role. */
function InlineLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useMarkdownStyles();
  const openURL = useOpenURL();
  const {onLinkClick, isSelectable} = React.useContext(MarkdownRenderContext);
  const [isPressed, setPressed] = React.useState(false);
  // The shared press controller (platform/pressController): a moving or slid-off press does not open the link.
  const press = usePressControl({
    onPress: () => {
      onLinkClick?.(href);
      openURL(href);
    },
    onPressIn: () => setPressed(true),
    onPressOut: () => setPressed(false),
    // a11y-alternative: the hold only opens React Native's own `selectable` text affordance — Android's selection (TalkBack's
    // selection controls and Copy), iOS's Copy menu — and the text itself is read; a Copy action for iOS is a follow-up.
    ...(isSelectable === true ? {onLongPress: SELECTION_HOLD} : null),
  });
  return (
    <RNText
      accessibilityRole="link"
      suppressHighlighting
      {...textPressProps(press)}
      style={[s.link, isPressed && s.linkPressed]}>
      {children}
    </RNText>
  );
}

/** Inline nodes as RN Text spans (they must sit inside an RN Text). */
export function Spans({
  nodes,
}: {
  nodes: readonly InlineNode[];
}): React.JSX.Element {
  const s = useMarkdownStyles();
  return (
    <>
      {nodes.map((node, index) => {
        switch (node.type) {
          case 'text':
            return node.value;
          case 'softbreak':
            return ' ';
          case 'break':
            return '\n';
          case 'strong':
          case 'emphasis':
          case 'delete':
            return (
              <RNText key={index} style={s[node.type]}>
                <Spans nodes={node.children} />
              </RNText>
            );
          case 'code':
            return (
              <Code key={index} color="inherit">
                {node.value}
              </Code>
            );
          case 'link':
            return isAcceptedHref(node.href) ? (
              <InlineLink key={index} href={node.href}>
                <Spans nodes={node.children} />
              </InlineLink>
            ) : (
              <Spans key={index} nodes={node.children} />
            );
          case 'image':
            // An image inside a sentence keeps its alt words in place (block images draw on their own line).
            return node.alt;
          default:
            return null;
        }
      })}
    </>
  );
}

/** The prose text style: the surrounding owner's (a Blockquote, a Banner) when it publishes one, else body. */
function useProseStyle(): {
  style: TextStyle | readonly (TextStyle | undefined)[];
  inherited: boolean;
} {
  const s = useMarkdownStyles();
  const surrounding = useSurroundingText();
  const inherited = surrounding.textStyle !== undefined;
  const base = inherited ? surrounding.textStyle : s.paragraph;
  return {
    style: [
      base,
      surrounding.color !== undefined ? {color: surrounding.color} : undefined,
    ],
    inherited,
  };
}

export function Prose({
  nodes,
  style,
}: {
  nodes: readonly InlineNode[];
  style?: TextStyle;
}): React.JSX.Element {
  const prose = useProseStyle();
  const selectable = useSelectable();
  return (
    <RNText
      style={[prose.style, style]}
      {...(prose.inherited ? null : textRamp('body'))}
      {...selectable}>
      <Spans nodes={nodes} />
    </RNText>
  );
}

function MarkdownImage({
  src,
  alt,
  title,
}: {
  src: string;
  alt: string;
  title: string | undefined;
}): React.JSX.Element | null {
  const s = useMarkdownStyles();
  const strings = useStrings();
  const {images} = React.useContext(MarkdownRenderContext);
  const [ratio, setRatio] = React.useState<number | null>(null);
  const [failed, setFailed] = React.useState(false);
  React.useEffect(() => {
    setFailed(false);
    setRatio(null);
  }, [src]);
  if (images === 'alt' || !isAcceptedImageSource(src) || failed) {
    // `images: 'alt'` (no request of any kind for content-authored Markdown), or core's unsafe-URL fallback: the image
    // is not loaded; its words stay readable in its place — the alt, else the title (the load path names it so too);
    // nothing when it has neither.
    const words = alt !== '' ? alt : (title ?? '');
    return words === '' ? null : (
      <RNText style={s.imageFallback} {...textRamp('supporting')}>
        {words}
      </RNText>
    );
  }
  // Named by its alt words (the title when alt is empty); decorative when it has neither.
  const label = composeLabel(strings, [alt === '' ? title : alt]);
  return (
    <Image
      // Content chose this URL: no device identity goes with the request (untrustedImageSource).
      source={untrustedImageSource(src)}
      resizeMode="contain"
      onLoad={event => {
        const {width, height} = event.nativeEvent.source;
        if (width > 0 && height > 0) {
          setRatio(width / height);
        }
      }}
      onError={() => setFailed(true)}
      {...screenReaderElementProps(label !== '')}
      {...(label !== ''
        ? {accessibilityRole: 'image' as const, accessibilityLabel: label}
        : null)}
      style={[s.image, {aspectRatio: ratio ?? IMAGE_PLACEHOLDER_RATIO}]}
    />
  );
}

function meaningful(nodes: readonly InlineNode[]): InlineNode[] {
  return nodes.filter(
    node =>
      !(
        node.type === 'softbreak' ||
        node.type === 'break' ||
        (node.type === 'text' && node.value.trim() === '')
      ),
  );
}

/** A paragraph whose only content is images draws them as block images. */
export function isImageParagraph(node: BlockNode): boolean {
  if (node.type !== 'paragraph') {
    return false;
  }
  const content = meaningful(node.children);
  return content.length > 0 && content.every(child => child.type === 'image');
}

function Paragraph({nodes}: {nodes: readonly InlineNode[]}): React.JSX.Element {
  const s = useMarkdownStyles();
  const {density, onLinkClick} = React.useContext(MarkdownRenderContext);
  const content = meaningful(nodes);
  if (content.length > 0 && content.every(child => child.type === 'image')) {
    return (
      <View style={s.gap[density]}>
        {content.map((child, index) =>
          child.type === 'image' ? (
            <MarkdownImage
              key={index}
              src={child.src}
              alt={child.alt}
              title={child.title}
            />
          ) : null,
        )}
      </View>
    );
  }
  const only = content.length === 1 ? content[0] : undefined;
  if (only?.type === 'link' && isAcceptedHref(only.href)) {
    // A link that is the whole paragraph is B06's Link: its own press target with the hit floor, audit and focus ring.
    const href = only.href;
    return (
      <Link
        href={href}
        hasUnderline
        onClick={() => onLinkClick?.(href)}
        {...(only.title === undefined ? null : {tooltip: only.title})}>
        {plainText(only.children)}
      </Link>
    );
  }
  return <Prose nodes={nodes} />;
}

function MarkdownHeading({
  depth,
  nodes,
}: {
  depth: number;
  nodes: readonly InlineNode[];
}): React.JSX.Element {
  const h = useHeadingStyles();
  const {headingLevelStart, isSelectable} = React.useContext(
    MarkdownRenderContext,
  );
  const level = headingLevel(depth, headingLevelStart);
  if (
    isSelectable !== true &&
    nodes.every(node => node.type === 'text' || node.type === 'softbreak')
  ) {
    return <Heading level={level}>{plainText(nodes)}</Heading>;
  }
  // Formatting or links inside the title, or a selectable document: the same heading type and header role, with spans
  // (library Heading takes words only and has no selection).
  return (
    <RNText
      accessibilityRole="header"
      {...textRamp({heading: level})}
      style={[h.root, h.level[`h${level}`], h.color.primary]}
      {...(isSelectable === true ? {selectable: true} : null)}>
      <Spans nodes={nodes} />
    </RNText>
  );
}

function ListMarker({
  ordered,
  number,
  delimiter,
  level,
  checked,
}: {
  ordered: boolean;
  number: number;
  delimiter: '.' | ')' | null;
  level: number;
  checked: boolean | null;
}): React.JSX.Element {
  const s = useMarkdownStyles();
  if (checked !== null) {
    // GFM task item: a read-only checkbox (core draws a disabled checkbox input), box drawn by B06's indicator.
    return (
      <View style={s.marker}>
        <View
          {...screenReaderElementProps()}
          accessibilityRole="checkbox"
          accessibilityState={{checked, disabled: true}}>
          <CheckboxIndicator
            state={checked ? 'checked' : 'unchecked'}
            size="sm"
          />
        </View>
      </View>
    );
  }
  if (ordered) {
    return (
      <View style={s.marker}>
        <RNText
          style={s.markerText}
          {...textRamp('body')}>{`${number}${delimiter ?? '.'}`}</RNText>
      </View>
    );
  }
  // A bullet carries no words: hidden from screen readers.
  return (
    <View
      style={s.marker}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <RNText style={s.markerText} {...textRamp('body')}>
        {BULLETS[level % BULLETS.length]}
      </RNText>
    </View>
  );
}

function List({
  node,
  level,
}: {
  node: Extract<BlockNode, {type: 'list'}>;
  level: number;
}): React.JSX.Element {
  const s = useMarkdownStyles();
  const {density} = React.useContext(MarkdownRenderContext);
  return (
    <View
      accessibilityRole="list"
      style={node.isTight ? s.list[density] : s.listLoose[density]}>
      {node.items.map((item: ListItem, index) => (
        <View key={index} style={s.item}>
          <ListMarker
            ordered={node.ordered}
            number={node.start + index}
            delimiter={node.delimiter}
            level={level}
            checked={item.checked}
          />
          <View style={[s.itemContent, s.gap[density]]}>
            {item.children.map((child, childIndex) => (
              <Block
                key={childIndex}
                node={child}
                level={child.type === 'list' ? level + 1 : level}
              />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/** Measured column widths by table words + text size (most recent last; a streamed reply's tables re-mount). */
const TABLE_WIDTHS = new Map<string, readonly number[]>();
const TABLE_WIDTHS_MAX = 32;

function Table({
  node,
}: {
  node: Extract<BlockNode, {type: 'table'}>;
}): React.JSX.Element {
  const s = useMarkdownStyles();
  const selectable = useSelectable();
  // Content-sized columns (demo-board gap; core's table is as wide as its content and scrolls sideways):
  // every cell first lays out at its natural width (up to the cell cap), then each column takes its widest cell. A
  // table narrower than its column fills it (columns grow from their widths); a wider one scrolls horizontally.
  const columns = Math.max(
    node.header.length,
    ...node.rows.map(row => row.length),
  );
  const natural = React.useRef<number[][]>([]);
  const [widths, setWidths] = React.useState<readonly number[] | null>(null);
  // Measured again only when the table's words or the reader's text size change: a streamed reply re-parses the document
  // on every chunk (new node objects), and a table that has stopped changing must keep its widths.
  // A remounted table (a re-parsed document can rebuild its blocks) with the same words reads its widths from a small
  // cache, so it draws at its measured size at once.
  const textScale = useAstryx().textScale;
  const signature = React.useMemo(
    () =>
      JSON.stringify([
        node.align,
        node.header.map(plainText),
        node.rows.map(row => row.map(plainText)),
      ]),
    [node],
  );
  // The widths depend on the words, the reader's text size, the theme's body type and the density.
  const {density} = React.useContext(MarkdownRenderContext);
  const typeKey = `${String(s.cellText.fontFamily)}/${String(s.cellText.fontSize)}/${density}`;
  const key = `${signature}\n${textScale}\n${typeKey}`;
  const cached = TABLE_WIDTHS.get(key);
  const measuredFor = React.useRef<string | null>(key);
  React.useEffect(() => {
    if (measuredFor.current === key) {
      return;
    }
    measuredFor.current = key;
    natural.current = [];
    setWidths(TABLE_WIDTHS.get(key) ?? null);
  }, [key]);
  const shownWidths = widths ?? cached ?? null;
  const measure =
    (row: number, column: number) => (event: LayoutChangeEvent) => {
      if (shownWidths !== null) {
        return;
      }
      (natural.current[row] ??= [])[column] = event.nativeEvent.layout.width;
      const rows = node.rows.length + 1;
      for (let r = 0; r < rows; r += 1) {
        const seen = natural.current[r];
        for (let c = 0; c < columns; c += 1) {
          if (seen === undefined || seen[c] === undefined) {
            return;
          }
        }
      }
      const next = Array.from({length: columns}, (_, c) =>
        Math.ceil(Math.max(...natural.current.map(seen => seen[c] ?? 0))),
      );
      TABLE_WIDTHS.set(key, next);
      if (TABLE_WIDTHS.size > TABLE_WIDTHS_MAX) {
        TABLE_WIDTHS.delete(TABLE_WIDTHS.keys().next().value as string);
      }
      setWidths(next);
    };
  const cell = (
    content: readonly InlineNode[] | undefined,
    row: number,
    column: number,
    isHeader: boolean,
  ) => {
    const align: TableAlign = node.align[column] ?? null;
    const width = shownWidths?.[column];
    return (
      <View
        key={column}
        style={[
          s.cell,
          width === undefined ? s.cellNatural : {width},
          column > 0 && s.cellDivider,
          s.cellAlign[align ?? 'start'],
        ]}
        {...(shownWidths === null ? {onLayout: measure(row, column)} : null)}>
        <RNText
          style={[
            s.cellText,
            isHeader && s.headerText,
            align === 'center' && s.cellTextCenter,
          ]}
          {...textRamp(isHeader ? 'label' : 'body')}
          {...selectable}>
          <Spans nodes={content ?? []} />
        </RNText>
      </View>
    );
  };
  const cells = (
    contents: ReadonlyArray<readonly InlineNode[]>,
    row: number,
    isHeader: boolean,
  ) =>
    Array.from({length: columns}, (_, column) =>
      cell(contents[column], row, column, isHeader),
    );
  return (
    <OwnedScrollView
      horizontal
      showsHorizontalScrollIndicator
      style={s.tableScroll}
      contentContainerStyle={s.tableScrollContent}>
      <View style={s.table}>
        <View style={[s.row, s.headerRow]}>{cells(node.header, 0, true)}</View>
        {node.rows.map((row, index) => (
          <View key={index} style={[s.row, s.rowDivider]}>
            {cells(row, index + 1, false)}
          </View>
        ))}
      </View>
    </OwnedScrollView>
  );
}

export function Block({
  node,
  level = 0,
}: {
  node: BlockNode;
  level?: number;
}): React.JSX.Element | null {
  const s = useMarkdownStyles();
  const {density, onCodeCopy} = React.useContext(MarkdownRenderContext);
  switch (node.type) {
    case 'heading':
      return <MarkdownHeading depth={node.depth} nodes={node.children} />;
    case 'paragraph':
      return <Paragraph nodes={node.children} />;
    case 'code':
      // Long lines wrap rather than scroll sideways (core's Markdown code block); no language word → CodeBlock's default.
      // Copy is CodeBlock's (the clipboard capability; drawn only with an engine), reported through onCodeCopy.
      return (
        <CodeBlock
          code={node.value}
          {...(node.language === undefined ? null : {language: node.language})}
          width="fill"
          isWrapped
          hasCopyButton
          {...(onCodeCopy ? {onCopy: () => onCodeCopy(node.value)} : null)}
        />
      );
    case 'blockquote':
      return (
        <Blockquote>
          <View style={s.gap[density]}>
            {node.children.map((child, index) => (
              <Block key={index} node={child} level={level} />
            ))}
          </View>
        </Blockquote>
      );
    case 'list':
      return <List node={node} level={level} />;
    case 'thematicBreak':
      return <Divider />;
    case 'table':
      return <Table node={node} />;
    case 'html':
      // Raw HTML is never rendered or executed: it is shown as the words it was written with.
      return <Prose nodes={[{type: 'text', value: node.value}]} />;
    default:
      return null;
  }
}
