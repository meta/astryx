// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file MobileNavDrawer.test.tsx
 * @input AppShell with a SideNav below its mobile breakpoint, rendered from a
 *   fresh module graph in each case, so each case starts before the drawer
 *   module has loaded
 * @output Proof that the shell renders an empty, closed placeholder for the
 *   drawer until a first intent or open loads it, that an open made before the
 *   load opens the drawer once it has mounted, and that a failed load leaves
 *   the toggle working
 * @position Testing; the drawer slot in MobileNavToggle.tsx. Other drawer
 *   tests load the drawer first.
 */

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';

beforeAll(() => {
  HTMLDialogElement.prototype.showModal =
    HTMLDialogElement.prototype.showModal ||
    function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
  HTMLDialogElement.prototype.close =
    HTMLDialogElement.prototype.close ||
    function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
});

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', MockResizeObserver);

function createMockMatchMedia(matches: boolean) {
  return {
    matches,
    media: '',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
}

async function loadShellFixture() {
  const {AppShell} = await import('../AppShell/AppShell');
  const {SideNav} = await import('../SideNav/SideNav');
  const {SideNavItem} = await import('../SideNav/SideNavItem');
  return {AppShell, SideNav, SideNavItem};
}

let shellFixture: Awaited<ReturnType<typeof loadShellFixture>>;

beforeEach(async ({signal}) => {
  vi.resetModules();
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue(createMockMatchMedia(true)),
  );
  // Finish the cold fixture imports before a test can render. A timed-out
  // test must not resume from these imports and mount into the next test.
  const fixture = await loadShellFixture();
  signal.throwIfAborted();
  shellFixture = fixture;
});

afterEach(() => {
  vi.doUnmock('./MobileNav');
  vi.restoreAllMocks();
});

// Each case imports a fresh module graph, so the first drawer load in a
// case compiles the drawer's modules.
const LOAD = {timeout: 15_000};

/**
 * Makes the drawer's load fail when the case says so. `started` resolves once
 * the load has begun, so a case fails it only while it is pending.
 */
function holdFailingLoad() {
  let fail = () => {};
  let markStarted = () => {};
  const started = new Promise<void>(resolve => {
    markStarted = resolve;
  });
  vi.doMock('./MobileNav', async () => {
    markStarted();
    await new Promise<void>(resolve => {
      fail = resolve;
    });
    throw new Error('offline');
  });
  return {started, fail: () => fail()};
}

function renderShell() {
  const {AppShell, SideNav, SideNavItem} = shellFixture;
  render(
    <AppShell
      sideNav={
        <SideNav>
          <SideNavItem label="Home" href="/" />
        </SideNav>
      }
      mobileNav={{breakpoint: 'md'}}>
      <div>Content</div>
    </AppShell>,
  );
  const toggle = screen.getByRole('button', {name: /open navigation/i});
  const dialog = () => screen.getAllByRole('dialog', {hidden: true})[0];
  return {toggle, dialog};
}

describe('the AppShell drawer before it has loaded', () => {
  it('shows a drawer another copy of Core loaded, before its own copy loads one', async () => {
    const {dialog} = renderShell();
    // A second module graph stands in for a second copy of Core, such as a
    // swizzled SideNav inside the package AppShell.
    vi.resetModules();
    const otherCopy = await import('./MobileNavToggle');
    await act(async () => {
      expect(await otherCopy.loadMobileNavDrawer()).toBe(true);
    });
    expect(
      await screen.findByText('Home', undefined, LOAD),
    ).toBeInTheDocument();
    expect(dialog()).not.toHaveAttribute('open');
  });

  it('is an empty, closed dialog that the toggle names', () => {
    const {toggle, dialog} = renderShell();
    const placeholder = dialog();
    expect(placeholder).not.toHaveAttribute('open');
    expect(placeholder).toBeEmptyDOMElement();
    expect(placeholder.id).not.toBe('');
    expect(toggle).toHaveAttribute('aria-controls', placeholder.id);
    expect(screen.queryByText('Home')).toBeNull();
  });

  it('loads on focus, stays closed, and keeps focus on the toggle', async () => {
    const {toggle, dialog} = renderShell();
    act(() => {
      toggle.focus();
    });
    expect(
      await screen.findByText('Home', undefined, LOAD),
    ).toBeInTheDocument();
    expect(dialog()).not.toHaveAttribute('open');
    expect(dialog().id).toBe(toggle.getAttribute('aria-controls'));
    expect(toggle).toHaveFocus();
  });

  it('loads on a mouse hover but not on a touch hover', async () => {
    const {toggle} = renderShell();
    fireEvent.pointerEnter(toggle, {pointerType: 'touch'});
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByText('Home')).toBeNull();
    fireEvent.pointerEnter(toggle, {pointerType: 'mouse'});
    expect(
      await screen.findByText('Home', undefined, LOAD),
    ).toBeInTheDocument();
  });

  it('opens once it has mounted when an open came before the load', async () => {
    const {toggle, dialog} = renderShell();
    // A press with no hover or focus first: the open waits for the load.
    fireEvent.click(toggle);
    expect(dialog()).not.toHaveAttribute('open');
    await waitFor(() => {
      expect(dialog()).toHaveAttribute('open');
    }, LOAD);
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('reports a failed load once when the handler changes while it loads', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = holdFailingLoad();
    const {AppShell, SideNav, SideNavItem} = shellFixture;
    const onOpenChange = vi.fn();
    function Shell({isOpen}: {isOpen: boolean}) {
      return (
        <AppShell
          sideNav={
            <SideNav>
              <SideNavItem label="Home" href="/" />
            </SideNav>
          }
          // A new handler on every render re-runs the open's load.
          mobileNav={{
            breakpoint: 'md',
            isOpen,
            onOpenChange: (open: boolean) => {
              onOpenChange(open);
            },
          }}>
          <div>Content</div>
        </AppShell>
      );
    }
    const {rerender} = render(<Shell isOpen />);
    rerender(<Shell isOpen />);
    await load.started;
    await act(async () => {
      load.fail();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(onOpenChange).toHaveBeenCalledWith(false);
    }, LOAD);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });

  it('does not close a drawer that closed before its load failed', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = holdFailingLoad();
    const {AppShell, SideNav, SideNavItem} = shellFixture;
    const onOpenChange = vi.fn();
    function Shell({isOpen}: {isOpen: boolean}) {
      return (
        <AppShell
          sideNav={
            <SideNav>
              <SideNavItem label="Home" href="/" />
            </SideNav>
          }
          mobileNav={{breakpoint: 'md', isOpen, onOpenChange}}>
          <div>Content</div>
        </AppShell>
      );
    }
    const {rerender} = render(<Shell isOpen />);
    rerender(<Shell isOpen={false} />);
    await load.started;
    await act(async () => {
      load.fail();
      await new Promise(resolve => setTimeout(resolve, 50));
    });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('drops the open and keeps the toggle working when the load fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.doMock('./MobileNav', () => {
      throw new Error('offline');
    });
    const {toggle, dialog} = renderShell();
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
    }, LOAD);
    expect(dialog()).not.toHaveAttribute('open');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('The navigation drawer could not load.'),
    );

    // A later intent asks again.
    vi.doUnmock('./MobileNav');
    fireEvent.click(toggle);
    await waitFor(() => {
      expect(dialog()).toHaveAttribute('open');
    }, LOAD);
  });
});
