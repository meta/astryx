// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Marketplace: the native large title (inline on iOS at accessibility text sizes, where the large one cut the word) with the native header search bar (rulebook R34: results filter as the person
 * types), the library's filter TokenGroup of categories (one at a time, scrolling), then the listings in a two-column
 * virtualized grid (React Native's FlatList — the library's Grid is not virtualized, G25). Each cell is a library
 * ClickableCard (transparent, no padding: square procedural art, price, title, place) inside the library's
 * ContextMenu: a touch-and-hold lifts the cell as the system preview with Save, Share… and Hide Listing (R10; the same
 * actions are on the listing's page, R11).
 *
 * A listing (pushed) shows its photos in the library's Pager with PageDots, under the library's InlineSheet — an
 * in-screen detent sheet (peek: title, price and the actions; half; full). The actions — Message Seller, Save (an
 * IconButton toggle with the library's filled bookmark) and a More menu with the cell's actions — sit in the sheet's
 * pinned header, so the lowest stop (which the sheet grows to show the whole header) shows every button above the tab
 * bar at every text size, and the sheet opens there with nothing hidden. At large text Message Seller takes its own
 * row and Save and More the row below, so its words are never squeezed beside the grown icon buttons. In the body the
 * buttons were below the peek, and the listing opened with them under the tab bar until the sheet was dragged up.
 * The body holds the place, the condition, the description and the seller. The exit nub does not move for the
 * sheet (the host alone places it). M4: the sheet itself rests on the tab bar and pads its content with
 * the page gutter (it was under the bar, text on the edge); its body is the sheet's own scroll view (no nested one).
 */
import React, {useMemo, useState} from 'react';
import {FlatList, View} from 'react-native';
import {
  Avatar,
  Button,
  Token,
  TokenGroup,
  ClickableCard,
  ContextMenu,
  Divider,
  Heading,
  IconButton,
  Item,
  MetadataList,
  MetadataListItem,
  MoreMenu,
  Text,
  Timestamp,
  useAstryx,
} from '@astryxdesign/react-native';
import {PageDots, Pager} from '../../../shared/Pager';
import {InlineSheet} from '../../../../local-components/InlineSheet';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {RichText} from '../../../../local-components/RichText';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {
  useScreenReaderEnabled,
  useStackAtLargeText,
} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {ago, listing, LISTING_CATEGORIES, LISTINGS, person} from '../data';
import type {Listing, ListingCategory} from '../data';
import {useSocialNav} from '../routes';
import type {SocialStackParams} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {conditionLabel, formatPrice, useScreenStyles} from '../styles';
import {
  ScreenView,
  StackHeaderSearch,
  searchBarOptions,
  stackHeaderOptions,
  useScreenContentStyle,
  useScreenScrollProps,
} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';
import {
  titleDisplayOptions,
  useLargeTextTitleDisplayMode,
} from '../../../shared/largeTextTitle';

export const CATEGORY_LABELS: Readonly<Record<ListingCategory, string>> = {
  home: STRINGS.categoryHome,
  electronics: STRINGS.categoryElectronics,
  bikes: STRINGS.categoryBikes,
  plants: STRINGS.categoryPlants,
  books: STRINGS.categoryBooks,
  clothing: STRINGS.categoryClothing,
};

/** The listings for a category and a query (pure; exported for tests). */
export function filterListings(
  category: ListingCategory | 'all',
  query: string,
  hidden: Readonly<Record<string, boolean>> = {},
): Listing[] {
  const q = query.trim().toLowerCase();
  return LISTINGS.filter(
    item =>
      !hidden[item.id] &&
      (category === 'all' || item.category === category) &&
      (!q ||
        item.title.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q)),
  );
}

/** The listing sheet's stops: peek (the header — title, price and the actions — grown by the sheet to fit), half, full. */
export const LISTING_SNAP_POINTS: number[] = [0.18, 0.5];

const useMarketStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    // The grid and its category chips on the 16 pt/dp page gutter, the titles' edge.
    grid: {paddingHorizontal: space.s4, paddingBottom: space.s4},
    row: {gap: space.s3},
    cell: {flex: 1, paddingBottom: space.s4},
    cellWords: {paddingTop: space.s1_5, gap: space.s0_5},
    listing: {flex: 1, backgroundColor: color.backgroundBody},
    sheetHeader: {gap: space.s0_5, paddingBottom: space.s3},
    // The actions under the price, inside the pinned header: the peek shows them.
    headerActions: {marginTop: space.s2},
    sheetBody: {gap: space.s4, paddingBottom: space.s6},
    actions: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    stackedActions: {gap: space.s2},
    message: {flex: 1},
    dots: {alignItems: 'center', paddingTop: space.s2},
  };
});

