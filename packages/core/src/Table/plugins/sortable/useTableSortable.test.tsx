// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableSortable.test.tsx
 * @input Uses vitest, @testing-library/react, Table components
 * @output Unit tests for useTableSortable plugin
 * @position Testing; validates sortable plugin implementation
 */

import {beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';
import {render, screen, fireEvent, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {useState, type ReactNode} from 'react';
import {Table} from '../../Table';
import {InternationalizationProvider} from '../../../i18n';
import type {TableColumn, TablePlugin} from '../../types';
import {useTableSortable, type TableSortState} from './useTableSortable';
import {useTableColumnResize} from '../columnResize/useTableColumnResize';
import {Divider} from '../../../Divider/Divider';
import type {ComponentIconMap} from '../../../Icon/index';
import {defineTheme} from '../../../theme/defineTheme';
import {Theme} from '../../../theme/Theme';
import {warmContextMenuSurface} from '../../../ContextMenu/__tests__/warmContextMenuSurface';

// Each open below shows a loaded menu.
beforeAll(warmContextMenuSurface, 20000);

// =============================================================================
// Test Data
// =============================================================================

interface User extends Record<string, unknown> {
  name: string;
  age: number;
  email: string;
}

const users: User[] = [
  {name: 'Alice', age: 30, email: 'alice@example.com'},
  {name: 'Bob', age: 25, email: 'bob@example.com'},
];

const sortableColumns: TableColumn<User>[] = [
  {key: 'name', header: 'Name', sortable: true},
  {key: 'age', header: 'Age', sortable: true},
  {key: 'email', header: 'Email'},
];

// =============================================================================
// Test Helpers
// =============================================================================

const EMPTY_SORT: TableSortState = [];

function SortableTable({
  columns = sortableColumns,
  data = users,
  initialSort = EMPTY_SORT,
  allowUnsortedState = false,
  isMultiSortEnabled = false,
  onSortChange: externalOnSortChange,
}: {
  columns?: TableColumn<User>[];
  data?: User[];
  initialSort?: TableSortState;
  allowUnsortedState?: boolean;
  isMultiSortEnabled?: boolean;
  onSortChange?: (sort: TableSortState) => void;
}) {
  const [sort, setSort] = useState<TableSortState>(initialSort);
  const handleSortChange = (newSort: TableSortState) => {
    setSort(newSort);
    externalOnSortChange?.(newSort);
  };

  const sortPlugin = useTableSortable<User>({
    sort,
    onSortChange: handleSortChange,
    allowUnsortedState,
    isMultiSortEnabled,
  });

  return <Table data={data} columns={columns} plugins={{sort: sortPlugin}} />;
}

// =============================================================================
// Rendering Tests
// =============================================================================

describe('useTableSortable', () => {
  describe('rendering', () => {
    it('gives a plain-text label its own direction, so a cut Latin label keeps its start', () => {
      render(
        <SortableTable
          columns={[
            {key: 'name', header: 'Name', sortable: true},
            {key: 'email', header: 'אימייל', sortable: true},
          ]}
        />,
      );
      expect(screen.getByText('Name')).toHaveAttribute('dir', 'ltr');
      expect(screen.getByText('אימייל')).toHaveAttribute('dir', 'rtl');
      expect(screen.getByRole('button', {name: 'Name'})).toBeInTheDocument();
    });

    it('renders sort icon for sortable columns', () => {
      render(<SortableTable />);

      // Sortable columns should have sort buttons
      expect(screen.getByRole('button', {name: 'Name'})).toBeInTheDocument();
      expect(screen.getByRole('button', {name: 'Age'})).toBeInTheDocument();

      // Non-sortable column should not have a sort button
      expect(
        screen.queryByRole('button', {name: 'Email'}),
      ).not.toBeInTheDocument();
    });

    it('renders ascending icon when sort state is ascending', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
        />,
      );

      const button = screen.getByRole('button', {name: 'Name'});
      expect(button).toBeInTheDocument();
      expect(button.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    });

    it('renders descending icon when sort state is descending', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'descending'}]}
        />,
      );

      const button = screen.getByRole('button', {name: 'Name'});
      expect(button.closest('th')).toHaveAttribute('aria-sort', 'descending');
    });

    it('renders unsorted icon when column is sortable but not in sort state', () => {
      render(<SortableTable />);

      const button = screen.getByRole('button', {name: 'Name'});
      expect(button.closest('th')).not.toHaveAttribute('aria-sort');
      expect(button).toHaveAccessibleDescription('Sort ascending');
    });

    it('renders no sort UI for columns without sortable config', () => {
      render(<SortableTable />);

      // Email column is not sortable
      expect(
        screen.queryByRole('button', {name: 'Email'}),
      ).not.toBeInTheDocument();
    });

    it('renders a Sort button named by the header content', () => {
      render(<SortableTable />);

      const button = screen.getByRole('button', {name: 'Name'});
      expect(button.tagName).toBe('BUTTON');
      expect(button).toHaveAttribute('type', 'button');
      expect(button).toHaveAccessibleName('Name');
    });

    it('renders rank badge in multi-sort mode', () => {
      render(
        <SortableTable
          isMultiSortEnabled
          initialSort={[
            {sortKey: 'name', direction: 'ascending'},
            {sortKey: 'age', direction: 'descending'},
          ]}
        />,
      );

      // Each rank sits beside its column's Sort button.
      expect(
        screen.getByRole('columnheader', {name: 'Name'}).textContent,
      ).toContain('1');
      expect(
        screen.getByRole('columnheader', {name: 'Age'}).textContent,
      ).toContain('2');
    });

    it('does not render rank badge in single-sort mode', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
        />,
      );

      const nameButton = screen.getByRole('button', {name: 'Name'});
      // Single sort has no priority: the name is the column text, and the
      // description gives only the next press.
      expect(nameButton).toHaveAccessibleName('Name');
      expect(nameButton).toHaveAccessibleDescription('Sort descending');
    });

    it('renders sort indicators when data is empty', () => {
      render(<SortableTable data={[]} />);

      expect(screen.getByRole('button', {name: 'Name'})).toBeInTheDocument();
    });

    it('uses custom sortKey from column config', () => {
      const columns: TableColumn<User>[] = [
        {key: 'name', header: 'Full Name', sortable: {sortKey: 'lastName'}},
      ];

      render(
        <SortableTable
          columns={columns}
          initialSort={[{sortKey: 'lastName', direction: 'ascending'}]}
        />,
      );

      const button = screen.getByRole('button', {name: 'Full Name'});
      expect(button.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    });

    it('uses column key as default sortKey', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
        />,
      );

      const button = screen.getByRole('button', {name: 'Name'});
      expect(button.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    });
  });

  // =============================================================================
  // Interaction Tests
  // =============================================================================

  describe('interactions', () => {
    it('clicking unsorted column calls onSortChange with ascending', async () => {
      const onSortChange = vi.fn();
      render(<SortableTable onSortChange={onSortChange} />);

      await userEvent.click(screen.getByRole('button', {name: 'Name'}));

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'ascending'},
      ]);
    });

    it('clicking ascending column toggles to descending', async () => {
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
          onSortChange={onSortChange}
        />,
      );

      await userEvent.click(screen.getByRole('button', {name: 'Name'}));

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'descending'},
      ]);
    });

    it('clicking descending column toggles to ascending (allowUnsortedState=false)', async () => {
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'descending'}]}
          onSortChange={onSortChange}
        />,
      );

      await userEvent.click(screen.getByRole('button', {name: 'Name'}));

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'ascending'},
      ]);
    });

    it('clicking descending column clears sort (allowUnsortedState=true)', async () => {
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'descending'}]}
          allowUnsortedState
          onSortChange={onSortChange}
        />,
      );

      await userEvent.click(screen.getByRole('button', {name: 'Name'}));

      expect(onSortChange).toHaveBeenCalledWith([]);
    });

    it('clicking different column replaces sort in single-sort mode', async () => {
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
          onSortChange={onSortChange}
        />,
      );

      await userEvent.click(screen.getByRole('button', {name: 'Age'}));

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'age', direction: 'ascending'},
      ]);
    });

    it('shift+click adds column to multi-sort', async () => {
      const user = userEvent.setup();
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
          isMultiSortEnabled
          onSortChange={onSortChange}
        />,
      );

      await user.keyboard('{Shift>}');
      await user.click(screen.getByRole('button', {name: 'Age'}));
      await user.keyboard('{/Shift}');

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'ascending'},
        {sortKey: 'age', direction: 'ascending'},
      ]);
    });

    it('shift+click toggles existing column in multi-sort', async () => {
      const user = userEvent.setup();
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[
            {sortKey: 'name', direction: 'ascending'},
            {sortKey: 'age', direction: 'ascending'},
          ]}
          isMultiSortEnabled
          onSortChange={onSortChange}
        />,
      );

      await user.keyboard('{Shift>}');
      await user.click(screen.getByRole('button', {name: 'Age'}));
      await user.keyboard('{/Shift}');

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'ascending'},
        {sortKey: 'age', direction: 'descending'},
      ]);
    });

    it('shift+click removes descending column in multi-sort (allowUnsortedState=true)', async () => {
      const user = userEvent.setup();
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[
            {sortKey: 'name', direction: 'ascending'},
            {sortKey: 'age', direction: 'descending'},
          ]}
          isMultiSortEnabled
          allowUnsortedState
          onSortChange={onSortChange}
        />,
      );

      await user.keyboard('{Shift>}');
      await user.click(screen.getByRole('button', {name: 'Age'}));
      await user.keyboard('{/Shift}');

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'ascending'},
      ]);
    });

    it('regular click in multi-sort mode replaces entire sort', async () => {
      const onSortChange = vi.fn();
      render(
        <SortableTable
          initialSort={[
            {sortKey: 'name', direction: 'ascending'},
            {sortKey: 'age', direction: 'descending'},
          ]}
          isMultiSortEnabled
          onSortChange={onSortChange}
        />,
      );

      await userEvent.click(screen.getByRole('button', {name: 'Age'}));

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'age', direction: 'ascending'},
      ]);
    });

    it('clicking non-sortable column header does nothing', () => {
      const onSortChange = vi.fn();
      render(<SortableTable onSortChange={onSortChange} />);

      // Email column header text should exist but not as a button
      expect(
        screen.queryByRole('button', {name: 'Email'}),
      ).not.toBeInTheDocument();
      expect(onSortChange).not.toHaveBeenCalled();
    });
  });

  // =============================================================================
  // Accessibility Tests
  // =============================================================================

  describe('accessibility', () => {
    it('sets aria-sort="ascending" on sorted ascending th', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
        />,
      );

      const headers = screen.getAllByRole('columnheader');
      const nameHeader = headers.find(h => h.textContent?.includes('Name'));
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending');
    });

    it('does not set aria-sort on unsorted columns', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
        />,
      );

      const headers = screen.getAllByRole('columnheader');
      const ageHeader = headers.find(h => h.textContent?.includes('Age'));
      expect(ageHeader).not.toHaveAttribute('aria-sort');
    });

    it('does not set aria-sort on non-sortable columns', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
        />,
      );

      const headers = screen.getAllByRole('columnheader');
      const emailHeader = headers.find(h => h.textContent?.includes('Email'));
      expect(emailHeader).not.toHaveAttribute('aria-sort');
    });

    it('names the sort button by its column text and keeps direction on the header (AST-020 FR15)', () => {
      render(
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
        />,
      );

      const button = screen.getByRole('button', {name: 'Name'});
      expect(button).not.toHaveAttribute('aria-label');
      const header = screen.getByRole('columnheader', {name: 'Name'});
      expect(header).toHaveAttribute('aria-sort', 'ascending');
    });

    it('sort button is keyboard accessible (Enter)', async () => {
      const onSortChange = vi.fn();
      render(<SortableTable onSortChange={onSortChange} />);

      const button = screen.getByRole('button', {name: 'Name'});
      button.focus();
      await userEvent.keyboard('{Enter}');

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'ascending'},
      ]);
    });

    it('sort button is keyboard accessible (Space)', async () => {
      const onSortChange = vi.fn();
      render(<SortableTable onSortChange={onSortChange} />);

      const button = screen.getByRole('button', {name: 'Name'});
      button.focus();
      await userEvent.keyboard(' ');

      expect(onSortChange).toHaveBeenCalledWith([
        {sortKey: 'name', direction: 'ascending'},
      ]);
    });

    it('describes each sort button with its priority while several columns sort', () => {
      render(
        <SortableTable
          isMultiSortEnabled
          initialSort={[
            {sortKey: 'name', direction: 'ascending'},
            {sortKey: 'age', direction: 'descending'},
          ]}
        />,
      );

      expect(
        screen.getByRole('button', {name: 'Name'}),
      ).toHaveAccessibleDescription('Sort descending Priority 1 of 2');
      expect(
        screen.getByRole('button', {name: 'Age'}),
      ).toHaveAccessibleDescription('Sort ascending Priority 2 of 2');
    });
  });

  // =============================================================================
  // Edge Case Tests
  // =============================================================================

  describe('edge cases', () => {
    it('handles sort state with key not matching any column', () => {
      expect(() =>
        render(
          <SortableTable
            initialSort={[{sortKey: 'nonexistent', direction: 'ascending'}]}
          />,
        ),
      ).not.toThrow();
    });

    it('handles empty sort array', () => {
      render(<SortableTable initialSort={[]} />);

      // All sortable columns should show unsorted state
      const nameButton = screen.getByRole('button', {name: 'Name'});
      const ageButton = screen.getByRole('button', {name: 'Age'});
      expect(nameButton).toBeInTheDocument();
      expect(ageButton).toBeInTheDocument();
    });

    it('plugin object is referentially stable across renders', () => {
      const plugins: ReturnType<typeof useTableSortable<User>>[] = [];

      function Capture() {
        const plugin = useTableSortable<User>({
          sort: [],
          onSortChange: () => {},
        });
        plugins.push(plugin);
        return null;
      }

      const {rerender} = render(<Capture />);
      rerender(<Capture />);

      expect(plugins[0]).toBe(plugins[1]);
    });

    it('works with no sortable columns', () => {
      const columns: TableColumn<User>[] = [
        {key: 'name', header: 'Name'},
        {key: 'age', header: 'Age'},
      ];

      expect(() => render(<SortableTable columns={columns} />)).not.toThrow();

      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('works with ReactNode header content', () => {
      const columns: TableColumn<User>[] = [
        {
          key: 'name',
          header: <span data-testid="custom-header">Custom Name</span>,
          sortable: true,
        },
      ];

      render(<SortableTable columns={columns} />);

      // A node header names the button by its own text, not the column key.
      const button = screen.getByRole('button', {name: 'Custom Name'});
      expect(button).toBeInTheDocument();
      expect(screen.getByTestId('custom-header')).toBeInTheDocument();
    });

    it('sort state with multiple entries but isMultiSortEnabled=false', () => {
      // State is source of truth — renders all entries even in single-sort mode
      // but click behavior is single-sort
      render(
        <SortableTable
          isMultiSortEnabled={false}
          initialSort={[
            {sortKey: 'name', direction: 'ascending'},
            {sortKey: 'age', direction: 'descending'},
          ]}
        />,
      );

      // Both columns should show their sort state
      const nameButton = screen.getByRole('button', {name: 'Name'});
      const ageButton = screen.getByRole('button', {name: 'Age'});
      expect(nameButton.closest('th')).toHaveAttribute(
        'aria-sort',
        'ascending',
      );
      expect(ageButton.closest('th')).toHaveAttribute(
        'aria-sort',
        'descending',
      );
    });
  });
});

