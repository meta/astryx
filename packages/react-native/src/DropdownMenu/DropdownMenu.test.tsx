// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenu. These tests check what the view tree sets (surfaces, styles, accessibility properties, callbacks,
 * focus events, announcements), not what VoiceOver or TalkBack read or what a device draws. Jest runs with fake
 * timers; RN's Jest mocks never call measureInWindow back, so the layer tests stub it.
 */
import React from 'react';
import {BackHandler, Modal} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {useMenuLook} from '../../test/platform';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  isIconGlyph,
  press,
  queryByTestID,
} from '../../test/tree';
import {LinkContext} from '../internal/link';
import {LayerProvider} from '../Layer/LayerProvider';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DropdownMenu, type DropdownMenuProps} from './DropdownMenu';
import {
  DROPDOWN_MENU_CONTRACT,
  type DropdownMenuOption,
} from './DropdownMenu.contract';
import {examples} from './DropdownMenu.examples';
import {DropdownMenuItem} from './DropdownMenuItem';
import {DropdownMenuSubMenu} from './DropdownMenuSubMenu';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
const light = neutralTheme.light;
const ITEMS: readonly DropdownMenuOption[] = [
  {label: 'Edit', icon: 'wrench'},
  {label: 'Duplicate'},
  {type: 'divider'},
  {label: 'Delete', variant: 'destructive'},
];
const mounted: ReactTestRenderer[] = [];
function track(tree: ReactTestRenderer): ReactTestRenderer {
  mounted.push(tree);
  return tree;
}
function element(
  props: Partial<DropdownMenuProps> = {},
  layer = false,
): React.ReactElement {
  const menu = (
    <DropdownMenu id="m" button={{label: 'Actions'}} items={ITEMS} {...props} />
  );
  return layer ? <LayerProvider id="layers">{menu}</LayerProvider> : menu;
}
const renderWithThemeElement = (props: Partial<DropdownMenuProps>) =>
  themedElement(element(props));
const mount = (props: Partial<DropdownMenuProps> = {}, layer = false) =>
  track(renderWithTheme(element(props, layer)));
const trigger = (tree: ReactTestRenderer) => findByTestID(tree.root, 'm');
const menu = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'm-menu');
const rows = (tree: ReactTestRenderer) => findAllByRole(tree.root, 'menuitem');
function stubMeasure(
  node: ReactTestInstance,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const owner = node.instance ? node : node.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(x, y, width, height);
}

