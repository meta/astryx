// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The system menu seam (src/platform/systemMenu.tsx): which menus a SystemMenuProvider host takes, what they describe
 * (internal/describeMenu), how the host's events reach the owner's callbacks, and the drawn fallback. A fake host stands
 * in for the platform package's native one; these are render-model facts, not what UIKit draws.
 */
import React from 'react';
import {View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {press, queryByTestID, findByTestID} from '../../test/tree';
import {ContextMenu} from '../ContextMenu/ContextMenu';
import {LinkContext} from '../internal/link';
import {
  SystemMenuProvider,
  type SystemMenuHandle,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {Selector} from '../Selector/Selector.ios';
import {DropdownMenu, type DropdownMenuProps} from './DropdownMenu';
import type {DropdownMenuOption} from './DropdownMenu.contract';
import {DropdownMenuCheckboxItem} from './DropdownMenuCheckboxItem';
import {DropdownMenuDivider} from './DropdownMenuDivider';
import {DropdownMenuGroup} from './DropdownMenuGroup';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuRadioGroup} from './DropdownMenuRadioGroup';
import {DropdownMenuRadioItem} from './DropdownMenuRadioItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';
import {describeMenu} from './internal/describeMenu';

/** The fake host: records its latest props and handle calls; renders its children in a View. */
const host = {
  props: null as SystemMenuProps | null,
  present: jest.fn(),
  dismiss: jest.fn(),
  available: true,
};
function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  host.props = props;
  React.useImperativeHandle(
    props.ref,
    (): SystemMenuHandle => ({present: host.present, dismiss: host.dismiss}),
    [],
  );
  return <View testID="fake-system-menu">{props.children}</View>;
}
const FAKE: SystemMenuHost = {
  isAvailable: () => host.available,
  component: FakeSystemMenu,
};

// The described rows' flags, by the names this flavour writes (describeMenu.ts).
let DISABLED: object = {isDisabled: true};
let DESTRUCTIVE: object = {isDestructive: true};

const mounted: ReactTestRenderer[] = [];
function render(node: React.ReactElement, withHost = true): ReactTestRenderer {
  const tree = renderWithTheme(
    withHost ? (
      <SystemMenuProvider host={FAKE}>{node}</SystemMenuProvider>
    ) : (
      node
    ),
  );
  mounted.push(tree);
  return tree;
}
const ITEMS: readonly DropdownMenuOption[] = [
  {label: 'Edit', icon: 'wrench'},
  {type: 'divider'},
  {label: 'Delete', variant: 'destructive'},
];
const dropdown = (props: Partial<DropdownMenuProps> = {}) => (
  <DropdownMenu id="m" button={{label: 'Actions'}} items={ITEMS} {...props} />
);
/** Sends a host event the way the native view would (inside act). */
const emit = (fn: () => void) => act(fn);

