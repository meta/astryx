// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableTreeData.test.tsx
 * @input Uses vitest, @testing-library/react, Table components
 * @output Unit tests for the useTableTreeData plugin
 * @position Testing; validates tree column decoration, expander behavior,
 *   row ARIA, and the flat-data migration no-op
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, within, fireEvent} from '@testing-library/react';
import {createPortal} from 'react-dom';
import userEvent from '@testing-library/user-event';
import {useState} from 'react';
import {Table} from '../../Table';
import type {TableColumn} from '../../types';
import {useTableSelection, useTableSelectionState} from '../selection';
import {useTableSortableState} from '../sortable';
import {useTableTreeData} from './useTableTreeData';
import {useTableTreeState} from './useTableTreeState';
import type {UseTableTreeStateConfig} from './useTableTreeState';

// =============================================================================
// Test Data
// =============================================================================

interface FileRow extends Record<string, unknown> {
  id: string;
  name: string;
  size: number;
  children?: FileRow[];
}

const fileTree: FileRow[] = [
  {
    id: 'src',
    name: 'src',
    size: 0,
    children: [
      {
        id: 'components',
        name: 'components',
        size: 0,
        children: [{id: 'button', name: 'Button.tsx', size: 120}],
      },
      {id: 'utils', name: 'utils.ts', size: 40},
    ],
  },
  {id: 'readme', name: 'README.md', size: 10},
];

const columns: TableColumn<FileRow>[] = [
  {key: 'name', header: 'Name'},
  {key: 'size', header: 'Size'},
];

function TreeTable(
  props: Partial<UseTableTreeStateConfig<FileRow>> & {
    data?: FileRow[];
    hasExpandAllControl?: boolean;
    hasRowClickExpansion?: boolean;
    getRowLabel?: (item: FileRow) => string;
  },
) {
  const {
    hasExpandAllControl,
    hasRowClickExpansion,
    getRowLabel,
    ...stateProps
  } = props;
  const {visibleData, treeConfig} = useTableTreeState<FileRow>({
    data: props.data ?? fileTree,
    idKey: 'id',
    ...stateProps,
  });
  const tree = useTableTreeData({
    ...treeConfig,
    hasExpandAllControl,
    hasRowClickExpansion,
    getRowLabel,
  });

  return (
    <Table data={visibleData} columns={columns} idKey="id" plugins={{tree}} />
  );
}

/** All body rows (skips the header row). */
function getBodyRows(): HTMLElement[] {
  return screen.getAllByRole('row').slice(1);
}

function getRowByText(text: string): HTMLElement {
  const row = getBodyRows().find(r => within(r).queryByText(text));
  if (!row) {
    throw new Error(`no row containing "${text}"`);
  }
  return row;
}

// =============================================================================
// Expander button
// =============================================================================

describe('useTableTreeData — expander', () => {
  it('renders an "Expand row" button on collapsed expandable rows only', () => {
    render(<TreeTable />);

    const srcRow = getRowByText('src');
    expect(
      within(srcRow).getByRole('button', {name: 'Expand row'}),
    ).toBeInTheDocument();

    const readmeRow = getRowByText('README.md');
    expect(within(readmeRow).queryByRole('button')).toBeNull();
  });

  it('names top-level and nested expansion controls when getRowLabel is provided', () => {
    render(
      <TreeTable
        defaultExpandedIds={['src']}
        getRowLabel={item => item.name}
      />,
    );

    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Collapse src'}),
    ).toBeInTheDocument();
    expect(
      within(getRowByText('components')).getByRole('button', {
        name: 'Expand components',
      }),
    ).toBeInTheDocument();
  });

  it('falls back to the generic label when getRowLabel returns blank text', () => {
    render(<TreeTable getRowLabel={() => '   '} />);

    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Expand row'}),
    ).toBeInTheDocument();
  });

  it('updates expansion control names when getRowLabel changes', () => {
    const {rerender} = render(<TreeTable getRowLabel={item => item.name} />);

    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Expand src'}),
    ).toBeInTheDocument();

    rerender(<TreeTable getRowLabel={item => `Folder ${item.name}`} />);

    expect(
      within(getRowByText('src')).getByRole('button', {
        name: 'Expand Folder src',
      }),
    ).toBeInTheDocument();
  });

  it('expands children on click and relabels the button "Collapse row"', async () => {
    const user = userEvent.setup();
    render(<TreeTable />);

    expect(screen.queryByText('components')).toBeNull();

    await user.click(
      within(getRowByText('src')).getByRole('button', {name: 'Expand row'}),
    );

    expect(screen.getByText('components')).toBeInTheDocument();
    expect(screen.getByText('utils.ts')).toBeInTheDocument();
    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Collapse row'}),
    ).toBeInTheDocument();
  });

  it('collapses an expanded row on click, unmounting the subtree', async () => {
    const user = userEvent.setup();
    render(<TreeTable defaultExpandedIds={['src', 'components']} />);

    expect(screen.getByText('Button.tsx')).toBeInTheDocument();

    await user.click(
      within(getRowByText('src')).getByRole('button', {name: 'Collapse row'}),
    );

    expect(screen.queryByText('components')).toBeNull();
    expect(screen.queryByText('Button.tsx')).toBeNull();
    // Unmounted, not hidden: only roots + header remain.
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('sets aria-expanded on the expander button', async () => {
    const user = userEvent.setup();
    render(<TreeTable />);

    const button = within(getRowByText('src')).getByRole('button', {
      name: 'Expand row',
    });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await user.click(button);

    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Collapse row'}),
    ).toHaveAttribute('aria-expanded', 'true');
  });
});

