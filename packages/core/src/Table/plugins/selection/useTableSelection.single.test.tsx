// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useTableSelection.single.test.tsx
 * @input useTableSingleSelection, useTableSelection, useTableSelectionState, Table
 * @output Tests for single selection: radios, the header cell and the one-key set
 * @position Test file; validates single selection through Table
 */

import {afterEach, describe, expect, expectTypeOf, it, vi} from 'vitest';
import {useState} from 'react';
import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Table} from '../../Table';
import {tableAccessibilityGrid} from '../accessibility/tableAccessibilityGrid';
import type {TableColumn} from '../../types';
import {useTableSelection} from './useTableSelection';
import type {UseTableSelectionConfig} from './useTableSelection';
import {useTableSelectionState} from './useTableSelectionState';
import {useTableSingleSelection} from './useTableSingleSelection';
import type {UseTableSingleSelectionConfig} from './useTableSingleSelection';

interface Plan extends Record<string, unknown> {
  id: string;
  name: string;
  isLegacy: boolean;
  isInternal: boolean;
}

const plans: Plan[] = [
  {id: 'basic', name: 'Basic', isLegacy: false, isInternal: false},
  {id: 'team', name: 'Team', isLegacy: false, isInternal: false},
  {id: 'legacy', name: 'Legacy', isLegacy: true, isInternal: false},
  {id: 'staff', name: 'Staff', isLegacy: false, isInternal: true},
];

const columns: TableColumn<Plan>[] = [{key: 'name', header: 'Plan'}];

const NO_KEYS: string[] = [];

function SinglePlanTable({
  initial = NO_KEYS,
  onChange,
  isGrid = false,
}: {
  isGrid?: boolean;
  initial?: string[];
  onChange?: (keys: Set<string>) => void;
}) {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
    new Set(initial),
  );
  const {selectionConfig} = useTableSelectionState<Plan>({
    data: plans,
    idKey: 'id',
    selectedKeys,
    setSelectedKeys: next => {
      setSelectedKeys(previous => {
        const value = typeof next === 'function' ? next(previous) : next;
        onChange?.(value);
        return value;
      });
    },
    getIsItemSelectable: plan => !plan.isInternal,
    getIsItemEnabled: plan => !plan.isLegacy,
    selectionMode: 'single',
  });
  const selection = useTableSingleSelection<Plan>({
    ...selectionConfig,
    getRowLabel: plan => plan.name,
  });
  return (
    <Table
      aria-label="Plans"
      accessibility={isGrid ? tableAccessibilityGrid : undefined}
      data={plans}
      columns={columns}
      idKey="id"
      plugins={{selection}}
    />
  );
}

