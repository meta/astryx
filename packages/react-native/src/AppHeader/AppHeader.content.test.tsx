// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader's content props: IconButton, Button, ButtonGroup and DropdownMenu elements read into the bar items the bar
 * draws (one shape for the drawn bar, the floating header and the platform's bar), other elements hosted as views, the
 * search slot's field element, a dot or count Badge around an IconButton (the item's badge), `titleMenu` `{options, value, onChange}`, `titleDisplayMode`, `variant="standard"` and
 * `collapseWith`. The deprecated props read as before, and a header written with the content props renders the same
 * tree as the item-data header it replaces (so apps that move keep their bar pixel for pixel).
 */
import React from 'react';
import {Text} from 'react-native';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press} from '../../test/tree';
import type {BarButtonItem} from '../BarButton/BarButton.contract';
import {Button} from '../Button/Button';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {Badge} from '../Badge/Badge';
import {IconBadge} from '../IconBadge/IconBadge';
import {IconButton} from '../IconButton/IconButton';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../platform/chromeScroll';
import {InsetsProvider} from '../platform/insets';
import {TextInput} from '../TextInput/TextInput';
import {AppHeader, type AppHeaderProps} from './AppHeader';
import {
  becomesScreenBar,
  readHeaderContent,
  resolveHeaderProps,
  titleMenuOf,
} from './internal/content';

const noop = () => undefined;
const select = jest.fn();
const share = jest.fn();