// =============================================================================
// Context-menu actions (colocated with the sortable plugin)
// =============================================================================

describe('useTableSortable — context menu actions', () => {
  // jsdom doesn't implement the Popover API; mock it so the menu can "open"
  // and its items become queryable (as hidden).
  beforeEach(() => {
    HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
      this.setAttribute('popover-open', '');
      const event = new Event('toggle', {bubbles: false});
      Object.defineProperty(event, 'newState', {value: 'open'});
      this.dispatchEvent(event);
    });
    HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
      this.removeAttribute('popover-open');
      const event = new Event('toggle', {bubbles: false});
      Object.defineProperty(event, 'newState', {value: 'closed'});
      this.dispatchEvent(event);
    });
    const originalMatches = HTMLElement.prototype.matches;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (HTMLElement.prototype as any).matches = function (
      selector: string,
    ): boolean {
      if (selector === ':popover-open') {
        return this.hasAttribute('popover-open');
      }
      return originalMatches.call(this, selector);
    };
  });

  it('offers Sort ascending/descending on a sortable header, and Clear sort once sorted', () => {
    render(<SortableTable allowUnsortedState />);

    // Unsorted: asc + desc, no "Clear sort".
    fireEvent.contextMenu(screen.getByText('Name'));
    expect(
      screen.getAllByRole('menuitem', {name: 'Sort ascending', hidden: true})
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole('menuitem', {name: 'Sort descending', hidden: true})
        .length,
    ).toBeGreaterThan(0);
    expect(
      screen.queryByRole('menuitem', {name: 'Clear sort', hidden: true}),
    ).not.toBeInTheDocument();

    // Apply ascending → "Clear sort" now appears.
    fireEvent.click(
      screen.getAllByRole('menuitem', {
        name: 'Sort ascending',
        hidden: true,
      })[0],
    );
    fireEvent.contextMenu(screen.getByText('Name'));
    expect(
      screen.getAllByRole('menuitem', {name: 'Clear sort', hidden: true})
        .length,
    ).toBeGreaterThan(0);
  });

  it('resolves fresh actions on each open as sort state changes (lazy getter)', () => {
    const onSortChange = vi.fn();
    render(<SortableTable allowUnsortedState onSortChange={onSortChange} />);

    // Open (unsorted) and pick descending.
    fireEvent.contextMenu(screen.getByText('Name'));
    fireEvent.click(
      screen.getAllByRole('menuitem', {
        name: 'Sort descending',
        hidden: true,
      })[0],
    );
    expect(onSortChange).toHaveBeenLastCalledWith([
      {sortKey: 'name', direction: 'descending'},
    ]);

    // Re-open: the getter recomputes against the now-descending state, so
    // "Clear sort" is present and clicking it clears — proving the actions are
    // freshly derived on each open, not memoized from the first render.
    fireEvent.contextMenu(screen.getByText('Name'));
    const clear = screen.getAllByRole('menuitem', {
      name: 'Clear sort',
      hidden: true,
    });
    expect(clear.length).toBeGreaterThan(0);
    fireEvent.click(clear[0]);
    expect(onSortChange).toHaveBeenLastCalledWith([]);
  });
});