function rowOf(name: string): HTMLTableRowElement {
  const row = screen.getByText(name).closest('tr');
  if (row == null) {
    throw new Error(`No row for ${name}`);
  }
  return row;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('useTableSelectionState with selectionMode: single', () => {
  function useSingle(initial: string[] = []) {
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
      new Set(initial),
    );
    const result = useTableSelectionState<Plan>({
      data: plans,
      idKey: 'id',
      selectedKeys,
      setSelectedKeys,
      getIsItemEnabled: plan => !plan.isLegacy,
      selectionMode: 'single',
    });
    return {...result, selectedKeys};
  }

  it('replaces the whole set when a row is chosen', () => {
    const {result} = renderHook(() => useSingle());
    act(() => {
      result.current.selectionConfig.onSelectItem({
        item: plans[0],
        isSelected: true,
      });
    });
    expect([...result.current.selectedKeys]).toEqual(['basic']);
    act(() => {
      result.current.selectionConfig.onSelectItem({
        item: plans[1],
        isSelected: true,
      });
    });
    expect([...result.current.selectedKeys]).toEqual(['team']);
  });

  it('drops a chosen disabled row when another row is chosen', () => {
    const {result} = renderHook(() => useSingle(['legacy']));
    act(() => {
      result.current.selectionConfig.onSelectItem({
        item: plans[0],
        isSelected: true,
      });
    });
    expect([...result.current.selectedKeys]).toEqual(['basic']);
  });

  it('removes the chosen key when asked to unselect it', () => {
    const {result} = renderHook(() => useSingle(['team']));
    act(() => {
      result.current.selectionConfig.onSelectItem({
        item: plans[1],
        isSelected: false,
      });
    });
    expect(result.current.selectedKeys.size).toBe(0);
  });

  it('is never all or indeterminate, and ignores select-all', () => {
    const {result} = renderHook(() => useSingle(['team']));
    const config = result.current.selectionConfig;
    expect(config.selectionMode).toBe('single');
    expect(config.getIsAllSelected()).toBe(false);
    expect(config.getIsIndeterminate?.()).toBe(false);
    act(() => {
      config.onSelectAll({isAllSelected: true});
    });
    expect([...result.current.selectedKeys]).toEqual(['team']);
  });

  it('is not all selected when its only row is chosen', () => {
    const {result} = renderHook(() => {
      const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        new Set(['basic']),
      );
      return useTableSelectionState<Plan>({
        data: plans.slice(0, 1),
        idKey: 'id',
        selectedKeys,
        setSelectedKeys,
        selectionMode: 'single',
      });
    });
    expect(result.current.selectionConfig.getIsAllSelected()).toBe(false);
  });

  it('warns once for a controlled set with two keys', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(() => useSingle(['basic', 'team']));
    expect(
      warn.mock.calls.filter(call =>
        call.join(' ').includes("selectionMode: 'single'"),
      ),
    ).toHaveLength(1);
  });

  it('treats an unknown mode as multiple', () => {
    const {result} = renderHook(() => {
      const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        new Set(['basic']),
      );
      const state = useTableSelectionState<Plan>({
        data: plans,
        idKey: 'id',
        selectedKeys,
        setSelectedKeys,
        selectionMode: 'one' as unknown as 'single',
      });
      return {...state, selectedKeys};
    });
    act(() => {
      result.current.selectionConfig.onSelectItem({
        item: plans[1],
        isSelected: true,
      });
    });
    expect([...result.current.selectedKeys].sort()).toEqual(['basic', 'team']);
    expect(result.current.selectionConfig.selectionMode).toBe('multiple');
  });
});

