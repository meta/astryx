// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file codePieces.tsx
 * @input The text of a code span in a doc table cell.
 * @output The span's content, with each piece from codeBreaks.ts kept on
 *   one line, so the span breaks only between pieces.
 * @position InlineCode.tsx and inlineMarkdown.tsx render table-cell code
 *   with it.
 */

import * as stylex from '@stylexjs/stylex';
import {breakPieces, isSpace} from './codeBreaks';

const styles = stylex.create({
  piece: {
    whiteSpace: 'nowrap',
  },
});

export function CodePieces({text}: {text: string}) {
  return breakPieces(text).map((piece, i) =>
    isSpace(piece) ? (
      piece
    ) : (
      <span key={i} {...stylex.props(styles.piece)}>
        {piece}
      </span>
    ),
  );
}
