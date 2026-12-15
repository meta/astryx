// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A stack screen's own `appearance`: the option reaches the native screen; the screen's
 * content draws in it (a nested provider); its options are resolved again in its theme — functions of the theme and the
 * option sets of `useNavigationOptions()` take the screen's mode, the app's own theme-derived options included, while
 * plain values are kept as given (a plain colour equal to the other mode's theme colour is pointed out once in
 * development); no option, nothing changes. Native host test doubles; the per-frame captures are the device-side
 * evidence.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {useAstryx} from '../../theme/useAstryx';
import type {Astryx} from '../../theme/useAstryx';
import {
  NavigationRoot,
  createNavigationRef,
  themed,
  useNavigationOptions,
} from '../index';
import {createStack} from './createStack';
import {stackOptions} from '../chrome/options';
import type {ScreenProps} from '../index';
import type {StackOptions} from './options';
import {hex} from '../chrome/color';
import {
  otherModeColors,
  resetScreenAppearanceWarningsForTesting,
  screenAppearanceOf,
} from './screenAppearance';
import {toNativeScreenProps} from './hostProps';

type List = {Home: undefined; Link: undefined};

let hosts: NavigationHostsMock;
const originalOS = Platform.OS;
const cleanups: Array<() => void> = [];
beforeEach(() => {
  hosts = mockNavigationHosts();
});
afterEach(() => {
  while (cleanups.length > 0) {
    cleanups.pop()!();
  }
  resetScreenAppearanceWarningsForTesting();
  hosts.restore();
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

const modes: Record<string, string> = {};
function Page({route}: ScreenProps) {
  modes[route.name] = useAstryx().mode;
  return <Text>{route.name}</Text>;
}

type ScreenOptionsInput =
  StackOptions | ((args: {theme: Astryx}) => StackOptions);

function App({
  navigationRef,
  link,
  screenOptions,
}: {
  navigationRef: ReturnType<typeof createNavigationRef<List>>;
  link: StackOptions;
  screenOptions?:
    | ((nav: ReturnType<typeof useNavigationOptions>) => ScreenOptionsInput)
    | undefined;
}) {
  const S = React.useMemo(() => createStack<List>(), []);
  const nav = useNavigationOptions();
  return (
    <NavigationRoot ref={navigationRef}>
      <S.Navigator
        render="system"
        screenOptions={screenOptions ? screenOptions(nav) : nav.stack}>
        <S.Screen name="Home" component={Page} options={{title: 'Home'}} />
        <S.Screen name="Link" component={Page} options={link} />
      </S.Navigator>
    </NavigationRoot>
  );
}

function mount(
  link: StackOptions,
  mode: 'light' | 'dark' = 'light',
  screenOptions?: (
    nav: ReturnType<typeof useNavigationOptions>,
  ) => ScreenOptionsInput,
): ReturnType<typeof createNavigationRef<List>> {
  const ref = createNavigationRef<List>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <App navigationRef={ref} link={link} screenOptions={screenOptions} />,
        {mode},
      ),
    );
  });
  cleanups.push(() => act(() => tree!.unmount()));
  return ref;
}

/** The Link screen (pushed, with `link` options) and the Home screen under it, in an app in `mode`. */
function screens(
  link: StackOptions,
  mode: 'light' | 'dark',
  screenOptions?: (
    nav: ReturnType<typeof useNavigationOptions>,
  ) => ScreenOptionsInput,
) {
  const ref = mount(link, mode, screenOptions);
  act(() => ref.navigate('Link'));
  return {
    link: hosts.stackScreen(ref.getCurrentRoute()!.key)!,
    home: hosts.stackScreen(ref.getRootState()!.routes[0]!.key)!,
  };
}

/** An app's own theme-derived bar: its surface colour and its error colour as the tint (not the theme's defaults). */
const ownThemeOptions = ({theme}: {theme: Astryx}): StackOptions => ({
  ...stackOptions(theme),
  headerTintColor: hex(theme.tokens.color.error),
  headerStyle: {backgroundColor: hex(theme.tokens.color.backgroundSurface)},
});

