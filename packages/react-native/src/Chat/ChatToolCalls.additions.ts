// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ChatToolCalls (rn-library.md section 4; authored by A §1.2: upstream has no components/ChatToolCalls.ts).
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ChatToolCalls',
  /** The tool-call block (one row, or the group with its summary); `id`/`isHidden` land on it. */
  baseTarget: 'root',
  /**
   * core's ChatToolCallItem, reduced to its portable fields. `node`, `stats` and `data` are left out: their web types
   * (a node descriptor, a free-form stats record, caller data) have no portable form; listed in the gaps.
   */
  types: {
    ChatToolCallItem: {
      name: {type: {kind: 'string'}, doc: 'Tool or function name.'},
      status: {
        type: {
          kind: 'enum',
          values: ['pending', 'running', 'complete', 'error'],
        },
        optional: true,
        doc: "Call state; 'complete' when omitted.",
      },
      target: {
        type: {kind: 'string'},
        optional: true,
        doc: 'What the tool acted on: a path, a command, a query.',
      },
      duration: {
        type: {kind: 'string'},
        optional: true,
        doc: 'Pre-formatted duration words ("120ms").',
      },
      additions: {type: {kind: 'number'}, optional: true, doc: 'Lines added.'},
      deletions: {
        type: {kind: 'number'},
        optional: true,
        doc: 'Lines removed.',
      },
      errorMessage: {
        type: {kind: 'string'},
        optional: true,
        doc: 'Shown for an error call.',
      },
      resultDetail: {
        type: {kind: 'content'},
        optional: true,
        doc: 'Inspectable output (a CodeBlock), behind a disclosure.',
      },
      key: {
        type: {kind: 'string'},
        optional: true,
        doc: 'Stable identity while streaming.',
      },
    },
  },
};
