// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * An AppHeader in a stack screen's content is that screen's bar: under render="system" the platform's bar gets its title,
 * large title, items (from its IconButton / DropdownMenu content, presses reaching the newest props) and search; under
 * the drawn stack the header slot draws it with Back, named by the previous screen's AppHeader title; a floating header
 * draws over the screen with the platform's bar hidden; a header that names its place (or uses item data) draws in
 * place; unmounting gives the screen back its own options.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../../platform/src/testing';
import type {NavigationHostsMock} from '../../../platform/src/testing';
import {themedElement} from '../../../test/render';
import {Badge} from '../../Badge/Badge';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import {HeaderFrame} from '../../internal/headerFrame';
import {AppHeader} from '../../AppHeader/AppHeader';
import {IconButton} from '../../IconButton/IconButton';
import {systemBarItem} from '../../platform/chromeConfig';
import {TextInput} from '../../TextInput/TextInput';
import {NavigationRoot, createNavigationRef, createStack} from '../index';
import type {BarItem} from './options';

let hosts: NavigationHostsMock;
let warn: jest.SpyInstance;
beforeEach(() => {
  hosts = mockNavigationHosts();
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  hosts.restore();
});

function mount(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}

const texts = (tree: ReactTestRenderer): string[] =>
  tree.root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        node.children.length > 0 &&
        node.children.every(child => typeof child === 'string'),
    )
    .flatMap(node => node.children as string[]);

type Params = {Inbox: undefined; Thread: undefined};

