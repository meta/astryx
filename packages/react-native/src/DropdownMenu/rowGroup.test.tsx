// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuGroup `layout="row"` and DropdownMenuItem `glyph` (library additions, gap wave 4: a reaction bar at the
 * top of a context menu). What a system menu host is asked for (internal/describeMenu: `elementSize: 'small'`, UIKit's
 * row of icon-only elements, and `glyph` for a row image drawn from characters) and what the drawn menu renders (icon
 * cells side by side, each one press-controlled menu item named by its label). Render- and responder-model facts, not
 * what UIKit draws.
 */
import React from 'react';
import {View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {useMenuLook} from '../../test/platform';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger, pressHostOf} from '../../test/responder';
import {
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
} from '../../test/tree';
import {ContextMenu} from '../ContextMenu/ContextMenu';
import {isPressControlled} from '../platform/pressController';
import {
  SystemMenuProvider,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {DropdownMenu} from './DropdownMenu';
import {DropdownMenuCheckboxItem} from './DropdownMenuCheckboxItem';
import {DropdownMenuGroup} from './DropdownMenuGroup';
import {DropdownMenuItem} from './DropdownMenuItem';
import {describeMenu} from './internal/describeMenu';

const openURL = jest.fn();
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

const REACTIONS = [
  {label: 'Like', glyph: '👍'},
  {label: 'Love', glyph: '❤️'},
  {label: 'Laugh', glyph: '😆'},
] as const;

const mounted: ReactTestRenderer[] = [];
function render(node: React.ReactElement): ReactTestRenderer {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  host.props = null;
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

function reactionMenu(onReact: (label: string) => void) {
  return (
    <DropdownMenu id="m" button={{label: 'React'}} items={[]}>
      <DropdownMenuGroup layout="row" title="Reactions">
        {REACTIONS.map(reaction => (
          <DropdownMenuItem
            key={reaction.label}
            id={`r-${reaction.label}`}
            label={reaction.label}
            glyph={reaction.glyph}
            onClick={() => onReact(reaction.label)}
          />
        ))}
      </DropdownMenuGroup>
      <DropdownMenuItem label="Reply" icon="reply" />
    </DropdownMenu>
  );
}

describe('row group: what a system menu host is asked for', () => {
  it('a row group is an inline group with elementSize small; glyphs ride on the actions; the label stays the title', () => {
    const described = describeMenu(
      'Post',
      [
        <DropdownMenuGroup key="g" layout="row">
          <DropdownMenuItem label="Like" glyph="👍" />
          <DropdownMenuItem label="Save" icon="bookmark" glyph="★" />
        </DropdownMenuGroup>,
        <DropdownMenuItem key="r" label="Reply" />,
      ],
      {openURL},
    );
    expect(described?.description.children[0]).toEqual({
      type: 'menu',
      id: 'm.0',
      title: '',
      inline: true,
      elementSize: 'small',
      children: [
        {type: 'action', id: 'm.0.0', title: 'Like', glyph: '👍'},
        // An icon wins over a glyph: the host maps it to a platform symbol.
        {type: 'action', id: 'm.0.1', title: 'Save', icon: 'bookmark'},
      ],
    });
  });

  it('a list group (the default) has no elementSize; a glyph outside a row group still rides on its action', () => {
    const described = describeMenu(
      'Post',
      [
        <DropdownMenuGroup key="g" title="More">
          <DropdownMenuItem label="Wave" glyph="👋" />
        </DropdownMenuGroup>,
      ],
      {openURL},
    );
    const group = described?.description.children[0];
    expect(group?.type === 'menu' && group.elementSize).toBeUndefined();
    expect(group?.type === 'menu' && group.children[0]).toEqual({
      type: 'action',
      id: 'm.0.0',
      title: 'Wave',
      glyph: '👋',
    });
  });

  it('a row holds plain items only: a checkbox row in it keeps the drawn menu', () => {
    const described = describeMenu(
      'Post',
      <DropdownMenuGroup layout="row">
        <DropdownMenuCheckboxItem
          label="Pin"
          value={false}
          onChange={() => undefined}
        />
      </DropdownMenuGroup>,
      {openURL},
    );
    expect(described).toBeNull();
  });

  it('data mode: a ContextMenu section with layout row and glyph entries describes the same palette', () => {
    const tree = render(
      <SystemMenuProvider host={FAKE}>
        <ContextMenu
          id="cm"
          label="Reactions"
          items={[
            {
              type: 'section',
              layout: 'row',
              items: REACTIONS.map(reaction => ({
                label: reaction.label,
                glyph: reaction.glyph,
              })),
            },
            {label: 'Reply'},
          ]}>
          <View testID="area" />
        </ContextMenu>
      </SystemMenuProvider>,
    );
    expect(queryByTestID(tree.root, 'fake-system-menu')).not.toBeNull();
    const palette = host.props?.menu.children[0];
    expect(palette).toMatchObject({
      type: 'menu',
      inline: true,
      elementSize: 'small',
    });
    expect(
      palette?.type === 'menu' &&
        palette.children.map(child =>
          child.type === 'action'
            ? `${child.title}:${child.glyph}`
            : child.type,
        ),
    ).toEqual(['Like:👍', 'Love:❤️', 'Laugh:😆']);
  });
});

describe.each(['ios', 'android', 'web'] as const)(
  'row group: the drawn menu (%s look)',
  look => {
    useMenuLook(look);

    const open = (onReact = jest.fn()) => {
      const tree = render(reactionMenu(onReact));
      press(findByTestID(tree.root, 'm'));
      return {tree, onReact};
    };
    const cell = (tree: ReactTestRenderer, label: string): ReactTestInstance =>
      pressHostOf(findByTestID(tree.root, `r-${label}`));

    it('the cells sit side by side, share the row, and draw only the glyph; the label names each menu item', () => {
      const {tree} = open();
      const like = cell(tree, 'Like');
      let strip = like.parent as ReactTestInstance;
      while (typeof strip.type !== 'string')
        strip = strip.parent as ReactTestInstance;
      expect(flattenedStyle(strip).flexDirection).toBe('row');
      // A long row wraps at large text sizes (cells keep a square minimum) rather than overflowing the menu.
      expect(flattenedStyle(strip).flexWrap).toBe('wrap');
      expect(flattenedStyle(like)).toMatchObject({flexGrow: 1, flexBasis: 0});
      expect(like.props).toMatchObject({
        accessibilityRole: 'menuitem',
        accessibilityLabel: 'Like',
      });
      const words = like
        .findAll(node => (node.type as unknown) === 'Text')
        .map(node => node.props.children);
      expect(words).toEqual(['👍']);
      expect(
        findAllByRole(tree.root, 'menuitem').map(
          node => node.props.accessibilityLabel,
        ),
      ).toEqual(['Like', 'Love', 'Laugh', 'Reply']);
    });

    it('data mode: checkable glyph entries in a row section draw their glyphs, the checked one selected (a blank capsule)', () => {
      const onReact = jest.fn();
      const tree = render(
        <DropdownMenu
          id="m"
          button={{label: 'Add reaction'}}
          presentation="popover"
          items={[
            {
              type: 'section',
              layout: 'row',
              items: REACTIONS.map((reaction, index) => ({
                label: reaction.label,
                glyph: reaction.glyph,
                isChecked: index === 1,
                onClick: () => onReact(reaction.label),
              })),
            },
          ]}
        />,
      );
      press(findByTestID(tree.root, 'm'));
      const byLabel = (label: string) =>
        findAllByRole(tree.root, 'menuitem').find(
          node => node.props.accessibilityLabel === label,
        )!;
      const like = byLabel('Like');
      const love = byLabel('Love');
      expect(
        like
          .findAll(node => (node.type as unknown) === 'Text')
          .map(node => node.props.children),
      ).toEqual(['👍']);
      expect(
        love
          .findAll(node => (node.type as unknown) === 'Text')
          .map(node => node.props.children),
      ).toEqual(['❤️']);
      expect(love.props.accessibilityState).toMatchObject({checked: true});
      // Selected: a fill inside an accent ring; unselected: the same ring width, transparent (nothing moves).
      expect(flattenedStyle(love).backgroundColor).toBeDefined();
      expect(flattenedStyle(love).borderColor).not.toBe('transparent');
      expect(flattenedStyle(like).backgroundColor).toBeUndefined();
      expect(flattenedStyle(like).borderColor).toBe('transparent');
      expect(flattenedStyle(like).borderWidth).toBe(
        flattenedStyle(love).borderWidth,
      );
      // At least square, so a glyph is never narrower than its cell's share of the menu's minimum width.
      expect(flattenedStyle(like).minWidth).toBe(
        flattenedStyle(like).minHeight,
      );
      press(love);
      expect(onReact).toHaveBeenCalledWith('Love');
    });

    it('a checkbox item takes a glyph too (DropdownMenuCheckboxItem glyph, library addition)', () => {
      const tree = render(
        <DropdownMenu id="m" button={{label: 'More'}} items={[]}>
          <DropdownMenuCheckboxItem
            id="star"
            label="Starred"
            glyph="⭐️"
            value
            onChange={() => undefined}
          />
        </DropdownMenu>,
      );
      press(findByTestID(tree.root, 'm'));
      const row = pressHostOf(findByTestID(tree.root, 'star'));
      expect(
        row.find(
          node =>
            (node.type as unknown) === 'Text' && node.props.children === '⭐️',
        ).props.importantForAccessibility,
      ).toBe('no');
      expect(row.props.accessibilityState).toMatchObject({checked: true});
    });

    it('a glyph in a list row sits in the icon slot, hidden from screen readers (the label names the row)', () => {
      const tree = render(
        <DropdownMenu id="m" button={{label: 'More'}} items={[]}>
          <DropdownMenuItem id="wave" label="Wave" glyph="👋" />
        </DropdownMenu>,
      );
      press(findByTestID(tree.root, 'm'));
      const row = pressHostOf(findByTestID(tree.root, 'wave'));
      const glyph = row.find(
        node =>
          (node.type as unknown) === 'Text' && node.props.children === '👋',
      );
      expect(glyph.props.importantForAccessibility).toBe('no');
      expect(row.props.accessibilityLabel).toBe('Wave');
    });
  },
);

describe('row group: press controller (iOS look; Android adds only the ripple)', () => {
  useMenuLook('ios');

  it('a still tap reacts and closes the menu; travel past the slop does neither', () => {
    const onReact = jest.fn();
    const tree = render(reactionMenu(onReact));
    press(findByTestID(tree.root, 'm'));
    const cell = () => pressHostOf(findByTestID(tree.root, 'r-Love'));
    expect(isPressControlled(cell().props.onTouchStart)).toBe(true);
    finger(cell(), 10, 10).move(40, 10).release();
    expect(onReact).not.toHaveBeenCalled();
    finger(cell(), 10, 10).release();
    expect(onReact).toHaveBeenCalledWith('Love');
    act(() => jest.runAllTimers());
    expect(queryByTestID(tree.root, 'r-Love')).toBeNull();
  });
});
