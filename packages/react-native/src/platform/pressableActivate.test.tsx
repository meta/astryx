// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * iOS assistive activation of the library's press targets: VoiceOver's double-tap and Full Keyboard Access's Space call
 * the focused element's `accessibilityActivate`, which React Native's new architecture answers only through
 * `onAccessibilityTap`. Every library Pressable carries one that runs its `onPress` (a disabled one none), except inside
 * a wrapper that opens from its child's touches, where UIKit's centre tap stays; on Android nothing changes (TalkBack's
 * double-tap goes through the press). Render-model facts; VoiceOver itself is not run here.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, findByText, pointWithMouse, press} from '../../test/tree';
import {AppShellContext} from '../AppShell/internal/context';
import {Button} from '../Button/Button';
import {DateInput} from '../DateInput/DateInput';
import {DateRangeInput} from '../DateRangeInput/DateRangeInput';
import {HoverCard} from '../HoverCard/HoverCard';
import {Popover} from '../Popover/Popover';
import {SideNav} from '../SideNav/SideNav';
import {SideNavHeading} from '../SideNav/SideNavHeading';
import {SideNavItem} from '../SideNav/SideNavItem';
import {Table} from '../Table/Table';
import {Tooltip} from '../Tooltip/Tooltip';
import {PageDotsView} from '../Carousel/internal/pageDots';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {IconButton} from '../IconButton/IconButton';
import {MobileNavToggle} from '../MobileNav/MobileNavToggle';
import {
  resetToggleOrigin,
  sideFromLastToggle,
} from '../MobileNav/internal/toggleOrigin';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {Pressable} from './Pressable';

function withOS(os: 'ios' | 'android', run: () => void): void {
  const restore = jest.replaceProperty(Platform, 'OS', os);
  try {
    run();
  } finally {
    restore.restore();
  }
}

/** VoiceOver's double-tap on the element: its host's `onAccessibilityTap`. */
function activate(node: ReactTestInstance): void {
  const tap = node.props.onAccessibilityTap as (() => void) | undefined;
  expect(typeof tap).toBe('function');
  act(() => tap?.());
}

describe('iOS: a VoiceOver double-tap or Full Keyboard Access Space activates the target itself', () => {
  it('Pressable: onAccessibilityTap runs onPress; a caller’s own is kept; a disabled one has none', () => {
    withOS('ios', () => {
      const onPress = jest.fn();
      const tree = renderWithTheme(
        <Pressable testID="p" accessibilityRole="button" onPress={onPress}>
          <Text>Share</Text>
        </Pressable>,
      );
      activate(findByTestID(tree.root, 'p'));
      expect(onPress).toHaveBeenCalledTimes(1);

      const own = jest.fn();
      const mine = renderWithTheme(
        <Pressable testID="p" onPress={onPress} onAccessibilityTap={own} />,
      );
      activate(findByTestID(mine.root, 'p'));
      expect(own).toHaveBeenCalledTimes(1);
      expect(onPress).toHaveBeenCalledTimes(1);

      const off = renderWithTheme(
        <Pressable testID="p" onPress={onPress} disabled />,
      );
      expect(
        findByTestID(off.root, 'p').props.onAccessibilityTap,
      ).toBeUndefined();
    });
  });

  it('Button, IconButton and ToggleButton: the double-tap runs the button (a toggle flips); disabled or loading runs nothing', () => {
    withOS('ios', () => {
      const onClick = jest.fn();
      const button = renderWithTheme(
        <Button id="b" label="Share" onClick={onClick} />,
      );
      activate(findByTestID(button.root, 'b'));
      expect(onClick).toHaveBeenCalledTimes(1);

      const icon = renderWithTheme(
        <IconButton
          id="i"
          label="More options"
          icon="moreHorizontal"
          onClick={onClick}
        />,
      );
      activate(findByTestID(icon.root, 'i'));
      expect(onClick).toHaveBeenCalledTimes(2);

      const onPressedChange = jest.fn();
      const toggle = renderWithTheme(
        <ToggleButton
          id="t"
          label="Like"
          isPressed={false}
          onPressedChange={onPressedChange}
        />,
      );
      activate(findByTestID(toggle.root, 't'));
      expect(onPressedChange).toHaveBeenCalledWith(true);

      const disabled = renderWithTheme(
        <Button id="b" label="Share" onClick={onClick} isDisabled />,
      );
      const tap = findByTestID(disabled.root, 'b').props.onAccessibilityTap as
        (() => void) | undefined;
      act(() => tap?.());
      const loading = renderWithTheme(
        <Button id="b" label="Share" onClick={onClick} isLoading />,
      );
      activate(findByTestID(loading.root, 'b'));
      expect(onClick).toHaveBeenCalledTimes(2);
    });
  });

  it('DropdownMenu and MoreMenu triggers (the button look): the double-tap opens the menu; a disabled trigger does not', () => {
    withOS('ios', () => {
      const onOpenChange = jest.fn();
      const menu = renderWithTheme(
        <DropdownMenu
          id="m"
          button={{label: 'Actions'}}
          items={[{label: 'Edit'}]}
          onOpenChange={onOpenChange}
        />,
      );
      activate(findByTestID(menu.root, 'm'));
      expect(onOpenChange).toHaveBeenLastCalledWith(true);
      act(() => menu.unmount());

      const onMoreOpenChange = jest.fn();
      const more = renderWithTheme(
        <MoreMenu
          id="more"
          label="More options"
          items={[{label: 'Report'}]}
          onOpenChange={onMoreOpenChange}
        />,
      );
      activate(findByTestID(more.root, 'more'));
      expect(onMoreOpenChange).toHaveBeenLastCalledWith(true);
      act(() => more.unmount());

      const blocked = jest.fn();
      const off = renderWithTheme(
        <DropdownMenu
          id="m"
          button={{label: 'Actions', isDisabled: true}}
          items={[{label: 'Edit'}]}
          onOpenChange={blocked}
        />,
      );
      const tap = findByTestID(off.root, 'm').props.onAccessibilityTap as
        (() => void) | undefined;
      act(() => tap?.());
      expect(blocked).not.toHaveBeenCalled();
      act(() => off.unmount());
    });
  });
});