/** A listing's actions (the cell's context menu and the listing page's More menu, R11). `onHidden` runs after Hide. */
function useListingMenu(
  onHidden?: () => void,
): (item: Listing) => ContextMenuOption[] {
  const notify = useNotify();
  const {state, dispatch} = useSocialStore();
  return (item: Listing) => [
    {
      label: state.savedListings[item.id]
        ? STRINGS.listingUnsave
        : STRINGS.listingSave,
      icon: state.savedListings[item.id] ? 'bookmarkFill' : 'bookmark',
      onClick: () => dispatch({type: 'toggleSaveListing', listingId: item.id}),
    },
    {
      label: STRINGS.listingShare,
      icon: 'share',
      onClick: () => notify(STRINGS.notInDemo),
    },
    {type: 'divider'},
    {
      label: STRINGS.listingHide,
      icon: 'eyeSlash',
      onClick: () => {
        dispatch({type: 'hideListing', listingId: item.id});
        notify(STRINGS.listingHidden);
        onHidden?.();
      },
    },
  ];
}

function ListingCell({item}: {item: Listing}): React.JSX.Element {
  const s = useMarketStyles();
  const nav = useSocialNav();
  const isScreenReader = useScreenReaderEnabled();
  const menuFor = useListingMenu();
  const price = formatPrice(item.price);
  return (
    <View style={s.cell}>
      <ContextMenu
        label={STRINGS.listingMenu}
        items={menuFor(item)}
        isDisabled={isScreenReader}
        id={`social-listing-${item.id}-menu`}>
        <ClickableCard
          label={formatMessage(STRINGS.listingCell, {
            title: item.title,
            price,
            city: item.city,
          })}
          onClick={() => nav.openListing(item.id)}
          variant="transparent"
          padding={0}
          id={`social-listing-${item.id}`}>
          <PlaceholderArt
            seed={String(item.photos[0])}
            ratio={1}
            radius="container"
          />
          <View style={s.cellWords}>
            <Text weight="semibold">{price}</Text>
            <Text maxLines={1}>{item.title}</Text>
            <Text type="supporting" color="secondary" maxLines={1}>
              {item.city}
            </Text>
          </View>
        </ClickableCard>
      </ContextMenu>
    </View>
  );
}

export function MarketplaceScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useScreenStyles();
  const m = useMarketStyles();
  const scroll = useScreenScrollProps();
  const gridStyle = useScreenContentStyle(m.grid);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ListingCategory | 'all'>('all');
  const {state} = useSocialStore();
  const items = useMemo(
    () => filterListings(category, query, state.hiddenListings),
    [category, query, state.hiddenListings],
  );
  // The title's display goes on the stack with the search, where the system bar reads it: inline on iOS at accessibility
  // text sizes (the large title cut "Marketplace" to "Marketp…" at AX5), large otherwise. The stacked search field sits
  // under the bar either way.
  const titleMode = useLargeTextTitleDisplayMode();
  const options = useMemo(
    () => ({
      ...stackHeaderOptions({
        search: (
          <StackHeaderSearch
            {...searchBarOptions(a, {
              placeholder: STRINGS.marketplaceSearch,
              // M4: Cancel, close and an empty blur end search and restore the full list.
              onQueryChange: setQuery,
            })}
          />
        ),
      }),
      ...titleDisplayOptions(titleMode),
    }),
    [a, titleMode],
  );
  return (
    <ScreenView options={options} testID="social-marketplace">
      <FlatList<Listing>
        {...scroll}
        style={s.screen}
        testID="social-marketplace-grid"
        data={items}
        numColumns={2}
        columnWrapperStyle={m.row}
        contentContainerStyle={gridStyle}
        keyExtractor={item => item.id}
        keyboardDismissMode="on-drag"
        ListHeaderComponent={
          <View style={s.chips}>
            <TokenGroup
              label={STRINGS.marketplaceCategories}
              type="single"
              value={[category]}
              onChange={value =>
                setCategory(
                  (value[0] as ListingCategory | 'all' | undefined) ?? 'all',
                )
              }
              layout="scroll"
              id="social-marketplace-categories">
              <Token label={STRINGS.categoryAll} value="all" variant="filter" />
              {LISTING_CATEGORIES.map(id => (
                <Token
                  key={id}
                  label={CATEGORY_LABELS[id]}
                  value={id}
                  variant="filter"
                />
              ))}
            </TokenGroup>
          </View>
        }
        ListEmptyComponent={
          <View style={s.section} testID="social-marketplace-empty">
            <Text weight="semibold">{STRINGS.noListings}</Text>
            <Text color="secondary">{STRINGS.noListingsBody}</Text>
          </View>
        }
        renderItem={({item}) => <ListingCell item={item} />}
      />
    </ScreenView>
  );
}

