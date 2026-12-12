// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenuItem. These tests check what the view tree sets (roles, labels, states, styles, callbacks, focus events), not
 * what VoiceOver or TalkBack read or what a device draws. Rows are rendered in an open DropdownMenu (drawn in place
 * without a LayerProvider) or in the doc-site MenuPreview.
 */
import React from 'react';
import {destructiveTextFor} from '../theme/contrast';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {useMenuLook} from '../../test/platform';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, isIconGlyph, press} from '../../test/tree';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DropdownMenu} from './DropdownMenu';
import {LinkContext} from '../internal/link';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DROPDOWN_MENU_ITEM_CONTRACT} from './DropdownMenuItem.contract';
import {examples} from './DropdownMenuItem.examples';
import {Platform} from 'react-native';

const light = neutralTheme.light;
const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
/** An open, controlled DropdownMenu around `rows`; onOpenChange reports close requests. */
function inMenu(
  rows: React.ReactNode,
  onOpenChange: (isOpen: boolean) => void = () => undefined,
): React.ReactElement {
  return (
    <DropdownMenu
      id="m"
      button={{label: 'Actions'}}
      items={[]}
      isMenuOpen
      onOpenChange={onOpenChange}>
      {rows}
    </DropdownMenu>
  );
}
const mount = (node: React.ReactElement) => track(renderWithTheme(node));
function bareRender(node: React.ReactElement): void {
  let bare!: ReactTestRenderer;
  act(() => {
    bare = renderer.create(node);
  });
  expect(bare.toJSON()).not.toBeNull();
  act(() => bare.unmount());
}
const cleanup = () => {
  jest.restoreAllMocks();
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
};
type Node = ReactTestInstance;