describe('useTableSingleSelection', () => {
  it('exposes a single choice and only selectable rows to an active grid', async () => {
    const user = userEvent.setup();
    render(<SinglePlanTable isGrid initial={['team']} />);
    expect(screen.getByRole('grid', {name: 'Plans'})).not.toHaveAttribute(
      'aria-multiselectable',
    );
    expect(rowOf('Team')).toHaveAttribute('aria-selected', 'true');
    expect(rowOf('Basic')).toHaveAttribute('aria-selected', 'false');
    expect(rowOf('Legacy')).toHaveAttribute('aria-selected', 'false');
    expect(rowOf('Staff')).not.toHaveAttribute('aria-selected');
    await user.click(screen.getByRole('radio', {name: 'Select Basic'}));
    expect(rowOf('Basic')).toHaveAttribute('aria-selected', 'true');
    expect(rowOf('Team')).toHaveAttribute('aria-selected', 'false');
  });

  it('lets grid arrows move focus without choosing and Space choose the focused radio', async () => {
    const user = userEvent.setup();
    render(<SinglePlanTable isGrid initial={['basic']} />);
    for (const radio of screen.getAllByRole('radio')) {
      expect(radio).toHaveAttribute('tabindex', '-1');
    }
    const basic = screen.getByRole('radio', {name: 'Select Basic'});
    const team = screen.getByRole('radio', {name: 'Select Team'});
    basic.focus();
    await user.keyboard('{ArrowDown}');
    expect(rowOf('Team')).toHaveFocus();
    expect(basic).toBeChecked();
    expect(team).not.toBeChecked();
    await user.keyboard('{ArrowRight}');
    expect(team).toHaveFocus();
    await user.keyboard(' ');
    expect(team).toBeChecked();
    expect(basic).not.toBeChecked();
  });

  it('renders a radio for each selectable row and no checkbox', () => {
    render(<SinglePlanTable />);
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    const radios = screen.getAllByRole('radio');
    expect(radios.map(radio => radio.getAttribute('aria-label'))).toEqual([
      'Select Basic',
      'Select Team',
      'Select Legacy',
    ]);
  });

  it('puts every radio of one Table in one group', () => {
    render(
      <>
        <SinglePlanTable />
        <SinglePlanTable />
      </>,
    );
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    const first = radios.slice(0, 3).map(radio => radio.name);
    const second = radios.slice(3).map(radio => radio.name);
    expect(new Set(first).size).toBe(1);
    expect(new Set(second).size).toBe(1);
    expect(first[0]).not.toBe('');
    expect(first[0]).not.toBe(second[0]);
  });

  it('gives each Table its own radio group when both reuse one plugin', async () => {
    const user = userEvent.setup();
    const onSelectItem = vi.fn();
    function SharedSelectionTables() {
      const selection = useTableSingleSelection<Plan>({
        getIsItemSelected: plan => plan.id === 'basic',
        getRowLabel: plan => plan.name,
        onSelectItem,
      });
      return (
        <>
          {['First', 'Second'].map(name => (
            <Table
              key={name}
              aria-label={name}
              data={plans.slice(0, 2)}
              columns={columns}
              idKey="id"
              plugins={{selection}}
            />
          ))}
        </>
      );
    }
    render(<SharedSelectionTables />);
    const first = within(screen.getByRole('table', {name: 'First'}));
    const second = within(screen.getByRole('table', {name: 'Second'}));
    const firstRadios = first.getAllByRole<HTMLInputElement>('radio');
    const secondRadios = second.getAllByRole<HTMLInputElement>('radio');
    expect(firstRadios[0].name).not.toBe('');
    expect(firstRadios[0].name).toBe(firstRadios[1].name);
    expect(secondRadios[0].name).toBe(secondRadios[1].name);
    expect(secondRadios[0].name).not.toBe(firstRadios[0].name);
    expect(firstRadios[0]).toBeChecked();
    expect(secondRadios[0]).toBeChecked();
    await user.click(secondRadios[1]);
    expect(firstRadios[0]).toBeChecked();
    expect(onSelectItem).toHaveBeenCalledWith({
      item: plans[1],
      isSelected: true,
    });
  });

  it('keeps every radio out of a surrounding form, so they stay one group', () => {
    render(
      <form aria-label="Plan">
        <SinglePlanTable />
      </form>,
    );
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios.length).toBeGreaterThan(1);
    for (const radio of radios) {
      expect(radio.form).toBeNull();
    }
  });

  it('gives the header cell no control and a hidden column name', () => {
    render(<SinglePlanTable />);
    const header = screen.getAllByRole('columnheader')[0];
    expect(header.querySelector('input, button')).toBeNull();
    expect(header).toHaveTextContent('Selection');
  });

  it('chooses one row, moving the row state with it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SinglePlanTable onChange={onChange} />);
    await user.click(screen.getByRole('radio', {name: 'Select Basic'}));
    await user.click(screen.getByRole('radio', {name: 'Select Team'}));
    expect(screen.getByRole('radio', {name: 'Select Team'})).toBeChecked();
    expect(screen.getByRole('radio', {name: 'Select Basic'})).not.toBeChecked();
    expect(rowOf('Team')).toHaveAttribute('aria-selected', 'true');
    expect(rowOf('Team')).toHaveAttribute('data-selected', 'selected');
    expect(rowOf('Basic')).not.toHaveAttribute('aria-selected');
    expect([...onChange.mock.lastCall![0]]).toEqual(['team']);
  });

  it('keeps a chosen radio chosen when it is pressed again', async () => {
    const user = userEvent.setup();
    render(<SinglePlanTable initial={['team']} />);
    await user.click(screen.getByRole('radio', {name: 'Select Team'}));
    expect(screen.getByRole('radio', {name: 'Select Team'})).toBeChecked();
    expect(rowOf('Team')).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps both rows of two controlled keys selected', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<SinglePlanTable initial={['basic', 'team']} />);
    expect(rowOf('Basic')).toHaveAttribute('aria-selected', 'true');
    expect(rowOf('Team')).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the radio of a disabled row focusable and unchoosable', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SinglePlanTable onChange={onChange} />);
    const legacy = screen.getByRole<HTMLInputElement>('radio', {
      name: 'Select Legacy',
    });
    expect(legacy).toHaveAttribute('aria-disabled', 'true');
    expect(legacy).not.toHaveAttribute('disabled');
    expect(
      screen.getByRole('radio', {name: 'Select Basic'}),
    ).not.toHaveAttribute('aria-disabled');
    act(() => legacy.focus());
    expect(legacy).toHaveFocus();
    await user.click(legacy);
    expect(onChange).not.toHaveBeenCalled();
    expect(legacy.checked).toBe(false);
    expect(rowOf('Legacy')).not.toHaveAttribute('aria-selected');
  });

  it('accepts the optional select-all callbacks in its options', () => {
    // These assertions run in the core typecheck.
    const options: UseTableSingleSelectionConfig<Plan> = {
      getIsItemSelected: () => false,
      onSelectItem: () => {},
      onSelectAll: () => {},
      getIsAllSelected: () => false,
      getIsIndeterminate: () => false,
    };
    expectTypeOf(options).toEqualTypeOf<UseTableSingleSelectionConfig<Plan>>();
    expectTypeOf<
      Pick<
        UseTableSingleSelectionConfig<Plan>,
        'onSelectAll' | 'getIsAllSelected' | 'getIsIndeterminate'
      >
    >().toEqualTypeOf<
      Partial<
        Pick<
          UseTableSelectionConfig<Plan>,
          'onSelectAll' | 'getIsAllSelected' | 'getIsIndeterminate'
        >
      >
    >();
  });

  it('never calls the select-all callbacks', async () => {
    const user = userEvent.setup();
    const onSelectAll = vi.fn();
    const getIsAllSelected = vi.fn(() => false);
    function Direct() {
      const [chosen, setChosen] = useState<string | null>(null);
      const config: UseTableSingleSelectionConfig<Plan> = {
        getIsItemSelected: plan => plan.id === chosen,
        onSelectItem: ({item, isSelected}) =>
          setChosen(isSelected ? item.id : null),
        onSelectAll,
        getIsAllSelected,
      };
      const selection = useTableSingleSelection<Plan>(config);
      return (
        <Table
          aria-label="Plans"
          data={plans}
          columns={columns}
          idKey="id"
          plugins={{selection}}
        />
      );
    }
    render(<Direct />);
    await user.click(screen.getAllByRole('radio')[1]);
    expect(screen.getAllByRole('radio')[1]).toBeChecked();
    expect(onSelectAll).not.toHaveBeenCalled();
    expect(getIsAllSelected).not.toHaveBeenCalled();
  });

  it('names a radio without a row label as the checkbox would be named', () => {
    function Unnamed() {
      const selection = useTableSingleSelection<Plan>({
        getIsItemSelected: () => false,
        onSelectItem: () => {},
      });
      return (
        <Table
          aria-label="Plans"
          data={plans.slice(0, 1)}
          columns={columns}
          idKey="id"
          plugins={{selection}}
        />
      );
    }
    render(<Unnamed />);
    expect(screen.getByRole('radio', {name: 'Select row'})).toBeInTheDocument();
  });

  it('draws checkboxes for a single-mode config given to useTableSelection, and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Misplaced() {
      const selection = useTableSelection<Plan>({
        selectionMode: 'single',
        getIsItemSelected: () => false,
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
      });
      return (
        <Table
          aria-label="Plans"
          data={plans}
          columns={columns}
          idKey="id"
          plugins={{selection}}
        />
      );
    }
    render(<Misplaced />);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(
      warn.mock.calls.filter(call =>
        call.join(' ').includes('useTableSingleSelection'),
      ),
    ).toHaveLength(1);
  });

  it('gives useTableSingleSelection its single-mode config without a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function Single() {
      const config: UseTableSelectionConfig<Plan> = {
        selectionMode: 'single',
        getIsItemSelected: () => false,
        onSelectItem: () => {},
        onSelectAll: () => {},
        getIsAllSelected: () => false,
      };
      const selection = useTableSingleSelection<Plan>(config);
      return (
        <Table
          aria-label="Plans"
          data={plans}
          columns={columns}
          idKey="id"
          plugins={{selection}}
        />
      );
    }
    render(<Single />);
    expect(screen.getAllByRole('radio').length).toBeGreaterThan(0);
    expect(
      warn.mock.calls.filter(call =>
        call.join(' ').includes('useTableSingleSelection'),
      ),
    ).toHaveLength(0);
  });
});