export function ListingScreen({
  navigation,
  route,
}: StackScreenProps<SocialStackParams, 'Listing'>): React.JSX.Element {
  const s = useMarketStyles();
  const nav = useSocialNav();
  const notify = useNotify();
  const {state, dispatch} = useSocialStore();
  const menuFor = useListingMenu(() => navigation.goBack());
  const item = listing(route.params.listingId) ?? LISTINGS[0]!;
  const seller = person(item.sellerId);
  const [page, setPage] = useState(1);
  const price = formatPrice(item.price);
  const isSaved = state.savedListings[item.id] === true;
  const isLargeText = useStackAtLargeText();
  const message = (
    <Button
      label={STRINGS.listingMessage}
      icon="send"
      variant="primary"
      width="fill"
      onClick={() =>
        notify(formatMessage(STRINGS.listingMessageSent, {name: seller.first}))
      }
      id="social-listing-message"
    />
  );
  const save = (
    <IconButton
      label={STRINGS.listingSaveToggle}
      icon="bookmark"
      pressedIcon="bookmarkFill"
      isPressed={isSaved}
      onPressedChange={() =>
        dispatch({type: 'toggleSaveListing', listingId: item.id})
      }
      variant="secondary"
      id="social-listing-save"
    />
  );
  const more = (
    <MoreMenu
      label={STRINGS.listingMenu}
      variant="secondary"
      items={menuFor(item)}
      id="social-listing-more"
    />
  );
  return (
    <View style={s.listing} testID="social-listing">
      <Pager
        page={page}
        onPageChange={setPage}
        label={formatMessage(STRINGS.listingPhotos, {title: item.title})}
        id="social-listing-pager">
        {item.photos.map((seed, index) => (
          <PlaceholderArt
            key={seed}
            seed={String(seed)}
            ratio={1}
            alt={formatMessage(STRINGS.postPhoto, {
              index: index + 1,
              count: item.photos.length,
              name: seller.name,
            })}
          />
        ))}
      </Pager>
      {item.photos.length > 1 ? (
        <View
          style={s.dots}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <PageDots
            size="sm"
            page={page}
            totalPages={item.photos.length}
            id="social-listing-dots"
          />
        </View>
      ) : null}
      <InlineSheet
        label={STRINGS.listingDetails}
        height="tall"
        snapPoints={LISTING_SNAP_POINTS}
        header={
          <View style={s.sheetHeader}>
            <Heading level={2} accessibilityLevel={1} maxLines={2}>
              {item.title}
            </Heading>
            <Text type="large" weight="semibold">
              {price}
            </Text>
            {isLargeText ? (
              // Large text (AX1 and up, Android 1.6 and up): Message Seller takes the row (its words never squeezed to
              // a letter per line beside the grown icon buttons), Save and More on the row below.
              <View style={[s.stackedActions, s.headerActions]}>
                {message}
                <View style={s.actions}>
                  {save}
                  {more}
                </View>
              </View>
            ) : (
              <View style={[s.actions, s.headerActions]}>
                <View style={s.message}>{message}</View>
                {save}
                {more}
              </View>
            )}
          </View>
        }
        id="social-listing-sheet">
        <View style={s.sheetBody}>
          <Text color="secondary">
            {formatMessage(STRINGS.listingPosted, {city: item.city})}
          </Text>
          <Timestamp
            value={ago(item.minutesAgo)}
            format="relative"
            hasTooltip={false}
            type="supporting"
            color="secondary"
          />
          <Divider />
          <MetadataList>
            <MetadataListItem label={STRINGS.listingCondition}>
              <Text>{conditionLabel(item.condition)}</Text>
            </MetadataListItem>
          </MetadataList>
          <View>
            <Text type="label" weight="semibold">
              {STRINGS.listingDescription}
            </Text>
            <RichText isSelectable>{item.description}</RichText>
          </View>
          <Divider />
          <Text type="label" weight="semibold">
            {STRINGS.listingSeller}
          </Text>
          <Item
            label={seller.name}
            description={formatMessage(STRINGS.listingSellerJoined, {
              count: seller.friends,
            })}
            startContent={
              <Avatar name={seller.name} size={48} tooltip={false} />
            }
            onClick={() => nav.openProfile(seller.id)}
            id="social-listing-seller"
          />
        </View>
      </InlineSheet>
    </View>
  );
}