// =============================================================================
// Whole-row-click expansion
// =============================================================================

describe('useTableTreeData — row-click expansion', () => {
  it('does not toggle on row click when hasRowClickExpansion is unset', async () => {
    const user = userEvent.setup();
    render(<TreeTable />);

    await user.click(within(getRowByText('src')).getByText('src'));

    // Row body click is inert by default: subtree stays collapsed.
    expect(screen.queryByText('components')).toBeNull();
    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Expand row'}),
    ).toBeInTheDocument();
  });

  it('expands an expandable row when its body is clicked', async () => {
    const user = userEvent.setup();
    render(<TreeTable hasRowClickExpansion />);

    await user.click(within(getRowByText('src')).getByText('src'));

    expect(screen.getByText('components')).toBeInTheDocument();
    expect(screen.getByText('utils.ts')).toBeInTheDocument();
    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Collapse row'}),
    ).toBeInTheDocument();
  });

  it('collapses an expanded row when its body is clicked', async () => {
    const user = userEvent.setup();
    render(<TreeTable hasRowClickExpansion defaultExpandedIds={['src']} />);

    expect(screen.getByText('components')).toBeInTheDocument();

    await user.click(within(getRowByText('src')).getByText('src'));

    expect(screen.queryByText('components')).toBeNull();
    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Expand row'}),
    ).toBeInTheDocument();
  });

  it('does not toggle when a leaf row body is clicked', async () => {
    const user = userEvent.setup();
    render(<TreeTable hasRowClickExpansion />);

    const before = screen.getAllByRole('row').length;
    await user.click(within(getRowByText('README.md')).getByText('README.md'));

    // Leaf has no expansion: row count is unchanged.
    expect(screen.getAllByRole('row')).toHaveLength(before);
  });

  it('toggles once when the chevron is clicked (no double-toggle via row click)', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    function SpyTree() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
        onToggleItem: item => {
          onToggle(item);
          treeConfig.onToggleItem(item);
        },
      });
      return (
        <Table
          data={visibleData}
          columns={columns}
          idKey="id"
          plugins={{tree}}
        />
      );
    }

    render(<SpyTree />);

    await user.click(
      within(getRowByText('src')).getByRole('button', {name: 'Expand row'}),
    );

    // The chevron stops propagation, so a chevron click toggles exactly once.
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(screen.getByText('components')).toBeInTheDocument();
  });

  it('does not toggle when an interactive control inside the row is clicked', async () => {
    const user = userEvent.setup();
    // Compose with selection: each row carries a checkbox in its own column.
    function TreeWithSelection() {
      const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        () => new Set(),
      );
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const {selectionConfig} = useTableSelectionState<FileRow>({
        data: visibleData,
        idKey: 'id',
        selectedKeys,
        setSelectedKeys,
      });
      const selection = useTableSelection<FileRow>(selectionConfig);
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <Table
          data={visibleData}
          columns={columns}
          idKey="id"
          plugins={{tree, selection}}
        />
      );
    }

    render(<TreeWithSelection />);

    const srcRow = getRowByText('src');
    const cells = within(srcRow).getAllByRole('cell');
    await user.click(within(cells[0]).getByRole('checkbox'));

    // Clicking the checkbox selects the row but must NOT expand it.
    expect(screen.queryByText('components')).toBeNull();
    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Expand row'}),
    ).toBeInTheDocument();
  });

  it('does not toggle when a contenteditable cell is clicked', async () => {
    const user = userEvent.setup();
    function TreeWithEditable() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <Table
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: item => (
                <div contentEditable data-testid={`editable-${item.id}`}>
                  {item.name}
                </div>
              ),
            },
          ]}
          idKey="id"
          plugins={{tree}}
        />
      );
    }
    render(<TreeWithEditable />);
    await user.click(screen.getByTestId('editable-src'));
    expect(screen.queryByText('components')).toBeNull();
  });

  it.each([
    ['a disclosure summary', 'summary'],
    ['a menu checkbox', 'menuitemcheckbox'],
    ['a menu radio', 'menuitemradio'],
  ] as const)(
    'does not toggle when %s inside the row is clicked',
    async (_name, kind) => {
      const user = userEvent.setup();
      function TreeWithControl() {
        const {visibleData, treeConfig} = useTableTreeState<FileRow>({
          data: fileTree,
          idKey: 'id',
        });
        const tree = useTableTreeData({
          ...treeConfig,
          hasRowClickExpansion: true,
        });
        return (
          <Table
            data={visibleData}
            columns={[
              {
                key: 'name',
                header: 'Name',
                renderCell: item =>
                  kind === 'summary' ? (
                    <details>
                      <summary data-testid={`control-${item.id}`}>
                        {item.name}
                      </summary>
                    </details>
                  ) : (
                    <span
                      role={kind}
                      aria-checked="false"
                      tabIndex={0}
                      data-testid={`control-${item.id}`}>
                      {item.name}
                    </span>
                  ),
              },
            ]}
            idKey="id"
            plugins={{tree}}
          />
        );
      }
      render(<TreeWithControl />);
      await user.click(screen.getByTestId('control-src'));
      expect(screen.queryByText('components')).toBeNull();
    },
  );

  it('does not toggle when a nested element inside contenteditable is clicked', async () => {
    const user = userEvent.setup();
    function TreeWithNestedEditable() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <Table
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: item => (
                <div contentEditable>
                  <span data-testid={`inner-${item.id}`}>{item.name}</span>
                </div>
              ),
            },
          ]}
          idKey="id"
          plugins={{tree}}
        />
      );
    }
    render(<TreeWithNestedEditable />);
    await user.click(screen.getByTestId('inner-src'));
    expect(screen.queryByText('components')).toBeNull();
  });

  it('toggles a row on a click when the whole table sits inside an editable region', async () => {
    const user = userEvent.setup();
    function TreeInEditable() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <div contentEditable suppressContentEditableWarning>
          <Table
            data={visibleData}
            columns={columns}
            idKey="id"
            plugins={{tree}}
          />
        </div>
      );
    }
    render(<TreeInEditable />);
    // The editable region is around the table, not a control in the row, so
    // the row's own click still toggles it.
    await user.click(within(getRowByText('src')).getByText('src'));
    expect(screen.getByText('components')).toBeInTheDocument();
  });

  it('still toggles on contenteditable="false"', async () => {
    const user = userEvent.setup();
    function TreeWithReadonly() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <Table
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: item => (
                <div
                  contentEditable="false"
                  data-testid={`readonly-${item.id}`}>
                  {item.name}
                </div>
              ),
            },
          ]}
          idKey="id"
          plugins={{tree}}
        />
      );
    }
    render(<TreeWithReadonly />);
    await user.click(screen.getByTestId('readonly-src'));
    expect(screen.getByText('components')).toBeInTheDocument();
  });

  it('toggles on a click from portalled cell content', async () => {
    // The menu renders outside the row, but tree keeps its released
    // behavior until its owner opts into the portal check, so the press
    // still toggles the row.
    const user = userEvent.setup();
    function TreeWithMenu() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <Table
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: item => (
                <>
                  {item.name}
                  {createPortal(
                    <span data-testid={`menu-${item.id}`}>Row menu</span>,
                    document.body,
                  )}
                </>
              ),
            },
          ]}
          idKey="id"
          plugins={{tree}}
        />
      );
    }
    render(<TreeWithMenu />);
    await user.click(screen.getByTestId('menu-src'));
    expect(screen.getByText('components')).toBeInTheDocument();
  });

  it('toggles on a click inside a nested table', async () => {
    // A press in an inner row still toggles the outer row: tree keeps its
    // released behavior until its owner opts into the nested-row check.
    const user = userEvent.setup();
    function TreeWithNestedTable() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <Table
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: item => (
                <table>
                  <tbody>
                    <tr>
                      <td data-testid={`nested-${item.id}`}>{item.name}</td>
                    </tr>
                  </tbody>
                </table>
              ),
            },
          ]}
          idKey="id"
          plugins={{tree}}
        />
      );
    }
    render(<TreeWithNestedTable />);
    await user.click(screen.getByTestId('nested-src'));
    expect(screen.getByText('components')).toBeInTheDocument();
  });

  it('toggles on a click on a read-only control', async () => {
    // The shared guard excludes read-only scopes, but tree keeps its
    // released behavior until its owner opts in.
    const user = userEvent.setup();
    function TreeWithReadonlyScope() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData({
        ...treeConfig,
        hasRowClickExpansion: true,
      });
      return (
        <Table
          data={visibleData}
          columns={[
            {
              key: 'name',
              header: 'Name',
              renderCell: item => (
                <span aria-readonly="true" data-testid={`ro-${item.id}`}>
                  {item.name}
                </span>
              ),
            },
          ]}
          idKey="id"
          plugins={{tree}}
        />
      );
    }
    render(<TreeWithReadonlyScope />);
    await user.click(screen.getByTestId('ro-src'));
    expect(screen.getByText('components')).toBeInTheDocument();
  });

  it('toggles when a selection anchored outside covers the row', async () => {
    // Only a selection starting inside the row suppresses the toggle: a
    // drag that starts elsewhere and covers the row still toggles it.
    render(<TreeTable hasRowClickExpansion />);
    const cell = within(getRowByText('src')).getByText('src');
    const outside = document.createElement('p');
    outside.textContent = 'elsewhere';
    document.body.appendChild(outside);
    const selection = {
      isCollapsed: false,
      anchorNode: outside.firstChild,
      rangeCount: 1,
      getRangeAt: () => ({
        collapsed: false,
        startContainer: outside.firstChild,
        endContainer: cell.firstChild ?? cell,
      }),
      toString: () => 'elsewheresrc',
    } as unknown as Selection;
    const spy = vi.spyOn(document, 'getSelection').mockReturnValue(selection);
    try {
      fireEvent.click(cell);
      expect(screen.getByText('components')).toBeInTheDocument();
    } finally {
      spy.mockRestore();
      outside.remove();
    }
  });

  it('is a no-op on flat data even when hasRowClickExpansion is set', async () => {
    const user = userEvent.setup();
    const flat: FileRow[] = [
      {id: 'a', name: 'a.txt', size: 1},
      {id: 'b', name: 'b.txt', size: 2},
    ];
    render(<TreeTable data={flat} hasRowClickExpansion />);

    const before = screen.getAllByRole('row').length;
    await user.click(within(getRowByText('a.txt')).getByText('a.txt'));

    expect(screen.getAllByRole('row')).toHaveLength(before);
  });
});

