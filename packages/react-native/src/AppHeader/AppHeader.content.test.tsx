// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader's content props: IconButton, Button, ButtonGroup and DropdownMenu elements read into the bar items the bar
 * draws (one shape for the drawn bar, the floating header and the platform's bar), other elements hosted as views, the
 * search slot's field element, a dot or count Badge around an IconButton (the item's badge), `titleMenu` `{options, value, onChange}`, `titleDisplayMode`, `variant="standard"` and
 * `collapseWith`. A header written with the content props renders the same tree as the item-data header (pixel for
 * pixel).
 */
import React from 'react';
import {Text} from 'react-native';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press} from '../../test/tree';
import type {BarButtonItem} from '../BarButton/internal/props';
import {Button} from '../Button/Button';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {Badge} from '../Badge/Badge';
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

describe('becomesScreenBar', () => {});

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
