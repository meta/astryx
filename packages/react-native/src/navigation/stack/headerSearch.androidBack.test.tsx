// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Android hardware Back while the stack header's search is active (HeaderSearchField) and while a plain SearchField is
 * edited: Material's order — the first press hides the keyboard (the back registry's keyboard rule; the field keeps
 * focus), the next ends the search as Cancel does, the one after goes back (at a root: nothing takes it, so the system
 * finishes the app). While search is active its consumer turns the native stack's `backEnabled` off, so no predictive
 * back gesture pops the page with search open; a page pushed from a result still pops natively. Presses are delivered
 * through `BackRegistry.dispatch()`, the path the registry's one `BackHandler` listener takes; the keyboard through a
 * scripted `Keyboard.addListener`. Not what a device does: the emulator rows are the device-side evidence.
 */
import React from 'react';
import {Keyboard, Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {findByTestID} from '../../../test/tree';
import {BackRegistry} from '../../platform/backRegistry';
import {
  KEYBOARD_BACK_WINDOW_MS,
  resetKeyboardFrameForTesting,
} from '../../platform/keyboard';
import {ScreenFocusProvider} from '../../platform/screenFocus';
import {SearchField} from '../../SearchField/SearchField';
import {
  NavigationRoot,
  ScreenScroll,
  createNavigationRef,
  createStack,
} from '../index';
import type {ScreenProps, StackOptions} from '../index';

type List = {Home: undefined; Detail: undefined};

let hosts: NavigationHostsMock;
const cleanups: Array<() => void> = [];
let os: 'ios' | 'android' = 'android';

function setOS(next: 'ios' | 'android'): void {
  os = next;
  Object.defineProperty(Platform, 'OS', {value: next, configurable: true});
}

const originalOS = Platform.OS;
beforeEach(() => {
  jest.clearAllTimers();
  hosts = mockNavigationHosts();
  setOS('android');
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  cleanups.push(() => select.mockRestore());
});
afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
  hosts.restore();
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

/** React Native's keyboard events through a scripted `Keyboard.addListener`, installed before the registry subscribes. */
function keyboard() {
  resetKeyboardFrameForTesting();
  const registered = new Map<string, Set<(event: unknown) => void>>();
  const addListener = jest.spyOn(Keyboard, 'addListener').mockImplementation(((
    name: string,
    listener: (event: unknown) => void,
  ) => {
    const set = registered.get(name) ?? new Set();
    set.add(listener);
    registered.set(name, set);
    return {remove: () => set.delete(listener)};
  }) as never);
  // As React Native's: Keyboard.dismiss() blurs the focused TextInput (TextInputState.blurTextInput).
  const dismiss = jest
    .spyOn(Keyboard, 'dismiss')
    .mockImplementation(() => focused.blur?.());
  const emit = (name: string, event: unknown) =>
    act(() => registered.get(name)?.forEach(listener => listener(event)));
  const show = () =>
    emit('keyboardDidShow', {
      endCoordinates: {screenX: 0, screenY: 1500, width: 400, height: 300},
    });
  // The first Back: the IME hides itself; past the registry's window the next press is no longer the keyboard's.
  const hide = () => {
    emit('keyboardDidHide', {
      endCoordinates: {screenX: 0, screenY: 1800, width: 400, height: 0},
    });
    act(() => jest.advanceTimersByTime(KEYBOARD_BACK_WINDOW_MS + 50));
  };
  cleanups.push(() => {
    addListener.mockRestore();
    dismiss.mockRestore();
    resetKeyboardFrameForTesting();
  });
  // The IME hid itself on the press (its own back) and the press reached JavaScript too, within the registry's window.
  const hideOnPress = () =>
    emit('keyboardDidHide', {
      endCoordinates: {screenX: 0, screenY: 1800, width: 400, height: 0},
    });
  return {show, hide, hideOnPress, dismiss};
}

/** What has the focus, for the Keyboard.dismiss() stand-in (its blur), set by a test after it focuses a field. */
const focused: {blur?: (() => void) | undefined} = {};
beforeEach(() => {
  focused.blur = undefined;
});

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  cleanups.push(() => act(() => tree!.unmount()));
  return tree!;
}