// =============================================================================
// Row ARIA
// =============================================================================

describe('useTableTreeData — row ARIA', () => {
  it('follows the disclosure pattern: rows carry no aria-level', () => {
    render(<TreeTable defaultExpandedIds={['src', 'components']} />);

    for (const row of getBodyRows()) {
      expect(row).not.toHaveAttribute('aria-level');
    }
  });

  it("links an expanded row's expander to its child rows with aria-controls", () => {
    render(<TreeTable defaultExpandedIds={['src']} />);

    const expander = within(getRowByText('src')).getByRole('button', {
      name: 'Collapse row',
    });
    const ids = (expander.getAttribute('aria-controls') ?? '').split(' ');
    expect(ids.map(id => document.getElementById(id))).toEqual([
      getRowByText('components'),
      getRowByText('utils.ts'),
    ]);
    expect(
      within(getRowByText('components')).getByRole('button', {
        name: 'Expand row',
      }),
    ).not.toHaveAttribute('aria-controls');
  });

  it('gives rows with similar ids distinct DOM ids', () => {
    const data: FileRow[] = [
      {
        id: 'root',
        name: 'root',
        size: 0,
        children: [
          {id: 'src/a', name: 'slash', size: 1},
          {id: 'src_47a', name: 'underscore', size: 2},
        ],
      },
    ];
    render(<TreeTable data={data} defaultExpandedIds={['root']} />);

    const expander = within(getRowByText('root')).getByRole('button', {
      name: 'Collapse row',
    });
    const ids = (expander.getAttribute('aria-controls') ?? '').split(' ');
    expect(new Set(ids).size).toBe(2);
    expect(ids.map(id => document.getElementById(id))).toEqual([
      getRowByText('slash'),
      getRowByText('underscore'),
    ]);
  });

  it('expands and collapses from the keyboard', async () => {
    const user = userEvent.setup();
    render(<TreeTable />);

    const expander = within(getRowByText('src')).getByRole('button', {
      name: 'Expand row',
    });
    expander.focus();
    await user.keyboard('{Enter}');
    expect(expander).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('components')).toBeInTheDocument();
    const ids = (expander.getAttribute('aria-controls') ?? '').split(' ');
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      expect(document.getElementById(id)).not.toBeNull();
    }

    await user.keyboard(' ');
    expect(expander).toHaveAttribute('aria-expanded', 'false');
    expect(expander).not.toHaveAttribute('aria-controls');
    expect(screen.queryByText('components')).toBeNull();
  });

  it('body rows carry no aria-expanded; the expander button does', () => {
    render(<TreeTable defaultExpandedIds={['src']} />);

    for (const row of getBodyRows()) {
      expect(row).not.toHaveAttribute('aria-expanded');
    }
    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Collapse row'}),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(getRowByText('components')).getByRole('button', {
        name: 'Expand row',
      }),
    ).toHaveAttribute('aria-expanded', 'false');
  });
});

