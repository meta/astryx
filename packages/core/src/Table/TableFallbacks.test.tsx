// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TableFallbacks.test.tsx
 * @input Uses vitest, @testing-library/react, Table and the fallback hooks
 * @output Parent fallback rules: data mode only, first declaration wins
 * @position Testing; validates component:Table FR26 in BaseTable.tsx
 */

import {cleanup, render} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {Table} from './Table';
import {TableBody} from './TableBody';
import {TableCell} from './TableCell';
import {TableRow} from './TableRow';
import {useTableLoadingState} from './plugins/loadingState/useTableLoadingState';

const columns = [{key: 'name', header: 'Name'}];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Table fallbacks (component:Table FR26)', () => {
  it('ignores a fallback in children mode, with one development warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Children() {
      const loading = useTableLoadingState({isLoading: true});
      return (
        <Table plugins={{loading}}>
          <TableBody>
            <TableRow>
              <TableCell>Only row</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      );
    }
    const {container} = render(<Children />);
    expect(container.querySelectorAll('tbody > tr')).toHaveLength(1);
    expect(container.querySelector('table')?.hasAttribute('aria-busy')).toBe(
      false,
    );
    expect(
      warn.mock.calls.filter(call => String(call[0]).includes('Children mode')),
    ).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('uses the first declaration of a kind and warns about the second', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Twice() {
      const first = useTableLoadingState({
        isLoading: true,
        placeholderRowCount: 2,
      });
      const second = useTableLoadingState({
        isLoading: true,
        placeholderRowCount: 7,
      });
      return <Table data={[]} columns={columns} plugins={{first, second}} />;
    }
    const {container} = render(<Twice />);
    expect(container.querySelectorAll('tbody > tr')).toHaveLength(2);
    expect(
      warn.mock.calls.filter(call =>
        String(call[0]).includes('Only the first loading fallback'),
      ),
    ).toHaveLength(1);
  });

  it('warns when one loading plugin is listed under two names', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function SameTwice() {
      const loading = useTableLoadingState({isLoading: true});
      return (
        <Table
          data={[]}
          columns={columns}
          plugins={{loading, again: loading}}
        />
      );
    }
    render(<SameTwice />);
    expect(
      warn.mock.calls.filter(call =>
        String(call[0]).includes('Only the first loading fallback'),
      ),
    ).toHaveLength(1);
  });

  it('renders the same output with an idle fallback as without one', () => {
    const data = [{name: 'Alpha'}, {name: 'Beta'}];
    function Idle() {
      const loading = useTableLoadingState({isLoading: false});
      return <Table data={data} columns={columns} plugins={{loading}} />;
    }
    const plain = render(<Table data={data} columns={columns} />).container
      .innerHTML;
    cleanup();
    expect(render(<Idle />).container.innerHTML).toBe(plain);
  });
});
