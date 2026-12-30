// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {
  Table,
  useTableRowsVirtualization,
  useTableSelection,
  useTableStickyColumns,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {dataTokenDefaults, tokenDefaults} from '@astryxdesign/core/theme';
import {
  heatmapBandPaint,
  TABLE_HEATMAP_RAMPS,
  useTableHeatmapColumns,
  type TableHeatmapColumn,
} from './useTableHeatmapColumns';

type Row = {id: number; region: string; sales: number | null; growth?: number};

const rows: Row[] = [
  {id: 1, region: 'North', sales: 0},
  {id: 2, region: 'South', sales: 20},
  {id: 3, region: 'East', sales: 45},
  {id: 4, region: 'West', sales: 70},
  {id: 5, region: 'Central', sales: 100},
  {id: 6, region: 'Island', sales: null},
];

const columns: TableColumn<Row>[] = [
  {key: 'region', header: 'Region'},
  {key: 'sales', header: 'Sales'},
];

function HeatmapTable({
  data = rows,
  heat,
  textOverflow,
}: {
  data?: Row[];
  heat: Record<string, TableHeatmapColumn<Row>>;
  textOverflow?: 'wrap' | 'truncate';
}) {
  const heatmap = useTableHeatmapColumns({data, columns: heat});
  return (
    <Table
      data={data}
      columns={columns}
      idKey="id"
      aria-label="Sales"
      plugins={{heatmap}}
      textOverflow={textOverflow}
    />
  );
}

function cellOf(region: string, key: string): HTMLElement {
  const row = screen.getByText(region).closest('tr');
  const index = columns.findIndex(column => column.key === key);
  const cell = row?.querySelectorAll('td')[index];
  if (!(cell instanceof HTMLElement)) {
    throw new Error(`No ${key} cell in the ${region} row`);
  }
  return cell;
}

function styleOf(cell: HTMLElement): string {
  return cell.getAttribute('style') ?? '';
}

const SALES = {sales: {ramp: 'blue'}} as const;

