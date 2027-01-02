// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file NavigationStack.test.tsx
 * @input Uses vitest, @testing-library/react, NavigationStack,
 *   NavigationScreen and useNavigationStack
 * @output jsdom coverage of the stack's state: which screens render, the
 *   bar's title and back button, and inert covered screens. It also covers a
 *   popped screen leaving once its slide-out ends, focus after a push and
 *   after a pop, and the hook's guard.
 * @position Testing. Real engines prove the motion itself in
 *   __tests__/NavigationStack.interaction.browser.spec.ts (jsdom has no Web
 *   Animations: the animator writes end values and settles on timers)
 */

import {describe, expect, it} from 'vitest';
import {Activity, useEffect, useRef, useState, type ReactNode} from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {List, ListItem} from '@astryxdesign/core/List';
import {
  NavigationScreen,
  NavigationStack,
  useNavigationStack,
} from './NavigationStack';

function Root() {
  const nav = useNavigationStack<string>();
  return (
    <>
      <button type="button" onClick={() => nav.push('General')}>
        General
      </button>
      <button type="button" onClick={() => nav.push('Privacy')}>
        Privacy
      </button>
    </>
  );
}

function Detail({entry}: {entry: string}) {
  const nav = useNavigationStack<string>();
  return (
    <>
      <p>{entry} content</p>
      <button type="button" onClick={() => nav.push(`${entry} › About`)}>
        About
      </button>
      <button type="button" onClick={() => nav.popToRoot()}>
        Done
      </button>
      <span data-testid="depth">{nav.depth}</span>
    </>
  );
}

function Harness({
  initial = [],
  backTitle,
  rootTitle = 'Settings',
  rootEndContent,
}: {
  initial?: string[];
  backTitle?: string;
  rootTitle?: string;
  rootEndContent?: ReactNode;
}) {
  const [path, setPath] = useState<string[]>(initial);
  return (
    <NavigationStack
      label="Settings"
      root={
        <NavigationScreen
          title={rootTitle}
          backTitle={backTitle}
          endContent={rootEndContent}>
          <Root />
        </NavigationScreen>
      }
      path={path}
      onPathChange={setPath}
      getKey={entry => entry}
      renderScreen={entry => (
        <NavigationScreen title={entry}>
          <Detail entry={entry} />
        </NavigationScreen>
      )}
    />
  );
}

/** A screen's card, by title (the root is "Settings"). */
const screenCard = (title: string) =>
  document.querySelector<HTMLElement>(
    `[data-navigation-screen="${title === 'Settings' ? 'root' : `screen-${title}`}"]`,
  );

/** The bar's back button (other buttons may share its name). */
const backButton = (name: string) =>
  screen
    .getAllByRole('button', {name})
    .find(button => button.hasAttribute('data-navigation-back'));

