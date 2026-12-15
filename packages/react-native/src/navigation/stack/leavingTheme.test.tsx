// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A leaving screen's bar follows the navigator's theme defaults (its `screenOptions`) while it leaves; its own options
 * stay as they were when it left. Android, the example app's link-mode Back (API 36): the saved mode is restored
 * in the commit that pops, so the leaving page's content re-themes with everything else, and its bar must not keep the
 * previous mode's colours over the new content until it is gone ("mixed" frames). Native host test doubles; the emulator capture
 * is the device-side evidence.
 */
import React, {useState} from 'react';
import {Platform, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {NavigationRoot, createNavigationRef} from '../index';
import {createStack} from './createStack';
import type {ScreenProps} from '../index';
import type {StackOptions} from './options';

type List = {Home: undefined; Detail: undefined};

const LINK: StackOptions = {
  headerTintColor: '#ff0000',
  headerStyle: {backgroundColor: '#1b1b1b'},
  headerTitleStyle: {color: '#ffffff'},
};
const SAVED: StackOptions = {
  headerTintColor: '#0000ff',
  headerStyle: {backgroundColor: '#f1f1f1'},
  headerTitleStyle: {color: '#000000'},
};

let hosts: NavigationHostsMock;
const originalOS = Platform.OS;
const cleanups: Array<() => void> = [];
beforeEach(() => {
  // The leaving screen stays until the host reports it dismissed (after its exit transition).
  hosts = mockNavigationHosts({autoDismiss: false});
  Object.defineProperty(Platform, 'OS', {value: 'android', configurable: true});
});
afterEach(() => {
  while (cleanups.length > 0) {
    cleanups.pop()!();
  }
  hosts.restore();
  Object.defineProperty(Platform, 'OS', {
    value: originalOS,
    configurable: true,
  });
});

function Page({route}: ScreenProps) {
  return <Text>{route.name}</Text>;
}

let setDefaults: (next: StackOptions) => void = () => {};

/** Sets its own title with setOptions (an override the store forgets once the route is removed). */
function RetitledPage({route, navigation}: ScreenProps) {
  React.useEffect(() => {
    navigation.setOptions({title: 'Retitled'});
  }, [navigation]);
  return <Text>{route.name}</Text>;
}

function App({
  navigationRef,
  retitle = false,
}: {
  navigationRef: ReturnType<typeof createNavigationRef<List>>;
  retitle?: boolean;
}) {
  const S = React.useMemo(() => createStack<List>(), []);
  const [defaults, set] = useState<StackOptions>(LINK);
  setDefaults = set;
  // The screen's own options read the theme at render time too (as the App's large-title style does).
  const largeTitleColor = (
    defaults.headerTitleStyle as {color?: string} | undefined
  )?.color;
  return (
    <NavigationRoot ref={navigationRef}>
      <S.Navigator render="system" screenOptions={defaults}>
        <S.Screen name="Home" component={Page} options={{title: 'Home'}} />
        <S.Screen
          name="Detail"
          component={retitle ? RetitledPage : Page}
          options={(): StackOptions => ({
            title: 'Storybook',
            headerTintColor: '#00ff00',
            ...(largeTitleColor !== undefined
              ? {headerLargeTitleStyle: {color: largeTitleColor}}
              : null),
          })}
        />
      </S.Navigator>
    </NavigationRoot>
  );
}

function mount(retitle = false): {
  tree: ReactTestRenderer;
  ref: ReturnType<typeof createNavigationRef<List>>;
} {
  const ref = createNavigationRef<List>();
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(<App navigationRef={ref} retitle={retitle} />),
    );
  });
  cleanups.push(() => act(() => tree!.unmount()));
  return {tree: tree!, ref};
}

describe('stack: a leaving screen follows the theme defaults', () => {
  it('a theme change in the commit that pops recolours the leaving bar; its own options stay', () => {
    const {ref} = mount();
    act(() => ref.navigate('Detail'));
    const detail = ref.getCurrentRoute()!.key;
    const before = hosts.stackScreen(detail)!;
    expect(before.active).toBe(true);
    expect(before.headerStyle).toEqual(
      hosts.stackScreen(ref.getRootState()!.routes[0]!.key)!.headerStyle,
    );

    // One commit: the saved mode's defaults and the pop (the App restores the mode in the task that dispatches the removal).
    act(() => {
      setDefaults(SAVED);
      ref.goBack();
    });
    const leaving = hosts.stackScreen(detail)!;
    const root = hosts.stackScreen(ref.getCurrentRoute()!.key)!;
    expect(leaving.active).toBe(false);
    // The defaults are today's: the same bar colour and title colour the screen it reveals has.
    expect(leaving.headerStyle).toEqual(root.headerStyle);
    expect(leaving.headerTitleStyle).toEqual(root.headerTitleStyle);
    // Its screen's own options resolve now too: a theme colour read there follows; its own tint (not the default's) stays.
    expect(leaving.headerLargeTitleStyle).toEqual(
      expect.objectContaining({color: root.headerTitleStyle?.color}),
    );
    expect(leaving.title).toBe('Storybook');
    expect(leaving.headerTintColor).not.toEqual(root.headerTintColor);
  });

  it('keeps the setOptions overrides it left with (the store forgets them once the route is removed)', () => {
    const {ref} = mount(true);
    act(() => ref.navigate('Detail'));
    const detail = ref.getCurrentRoute()!.key;
    expect(hosts.stackScreen(detail)!.title).toBe('Retitled');
    act(() => {
      setDefaults(SAVED);
      ref.goBack();
    });
    const leaving = hosts.stackScreen(detail)!;
    expect(leaving.active).toBe(false);
    expect(leaving.title).toBe('Retitled');
    expect(leaving.headerStyle).toEqual(
      hosts.stackScreen(ref.getCurrentRoute()!.key)!.headerStyle,
    );
  });

  it('without a theme change the leaving screen keeps exactly the options it left with', () => {
    const {ref} = mount();
    act(() => ref.navigate('Detail'));
    const detail = ref.getCurrentRoute()!.key;
    const before = hosts.stackScreen(detail)!;
    act(() => ref.goBack());
    const leaving = hosts.stackScreen(detail)!;
    expect(leaving.active).toBe(false);
    expect(leaving.headerStyle).toEqual(before.headerStyle);
    expect(leaving.headerTitleStyle).toEqual(before.headerTitleStyle);
    expect(leaving.headerTintColor).toEqual(before.headerTintColor);
    expect(leaving.title).toBe('Storybook');
  });
});