// =============================================================================
// i18n (the multi-sort priority description routes through the catalog)
// =============================================================================

describe('useTableSortable — i18n', () => {
  it('localizes the multi-sort priority description with ICU number args', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{
          fr: {
            '@astryx.table.sort.priority':
              'Priorité {rank, number} sur {total, number}',
          },
        }}>
        <SortableTable
          isMultiSortEnabled
          initialSort={[
            {sortKey: 'name', direction: 'ascending'},
            {sortKey: 'age', direction: 'descending'},
          ]}
        />
      </InternationalizationProvider>,
    );

    expect(
      screen.getByRole('button', {name: 'Name'}),
    ).toHaveAccessibleDescription(/Priorité 1 sur 2$/);
    expect(
      screen.getByRole('button', {name: 'Age'}),
    ).toHaveAccessibleDescription(/Priorité 2 sur 2$/);
  });
});

// =============================================================================
// Header Alignment
// =============================================================================

describe('useTableSortable — header alignment', () => {
  // A column's `align` lands as `textAlign` on the <th>, which cannot position
  // the contents of the full-width flex row (label and Sort button) the plugin
  // renders inside it. The plugin has to mirror the alignment onto the row's
  // main axis, or a numeric column gets a left-hugging header over
  // right-aligned figures.
  const rowFor = (name: RegExp) =>
    screen.getByRole('button', {name}).parentElement as HTMLElement;

  it('gives an end-aligned column a different header row style than a default one', () => {
    render(
      <SortableTable
        columns={[
          {key: 'name', header: 'Name', sortable: true},
          {key: 'age', header: 'Age', sortable: true, align: 'end'},
        ]}
      />,
    );

    expect(rowFor(/^age$/i).className).not.toBe(rowFor(/^name$/i).className);
  });

  it('gives a center-aligned column a different header row style than a default one', () => {
    render(
      <SortableTable
        columns={[
          {key: 'name', header: 'Name', sortable: true},
          {key: 'age', header: 'Age', sortable: true, align: 'center'},
        ]}
      />,
    );

    expect(rowFor(/^age$/i).className).not.toBe(rowFor(/^name$/i).className);
  });

  it('distinguishes end from center', () => {
    render(
      <SortableTable
        columns={[
          {key: 'name', header: 'Name', sortable: true, align: 'end'},
          {key: 'age', header: 'Age', sortable: true, align: 'center'},
        ]}
      />,
    );

    expect(rowFor(/^name$/i).className).not.toBe(rowFor(/^age$/i).className);
  });

  it('leaves a start-aligned column styled like an unaligned one', () => {
    render(
      <SortableTable
        columns={[
          {key: 'name', header: 'Name', sortable: true},
          {key: 'age', header: 'Age', sortable: true, align: 'start'},
        ]}
      />,
    );

    expect(rowFor(/^age$/i).className).toBe(rowFor(/^name$/i).className);
  });
});