describe('DropdownMenu', () => {
  // Core's look (web parity): these tests pin core's tokens; the iOS and Android looks are pinned in DropdownMenu/drawnMenu.test.tsx.
  useMenuLook('web');

  afterEach(() => {
    jest.restoreAllMocks();
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: library defaults (presentation auto); menuWidth is web-only (renderTrigger is offered); items is required', () => {
    const core = DROPDOWN_MENU_CONTRACT.core;
    expect([
      core.presentation?.default,
      core.placement?.default,
      core.alignment?.default,
      core.hasChevron?.default,
    ]).toEqual(['auto', 'below', 'start', true]);
    expect(core.items?.required).toBe(true);
    expect(DROPDOWN_MENU_CONTRACT.webOnly).toEqual(['menuWidth']);
    expect(DROPDOWN_MENU_CONTRACT.baseTarget).toBe('trigger');
  });

  it('trigger: a button named by button.label with the expanded state, Button colours and a chevron; default label "Menu"', () => {
    const tree = mount();
    expectAccessible(trigger(tree), {
      role: 'button',
      label: 'Actions',
      state: {expanded: false, disabled: false},
    });
    expect(flattenedStyle(trigger(tree))).toMatchObject({
      backgroundColor: light.color.neutral,
      borderRadius: light.radius.element,
    });
    expect(
      trigger(tree).findAll(
        node => node.props.testID === undefined && isIconGlyph(node),
      ).length,
    ).toBeGreaterThan(0);
    expectAccessible(
      trigger(track(renderWithTheme(<DropdownMenu id="m" items={ITEMS} />))),
      {label: 'Menu'},
    );
    const bare = mount({
      hasChevron: false,
      button: {label: 'Actions', variant: 'primary'},
    });
    expect(flattenedStyle(trigger(bare))).toMatchObject({
      backgroundColor: light.color.accent,
    });
    expect(trigger(bare).findAll(node => isIconGlyph(node))).toHaveLength(0);
  });

  it('button.isIconOnly (library addition, QA-A-6): the icon alone in a square trigger, the label still its name; ignored without an icon', () => {
    const tree = mount({
      hasChevron: false,
      button: {label: 'On this page', icon: 'menu', isIconOnly: true},
    });
    expectAccessible(trigger(tree), {role: 'button', label: 'On this page'});
    expect(
      trigger(tree).findAll(
        node =>
          (node.type as unknown) === 'Text' &&
          node.props.children === 'On this page',
      ),
    ).toHaveLength(0);
    const spelled = mount({
      hasChevron: false,
      button: {label: 'On this page', icon: 'menu'},
    });
    expect(
      spelled.root.findAll(
        node =>
          (node.type as unknown) === 'Text' &&
          node.props.children === 'On this page',
      ).length,
    ).toBeGreaterThan(0);
    const noIcon = mount({
      hasChevron: false,
      button: {label: 'Sort', isIconOnly: true},
    });
    expect(
      noIcon.root.findAll(
        node =>
          (node.type as unknown) === 'Text' && node.props.children === 'Sort',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('uncontrolled: a press opens the in-place menu (onClick first), a row acts and closes it', () => {
    const order: string[] = [];
    const onEdit = jest.fn(() => order.push('edit'));
    const tree = mount({
      onClick: () => order.push('click'),
      onOpenChange: open => order.push(`open:${open}`),
      items: [{label: 'Edit', onClick: onEdit}],
    });
    expect(menu(tree)).toBeNull();
    press(trigger(tree));
    expect(menu(tree)).not.toBeNull();
    expectAccessible(trigger(tree), {state: {expanded: true}});
    press(findByText(tree.root, 'Edit'));
    expect(order).toEqual(['click', 'open:true', 'edit', 'open:false']);
    expect(menu(tree)).toBeNull();
  });

  it('controlled: isMenuOpen decides; requests go through onOpenChange', () => {
    const onOpenChange = jest.fn();
    const tree = mount({isMenuOpen: true, onOpenChange});
    expect(menu(tree)).not.toBeNull();
    press(trigger(tree));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(menu(tree)).not.toBeNull();
  });

  it('menu: role menu named by the trigger label; rows are menu items; anchored surface colours and padding; rows cap at 300 dp', () => {
    const tree = mount({isMenuOpen: true});
    expectAccessible(menu(tree) as ReactTestInstance, {
      role: 'menu',
      label: 'Actions',
    });
    expect(rows(tree).map(row => row.props.accessibilityLabel)).toEqual([
      'Edit',
      'Duplicate',
      'Delete',
    ]);
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-surface')),
    ).toMatchObject({
      backgroundColor: light.color.backgroundPopover,
      borderRadius: light.radius.container,
      padding: light.space.s1,
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-scroll')),
    ).toMatchObject({maxHeight: 300, flexGrow: 0});
    const taller = mount({isMenuOpen: true, menuMaxHeight: 480});
    expect(
      flattenedStyle(findByTestID(taller.root, 'm-menu-scroll')),
    ).toMatchObject({maxHeight: 480});
  });

  it('data mode: sections, dividers, nested items (a sub-menu), href through the app opener', () => {
    const openURL = jest.fn();
    const items: DropdownMenuOption[] = [
      {type: 'section', title: 'Project', items: [{label: 'Rename'}]},
      {type: 'divider'},
      {label: 'Move to', items: [{label: 'Archive'}]},
      {label: 'Docs', href: 'https://example.com'},
      {label: 'Bad', href: ['javascript', 'alert(1)'].join(':')},
    ];
    const tree = track(
      renderWithTheme(
        <LinkContext.Provider value={{openURL}}>
          {element({isMenuOpen: true, items})}
        </LinkContext.Provider>,
      ),
    );
    expectAccessible(findByText(tree.root, 'Project'), {role: 'header'});
    expectAccessible(rows(tree)[1] as ReactTestInstance, {
      label: 'Move to',
      state: {expanded: false},
    });
    press(findByText(tree.root, 'Docs'));
    press(findByText(tree.root, 'Bad'));
    expect(openURL.mock.calls).toEqual([['https://example.com']]);
  });

  it('compound mode: children render as rows when items is empty; a sub-menu drills in with a Back row and comes back', () => {
    const onSubChange = jest.fn();
    const tree = mount({
      isMenuOpen: true,
      items: [],
      children: [
        <DropdownMenuItem key="a" label="Rename" />,
        <DropdownMenuSubMenu
          key="b"
          id="sub"
          label="Move to"
          onOpenChange={onSubChange}>
          <DropdownMenuItem label="Archive" />
        </DropdownMenuSubMenu>,
      ],
    });
    press(findByTestID(tree.root, 'sub'));
    expect(onSubChange).toHaveBeenLastCalledWith(true);
    const back = findByText(tree.root, 'Back to Actions');
    expect(findByText(tree.root, 'Archive')).toBeTruthy();
    // The root view stays mounted, hidden from layout and screen readers.
    const hidden = findByTestID(tree.root, 'm-menu-level-0');
    expect(flattenedStyle(hidden)).toMatchObject({display: 'none'});
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
    press(back);
    expect(onSubChange).toHaveBeenLastCalledWith(false);
    expect(() => findByText(tree.root, 'Archive')).toThrow();
  });

  it('escape: Android back and the escape gesture leave a drilled-in view first, then close', () => {
    const add = jest.spyOn(BackHandler, 'addEventListener');
    const onOpenChange = jest.fn();
    const tree = mount({
      isMenuOpen: true,
      onOpenChange,
      items: [{label: 'Move to', items: [{label: 'Archive'}]}],
    });
    press(findByText(tree.root, 'Move to'));
    const handler = add.mock.calls.at(-1)?.[1] as () => boolean;
    act(() => {
      handler();
    });
    expect(() => findByText(tree.root, 'Archive')).toThrow();
    expect(onOpenChange).not.toHaveBeenCalled();
    act(() =>
      findByTestID(tree.root, 'm-menu-surface').props.onAccessibilityEscape(),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('in a LayerProvider: drawn in the host at the trigger, at least as wide; a touch outside closes; inside does not', () => {
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange}, true);
    const anchor = findByTestID(tree.root, 'm-anchor');
    stubMeasure(anchor, 40, 100, 120, 44);
    act(() =>
      anchor.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    press(trigger(tree));
    act(() =>
      findByTestID(tree.root, 'm-anchor').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 44}},
      }),
    );
    const host = findByTestID(tree.root, 'astryx-layer-host');
    expect(
      host.findAll(
        node => node.props.testID === 'm-menu' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    const box = findByTestID(tree.root, 'm-menu-surface');
    expect(
      flattenedStyle(findByTestID(tree.root, 'm-menu-width')).minWidth,
    ).toBe(120);
    act(() => box.props.onTouchStart());
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(menu(tree)).not.toBeNull();
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(menu(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('bottom-sheet: the rows open in a modal BottomSheet named by the label, with a heading and spacious rows', () => {
    const tree = mount({isMenuOpen: true, presentation: 'bottom-sheet'});
    expect(tree.root.findAllByType(Modal)[0]?.props.visible).toBe(true);
    expectAccessible(findByTestID(tree.root, 'm-menu-sheet'), {
      role: 'dialog',
      label: 'Actions',
    });
    // The menu's heading line (accessibilityRole header: the headings rotor), beside the sheet's own header row.
    expect(
      findAllByRole(tree.root, 'header').filter(
        node => node.children.join('') === 'Actions',
      ),
    ).toHaveLength(1);
    // One "Actions" heading for VoiceOver: the menu's visible title. The sheet's own (invisible) name heading is not
    // drawn; the sheet keeps the words as the dialog's name.
    expect(queryByTestID(tree.root, 'm-menu-sheet-name')).toBeNull();
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          (node.props.accessibilityRole ?? node.props.role) !== undefined &&
          ['header', 'heading'].includes(
            node.props.accessibilityRole ?? node.props.role,
          ) &&
          (node.props.accessibilityLabel === 'Actions' ||
            node.children.join('') === 'Actions'),
      ),
    ).toHaveLength(1);
    expect(flattenedStyle(rows(tree)[0] as ReactTestInstance)).toMatchObject({
      paddingVertical: light.space.s3,
    });
    expect(queryByTestID(tree.root, 'm-menu-surface')).toBeNull();
  });

  it('bottom-sheet focus (VoiceOver): a later open lands on the visible title heading, not Close or the first row', async () => {
    // The screen-reader setting re-renders the mounted sheet (its Close is drawn for a screen reader): inside act.
    act(() => fakeAccessibilityInfo.set('screenReader', true));
    const tree = mount({presentation: 'bottom-sheet'});
    act(() => jest.runOnlyPendingTimers());
    act(() => {
      fakeAccessibilityInfo.reset();
      fakeAccessibilityInfo.set('screenReader', true);
    });
    act(() => jest.runOnlyPendingTimers());
    fakeAccessibilityInfo.focused.length = 0;
    press(trigger(tree));
    // The sheet mounts on open and reads the screen-reader setting (a promise): settle promises and timers inside act.
    // Promises in an async act, timers in a sync one (running fake timers inside the async act also flushes React's
    // own awaited-act check, which then warns falsely).
    for (let round = 0; round < 6; round += 1) {
      await act(async () => {
        await Promise.resolve();
      });
      act(() => jest.runOnlyPendingTimers());
    }
    const focused = fakeAccessibilityInfo.focused as Array<{
      props?: {
        children?: unknown;
        accessibilityLabel?: string;
        role?: string;
        accessibilityRole?: string;
      };
    }>;
    expect(focused.length).toBeGreaterThan(0);
    const landed = focused[focused.length - 1]!;
    expect(landed.props?.children).toBe('Actions');
    expect(landed.props?.role ?? landed.props?.accessibilityRole).toMatch(
      /^head(ing|er)$/,
    );
    expect(
      focused.some(
        node =>
          node.props?.accessibilityLabel === 'Close' ||
          node.props?.accessibilityLabel === 'Edit',
      ),
    ).toBe(false);
  });

  it('focus: mounting open moves no focus; a later open focuses the first enabled row; closing returns focus to the trigger', () => {
    const tree = mount({
      items: [{label: 'Locked', isDisabled: true}, {label: 'Edit'}],
    });
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.focused).toEqual([]);
    press(trigger(tree));
    act(() => jest.runOnlyPendingTimers());
    expect(
      fakeAccessibilityInfo.focused.map(
        node =>
          (node as {props?: {accessibilityLabel?: string}}).props
            ?.accessibilityLabel,
      ),
    ).toEqual(['Edit']);
    press(trigger(tree));
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.focused).toHaveLength(2);
    expect(
      (fakeAccessibilityInfo.focused[1] as {props?: {testID?: string}}).props
        ?.testID,
    ).toBe('m');
    jest.clearAllTimers();
    fakeAccessibilityInfo.reset();
    mount({isMenuOpen: true});
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.focused).toEqual([]);
  });

  it('disabled and loading triggers block presses; loading is busy and announced once after mount', () => {
    const disabled = mount({button: {label: 'Actions', isDisabled: true}});
    press(trigger(disabled));
    expect(menu(disabled)).toBeNull();
    expectAccessible(trigger(disabled), {state: {disabled: true}});
    expect(flattenedStyle(trigger(disabled))).toMatchObject({
      backgroundColor: light.color.backgroundMuted,
    });
    const tree = mount();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        renderWithThemeElement({button: {label: 'Actions', isLoading: true}}),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['loading']);
    act(() =>
      tree.update(
        renderWithThemeElement({button: {label: 'Actions', isLoading: true}}),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['loading']);
    press(trigger(tree));
    expect(menu(tree)).toBeNull();
    expectAccessible(trigger(tree), {state: {busy: true, disabled: true}});
  });

  it('base props on the trigger; isHidden hides it and keeps the menu closed', () => {
    const tree = mount({isMenuOpen: true, isHidden: true});
    const node = trigger(tree);
    expect(node.props.nativeID).toBe('m');
    expect(flattenedStyle(node)).toMatchObject({display: 'none'});
    expect(node.props.accessibilityElementsHidden).toBe(true);
    expect(menu(tree)).toBeNull();
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(element({isMenuOpen: true}), root => [
      findByTestID(root, 'm'),
      findByTestID(root, 'm-menu-surface'),
      ...findAllByRole(root, 'menuitem'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(element({isMenuOpen: true}));
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });
});
