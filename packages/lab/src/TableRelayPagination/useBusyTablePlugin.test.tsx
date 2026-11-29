// Copyright (c) Meta Platforms, Inc. and affiliates.

import {renderHook} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import type {TablePlugin, TableRenderProps} from '@astryxdesign/core/Table';
import {useBusyTablePlugin} from './useBusyTablePlugin';

const props: TableRenderProps = {htmlProps: {}, xstyle: []};

describe('useBusyTablePlugin', () => {
  it('keeps the table transform of the plugin it wraps', () => {
    const plugin: TablePlugin = {
      transformTable: next => ({
        ...next,
        htmlProps: {...next.htmlProps, 'aria-describedby': 'hint'},
      }),
    };
    const {result, rerender} = renderHook(
      ({isLoading}) => useBusyTablePlugin(plugin, isLoading),
      {initialProps: {isLoading: true}},
    );

    expect(result.current.transformTable?.(props).htmlProps).toEqual({
      'aria-describedby': 'hint',
      'aria-busy': true,
    });

    rerender({isLoading: false});
    expect(result.current.transformTable?.(props).htmlProps).toEqual({
      'aria-describedby': 'hint',
    });
  });
});
