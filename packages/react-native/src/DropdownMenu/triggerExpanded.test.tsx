// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A menu trigger says whether its menu is open (web: aria-expanded with aria-haspopup="menu"). Each library control drawn
 * as DropdownMenu's custom trigger (renderTrigger), MoreMenu's and DropdownMenu's own trigger, and a control given
 * `isExpanded`, flip `accessibilityState.expanded` as the menu opens and closes, give the menu word as the hint, and on
 * iOS say "collapsed" while closed (React Native's iOS view says only "expanded"). View-tree facts only: what VoiceOver and
 * TalkBack read is checked on a simulator and an emulator.
 */
import React from 'react';
import {Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Avatar} from '../Avatar/Avatar';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {Token} from '../Token/Token';
import {DropdownMenu} from './DropdownMenu';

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

/** Each library control a custom trigger draws, by name; `press` opens or closes the menu through it. */
const CONTROLS: ReadonlyArray<{
  component: string;
  name: string;
  draw: (onClick: () => void) => React.ReactElement;
}> = [
  {
    component: 'IconButton',
    name: 'Create',
    draw: onClick => (
      <IconButton
        label="Create"
        icon="plus"
        variant="ghost"
        surface="glass"
        onClick={onClick}
      />
    ),
  },
  {
    component: 'Button',
    name: 'Sort',
    draw: onClick => <Button label="Sort" onClick={onClick} />,
  },
  {
    component: 'Avatar',
    name: 'Jane Doe',
    draw: onClick => <Avatar name="Jane Doe" onClick={onClick} />,
  },
  {
    component: 'Token',
    name: 'Design',
    draw: onClick => <Token label="Design" onClick={onClick} />,
  },
  {
    component: 'ListItem',
    name: 'Account',
    draw: onClick => (
      <List>
        <ListItem label="Account" onClick={onClick} />
      </List>
    ),
  },
];

describe.each(['ios', 'android'] as const)('menu trigger state (%s)', os => {
  beforeEach(() => setOS(os));
  const collapsedWords = os === 'ios' ? 'collapsed' : undefined;

  it.each(CONTROLS)(
    '$component inside a DropdownMenu renderTrigger says the open state and the menu word',
    ({name, draw}) => {
      const tree = mount(
        <DropdownMenu
          id="m"
          presentation="popover"
          items={ITEMS}
          renderTrigger={trigger => draw(trigger.onClick)}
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

  it('MoreMenu and DropdownMenu triggers flip the state and give the menu word', () => {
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

  it('a caller hint wins over the menu word', () => {
    const tree = mount(
      <>
        <DropdownMenu
          id="a"
          presentation="popover"
          items={ITEMS}
          renderTrigger={t => (
            <IconButton
              label="Source"
              icon="photo"
              accessibilityHint="Chooses the library"
              onClick={t.onClick}
            />
          )}
        />
      </>,
    );
    expect(spoken(control(tree.root, 'Source')).hint).toBe(
      'Chooses the library',
    );
    expect(spoken(control(tree.root, 'Source')).expanded).toBe(false);
  });

  it('isExpanded says the state of a menu the app opens itself; undefined says none', () => {
    const tree = mount(
      <>
        <IconButton label="Open" icon="plus" isExpanded onClick={() => {}} />
        <IconButton
          label="Closed"
          icon="plus"
          isExpanded={false}
          onClick={() => {}}
        />
        <Button label="Shut" isExpanded={false} onClick={() => {}} />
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
    expect(spoken(control(tree.root, 'Shut')).expanded).toBe(false);
    expect(spoken(control(tree.root, 'Plain'))).toEqual({
      expanded: undefined,
      value: undefined,
      hint: undefined,
    });
  });

  it('only the trigger says the state: a control inside a trigger row does not', () => {
    const tree = mount(
      <DropdownMenu
        id="r"
        presentation="popover"
        items={ITEMS}
        renderTrigger={t => (
          <List>
            <ListItem
              label="Account"
              onClick={t.onClick}
              endContent={
                <IconButton label="Info" icon="info" onClick={() => {}} />
              }
            />
          </List>
        )}
      />,
    );
    expect(spoken(control(tree.root, 'Account')).expanded).toBe(false);
    expect(spoken(control(tree.root, 'Info')).expanded).toBeUndefined();
  });

  it('renderTrigger hands a plain Pressable the menu word with the state', () => {
    const seen: Array<{hint: string; expanded: boolean}> = [];
    mount(
      <DropdownMenu
        id="p"
        presentation="popover"
        items={ITEMS}
        renderTrigger={t => {
          seen.push({
            hint: t.accessibilityHint,
            expanded: t.accessibilityState.expanded,
          });
          return <IconButton label="Go" icon="plus" onClick={t.onClick} />;
        }}
      />,
    );
    expect(seen[0]).toEqual({hint: 'Menu', expanded: false});
  });
});