describe('readHeaderContent', () => {
  it('an IconButton is a glass circle item: icon, label, count as its badge, a toggle as selected, primary as prominent', () => {
    const {items, views} = readHeaderContent(
      <>
        <IconButton
          id="select"
          icon="checkDouble"
          label="Select"
          onClick={select}
        />
        <IconButton
          id="inbox"
          icon="inbox"
          label="Inbox"
          count={3}
          countLabel="3 new"
          isPressed
          onClick={noop}
        />
        <IconButton
          id="send"
          icon="send"
          label="Send"
          variant="primary"
          onPress={noop}
        />
      </>,
      'end',
    );
    expect(views).toEqual([]);
    expect(items).toEqual([
      {id: 'select', icon: 'checkDouble', label: 'Select', onClick: select},
      {
        id: 'inbox',
        icon: 'inbox',
        label: 'Inbox',
        badge: 3,
        badgeLabel: '3 new',
        isSelected: true,
        onClick: noop,
      },
      {id: 'send', icon: 'send', label: 'Send', prominent: true, onClick: noop},
    ]);
  });

  it('a Button is words in a capsule; a DropdownMenu with an IconButton trigger is a menu item', () => {
    const options = [{label: 'Name'}, {label: 'Date'}];
    const {items} = readHeaderContent(
      <>
        <Button id="edit" label="Edit" onClick={noop} />
        <DropdownMenu
          id="sort"
          items={options}
          title="Sort by"
          renderTrigger={trigger => (
            <IconButton
              icon="arrowsUpDown"
              label="Sort"
              onClick={trigger.onClick}
            />
          )}
        />
      </>,
      'end',
    );
    expect(items).toEqual([
      {id: 'edit', label: 'Edit', onClick: noop},
      {
        id: 'sort',
        type: 'menu',
        icon: 'arrowsUpDown',
        label: 'Sort',
        menu: options,
        menuTitle: 'Sort by',
      },
    ]);
  });

  it('a ButtonGroup is one capsule of its own: a gap parts it from loose neighbours; loose buttons share glass', () => {
    const {items} = readHeaderContent(
      <>
        <IconButton id="a" icon="share" label="Share" onClick={noop} />
        <ButtonGroup label="Edit tools">
          <IconButton id="b" icon="compose" label="Edit" onClick={noop} />
          <IconButton id="c" icon="trash" label="Delete" onClick={noop} />
        </ButtonGroup>
        <IconButton id="d" icon="moreHorizontal" label="More" onClick={noop} />
      </>,
      'end',
    );
    expect(
      items.map(item => (item.type === 'spacer' ? 'gap' : item.id)),
    ).toEqual(['a', 'gap', 'b', 'c', 'gap', 'd']);
    // A group at the end leaves no stray gap.
    const trailing = readHeaderContent(
      <ButtonGroup label="Tools">
        <IconButton id="b" icon="compose" label="Edit" onClick={noop} />
      </ButtonGroup>,
      'end',
    );
    expect(trailing.items.map(item => item.id)).toEqual(['b']);
  });

  it("a dot badge around an IconButton is the item's dot: the button's own id, label and press; the badge's words", () => {
    const {items, views} = readHeaderContent(
      <>
        <Badge isDot>
          <IconButton
            id="activity"
            icon="bell"
            label="Activity"
            onClick={select}
          />
        </Badge>
        <Badge
          isDot
          badgeLabel="Unread"
          variant="success"
          placement="bottom-start">
          <IconButton
            icon="inbox"
            label="Inbox"
            count={4}
            countLabel="4 new"
            onClick={noop}
          />
        </Badge>
        <Badge count={2} id="filters">
          <IconButton icon="funnel" label="Filter" isPressed onClick={noop} />
        </Badge>
      </>,
      'end',
    );
    expect(views).toEqual([]);
    expect(items).toEqual([
      {
        id: 'activity',
        icon: 'bell',
        label: 'Activity',
        badge: 'dot',
        onClick: select,
      },
      // The wrapper's badge replaces the button's count and its words; its look (variant, corner) is the bar's.
      {
        id: 'end-1',
        icon: 'inbox',
        label: 'Inbox',
        badge: 'dot',
        badgeLabel: 'Unread',
        onClick: noop,
      },
      {
        id: 'filters',
        icon: 'funnel',
        label: 'Filter',
        isSelected: true,
        badge: 2,
        onClick: noop,
      },
    ]);
  });

  it("a dot badge around a DropdownMenu, or around the IconButton its renderTrigger draws, is the menu item's dot", () => {
    const options = [{label: 'Name'}, {label: 'Date'}];
    const {items} = readHeaderContent(
      <>
        <Badge isDot>
          <DropdownMenu
            id="more"
            items={options}
            renderTrigger={trigger => (
              <IconButton
                icon="moreHorizontal"
                label="More"
                onClick={trigger.onClick}
              />
            )}
          />
        </Badge>
        <DropdownMenu
          id="sort"
          items={options}
          renderTrigger={trigger => (
            <Badge isDot badgeLabel="Changed">
              <IconButton
                icon="arrowsUpDown"
                label="Sort"
                count={3}
                onClick={trigger.onClick}
              />
            </Badge>
          )}
        />
      </>,
      'end',
    );
    expect(items).toEqual([
      {
        id: 'more',
        type: 'menu',
        icon: 'moreHorizontal',
        label: 'More',
        badge: 'dot',
        menu: options,
      },
      {
        id: 'sort',
        type: 'menu',
        icon: 'arrowsUpDown',
        label: 'Sort',
        badge: 'dot',
        badgeLabel: 'Changed',
        menu: options,
      },
    ]);
  });

  it('the deprecated IconBadge reads as Badge does; a wrapper that is not a plain dot or count around a bar button is hosted', () => {
    const {items} = readHeaderContent(
      <IconBadge isDot badgeLabel="Unread">
        <IconButton id="activity" icon="bell" label="Activity" onClick={noop} />
      </IconBadge>,
      'end',
    );
    expect(items).toEqual([
      {
        id: 'activity',
        icon: 'bell',
        label: 'Activity',
        badge: 'dot',
        badgeLabel: 'Unread',
        onClick: noop,
      },
    ]);
    const hosted = readHeaderContent(
      <>
        <Badge glyph="check" badgeLabel="Done">
          <IconButton icon="share" label="Sync" onClick={noop} />
        </Badge>
        <Badge isDot label="Inbox" onClick={noop}>
          <Text>Inbox</Text>
        </Badge>
        <Badge count={0}>
          <IconButton icon="bell" label="Activity" onClick={noop} />
        </Badge>
        <Badge isDot>
          <Text>Me</Text>
        </Badge>
        <Badge label="New" />
      </>,
      'end',
    );
    expect(hosted.items).toEqual([]);
    expect(hosted.views).toHaveLength(5);
  });

  it('a dot badge around a button in a ButtonGroup keeps the group capsule', () => {
    const {items} = readHeaderContent(
      <ButtonGroup label="Tools">
        <IconButton id="a" icon="compose" label="Edit" onClick={noop} />
        <Badge isDot>
          <IconButton id="b" icon="bell" label="Activity" onClick={noop} />
        </Badge>
      </ButtonGroup>,
      'end',
    );
    expect(items).toEqual([
      {id: 'a', icon: 'compose', label: 'Edit', onClick: noop},
      {id: 'b', icon: 'bell', label: 'Activity', badge: 'dot', onClick: noop},
    ]);
  });

  it('anything else is hosted as a view; ids fall back to the key, then the place', () => {
    const avatar = <Text key="me">Me</Text>;
    const {items, views} = readHeaderContent(
      [
        avatar,
        <IconButton key="k" icon="share" label="Share" onClick={noop} />,
        <IconButton icon="compose" label="Edit" onClick={noop} />,
      ],
      'start',
    );
    expect(views).toHaveLength(1);
    expect(items.map(item => item.id)).toEqual(['k', 'start-2']);
  });
});

