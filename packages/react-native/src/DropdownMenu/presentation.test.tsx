// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Menu presentation: 'auto' and 'native' use the system menu when a host is here and every row describes
 * as data, else draw ('native' warns with the reason); 'popover', 'bottom-sheet' and 'adaptive' always draw. Data rows
 * with `isChecked` and `selection: 'single'` sections are carried to the system menu as on/off states. A fake host stands
 * in for the platform package's; render-model facts only.
 */
import React from 'react';
import {Text, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {ContextMenu} from '../ContextMenu/ContextMenu';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {
  SystemMenuProvider,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {DropdownMenu} from './DropdownMenu';
import type {DropdownMenuOption} from './DropdownMenu.contract';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';
import {
  resetNativeFallbackWarnings,
  resolveMenuPresentation,
} from './internal/presentation';

const host = {props: null as SystemMenuProps | null};
function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  host.props = props;
  return <View testID="fake-system-menu">{props.children}</View>;
}
const FAKE: SystemMenuHost = {
  isAvailable: () => true,
  version: () => null,
  component: FakeSystemMenu,
};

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
const PLAIN: readonly DropdownMenuOption[] = [
  {label: 'Edit'},
  {label: 'Delete', variant: 'destructive'},
];
let warn: jest.SpyInstance;

beforeEach(() => {
  host.props = null;
  resetNativeFallbackWarnings();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  warn.mockRestore();
});

const isSystem = (tree: ReactTestRenderer) =>
  queryByTestID(tree.root, 'fake-system-menu') !== null;

describe('menu presentation', () => {
  it("'auto' is the default: the system menu with a host and plain rows; drawn without a host, silently", () => {
    expect(
      isSystem(
        render(
          <DropdownMenu id="m" button={{label: 'Actions'}} items={PLAIN} />,
        ),
      ),
    ).toBe(true);
    const drawn = render(
      <DropdownMenu id="d" button={{label: 'Actions'}} items={PLAIN} />,
      false,
    );
    expect(isSystem(drawn)).toBe(false);
    press(findByTestID(drawn.root, 'd'));
    expect(queryByTestID(drawn.root, 'd-menu')).not.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it("'popover', 'bottom-sheet' and 'adaptive' always draw, even with a host", () => {
    for (const presentation of [
      'popover',
      'bottom-sheet',
      'adaptive',
    ] as const) {
      expect(
        isSystem(
          render(
            <DropdownMenu
              id={presentation}
              button={{label: 'Actions'}}
              items={PLAIN}
              presentation={presentation}
            />,
          ),
        ),
      ).toBe(false);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it("'native' falls back to the drawn menu with a warning naming the reason: React endContent on a row", () => {
    const tree = render(
      <DropdownMenu
        id="m"
        button={{label: 'Sort'}}
        presentation="native"
        items={[{label: 'Name'}, {label: 'Date', endContent: <Text>✓</Text>}]}
      />,
    );
    expect(isSystem(tree)).toBe(false);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('row 2 ("Date") has React endContent'),
    );
  });

  it("'native' fallback reasons: no host; a React header; a second sub-menu level; a custom row", () => {
    render(
      <DropdownMenu
        id="a"
        button={{label: 'A'}}
        presentation="native"
        items={PLAIN}
      />,
      false,
    );
    render(
      <DropdownMenu
        id="b"
        button={{label: 'B'}}
        presentation="native"
        items={PLAIN}
        header={<Text>Filter</Text>}
      />,
    );
    render(
      <DropdownMenu
        id="c"
        button={{label: 'C'}}
        presentation="native"
        items={[]}>
        <DropdownMenuSubMenu label="Outer">
          <DropdownMenuSubMenu label="Inner">
            <DropdownMenuItem label="Deep" />
          </DropdownMenuSubMenu>
        </DropdownMenuSubMenu>
      </DropdownMenu>,
    );
    function Custom(): React.JSX.Element {
      return <Text>custom</Text>;
    }
    render(
      <DropdownMenu
        id="e"
        button={{label: 'E'}}
        presentation="native"
        items={[]}>
        <DropdownMenuItem label="Ok" />
        <Custom />
      </DropdownMenu>,
    );
    const fallbacks = warn.mock.calls
      .map(call => String(call[0]))
      .filter(message =>
        message.startsWith(
          "Astryx: DropdownMenu asked for presentation 'native', but ",
        ),
      );
    expect(fallbacks).toEqual([
      expect.stringContaining(
        'the system menu is iOS-only: Android and the web draw the menu',
      ),
      expect.stringContaining('React header or footer'),
      expect.stringContaining('row 1 ("Inner") is a second sub-menu level'),
      expect.stringContaining('row 2 is a custom component'),
    ]);
  });

  it('isChecked rows and a single-selection section reach the system menu as on/off states; choosing calls onClick', () => {
    const picked: string[] = [];
    const items: DropdownMenuOption[] = [
      {
        type: 'section',
        title: 'Library',
        selection: 'single',
        items: [
          {
            label: 'All files',
            isChecked: true,
            onClick: () => picked.push('all'),
          },
          {
            label: 'Shared with me',
            isChecked: false,
            onClick: () => picked.push('shared'),
          },
        ],
      },
      {type: 'divider'},
      {
        label: 'Show hidden',
        isChecked: false,
        onClick: () => picked.push('hidden'),
      },
    ];
    render(
      <DropdownMenu
        id="m"
        button={{label: 'Library'}}
        presentation="native"
        items={items}
      />,
    );
    expect(warn).not.toHaveBeenCalled();
    const flat = JSON.stringify(host.props?.menu);
    expect(flat).toContain('"singleSelection":true');
    expect(flat).toMatch(/"title":"All files"[^}]*"state":"on"/);
    expect(flat).toMatch(/"title":"Shared with me"[^}]*"state":"off"/);
    expect(flat).toMatch(/"title":"Show hidden"[^}]*"state":"off"/);
    const ids = (title: string) =>
      (JSON.stringify(host.props?.menu).match(
        new RegExp(`"id":"([^"]+)","title":"${title}"`),
      ) ?? [])[1];
    act(() => host.props?.onSelect({id: ids('Shared with me')!}));
    act(() => host.props?.onSelect({id: ids('Show hidden')!}));
    expect(picked).toEqual(['shared', 'hidden']);
  });

  it('isChecked rows draw as checkable rows on the drawn surface', () => {
    const tree = render(
      <DropdownMenu
        id="m"
        button={{label: 'Sort'}}
        presentation="popover"
        items={[
          {label: 'Name', isChecked: true},
          {label: 'Date', isChecked: false},
        ]}
      />,
    );
    press(findByTestID(tree.root, 'm'));
    const checked = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityState?.checked === true,
    );
    expect(checked.length).toBeGreaterThan(0);
  });

  it('without a host, native warns once per session for every component (the system menu is iOS-only)', () => {
    render(
      <DropdownMenu
        id="x"
        button={{label: 'X'}}
        presentation="native"
        items={PLAIN}
      />,
      false,
    );
    render(<MoreMenu id="y" presentation="native" items={PLAIN} />, false);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('MoreMenu and ContextMenu follow the same rule; resolveMenuPresentation states it', () => {
    expect(isSystem(render(<MoreMenu id="more" items={PLAIN} />))).toBe(true);
    expect(
      isSystem(
        render(<MoreMenu id="more2" items={PLAIN} presentation="popover" />),
      ),
    ).toBe(false);
    expect(
      isSystem(
        render(
          <ContextMenu id="ctx" label="Message" items={PLAIN}>
            <Text>hold me</Text>
          </ContextMenu>,
        ),
      ),
    ).toBe(true);
    expect(
      resolveMenuPresentation({presentation: 'auto', hasSystemMenuHost: true}),
    ).toEqual({kind: 'native'});
    expect(
      resolveMenuPresentation({
        presentation: 'popover',
        hasSystemMenuHost: true,
      }),
    ).toEqual({kind: 'drawn'});
    expect(
      resolveMenuPresentation({
        presentation: 'native',
        hasSystemMenuHost: true,
        rowsReason: 'row 1 has React endContent',
      }),
    ).toEqual({kind: 'drawn', reason: 'row 1 has React endContent'});
  });
});