describe('sort indicator icon slot', () => {
  // Label each shared icon's artwork, so a test reads which name rendered.
  const icons = {
    arrowUp: <span data-icon="arrowUp" />,
    arrowDown: <span data-icon="arrowDown" />,
    arrowsUpDown: <span data-icon="arrowsUpDown" />,
    chevronDown: <span data-icon="chevronDown" />,
    chevronRight: <span data-icon="chevronRight" />,
  };
  let themeCount = 0;

  function renderSorted(
    componentIcons?: ComponentIconMap<never>,
    initialSort: TableSortState = [{sortKey: 'name', direction: 'ascending'}],
  ) {
    const theme = defineTheme({
      name: `table-sort-slot-${themeCount++}`,
      icons,
      componentIcons,
    });
    render(
      <Theme theme={theme}>
        <SortableTable initialSort={initialSort} />
      </Theme>,
    );
  }

  const glyph = (name: string) =>
    screen
      .getByRole('button', {name})
      .querySelector('[data-icon]')
      ?.getAttribute('data-icon') ?? null;

  it('draws arrowUp, arrowDown, or arrowsUpDown by direction when the theme maps nothing', () => {
    renderSorted(undefined, [{sortKey: 'age', direction: 'descending'}]);
    expect(glyph('Age')).toBe('arrowDown');
    expect(glyph('Name')).toBe('arrowsUpDown');
    fireEvent.click(screen.getByRole('button', {name: 'Name'}));
    expect(glyph('Name')).toBe('arrowUp');
  });

  it('passes the direction to a slot function, with none for an unsorted column', () => {
    const slot = vi.fn(
      ({direction}: {direction: 'ascending' | 'descending' | 'none'}) =>
        direction === 'none'
          ? null
          : {
              icon:
                direction === 'ascending'
                  ? ('chevronRight' as const)
                  : ('chevronDown' as const),
            },
    );
    renderSorted({'table-sort-indicator': slot});

    expect(glyph('Name')).toBe('chevronRight');
    expect(glyph('Age')).toBeNull();
    expect(slot).toHaveBeenCalledWith({direction: 'ascending'});
    expect(slot).toHaveBeenCalledWith({direction: 'none'});
    fireEvent.click(screen.getByRole('button', {name: 'Name'}));
    expect(glyph('Name')).toBe('chevronDown');
    expect(slot).toHaveBeenCalledWith({direction: 'descending'});
  });

  it('hides only the glyph for null; sorting and aria-sort still work', () => {
    const onSortChange = vi.fn();
    const theme = defineTheme({
      name: `table-sort-slot-${themeCount++}`,
      componentIcons: {'table-sort-indicator': null},
    });
    render(
      <Theme theme={theme}>
        <SortableTable
          initialSort={[{sortKey: 'name', direction: 'ascending'}]}
          onSortChange={onSortChange}
        />
      </Theme>,
    );

    const button = screen.getByRole('button', {name: 'Name'});
    expect(button.querySelector('.astryx-icon')).toBeNull();
    expect(screen.getByRole('columnheader', {name: 'Name'})).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    fireEvent.click(button);
    expect(onSortChange).toHaveBeenCalledWith([
      {sortKey: 'name', direction: 'descending'},
    ]);
  });

  it('changes only the icon size for a size request', () => {
    renderSorted({'table-sort-indicator': {size: 'sm'}});

    const icon = screen
      .getByRole('button', {name: 'Name'})
      .querySelector('.astryx-icon');
    expect(icon).toHaveAttribute('data-size', 'sm');
    expect(glyph('Name')).toBe('arrowUp');
  });
});