// =============================================================================
// Migration no-op (flat data)
// =============================================================================

describe('useTableTreeData — flat data is a no-op', () => {
  const flat: FileRow[] = [
    {id: 'a', name: 'alpha', size: 1},
    {id: 'b', name: 'beta', size: 2},
  ];

  it('renders no expanders, spacers, or tree ARIA for flat data', () => {
    render(<TreeTable data={flat} />);

    expect(screen.queryByRole('button')).toBeNull();
    for (const row of getBodyRows()) {
      expect(row).not.toHaveAttribute('aria-level');
      expect(row).not.toHaveAttribute('aria-expanded');
    }
  });

  it('renders first-column cell content identically to a plugin-free Table', () => {
    const {container: withPlugin} = render(<TreeTable data={flat} />);
    const pluginCell = withPlugin.querySelector('tbody td');

    const {container: without} = render(
      <Table data={flat} columns={columns} idKey="id" />,
    );
    const plainCell = without.querySelector('tbody td');

    expect(pluginCell).toBeTruthy();
    expect(plainCell).toBeTruthy();
    expect(pluginCell?.innerHTML).toBe(plainCell?.innerHTML);
  });
});

// =============================================================================
// Stability across data-shape changes
// =============================================================================

describe('useTableTreeData — stability when the data shape changes', () => {
  const flat: FileRow[] = [
    {id: 'a', name: 'alpha', size: 1},
    {id: 'b', name: 'beta', size: 2},
  ];

  it('does not remount the table when flat data becomes nested', () => {
    const {container, rerender} = render(<TreeTable data={flat} />);
    const tableBefore = container.querySelector('table');

    rerender(<TreeTable data={fileTree} />);

    expect(container.querySelector('table')).toBe(tableBefore);
    // The tree affordance appears without a remount.
    expect(
      screen.getAllByRole('button', {name: 'Expand row'}).length,
    ).toBeGreaterThan(0);
  });

  it('does not warn about an empty plugin for flat data', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<TreeTable data={flat} />);
      const pluginWarnings = warn.mock.calls.filter(args =>
        String(args[0]).includes('no transform methods'),
      );
      expect(pluginWarnings).toHaveLength(0);
    } finally {
      warn.mockRestore();
    }
  });

  it('removes tree ARIA from rows when nested data becomes flat', () => {
    const {rerender} = render(
      <TreeTable data={fileTree} defaultExpandedIds={['src']} />,
    );
    expect(
      within(getRowByText('src')).getByRole('button', {name: 'Collapse row'}),
    ).toHaveAttribute('aria-controls');

    rerender(<TreeTable data={flat} />);

    for (const row of getBodyRows()) {
      expect(row).not.toHaveAttribute('aria-level');
      expect(row).not.toHaveAttribute('aria-expanded');
    }
  });
});

