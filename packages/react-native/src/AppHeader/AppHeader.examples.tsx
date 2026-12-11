// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Animated, StyleSheet, View} from 'react-native';
import {Avatar} from '../Avatar/Avatar';
import {Badge} from '../Badge/Badge';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {Button} from '../Button/Button';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import type {DropdownMenuOption} from '../DropdownMenu/DropdownMenu.contract';
import {IconButton} from '../IconButton/IconButton';
import {defineExamples} from '../examples/defineExamples';
import {Icon} from '../Icon/Icon';
import {Item} from '../Item/Item';
import {useAstryx} from '../theme/useAstryx';
import {defineChrome} from '../platform/chromeConfig';
import {
  ChromeScrollProvider,
  useChromeScroll,
  useChromeScrollSource,
} from '../platform/chromeScroll';
import {SearchInput} from '../SearchInput/SearchInput';
import {TabBar} from '../TabBar/TabBar';
import {TextInput} from '../TextInput/TextInput';
import {AppHeader, type AppHeaderProps} from './AppHeader';

const noop = () => undefined;
const PLACES: DropdownMenuOption[] = [
  {label: 'All files'},
  {label: 'Recently viewed'},
  {label: 'Shared with me'},
];
const SORT: DropdownMenuOption[] = [
  {label: 'Sort by name'},
  {label: 'Sort by date'},
];
// The bar's buttons are the app's own IconButton and DropdownMenu: the header draws them in the bar's look.
const END = [
  <IconButton key="select" icon="checkDouble" label="Select" onClick={noop} />,
  <DropdownMenu
    key="more"
    items={SORT}
    renderTrigger={trigger => (
      <IconButton
        icon="moreHorizontal"
        label="More"
        onClick={trigger.onClick}
      />
    )}
  />,
];
const BACK = (
  <IconButton id="back" icon="chevronLeft" label="Back" onClick={noop} />
);
const SEARCH = <TextInput label="Search files" value="" onChange={noop} />;
const ROWS = Array.from({length: 24}, (_, index) => `File ${index + 1}`);
// The motion studies' parts (the content props): an inbox's compose, a group, words, the buttons beside the field.
const COMPOSE = (
  <IconButton id="compose" icon="compose" label="New" onClick={noop} />
);
const GROUP = (
  <ButtonGroup label="Actions">
    <IconButton id="plus" icon="plus" label="Add" onClick={noop} />
    <IconButton id="more" icon="moreHorizontal" label="More" onClick={noop} />
  </ButtonGroup>
);
const EDIT = <Button id="edit" label="Edit" onClick={noop} />;
const BESIDE = (
  <>
    <IconButton id="filter" icon="funnel" label="Filter" onClick={noop} />
    <IconButton id="view" icon="grid" label="View" onClick={noop} />
  </>
);
const MARK = <Avatar name="Astryx" size={32} />;
const FIELD = <SearchInput label="Search" value="" onChange={noop} />;
const styles = StyleSheet.create({
  stage: {height: 560, width: '100%', alignSelf: 'stretch', overflow: 'hidden'},
});

/**
 * A screen with no router: one chrome scroll source, provided to the list (which feeds it) and the header and tab bar
 * (which read it). `offset` starts it scrolled. The example owns its list, so the source is its own
 * (useChromeScrollSource), never a host page's ChromeScrollProvider around it. Its list sits inside a host page's own
 * vertical scroller, so it opts into Android nested scrolling (`nestedScrollEnabled`) or a drag on it moves the page.
 */