describe('iOS: a press that reads its touch answers the activation itself (an activation has no position)', () => {
  it('page dots (adjustable): the double-tap steps forward, as the increment action does; at the last page or disabled it does nothing', () => {
    withOS('ios', () => {
      const onChange = jest.fn();
      const dots = (page: number, isDisabled = false) =>
        renderWithTheme(
          <PageDotsView
            id="dots"
            inspectName="PageDots"
            page={page}
            totalPages={4}
            onChange={onChange}
            isDisabled={isDisabled}
          />,
        );
      activate(findByTestID(dots(2).root, 'dots'));
      expect(onChange).toHaveBeenLastCalledWith(3);
      activate(findByTestID(dots(4).root, 'dots'));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(
        findByTestID(dots(2, true).root, 'dots').props.onAccessibilityTap,
      ).toBeUndefined();
    });
  });

  it('MobileNavToggle: the double-tap opens the drawer from the toggle’s side (its measured centre stands for the touch)', () => {
    withOS('ios', () => {
      resetToggleOrigin();
      const setMobileNavOpen = jest.fn();
      const tree = renderWithTheme(
        <AppShellContext.Provider
          value={{
            isMobile: true,
            hasMobileNav: true,
            isMobileNavOpen: false,
            setMobileNavOpen,
          }}>
          <MobileNavToggle id="toggle" />
        </AppShellContext.Provider>,
      );
      // The toggle measured at the window's right end (a trailing toggle).
      const node = findByTestID(tree.root, 'toggle');
      const owner = node.instance ? node : node.parent;
      (
        owner?.instance as {
          measureInWindow: (
            callback: (x: number, y: number, width: number) => void,
          ) => void;
        }
      ).measureInWindow = callback => callback(700, 0, 44);
      activate(node);
      expect(setMobileNavOpen).toHaveBeenCalledWith(true);
      expect(sideFromLastToggle(false)).toBe('end');
      act(() => tree.unmount());
    });
  });
});

/**
 * iOS's activation as React Native's new architecture runs it: the element's `onAccessibilityTap` when it has one, else
 * UIKit's tap at its centre (the touch reaches every ancestor's touch handlers and the element's own press).
 */
function assistiveActivate(node: ReactTestInstance): void {
  const tap = node.props.onAccessibilityTap as (() => void) | undefined;
  if (tap !== undefined) {
    act(() => tap());
    return;
  }
  const chain: ReactTestInstance[] = [];
  for (let at: ReactTestInstance | null = node; at; at = at.parent) {
    if (typeof at.type === 'string') {
      chain.push(at);
    }
  }
  const touch = {nativeEvent: {pageX: 10, pageY: 10, touches: [{}]}};
  act(() => {
    for (const host of chain) {
      (host.props.onTouchStart as ((e: unknown) => void) | undefined)?.(touch);
    }
  });
  press(node);
  act(() => {
    for (const host of chain) {
      (host.props.onTouchEnd as ((e: unknown) => void) | undefined)?.({
        nativeEvent: {},
      });
    }
  });
}