// =============================================================================
// Toggle batching
// =============================================================================

describe('useTableTreeState — batched toggles', () => {
  it('applies two different toggles landing in the same React batch', async () => {
    const user = userEvent.setup();

    function TwoTogglesTable() {
      const {visibleData, treeConfig, expandAll} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData(treeConfig);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              // Two commits in one event handler — one React batch.
              treeConfig.onToggleItem(fileTree[0]); // expand 'src'
              treeConfig.onToggleItem(fileTree[0].children![0]); // expand 'components'
            }}>
            expand two
          </button>
          <Table
            data={visibleData}
            columns={columns}
            idKey="id"
            plugins={{tree}}
          />
          <button type="button" onClick={expandAll}>
            noop
          </button>
        </>
      );
    }

    render(<TwoTogglesTable />);

    await user.click(screen.getByRole('button', {name: 'expand two'}));

    // Both toggles must survive the batch.
    expect(screen.getByText('components')).toBeInTheDocument();
    expect(screen.getByText('Button.tsx')).toBeInTheDocument();
  });
});

// =============================================================================
// Indentation
// =============================================================================

describe('useTableTreeData — indentation', () => {
  it('indents nested rows by calc(level * step) and leaves roots unindented', () => {
    render(<TreeTable defaultExpandedIds={['src', 'components']} />);

    const cellWrapper = (text: string) =>
      within(getRowByText(text)).getByText(text).closest('td')
        ?.firstElementChild as HTMLElement;

    expect(cellWrapper('src').getAttribute('style') ?? '').not.toContain(
      'calc',
    );
    expect(cellWrapper('components').getAttribute('style')).toContain(
      'calc(1 *',
    );
    expect(cellWrapper('Button.tsx').getAttribute('style')).toContain(
      'calc(2 *',
    );
  });

  it('respects the indent token size', () => {
    render(<TreeTable defaultExpandedIds={['src']} indent="lg" />);

    const wrapper = within(getRowByText('utils.ts'))
      .getByText('utils.ts')
      .closest('td')?.firstElementChild as HTMLElement;
    // lg maps to the --spacing-6 token
    expect(wrapper.getAttribute('style')).toContain('--spacing-6');
  });

  it('never indents with a physical inline padding (logical property lives in the StyleX class)', () => {
    // The indent is a StyleX dynamic style: the inline style carries only
    // the CSS variable with the calc value; the paddingInlineStart property
    // itself is compiled into the class. Guard against a regression to
    // physical inline padding, which would not mirror in RTL.
    render(<TreeTable defaultExpandedIds={['src']} />);

    const wrapper = within(getRowByText('utils.ts'))
      .getByText('utils.ts')
      .closest('td')?.firstElementChild as HTMLElement;
    const style = wrapper.getAttribute('style') ?? '';
    expect(style).toContain('calc(1 *');
    expect(style).not.toContain('padding-left');
    expect(style).not.toContain('margin-left');
  });

  it('supports deep nesting with no depth cap', () => {
    // a > b > c > d > e (levels 0..4)
    let node: FileRow = {id: 'e', name: 'leaf-e', size: 0};
    for (const id of ['d', 'c', 'b', 'a']) {
      node = {id, name: `node-${id}`, size: 0, children: [node]};
    }
    render(
      <TreeTable data={[node]} defaultExpandedIds={['a', 'b', 'c', 'd']} />,
    );

    const leafRow = getRowByText('leaf-e');
    expect(leafRow).not.toHaveAttribute('aria-level');
    expect(
      within(getRowByText('node-d')).getByRole('button', {
        name: 'Collapse row',
      }),
    ).toHaveAttribute('aria-controls', leafRow.id);
    const wrapper = within(leafRow).getByText('leaf-e').closest('td')
      ?.firstElementChild as HTMLElement;
    expect(wrapper.getAttribute('style')).toContain('calc(4 *');
  });
});

