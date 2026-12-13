// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expectTypeOf, it} from 'vitest';
import type {
  TableTreeRowMeta,
  UseTableTreeDataConfig,
} from '@astryxdesign/core/Table';

interface Row extends Record<string, unknown> {
  id: string;
}

type GetRowMeta = UseTableTreeDataConfig<Row>['getRowMeta'];

describe('useTableTreeData public contract', () => {
  it('accepts row meta without a position, as a pre-flattened or server-driven tree builds it', () => {
    expectTypeOf<{
      id: string;
      level: number;
      hasChildren: boolean;
      isExpanded: boolean;
    }>().toMatchTypeOf<TableTreeRowMeta>();

    const getRowMeta = (item: Row): TableTreeRowMeta | undefined => ({
      id: item.id,
      level: 0,
      hasChildren: false,
      isExpanded: false,
    });
    expectTypeOf(getRowMeta).toMatchTypeOf<GetRowMeta>();
  });

  it('accepts the position of a row in its sibling group when the caller supplies it', () => {
    expectTypeOf<{
      id: string;
      level: number;
      hasChildren: boolean;
      isExpanded: boolean;
      posInSet: number;
      setSize: number;
    }>().toMatchTypeOf<TableTreeRowMeta>();
  });
});