describe('DropdownMenuItem', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(cleanup);

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults; target, rel, xstyle and ref are web-only; onClick takes no event', () => {
    const core = DROPDOWN_MENU_ITEM_CONTRACT.core;
    expect([
      core.isDisabled?.default,
      core.hasCloseOnSelect?.default,
      core.variant?.default,
    ]).toEqual([false, true, 'default']);
    expect(core.variant?.values).toEqual(['default', 'destructive']);
    expect(DROPDOWN_MENU_ITEM_CONTRACT.webOnly).toEqual([
      'target',
      'rel',
      'xstyle',
      'ref',
    ]);
  });

  it('one menu item element named by label and description; icon decorative; body and supporting text colours', () => {
    const tree = mount(
      inMenu(
        <DropdownMenuItem
          id="i"
          label="Copy"
          description="Copies the selection"
          icon="copy"
        />,
      ),
    );
    const row = findByTestID(tree.root, 'i');
    expectAccessible(row, {
      role: 'menuitem',
      label: 'Copy, Copies the selection',
      state: {disabled: false},
      accessible: true,
    });
    expect(flattenedStyle(findByText(tree.root, 'Copy'))).toMatchObject({
      color: light.color.textPrimary,
    });
    expect(
      flattenedStyle(findByText(tree.root, 'Copies the selection')),
    ).toMatchObject({color: light.color.textSecondary});
    const icon = row.findAll(node => isIconGlyph(node))[0] as Node;
    expect(
      icon.props.accessible === false ||
        icon.parent?.props.accessible === false ||
        icon.props.accessibilityElementsHidden === true ||
        icon.parent?.props.importantForAccessibility === 'no',
    ).toBe(true);
  });

  it('QA-10: on iOS the row is a button natively (role wins over accessibilityRole; Fabric gives menuitem no trait); Android keeps menu item', () => {
    const ios = jest.replaceProperty(Platform, 'OS', 'ios');
    const tree = mount(inMenu(<DropdownMenuItem id="i" label="Copy" />));
    const row = findByTestID(tree.root, 'i');
    expect(row.props.role).toBe('button');
    expect(row.props.accessibilityRole).toBe('menuitem');
    ios.restore();
    const android = jest.replaceProperty(Platform, 'OS', 'android');
    const other = mount(inMenu(<DropdownMenuItem id="j" label="Copy" />));
    expect(findByTestID(other.root, 'j').props.role).toBeUndefined();
    expect(findByTestID(other.root, 'j').props.accessibilityRole).toBe(
      'menuitem',
    );
    android.restore();
  });

  it('press: onClick, then the menu closes; hasCloseOnSelect={false} keeps it open', () => {
    const order: string[] = [];
    const tree = mount(
      inMenu(
        <DropdownMenuItem
          id="i"
          label="Edit"
          onClick={() => order.push('click')}
        />,
        open => order.push(`open:${open}`),
      ),
    );
    press(findByTestID(tree.root, 'i'));
    expect(order).toEqual(['click', 'open:false']);
    const onOpenChange = jest.fn();
    const kept = mount(
      inMenu(
        <DropdownMenuItem id="k" label="Refresh" hasCloseOnSelect={false} />,
        onOpenChange,
      ),
    );
    press(findByTestID(kept.root, 'k'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('href: an accepted address opens through the app opener after onClick; a rejected one opens nothing', () => {
    const openURL = jest.fn();
    const onClick = jest.fn();
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        {inMenu([
          <DropdownMenuItem
            key="a"
            id="a"
            label="Docs"
            href="https://example.com"
            onClick={onClick}
          />,
          <DropdownMenuItem
            key="b"
            id="b"
            label="Bad"
            href={['javascript', 'void(0)'].join(':')}
          />,
        ])}
      </LinkContext.Provider>,
    );
    press(findByTestID(tree.root, 'a'));
    press(findByTestID(tree.root, 'b'));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(openURL.mock.calls).toEqual([['https://example.com']]);
  });

  it('disabled: no press, disabled state, words in textDisabled (no opacity)', () => {
    const onClick = jest.fn();
    const onOpenChange = jest.fn();
    const tree = mount(
      inMenu(
        <DropdownMenuItem id="i" label="Edit" isDisabled onClick={onClick} />,
        onOpenChange,
      ),
    );
    press(findByTestID(tree.root, 'i'));
    expect(onClick).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
    expectAccessible(findByTestID(tree.root, 'i'), {state: {disabled: true}});
    expect(flattenedStyle(findByText(tree.root, 'Edit'))).toMatchObject({
      color: light.color.textDisabled,
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'i')).opacity,
    ).toBeUndefined();
  });

  it('destructive: label and description in the destructive text red (textError, stepped to 4.5:1 where it falls short)', () => {
    const tree = mount(
      inMenu(
        <DropdownMenuItem
          label="Delete"
          description="Cannot be undone"
          variant="destructive"
        />,
      ),
    );
    expect(flattenedStyle(findByText(tree.root, 'Delete'))).toMatchObject({
      color: destructiveTextFor(light.color),
    });
    expect(
      flattenedStyle(findByText(tree.root, 'Cannot be undone')),
    ).toMatchObject({color: destructiveTextFor(light.color)});
  });

  it('density follows the menu: md in an anchored menu, spacious in the bottom sheet (core item sizes, web parity)', () => {
    const tree = mount(inMenu(<DropdownMenuItem id="i" label="Edit" />));
    // core DropdownMenuItem md: block space.s1_5, inline space.s2, Item's space.s2 gap; rounded concentrically in the menu
    // (radius.container − the menu padding space.s1).
    expect(flattenedStyle(findByTestID(tree.root, 'i'))).toMatchObject({
      paddingVertical: light.space.s1_5,
      paddingHorizontal: light.space.s2,
      gap: light.space.s2,
      borderRadius: light.radius.container - light.space.s1,
    });
    const sheet = mount(
      <DropdownMenu
        button={{label: 'Actions'}}
        items={[]}
        isMenuOpen
        presentation="bottom-sheet">
        <DropdownMenuItem id="s" label="Edit" />
      </DropdownMenu>,
    );
    // core's touch action list: a spacious ListItem (block and inline space.s3, Item's space.s2 gap, radius.element).
    expect(flattenedStyle(findByTestID(sheet.root, 's'))).toMatchObject({
      paddingVertical: light.space.s3,
      paddingHorizontal: light.space.s3,
      gap: light.space.s2,
      borderRadius: light.radius.element,
    });
  });

  it('base props on the row; isHidden hides it; no announcement; astryxPart', () => {
    const tree = mount(
      inMenu(<DropdownMenuItem id="i" label="Edit" isHidden />),
    );
    const row = findByTestID(tree.root, 'i');
    expect(row.props.nativeID).toBe('i');
    expect(flattenedStyle(row)).toMatchObject({display: 'none'});
    expect(row.props.accessibilityElementsHidden).toBe(true);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    expect(DropdownMenuItem.astryxPart).toBe('DropdownMenuItem');
  });

  it('reads the theme (two themes) and renders with no provider, also outside a menu', () => {
    expectTwoThemes(inMenu(<DropdownMenuItem id="i" label="Edit" />), root => [
      findByTestID(root, 'i'),
    ]);
    bareRender(<DropdownMenuItem label="Edit" onClick={() => undefined} />);
  });
});
