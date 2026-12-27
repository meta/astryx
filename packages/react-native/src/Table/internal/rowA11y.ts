// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Table/internal/rowA11y.ts
 * @input A cell's content; the words each cell of a row reports; the column names the header row reports
 * @output `spokenWords` (the words a cell's content would be read as, or null when it holds a control or content the
 *   library cannot put into words) and the row context through which cells report them
 * @position Private to the Table group. React Native has no table, row,
 *   cell or column-header semantics on either platform (`role="row"`, `cell`, `columnheader` map to nothing), so a
 *   body row whose cells are all words is one element read "Name: Alice Chen, Role: Engineer, Status: Active"; a row
 *   holding a control keeps its cells separate (a merged element would swallow the control), each word cell named with
 *   its column. Header cells are headings.
 */
import React from 'react';

export {spokenWords} from '../../internal/spokenWords';

export interface RowCellsValue {
  /** A cell reports the words it is read as at its column (null: it holds a control); undefined when it unmounts. */
  report(index: number, words: string | null | undefined): void;
  /** The row is one element: its cells add no element of their own. */
  readonly isGrouped: boolean;
}

export const RowCellsContext = React.createContext<RowCellsValue | null>(null);
RowCellsContext.displayName = 'AstryxTableRowCellsContext';

export function useRowCells(): RowCellsValue | null {
  return React.useContext(RowCellsContext);
}

/** Reports `words` at `index` to the row (and, for a header cell, the column name to the table) while mounted. */
export function useReportWords(
  report:
    ((index: number, words: string | null | undefined) => void) | undefined,
  index: number,
  words: string | null,
): void {
  React.useEffect(() => {
    if (!report) {
      return undefined;
    }
    report(index, words);
    return () => report(index, undefined);
  }, [report, index, words]);
}
