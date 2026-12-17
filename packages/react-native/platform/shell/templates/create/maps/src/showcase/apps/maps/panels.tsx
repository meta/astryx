// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The persistent sheet's panels. One sheet, its content replaced in place (HIG: one sheet at a time):
 * - Home: the search field (sticky header, the library SearchInput capsule) with your avatar, or Cancel while searching —
 *   focusing the field (a tap, a screen reader's activation, a hardware keyboard) raises the sheet through its onFocus; category
 *   chips (library TokenGroup, one scrolling row), Favorites and Recents; while typing, the matches stream in under the
 *   field. A place favourite's touch-and-hold opens a context menu (Directions, Call, Share) whose rows describe as data,
 *   so on iOS the system menu lifts the tile as its preview (rulebook R2, R10); every row is also on the place card
 *   (R11).
 * - Results: a title ("Coffee near you"), the chips with the current one pressed, the result rows; a pin tapped on the
 *   map highlights its row and scrolls it into view.
 * - Place: name, category and distance, rating, open state, the action row (library StackedAction with library icons:
 *   Directions, Call, Save — a toggle — and Share), photos (library PlaceholderArt) and details.
 * - Directions: travel mode, route options with times, Go, and the turn-by-turn steps.
 * Each panel has one heading (the home panel's is visually hidden). Place glyphs are the library ItemGlyph with a
 * `tone` (a square tile, where Maps draws a circle; see the gap file).
 */
import React from 'react';
import {Platform, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {
  Avatar,
  Badge,
  Button,
  Carousel,
  Token,
  TokenGroup,
  ClickableCard,
  ContextMenu,
  EmptyState,
  Heading,
  Icon,
  IconButton,
  ItemGlyph,
  List,
  ListItem,
  MetadataList,
  MetadataListItem,
  SegmentedControl,
  SegmentedControlItem,
  SurroundingText,
  Text,
  VisuallyHidden,
  textStyle,
  useAstryx,
} from '@astryxdesign/react-native';
import {SearchInput} from '../../../sdk-transition/root';
import {PlaceholderArt} from '../../../local-components/PlaceholderArt';
import {StackedAction} from '../../../local-components/StackedAction';
import type {ContextMenuOption} from '@astryxdesign/react-native';
import type {InputHandle} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {STACK_AT_TEXT_SCALE} from '@astryxdesign/react-native';
import {Rating} from './_standins/Rating';
import {TurnGlyph} from './_standins/TurnGlyph';
import {
  CATEGORIES,
  FAVORITES,
  HORIZONTAL_STREETS,
  ME,
  RECENTS,
  TRANSIT_LINES,
  VERTICAL_STREETS,
  openState,
  placeById,
} from './data';
import type {CategoryId, Favorite, Place, Recent, Tone} from './data';
import {
  categoryLine,
  distanceText,
  hoursRange,
  hoursText,
  resultLine,
  stepText,
} from './format';
import type {Route, RouteStep, TravelMode} from './geo';
import {CATEGORY_LABELS, CATEGORY_MONOGRAMS, STRINGS} from './strings';
import {useMapsStyles} from './styles';

const MODES: readonly TravelMode[] = ['drive', 'walk', 'transit'];

// ——— Shared pieces

/**
 * The category row: a library TokenGroup of filter chips in one scrolling row, named "Categories" for screen readers
 * (rulebook R46), single selection. Picking a chip shows its results; clearing the current one calls `onClear`.
 */
function CategoryChips({
  active,
  onPick,
  onClear,
}: {
  active: CategoryId | null;
  onPick: (category: CategoryId) => void;
  onClear?: () => void;
}): React.JSX.Element {
  return (
    <TokenGroup
      id="maps-chips"
      label={STRINGS.categoriesLabel}
      layout="scroll"
      size="sm"
      value={active ? [active] : []}
      onChange={values => {
        const next = values[0] as CategoryId | undefined;
        if (next) {
          onPick(next);
        } else {
          onClear?.();
        }
      }}>
      {CATEGORIES.map(category => (
        <Token
          key={category.id}
          id={`maps-chip-${category.id}`}
          value={category.id}
          label={CATEGORY_LABELS[category.id]}
        />
      ))}
    </TokenGroup>
  );
}

/** A place's category tile: the library ItemGlyph in the place's tone with the category monogram. */
function placeGlyph(place: Place): React.JSX.Element {
  return (
    <ItemGlyph
      tone={place.tone}
      monogram={CATEGORY_MONOGRAMS[place.category]}
    />
  );
}

/** A result row: a ListItem element itself (List holds ListItems directly), so this is a function, not a component. */
function resultRow({
  place,
  isSelected,
  onPress,
}: {
  place: Place;
  isSelected?: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <ListItem
      key={place.id}
      id={`maps-result-${place.id}`}
      label={place.name}
      description={resultLine(place)}
      startContent={placeGlyph(place)}
      isSelected={isSelected}
      onClick={onPress}
    />
  );
}

function TitleRow({
  title,
  subtitle,
  onClose,
  closeID,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  closeID: string;
}): React.JSX.Element {
  const s = useMapsStyles();
  return (
    <View style={s.titleRow}>
      <View style={s.titleWords}>
        <Heading level={1} weight="bold">
          {title}
        </Heading>
        {subtitle ? (
          <Text type="supporting" color="secondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      <IconButton
        id={closeID}
        label={STRINGS.close}
        icon="close"
        variant="secondary"
        size="sm"
        onClick={onClose}
      />
    </View>
  );
}

// ——— Home

/**
 * Android pins the category chips under the search row, in the sheet's header, as Google Maps does. The collapsed stop
 * is the header plus the bottom safe area (InlineSheet's peek floor), and the body's first row shows in that safe-area
 * band: iOS's band (home indicator plus the floating inset) is taller than the chip row, but Android's gesture inset
 * (24 dp) is not, so the navigation handle drew through the chips. In the header they rest above the inset at every stop.
 */
function pinsChips(): boolean {
  return Platform.OS === 'android';
}

export interface HomeHeaderProps {
  query: string;
  isSearching: boolean;
  inputRef: React.Ref<InputHandle>;
  /** The field took focus (any source: a tap, a screen reader, a hardware keyboard): the sheet rises to full. */
  onFocus: () => void;
  onQuery: (query: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  /** A category chip picked (Android, where the chips are pinned in the header: pinsChips). */
  onCategory?: (category: CategoryId) => void;
}

/**
 * The sticky search row: the library SearchInput (Apple Maps' borderless filled capsule with the magnifier, clear, and
 * the iOS 26 glass close while editing; the avatar beside it at rest). Focusing the field raises the sheet to full
 * (SearchInput `onFocus`, any focus source). Cancel stays beside the field for the whole search (`hasPersistentCancel`),
 * also after the keyboard is put away. The field's fill follows the surface it sits on (the sheet's,
 * elevated in dark), as Apple Maps' capsule does. Apple Maps' Dictate mic inside the capsule is Apple-private (no iOS API for
 * third-party apps); dictation stays on the keyboard's mic key.
 */
export function HomeHeader({
  query,
  isSearching,
  inputRef,
  onFocus,
  onQuery,
  onSubmit,
  onCancel,
  onCategory,
}: HomeHeaderProps): React.JSX.Element {
  const s = useMapsStyles();
  return (
    <View style={s.panelHeader}>
      <VisuallyHidden isHeading>{STRINGS.appHeading}</VisuallyHidden>
      <SearchInput
        ref={inputRef}
        id="maps-search"
        label={STRINGS.searchLabel}
        placeholder={STRINGS.searchPlaceholder}
        value={query}
        onChange={onQuery}
        onFocus={onFocus}
        onEnter={onSubmit}
        onCancel={onCancel}
        hasPersistentCancel={isSearching}
        cancelLabel={STRINGS.cancel}
        endContent={
          <Avatar
            name={ME.name}
            alt={formatMessage(STRINGS.profile, {name: ME.name})}
            size="md"
          />
        }
      />
      {pinsChips() && onCategory && query.trim() === '' ? (
        <CategoryChips active={null} onPick={onCategory} />
      ) : null}
    </View>
  );
}

export interface HomeBodyProps {
  query: string;
  matches: readonly Place[];
  onCategory: (category: CategoryId) => void;
  onPlace: (placeId: string) => void;
  onFavorite: (favorite: Favorite) => void;
  /** A place favourite's context-menu rows (each also on the place card, rulebook R11). */
  onFavoriteDirections: (placeId: string) => void;
  onCall: (placeId: string) => void;
  onShare: (placeId: string) => void;
}

export function HomeBody({
  query,
  matches,
  onCategory,
  onPlace,
  onFavorite,
  onFavoriteDirections,
  onCall,
  onShare,
}: HomeBodyProps): React.JSX.Element {
  const s = useMapsStyles();
  // The widest single word among the favourites' names and distances (FavoriteWordSizer); every tile is at least that
  // wide, so a name wraps only between its words at the accessibility sizes.
  const [wordWidth, setWordWidth] = React.useState(0);
  // At the accessibility text sizes the row of tiles becomes a vertical stack, each favourite's glyph over its name and
  const isLargeText = useAstryx().textScale >= STACK_AT_TEXT_SCALE;
  const tile = (favorite: Favorite, isStacked: boolean): React.JSX.Element => (
    <FavoriteTile
      favorite={favorite}
      wordWidth={wordWidth}
      isStacked={isStacked}
      onPress={() => onFavorite(favorite)}
      menu={
        favorite.kind === 'place'
          ? [
              {
                label: STRINGS.directions,
                icon: 'directions',
                onClick: () => onFavoriteDirections(favorite.placeId),
              },
              {
                label: STRINGS.call,
                icon: 'phone',
                onClick: () => onCall(favorite.placeId),
              },
              {
                label: STRINGS.share,
                icon: 'share',
                onClick: () => onShare(favorite.placeId),
              },
            ]
          : undefined
      }
    />
  );
  if (query.trim() !== '') {
    return (
      <View style={s.panelBody}>
        {matches.length === 0 ? (
          <EmptyState
            title={formatMessage(STRINGS.noMatches, {query: query.trim()})}
            description={STRINGS.noMatchesHint}
          />
        ) : (
          <List hasDividers edge="flush">
            {matches.map(place =>
              resultRow({place, onPress: () => onPlace(place.id)}),
            )}
          </List>
        )}
      </View>
    );
  }
  return (
    <View
      style={[s.panelBody, pinsChips() ? s.panelBodyBelowPinnedChips : null]}>
      {pinsChips() ? null : <CategoryChips active={null} onPick={onCategory} />}
      <View style={s.section}>
        <Text type="label" weight="semibold" color="secondary">
          {STRINGS.favorites}
        </Text>
        {isLargeText ? (
          <View testID="maps-favorites-stack">
            {FAVORITES.map((favorite, index) => (
              <React.Fragment
                key={
                  favorite.kind === 'place' ? favorite.placeId : favorite.id
                }>
                {index > 0 ? <View style={s.favoriteDivider} /> : null}
                {tile(favorite, true)}
              </React.Fragment>
            ))}
          </View>
        ) : (
          <>
            <FavoriteWordSizer onWidth={setWordWidth} />
            <Carousel gap={2} hasButtons={false}>
              {FAVORITES.map(favorite => (
                <React.Fragment
                  key={
                    favorite.kind === 'place' ? favorite.placeId : favorite.id
                  }>
                  {tile(favorite, false)}
                </React.Fragment>
              ))}
            </Carousel>
          </>
        )}
      </View>
      <View style={s.section}>
        <Text type="label" weight="semibold" color="secondary">
          {STRINGS.recents}
        </Text>
        {isLargeText ? (
          <View testID="maps-recents-stack">
            {RECENTS.map((recent, index) => (
              <React.Fragment
                key={
                  recent.kind === 'search'
                    ? `search-${recent.category}-${index}`
                    : `place-${recent.placeId}-${index}`
                }>
                {index > 0 ? <View style={s.favoriteDivider} /> : null}
                <StackedRecentRow
                  recent={recent}
                  onCategory={onCategory}
                  onPlace={onPlace}
                />
              </React.Fragment>
            ))}
          </View>
        ) : (
          <List hasDividers edge="flush">
            {RECENTS.map((recent, index) => {
              if (recent.kind === 'search') {
                return (
                  <ListItem
                    key={`search-${recent.category}-${index}`}
                    id={`maps-recent-search-${recent.category}`}
                    label={CATEGORY_LABELS[recent.category]}
                    description={STRINGS.recentSearch}
                    startContent={<ItemGlyph icon="search" />}
                    onClick={() => onCategory(recent.category)}
                  />
                );
              }
              const place = placeById(recent.placeId)!;
              return (
                <ListItem
                  key={`place-${place.id}-${index}`}
                  id={`maps-recent-${place.id}`}
                  label={place.name}
                  description={place.address}
                  startContent={placeGlyph(place)}
                  onClick={() => onPlace(place.id)}
                />
              );
            })}
          </List>
        )}
      </View>
    </View>
  );
}

function StackedRecentRow({
  recent,
  onCategory,
  onPlace,
}: {
  recent: Recent;
  onCategory: (category: CategoryId) => void;
  onPlace: (placeId: string) => void;
}): React.JSX.Element {
  const s = useMapsStyles();
  const place =
    recent.kind === 'search' ? undefined : placeById(recent.placeId)!;
  const name =
    recent.kind === 'search' ? CATEGORY_LABELS[recent.category] : place!.name;
  const detail =
    recent.kind === 'search' ? STRINGS.recentSearch : place!.address;
  const id =
    recent.kind === 'search'
      ? `maps-recent-search-${recent.category}`
      : `maps-recent-${place!.id}`;
  const onPress =
    recent.kind === 'search'
      ? () => onCategory(recent.category)
      : () => onPlace(place!.id);
  return (
    <ClickableCard
      id={id}
      label={`${name}, ${detail}`}
      variant="transparent"
      padding={1}
      onClick={onPress}>
      <View testID={`${id}-row`} style={s.favoriteRow}>
        {place ? (
          <FixedGlyph
            testID="maps-recent-fixed-glyph"
            tone={place.tone}
            monogram={CATEGORY_MONOGRAMS[place.category]}
          />
        ) : (
          <FixedGlyph testID="maps-recent-fixed-glyph" icon="search" />
        )}
        <View style={s.favoriteRowWords}>
          <Text type="label">{name}</Text>
          <Text type="supporting" color="secondary">
            {detail}
          </Text>
        </View>
      </View>
    </ClickableCard>
  );
}

/** A favourite's drawn name and distance. The distance keeps its number and unit on one line ("0.9 mi", never "0.9 | mi"). */
function favoriteWords(favorite: Favorite): {name: string; subtitle: string} {
  const place =
    favorite.kind === 'place' ? placeById(favorite.placeId) : undefined;
  const name =
    favorite.kind === 'spot'
      ? favorite.id === 'home'
        ? STRINGS.home
        : STRINGS.work
      : place!.name;
  const subtitle =
    favorite.kind === 'spot'
      ? distanceText(
          Math.abs(favorite.node[0] - 5) + Math.abs(favorite.node[1] - 7),
        )
      : distanceText(place!.blocksAway);
  return {name, subtitle};
}

/** The distance as drawn on a tile: a no-break space between the number and the unit. The spoken label keeps the plain one. */
const keepTogether = (text: string): string => text.replace(/ /g, '\u00a0');

/**
 * Measures the widest single word the favourite tiles draw: every word of every name, and each distance, on its own
 * line, in the tiles' own text styles, unseen and outside the accessibility tree. At the accessibility sizes a word
 * like "Home" is wider than the default 96 pt tile, and React Native on iOS breaks such a word mid-word ("Ho|me");
 * Apple Maps' tiles widen with the text instead. At the default size every word fits the default tile.
 */
function FavoriteWordSizer({
  onWidth,
}: {
  onWidth: (width: number) => void;
}): React.JSX.Element {
  const s = useMapsStyles();
  const all = FAVORITES.map(favoriteWords);
  const names = all.flatMap(words => words.name.split(' ')).join('\n');
  const distances = all.map(words => keepTogether(words.subtitle)).join('\n');
  return (
    <View
      testID="maps-favorite-sizer"
      style={s.favoriteSizer}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(event: LayoutChangeEvent) =>
        onWidth(Math.ceil(event.nativeEvent.layout.width))
      }>
      <Text type="label" weight="medium">
        {names}
      </Text>
      <Text type="supporting">{distances}</Text>
    </View>
  );
}

/**
 * A favourite: a tap opens it (a place card, or directions to Home/Work). A place favourite also has a touch-and-hold
 * context menu (`menu`, rows as data so the iOS system menu takes it); Home and Work have none (their only action is
 * the tap's).
 */
function FavoriteTile({
  favorite,
  wordWidth,
  isStacked,
  onPress,
  menu,
}: {
  favorite: Favorite;
  wordWidth: number;
  isStacked: boolean;
  onPress: () => void;
  menu?: readonly ContextMenuOption[];
}): React.JSX.Element {
  const s = useMapsStyles();
  const place =
    favorite.kind === 'place' ? placeById(favorite.placeId) : undefined;
  const {name, subtitle} = favoriteWords(favorite);
  const tone =
    favorite.kind === 'spot'
      ? favorite.id === 'home'
        ? 'blue'
        : 'purple'
      : place!.tone;
  const monogram =
    favorite.kind === 'spot'
      ? name.charAt(0)
      : CATEGORY_MONOGRAMS[place!.category];
  const id = `maps-favorite-${favorite.kind === 'place' ? favorite.placeId : favorite.id}`;
  const card = (
    <ClickableCard
      id={id}
      label={`${name}, ${subtitle}`}
      variant="transparent"
      padding={1}
      onClick={onPress}>
      <View
        testID={`${id}-tile`}
        style={
          isStacked
            ? s.favoriteRow
            : [s.favoriteTile, wordWidth > 0 ? {width: wordWidth} : null]
        }>
        {isStacked ? (
          <FixedGlyph
            testID="maps-favorite-fixed-glyph"
            tone={tone}
            monogram={monogram}
          />
        ) : (
          <ItemGlyph tone={tone} monogram={monogram} />
        )}
        <View style={isStacked ? s.favoriteRowWords : s.favoriteWords}>
          <Text
            type="label"
            weight="medium"
            justify={isStacked ? 'start' : 'center'}>
            {name}
          </Text>
          <Text
            type="supporting"
            color="secondary"
            justify={isStacked ? 'start' : 'center'}>
            {keepTogether(subtitle)}
          </Text>
        </View>
      </View>
    </ClickableCard>
  );
  if (!menu) {
    return card;
  }
  return (
    <ContextMenu
      id={`${id}-menu`}
      items={menu}
      label={formatMessage(STRINGS.favoriteActions, {name})}>
      {card}
    </ContextMenu>
  );
}

/**
 * The place glyph at the accessibility text sizes (the Favorites and Recents stacks): the ItemGlyph tile at its default
 * side (`size.elementMd`, 32 pt in Neutral, the side ItemGlyph draws at the default text size) at every text size, as
 * Apple Maps keeps its place glyphs at 32 x 32 pt at AX5 while the words grow (iOS 26.2 reference: Places 86.7 pt tiles
 * at the default size, 32 pt at AX5; Recents 32 pt beside the text at the default size, 32 pt above it at AX5).
 * ItemGlyph grows with the label line, so this draws the same tile itself: a tone pair (Item.styles `glyphTone`:
 * `background<Tone>` fill, `text<Tone>` letters) or the muted tile with a secondary icon. The monogram grows only until
 * it fills the tile (SurroundingText's maxFontSizeMultiplier, which the library Text takes and keeps its line height to
 * on Android too, as the Calendar strip's numerals), so it stays whole and never shrinks away; an icon keeps its nominal size (Icon `scalesWithText={false}`).
 * No Large Content Viewer: the glyph is decorative inside a labelled row whose words keep growing. Silent for screen
 * readers, as ItemGlyph.
 */
function FixedGlyph({
  testID,
  tone,
  monogram,
  icon,
}: {testID: string} & (
  | {tone: Tone; monogram: string; icon?: undefined}
  | {icon: 'search'; tone?: undefined; monogram?: undefined}
)): React.JSX.Element {
  const s = useMapsStyles();
  const a = useAstryx();
  const label = textStyle(a, 'label');
  const side = a.tokens.size.elementMd;
  const pair = tone !== undefined ? s.favoriteGlyphTone[tone] : null;
  return (
    <View
      testID={testID}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[s.favoriteGlyphFixed, pair ? pair.fill : s.glyphMutedFill]}>
      {icon !== undefined ? (
        <Icon icon={icon} size="sm" color="secondary" scalesWithText={false} />
      ) : (
        <SurroundingText
          color={pair!.words.color}
          maxFontSizeMultiplier={monogramCap(
            monogram!,
            side - a.tokens.space.s1 * 2,
            side,
            label.fontSize,
            label.lineHeight,
          )}>
          <Text type="label" weight="semibold" color="inherit">
            {monogram}
          </Text>
        </SurroundingText>
      )}
    </View>
  );
}

/**
 * The most the reader's text size may grow a monogram (maxFontSizeMultiplier): the largest growth at which its letters
 * (a full em each), at the type's base size and line height, still fit `innerWidth` across and `height` tall. Never
 * below 1, so the default size always draws.
 */
export function monogramCap(
  monogram: string,
  innerWidth: number,
  height: number,
  fontSize: number | undefined,
  lineHeight: number | undefined,
): number {
  const size = fontSize ?? 17;
  const ems = [...monogram].length;
  const byWidth = ems > 0 ? innerWidth / (ems * size) : Infinity;
  const byHeight = height / (lineHeight ?? size * 1.2);
  return Math.max(1, Math.min(byWidth, byHeight));
}

// ——— Results

export interface ResultsPanelProps {
  title: string;
  category: CategoryId | null;
  places: readonly Place[];
  highlightedId: string | null;
  onClose: () => void;
  onCategory: (category: CategoryId) => void;
  onPlace: (placeId: string) => void;
  /** Reports where a row sits in the sheet body (content coordinates), to scroll a highlighted row into view. */
  onRowLayout: (placeId: string, y: number) => void;
  /** Clearing the current category chip closes the results. */
  onClear: () => void;
}

export function ResultsHeader({
  title,
  count,
  onClose,
}: {
  title: string;
  count: number;
  onClose: () => void;
}): React.JSX.Element {
  const s = useMapsStyles();
  return (
    <View style={s.panelHeader}>
      <TitleRow
        title={title}
        subtitle={formatMessage(STRINGS.resultCount, {count})}
        onClose={onClose}
        closeID="maps-results-close"
      />
    </View>
  );
}

export function ResultsBody({
  category,
  places,
  highlightedId,
  onCategory,
  onPlace,
  onRowLayout,
  onClear,
}: Omit<ResultsPanelProps, 'title' | 'onClose'>): React.JSX.Element {
  const s = useMapsStyles();
  // Row positions: the list's frame split evenly between its rows (List holds ListItems only, so rows are not
  // wrapped to measure them; result rows share one layout, so the split is close at every text size).
  const onListLayout = (event: LayoutChangeEvent) => {
    const {y, height} = event.nativeEvent.layout;
    const row = places.length > 0 ? height / places.length : 0;
    places.forEach((place, index) => onRowLayout(place.id, y + row * index));
  };
  return (
    <View style={s.panelBody}>
      <CategoryChips active={category} onPick={onCategory} onClear={onClear} />
      <View onLayout={onListLayout}>
        <List hasDividers edge="flush">
          {places.map(place =>
            resultRow({
              place,
              isSelected: highlightedId === place.id,
              onPress: () => onPlace(place.id),
            }),
          )}
        </List>
      </View>
    </View>
  );
}

// ——— Place

export function PlaceHeader({
  place,
  onClose,
}: {
  place: Place;
  onClose: () => void;
}): React.JSX.Element {
  const s = useMapsStyles();
  return (
    <View style={s.panelHeader}>
      <TitleRow
        title={place.name}
        subtitle={categoryLine(place)}
        onClose={onClose}
        closeID="maps-place-close"
      />
    </View>
  );
}

export interface PlaceBodyProps {
  place: Place;
  isSaved: boolean;
  onDirections: () => void;
  onCall: () => void;
  onSave: () => void;
  onShare: () => void;
  onAllPhotos: () => void;
}

export function PlaceBody({
  place,
  isSaved,
  onDirections,
  onCall,
  onSave,
  onShare,
  onAllPhotos,
}: PlaceBodyProps): React.JSX.Element {
  const s = useMapsStyles();
  const state = openState(place.hours);
  const badge =
    state === 'open'
      ? {variant: 'success' as const, label: STRINGS.open}
      : state === 'closingSoon'
        ? {variant: 'warning' as const, label: STRINGS.closesSoon}
        : state === 'closed'
          ? {variant: 'error' as const, label: STRINGS.closed}
          : {variant: 'success' as const, label: STRINGS.open24};
  return (
    <View style={s.panelBody}>
      <View style={s.metaRow}>
        <Rating
          value={place.rating}
          reviews={formatMessage(STRINGS.reviews, {
            count: place.reviews.toLocaleString('en-US'),
          })}
        />
        <Badge variant={badge.variant} label={badge.label} />
        <Text type="supporting" color="secondary">
          {hoursText(place.hours)}
        </Text>
      </View>
      <View style={s.actionRow}>
        {/* Directions hugs its word (`width="content"`) while the other three share the rest: in an equal four-up row
            "Directions" is wider than its quarter and React Native broke it inside the word (simulator). */}
        <StackedAction
          id="maps-action-directions"
          label={STRINGS.directions}
          icon="directions"
          variant="primary"
          width="content"
          onClick={onDirections}
        />
        <StackedAction
          id="maps-action-call"
          label={STRINGS.call}
          icon="phone"
          onClick={onCall}
        />
        <StackedAction
          id="maps-action-save"
          label={STRINGS.save}
          icon="bookmark"
          isPressed={isSaved}
          onClick={onSave}
        />
        <StackedAction
          id="maps-action-share"
          label={STRINGS.share}
          icon="share"
          onClick={onShare}
        />
      </View>
      <View style={s.section}>
        <View style={s.rowBetween}>
          <Text type="label" weight="semibold" color="secondary">
            {STRINGS.photos}
          </Text>
          <Button
            id="maps-all-photos"
            label={STRINGS.seeAllPhotos}
            variant="ghost"
            size="sm"
            onClick={onAllPhotos}
          />
        </View>
        <Carousel gap={2} hasButtons={false}>
          {place.photos.map((seed, index) => (
            <View key={seed} style={s.photo}>
              <PlaceholderArt
                seed={String(seed)}
                ratio={3 / 4}
                radius="container"
                alt={formatMessage(STRINGS.photoLabel, {
                  index: index + 1,
                  count: place.photos.length,
                  name: place.name,
                })}
              />
            </View>
          ))}
        </Carousel>
      </View>
      <MetadataList title={STRINGS.details} columns="single">
        <MetadataListItem label={STRINGS.address}>
          <Text>{place.address}</Text>
        </MetadataListItem>
        <MetadataListItem label={STRINGS.hours}>
          <Text>{hoursRange(place.hours)}</Text>
        </MetadataListItem>
        <MetadataListItem label={STRINGS.phone}>
          <Text>{place.phone}</Text>
        </MetadataListItem>
      </MetadataList>
    </View>
  );
}

// ——— Directions

export function DirectionsHeader({
  destination,
  onClose,
}: {
  destination: string;
  onClose: () => void;
}): React.JSX.Element {
  const s = useMapsStyles();
  return (
    <View style={s.panelHeader}>
      <TitleRow
        title={formatMessage(STRINGS.toDestination, {name: destination})}
        subtitle={STRINGS.fromYou}
        onClose={onClose}
        closeID="maps-directions-close"
      />
    </View>
  );
}

export interface DirectionsBodyProps {
  destination: string;
  mode: TravelMode;
  routes: readonly Route[];
  routeIndex: number;
  onMode: (mode: TravelMode) => void;
  onRoute: (index: number) => void;
  onGo: () => void;
}

/** The transit line a step rides, when its street carries one. */
export function transitLineFor(step: RouteStep): string | undefined {
  return TRANSIT_LINES.find(
    line =>
      (line.axis === 'vertical'
        ? VERTICAL_STREETS[line.line]
        : HORIZONTAL_STREETS[line.line]) === step.street,
  )?.name;
}

export function DirectionsBody({
  destination,
  mode,
  routes,
  routeIndex,
  onMode,
  onRoute,
  onGo,
}: DirectionsBodyProps): React.JSX.Element {
  const s = useMapsStyles();
  const route = routes[routeIndex] ?? routes[0];
  return (
    <View style={s.panelBody}>
      <SegmentedControl
        id="maps-travel-mode"
        label={STRINGS.travelMode}
        value={mode}
        onChange={value => onMode(value as TravelMode)}
        layout="fill">
        {MODES.map(m => (
          <SegmentedControlItem key={m} value={m} label={STRINGS.modes[m]} />
        ))}
      </SegmentedControl>
      <List hasDividers edge="flush">
        {routes.map((r, index) => (
          <ListItem
            key={r.id}
            id={`maps-route-${index}`}
            label={formatMessage(STRINGS.routeMinutes, {minutes: r.minutes})}
            description={formatMessage(STRINGS.routeLine, {
              distance: distanceText(r.blocks),
              street: r.via,
            })}
            endContent={
              index === 0 || index === routeIndex ? (
                <View style={s.routeEnd}>
                  {index === 0 ? (
                    <Badge variant="success" label={STRINGS.fastest} />
                  ) : null}
                  {/* The chosen route keeps a checkmark beside its highlight (rulebook R26: a row that picks a value). */}
                  {index === routeIndex ? (
                    <Icon icon="check" color="accent" size="md" />
                  ) : null}
                </View>
              ) : undefined
            }
            isSelected={index === routeIndex}
            onClick={() => onRoute(index)}
          />
        ))}
      </List>
      <Button
        id="maps-go"
        label={STRINGS.go}
        variant="primary"
        size="lg"
        width="fill"
        onClick={onGo}
      />
      {mode === 'transit' ? (
        <Text type="supporting" color="secondary">
          {STRINGS.transitNote}
        </Text>
      ) : null}
      {route ? (
        <View style={s.section}>
          <Text type="label" weight="semibold" color="secondary">
            {STRINGS.steps}
          </Text>
          <List hasDividers edge="flush">
            {route.steps.map((step, index) => (
              <ListItem
                key={index}
                id={`maps-step-${index}`}
                label={stepText(step, destination, mode, transitLineFor(step))}
                description={
                  step.blocks > 0 ? distanceText(step.blocks) : undefined
                }
                startContent={
                  <View style={s.turnGlyph}>
                    <TurnGlyph turn={step.turn} size="sm" />
                  </View>
                }
              />
            ))}
          </List>
        </View>
      ) : null}
    </View>
  );
}