describe('resolveHeaderProps', () => {
  it('variant standard with titleDisplayMode; the deprecated large/inline spellings read as before', () => {
    // A content header's title is inline unless it asks for the large title; the deprecated header keeps large.
    expect(resolveHeaderProps({title: 'A'}).variant).toBe('inline');
    expect(
      resolveHeaderProps({title: 'A', titleDisplayMode: 'large'}).variant,
    ).toBe('large');
    expect(resolveHeaderProps({title: 'A', trailing: []}).variant).toBe(
      'large',
    );
    expect(resolveHeaderProps({title: 'A', placement: 'screen'}).variant).toBe(
      'large',
    );
    // DropdownMenu rows as the title menu and onHeightChange are the current API: inline by default.
    expect(
      resolveHeaderProps({
        title: 'A',
        titleMenu: [{label: 'Home'}, {type: 'divider'}, {label: 'Work'}],
      }).variant,
    ).toBe('inline');
    expect(
      resolveHeaderProps({title: 'A', onHeightChange: () => undefined}).variant,
    ).toBe('inline');
    expect(
      resolveHeaderProps({
        title: 'A',
        variant: 'standard',
        titleDisplayMode: 'inline',
      }).variant,
    ).toBe('inline');
    expect(resolveHeaderProps({title: 'A', variant: 'inline'}).variant).toBe(
      'inline',
    );
    expect(
      resolveHeaderProps({
        title: 'A',
        variant: 'floating',
        startContent: <Text>Mark</Text>,
      }).mark,
    ).toBeDefined();
  });

  it('the item-data props pass through unchanged (the deprecated header is the same header)', () => {
    const trailing: BarButtonItem[] = [
      {id: 'x', icon: 'share', label: 'Share', onClick: noop},
    ];
    const search = {placeholder: 'Search', onPress: noop};
    const resolved = resolveHeaderProps({
      title: 'A',
      variant: 'large',
      trailing,
      search,
      titleMenu: [{label: 'Home'}],
      titleMenuTitle: 'Places',
    });
    expect(resolved).toEqual({
      title: 'A',
      variant: 'large',
      trailing,
      search,
      titleMenu: [{label: 'Home'}],
      titleMenuTitle: 'Places',
    });
  });

  it('the search slot reads its field element (label, placeholder, value, onChange, onEnter, focus, blur)', () => {
    const onChange = jest.fn();
    const onEnter = jest.fn();
    const resolved = resolveHeaderProps({
      title: 'A',
      search: (
        <TextInput
          label="Search mail"
          placeholder="Search"
          value="q"
          onChange={onChange}
          onEnter={onEnter}
        />
      ),
    });
    expect(resolved.search).toEqual({
      placeholder: 'Search',
      accessibilityLabel: 'Search mail',
      value: 'q',
      onChange,
      onSubmit: onEnter,
    });
    expect(
      resolveHeaderProps({
        title: 'A',
        search: <TextInput label="Search" value="" onChange={onChange} />,
      }).search?.placeholder,
    ).toBe('Search');
  });

  it('titleMenu {options, value, onChange}: single-choice rows, the chosen one checked, a choice calls onChange', () => {
    const onChange = jest.fn();
    const menu = titleMenuOf({
      options: [
        {value: 'home', label: 'Home'},
        {value: 'work', label: 'Work', icon: 'inbox'},
      ],
      value: 'work',
      onChange,
      title: 'Places',
    });
    expect(menu?.title).toBe('Places');
    expect(
      menu?.rows.map(row => [row.id, row.label, row.isChecked, row.selection]),
    ).toEqual([
      ['home', 'Home', false, 'single'],
      ['work', 'Work', true, 'single'],
    ]);
    menu?.rows[0]?.onClick?.();
    expect(onChange).toHaveBeenCalledWith('home');
  });

  it('collapseWith: a chrome scroll source, or an offset', () => {
    const source = createChromeScroll();
    expect(
      resolveHeaderProps({title: 'A', collapseWith: source}).scrollSource,
    ).toBe(source);
    expect(
      resolveHeaderProps({title: 'A', collapseWith: source.scrollY}).scrollY,
    ).toBe(source.scrollY);
  });
});