function Screen({
  offset = 0,
  withTabBar = false,
  hasSearch = true,
  page = false,
  ...props
}: Partial<AppHeaderProps> & {
  offset?: number;
  withTabBar?: boolean;
  hasSearch?: boolean;
  page?: boolean;
}): React.JSX.Element {
  const {source: scroll} = useChromeScrollSource();
  // `page`: the list sits on the page colour, as a screen's does (the stage's card is the surface colour), so the header's
  // own page-coloured rest and its scrolled fill read as they do on a screen.
  const pageColor = useAstryx().tokens.color.backgroundBody;
  const [clear, setClear] = React.useState(0);
  // The search is a working field: typed text shows in it (Cancel, or Back on Android, ends the search).
  const [query, setQuery] = React.useState('');
  const [tab, setTab] = React.useState('library');
  React.useEffect(() => scroll.scrollY.setValue(offset), [scroll, offset]);
  return (
    <ChromeScrollProvider source={scroll}>
      <View style={[styles.stage, page ? {backgroundColor: pageColor} : null]}>
        <Animated.ScrollView
          {...scroll.scrollProps}
          nestedScrollEnabled
          contentOffset={{x: 0, y: offset}}
          contentContainerStyle={{paddingTop: clear}}>
          {ROWS.map(row => (
            <Item
              key={row}
              label={row}
              description="Edited today"
              startContent={<Icon icon="fileText" />}
            />
          ))}
        </Animated.ScrollView>
        <AppHeader
          id="header"
          title="Library"
          titleDisplayMode="large"
          endContent={END}
          {...(hasSearch
            ? {
                search: (
                  <SearchInput
                    label="Search files"
                    placeholder="Search files"
                    value={query}
                    onChange={setQuery}
                  />
                ),
              }
            : null)}
          {...props}
          onHeightChange={setClear}
        />
        {withTabBar ? (
          <TabBar
            id="tabs"
            label="Tabs"
            items={[
              {key: 'library', label: 'Library', icon: 'grid'},
              {key: 'activity', label: 'Activity', icon: 'bell'},
            ]}
            selectedKey={tab}
            onSelect={setTab}
            minimize="onScrollDown"
          />
        ) : null}
      </View>
    </ChromeScrollProvider>
  );
}

/** A title menu with a value: the chosen place is checked and names nothing else. */
function PlaceMenuScreen(props: Partial<AppHeaderProps>): React.JSX.Element {
  const [place, setPlace] = React.useState('all');
  const options = [
    {value: 'all', label: 'All files'},
    {value: 'recent', label: 'Recently viewed'},
    {value: 'shared', label: 'Shared with me'},
  ];
  return (
    <Screen
      {...props}
      titleMenu={{options, value: place, onChange: setPlace}}
    />
  );
}

/** Floating, the search field edited in place: the app's SearchInput in the controls row (Cancel while editing). */
function FloatingSearchScreen(
  props: Partial<AppHeaderProps>,
): React.JSX.Element {
  const [query, setQuery] = React.useState('');
  return (
    <Screen
      {...props}
      variant="floating"
      titleMenu={PLACES}
      searchEndContent={
        <IconButton id="filter" icon="funnel" label="Filter" onClick={noop} />
      }
      search={
        <SearchInput label="Search files" value={query} onChange={setQuery} />
      }
    />
  );
}

const CHROME = defineChrome({
  render: 'drawn',
  header: {variant: 'large', search: {placeholder: 'Search files'}},
});

/** A stack navigator's `header` render-prop arguments, held here (a story's stage has no navigator); its route's list feeds the header. */
function NavigatorDemo(): React.JSX.Element {
  const scroll = useChromeScroll({key: 'detail-route'});
  const [clear, setClear] = React.useState(0);
  return (
    <View style={styles.stage}>
      <Animated.ScrollView
        {...scroll.scrollProps}
        nestedScrollEnabled
        contentContainerStyle={{paddingTop: clear}}>
        {ROWS.map(row => (
          <Item
            key={row}
            label={row}
            description="Edited today"
            startContent={<Icon icon="fileText" />}
          />
        ))}
      </Animated.ScrollView>
      <AppHeader.ForNavigation
        id="header-navigator"
        navigation={{goBack: noop}}
        route={{key: 'detail-route', name: 'Detail'}}
        options={{
          title: 'Q3 Planning',
          astryxHeader: {
            endContent: END,
            search: {placeholder: 'Search files', onPress: noop},
          },
        }}
        back={{title: 'Library'}}
        chrome={CHROME}
        onHeightChange={setClear}
      />
    </View>
  );
}