beforeEach(() => {
  host.props = null;
  host.present.mockClear();
  host.dismiss.mockClear();
  host.available = true;
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

describe('system menu: provider selection', () => {
  it('without a provider every menu draws (no host)', () => {
    const tree = render(dropdown(), false);
    expect(queryByTestID(tree.root, 'fake-system-menu')).toBeNull();
    press(findByTestID(tree.root, 'm'));
    expect(queryByTestID(tree.root, 'm-menu')).not.toBeNull();
  });

  it('with an available host a describable menu renders its trigger inside it, as a tap (pull-down) menu', () => {
    const tree = render(dropdown());
    const wrapper = findByTestID(tree.root, 'fake-system-menu');
    expect(
      wrapper.findAll(
        node => node.props.testID === 'm' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    expect(host.props?.trigger).toBe('tap');
    expect(host.props?.menu.title).toBe('Actions');
  });

  it('a host that is not available here (isAvailable false) is ignored', () => {
    host.available = false;
    const tree = render(dropdown());
    expect(queryByTestID(tree.root, 'fake-system-menu')).toBeNull();
  });

  it('React content keeps the drawn menu: endContent, a React header or footer, a second submenu level, bottom-sheet', () => {
    const cases: React.ReactElement[] = [
      dropdown({items: [{label: 'Copy', endContent: <View />}]}),
      dropdown({header: <View />}),
      dropdown({footer: 'More'}),
      dropdown({
        items: [],
        children: (
          <DropdownMenuSubMenu label="A">
            <DropdownMenuSubMenu label="B">
              <DropdownMenuItem label="C" />
            </DropdownMenuSubMenu>
          </DropdownMenuSubMenu>
        ),
      }),
      dropdown({presentation: 'bottom-sheet'}),
    ];
    for (const node of cases) {
      expect(queryByTestID(render(node).root, 'fake-system-menu')).toBeNull();
    }
  });

  it('a plain-text header becomes the system menu title', () => {
    render(dropdown({header: 'Sort by'}));
    expect(host.props?.menu.heading).toBe('Sort by');
  });
});

describe('system menu: description', () => {
  const openURL = jest.fn();

  it('sections, dividers, checked state, destructive, disabled, one submenu, radio groups and a loading submenu', () => {
    const described = describeMenu(
      'Edit',
      [
        <DropdownMenuItem
          key="1"
          label="Cut"
          icon="close"
          description="To the clipboard"
          hasCloseOnSelect={false}
        />,
        <DropdownMenuDivider key="2" />,
        <DropdownMenuGroup key="3" title="View">
          <DropdownMenuCheckboxItem
            label="Wrap"
            value
            onChange={() => undefined}
          />
          <DropdownMenuCheckboxItem label="Minimap" value={false} isDisabled />
        </DropdownMenuGroup>,
        <DropdownMenuRadioGroup
          key="4"
          label="Sort"
          value="name"
          onChange={() => undefined}>
          <DropdownMenuRadioItem value="name" label="Name" />
          <DropdownMenuRadioItem value="date" label="Date" />
        </DropdownMenuRadioGroup>,
        <DropdownMenuSubMenu key="5" label="Move to" icon="upload">
          <DropdownMenuItem label="Archive" />
        </DropdownMenuSubMenu>,
        <DropdownMenuSubMenu key="6" label="Recent" hasSpinner>
          <DropdownMenuItem label="never shown" />
        </DropdownMenuSubMenu>,
        <DropdownMenuItem key="7" label="Delete" variant="destructive" />,
        <DropdownMenuItem key="8" label="Hidden" isHidden />,
      ],
      {openURL},
    );
    expect(described?.hasCheckable).toBe(true);
    expect(described?.description).toEqual({
      title: 'Edit',
      children: [
        {
          type: 'menu',
          id: 'm.s0',
          title: '',
          inline: true,
          children: [
            {
              type: 'action',
              id: 'm.0',
              title: 'Cut',
              subtitle: 'To the clipboard',
              icon: 'close',
              keepsMenuPresented: true,
            },
          ],
        },
        {
          type: 'menu',
          id: 'm.2',
          title: 'View',
          inline: true,
          children: [
            {
              type: 'action',
              id: 'm.2.0',
              title: 'Wrap',
              state: 'on',
              keepsMenuPresented: true,
            },
            {
              type: 'action',
              id: 'm.2.1',
              title: 'Minimap',
              ...DISABLED,
              state: 'off',
              keepsMenuPresented: true,
            },
          ],
        },
        {
          type: 'menu',
          id: 'm.3',
          title: '',
          inline: true,
          singleSelection: true,
          children: [
            {type: 'action', id: 'm.3.0', title: 'Name', state: 'on'},
            {type: 'action', id: 'm.3.1', title: 'Date', state: 'off'},
          ],
        },
        {
          type: 'menu',
          id: 'm.s3',
          title: '',
          inline: true,
          children: [
            {
              type: 'menu',
              id: 'm.4',
              title: 'Move to',
              icon: 'upload',
              inline: false,
              children: [{type: 'action', id: 'm.4.0', title: 'Archive'}],
            },
            {
              type: 'menu',
              id: 'm.5',
              title: 'Recent',
              inline: false,
              children: [{type: 'loading', id: 'm.5.loading'}],
            },
            {type: 'action', id: 'm.6', title: 'Delete', ...DESTRUCTIVE},
          ],
        },
      ],
    });
  });

  it('items (data mode) describe like their compound parts; a menu without dividers stays flat', () => {
    const tree = render(
      dropdown({
        items: [
          {label: 'A'},
          {label: 'B', isDisabled: true},
          {type: 'section', title: 'S', items: [{label: 'C'}]},
        ],
      }),
    );
    expect(tree).toBeDefined();
    expect(
      host.props?.menu.children.map(child =>
        child.type === 'menu'
          ? `${child.title}:${child.children.length}`
          : child.type,
      ),
    ).toEqual([':2', 'S:1']);
    render(dropdown({items: [{label: 'A'}, {label: 'B'}]}));
    expect(host.props?.menu.children.map(child => child.type)).toEqual([
      'action',
      'action',
    ]);
  });

  it('a row that is not a menu part (a wrapper, a View) or text among the rows is not describable', () => {
    function Wrapped(): React.JSX.Element {
      return <DropdownMenuItem label="Inside" />;
    }
    expect(describeMenu('x', <View />, {openURL})).toBeNull();
    expect(describeMenu('x', <Wrapped />, {openURL})).toBeNull();
    expect(describeMenu('x', 'loose text', {openURL})).toBeNull();
  });

  it('a context menu leaves unavailable rows out (HIG › Context menus, rule R23)', () => {
    const described = describeMenu(
      'Card',
      [
        <DropdownMenuItem key="a" label="Open" />,
        <DropdownMenuItem key="b" label="Locked" isDisabled />,
      ],
      {openURL, hideDisabled: true},
    );
    expect(described?.description.children).toEqual([
      {type: 'action', id: 'm.0', title: 'Open'},
    ]);
  });
});

describe('system menu: callbacks', () => {
  it('a chosen row runs its handler: onClick then an accepted href; checkbox onChange(!value); radio onChange(value)', () => {
    const openURL = jest.fn();
    const onEdit = jest.fn();
    const onWrap = jest.fn();
    const onSort = jest.fn();
    render(
      <LinkContext.Provider value={{openURL}}>
        <DropdownMenu id="m" button={{label: 'Actions'}} items={[]}>
          <DropdownMenuItem
            label="Edit"
            onClick={onEdit}
            href="https://example.com"
          />
          <DropdownMenuItem
            label="Bad"
            href={['javascript', 'void(0)'].join(':')}
          />
          <DropdownMenuCheckboxItem
            label="Wrap"
            value={false}
            onChange={onWrap}
          />
          <DropdownMenuRadioGroup label="Sort" value="name" onChange={onSort}>
            <DropdownMenuRadioItem value="name" label="Name" />
            <DropdownMenuRadioItem value="date" label="Date" />
          </DropdownMenuRadioGroup>
        </DropdownMenu>
      </LinkContext.Provider>,
    );
    const select = (id: string) => emit(() => host.props?.onSelect({id}));
    select('m.0');
    select('m.1');
    select('m.2');
    select('m.3.1');
    select('m.3.0');
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(openURL.mock.calls).toEqual([['https://example.com']]);
    expect(onWrap).toHaveBeenCalledWith(true);
    expect(onSort.mock.calls).toEqual([['date']]);
  });

  it('open state: a touch-opened system menu reports onClick and onOpenChange(true); its end reports false', () => {
    const order: string[] = [];
    const tree = render(
      dropdown({
        onClick: () => order.push('click'),
        onOpenChange: open => order.push(`open:${open}`),
      }),
    );
    emit(() => host.props?.onOpenChange?.({isOpen: true}));
    expect(findByTestID(tree.root, 'm').props.accessibilityState).toMatchObject(
      {expanded: true},
    );
    expect(queryByTestID(tree.root, 'm-menu')).toBeNull();
    emit(() => host.props?.onOpenChange?.({isOpen: false}));
    expect(order).toEqual(['click', 'open:true', 'open:false']);
  });

  it('a JS activation (a screen reader) asks the host to present; a controlled close dismisses it', () => {
    const tree = render(dropdown());
    press(findByTestID(tree.root, 'm'));
    expect(host.present).toHaveBeenCalledTimes(1);
    expect(queryByTestID(tree.root, 'm-menu')).toBeNull();
    const controlled = render(dropdown({id: 'c', isMenuOpen: false}));
    expect(controlled).toBeDefined();
    emit(() => host.props?.onOpenChange?.({isOpen: true}));
    expect(host.dismiss).toHaveBeenCalledTimes(1);
  });

  it('when the host cannot present (onUnavailable), this opening draws the JS menu', () => {
    const tree = render(dropdown());
    press(findByTestID(tree.root, 'm'));
    emit(() => host.props?.onUnavailable?.({reason: 'os'}));
    expect(queryByTestID(tree.root, 'm-menu')).not.toBeNull();
    expect(queryByTestID(tree.root, 'fake-system-menu')).toBeNull();
  });

  it('a disabled trigger tells the host (no menu opens)', () => {
    render(dropdown({button: {label: 'Actions', isDisabled: true}}));
    expect(host.props?.isDisabled).toBe(true);
  });
});

describe('system menu: ContextMenu and Selector', () => {
  it('ContextMenu: the area renders inside the host as a long-press menu; the JS hold timer is off', () => {
    const tree = render(
      <ContextMenu
        id="cm"
        items={[{label: 'Open'}, {label: 'Locked', isDisabled: true}]}>
        <View testID="card" />
      </ContextMenu>,
    );
    expect(
      findByTestID(tree.root, 'fake-system-menu').findAll(
        node => node.props.testID === 'card',
      ),
    ).not.toHaveLength(0);
    expect(host.props?.trigger).toBe('longPress');
    expect(
      host.props?.menu.children.map(child =>
        child.type === 'action' ? child.title : child.type,
      ),
    ).toEqual(['Open']);
    expect(findByTestID(tree.root, 'cm').props.onTouchStart).toBeUndefined();
  });

  it('Selector (iOS pullDown, short plain list): the options open as a single-selection system menu; a pick reports onChange', () => {
    const onChange = jest.fn();
    const options = [
      {value: 'a', label: 'Apple'},
      {value: 'b', label: 'Banana'},
      {value: 'c', label: 'Cherry', disabled: true},
    ];
    render(
      <Selector
        id="s"
        label="Fruit"
        options={options}
        value="a"
        onChange={onChange}
        menuStyle="pullDown"
      />,
    );
    const group = host.props?.menu.children[0];
    expect(group).toMatchObject({
      type: 'menu',
      inline: true,
      singleSelection: true,
    });
    expect(group?.type === 'menu' ? group.children : []).toEqual([
      {type: 'action', id: 'o.0', title: 'Apple', state: 'on'},
      {type: 'action', id: 'o.1', title: 'Banana', state: 'off'},
      {
        type: 'action',
        id: 'o.2',
        title: 'Cherry',
        state: 'off',
        ...DISABLED,
      },
    ]);
    emit(() => host.props?.onSelect({id: 'o.1'}));
    expect(onChange).toHaveBeenCalledWith('b');
  });

  it('Selector keeps the drawn panel for search, clear, more than eight options, or no menuStyle', () => {
    const options = Array.from({length: 9}, (_, index) => ({
      value: `v${index}`,
    }));
    const cases = [
      <Selector
        key="1"
        label="F"
        options={options.slice(0, 3)}
        menuStyle="pullDown"
        hasSearch
      />,
      <Selector
        key="2"
        label="F"
        options={options.slice(0, 3)}
        menuStyle="pullDown"
        hasClear
      />,
      <Selector key="3" label="F" options={options} menuStyle="popUp" />,
      <Selector key="4" label="F" options={options.slice(0, 3)} />,
    ];
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    for (const node of cases) {
      expect(queryByTestID(render(node).root, 'fake-system-menu')).toBeNull();
    }
    // A menuStyle that asks for the system menu says why it draws (the last case asks for none).
    expect(warn.mock.calls.map(call => String(call[0]))).toEqual([
      expect.stringContaining('hasSearch needs the drawn list'),
      expect.stringContaining('hasClear needs the drawn list'),
      expect.stringContaining(
        '9 options are more than a system menu holds here (8)',
      ),
    ]);
    warn.mockRestore();
  });
});