function Page({route}: ScreenProps) {
  return (
    <ScreenScroll testID={`page-${route.name}`}>
      <Text>{route.name}</Text>
    </ScreenScroll>
  );
}

function app(
  ref: ReturnType<typeof createNavigationRef<List>>,
  home: StackOptions,
  detail: StackOptions = {},
) {
  const S = createStack<List>();
  return themedElement(
    <NavigationRoot ref={ref}>
      <S.Navigator render="system">
        <S.Screen name="Home" component={Page} options={home} />
        <S.Screen name="Detail" component={Page} options={detail} />
      </S.Navigator>
    </NavigationRoot>,
  );
}

function field(tree: ReactTestRenderer, key: string) {
  return findByTestID(tree.root, `astryx-header-search-field:${key}`);
}

/** One hardware Back press: whether anything in JavaScript took it (false: the system finishes or the host pops). */
function pressBack(): boolean {
  let taken = false;
  act(() => {
    taken = BackRegistry.dispatch();
  });
  return taken;
}

describe('header search: Android Back closes search before going back', () => {
  it('root screen: Back 1 hides the keyboard, Back 2 ends search (the app stays), Back 3 reaches the system', () => {
    const kb = keyboard();
    const log: string[] = [];
    const ref = createNavigationRef<List>();
    const tree = mount(
      app(ref, {
        headerSearchBarOptions: {
          placeholder: 'Find',
          onChangeText: t => log.push(`change:${t}`),
          onCancelButtonPress: () => log.push('cancel'),
        },
      }),
    );
    const key = ref.getCurrentRoute()!.key;
    const before = BackRegistry.size();
    // At rest the search takes no Back.
    expect(before).toBe(0);
    act(() => field(tree, key).props.onFocus());
    kb.show();
    act(() => field(tree, key).props.onChangeText('pier'));
    // Search active: exactly one consumer (the header's; the field's own stands down), and the host's back is off.
    expect(BackRegistry.size()).toBe(before + 1);
    expect(hosts.stack()).toMatchObject({backEnabled: false});

    // Back 1: only the keyboard goes (the field keeps focus: still editing).
    expect(pressBack()).toBe(true);
    expect(kb.dismiss).toHaveBeenCalledTimes(1);
    expect(log).toEqual(['change:pier']);
    kb.hide();
    expect(BackRegistry.size()).toBe(before + 1);

    // Back 2: search ends as Cancel does; the app does not leave.
    expect(pressBack()).toBe(true);
    expect(log).toEqual(['change:pier', 'change:', 'cancel']);
    expect(field(tree, key).props.value).toBe('');
    expect(ref.getCurrentRoute()!.name).toBe('Home');
    expect(BackRegistry.size()).toBe(before);

    // Back 3: nothing in JavaScript takes it at the root (the system finishes the app, as before).
    expect(pressBack()).toBe(false);
  });

  it('empty field: the press the keyboard took keeps search active (no blur); Back 2 ends it; Back 3 reaches the system', () => {
    const kb = keyboard();
    const log: string[] = [];
    const ref = createNavigationRef<List>();
    const tree = mount(
      app(ref, {
        headerSearchBarOptions: {
          placeholder: 'Find',
          onBlur: () => log.push('blur'),
          onCancelButtonPress: () => log.push('cancel'),
        },
      }),
    );
    const key = ref.getCurrentRoute()!.key;
    act(() => field(tree, key).props.onFocus());
    focused.blur = () => field(tree, key).props.onBlur();
    kb.show();
    expect(BackRegistry.size()).toBe(1);
    // Back 1: the IME hid itself on the press (its own back keeps the field focused); the press reaches JavaScript inside
    // the registry's window. It is taken without Keyboard.dismiss(), which would blur the field and end an empty search.
    kb.hideOnPress();
    expect(pressBack()).toBe(true);
    expect(kb.dismiss).not.toHaveBeenCalled();
    expect(log).toEqual([]);
    expect(BackRegistry.size()).toBe(1);
    act(() => jest.advanceTimersByTime(KEYBOARD_BACK_WINDOW_MS + 50));
    // Back 2: search ends as Cancel does; the app stays.
    expect(pressBack()).toBe(true);
    expect(log).toEqual(['cancel']);
    expect(BackRegistry.size()).toBe(0);
    // Back 3: the system.
    expect(pressBack()).toBe(false);
  });

  it("pushed screen: Back 2 ends search without popping (the host's back stays off while active), Back 3 goes back", () => {
    const kb = keyboard();
    const log: string[] = [];
    const ref = createNavigationRef<List>();
    const tree = mount(
      app(
        ref,
        {},
        {
          headerSearchBarOptions: {
            placeholder: 'Find',
            onCancelButtonPress: () => log.push('cancel'),
          },
        },
      ),
    );
    act(() => ref.navigate('Detail'));
    const key = ref.getCurrentRoute()!.key;
    expect(hosts.stack()).toMatchObject({canPop: true, backEnabled: true});
    act(() => field(tree, key).props.onFocus());
    kb.show();
    // Search active: the native host must not pop (predictive back) while it is open.
    expect(hosts.stack()).toMatchObject({canPop: true, backEnabled: false});

    expect(pressBack()).toBe(true);
    expect(kb.dismiss).toHaveBeenCalledTimes(1);
    kb.hide();

    expect(pressBack()).toBe(true);
    expect(log).toEqual(['cancel']);
    expect(ref.getCurrentRoute()!.name).toBe('Detail');
    // Search ended: the host's back is on again.
    expect(hosts.stack()).toMatchObject({canPop: true, backEnabled: true});

    expect(pressBack()).toBe(true);
    expect(ref.getCurrentRoute()!.name).toBe('Home');
  });

  it('a page pushed from a result pops natively; back on the search screen, Back ends the search left open', () => {
    keyboard();
    const log: string[] = [];
    const ref = createNavigationRef<List>();
    const tree = mount(
      app(ref, {
        headerSearchBarOptions: {
          placeholder: 'Find',
          onCancelButtonPress: () => log.push('cancel'),
        },
      }),
    );
    const home = ref.getCurrentRoute()!.key;
    act(() => field(tree, home).props.onFocus());
    act(() => field(tree, home).props.onChangeText('pier'));
    expect(BackRegistry.size()).toBe(1);
    // A result opens a page: the covered search takes no Back, so the host pops the page itself (predictive back).
    act(() => ref.navigate('Detail'));
    expect(BackRegistry.size()).toBe(0);
    expect(hosts.stack()).toMatchObject({canPop: true, backEnabled: true});
    expect(pressBack()).toBe(true);
    expect(ref.getCurrentRoute()!.name).toBe('Home');
    expect(log).toEqual([]);
    // Home again with its query: search is still active, so the next Back ends it.
    expect(BackRegistry.size()).toBe(1);
    expect(pressBack()).toBe(true);
    expect(log).toEqual(['cancel']);
    expect(field(tree, home).props.value).toBe('');
    expect(BackRegistry.size()).toBe(0);
  });

  it("works beside an app's own consumer that ends the same search (the most recent consumer wins; the other is gone after)", () => {
    keyboard();
    const ref = createNavigationRef<List>();
    let appEnds = 0;
    function AppSearchConsumer({
      active,
      end,
    }: {
      active: boolean;
      end: () => void;
    }) {
      React.useEffect(() => {
        if (!active) return undefined;
        return BackRegistry.add(() => {
          appEnds += 1;
          end();
          return true;
        });
      }, [active, end]);
      return null;
    }
    function Harness() {
      const [text, setText] = React.useState<string | undefined>(undefined);
      const [active, setActive] = React.useState(false);
      const end = React.useCallback(() => {
        setActive(false);
        setText('');
      }, []);
      const S = React.useMemo(() => createStack<List>(), []);
      return (
        <>
          <NavigationRoot ref={ref}>
            <S.Navigator render="system">
              <S.Screen
                name="Home"
                component={Page}
                options={{
                  headerSearchBarOptions: {
                    placeholder: 'Find',
                    ...(text !== undefined ? {text} : null),
                    onFocus: () => setActive(true),
                    onCancelButtonPress: () => setActive(false),
                  },
                }}
              />
              <S.Screen name="Detail" component={Page} />
            </S.Navigator>
          </NavigationRoot>
          <AppSearchConsumer active={active} end={end} />
        </>
      );
    }
    const tree = mount(themedElement(<Harness />));
    const key = ref.getCurrentRoute()!.key;
    act(() => field(tree, key).props.onFocus());
    act(() => field(tree, key).props.onChangeText('pier'));
    expect(BackRegistry.size()).toBe(2);
    // The app's consumer registered last, so it answers: it ends its search and dismisses the keyboard, which blurs the
    // field (simulated here: the test renderer fires no blur); the header's consumer goes with the blur.
    expect(pressBack()).toBe(true);
    expect(appEnds).toBe(1);
    act(() => field(tree, key).props.onBlur());
    expect(field(tree, key).props.value).toBe('');
    expect(BackRegistry.size()).toBe(0);
    // Nothing is left: the next press goes on (at the root, to the system).
    expect(pressBack()).toBe(false);
  });

  it('iOS: the header search registers no Back consumer', () => {
    setOS('ios');
    const ref = createNavigationRef<List>();
    const tree = mount(
      app(ref, {headerSearchBarOptions: {placeholder: 'Find'}}),
    );
    const key = ref.getCurrentRoute()!.key;
    act(() => field(tree, key).props.onFocus());
    expect(BackRegistry.size()).toBe(0);
  });
});

