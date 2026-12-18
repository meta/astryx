// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A menu trigger says whether its menu is open (web: aria-expanded with aria-haspopup="menu"). DropdownMenu's
 * `renderTrigger` hands the open state and the menu word to the control it draws; IconButton and Button say them when
 * given the trigger's `aria-expanded` and `aria-haspopup` (the web's spread). MoreMenu's and DropdownMenu's own trigger say them by themselves. On iOS a
 * closed trigger says "collapsed" (React Native's iOS view says only "expanded"). View-tree facts only: what VoiceOver
 * and TalkBack read is checked on a simulator and an emulator.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {DropdownMenu} from './DropdownMenu';
import type {DropdownMenuTriggerProps} from './triggerRenderer';

const mounted: ReactTestRenderer[] = [];
const originalOS = Platform.OS;
function setOS(os: 'ios' | 'android'): void {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  setOS(originalOS as 'ios' | 'android');
});

function mount(node: React.ReactElement): ReactTestRenderer {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}

/** The host element a screen reader focuses for the control named `name`: the one that carries its role. */
function control(root: ReactTestInstance, name: string): ReactTestInstance {
  const found = root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityLabel === name &&
      (node.props.accessibilityRole ?? node.props.role) !== undefined,
  );
  if (found.length === 0) {
    throw new Error(`no element named "${name}"`);
  }
  return found[0]!;
}

interface Spoken {
  expanded: boolean | undefined;
  value: string | undefined;
  hint: string | undefined;
}

function spoken(node: ReactTestInstance): Spoken {
  return {
    expanded: node.props.accessibilityState?.expanded,
    value: node.props.accessibilityValue?.text,
    hint: node.props.accessibilityHint,
  };
}

const ITEMS = [{label: 'Post'}, {label: 'Photo'}];

/** The library controls that take the trigger's state, by name; `press` opens or closes the menu through them. */
const CONTROLS: ReadonlyArray<{
  component: string;
  name: string;
  draw: (t: DropdownMenuTriggerProps) => React.ReactElement;
}> = [
  {
    component: 'IconButton',
    name: 'Create',
    draw: t => (
      <IconButton
        label="Create"
        icon="plus"
        variant="ghost"
        surface="glass"
        {...t}
      />
    ),
  },
  {
    component: 'Button',
    name: 'Sort',
    draw: t => <Button label="Sort" {...t} />,
  },
];

