// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppShell. These tests check what the view tree sets (regions, variants, insets, the drawer and its context), not
 * what a device lays out or what VoiceOver or TalkBack read.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, press, textContent} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  fakeKeyboard,
  hostChildren,
  queryByText,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {InsetsProvider} from '../platform/insets';
import {Text} from '../Text/Text';
import {AppShell} from './AppShell';
import {APP_SHELL_CONTRACT} from './AppShell.contract';
import {APP_SHELL_DIVIDER_WIDTH} from './AppShell.styles';
import {examples} from './AppShell.examples';
import {useAppShell, type AppShellContextValue} from './internal/context';
import {Banner} from '../Banner/Banner';
import {BackHandler} from 'react-native';
import {SideNav} from '../SideNav/SideNav';
import {SideNavItem} from '../SideNav/SideNavItem';

const mockWindow = {width: 1024};
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: mockWindow.width,
    height: 800,
    scale: 2,
    fontScale: 1,
  }),
}));

const INSETS = {top: 47, right: 3, bottom: 34, left: 5};
const flat = (node: ReactTestInstance) =>
  Object.assign(
    {},
    ...[node.props.style].flat(Infinity).filter(Boolean),
  ) as Record<string, unknown>;

let shell: AppShellContextValue | null = null;
function ShellProbe() {
  shell = useAppShell();
  return null;
}