describe('SearchField: Android Back while editing does what the drawn Back does', () => {
  function Field({
    onCancel,
    hasCancel,
    focused = true,
  }: {
    onCancel: () => void;
    hasCancel?: boolean;
    focused?: boolean;
  }) {
    const [value, setValue] = React.useState('');
    return (
      <ScreenFocusProvider isFocused={focused}>
        <SearchField
          id="plain-search"
          label="Search"
          value={value}
          onChange={setValue}
          onCancel={onCancel}
          {...(hasCancel !== undefined ? {hasCancel} : null)}
        />
      </ScreenFocusProvider>
    );
  }
  function input(tree: ReactTestRenderer) {
    return tree.root.findAll(
      n =>
        n.props.accessibilityRole === 'search' &&
        typeof n.props.onFocus === 'function',
    )[0]!;
  }

  it('Back 1 hides the keyboard, Back 2 ends the search (clear, blur, onCancel), Back 3 goes on', () => {
    const kb = keyboard();
    const onCancel = jest.fn();
    const tree = mount(themedElement(<Field onCancel={onCancel} />));
    expect(BackRegistry.size()).toBe(0);
    act(() => input(tree).props.onFocus({}));
    act(() => input(tree).props.onChangeText('pier'));
    kb.show();
    expect(BackRegistry.size()).toBe(1);
    expect(pressBack()).toBe(true);
    expect(onCancel).not.toHaveBeenCalled();
    kb.hide();
    expect(pressBack()).toBe(true);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(input(tree).props.value).toBe('');
    expect(BackRegistry.size()).toBe(0);
    expect(pressBack()).toBe(false);
  });

  it('no consumer without a drawn Back (hasCancel false), on a covered screen, or on iOS', () => {
    keyboard();
    const none = mount(
      themedElement(<Field onCancel={() => {}} hasCancel={false} />),
    );
    act(() => input(none).props.onFocus({}));
    expect(BackRegistry.size()).toBe(0);
    const covered = mount(
      themedElement(<Field onCancel={() => {}} focused={false} />),
    );
    act(() => input(covered).props.onFocus({}));
    expect(BackRegistry.size()).toBe(0);
    setOS('ios');
    const ios = mount(themedElement(<Field onCancel={() => {}} />));
    act(() => input(ios).props.onFocus({}));
    expect(BackRegistry.size()).toBe(0);
  });
});