describe.each(['ios', 'android'] as const)('menu trigger state (%s)', os => {
  beforeEach(() => setOS(os));
  const collapsedWords = os === 'ios' ? 'collapsed' : undefined;

  it.each(CONTROLS)(
    '$component given the trigger state says it and flips with the menu',
    ({name, draw}) => {
      const tree = mount(
        <DropdownMenu
          id="m"
          presentation="popover"
          items={ITEMS}
          renderTrigger={draw}
        />,
      );
      expect(spoken(control(tree.root, name))).toEqual({
        expanded: false,
        value: collapsedWords,
        hint: 'Menu',
      });
      press(control(tree.root, name));
      expect(queryByTestID(tree.root, 'm-menu')).not.toBeNull();
      expect(spoken(control(tree.root, name))).toEqual({
        expanded: true,
        value: undefined,
        hint: 'Menu',
      });
      press(control(tree.root, name));
      expect(queryByTestID(tree.root, 'm-menu')).toBeNull();
      expect(spoken(control(tree.root, name)).expanded).toBe(false);
    },
  );

  it("the render-prop arguments are the web's (onClick, aria-haspopup, aria-expanded) plus isDisabled, and follow the menu", () => {
    const seen: Array<Omit<DropdownMenuTriggerProps, 'onClick'>> = [];
    const tree = mount(
      <DropdownMenu
        id="p"
        presentation="popover"
        items={ITEMS}
        renderTrigger={t => {
          const {onClick, ...rest} = t;
          expect(Object.keys(t).sort()).toEqual([
            'aria-expanded',
            'aria-haspopup',
            'isDisabled',
            'onClick',
          ]);
          seen.push(rest);
          return <IconButton label="Go" icon="plus" onClick={onClick} />;
        }}
      />,
    );
    expect(seen[seen.length - 1]).toEqual({
      'aria-haspopup': 'menu',
      'aria-expanded': false,
      isDisabled: false,
    });
    press(control(tree.root, 'Go'));
    expect(seen[seen.length - 1]).toEqual({
      'aria-haspopup': 'menu',
      'aria-expanded': true,
      isDisabled: false,
    });
  });

  it('two controls in one trigger: only the one given the state says it', () => {
    const tree = mount(
      <DropdownMenu
        id="two"
        presentation="popover"
        items={ITEMS}
        renderTrigger={t => (
          <View style={{flexDirection: 'row'}}>
            <IconButton label="Create" icon="plus" {...t} />
            <IconButton label="Info" icon="info" onClick={() => {}} />
          </View>
        )}
      />,
    );
    const info = () => spoken(control(tree.root, 'Info'));
    expect(spoken(control(tree.root, 'Create')).expanded).toBe(false);
    expect(info()).toEqual({
      expanded: undefined,
      value: undefined,
      hint: undefined,
    });
    press(control(tree.root, 'Create'));
    expect(spoken(control(tree.root, 'Create')).expanded).toBe(true);
    expect(info()).toEqual({
      expanded: undefined,
      value: undefined,
      hint: undefined,
    });
  });

  it('a control not given the state says none, as before', () => {
    const tree = mount(
      <DropdownMenu
        id="plain"
        presentation="popover"
        items={ITEMS}
        renderTrigger={t => (
          <IconButton label="Plain" icon="plus" onClick={t.onClick} />
        )}
      />,
    );
    expect(spoken(control(tree.root, 'Plain'))).toEqual({
      expanded: undefined,
      value: undefined,
      hint: undefined,
    });
  });

  it('MoreMenu and DropdownMenu triggers flip the state and give the menu word by themselves', () => {
    const tree = mount(
      <>
        <MoreMenu id="more" presentation="popover" items={ITEMS} />
        <DropdownMenu
          id="dd"
          presentation="popover"
          button={{label: 'Library'}}
          items={ITEMS}
        />
      </>,
    );
    for (const id of ['more', 'dd']) {
      const trigger = () => findByTestID(tree.root, id);
      expect(spoken(trigger())).toEqual({
        expanded: false,
        value: collapsedWords,
        hint: 'Menu',
      });
      press(trigger());
      expect(spoken(trigger())).toMatchObject({
        expanded: true,
        value: undefined,
      });
      press(trigger());
      expect(spoken(trigger()).expanded).toBe(false);
    }
  });

  const DIALOG_MENUS: ReadonlyArray<{
    menu: string;
    id: string;
    draw: () => React.ReactElement;
  }> = [
    {
      menu: 'bottom-sheet DropdownMenu, custom IconButton trigger',
      id: 'dialog-trigger',
      draw: () => (
        <DropdownMenu
          id="sheet-custom"
          presentation="bottom-sheet"
          items={ITEMS}
          renderTrigger={t => (
            <IconButton id="dialog-trigger" label="Sheet" icon="plus" {...t} />
          )}
        />
      ),
    },
    {
      menu: 'bottom-sheet DropdownMenu, own trigger',
      id: 'dialog-trigger',
      draw: () => (
        <DropdownMenu
          id="dialog-trigger"
          presentation="bottom-sheet"
          button={{label: 'Sort'}}
          items={ITEMS}
        />
      ),
    },
    {
      menu: 'bottom-sheet MoreMenu',
      id: 'dialog-trigger',
      draw: () => (
        <MoreMenu
          id="dialog-trigger"
          presentation="bottom-sheet"
          items={ITEMS}
        />
      ),
    },
    {
      menu: 'popover with a header, own trigger',
      id: 'dialog-trigger',
      draw: () => (
        <DropdownMenu
          id="dialog-trigger"
          presentation="popover"
          button={{label: 'Filter'}}
          header={<View />}
          items={ITEMS}
        />
      ),
    },
    {
      menu: 'popover with a footer, custom IconButton trigger',
      id: 'dialog-trigger',
      draw: () => (
        <DropdownMenu
          id="footer-menu"
          presentation="popover"
          items={ITEMS}
          footer={<View />}
          renderTrigger={t => (
            <IconButton id="dialog-trigger" label="Footer" icon="plus" {...t} />
          )}
        />
      ),
    },
  ];

  it.each(DIALOG_MENUS)(
    'a menu that opens as a dialog gives no menu word, and the state flips open and closed: $menu',
    ({draw}) => {
      const tree = mount(draw());
      const trigger = () =>
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.testID === 'dialog-trigger' &&
            (node.props.accessibilityRole ?? node.props.role) !== undefined,
        )[0]!;
      expect(spoken(trigger())).toEqual({
        expanded: false,
        value: collapsedWords,
        hint: undefined,
      });
      press(trigger());
      expect(spoken(trigger())).toEqual({
        expanded: true,
        value: undefined,
        hint: undefined,
      });
      press(trigger());
      expect(spoken(trigger())).toEqual({
        expanded: false,
        value: collapsedWords,
        hint: undefined,
      });
    },
  );

  it("a custom trigger of a dialog menu is handed aria-haspopup 'dialog'", () => {
    const seen: string[] = [];
    mount(
      <DropdownMenu
        id="handed"
        presentation="bottom-sheet"
        items={ITEMS}
        renderTrigger={t => {
          seen.push(t['aria-haspopup']);
          return <IconButton label="Go" icon="plus" onClick={t.onClick} />;
        }}
      />,
    );
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every(popup => popup === 'dialog')).toBe(true);
  });

  it.each([
    ['header={false}', {header: false}],
    ['footer={false}', {footer: false}],
    ['header=""', {header: ''}],
    ['header={true}', {header: true}],
    ['header={null}', {header: null}],
    ['footer={undefined}', {footer: undefined}],
  ] as const)(
    'a header or footer that draws nothing keeps the menu word (%s)',
    (_name, regions) => {
      const seen: string[] = [];
      const tree = mount(
        <>
          <DropdownMenu
            id="anchored"
            presentation="popover"
            button={{label: 'Sort'}}
            items={ITEMS}
            {...regions}
          />
          <DropdownMenu
            id="anchored-custom"
            presentation="popover"
            items={ITEMS}
            {...regions}
            renderTrigger={t => {
              seen.push(t['aria-haspopup']);
              return <IconButton label="Go" icon="plus" onClick={t.onClick} />;
            }}
          />
        </>,
      );
      expect(spoken(findByTestID(tree.root, 'anchored')).hint).toBe('Menu');
      expect(seen[seen.length - 1]).toBe('menu');
    },
  );

  it('aria-expanded says the state of a menu the app opens itself; undefined says none', () => {
    const tree = mount(
      <>
        <IconButton label="Open" icon="plus" aria-expanded onClick={() => {}} />
        <IconButton
          label="Closed"
          icon="plus"
          aria-expanded={false}
          onClick={() => {}}
        />
        <Button label="Shut" aria-expanded={false} onClick={() => {}} />
        <IconButton label="Plain" icon="plus" onClick={() => {}} />
      </>,
    );
    expect(spoken(control(tree.root, 'Open'))).toEqual({
      expanded: true,
      value: undefined,
      hint: undefined,
    });
    expect(spoken(control(tree.root, 'Closed'))).toEqual({
      expanded: false,
      value: collapsedWords,
      hint: undefined,
    });
    expect(spoken(control(tree.root, 'Shut'))).toMatchObject({
      expanded: false,
      value: collapsedWords,
    });
    expect(spoken(control(tree.root, 'Plain'))).toEqual({
      expanded: undefined,
      value: undefined,
      hint: undefined,
    });
  });

  it("aria-haspopup alone: 'menu' gives the hint Menu unless the button has its own; 'dialog' gives none", () => {
    const tree = mount(
      <>
        <IconButton
          label="M"
          icon="plus"
          aria-haspopup="menu"
          onClick={() => {}}
        />
        <Button label="D" aria-haspopup="dialog" onClick={() => {}} />
        <IconButton
          label="Own"
          icon="plus"
          aria-haspopup="menu"
          accessibilityHint="Opens sharing"
          onClick={() => {}}
        />
      </>,
    );
    expect(spoken(control(tree.root, 'M')).hint).toBe('Menu');
    expect(spoken(control(tree.root, 'D')).hint).toBeUndefined();
    expect(spoken(control(tree.root, 'Own')).hint).toBe('Opens sharing');
  });

  it('a trigger with a tooltip says the menu word, as before (its own hint still wins)', () => {
    const tree = mount(
      <DropdownMenu
        id="tip"
        presentation="popover"
        items={ITEMS}
        renderTrigger={t => (
          <IconButton
            label="More"
            icon="moreHorizontal"
            tooltip="More options"
            {...t}
          />
        )}
      />,
    );
    expect(spoken(control(tree.root, 'More')).hint).toBe('Menu');
  });

  it('a toggle with a state keeps its pressed words and adds the closed state on iOS', () => {
    const tree = mount(
      <>
        <IconButton
          label="Like"
          icon="heart"
          isPressed={false}
          aria-expanded={false}
          onClick={() => {}}
        />
        <IconButton
          label="Save"
          icon="heart"
          isPressed={false}
          onClick={() => {}}
        />
      </>,
    );
    const toggleWords = spoken(control(tree.root, 'Save')).value;
    const words = spoken(control(tree.root, 'Like')).value;
    expect(words).toBe(
      os === 'ios'
        ? [toggleWords, 'collapsed'].filter(Boolean).join(', ')
        : toggleWords,
    );
  });
});