export const examples = defineExamples<AppHeaderProps>({
  name: 'AppHeader',
  catalog: 'library-addition',
  status: 'mobile-only',
  gaps: [
    {
      kind: 'platform',
      text: 'Core has no screen header; the contract is this library’s own, in core TopNav’s words. Its floating variant (`variant="floating"`) is the header with nothing behind it.',
    },
    {
      kind: 'platform',
      text: 'The header does not own navigation: Back and every item are the app’s (in a stack navigator’s `header`, AppHeader.ForNavigation adds Back).',
    },
    {
      kind: 'platform',
      text: 'iOS: drawn with the chrome glass; it is not UINavigationBar. The scroll edge is the platform’s only where the engine has its scroll-edge view; drawn, a page-colour band fades in (no blur).',
    },
    {
      kind: 'platform',
      text: 'With the content props the search field keeps its capsule and the buttons that take its place materialize in the bar (timed); the deprecated search description’s capsule reshapes into a circle only where the engine has its glass view (elsewhere it fades). Either rises with the large title by moving.',
    },
    {
      kind: 'missing',
      text: 'Android: Material 3’s top app bar, drawn: the container colour changes on scroll and the large variant collapses; no medium variant.',
    },
    {
      kind: 'platform',
      text: 'Large text sizes: the large title and search rows grow to their content and the large title wraps to two lines; a title menu’s large trigger stays one line (it truncates); the bar row keeps its height, and on iOS its title keeps its size (UINavigationBar’s; it and the controls show the large content viewer).',
    },
    {
      kind: 'missing',
      text: 'iOS narrow bars: the title stays centred while it fits with the gap on both sides, else moves off centre only as far as needed (the items never move) and truncates only with no room left (UINavigationBar’s); items alone wider than the bar overflow it. A title menu’s trigger is counted as its words plus a fixed chevron allowance (its padding, gap and the small chevron at the default size), not measured: an error there takes half of it from the gap beside the title.',
    },
    {
      kind: 'missing',
      text: 'iOS bar subtitle: it keeps its size too but has no large content viewer of its own (the title’s viewer shows the title only).',
    },
    {
      kind: 'platform',
      text: 'Default size: a large title with a subtitle grows its row to fit (it overflowed the 52 dp row before); Android’s search row holds Material’s 56 dp search bar: 72 dp with the content props (8 dp above and below), 64 dp with the deprecated search description.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Large title, search and bar buttons',
      props: {},
      source: [
        '<AppHeader',
        '  title="Library"',
        '  titleDisplayMode="large"',
        '  endContent={<>',
        '    <IconButton icon="checkDouble" label="Select" onClick={select} />',
        '    <DropdownMenu items={sortOptions} renderTrigger={trigger => <IconButton icon="moreHorizontal" label="More" onClick={trigger.onClick} />} />',
        '  </>}',
        '  search={<SearchInput label="Search files" placeholder="Search files" value={query} onChange={setQuery} />}',
        '/>',
      ].join('\n'),
      render: props => <Screen {...props} />,
    },
    {
      id: 'search-end-content',
      title:
        'Buttons beside the search field (they join the bar’s glass when it collapses)',
      props: {},
      source: [
        '<AppHeader',
        '  title="Inbox"',
        '  titleDisplayMode="large"',
        '  endContent={<IconButton icon="compose" label="New" onClick={compose} />}',
        '  search={<SearchInput label="Search" value={query} onChange={setQuery} />}',
        '  searchEndContent={<>',
        '    <IconButton icon="funnel" label="Filter" onClick={filter} />',
        '    <IconButton icon="grid" label="View" onClick={view} />',
        '  </>}',
        '  onCollapsedChange={setCollapsed}',
        '/>',
      ].join('\n'),
      render: props => (
        <Screen
          {...props}
          title="Inbox"
          endContent={
            <IconButton
              id="compose"
              icon="compose"
              label="New"
              onClick={noop}
            />
          }
          search={<SearchInput label="Search" value="" onChange={noop} />}
          searchEndContent={
            <>
              <IconButton
                id="filter"
                icon="funnel"
                label="Filter"
                onClick={noop}
              />
              <IconButton id="view" icon="grid" label="View" onClick={noop} />
            </>
          }
        />
      ),
    },
    {
      id: 'no-router',
      title:
        'With no router: one scroll source for the list, the header and the tab bar',
      props: {},
      source: [
        'const scroll = useChromeScroll();',
        '<ChromeScrollProvider source={scroll}>',
        '  <Animated.FlatList {...scroll.scrollProps} contentContainerStyle={{paddingTop: clear}} … />',
        '  <AppHeader title="Library" titleDisplayMode="large" endContent={buttons} collapseWith={scroll} onHeightChange={setClear} />',
        '  <TabBar label="Tabs" items={tabs} selectedKey={tab} onSelect={setTab} minimize="onScrollDown" />',
        '</ChromeScrollProvider>',
      ].join('\n'),
      render: props => <Screen {...props} withTabBar />,
    },
    {
      id: 'for-navigation',
      title: 'In a stack screen: the header is the screen’s bar, with Back',
      props: {},
      source: [
        '// Inside a stack screen the AppHeader is that screen\'s bar: the platform\'s under render="system", the drawn one',
        "// otherwise. Back comes first, named by the previous screen's AppHeader title.",
        'function Detail() {',
        '  return (',
        '    <>',
        '      <AppHeader title="Q3 Planning" endContent={<IconButton icon="share" label="Share" onClick={share} />} />',
        '      <ScreenScroll>…</ScreenScroll>',
        '    </>',
        '  );',
        '}',
      ].join('\n'),
      render: () => <NavigatorDemo />,
    },
    {
      id: 'inline',
      title: 'Inline, with Back and a hard edge',
      props: {},
      source:
        '<AppHeader titleDisplayMode="inline" title="Q3 Planning" startContent={<IconButton icon="chevronLeft" label="Back" onClick={goBack} />} endContent={buttons} scrollEdge="hard" />',
      render: props => (
        <Screen
          {...props}
          titleDisplayMode="inline"
          title="Q3 Planning"
          startContent={BACK}
          scrollEdge="hard"
          hasSearch={false}
        />
      ),
    },
    {
      id: 'floating',
      title: 'Floating (the reference app’s header)',
      props: {},
      source:
        '<AppHeader variant="floating" title="Library" titleMenu={places} endContent={buttons} searchEndContent={<IconButton icon="funnel" label="Filter" onClick={filter} />} search={<SearchInput label="Search files" placeholder="Search files" value={query} onChange={setQuery} />} />',
      render: props => (
        <Screen
          {...props}
          variant="floating"
          titleMenu={PLACES}
          searchEndContent={
            <IconButton
              id="filter"
              icon="funnel"
              label="Filter"
              onClick={noop}
            />
          }
        />
      ),
    },
  ],
  stories: [
    {
      id: 'collapsed',
      label: 'Collapsed (scrolled)',
      render: props => <Screen {...props} offset={400} />,
    },
    // The motion, at the offsets that show each part (the content props: the field keeps its capsule; its buttons and
    // the search button join the bar's glass at the crossing).
    {
      id: 'motion-rest',
      label: 'Search row at rest',
      render: props => (
        <Screen
          {...props}
          page
          title="Inbox"
          endContent={COMPOSE}
          search={FIELD}
        />
      ),
    },
    {
      id: 'motion-title-in-bar',
      label: 'Title in the bar, the field whole under it (52)',
      render: props => (
        <Screen
          {...props}
          page
          title="Inbox"
          endContent={COMPOSE}
          search={FIELD}
          offset={52}
        />
      ),
    },
    {
      id: 'motion-field-fading',
      label: 'The field fading, search already in the capsule (80)',
      render: props => (
        <Screen
          {...props}
          page
          title="Inbox"
          endContent={COMPOSE}
          search={FIELD}
          offset={80}
        />
      ),
    },
    {
      id: 'motion-collapsed',
      label: 'Collapsed: search and compose in one capsule (180)',
      render: props => (
        <Screen
          {...props}
          page
          title="Inbox"
          endContent={COMPOSE}
          search={FIELD}
          offset={180}
        />
      ),
    },
    {
      id: 'motion-collapsed-full',
      label:
        'Collapsed with a subtitle, a title menu, a mark, a group and buttons beside the field (180)',
      render: props => (
        <Screen
          {...props}
          page
          title="Inbox"
          subtitle="3 unread"
          titleMenu={PLACES}
          startContent={MARK}
          endContent={GROUP}
          search={FIELD}
          searchEndContent={BESIDE}
          offset={180}
        />
      ),
    },
    {
      id: 'motion-band-closing',
      label: 'The field half faded inside the full band (125)',
      render: props => (
        <Screen
          {...props}
          page
          title="Inbox"
          subtitle="3 unread"
          titleMenu={PLACES}
          startContent={MARK}
          endContent={GROUP}
          search={FIELD}
          searchEndContent={BESIDE}
          offset={125}
        />
      ),
    },
    {
      id: 'motion-collapsed-words',
      label: 'Collapsed beside a words button (180)',
      render: props => (
        <Screen
          {...props}
          page
          title="Inbox"
          endContent={EDIT}
          search={FIELD}
          searchEndContent={BESIDE}
          offset={180}
        />
      ),
    },
    {
      id: 'motion-floating-rest',
      label: 'Floating at rest',
      render: props => (
        <Screen
          {...props}
          page
          variant="floating"
          title="Library"
          titleMenu={PLACES}
          startContent={MARK}
          endContent={COMPOSE}
          search={FIELD}
          searchEndContent={BESIDE}
        />
      ),
    },
    {
      id: 'motion-floating-30',
      label: 'Floating at 30 %: the search button materializing',
      render: props => (
        <Screen
          {...props}
          page
          variant="floating"
          title="Library"
          titleMenu={PLACES}
          startContent={MARK}
          endContent={COMPOSE}
          search={FIELD}
          searchEndContent={BESIDE}
          offset={30}
        />
      ),
    },
    {
      id: 'motion-floating-merged',
      label: 'Floating collapsed: one capsule',
      render: props => (
        <Screen
          {...props}
          page
          variant="floating"
          title="Library"
          titleMenu={PLACES}
          startContent={MARK}
          endContent={COMPOSE}
          search={FIELD}
          searchEndContent={BESIDE}
          offset={100}
        />
      ),
    },
    {
      id: 'motion-floating-merged-group',
      label: 'Floating collapsed with a group: one capsule',
      render: props => (
        <Screen
          {...props}
          page
          variant="floating"
          title="Library"
          titleMenu={PLACES}
          startContent={MARK}
          endContent={GROUP}
          search={FIELD}
          searchEndContent={BESIDE}
          offset={100}
        />
      ),
    },
    {
      id: 'search-end-content-collapsed',
      label: 'Collapsed with buttons beside the field (one capsule in the bar)',
      render: props => (
        <Screen
          {...props}
          offset={400}
          search={SEARCH}
          searchEndContent={
            <IconButton
              id="filter"
              icon="funnel"
              label="Filter"
              onClick={noop}
            />
          }
        />
      ),
    },
    {
      id: 'title-menu',
      label: 'A title menu',
      render: props => (
        <Screen
          {...props}
          titleMenu={PLACES}
          titleAccessibilityLabel="Library, places"
        />
      ),
    },
    {
      id: 'subtitle',
      label: 'A subtitle',
      render: props => <Screen {...props} subtitle="24 files" />,
    },
    {
      id: 'no-edge',
      label: 'No scroll edge',
      render: props => <Screen {...props} scrollEdge="none" />,
    },
    {
      id: 'search-field',
      label: 'A search field (Cancel while editing)',
      render: props => <Screen {...props} hasSearch={false} search={SEARCH} />,
    },
    {
      id: 'choose-place',
      label: 'A title menu with a value',
      render: props => <PlaceMenuScreen {...props} />,
    },
    {
      id: 'floating-search-field',
      label: 'Floating, the search field edited in place',
      render: props => <FloatingSearchScreen {...props} />,
    },
    {
      id: 'words',
      label: 'A button with words',
      render: props => (
        <Screen
          {...props}
          startContent={<Button id="edit" label="Edit" onClick={noop} />}
        />
      ),
    },
    {
      id: 'long-title',
      label: 'Long title',
      render: props => (
        <Screen
          {...props}
          title="Everything shared with the planning committee"
        />
      ),
    },
    {
      id: 'dot-badge',
      label: 'A dot badge on a button',
      render: props => (
        <Screen
          {...props}
          endContent={
            <Badge isDot badgeLabel="Unread">
              <IconButton
                id="activity"
                icon="bell"
                label="Activity"
                onClick={noop}
              />
            </Badge>
          }
        />
      ),
    },
  ],
});