describe('useTableHeatmapColumns', () => {
  it('paints each value with the ramp band its place in the column range selects', () => {
    render(<HeatmapTable heat={SALES} />);
    expect(styleOf(cellOf('North', 'sales'))).toContain(
      'var(--color-data-blue-1)',
    );
    expect(styleOf(cellOf('South', 'sales'))).toContain(
      'var(--color-data-blue-2)',
    );
    expect(styleOf(cellOf('East', 'sales'))).toContain(
      'var(--color-data-blue-3)',
    );
    expect(styleOf(cellOf('West', 'sales'))).toContain(
      'var(--color-data-blue-4)',
    );
    expect(styleOf(cellOf('Central', 'sales'))).toContain(
      'var(--color-data-blue-5)',
    );
  });

  it('sets the text colour each band needs and keeps the value as text', () => {
    render(<HeatmapTable heat={SALES} />);
    const light = cellOf('North', 'sales');
    const dark = cellOf('Central', 'sales');
    expect(styleOf(light)).toContain('var(--color-on-light)');
    expect(styleOf(dark)).toContain('var(--color-on-dark)');
    expect(light).toHaveTextContent('0');
    expect(dark).toHaveTextContent('100');
  });

  it('chooses text with contrast-color() of the band and wraps a truncated value in Text', () => {
    render(<HeatmapTable heat={SALES} textOverflow="truncate" />);
    const light = cellOf('North', 'sales');
    const dark = cellOf('Central', 'sales');
    // The truncated value must use its own band's resolved background.
    // The browser suite checks the resulting color on the nested Text.
    expect(styleOf(light)).toContain(
      'contrast-color(var(--color-data-blue-1))',
    );
    expect(styleOf(dark)).toContain('contrast-color(var(--color-data-blue-5))');
    expect(within(dark).getByText('100')).not.toBe(dark);
  });

  it('leaves a missing value and every other column unpainted', () => {
    render(<HeatmapTable heat={SALES} />);
    expect(styleOf(cellOf('Island', 'sales'))).not.toContain('--color-data');
    for (const region of ['North', 'Central', 'Island']) {
      expect(styleOf(cellOf(region, 'region'))).not.toContain('--color-data');
    }
  });

  it('places values on a fixed domain and clamps values outside it', () => {
    render(<HeatmapTable heat={{sales: {domain: [10, 50]}}} />);
    // North (0) is below the domain and South (20) is a quarter of the way.
    expect(styleOf(cellOf('North', 'sales'))).toContain(
      'var(--color-data-blue-1)',
    );
    expect(styleOf(cellOf('South', 'sales'))).toContain(
      'var(--color-data-blue-2)',
    );
    expect(styleOf(cellOf('West', 'sales'))).toContain(
      'var(--color-data-blue-5)',
    );
  });

  it('paints both finite endpoints and the midpoint when the data span overflows', () => {
    render(
      <HeatmapTable
        data={[
          {id: 1, region: 'Low', sales: -Number.MAX_VALUE},
          {id: 2, region: 'Middle', sales: 0},
          {id: 3, region: 'High', sales: Number.MAX_VALUE},
        ]}
        heat={SALES}
      />,
    );
    expect(styleOf(cellOf('High', 'sales'))).toContain(
      'var(--color-data-blue-5)',
    );
    expect(styleOf(cellOf('Middle', 'sales'))).toContain(
      'var(--color-data-blue-3)',
    );
    expect(styleOf(cellOf('Low', 'sales'))).toContain(
      'var(--color-data-blue-1)',
    );
  });

  it('scales inside and clamps outside a fixed domain whose span overflows', () => {
    const high = Number.MAX_VALUE * 0.75;
    render(
      <HeatmapTable
        data={[
          {id: 1, region: 'Below', sales: -Number.MAX_VALUE},
          {id: 2, region: 'Lower', sales: -high / 2},
          {id: 3, region: 'Upper', sales: high / 2},
          {id: 4, region: 'Above', sales: Number.MAX_VALUE},
        ]}
        heat={{sales: {domain: [-high, high]}}}
      />,
    );
    for (const [region, band] of [
      ['Below', 1],
      ['Lower', 2],
      ['Upper', 4],
      ['Above', 5],
    ] as const) {
      expect(styleOf(cellOf(region, 'sales'))).toContain(
        `var(--color-data-blue-${band})`,
      );
    }
  });

  it('reads the value a getter returns and uses the ramp the column names', () => {
    render(
      <HeatmapTable
        heat={{
          sales: {
            ramp: 'orange',
            getValue: row => (row.sales == null ? null : 100 - row.sales),
          },
        }}
      />,
    );
    expect(styleOf(cellOf('North', 'sales'))).toContain(
      'var(--color-data-orange-5)',
    );
    expect(styleOf(cellOf('Central', 'sales'))).toContain(
      'var(--color-data-orange-1)',
    );
  });

  it('paints the lightest band when every value is the same', () => {
    const same = rows.map(row => ({...row, sales: 7}));
    render(<HeatmapTable data={same} heat={SALES} />);
    for (const region of ['North', 'Central', 'Island']) {
      expect(styleOf(cellOf(region, 'sales'))).toContain(
        'var(--color-data-blue-1)',
      );
    }
  });

  it('warns in development about a domain that is not an increasing pair', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const heat = {sales: {domain: [50, 50] as const}};
      const {rerender} = render(<HeatmapTable heat={heat} />);
      // New data rebuilds the scales but does not warn again.
      rerender(<HeatmapTable heat={heat} data={[...rows]} />);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain('domain');
      expect(styleOf(cellOf('North', 'sales'))).toContain(
        'var(--color-data-blue-1)',
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('scales a windowed table over all its rows, not only the mounted ones', () => {
    const many: Row[] = Array.from({length: 1000}, (_, index) => ({
      id: index,
      region: `Region ${index}`,
      sales: index,
    }));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Windowed() {
      const heatmap = useTableHeatmapColumns({data: many, columns: SALES});
      const rowsWindow = useTableRowsVirtualization({
        rowHeight: 32,
        initialViewportHeight: 320,
      });
      return (
        <div style={{height: 320}}>
          <Table
            data={many}
            columns={columns}
            idKey="id"
            aria-label="Sales"
            virtualization={rowsWindow}
            plugins={{heatmap}}
          />
        </div>
      );
    }
    try {
      render(<Windowed />);
      const table = screen.getByRole('table', {name: 'Sales'});
      const bodyRows = within(table).getAllByRole('row').slice(1);
      expect(bodyRows.length).toBeLessThan(100);
      expect(
        warn.mock.calls.some(call => String(call[0]).includes('Windowing')),
      ).toBe(false);
      // Row 150 of 1000 sits in the first fifth of the full range. A scale
      // over the mounted rows alone would put it in a darker band.
      const mounted = bodyRows.at(-1);
      const index = Number(
        mounted?.querySelector('td')?.textContent?.replace('Region ', ''),
      );
      expect(index).toBeLessThan(200);
      expect(
        styleOf(mounted?.querySelectorAll('td')[1] as HTMLElement),
      ).toContain('var(--color-data-blue-1)');
    } finally {
      warn.mockRestore();
    }
  });

  it('gives a pinned heat cell the band colour as its opaque base', () => {
    function Pinned() {
      const heatmap = useTableHeatmapColumns({data: rows, columns: SALES});
      const sticky = useTableStickyColumns<Row>({endKeys: ['sales']});
      return (
        <Table
          data={rows}
          columns={columns}
          idKey="id"
          aria-label="Sales"
          plugins={{sticky, heatmap}}
        />
      );
    }
    render(<Pinned />);
    expect(styleOf(cellOf('Central', 'sales'))).toContain(
      'table-sticky-background: var(--color-data-blue-5)',
    );
  });

  it('keeps selection working beside heat cells', () => {
    function Selectable() {
      const heatmap = useTableHeatmapColumns({data: rows, columns: SALES});
      const selection = useTableSelection<Row>({
        getIsItemSelected: row => row.id === 5,
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
      });
      return (
        <Table
          data={rows}
          columns={columns}
          idKey="id"
          aria-label="Sales"
          plugins={{selection, heatmap}}
        />
      );
    }
    render(<Selectable />);
    const row = screen.getByText('Central').closest('tr');
    expect(row).toHaveAttribute('aria-selected', 'true');
    const heatCell = within(row as HTMLElement)
      .getByText('100')
      .closest('td');
    expect(styleOf(heatCell as HTMLElement)).toContain(
      'var(--color-data-blue-5)',
    );
  });
});

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i =>
    channel(parseInt(hex.slice(i, i + 2), 16)),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

function modes(value: string): [light: string, dark: string] {
  const match = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/i.exec(value);
  if (match == null) {
    throw new Error(`Not a light-dark pair: ${value}`);
  }
  return [match[1], match[2]];
}

describe('heatmap band paint', () => {
  it('gives every band of every ramp text at 4.5:1 or more in light and dark mode', () => {
    const tokens: Record<string, string> = {
      ...tokenDefaults,
      ...dataTokenDefaults,
    };
    for (const ramp of TABLE_HEATMAP_RAMPS) {
      for (const band of [1, 2, 3, 4, 5] as const) {
        const paint = heatmapBandPaint(ramp, band);
        const backgrounds = modes(tokens[paint.backgroundToken]);
        const texts = modes(tokens[paint.textToken]);
        for (const mode of [0, 1]) {
          expect(
            contrast(backgrounds[mode], texts[mode]),
            `${ramp} band ${band} ${mode === 0 ? 'light' : 'dark'}`,
          ).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
