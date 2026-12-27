// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/CodeBlock/internal/lines.tsx
 * @input A block's rows and how they look (styles, syntax colours, gutter, diff glyphs, wrapping)
 * @output `CodeLine`, one row (gutter number, diff glyph, coloured spans), and `LineChunk`, a run of `CHUNK_LINES`
 *   rows that mounts and is measured as one (lineWindow)
 * @position Private to CodeBlock. No row is an accessibility element: the block's code is one element (CodeBlock), so
 *   a chunk hides its rows from VoiceOver and TalkBack. Rows and chunks are memoized: a scroll that mounts a new chunk
 *   renders only that chunk.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {LayoutChangeEvent, TextStyle} from 'react-native';
import type {SyntaxColors} from '../../theme/syntaxTypes';
import type {useSyntaxTokenStyles} from '../../theme/SyntaxTheme.styles';
import {textRamp} from '../../theme/typography';
import type {useCodeBlockStyles} from '../CodeBlock.styles';
import type {DiffKind, Span} from './tokenize';
import {CHUNK_LINES} from './lineWindow';
import {wrapSpans} from './wrap';

export interface Row {
  readonly number: number;
  readonly raw: string;
  /** The lexer's spans: merged by role, or (with `wrap`) one per token, wrapped when the row mounts. */
  readonly spans: readonly Span[];
  /** A wrapped block's row: its spans are marked for wrapping (`internal/wrap`) when it renders. */
  readonly wrap?: true;
  readonly diff?: {kind: DiffKind; glyph: string};
}

/** What every row of one block shares (one object per render of the block, so memoized rows compare it once). */
export interface LineLook {
  readonly s: ReturnType<typeof useCodeBlockStyles>;
  readonly spans: ReturnType<typeof useSyntaxTokenStyles>;
  readonly colors: SyntaxColors;
  readonly codeStyle: TextStyle;
  readonly isWrapped: boolean;
  readonly isDiff: boolean;
  readonly hasLineNumbers: boolean;
  /** The gutter's width (dp) for the last line number's digits. */
  readonly gutterWidth: number;
}

export interface CodeLineProps {
  readonly row: Row;
  readonly look: LineLook;
  readonly isHighlighted: boolean;
  /** The hidden row that gives the lines their width (CodeBlock's width ruler), not one of the drawn rows. */
  readonly isRuler?: boolean;
}

export const CodeLine = React.memo(function CodeLine({
  row,
  look,
  isHighlighted,
}: CodeLineProps): React.JSX.Element {
  const {
    s,
    spans,
    colors,
    codeStyle,
    isWrapped,
    isDiff,
    hasLineNumbers,
    gutterWidth,
  } = look;
  // Wrapped spans are made per row as it mounts (pure per line), not for every line of the block up front.
  const drawn = React.useMemo(
    () => (row.wrap === true ? wrapSpans(row.spans) : row.spans),
    [row],
  );
  const diffRow =
    row.diff && row.diff.kind !== 'context'
      ? {
          backgroundColor:
            colors[row.diff.kind === 'header' ? 'diff-header' : row.diff.kind],
        }
      : undefined;
  const marker =
    row.diff?.kind === 'added'
      ? spans.addedMarker
      : row.diff?.kind === 'removed'
        ? spans.removedMarker
        : undefined;
  return (
    <View
      style={[
        s.line,
        isWrapped && s.lineWrapped,
        isHighlighted && s.highlighted,
        diffRow,
      ]}>
      {hasLineNumbers ? (
        <RNText
          style={[
            codeStyle,
            s.gutter,
            spans.punctuation,
            {minWidth: gutterWidth},
          ]}
          accessibilityElementsHidden
          importantForAccessibility="no">
          {row.number}
        </RNText>
      ) : null}
      {isDiff && row.diff?.kind !== 'header' ? (
        <RNText style={[codeStyle, s.glyph, marker]}>
          {row.diff?.glyph || ' '}
        </RNText>
      ) : null}
      <RNText
        style={[codeStyle, spans.variable, isWrapped && s.textWrapped]}
        {...textRamp('code')}>
        {drawn.length === 0
          ? ' '
          : drawn.map((span, index) => (
              <RNText
                key={index}
                style={span.role ? spans[span.role] : undefined}>
                {span.text}
              </RNText>
            ))}
      </RNText>
    </View>
  );
});

export interface LineChunkProps {
  readonly index: number;
  readonly rows: readonly Row[];
  readonly look: LineLook;
  readonly highlighted: ReadonlySet<number>;
  readonly onChunkLayout: (index: number, height: number) => void;
}

/** Rows `index * CHUNK_LINES` up to the next chunk, reporting their height. */
export const LineChunk = React.memo(function LineChunk({
  index,
  rows,
  look,
  highlighted,
  onChunkLayout,
}: LineChunkProps): React.JSX.Element {
  const start = index * CHUNK_LINES;
  const onLayout = React.useCallback(
    (event: LayoutChangeEvent) =>
      onChunkLayout(index, event.nativeEvent.layout.height),
    [index, onChunkLayout],
  );
  const drawn: React.ReactNode[] = [];
  for (let at = start; at < Math.min(rows.length, start + CHUNK_LINES); at++) {
    const row = rows[at]!;
    drawn.push(
      <CodeLine
        key={row.number}
        row={row}
        look={look}
        isHighlighted={highlighted.has(row.number)}
      />,
    );
  }
  return (
    <View
      onLayout={onLayout}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {drawn}
    </View>
  );
});

/** The row with the longest raw line: the hidden ruler that keeps the lines' width whichever chunks are mounted. */
export function longestRow(rows: readonly Row[]): Row | undefined {
  let longest: Row | undefined;
  for (const row of rows) {
    if (longest === undefined || row.raw.length > longest.raw.length) {
      longest = row;
    }
  }
  return longest;
}