describe('stack screen appearance', () => {
  it('sends `appearance` to the native screen and draws the content in it; the screen under it keeps the app mode', () => {
    const ref = mount({title: 'Link', appearance: 'dark'});
    act(() => ref.navigate('Link'));
    const link = hosts.stackScreen(ref.getCurrentRoute()!.key)!;
    const home = hosts.stackScreen(ref.getRootState()!.routes[0]!.key)!;
    expect(link.appearance).toBe('dark');
    expect(home).not.toHaveProperty('appearance');
    expect(modes.Link).toBe('dark');
    expect(modes.Home).toBe('light');
  });

  it("re-reads the navigator's theme options in the screen's appearance (tint, titles, page fill, status bar)", () => {
    const ref = mount({title: 'Link', appearance: 'dark'});
    act(() => ref.navigate('Link'));
    const link = hosts.stackScreen(ref.getCurrentRoute()!.key)!;
    const home = hosts.stackScreen(ref.getRootState()!.routes[0]!.key)!;
    // The same theme in dark (a provider in dark mode renders the reference values).
    const darkRef = mount({title: 'Ref'}, 'dark');
    const darkHome = hosts.stackScreen(darkRef.getRootState()!.routes[0]!.key)!;
    expect(link.statusBarStyle).toBe(darkHome.statusBarStyle);
    expect(link.statusBarStyle).not.toBe(home.statusBarStyle);
    expect(link.headerTintColor).toEqual(darkHome.headerTintColor);
    expect(link.headerTitleStyle).toEqual(darkHome.headerTitleStyle);
    expect(link.headerLargeTitleStyle).toEqual(darkHome.headerLargeTitleStyle);
    expect(link.headerTitleStyle).not.toEqual(home.headerTitleStyle);
  });

  it("keeps the screen's own options as given", () => {
    const ref = mount({
      title: 'Link',
      appearance: 'dark',
      statusBarStyle: 'dark',
      headerTintColor: '#ff0000',
    });
    act(() => ref.navigate('Link'));
    const link = hosts.stackScreen(ref.getCurrentRoute()!.key)!;
    expect(link.statusBarStyle).toBe('dark');
    expect(link.headerTintColor).toEqual(
      toNativeScreenProps({headerTintColor: '#ff0000'}, 'system')
        .headerTintColor,
    );
  });

  it('without the option nothing changes (no prop, the app mode, the theme options as resolved)', () => {
    const ref = mount({title: 'Link'});
    act(() => ref.navigate('Link'));
    const link = hosts.stackScreen(ref.getCurrentRoute()!.key)!;
    const home = hosts.stackScreen(ref.getRootState()!.routes[0]!.key)!;
    expect(link).not.toHaveProperty('appearance');
    expect(modes.Link).toBe('light');
    expect(link.headerTitleStyle).toEqual(home.headerTitleStyle);
    expect(link.statusBarStyle).toBe(home.statusBarStyle);
  });
});

