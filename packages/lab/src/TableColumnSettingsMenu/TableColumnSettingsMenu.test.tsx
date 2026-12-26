// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import {render, screen, waitFor, within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  Table,
  useTableColumnSettings,
  useTableColumnSettingsState,
  type ColumnSettingsOption,
  type TableColumn,
} from '@astryxdesign/core/Table';
import type * as CoreHooks from '@astryxdesign/core/hooks';
import {InternationalizationProvider} from '@astryxdesign/core/i18n';
import {TableColumnSettingsMenu} from './TableColumnSettingsMenu';

const announce = vi.fn();
vi.mock('@astryxdesign/core/hooks', async importOriginal => ({
  ...(await importOriginal<typeof CoreHooks>()),
  useAnnounce: () => announce,
}));

type Row = {
  id: string;
  name: string;
  email: string;
  role: string;
  team: string;
};

const rows: Row[] = [
  {
    id: '1',
    name: 'Ana',
    email: 'ana@example.com',
    role: 'Engineer',
    team: 'Web',
  },
];

const tableColumns: TableColumn<Row>[] = [
  {key: 'name', header: 'Name'},
  {key: 'email', header: 'Email'},
  {key: 'role', header: 'Role'},
  {key: 'team', header: 'Team'},
];

const options: ColumnSettingsOption[] = [
  {key: 'name', label: 'Name', isAlwaysVisible: true},
  {key: 'email', label: 'Email'},
  {key: 'role', label: 'Role'},
  {key: 'team', label: 'Team'},
];

function Fixture({
  columns = options,
  initialKeys = ['name', 'email', 'role', 'team'],
  onChange,
  menuProps = {},
}: {
  columns?: ColumnSettingsOption[];
  initialKeys?: string[];
  onChange?: (keys: ReadonlyArray<string>) => void;
  menuProps?: Partial<Parameters<typeof TableColumnSettingsMenu>[0]>;
}) {
  const [keys, setKeys] = useState<ReadonlyArray<string>>(initialKeys);
  const state = useTableColumnSettingsState({
    columns,
    activeColumnKeys: keys,
    onChangeActiveColumnKeys: next => {
      onChange?.(next);
      setKeys(next);
    },
  });
  const columnSettings = useTableColumnSettings<Row>(
    state.columnSettingsConfig,
  );
  return (
    <>
      <TableColumnSettingsMenu state={state} {...menuProps} />
      <Table
        data={rows}
        columns={tableColumns}
        idKey="id"
        plugins={{columnSettings}}
      />
    </>
  );
}

function headers(): string[] {
  return Array.from(document.querySelectorAll('thead th')).map(
    th => th.textContent?.trim() ?? '',
  );
}

function item(name: string): HTMLElement {
  return screen.getByRole('menuitemcheckbox', {
    name: new RegExp(`^${name}`),
    hidden: true,
  });
}

/** The accessible name of a menu row carries its description. */
function namedItem(label: string, description: string): HTMLElement {
  return screen.getByRole('menuitemcheckbox', {
    name: new RegExp(`^${label}\\s*${description}$`),
    hidden: true,
  });
}

function action(name: string): HTMLElement {
  return screen.getByRole('menuitem', {name, hidden: true});
}

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', {name: /Columns/}));
  return screen.getByRole('menu', {hidden: true});
}