describe('becomesScreenBar', () => {
  it('a header written with the content props becomes its stack screen bar; one that uses item data or names its place draws in place', () => {
    expect(
      becomesScreenBar({
        title: 'A',
        endContent: <IconButton icon="share" label="Share" onClick={noop} />,
      }),
    ).toBe(true);
    expect(becomesScreenBar({title: 'A', variant: 'floating'})).toBe(true);
    expect(becomesScreenBar({title: 'A', trailing: []})).toBe(false);
    expect(becomesScreenBar({title: 'A', variant: 'large'})).toBe(false);
    expect(becomesScreenBar({title: 'A', placement: 'inline'})).toBe(false);
    expect(
      becomesScreenBar({
        title: 'A',
        search: {placeholder: 'Search', onPress: noop},
      }),
    ).toBe(false);
    expect(
      becomesScreenBar({title: 'A', collapseWith: createChromeScroll()}),
    ).toBe(false);
    expect(becomesScreenBar({title: 'A', placement: 'inline'})).toBe(false);
    // The current API: onHeightChange and DropdownMenu rows as the title menu keep a header the screen's bar.
    expect(becomesScreenBar({title: 'A', onHeightChange: noop})).toBe(true);
    expect(
      becomesScreenBar({
        title: 'A',
        titleMenu: [{label: 'Home'}, {type: 'divider'}, {label: 'Work'}],
      }),
    ).toBe(true);
  });
});