// =============================================================================
// treeColumnKey
// =============================================================================

describe('useTableTreeData — treeColumnKey', () => {
  it('moves the expander into the configured column', () => {
    render(<TreeTable treeColumnKey="size" />);

    const srcRow = getRowByText('src');
    const cells = within(srcRow).getAllByRole('cell');
    // name column carries no expander; size column does
    expect(within(cells[0]).queryByRole('button')).toBeNull();
    expect(
      within(cells[1]).getByRole('button', {name: 'Expand row'}),
    ).toBeInTheDocument();
  });

  it('falls back to the first column when the configured column is absent', () => {
    // e.g. columnSettings hid the configured tree column — the expander,
    // which carries the row's expansion state, must not vanish.
    render(<TreeTable treeColumnKey="not-a-column" />);

    const srcRow = getRowByText('src');
    const cells = within(srcRow).getAllByRole('cell');
    expect(
      within(cells[0]).getByRole('button', {name: 'Expand row'}),
    ).toBeInTheDocument();
  });
});

describe('useTableTreeData — default tree cell text', () => {
  interface EventRow extends Record<string, unknown> {
    id: string;
    when: Date;
    children?: EventRow[];
  }
  const rows: EventRow[] = [
    {
      id: 'broken',
      when: new Date('not a date'),
      children: [{id: 'nested', when: new Date('2024-01-01T00:00:00Z')}],
    },
    {id: 'valid', when: new Date('2024-03-01T00:00:00Z')},
  ];

  function EventTree() {
    const {visibleData, treeConfig} = useTableTreeState<EventRow>({
      data: rows,
      idKey: 'id',
      defaultExpandedIds: ['broken'],
    });
    const tree = useTableTreeData(treeConfig);
    return (
      <Table
        data={visibleData}
        columns={[
          {key: 'when', header: 'When'},
          {key: 'id', header: 'ID'},
        ]}
        idKey="id"
        plugins={{tree}}
      />
    );
  }

  it('renders the tree column like a plain column: empty for an Invalid Date, ISO text for a valid one', () => {
    render(<EventTree />);

    const brokenCell = within(getRowByText('broken')).getAllByRole('cell')[0];
    expect(brokenCell).not.toHaveTextContent('Invalid Date');
    expect(brokenCell).not.toHaveTextContent(/\d/);
    expect(
      within(getRowByText('nested')).getAllByRole('cell')[0],
    ).toHaveTextContent('2024-01-01T00:00:00.000Z');
    expect(
      within(getRowByText('valid')).getAllByRole('cell')[0],
    ).toHaveTextContent('2024-03-01T00:00:00.000Z');
  });
});

// =============================================================================
// Lazy loading
// =============================================================================