describe("a screen's own appearance and the app's theme-derived options", () => {
  it("a function of the theme (the app's own bar colours) renders the dark values on a dark screen of a light app", () => {
    const light = screens(
      {title: 'Link', appearance: 'dark'},
      'light',
      () => ownThemeOptions,
    );
    const dark = screens({title: 'Ref'}, 'dark', () => ownThemeOptions);
    expect(light.link.headerStyle).toEqual(dark.home.headerStyle);
    expect(light.link.headerStyle).not.toEqual(light.home.headerStyle);
    expect(light.link.headerTintColor).toEqual(dark.home.headerTintColor);
    expect(light.link.headerTintColor).not.toEqual(light.home.headerTintColor);
    expect(light.link.statusBarStyle).toBe(dark.home.statusBarStyle);
    // And the other way round: a light screen in a dark app.
    const back = screens(
      {title: 'Link', appearance: 'light'},
      'dark',
      () => ownThemeOptions,
    );
    expect(back.link.headerStyle).toEqual(light.home.headerStyle);
  });

  it('themed(…) is the same function form for a helper that takes the theme first', () => {
    const fromTheme = (theme: Astryx) =>
      stackOptions(theme, {
        headerStyle: {
          backgroundColor: hex(theme.tokens.color.backgroundSurface),
        },
      });
    const light = screens({title: 'Link', appearance: 'dark'}, 'light', () =>
      themed(fromTheme),
    );
    const dark = screens({title: 'Ref'}, 'dark', () => themed(fromTheme));
    expect(light.link.headerStyle).toEqual(dark.home.headerStyle);
    expect(light.link.headerTitleStyle).toEqual(dark.home.headerTitleStyle);
  });

  it("`.with(changes)` keeps the source: the theme options are read in the screen's appearance, the changes kept as given", () => {
    const light = screens({title: 'Link', appearance: 'dark'}, 'light', nav =>
      nav.stack.with({
        headerShadowVisible: true,
        headerBackButtonDisplayMode: 'minimal',
      }),
    );
    const dark = screens({title: 'Ref'}, 'dark');
    expect(light.link.headerTintColor).toEqual(dark.home.headerTintColor);
    expect(light.link.headerTitleStyle).toEqual(dark.home.headerTitleStyle);
    expect(light.link.statusBarStyle).toBe(dark.home.statusBarStyle);
    expect(light.link.headerShadowVisible).toBe(true);
    expect(light.home.headerTintColor).not.toEqual(dark.home.headerTintColor);
    expect(light.home.headerShadowVisible).toBe(true);
  });

  it('`.with(…)` returns a theme option set: chainable, its changes not enumerable as options, a spread of it a plain value', () => {
    let captured: ReturnType<typeof useNavigationOptions> | undefined;
    function Probe() {
      captured = useNavigationOptions();
      return null;
    }
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(themedElement(<Probe />, {mode: 'light'}));
    });
    cleanups.push(() => act(() => tree!.unmount()));
    const set = captured!.stack.with({title: 'A'}).with({headerShown: false});
    expect(set.title).toBe('A');
    expect(set.headerShown).toBe(false);
    expect(Object.keys(set)).not.toContain('with');
    expect(typeof set.with).toBe('function');
    expect(({...set} as {with?: unknown}).with).toBeUndefined();
    // A spread of a `.with(…)` set stays in the app's mode on a dark screen (a plain value), pointed out in development.
    const tint = captured!.stack.headerTintColor!;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const spread = screens(
        {title: 'Link', appearance: 'dark'},
        'light',
        nav => ({...nav.stack.with({title: 'B'})}),
      );
      expect(spread.link.headerTintColor).toEqual(
        toNativeScreenProps({headerTintColor: tint}, 'system').headerTintColor,
      );
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(
          'nav.stack.with({…}) rather than a spread copy',
        ),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it("a screen's own options may be a function of its theme too", () => {
    const light = screens({title: 'Link', appearance: 'dark'}, 'light');
    const own = (theme: Astryx): StackOptions => ({
      title: 'Link',
      appearance: 'dark',
      headerTintColor: hex(theme.tokens.color.error),
    });
    const ref = createNavigationRef<List>();
    function OwnApp() {
      const S = React.useMemo(() => createStack<List>(), []);
      const nav = useNavigationOptions();
      return (
        <NavigationRoot ref={ref}>
          <S.Navigator render="system" screenOptions={nav.stack}>
            <S.Screen name="Home" component={Page} />
            <S.Screen
              name="Link"
              component={Page}
              options={({theme}) => own(theme)}
            />
          </S.Navigator>
        </NavigationRoot>
      );
    }
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(themedElement(<OwnApp />, {mode: 'light'}));
    });
    cleanups.push(() => act(() => tree!.unmount()));
    act(() => ref.navigate('Link'));
    const link = hosts.stackScreen(ref.getCurrentRoute()!.key)!;
    const darkError = screens(
      {title: 'Ref'},
      'dark',
      () =>
        ({theme}: {theme: Astryx}) => ({
          headerTintColor: hex(theme.tokens.color.error),
        }),
    );
    expect(link.headerTintColor).toEqual(darkError.home.headerTintColor);
    expect(link.headerTitleStyle).toEqual(light.link.headerTitleStyle);
  });

  it("plain options are kept as given and, when no colour is the other mode's theme colour, raise nothing", () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const plain: StackOptions = {
      headerTintColor: '#ff0000',
      headerStyle: {backgroundColor: '#123456'},
      contentStyle: {backgroundColor: '#abcdef'},
    };
    const {link} = screens(
      {title: 'Link', appearance: 'dark'},
      'light',
      () => plain,
    );
    const expected = toNativeScreenProps(plain, 'system');
    expect(link.headerTintColor).toEqual(expected.headerTintColor);
    expect(link.headerStyle).toEqual(expected.headerStyle);
    expect(
      warn.mock.calls.filter(call =>
        String(call[0]).includes('has appearance'),
      ),
    ).toEqual([]);
    warn.mockRestore();
  });

  it("a plain colour equal to the other mode's theme colour stays as given and is pointed out once in development", () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    // A copy of the light theme's options is a plain value: it carries no source to read again.
    const {link, home} = screens(
      {title: 'Link', appearance: 'dark'},
      'light',
      nav => ({...nav.stack}),
    );
    expect(link.headerTintColor).toEqual(home.headerTintColor);
    expect(link.headerTitleStyle).toEqual(home.headerTitleStyle);
    const warnings = warn.mock.calls
      .map(call => String(call[0]))
      .filter(text => text.includes('has appearance'));
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('"Link"');
    expect(warnings[0]).toContain('headerTitleStyle.color');
    expect(warnings[0]).toContain('themed(');
    warn.mockRestore();
  });
});