/** The host a VoiceOver user or a Full Keyboard Access user focuses: the innermost one named `label`. */
function byLabel(root: ReactTestInstance, label: string): ReactTestInstance {
  const found = root.findAll(
    node =>
      typeof node.type === 'string' && node.props.accessibilityLabel === label,
  );
  expect(found.length).toBeGreaterThan(0);
  return found[found.length - 1]!;
}

describe('iOS, no screen reader: inside a wrapper that opens from its child’s touches, the activation stays UIKit’s centre tap', () => {
  const popoverOpen = (root: ReactTestInstance) =>
    root.findAllByType(Popover)[0]!.props.isOpen as boolean | undefined;

  it('a Popover around a Button or an IconButton opens', () => {
    withOS('ios', () => {
      for (const child of [
        <Button key="b" id="trigger" label="Share" />,
        <IconButton key="i" id="trigger" label="More" icon="moreHorizontal" />,
      ]) {
        const onOpenChange = jest.fn();
        const tree = renderWithTheme(
          <Popover
            label="Options"
            content={<Text>Options</Text>}
            onOpenChange={onOpenChange}>
            {child}
          </Popover>,
        );
        const target = findByTestID(tree.root, 'trigger');
        expect(target.props.onAccessibilityTap).toBeUndefined();
        assistiveActivate(target);
        expect(onOpenChange).toHaveBeenLastCalledWith(true);
        act(() => tree.unmount());
      }
    });
  });

  it('SideNavHeading: the whole-row menu and the chevron menu open', () => {
    withOS('ios', () => {
      const menu = <Button id="switch" label="Switch workspace" />;
      const row = renderWithTheme(
        <SideNavHeading id="h" heading="Acme Console" menu={menu} />,
      );
      assistiveActivate(findByTestID(row.root, 'h'));
      expect(findByTestID(row.root, 'switch')).toBeTruthy();
      act(() => row.unmount());
      const withLink = renderWithTheme(
        <SideNavHeading
          id="h"
          heading="Acme Console"
          headingHref="https://example.com/"
          menu={menu}
        />,
      );
      assistiveActivate(
        withLink.root
          .findByType(IconButton)
          .findAll(
            node =>
              typeof node.type === 'string' &&
              node.props.accessibilityRole === 'button',
          )[0]!,
      );
      expect(findByTestID(withLink.root, 'switch')).toBeTruthy();
      act(() => withLink.unmount());
    });
  });

  it('SideNavItem in a collapsed rail: its flyout opens', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        <SideNav collapsible={{isCollapsed: true}}>
          <SideNavItem id="p" label="Projects" icon="funnel">
            <SideNavItem id="child" label="Astryx" onClick={() => undefined} />
          </SideNavItem>
        </SideNav>,
      );
      assistiveActivate(findByTestID(tree.root, 'p'));
      expect(findByTestID(tree.root, 'child')).toBeTruthy();
      act(() => tree.unmount());
    });
  });

  it('a Table column filter opens its content', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        <Table
          id="t"
          data={[{id: '1', name: 'Ada'}]}
          idKey="id"
          columns={[
            {
              key: 'name',
              header: 'Name',
              filter: {content: <Text>Name editor</Text>},
            },
          ]}
        />,
      );
      assistiveActivate(byLabel(tree.root, 'Filter Name'));
      expect(findByText(tree.root, 'Name editor')).toBeDefined();
      act(() => tree.unmount());
    });
  });

  it('DateInput and DateRangeInput popover calendars open', () => {
    withOS('ios', () => {
      // Touch: the field itself opens the popover (its own press, no wrapper opener).
      const date = renderWithTheme(
        <DateInput
          label="Due"
          value=""
          onChange={() => undefined}
          presentation="popover"
        />,
      );
      assistiveActivate(byLabel(date.root, 'Due'));
      expect(popoverOpen(date.root)).toBe(true);
      act(() => date.unmount());
      // The typed field (a mouse or trackpad): its calendar button inside the popover's opener.
      const typed = renderWithTheme(
        <DateInput
          label="Due"
          value=""
          onChange={() => undefined}
          presentation="popover"
        />,
      );
      pointWithMouse(typed.root);
      assistiveActivate(byLabel(typed.root, 'Choose date, Due'));
      expect(popoverOpen(typed.root)).toBe(true);
      act(() => typed.unmount());
      const range = renderWithTheme(
        <DateRangeInput
          label="Stay"
          value={{start: '', end: ''}}
          onChange={() => undefined}
          presentation="popover"
        />,
      );
      const opener = range.root
        .findAllByType(Popover)[0]!
        .findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.accessibilityRole === 'button',
        )[0]!;
      assistiveActivate(opener);
      expect(popoverOpen(range.root)).toBe(true);
      act(() => range.unmount());
    });
  });

  it('nested wrappers compose: a Popover whose trigger wraps its Button in a Tooltip or a HoverCard still opens; a Tooltip alone or a default HoverCard keeps the Pressable’s own activation', () => {
    withOS('ios', () => {
      for (const wrap of [
        (child: React.ReactElement) => (
          <Tooltip content="Share this post">{child}</Tooltip>
        ),
        (child: React.ReactElement) => (
          <HoverCard content={<Text>Card</Text>} touchTrigger="none">
            {child}
          </HoverCard>
        ),
      ]) {
        const onOpenChange = jest.fn();
        const tree = renderWithTheme(
          <Popover
            label="Options"
            content={<Text>Options</Text>}
            onOpenChange={onOpenChange}>
            {wrap(<Button id="trigger" label="Share" />)}
          </Popover>,
        );
        const target = findByTestID(tree.root, 'trigger');
        expect(target.props.onAccessibilityTap).toBeUndefined();
        assistiveActivate(target);
        expect(onOpenChange).toHaveBeenLastCalledWith(true);
        act(() => tree.unmount());
      }
      const onPress = jest.fn();
      const alone = renderWithTheme(
        <Tooltip content="Share this post">
          <Button id="trigger" label="Share" onClick={onPress} />
        </Tooltip>,
      );
      const target = findByTestID(alone.root, 'trigger');
      expect(typeof target.props.onAccessibilityTap).toBe('function');
      assistiveActivate(target);
      expect(onPress).toHaveBeenCalledTimes(1);
      act(() => alone.unmount());
      // A default HoverCard (auto) opens only from a touch its wrapper is granted, which a press target inside takes.
      const card = renderWithTheme(
        <HoverCard content={<Text>Card</Text>}>
          <Button id="trigger" label="Ada" />
        </HoverCard>,
      );
      expect(
        typeof findByTestID(card.root, 'trigger').props.onAccessibilityTap,
      ).toBe('function');
      act(() => card.unmount());
    });
  });

  it('a HoverCard or a Tooltip that opens on a tap opens around a Button', () => {
    withOS('ios', () => {
      const onCard = jest.fn();
      const card = renderWithTheme(
        <HoverCard
          content={<Text>Card</Text>}
          touchTrigger="tap"
          onOpenChange={onCard}>
          <Button id="trigger" label="Ada" />
        </HoverCard>,
      );
      assistiveActivate(findByTestID(card.root, 'trigger'));
      expect(onCard).toHaveBeenLastCalledWith(true);
      act(() => card.unmount());
      const onTip = jest.fn();
      const tip = renderWithTheme(
        <Tooltip content="Full title" touchTrigger="tap" onOpenChange={onTip}>
          <Button id="trigger" label="Ada" />
        </Tooltip>,
      );
      assistiveActivate(findByTestID(tip.root, 'trigger'));
      expect(onTip).toHaveBeenLastCalledWith(true);
      act(() => tip.unmount());
    });
  });
});

describe('Android: nothing changes (TalkBack activates through the press)', () => {
  it('the library Pressable, a Button and a menu trigger carry no onAccessibilityTap', () => {
    withOS('android', () => {
      const tree = renderWithTheme(
        <>
          <Pressable testID="p" onPress={() => undefined} />
          <Button id="b" label="Share" onClick={() => undefined} />
          <DropdownMenu
            id="m"
            button={{label: 'Actions'}}
            items={[{label: 'Edit'}]}
          />
        </>,
      );
      for (const id of ['p', 'b', 'm']) {
        expect(
          findByTestID(tree.root, id).props.onAccessibilityTap,
        ).toBeUndefined();
      }
      act(() => tree.unmount());
    });
  });
});