describe('NavigationStack', () => {
  it('renders the root screen with its title and no back button', () => {
    render(<Harness />);
    expect(screen.getByRole('region', {name: 'Settings'})).toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Settings'})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: /back|settings/i})).toBeNull();
    expect(screen.getByRole('button', {name: 'General'})).toBeInTheDocument();
  });

  // A card is a stacking context at rest, as it is during a transition (a
  // transform makes one), so screen content with any z-index stays under the
  // bar, whose z-index is 1.
  it("gives every card isolation: 'isolate' at rest", () => {
    render(<Harness initial={['General']} />);
    for (const title of ['Settings', 'General']) {
      expect(getComputedStyle(screenCard(title)!).isolation).toBe('isolate');
    }
  });

  it('pushes a screen: its title shows, Back reads the previous title, the root is covered', async () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', {name: 'General'}));

    expect(screen.getByText('General content')).toBeInTheDocument();
    const back = screen.getByRole('button', {name: 'Settings'});
    expect(back).toHaveAttribute('data-navigation-back');
    // The covered root screen takes no input, and assistive technology skips
    // it.
    expect(screenCard('Settings')).toHaveAttribute('inert');
    expect(screenCard('General')).not.toHaveAttribute('inert');
    expect(screen.getByTestId('depth')).toHaveTextContent('1');
  });

  it('pops with the back button; the popped screen leaves once its slide-out ends', async () => {
    render(<Harness initial={['General']} />);
    fireEvent.click(screen.getByRole('button', {name: 'Settings'}));

    // Still rendered, and inert, while it slides out...
    expect(screen.getByText('General content')).toBeInTheDocument();
    expect(screenCard('General')).toHaveAttribute('inert');
    // ...and gone once it has.
    await waitFor(
      () => expect(screen.queryByText('General content')).toBeNull(),
      {timeout: 3000},
    );
    expect(screenCard('Settings')).not.toHaveAttribute('inert');
  });

  describe('after the platform animated a history traversal', () => {
    // An app that keeps its path in the history: a traversal (Safari's edge
    // swipe, an iOS Home Screen app's back gesture) sets the path it reaches.
    function HistoryHarness() {
      const [path, setPath] = useState<string[]>(['General']);
      useEffect(() => {
        const onPopState = (event: PopStateEvent) =>
          setPath((event.state as {path: string[]}).path);
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
      }, []);
      return (
        <NavigationStack
          label="Settings"
          root={
            <NavigationScreen title="Settings">
              <Root />
            </NavigationScreen>
          }
          path={path}
          onPathChange={setPath}
          getKey={entry => entry}
          renderScreen={entry => (
            <NavigationScreen title={entry}>
              <Detail entry={entry} />
            </NavigationScreen>
          )}
        />
      );
    }

    const traverse = (path: string[], hasUAVisualTransition: boolean) => {
      const event = new PopStateEvent('popstate', {state: {path}});
      Object.defineProperty(event, 'hasUAVisualTransition', {
        value: hasUAVisualTransition,
      });
      act(() => {
        window.dispatchEvent(event);
      });
    };

    it('applies a platform-animated back at once: the popped screen leaves with no slide', () => {
      render(<HistoryHarness />);
      traverse([], true);
      expect(screen.queryByText('General content')).toBeNull();
      expect(screenCard('Settings')).not.toHaveAttribute('inert');
    });

    it('still slides a back the platform did not animate', () => {
      render(<HistoryHarness />);
      traverse([], false);
      expect(screen.getByText('General content')).toBeInTheDocument();
      expect(screenCard('General')).toHaveAttribute('inert');
    });

    it('applies a platform-animated forward at once: the pushed screen is on top with no slide', () => {
      render(<HistoryHarness />);
      traverse([], true);
      traverse(['General'], true);
      expect(screenCard('General')).toHaveAttribute('data-navigation-top');
      expect(document.activeElement).toBe(
        screen.getByRole('heading', {name: 'General'}),
      );
    });

    it('still slides the next push when a platform-animated traversal hides the stack before the mark clears', () => {
      let showStack: () => void = () => {};
      function HiddenHarness() {
        const [isVisible, setIsVisible] = useState(true);
        const [path, setPath] = useState<string[]>([]);
        showStack = () => setIsVisible(true);
        useEffect(() => {
          // The traversal goes to a route that hides the stack, without
          // changing the stack's own path.
          const onPopState = () => setIsVisible(false);
          window.addEventListener('popstate', onPopState);
          return () => window.removeEventListener('popstate', onPopState);
        }, []);
        return (
          <Activity mode={isVisible ? 'visible' : 'hidden'}>
            <NavigationStack
              label="Settings"
              root={
                <NavigationScreen title="Settings">
                  <Root />
                </NavigationScreen>
              }
              path={path}
              onPathChange={setPath}
              getKey={entry => entry}
              renderScreen={entry => (
                <NavigationScreen title={entry}>
                  <Detail entry={entry} />
                </NavigationScreen>
              )}
            />
          </Activity>
        );
      }
      render(<HiddenHarness />);
      traverse([], true);
      act(() => showStack());

      fireEvent.click(screen.getByRole('button', {name: 'General'}));

      // A slid push moves focus to the new title once it settles, not at once.
      expect(document.activeElement).not.toBe(
        screen.getByRole('heading', {name: 'General'}),
      );
    });
  });

  it('moves focus to the new title after a push, and back to the pushing control after the pop', async () => {
    render(<Harness />);
    const general = screen.getByRole('button', {name: 'General'});
    general.focus();
    fireEvent.click(general);

    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('heading', {name: 'General'}),
        ),
      {timeout: 3000},
    );

    fireEvent.click(screen.getByRole('button', {name: 'Settings'}));
    await waitFor(() => expect(general).toHaveFocus(), {timeout: 3000});
  });

  // A button in the screen on view, not one in a covered or leaving screen.
  const shownButton = (name: string) =>
    screen
      .getAllByRole('button', {name})
      .find(button => button.closest('[inert]') == null) as HTMLElement;

  async function openGeneralThenAbout() {
    const general = screen.getByRole('button', {name: 'General'});
    general.focus();
    fireEvent.click(general);
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('heading', {name: 'General'}),
        ),
      {timeout: 3000},
    );
    const about = shownButton('About');
    about.focus();
    fireEvent.click(about);
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('heading', {name: 'General › About'}),
        ),
      {timeout: 3000},
    );
    return {general, about};
  }

  it('returns focus to the root control that started the path after a popToRoot from two screens deep', async () => {
    render(<Harness />);
    const {general} = await openGeneralThenAbout();

    const done = shownButton('Done');
    done.focus();
    fireEvent.click(done);
    await waitFor(() => expect(general).toHaveFocus(), {timeout: 3000});
  });

  it('returns focus to the control that pushed the screen after a single pop two screens deep', async () => {
    render(<Harness />);
    const {about} = await openGeneralThenAbout();

    fireEvent.click(backButton('General') as HTMLElement);
    await waitFor(() => expect(about).toHaveFocus(), {timeout: 3000});
  });

  it('moves focus to the title after Back when the app replaced the screen the control pushed', async () => {
    function ReplacingHarness() {
      const [path, setPath] = useState<string[]>([]);
      return (
        <>
          <button
            type="button"
            onClick={() =>
              setPath(current => (current.length > 0 ? ['Display'] : current))
            }>
            Replace
          </button>
          <NavigationStack
            label="Settings"
            root={
              <NavigationScreen title="Settings">
                <Root />
              </NavigationScreen>
            }
            path={path}
            onPathChange={setPath}
            getKey={entry => entry}
            renderScreen={entry => (
              <NavigationScreen title={entry}>
                <Detail entry={entry} />
              </NavigationScreen>
            )}
          />
        </>
      );
    }
    render(<ReplacingHarness />);
    const general = screen.getByRole('button', {name: 'General'});
    general.focus();
    fireEvent.click(general);
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('heading', {name: 'General'}),
        ),
      {timeout: 3000},
    );
    fireEvent.click(screen.getByRole('button', {name: 'Replace'}));
    await waitFor(() =>
      expect(screen.getByRole('heading', {name: 'Display'})).toBeDefined(),
    );
    const back = backButton('Settings') as HTMLElement;
    back.focus();
    fireEvent.click(back);
    await waitFor(
      () =>
        expect(document.activeElement).toBe(
          screen.getByRole('heading', {name: 'Settings'}),
        ),
      {timeout: 3000},
    );
    expect(general).not.toHaveFocus();
  });

  it('keeps focus a person moved into the new screen before the push settles', async () => {
    function Composer() {
      return <input aria-label="Message" />;
    }
    function ComposerHarness() {
      const [path, setPath] = useState<string[]>([]);
      return (
        <NavigationStack
          label="Settings"
          root={
            <NavigationScreen title="Settings">
              <button type="button" onClick={() => setPath(['Compose'])}>
                Compose
              </button>
            </NavigationScreen>
          }
          path={path}
          onPathChange={setPath}
          getKey={entry => entry}
          renderScreen={entry => (
            <NavigationScreen title={entry}>
              <Composer />
            </NavigationScreen>
          )}
        />
      );
    }
    render(<ComposerHarness />);
    const compose = screen.getByRole('button', {name: 'Compose'});
    compose.focus();
    fireEvent.click(compose);
    // Mid-push, the person moves focus into the new screen, as a tap on its
    // composer does.
    const field = screen.getByRole('textbox', {name: 'Message'});
    field.focus();
    expect(field).toHaveFocus();
    // Wait past the push's settle (well under a second in jsdom); the bar
    // title must not take focus from the field then.
    await new Promise(resolve => setTimeout(resolve, 1200));
    expect(field).toHaveFocus();
  });

  it('labels Back with the previous screen’s backTitle when it has one', () => {
    render(<Harness initial={['General']} backTitle="All settings" />);
    expect(screen.getByRole('button', {name: 'All settings'})).toHaveAttribute(
      'data-navigation-back',
    );
  });

  it('names Back with the catalog’s “Back” when the previous screen’s title is empty', () => {
    render(<Harness initial={['General']} rootTitle="" />);
    expect(backButton('Back')).toBeDefined();
  });

  it('pops several screens back to the root at once', async () => {
    render(<Harness initial={['General', 'General › About']} />);
    expect(backButton('General')).toBeDefined();
    act(() => {
      fireEvent.click(screen.getAllByRole('button', {name: 'Done'}).at(-1)!);
    });
    await waitFor(
      () => expect(screen.queryByText('General › About content')).toBeNull(),
      {timeout: 3000},
    );
    expect(screen.queryByText('General content')).toBeNull();
    expect(screen.getByRole('button', {name: 'Privacy'})).toBeInTheDocument();
  });

  describe('a large title', () => {
    function LargeHarness() {
      const [path, setPath] = useState<string[]>([]);
      return (
        <NavigationStack
          label="Settings"
          root={
            <NavigationScreen title="Settings" titleDisplayMode="large">
              <Root />
            </NavigationScreen>
          }
          path={path}
          onPathChange={setPath}
          getKey={entry => entry}
          renderScreen={entry => (
            <NavigationScreen title={entry} titleDisplayMode="large">
              <Detail entry={entry} />
            </NavigationScreen>
          )}
        />
      );
    }

    it('shows the title above the content and hides the bar title from assistive technology', () => {
      render(<LargeHarness />);
      const large = screen.getByRole('heading', {level: 1, name: 'Settings'});
      // First in the screen's scrolling content.
      expect(
        screenCard('Settings')?.firstElementChild?.firstElementChild
          ?.firstElementChild,
      ).toBe(large);
      // The bar's copy of the title is hidden while the large one shows.
      expect(screen.getAllByRole('heading', {name: 'Settings'})).toHaveLength(
        1,
      );
    });

    it('puts the scroll edge sentinel right after the large title', () => {
      render(<LargeHarness />);
      const scroller = screenCard('Settings')?.firstElementChild;
      const content = scroller?.firstElementChild;
      const [title, sentinel] = Array.from(content?.children ?? []);
      expect(title).toBe(
        screen.getByRole('heading', {level: 1, name: 'Settings'}),
      );
      // It ends where the large title ends, so the veil comes on as the
      // bar's title takes over. The scroller holds no other sentinel.
      expect(sentinel).toHaveAttribute('data-navigation-scroll-edge-sentinel');
      expect(sentinel).toHaveAttribute('aria-hidden', 'true');
      expect(
        scroller?.querySelectorAll('[data-navigation-scroll-edge-sentinel]'),
      ).toHaveLength(1);
    });

    it('moves focus to the pushed screen’s large title', async () => {
      render(<LargeHarness />);
      const general = screen.getByRole('button', {name: 'General'});
      general.focus();
      fireEvent.click(general);
      await waitFor(
        () =>
          expect(document.activeElement).toBe(
            screen.getByRole('heading', {level: 1, name: 'General'}),
          ),
        {timeout: 3000},
      );
    });
  });

  it('marks the top of an inline screen’s content with the scroll edge sentinel, under its veil', () => {
    render(<Harness />);
    const card = screenCard('Settings');
    const [sentinel, content] = Array.from(
      card?.firstElementChild?.children ?? [],
    );
    // The sentinel sits just above the content, at its static position in
    // the scroller. The screen's first element stays the content's first.
    expect(sentinel).toHaveAttribute('data-navigation-scroll-edge-sentinel');
    expect(
      content?.querySelector('[data-navigation-scroll-edge-sentinel]'),
    ).toBeNull();
    // The veil is the card's own child, over the scroller, hidden from
    // assistive technology.
    const veil = card?.querySelector(':scope > [data-navigation-scroll-edge]');
    expect(veil).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows a screen’s end content in its bar, out of reach once a screen covers it', async () => {
    render(<Harness rootEndContent={<button type="button">Edit</button>} />);
    const edit = screen.getByRole('button', {name: 'Edit'});
    const bar = edit.closest('[data-navigation-bar]');
    expect(bar).toHaveAttribute('data-navigation-bar', 'root');
    expect(bar).not.toHaveAttribute('inert');

    fireEvent.click(screen.getByRole('button', {name: 'General'}));
    await screen.findByRole('heading', {name: 'General', level: 2});
    expect(bar).toHaveAttribute('inert');
  });

  it('keeps covered screens beyond the one underneath out of rendering', () => {
    render(<Harness initial={['General', 'General › About']} />);
    // Root, General (under the top) and About (top) are mounted; the root,
    // two below the top, keeps its state but is not rendered.
    expect(screenCard('Settings')?.className).toMatch(/cardHidden/);
    expect(screenCard('General')?.className).not.toMatch(/cardHidden/);
  });

  it('returns focus to a row’s end control that pushed', async () => {
    function EndControlRoot() {
      const nav = useNavigationStack<string>();
      return (
        <List>
          <ListItem
            label="General"
            onClick={() => nav.push('General')}
            endContent={
              <button
                type="button"
                onClick={event => {
                  event.stopPropagation();
                  nav.push('General info');
                }}>
                Info
              </button>
            }
          />
        </List>
      );
    }
    function EndControlHarness() {
      const [path, setPath] = useState<string[]>([]);
      return (
        <NavigationStack
          label="Settings"
          root={
            <NavigationScreen title="Settings">
              <EndControlRoot />
            </NavigationScreen>
          }
          path={path}
          onPathChange={setPath}
          getKey={entry => entry}
          renderScreen={entry => (
            <NavigationScreen title={entry}>
              <p>{entry} content</p>
            </NavigationScreen>
          )}
        />
      );
    }
    render(<EndControlHarness />);
    const info = screen.getByRole('button', {name: 'Info'});
    info.focus();
    fireEvent.click(info);
    await screen.findByRole('heading', {name: 'General info', level: 2});

    fireEvent.click(backButton('Settings') as HTMLElement);
    await waitFor(
      () => expect(screen.queryByText('General info content')).toBeNull(),
      {timeout: 3000},
    );
    await waitFor(() =>
      expect(screen.getByRole('button', {name: 'Info'})).toHaveFocus(),
    );
  });

  it('returns focus to the control push names in sourceRef', async () => {
    function SourceRefRoot() {
      const nav = useNavigationStack<string>();
      const opener = useRef<HTMLButtonElement>(null);
      return (
        <>
          <button ref={opener} type="button">
            Open later
          </button>
          <button
            type="button"
            onClick={() => nav.push('General', {sourceRef: opener})}>
            Push
          </button>
        </>
      );
    }
    function SourceRefHarness() {
      const [path, setPath] = useState<string[]>([]);
      return (
        <NavigationStack
          label="Settings"
          root={
            <NavigationScreen title="Settings">
              <SourceRefRoot />
            </NavigationScreen>
          }
          path={path}
          onPathChange={setPath}
          getKey={entry => entry}
          renderScreen={entry => (
            <NavigationScreen title={entry}>
              <p>{entry} content</p>
            </NavigationScreen>
          )}
        />
      );
    }
    render(<SourceRefHarness />);
    fireEvent.click(screen.getByRole('button', {name: 'Push'}));
    await screen.findByRole('heading', {name: 'General', level: 2});

    fireEvent.click(backButton('Settings') as HTMLElement);
    await waitFor(
      () => expect(screen.queryByText('General content')).toBeNull(),
      {timeout: 3000},
    );
    await waitFor(() =>
      expect(screen.getByRole('button', {name: 'Open later'})).toHaveFocus(),
    );
  });

  it('throws when useNavigationStack is used outside a stack', () => {
    function Orphan() {
      useNavigationStack();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(/inside a NavigationStack/);
  });
});