describe('useTableSortable — the Sort button and its clickable header', () => {
  type Row = {id: string; name: string; age: number};
  const rows: Row[] = [
    {id: '1', name: 'Ada', age: 36},
    {id: '2', name: 'Grace', age: 45},
  ];

  function SortableTable({
    nameHeader = 'Name',
    isMultiSortEnabled = false,
    onSortChange,
  }: {
    nameHeader?: ReactNode;
    isMultiSortEnabled?: boolean;
    onSortChange?: (sort: TableSortState) => void;
  }) {
    const [sort, setSort] = useState<TableSortState>([]);
    const sortable = useTableSortable<Row>({
      sort,
      onSortChange: next => {
        onSortChange?.(next);
        setSort(next);
      },
      isMultiSortEnabled,
    });
    const columns: TableColumn<Row>[] = [
      {key: 'name', header: nameHeader, sortable: true},
      {key: 'age', header: 'Age', sortable: true},
    ];
    return <Table data={rows} columns={columns} plugins={{sortable}} />;
  }

  const legendHeader = (
    <span>
      Recent runs{' '}
      <button type="button" onClick={() => {}}>
        Legend
      </button>
    </span>
  );

  function headerCell(name: string): HTMLElement {
    return screen.getByRole('columnheader', {name});
  }

  it('makes the Sort button the header’s one tab stop', async () => {
    const user = userEvent.setup();
    render(<SortableTable />);
    await user.tab();
    expect(screen.getByRole('button', {name: 'Name'})).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', {name: 'Age'})).toHaveFocus();
  });

  it('sorts on a pointer click on the header’s label, outside the Sort button', async () => {
    const user = userEvent.setup();
    render(<SortableTable />);
    const label = screen.getByText('Name');
    expect(screen.getByRole('button', {name: 'Name'})).not.toContainElement(
      label,
    );
    expect(
      label.compareDocumentPosition(
        screen.getByRole('button', {name: 'Name'}),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await user.click(label);
    expect(headerCell('Name')).toHaveAttribute('aria-sort', 'ascending');
  });

  it('adds a column to a multi-sort on a Shift+click on its label', async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(<SortableTable isMultiSortEnabled onSortChange={onSortChange} />);
    await user.click(screen.getByText('Name'));
    await user.keyboard('{Shift>}');
    await user.click(screen.getByText('Age'));
    await user.keyboard('{/Shift}');
    expect(onSortChange).toHaveBeenLastCalledWith([
      {sortKey: 'name', direction: 'ascending'},
      {sortKey: 'age', direction: 'ascending'},
    ]);
  });

  it('describes the Sort button by the action its next press takes', async () => {
    const user = userEvent.setup();
    render(<SortableTable />);
    const button = screen.getByRole('button', {name: 'Name'});
    expect(button).toHaveAccessibleDescription('Sort ascending');
    await user.click(button);
    expect(button).toHaveAccessibleDescription('Sort descending');
    await user.click(button);
    expect(button).toHaveAccessibleDescription('Clear sort');
    await user.click(button);
    expect(headerCell('Name')).not.toHaveAttribute('aria-sort');
  });

  it('keeps a header’s own control outside the Sort button, and a click on it does not sort', async () => {
    const user = userEvent.setup();
    const onSortChange = vi.fn();
    render(
      <SortableTable nameHeader={legendHeader} onSortChange={onSortChange} />,
    );
    const legend = screen.getByRole('button', {name: 'Legend'});
    const sortButton = screen.getByRole('button', {name: 'Recent runs Legend'});
    expect(sortButton).not.toContainElement(legend);
    await user.click(legend);
    expect(onSortChange).not.toHaveBeenCalled();
    await user.click(screen.getByText('Recent runs'));
    expect(onSortChange).toHaveBeenCalledWith([
      {sortKey: 'name', direction: 'ascending'},
    ]);
  });

  it('sorts on a tap in the header cell’s padding, outside the label row', () => {
    render(<SortableTable />);
    const cell = headerCell('Name');
    fireEvent.pointerDown(cell, {pointerType: 'touch'});
    fireEvent.click(cell);
    expect(cell).toHaveAttribute('aria-sort', 'ascending');
  });

  it('does not sort on a mouse or pen click in the header cell’s padding, as on main', () => {
    render(<SortableTable />);
    const cell = headerCell('Name');
    // jsdom lays nothing out: give the cell a box with 8 px of padding.
    cell.style.padding = '8px';
    vi.spyOn(cell, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({x: 0, y: 0, width: 120, height: 40}),
    );
    for (const pointerType of ['mouse', 'pen']) {
      fireEvent.pointerDown(cell, {pointerType});
      fireEvent.click(cell, {clientX: 4, clientY: 20});
      expect(cell).not.toHaveAttribute('aria-sort');
    }
    // The content box outside the label row is the cell's own, as on main.
    fireEvent.pointerDown(cell, {pointerType: 'mouse'});
    fireEvent.click(cell, {clientX: 100, clientY: 20});
    expect(cell).toHaveAttribute('aria-sort', 'ascending');
    fireEvent.pointerDown(within(cell).getByText('Name'), {
      pointerType: 'mouse',
    });
    fireEvent.click(within(cell).getByText('Name'));
    expect(cell).toHaveAttribute('aria-sort', 'descending');
  });

  it('does not sort when a resize drag ends inside the header cell', () => {
    function ResizableSortTable() {
      const [sort, setSort] = useState<TableSortState>([]);
      const sortable = useTableSortable<Row>({sort, onSortChange: setSort});
      const columns: TableColumn<Row>[] = [
        {key: 'name', header: 'Name', sortable: true, resizable: true},
        {key: 'age', header: 'Age', sortable: true},
      ];
      const resize = useTableColumnResize<Row>({
        columns: columns as TableColumn<Record<string, unknown>>[],
      });
      return (
        <Table data={rows} columns={columns} plugins={{sortable, resize}} />
      );
    }
    render(<ResizableSortTable />);
    const cell = headerCell('Name');
    const handle = within(cell).getByRole('separator');
    fireEvent.pointerDown(handle);
    fireEvent.click(cell);
    expect(cell).not.toHaveAttribute('aria-sort');
  });

  it('puts a column’s sortable.buttonDataAttributes on its Sort button, and keeps its own', () => {
    function LabeledTable() {
      const sortable = useTableSortable<Row>({
        sort: [],
        onSortChange: () => {},
      });
      const columns: TableColumn<Row>[] = [
        {
          key: 'name',
          header: 'Name',
          sortable: {
            buttonDataAttributes: {
              'data-testid': 'sort-name',
              'data-logging-label': 'list.sort.name',
              'data-variant': 'primary',
              'data-size': 'lg',
              'data-elevation': 'high',
              'data-astryx-pressable': undefined,
              'data-astryx-press': 'on',
              'data-Variant': 'secondary',
              'data-ASTRYX-press-group-item': 'touch',
            },
          },
        },
        {key: 'age', header: 'Age', sortable: true},
      ];
      return <Table data={rows} columns={columns} plugins={{sortable}} />;
    }
    render(<LabeledTable />);
    const button = screen.getByRole('button', {name: 'Name'});
    expect(screen.getByTestId('sort-name')).toBe(button);
    expect(button).toHaveAttribute('data-logging-label', 'list.sort.name');
    expect(button).toHaveAttribute('data-variant', 'ghost');
    expect(button).toHaveAttribute('data-size', 'sm');
    expect(button).not.toHaveAttribute('data-elevation', 'high');
    expect(button).toHaveAttribute('data-astryx-pressable', '');
    expect(button).not.toHaveAttribute('data-astryx-press', 'on');
    expect(button).not.toHaveAttribute('data-astryx-press-group-item');
    expect(headerCell('Name')).not.toHaveAttribute('data-logging-label');
    expect(button).toHaveAttribute('aria-labelledby');
    expect(headerCell('Name')).not.toHaveAttribute('data-testid');
    expect(screen.getByRole('button', {name: 'Age'})).not.toHaveAttribute(
      'data-logging-label',
    );
  });

  it('names each Sort button by its own column when two columns share a sort key', async () => {
    function SharedKeyTable() {
      const [sort, setSort] = useState<TableSortState>([]);
      const sortable = useTableSortable<Row>({sort, onSortChange: setSort});
      const columns: TableColumn<Row>[] = [
        {key: 'name', header: 'Name', sortable: {sortKey: 'person'}},
        {key: 'age', header: 'Age', sortable: {sortKey: 'person'}},
      ];
      return <Table data={rows} columns={columns} plugins={{sortable}} />;
    }
    const user = userEvent.setup();
    render(<SharedKeyTable />);
    expect(screen.getByRole('button', {name: 'Name'})).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Age'})).toBeInTheDocument();
    expect(headerCell('Age')).toBeInTheDocument();
    // A click in the second column's cell presses that column's button.
    fireEvent.pointerDown(headerCell('Age'));
    await user.click(screen.getByText('Age'));
    expect(headerCell('Age')).toHaveAttribute('aria-sort', 'ascending');
  });

  it('sorts on a press that starts on a divider inside the header', () => {
    render(
      <SortableTable
        nameHeader={
          <span>
            Name <Divider orientation="vertical" />
          </span>
        }
      />,
    );
    const cell = headerCell('Name');
    const divider = within(cell).getByRole('separator');
    fireEvent.pointerDown(divider);
    fireEvent.click(divider);
    expect(cell).toHaveAttribute('aria-sort', 'ascending');
  });

  it.each([
    ['before', true],
    ['after', false],
  ] as const)(
    "runs another plugin's header click once for a click on the label, with that plugin listed %s sortable",
    async (_order, isListedFirst) => {
      const onHeaderClick = vi.fn();
      const headerClicks: TablePlugin<Row> = {
        transformHeaderCell: props => ({
          ...props,
          htmlProps: {
            ...props.htmlProps,
            onClick: event => {
              onHeaderClick();
              props.htmlProps.onClick?.(event);
            },
          },
        }),
      };
      function TableWithHeaderClicks() {
        const [sort, setSort] = useState<TableSortState>([]);
        const sortable = useTableSortable<Row>({sort, onSortChange: setSort});
        const columns: TableColumn<Row>[] = [
          {key: 'name', header: 'Name', sortable: true},
        ];
        return (
          <Table
            data={rows}
            columns={columns}
            plugins={
              isListedFirst
                ? {headerClicks, sortable}
                : {sortable, headerClicks}
            }
          />
        );
      }
      const user = userEvent.setup();
      render(<TableWithHeaderClicks />);
      await user.click(screen.getByText('Name'));
      expect(headerCell('Name')).toHaveAttribute('aria-sort', 'ascending');
      expect(onHeaderClick).toHaveBeenCalledTimes(1);
    },
  );

  it('does not warn for a header that holds its own control', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<SortableTable nameHeader={legendHeader} />);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
