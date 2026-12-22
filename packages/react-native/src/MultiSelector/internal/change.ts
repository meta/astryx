// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/MultiSelector/internal/change.ts
 * @input None (types)
 * @output MultiSelectorChange (core's creation descriptor) and MultiSelectorChangeArg, the second onChange argument
 * @position Imported by the generated MultiSelector contract through `typeImports`: a record that may be absent has
 *   no portable form (upstream's parser reads core's optional `change?` as required), so the argument type admits
 *   `undefined` here. Every change but a creation passes `undefined`, as core does.
 */
export interface MultiSelectorChange {
  readonly type: 'create';
  readonly query: string;
}

export type MultiSelectorChangeArg = MultiSelectorChange | undefined;