function renderTree(element: React.ReactElement) {
  const source = createChromeScroll();
  return renderWithTheme(
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <ChromeScrollProvider source={source}>{element}</ChromeScrollProvider>
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
}

describe('the content header draws the item-data header', () => {
  const sortOptions = [{label: 'Name'}, {label: 'Date'}];
  const cases: Array<
    [string, Partial<AppHeaderProps>, Partial<AppHeaderProps>]
  > = [
    [
      'trailing buttons and a menu',
      {
        trailing: [
          {id: 'select', icon: 'checkDouble', label: 'Select', onClick: select},
          {
            id: 'sort',
            type: 'menu',
            icon: 'arrowsUpDown',
            label: 'Sort',
            menu: sortOptions,
          },
        ],
      },
      {
        endContent: [
          <IconButton
            key="select"
            icon="checkDouble"
            label="Select"
            onClick={select}
          />,
          <DropdownMenu
            key="sort"
            items={sortOptions}
            renderTrigger={trigger => (
              <IconButton
                icon="arrowsUpDown"
                label="Sort"
                onClick={trigger.onClick}
              />
            )}
          />,
        ],
      },
    ],
    [
      'leading words and a badge',
      {
        leading: [{id: 'edit', label: 'Edit', onClick: share}],
        trailing: [
          {
            id: 'inbox',
            icon: 'inbox',
            label: 'Inbox',
            badge: 2,
            onClick: share,
          },
        ],
      },
      {
        startContent: <Button id="edit" label="Edit" onClick={share} />,
        endContent: (
          <IconButton
            id="inbox"
            icon="inbox"
            label="Inbox"
            count={2}
            onClick={share}
          />
        ),
      },
    ],
    [
      'a dot badge',
      {
        trailing: [
          {
            id: 'activity',
            icon: 'bell',
            label: 'Activity',
            badge: 'dot',
            onClick: share,
          },
        ],
      },
      {
        endContent: (
          <Badge isDot>
            <IconButton
              id="activity"
              icon="bell"
              label="Activity"
              onClick={share}
            />
          </Badge>
        ),
      },
    ],
    [
      'a dot badge with its words, beside a menu with a dot',
      {
        trailing: [
          {
            id: 'activity',
            icon: 'bell',
            label: 'Activity',
            badge: 'dot',
            badgeLabel: 'Unread',
            onClick: share,
          },
          {
            id: 'sort',
            type: 'menu',
            icon: 'arrowsUpDown',
            label: 'Sort',
            badge: 'dot',
            menu: sortOptions,
          },
        ],
      },
      {
        endContent: [
          <Badge key="activity" isDot badgeLabel="Unread">
            <IconButton icon="bell" label="Activity" onClick={share} />
          </Badge>,
          <DropdownMenu
            key="sort"
            items={sortOptions}
            renderTrigger={trigger => (
              <Badge isDot>
                <IconButton
                  icon="arrowsUpDown"
                  label="Sort"
                  onClick={trigger.onClick}
                />
              </Badge>
            )}
          />,
        ],
      },
    ],
    [
      'a dot badge in a large title header',
      {
        variant: 'large',
        trailing: [
          {
            id: 'activity',
            icon: 'bell',
            label: 'Activity',
            badge: 'dot',
            onClick: share,
          },
        ],
      },
      {
        titleDisplayMode: 'large',
        endContent: (
          <Badge isDot>
            <IconButton
              id="activity"
              icon="bell"
              label="Activity"
              onClick={share}
            />
          </Badge>
        ),
      },
    ],
    [
      'inline title',
      {variant: 'inline'},
      {variant: 'standard', titleDisplayMode: 'inline'},
    ],
    [
      'search field',
      {search: {placeholder: 'Search', value: '', onChange: noop}},
      {search: <TextInput label="Search" value="" onChange={noop} />},
    ],
  ];
  it.each(cases)('%s', (_name, old, next) => {
    const before = renderTree(
      <AppHeader id="h" title="Library" placement="screen" {...old} />,
    ).toJSON();
    const after = renderTree(
      <AppHeader id="h" title="Library" placement="screen" {...next} />,
    ).toJSON();
    expect(JSON.stringify(after)).toEqual(JSON.stringify(before));
  });

  // The content props draw the floating header's newer motion (its layout differs from the item-data header's), so the
  // badges themselves are compared: the same dot, words and corner on both buttons.
  it('floating: a dot badge on a top-row button or a control draws the item-data dot', () => {
    const before = renderTree(
      <AppHeader
        id="h"
        title="Library"
        variant="floating"
        trailing={[
          {
            id: 'settings',
            icon: 'compose',
            label: 'Compose',
            badge: 'dot',
            onClick: share,
          },
        ]}
        controls={[
          {
            id: 'more',
            icon: 'moreHorizontal',
            label: 'More',
            badge: 'dot',
            badgeLabel: 'Unread',
            onClick: share,
          },
        ]}
      />,
    ).toJSON();
    const after = renderTree(
      <AppHeader
        id="h"
        title="Library"
        variant="floating"
        endContent={
          <Badge isDot>
            <IconButton
              id="settings"
              icon="compose"
              label="Compose"
              onClick={share}
            />
          </Badge>
        }
        controls={
          <Badge isDot badgeLabel="Unread">
            <IconButton
              id="more"
              icon="moreHorizontal"
              label="More"
              onClick={share}
            />
          </Badge>
        }
      />,
    ).toJSON();
    const badges = (json: unknown): string[] => {
      const out: string[] = [];
      const walk = (node: unknown) => {
        if (node === null || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach(walk);
          return;
        }
        const n = node as {
          props?: {
            accessibilityRole?: string;
            accessibilityLabel?: string;
            accessibilityValue?: unknown;
          };
          children?: unknown;
        };
        if (
          n.props?.accessibilityRole === 'text' &&
          (n.props.accessibilityLabel === 'New' ||
            n.props.accessibilityLabel === 'Unread')
        )
          out.push(JSON.stringify(n));
        if (n.props?.accessibilityRole === 'button')
          out.push(
            JSON.stringify({
              label: n.props.accessibilityLabel,
              value: n.props.accessibilityValue,
            }),
          );
        walk(n.children);
      };
      walk(json);
      return out.sort();
    };
    expect(badges(after).length).toBeGreaterThan(0);
    expect(badges(after)).toEqual(badges(before));
  });

  it('a hosted view sits after the items; an app component rendering an IconButton draws the bar look', () => {
    function Avatar(): React.JSX.Element {
      return (
        <IconButton id="me" icon="person" label="Account" onClick={share} />
      );
    }
    const tree = renderTree(
      <AppHeader
        id="h"
        title="Library"
        placement="screen"
        endContent={[
          <IconButton key="a" icon="share" label="Share" onClick={noop} />,
          <Avatar key="me" />,
        ]}
      />,
    );
    // The app's own IconButton inside the bar is a bar button (its id is the press target's), and it presses.
    press(findByTestID(tree.root, 'me'));
    expect(share).toHaveBeenCalled();
    const outside = renderTree(<Avatar />);
    const barLooks = renderTree(
      <AppHeader
        id="h2"
        title="Library"
        placement="screen"
        trailing={[
          {id: 'me', icon: 'person', label: 'Account', onClick: share},
        ]}
      />,
    );
    // Outside the bar it is the plain IconButton (a different tree from the bar button).
    expect(JSON.stringify(outside.toJSON())).not.toEqual(
      JSON.stringify(barLooks.toJSON()),
    );
  });
});