describe('useTableTreeData — lazy loading', () => {
  it('shows an expander before children exist and reveals them once loaded', async () => {
    const user = userEvent.setup();

    function LazyTable() {
      const [data, setData] = useState<FileRow[]>([
        {id: 'folder', name: 'folder', size: 0},
      ]);
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data,
        idKey: 'id',
        isItemExpandable: item => item.id === 'folder',
        onExpandedIdsChange: ids => {
          if (ids.has('folder')) {
            // Simulated fetch: children arrive after expansion.
            setData([
              {
                id: 'folder',
                name: 'folder',
                size: 0,
                children: [{id: 'lazy-child', name: 'lazy-child', size: 3}],
              },
            ]);
          }
        },
      });
      const tree = useTableTreeData(treeConfig);
      return (
        <Table
          data={visibleData}
          columns={columns}
          idKey="id"
          plugins={{tree}}
        />
      );
    }

    render(<LazyTable />);

    await user.click(screen.getByRole('button', {name: 'Expand row'}));

    expect(screen.getByText('lazy-child')).toBeInTheDocument();
  });
});

// =============================================================================
// Degenerate configurations
// =============================================================================

describe('useTableTreeData — degenerate configurations', () => {
  it('renders without crashing when the table has zero columns', () => {
    function ZeroColumnsTable() {
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
      });
      const tree = useTableTreeData(treeConfig);
      return (
        <Table data={visibleData} columns={[]} idKey="id" plugins={{tree}} />
      );
    }

    expect(() => render(<ZeroColumnsTable />)).not.toThrow();
  });

  it('updates the parent link in place when a row is reparented deeper', () => {
    const flat: FileRow[] = [
      {
        id: 'a',
        name: 'alpha',
        size: 0,
        children: [{id: 'k', name: 'kid', size: 1}],
      },
      {id: 'm', name: 'mover', size: 2},
    ];
    const nested: FileRow[] = [
      {
        id: 'a',
        name: 'alpha',
        size: 0,
        children: [
          {id: 'k', name: 'kid', size: 1},
          {id: 'm', name: 'mover', size: 2},
        ],
      },
    ];

    const {rerender} = render(
      <TreeTable data={flat} defaultExpandedIds={['a']} />,
    );
    const alphaExpander = () =>
      within(getRowByText('alpha')).getByRole('button', {
        name: 'Collapse row',
      });
    expect(alphaExpander().getAttribute('aria-controls')).toBe(
      getRowByText('kid').id,
    );

    rerender(<TreeTable data={nested} defaultExpandedIds={['a']} />);

    expect(alphaExpander().getAttribute('aria-controls')).toBe(
      `${getRowByText('kid').id} ${getRowByText('mover').id}`,
    );
  });
});

// =============================================================================
// Composition with selection
// =============================================================================

describe('useTableTreeData — composition with selection', () => {
  it('prepends the selection checkbox column before the tree column', () => {
    function ComposedTable() {
      const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        () => new Set(),
      );
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
        defaultExpandedIds: ['src'],
      });
      const {selectionConfig} = useTableSelectionState({
        data: visibleData,
        idKey: 'id',
        selectedKeys,
        setSelectedKeys,
      });
      const tree = useTableTreeData(treeConfig);
      const selection = useTableSelection(selectionConfig);
      return (
        <Table
          data={visibleData}
          columns={columns}
          idKey="id"
          plugins={{tree, selection}}
        />
      );
    }

    render(<ComposedTable />);

    const srcRow = getRowByText('src');
    const cells = within(srcRow).getAllByRole('cell');
    // Checkbox column first, then the tree (name) column with the expander.
    expect(within(cells[0]).getByRole('checkbox')).toBeInTheDocument();
    expect(
      within(cells[1]).getByRole('button', {name: 'Collapse row'}),
    ).toBeInTheDocument();
  });
});

// =============================================================================
// Composition with sorting
// =============================================================================

describe('useTableTreeData — composition with sorting', () => {
  it('sorts sibling groups via applySort without interleaving levels', () => {
    function SortedTree() {
      const {applySort} = useTableSortableState<FileRow>({
        data: fileTree,
        defaultSort: [{sortKey: 'name', direction: 'descending'}],
      });
      const {visibleData, treeConfig} = useTableTreeState<FileRow>({
        data: fileTree,
        idKey: 'id',
        defaultExpandedIds: ['src'],
        sortSiblings: applySort,
      });
      const tree = useTableTreeData(treeConfig);
      return (
        <Table
          data={visibleData}
          columns={columns}
          idKey="id"
          plugins={{tree}}
        />
      );
    }

    render(<SortedTree />);

    const names = getBodyRows().map(
      row => within(row).getAllByRole('cell')[0].textContent,
    );
    // Roots desc: src > README.md; src's children desc: utils.ts > components.
    // Children stay directly under their parent.
    expect(names).toEqual(['src', 'utils.ts', 'components', 'README.md']);
  });
});