beforeEach(() => {
  announce.mockClear();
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
  vi.spyOn(HTMLElement.prototype, 'matches').mockImplementation(function (
    this: HTMLElement,
    selector: string,
  ) {
    if (selector === ':popover-open') {
      return this.hasAttribute('popover-open');
    }
    return originalMatches.call(this, selector);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TableColumnSettingsMenu', () => {
  it('names a collapsed trigger and lists every column as a checkable item', async () => {
    const user = userEvent.setup();
    render(<Fixture initialKeys={['name', 'email']} />);
    const trigger = screen.getByRole('button', {name: /Columns/});
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    const menu = await openMenu(user);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const items = within(menu).getAllByRole('menuitemcheckbox', {hidden: true});
    expect(items.map(el => el.textContent)).toEqual([
      expect.stringContaining('Name'),
      expect.stringContaining('Email'),
      expect.stringContaining('Role'),
      expect.stringContaining('Team'),
    ]);
    expect(item('Name')).toHaveAttribute('aria-checked', 'true');
    expect(item('Email')).toHaveAttribute('aria-checked', 'true');
    expect(item('Role')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('2 of 4 shown')).toHaveAttribute('dir', 'auto');
  });

  it('hides and shows a column in the table it controls', async () => {
    const user = userEvent.setup();
    render(<Fixture />);
    await openMenu(user);

    await user.click(item('Email'));
    expect(headers()).toEqual(['Name', 'Role', 'Team']);
    expect(item('Email')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('3 of 4 shown')).toBeInTheDocument();

    await user.click(item('Email'));
    expect(headers()).toEqual(['Name', 'Email', 'Role', 'Team']);
  });

  it('returns a shown column to its place in the column order', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Fixture initialKeys={['name', 'team']} onChange={onChange} />);
    await openMenu(user);

    await user.click(item('Role'));
    expect(onChange).toHaveBeenLastCalledWith(['name', 'role', 'team']);
    await user.click(item('Email'));
    expect(onChange).toHaveBeenLastCalledWith([
      'name',
      'email',
      'role',
      'team',
    ]);
  });

  it('keeps the order the person set when it shows a column', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Fixture initialKeys={['team', 'name']} onChange={onChange} />);
    await openMenu(user);

    await user.click(item('Email'));
    expect(onChange).toHaveBeenLastCalledWith(['team', 'name', 'email']);
  });

  it('explains an always-visible column and does not hide it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Fixture onChange={onChange} />);
    await openMenu(user);

    const name = item('Name');
    expect(name).toHaveAttribute('aria-disabled', 'true');
    expect(namedItem('Name', 'Always shown')).toBe(name);
    await user.click(name);
    expect(onChange).not.toHaveBeenCalled();
    expect(headers()).toContain('Name');
  });

  it('renders omitted mandatory columns before any write and keeps the controlled order', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Fixture initialKeys={['team', 'email']} onChange={onChange} />);
    await openMenu(user);

    expect(namedItem('Name', 'Always shown')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(item('Name')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('3 of 4 shown')).toBeInTheDocument();
    expect(headers()).toEqual(['Team', 'Name', 'Email']);
    expect(onChange).not.toHaveBeenCalled();

    await user.click(action('Hide all'));
    expect(onChange).toHaveBeenLastCalledWith(['name']);
    expect(headers()).toEqual(['Name']);
  });

  it('keeps the last shown column when no column is always visible', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const columns = options.map(({isAlwaysVisible: _, ...rest}) => rest);
    render(
      <Fixture columns={columns} initialKeys={['role']} onChange={onChange} />,
    );
    await openMenu(user);

    const role = item('Role');
    expect(role).toHaveAttribute('aria-disabled', 'true');
    expect(namedItem('Role', 'The table needs one column')).toBe(role);
    await user.click(role);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows every column, announces the count, and keeps focus on the action', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Fixture initialKeys={['team', 'name']} onChange={onChange} />);
    await openMenu(user);

    const showAll = action('Show all');
    await user.click(showAll);
    expect(onChange).toHaveBeenLastCalledWith([
      'team',
      'name',
      'email',
      'role',
    ]);
    expect(announce).toHaveBeenLastCalledWith('4 of 4 shown');
    expect(screen.getByRole('menu', {hidden: true})).toBeInTheDocument();
    expect(showAll).toHaveFocus();
    expect(action('Show all')).toHaveAttribute('aria-disabled', 'true');
  });

  it('hides every column that can hide and announces the count', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Fixture onChange={onChange} />);
    await openMenu(user);

    const hideAll = action('Hide all');
    await user.click(hideAll);
    expect(onChange).toHaveBeenLastCalledWith(['name']);
    expect(headers()).toEqual(['Name']);
    expect(announce).toHaveBeenLastCalledWith('1 of 4 shown');
    expect(hideAll).toHaveFocus();
    expect(action('Hide all')).toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps the first shown column when hiding all with no always-visible column', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const columns = options.map(({isAlwaysVisible: _, ...rest}) => rest);
    render(
      <Fixture
        columns={columns}
        initialKeys={['role', 'email', 'team']}
        onChange={onChange}
      />,
    );
    await openMenu(user);

    await user.click(action('Hide all'));
    expect(onChange).toHaveBeenLastCalledWith(['role']);
  });

  it('counts and keeps an always-visible column that the active keys leave out', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Fixture initialKeys={['email', 'role']} onChange={onChange} />);
    await openMenu(user);

    expect(item('Name')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('3 of 4 shown')).toBeInTheDocument();

    await user.click(item('Team'));
    expect(onChange).toHaveBeenLastCalledWith([
      'name',
      'email',
      'role',
      'team',
    ]);
    await user.click(action('Hide all'));
    expect(onChange).toHaveBeenLastCalledWith(['name']);
    expect(announce).toHaveBeenLastCalledWith('1 of 4 shown');
    expect(headers()).toEqual(['Name']);
  });

  it('puts grouped columns under a named group', async () => {
    const user = userEvent.setup();
    const columns: ColumnSettingsOption[] = [
      {key: 'name', label: 'Name', isAlwaysVisible: true},
      {key: 'email', label: 'Email', group: 'Contact'},
      {key: 'team', label: 'Team', group: 'Organization'},
      {key: 'role', label: 'Role', group: 'Organization'},
    ];
    render(<Fixture columns={columns} />);
    const menu = await openMenu(user);

    const contact = within(menu).getByRole('group', {
      name: 'Contact',
      hidden: true,
    });
    expect(
      within(contact).getAllByRole('menuitemcheckbox', {hidden: true}),
    ).toHaveLength(1);
    const organisation = within(menu).getByRole('group', {
      name: 'Organization',
      hidden: true,
    });
    expect(
      within(organisation)
        .getAllByRole('menuitemcheckbox', {hidden: true})
        .map(el => el.textContent),
    ).toEqual([
      expect.stringContaining('Team'),
      expect.stringContaining('Role'),
    ]);
  });

  it('toggles a column from the keyboard, reaches an always-visible column, and returns focus on Escape', async () => {
    const user = userEvent.setup();
    render(<Fixture />);
    const trigger = screen.getByRole('button', {name: /Columns/});
    trigger.focus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(item('Email')).toHaveFocus());

    await user.keyboard(' ');
    expect(headers()).toEqual(['Name', 'Role', 'Team']);
    expect(item('Email')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(item('Name')).toHaveFocus();
    await user.keyboard(' ');
    expect(headers()).toEqual(['Name', 'Role', 'Team']);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('uses the labels an app passes', async () => {
    const user = userEvent.setup();
    render(
      <Fixture
        menuProps={{
          label: 'Fields',
          showAllLabel: 'Show every field',
          hideAllLabel: 'Hide optional fields',
        }}
      />,
    );
    await user.click(screen.getByRole('button', {name: /Fields/}));

    expect(action('Show every field')).toBeInTheDocument();
    expect(action('Hide optional fields')).toBeInTheDocument();
  });

  it('names the trigger from the catalog under a provider', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{
          fr: {'@astryx.table.columnSettings.menuLabel': 'Colonnes'},
        }}>
        <Fixture />
      </InternationalizationProvider>,
    );
    expect(screen.getByRole('button', {name: /Colonnes/})).toBeInTheDocument();
  });

  it('reads its text from the catalog under a provider, and a given label still wins', async () => {
    const user = userEvent.setup();
    const columns = options.map(({isAlwaysVisible: _, ...rest}) => rest);
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{
          fr: {
            '@astryx.table.columnSettings.menuLabel': 'Colonnes',
            '@astryx.table.columnSettings.showAll': 'Tout afficher',
            '@astryx.table.columnSettings.hideAll': 'Tout masquer',
            '@astryx.table.columnSettings.alwaysShown': 'Toujours affichée',
            '@astryx.table.columnSettings.lastColumn':
              'Le tableau garde une colonne',
            '@astryx.table.columnSettings.shownCount':
              '{shown, number} sur {total, number}',
          },
        }}>
        <Fixture
          columns={[
            {...columns[0], isAlwaysVisible: true},
            ...columns.slice(1),
          ]}
          menuProps={{label: 'Champs'}}
        />
      </InternationalizationProvider>,
    );
    expect(screen.queryByRole('button', {name: /Colonnes/})).toBeNull();
    await user.click(screen.getByRole('button', {name: /Champs/}));

    expect(action('Tout afficher')).toBeInTheDocument();
    expect(action('Tout masquer')).toBeInTheDocument();
    expect(namedItem('Name', 'Toujours affichée')).toBe(item('Name'));
    expect(screen.getByText('4 sur 4')).toBeInTheDocument();
    await user.click(action('Tout masquer'));
    expect(announce).toHaveBeenLastCalledWith('1 sur 4');
  });
});