describe('otherModeColors', () => {
  const outer: StackOptions = {
    headerTintColor: '#0000ff',
    headerTitleStyle: {color: '#000000'},
    contentStyle: {backgroundColor: '#ffffff'},
    headerStyle: {backgroundColor: '#ffffff'},
  };
  const scoped: StackOptions = {
    headerTintColor: '#0000ff',
    headerTitleStyle: {color: '#ffffff'},
    contentStyle: {backgroundColor: '#000000'},
    headerStyle: {backgroundColor: '#000000'},
  };

  it("names the colours that still equal the outer theme's where the screen's theme gives another", () => {
    expect(
      otherModeColors(
        {...outer, contentStyle: [{backgroundColor: '#FFFFFF'}, {padding: 4}]},
        outer,
        scoped,
      ),
    ).toEqual([
      'headerTitleStyle.color',
      'contentStyle.backgroundColor',
      'headerStyle.backgroundColor',
    ]);
  });

  it("ignores colours both modes share, colours in the screen's mode and the app's own colours", () => {
    expect(otherModeColors(scoped, outer, scoped)).toEqual([]);
    expect(
      otherModeColors(
        {headerTintColor: '#0000ff', headerTitleStyle: {color: '#123456'}},
        outer,
        scoped,
      ),
    ).toEqual([]);
  });

  it('reads the option strictly', () => {
    expect(screenAppearanceOf({appearance: 'dark'})).toBe('dark');
    expect(screenAppearanceOf({appearance: 'light'})).toBe('light');
    expect(screenAppearanceOf({})).toBeUndefined();
    expect(screenAppearanceOf({appearance: 'system' as never})).toBeUndefined();
  });
});

// Last: it resets the module registry, so nothing renders after it.
describe('a screen whose appearance comes and goes', () => {
  it('is updated in place, never remounted (the native screen stays the one the host shows)', () => {
    const mounts: Record<string, number> = {};
    function Counted({route}: ScreenProps) {
      React.useEffect(() => {
        mounts[route.name] = (mounts[route.name] ?? 0) + 1;
      }, [route.name]);
      modes[route.name] = useAstryx().mode;
      return <Text>{route.name}</Text>;
    }
    let setAppearance: (value: 'light' | 'dark' | undefined) => void = () => {};
    function Toggling({
      navigationRef,
    }: {
      navigationRef: ReturnType<typeof createNavigationRef<List>>;
    }) {
      const S = React.useMemo(() => createStack<List>(), []);
      const nav = useNavigationOptions();
      // An app that sets every screen's appearance once its saved choice and its link are read: unset on the first
      // render, then a mode, then the other one, during the stack's first mount.
      const [appearance, set] = React.useState<'light' | 'dark' | undefined>(
        undefined,
      );
      setAppearance = set;
      const own = appearance === undefined ? {} : {appearance};
      return (
        <NavigationRoot ref={navigationRef}>
          <S.Navigator render="system" screenOptions={nav.stack}>
            <S.Screen
              name="Home"
              component={Counted}
              options={{title: 'Home', ...own}}
            />
            <S.Screen
              name="Link"
              component={Counted}
              options={{title: 'Link', ...own}}
            />
          </S.Navigator>
        </NavigationRoot>
      );
    }
    const ref = createNavigationRef<List>();
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(<Toggling navigationRef={ref} />, {mode: 'dark'}),
      );
    });
    cleanups.push(() => act(() => tree!.unmount()));
    act(() => ref.navigate('Link'));
    const homeKey = ref.getRootState()!.routes[0]!.key;
    const linkKey = ref.getCurrentRoute()!.key;
    expect(mounts).toEqual({Home: 1, Link: 1});
    act(() => setAppearance('light'));
    expect(hosts.stackScreen(homeKey)!.appearance).toBe('light');
    expect(hosts.stackScreen(linkKey)!.appearance).toBe('light');
    expect(modes.Link).toBe('light');
    act(() => setAppearance('dark'));
    act(() => setAppearance(undefined));
    expect(hosts.stackScreen(linkKey)).not.toHaveProperty('appearance');
    expect(modes.Link).toBe('dark');
    // The same native screens throughout: their content mounted once.
    expect(mounts).toEqual({Home: 1, Link: 1});
  });
});

describe('a binary without the screen-appearance feature', () => {
  it('ignores the option (no prop, no scope) and says so once', () => {
    jest.resetModules();
    jest.doMock('../../../platform/src/platformInfo/handle', () => ({
      platformInfoHandle: () => ({}),
    }));
    const warn = jest.fn();
    jest.doMock('../../../platform/src/revisionEpoch', () => ({
      ...jest.requireActual('../../../platform/src/revisionEpoch'),
      hasContractFeature: () => false,
      warnMissingContractFeature: warn,
    }));
    jest.isolateModules(() => {
      const m =
        require('./screenAppearance') as typeof import('./screenAppearance');
      expect(m.supportedScreenAppearance({appearance: 'dark'})).toBeUndefined();
      expect(m.supportedScreenAppearance({})).toBeUndefined();
      expect(m.withoutAppearance({appearance: 'dark', title: 'T'})).toEqual({
        title: 'T',
      });
    });
    expect(warn).toHaveBeenCalledWith(
      'AstryxStackScreen',
      'screen-appearance',
      expect.stringContaining('ignored'),
    );
    jest.dontMock('../../../platform/src/platformInfo/handle');
    jest.dontMock('../../../platform/src/revisionEpoch');
  });
});