describe('AppShell', () => {
  beforeEach(() => {
    mockWindow.width = 1024;
    shell = null;
  });

  it('renders every example and state under both modes and themes', () => {
    mockWindow.width = 390;
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
    mockWindow.width = 1024;
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('VA-23: the banner example fills the slot with a Banner (core: slotElements Banner, status info, section container)', () => {
    const example = examples.examples.find(item => item.id === 'banner')!;
    const {tree} = render(
      <>{example.render(example.props as never, {} as never)}</>,
    );
    const banner = tree.root.findAllByType(Banner);
    expect(banner).toHaveLength(1);
    expect(banner[0]!.props).toMatchObject({
      status: 'info',
      container: 'section',
      title: 'Scheduled maintenance tonight',
    });
  });

  it('contract: defaults from the doc', () => {
    expect(APP_SHELL_CONTRACT.core.contentPadding?.default).toBe(0);
    expect(APP_SHELL_CONTRACT.core.height?.default).toBe('fill');
    expect(APP_SHELL_CONTRACT.core.variant?.default).toBe('elevated');
    expect(APP_SHELL_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('wide window: header (banner above top nav), then side nav beside the main content scroll view', () => {
    const {host} = render(
      <AppShell
        id="x"
        banner={<Text>Banner</Text>}
        topNav={<Text>Top</Text>}
        sideNav={<Text>Side</Text>}>
        <Text>Main</Text>
      </AppShell>,
    );
    const [header, body] = hostChildren(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(hostChildren(header).map(node => textContent(node))).toEqual([
      'Banner',
      'Top',
    ]);
    const [side, main] = hostChildren(body) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(textContent(side)).toBe('Side');
    expect(main.type).toBe('RCTScrollView');
    expect(textContent(main)).toBe('Main');
  });

  it('contentPadding pads the main content box with a space token', () => {
    const {host, a} = render(
      <AppShell id="x" contentPadding={4}>
        <Text>Main</Text>
      </AppShell>,
    );
    const main = hostChildren(
      hostChildren(host())[0] as ReactTestInstance,
    )[0] as ReactTestInstance;
    expect(main.props.contentContainerStyle).toEqual(
      expect.arrayContaining([
        expect.objectContaining({padding: a.tokens.space.s4}),
      ]),
    );
  });

  it('variants paint nav and content from the theme; section divides with core’s 1 px rule; elevated rounds the content’s top-start corner only between both navs on a wide window (web parity)', () => {
    const paint = (variant: 'wash' | 'surface' | 'section' | 'elevated') => {
      const {host, a} = render(
        <AppShell id="x" variant={variant} topNav={<Text>Top</Text>}>
          <Text>Main</Text>
        </AppShell>,
      );
      const [header, body] = hostChildren(host()) as [
        ReactTestInstance,
        ReactTestInstance,
      ];
      return {
        root: flat(host()),
        header: flat(header),
        main: flat(hostChildren(body)[0] as ReactTestInstance),
        a,
      };
    };
    const wash = paint('wash');
    expect(wash.root.backgroundColor).toBe(wash.a.tokens.color.backgroundBody);
    expect(wash.main.backgroundColor).toBe(wash.a.tokens.color.backgroundBody);
    const surface = paint('surface');
    expect(surface.header.backgroundColor).toBe(
      surface.a.tokens.color.backgroundSurface,
    );
    expect(surface.header.borderBottomWidth).toBeUndefined();
    const section = paint('section');
    expect(section.header).toMatchObject({
      borderBottomWidth: APP_SHELL_DIVIDER_WIDTH,
      borderBottomColor: section.a.tokens.color.border,
    });
    const elevated = paint('elevated');
    expect(elevated.header.backgroundColor).toBe(
      elevated.a.tokens.color.backgroundBody,
    );
    expect(elevated.main.backgroundColor).toBe(
      elevated.a.tokens.color.backgroundSurface,
    );
    expect([
      elevated.main.borderTopStartRadius,
      elevated.main.borderRadius,
      elevated.main.boxShadow,
    ]).toEqual([undefined, undefined, undefined]);
    const framed = render(
      <AppShell
        id="x"
        variant="elevated"
        topNav={<Text>Top</Text>}
        sideNav={<Text>Side</Text>}>
        <Text>Main</Text>
      </AppShell>,
    );
    const [, framedBody] = hostChildren(framed.host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(
      flat(hostChildren(framedBody)[1] as ReactTestInstance),
    ).toMatchObject({
      backgroundColor: framed.a.tokens.color.backgroundSurface,
      borderTopStartRadius: framed.a.tokens.radius.page,
    });
  });

  it('insets: the header takes the top and side insets, the content end the bottom inset; no header, no top inset', () => {
    const {host} = render(
      <InsetsProvider insets={INSETS}>
        <AppShell id="x" topNav={<Text>Top</Text>}>
          <Text>Main</Text>
        </AppShell>
      </InsetsProvider>,
    );
    const [header, body] = hostChildren(host()) as [
      ReactTestInstance,
      ReactTestInstance,
    ];
    expect(flat(header)).toMatchObject({
      paddingTop: 47,
      paddingStart: 5,
      paddingEnd: 3,
    });
    const main = hostChildren(body)[0] as ReactTestInstance;
    expect(
      Object.assign({}, ...[main.props.contentContainerStyle].flat()),
    ).toMatchObject({paddingBottom: 34});
    const bare = render(
      <InsetsProvider insets={INSETS}>
        <AppShell id="x">
          <Text>Main</Text>
        </AppShell>
      </InsetsProvider>,
    );
    expect(hostChildren(bare.host()).map(node => node.type)).toEqual(['View']);
    expect(JSON.stringify(bare.host().props.style)).not.toContain('47');
  });

  it('inside a frame that owns the safe area it applies no insets', () => {
    const {host} = render(
      <InsetsProvider insets={INSETS}>
        <AppShell>
          <AppShell id="x" topNav={<Text>Top</Text>} />
        </AppShell>
      </InsetsProvider>,
    );
    expect(flat(hostChildren(host())[0] as ReactTestInstance).paddingTop).toBe(
      0,
    );
  });

  it('keyboard: the content end stays above the keyboard while it is shown (fill only)', () => {
    const keyboard = fakeKeyboard();
    try {
      const {host} = render(
        <InsetsProvider insets={INSETS}>
          <AppShell id="x">
            <Text>Main</Text>
          </AppShell>
        </InsetsProvider>,
      );
      const bottom = () =>
        Object.assign(
          {},
          ...[
            (
              hostChildren(
                hostChildren(host())[0] as ReactTestInstance,
              )[0] as ReactTestInstance
            ).props.contentContainerStyle,
          ].flat(),
        ).paddingBottom;
      keyboard.emit('keyboardDidShow', 290);
      expect(bottom()).toBe(290);
      keyboard.emit('keyboardDidHide');
      expect(bottom()).toBe(34);
      const before = keyboard.count();
      render(<AppShell height="auto" />);
      expect(keyboard.count()).toBe(before);
    } finally {
      keyboard.restore();
    }
  });

  it("height='auto': the whole shell scrolls with the header sticky", () => {
    const sticky = render(
      <AppShell id="x" height="auto" topNav={<Text>Top</Text>}>
        <Text>Main</Text>
      </AppShell>,
    ).host();
    expect(sticky.type).toBe('RCTScrollView');
    expect(sticky.props.stickyHeaderIndices).toEqual([0]);
    expect(
      render(
        <AppShell id="x" height="auto">
          <Text>Main</Text>
        </AppShell>,
      ).host().props.stickyHeaderIndices,
    ).toBeUndefined();
  });

  it('narrow window: the side nav leaves the row for a modal drawer opened through AppShellContext', () => {
    mockWindow.width = 767;
    const {tree} = render(
      <AppShell id="x" sideNav={<Text>Side</Text>}>
        <ShellProbe />
        <Text>Main</Text>
      </AppShell>,
    );
    expect(queryByText(tree.root, 'Side')).toBeNull();
    expect(shell).toMatchObject({
      isMobile: true,
      hasMobileNav: true,
      isMobileNavOpen: false,
    });
    act(() => shell?.setMobileNavOpen(true));
    expect(shell?.isMobileNavOpen).toBe(true);
    expect(queryByText(tree.root, 'Side')).not.toBeNull();
    const scrim = tree.root.findAll(
      node =>
        node.props.accessibilityRole === 'button' &&
        typeof node.type === 'string',
    )[0] as ReactTestInstance;
    expectAccessible(scrim, {role: 'button', label: 'Close'});
    press(scrim);
    expect(shell?.isMobileNavOpen).toBe(false);
    expect(queryByText(tree.root, 'Side')).toBeNull();
  });

  it('the breakpoint switches to the wide layout at equality (768 dp)', () => {
    mockWindow.width = 768;
    const {tree} = render(
      <AppShell sideNav={<Text>Side</Text>}>
        <ShellProbe />
      </AppShell>,
    );
    expect(queryByText(tree.root, 'Side')).not.toBeNull();
    expect(shell).toMatchObject({isMobile: false, hasMobileNav: false});
  });

  it('mobileNav={false} keeps the side nav inline and offers no drawer; a node replaces the generated drawer', () => {
    mockWindow.width = 390;
    const disabled = render(
      <AppShell mobileNav={false} sideNav={<Text>Side</Text>}>
        <ShellProbe />
      </AppShell>,
    );
    expect(queryByText(disabled.tree.root, 'Side')).not.toBeNull();
    expect(shell?.hasMobileNav).toBe(false);
    function CustomDrawer() {
      const value = useAppShell();
      return value?.isMobileNavOpen ? (
        <Text>Custom open</Text>
      ) : (
        <Text>Custom closed</Text>
      );
    }
    const custom = render(
      <AppShell mobileNav={<CustomDrawer />} sideNav={<Text>Side</Text>}>
        <ShellProbe />
      </AppShell>,
    );
    expect(queryByText(custom.tree.root, 'Custom closed')).not.toBeNull();
    act(() => shell?.setMobileNavOpen(true));
    expect(queryByText(custom.tree.root, 'Custom open')).not.toBeNull();
    expect(queryByText(custom.tree.root, 'Side')).toBeNull();
    act(() => custom.tree.unmount());
  });

  it('mobileNav={{isOpen, onOpenChange}} controls the drawer from outside (web parity): the shell keeps no state, every change is reported', () => {
    mockWindow.width = 390;
    const changes: boolean[] = [];
    const onOpenChange = (open: boolean) => changes.push(open);
    const side = <Text>Side</Text>;
    const view = render(
      <AppShell mobileNav={{isOpen: false, onOpenChange}} sideNav={side}>
        <ShellProbe />
      </AppShell>,
    );
    expect(shell).toMatchObject({hasMobileNav: true, isMobileNavOpen: false});
    // A toggle asks; the controlled shell stays closed until its owner says otherwise.
    act(() => shell?.setMobileNavOpen(true));
    expect(changes).toEqual([true]);
    expect(queryByText(view.tree.root, 'Side')).toBeNull();
    act(() =>
      view.tree.update(
        <AppShell mobileNav={{isOpen: true, onOpenChange}} sideNav={side}>
          <ShellProbe />
        </AppShell>,
      ),
    );
    expect(shell?.isMobileNavOpen).toBe(true);
    expect(queryByText(view.tree.root, 'Side')).not.toBeNull();
    // The owner closes it from outside (a host that navigates in place).
    act(() =>
      view.tree.update(
        <AppShell mobileNav={{isOpen: false, onOpenChange}} sideNav={side}>
          <ShellProbe />
        </AppShell>,
      ),
    );
    expect(queryByText(view.tree.root, 'Side')).toBeNull();
    // Open and controlled as the window widens past the breakpoint: reported closed (no stale open drawer later).
    act(() =>
      view.tree.update(
        <AppShell mobileNav={{isOpen: true, onOpenChange}} sideNav={side}>
          <ShellProbe />
        </AppShell>,
      ),
    );
    changes.length = 0;
    mockWindow.width = 1024;
    act(() =>
      view.tree.update(
        <AppShell mobileNav={{isOpen: true, onOpenChange}} sideNav={side}>
          <ShellProbe />
        </AppShell>,
      ),
    );
    expect(changes).toEqual([false]);
    mockWindow.width = 390;
    // `content` replaces the generated drawer.
    const custom = render(
      <AppShell
        mobileNav={{isOpen: true, content: <Text>Custom</Text>}}
        sideNav={side}>
        <ShellProbe />
      </AppShell>,
    );
    expect(queryByText(custom.tree.root, 'Custom')).not.toBeNull();
    expect(queryByText(custom.tree.root, 'Side')).toBeNull();
    act(() => custom.tree.unmount());
    act(() => view.tree.unmount());
  });

  it('a SideNavItem destination chosen in the drawer closes it: uncontrolled at once, controlled through onOpenChange(false)', () => {
    mockWindow.width = 390;
    const chosen: string[] = [];
    const nav = (
      <SideNav>
        <SideNavItem
          id="inbox"
          label="Inbox"
          onClick={() => chosen.push('inbox')}
        />
      </SideNav>
    );
    const open = render(
      <AppShell sideNav={nav}>
        <ShellProbe />
      </AppShell>,
    );
    act(() => shell?.setMobileNavOpen(true));
    press(findByTestID(open.tree.root, 'inbox'));
    expect(chosen).toEqual(['inbox']);
    expect(shell?.isMobileNavOpen).toBe(false);
    const changes: boolean[] = [];
    const controlled = render(
      <AppShell
        mobileNav={{isOpen: true, onOpenChange: next => changes.push(next)}}
        sideNav={nav}>
        <ShellProbe />
      </AppShell>,
    );
    press(findByTestID(controlled.tree.root, 'inbox'));
    expect(changes).toEqual([false]);
    act(() => controlled.tree.unmount());
    act(() => open.tree.unmount());
  });

  it('Android back closes the open drawer first (the back registry), and nothing while it is closed', () => {
    mockWindow.width = 390;
    // The back registry subscribes to BackHandler when its first consumer arrives (the drawer opening).
    const spy = jest.spyOn(BackHandler, 'addEventListener');
    try {
      const view = render(
        <AppShell sideNav={<Text>Side</Text>}>
          <ShellProbe />
        </AppShell>,
      );
      act(() => shell?.setMobileNavOpen(true));
      const listeners = spy.mock.calls.map(
        call => call[1] as unknown as () => boolean | null | undefined,
      );
      expect(listeners.length).toBeGreaterThan(0);
      let handled = false;
      act(() => {
        handled = listeners.reduceRight(
          (done, listener) => done || listener() === true,
          false,
        );
      });
      expect(handled).toBe(true);
      expect(shell?.isMobileNavOpen).toBe(false);
      act(() => view.tree.unmount());
    } finally {
      spy.mockRestore();
    }
  });

  it('the drawer scrim registers with the target audit', () => {
    mockWindow.width = 390;
    const before = targetAuditRegistry.size();
    const {tree} = render(
      <AppShell sideNav={<Text>Side</Text>}>
        <ShellProbe />
      </AppShell>,
    );
    act(() => shell?.setMobileNavOpen(true));
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => <AppShell {...base}>{child}</AppShell>);
  });

  it('accessibility: the root is not an element and carries no role or label', () => {
    const {host} = render(
      <AppShell id="x" topNav={<Text>Top</Text>}>
        <Text>Main</Text>
      </AppShell>,
    );
    expect(host().props.accessible).not.toBe(true);
    expect(host().props.accessibilityRole).toBeUndefined();
    expect(host().props.accessibilityLabel).toBeUndefined();
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <AppShell variant="wash" />,
      <AppShell variant="section" contentPadding={4} />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<AppShell id="x" variant="elevated" />, root => [
      findByTestID(root, 'x'),
      hostChildren(
        hostChildren(findByTestID(root, 'x'))[0] as ReactTestInstance,
      )[0] as ReactTestInstance,
    ]);
    expectRendersWithoutProvider(<AppShell id="x" />);
  });
});