// =============================================================================
// header expand-all control
// =============================================================================

describe('useTableTreeData: expand-all header control', () => {
  /** The header row is the first row; return its expand-all toggle if present. */
  function queryExpandAllButton(): HTMLElement | null {
    const headerRow = screen.getAllByRole('row')[0];
    return (
      within(headerRow).queryByRole('button', {name: /expand all/i}) ??
      within(headerRow).queryByRole('button', {name: /collapse all/i})
    );
  }

  it('renders no expand-all control by default', () => {
    render(<TreeTable defaultExpandedIds={['src']} />);
    expect(queryExpandAllButton()).toBeNull();
  });

  it('renders an "Expand all" toggle in the tree column header when enabled and collapsed', () => {
    render(<TreeTable hasExpandAllControl />);
    const headerRow = screen.getAllByRole('row')[0];
    expect(
      within(headerRow).getByRole('button', {name: /expand all/i}),
    ).toBeInTheDocument();
  });

  it('expands every row when the collapsed toggle is clicked', async () => {
    const user = userEvent.setup();
    render(<TreeTable hasExpandAllControl />);

    // Collapsed: only roots are visible.
    expect(getBodyRows()).toHaveLength(2);

    await user.click(
      within(screen.getAllByRole('row')[0]).getByRole('button', {
        name: /expand all/i,
      }),
    );

    // Every level is now visible.
    expect(
      getBodyRows().map(r => within(r).getByText(/.+/, {selector: 'td *'})),
    ).not.toHaveLength(2);
    expect(screen.getByText('Button.tsx')).toBeInTheDocument();
  });

  it('relabels the toggle "Collapse all" once everything is expanded', () => {
    render(
      <TreeTable
        hasExpandAllControl
        defaultExpandedIds={['src', 'components']}
      />,
    );
    const headerRow = screen.getAllByRole('row')[0];
    expect(
      within(headerRow).getByRole('button', {name: /collapse all/i}),
    ).toBeInTheDocument();
  });

  it('collapses back to roots when the expanded toggle is clicked', async () => {
    const user = userEvent.setup();
    render(
      <TreeTable
        hasExpandAllControl
        defaultExpandedIds={['src', 'components']}
      />,
    );
    expect(screen.getByText('Button.tsx')).toBeInTheDocument();

    await user.click(
      within(screen.getAllByRole('row')[0]).getByRole('button', {
        name: /collapse all/i,
      }),
    );

    expect(getBodyRows()).toHaveLength(2);
    expect(screen.queryByText('Button.tsx')).not.toBeInTheDocument();
  });

  it('marks the toggle aria-expanded=false in the indeterminate (partial) state', () => {
    // 'src' expanded but 'components' not: partially expanded.
    render(<TreeTable hasExpandAllControl defaultExpandedIds={['src']} />);
    const headerRow = screen.getAllByRole('row')[0];
    const toggle = within(headerRow).getByRole('button', {
      name: /expand all/i,
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not render the control for flat data even when enabled', () => {
    const flat: FileRow[] = [
      {id: 'a', name: 'A', size: 1},
      {id: 'b', name: 'B', size: 2},
    ];
    render(<TreeTable data={flat} hasExpandAllControl />);
    expect(queryExpandAllButton()).toBeNull();
  });

  it('renders the toggle inline with the header label, not stacked above it', () => {
    render(<TreeTable hasExpandAllControl />);
    const headerRow = screen.getAllByRole('row')[0];
    const toggle = within(headerRow).getByRole('button', {
      name: /expand all/i,
    });
    // The tree column's <th> holds the label text ('Name'). The bug was that
    // the toggle went into the `before` slot, which BaseTable renders as a
    // block sibling of the label, stacking the chevron ABOVE the title. The
    // fix wraps the label + toggle in one inline-flex container, so they must
    // share the same immediate parent (the toggle is a sibling of the label,
    // not in a separate stacked slot).
    const th = toggle.closest('th');
    expect(th).not.toBeNull();
    const label = within(th as HTMLElement).getByText('Name');
    const wrapper = label.parentElement as HTMLElement;
    expect(wrapper).toContainElement(toggle);
    // The toggle precedes the label within that shared wrapper (chevron sits
    // to the LEFT of the title). StyleX compiles the inline-flex layout to a
    // class on this wrapper; assert the class is present (real CSS is not
    // applied in jsdom, so we check the class hook, not computed display).
    expect(wrapper.className).not.toBe('');
    const kids = Array.from(wrapper.childNodes);
    expect(kids.indexOf(toggle)).toBeLessThan(
      kids.findIndex(n => n.textContent === 'Name' || n.contains(label)),
    );
  });
});