describe('AppHeader as a stack screen bar', () => {
  it('render="system": the platform bar takes the title, large title, items and search; presses reach the newest props', () => {
    const Stack = createStack<Params>();
    const presses: string[] = [];
    let label = 'first';
    const onChange = jest.fn();
    function Inbox(): React.JSX.Element {
      return (
        <AppHeader
          title="Inbox"
          titleDisplayMode="large"
          subtitle="3 unread"
          endContent={
            <>
              <IconButton
                id="compose"
                icon="compose"
                label="Compose"
                onClick={() => presses.push(label)}
              />
              <DropdownMenu
                id="more"
                items={[
                  {
                    id: 'sort',
                    label: 'Sort',
                    onClick: () => presses.push('sort'),
                  },
                ]}
                renderTrigger={trigger => (
                  <IconButton
                    icon="moreHorizontal"
                    label="More"
                    onClick={trigger.onClick}
                  />
                )}
              />
            </>
          }
          search={
            <TextInput label="Search mail" value="" onChange={onChange} />
          }
        />
      );
    }
    const ref = createNavigationRef<Params>();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="system">
          <Stack.Screen name="Inbox" component={Inbox} />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const key = ref.getCurrentRoute()!.key;
    expect(hosts.stackScreen(key)).toMatchObject({
      title: 'Inbox',
      headerLargeTitleEnabled: true,
      headerRightItems: [
        expect.objectContaining({id: 'compose'}),
        expect.objectContaining({id: 'more'}),
      ],
    });
    // The header draws nothing in the content: the platform's bar is the bar.
    expect(texts(tree)).not.toContain('Inbox');
    label = 'second';
    act(() => hosts.barItemPress(key, 'compose'));
    expect(presses).toEqual(['second']);
  });

  it('render="system": a dot badge around an IconButton reaches the platform bar as the item-data dot', () => {
    const Stack = createStack<Params>();
    const onClick = () => undefined;
    const viaContent = createNavigationRef<Params>();
    mount(
      <NavigationRoot ref={viaContent}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Inbox"
            component={() => (
              <AppHeader
                title="Inbox"
                endContent={
                  <Badge isDot badgeLabel="Unread">
                    <IconButton
                      id="activity"
                      icon="bell"
                      label="Activity"
                      onClick={onClick}
                    />
                  </Badge>
                }
              />
            )}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const viaData = createNavigationRef<Params>();
    mount(
      <NavigationRoot ref={viaData}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Inbox"
            options={{
              title: 'Inbox',
              headerRightItems: [
                systemBarItem({
                  id: 'activity',
                  icon: 'bell',
                  label: 'Activity',
                  badge: 'dot',
                  badgeLabel: 'Unread',
                  onClick,
                }) as unknown as BarItem,
              ],
            }}
            component={() => null}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const items = (ref: typeof viaContent) =>
      (
        hosts.stackScreen(ref.getCurrentRoute()!.key) as unknown as {
          headerRightItems: unknown[];
        }
      ).headerRightItems;
    // The item data's dot is the platform's dot indicator (UIBarButtonItem's badge), with the badge's words.
    expect(items(viaContent)).toEqual([
      expect.objectContaining({
        id: 'activity',
        badgeIndicator: true,
        badgeLabel: 'Unread',
      }),
    ]);
    expect(JSON.stringify(items(viaContent))).toEqual(
      JSON.stringify(items(viaData)),
    );
  });

  it('a content header with DropdownMenu rows as its title menu becomes the bar, inline by default, keeping its rows', () => {
    const Stack = createStack<Params>();
    const ref = createNavigationRef<Params>();
    const rows = [
      {id: 'recent', label: 'Recent', onClick: () => undefined},
      {type: 'divider' as const},
      {id: 'shared', label: 'Shared with me', onClick: () => undefined},
    ];
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Inbox"
            component={() => <AppHeader title="Files" titleMenu={rows} />}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const screen = hosts.stackScreen(
      ref.getCurrentRoute()!.key,
    ) as unknown as Record<string, unknown>;
    expect(screen.title).toBe('Files');
    expect(screen.headerLargeTitleEnabled).not.toBe(true);
    const menu = JSON.stringify(screen.headerTitleMenu);
    expect(menu).toContain('Recent');
    expect(menu).toContain('Shared with me');
    expect(texts(tree)).not.toContain('Files');
  });

  it('a content header with onHeightChange becomes the bar, inline by default', () => {
    const Stack = createStack<Params>();
    const ref = createNavigationRef<Params>();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Inbox"
            component={() => (
              <AppHeader
                title="Inbox"
                onHeightChange={() => undefined}
                endContent={
                  <IconButton
                    id="compose"
                    icon="compose"
                    label="Compose"
                    onClick={() => undefined}
                  />
                }
              />
            )}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const screen = hosts.stackScreen(
      ref.getCurrentRoute()!.key,
    ) as unknown as Record<string, unknown>;
    expect(screen).toMatchObject({
      title: 'Inbox',
      headerRightItems: [expect.objectContaining({id: 'compose'})],
    });
    expect(screen.headerLargeTitleEnabled).not.toBe(true);
    expect(texts(tree)).not.toContain('Inbox');
  });

  it('an AppHeader in a frame (an example stage) draws in place, not as the bar of the screen showing the frame', () => {
    const Stack = createStack<Params>();
    const ref = createNavigationRef<Params>();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Inbox"
            options={{title: 'Docs page'}}
            component={() => (
              <HeaderFrame>
                <AppHeader
                  title="Example header"
                  onHeightChange={() => undefined}
                />
              </HeaderFrame>
            )}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(hosts.stackScreen(ref.getCurrentRoute()!.key)).toMatchObject({
      title: 'Docs page',
    });
    expect(texts(tree)).toContain('Example header');
  });

  it('drawn stack: the header slot draws it with Back named by the previous screen AppHeader title', () => {
    const Stack = createStack<Params>();
    const ref = createNavigationRef<Params>();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="drawn">
          <Stack.Screen
            name="Inbox"
            component={() => (
              <AppHeader title="Mailboxes" titleDisplayMode="inline" />
            )}
          />
          <Stack.Screen
            name="Thread"
            component={() => (
              <AppHeader
                title="Thread"
                titleDisplayMode="inline"
                endContent={
                  <IconButton
                    id="reply"
                    icon="reply"
                    label="Reply"
                    onClick={() => undefined}
                  />
                }
              />
            )}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(texts(tree)).toContain('Mailboxes');
    act(() => ref.current?.navigate('Thread'));
    const words = texts(tree);
    expect(words).toContain('Thread');
    // Back is the first leading item, named by the previous screen's AppHeader title.
    const back = tree.root.findAll(node => node.props.testID === 'back');
    expect(back.length).toBeGreaterThan(0);
    // Its large content name is the previous screen's title (the Back words).
    const namesMailboxes = (node: (typeof back)[number]) =>
      Object.values(node.props as Record<string, unknown>).includes(
        'Mailboxes',
      );
    expect(
      back.some(
        node => namesMailboxes(node) || node.findAll(namesMailboxes).length > 0,
      ),
    ).toBe(true);
    expect(
      tree.root.findAll(node => node.props.testID === 'reply').length,
    ).toBeGreaterThan(0);
  });

  it('a header that names its place draws in place and leaves the screen options alone', () => {
    const Stack = createStack<Params>();
    const ref = createNavigationRef<Params>();
    const tree = mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Inbox"
            options={{title: 'Own title'}}
            component={() => (
              <AppHeader
                title="Card"
                placement="inline"
                titleDisplayMode="inline"
              />
            )}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    expect(texts(tree)).toContain('Card');
    expect(hosts.stackScreen(ref.getCurrentRoute()!.key)).toMatchObject({
      title: 'Own title',
    });
  });

  it('unmounting the header gives the screen back its own options', () => {
    const Stack = createStack<Params>();
    let setShown: (shown: boolean) => void = () => undefined;
    function Inbox(): React.JSX.Element | null {
      const [shown, set] = React.useState(true);
      setShown = set;
      return shown ? (
        <AppHeader title="Declared" titleDisplayMode="inline" />
      ) : null;
    }
    const ref = createNavigationRef<Params>();
    mount(
      <NavigationRoot ref={ref}>
        <Stack.Navigator render="system">
          <Stack.Screen
            name="Inbox"
            options={{title: 'Own'}}
            component={Inbox}
          />
        </Stack.Navigator>
      </NavigationRoot>,
    );
    const key = ref.getCurrentRoute()!.key;
    expect(hosts.stackScreen(key)).toMatchObject({title: 'Declared'});
    act(() => setShown(false));
    expect(hosts.stackScreen(key)).toMatchObject({title: 'Own'});
  });
});
