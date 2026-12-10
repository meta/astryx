// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Library, Album and Albums pages.
 *
 * - Library: the whole library in month sections (`GridScreen`).
 * - Album: one album, person, place or media type as a single run (pushed from Albums).
 * - Albums: My Albums as a two-column grid of cover cards (Recents, Favourites, then your albums), People & Places (round
 *   faces in a row, place cards in a row) and Media Types (list rows with counts). Words are names and counts only.
 */
import React, {useCallback, useMemo} from 'react';
import {ScrollView, View, useWindowDimensions} from 'react-native';
import {Heading, Icon, Item, Text, useAstryx} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {Pressable} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {
  ALBUMS,
  MEDIA_TYPES,
  PEOPLE,
  PLACES,
  scopePhotos,
  scopeTitle,
} from '../data';
import type {GalleryScope} from '../data';
import type {GalleryStackParams} from '../routes';
import {useGalleryStore} from '../store';
import {STRINGS} from '../strings';
import {GridScreen} from '../components/GridScreen';
import {PhotoArt} from '../components/PhotoArt';
import {useScreenContentStyle, useScreenScrollProps} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

type Props<Name extends keyof GalleryStackParams> = StackScreenProps<
  GalleryStackParams,
  Name
>;

export function tabBarVisibility(hidden: boolean): {tabBarHidden: boolean} {
  return {tabBarHidden: hidden};
}

const LIBRARY: GalleryScope = {kind: 'library'};
/** A place card's art: a landscape frame, like a map tile. */
const PLACE_RATIO = 3 / 2;

export function LibraryScreen({
  navigation,
}: Props<'Library'>): React.JSX.Element {
  const setOptions = useCallback(
    (options: object) => navigation.setOptions(options),
    [navigation],
  );
  const setTabBarHidden = useCallback(
    (hidden: boolean) =>
      navigation.getParent()?.setOptions(tabBarVisibility(hidden)),
    [navigation],
  );
  return (
    <GridScreen
      scope={LIBRARY}
      title={STRINGS.libraryTitle}
      sectioned
      testID="gallery-library"
      setOptions={setOptions}
      setTabBarHidden={setTabBarHidden}
    />
  );
}

export function AlbumScreen({
  navigation,
  route,
}: Props<'Album'>): React.JSX.Element {
  const setOptions = useCallback(
    (options: object) => navigation.setOptions(options),
    [navigation],
  );
  const setTabBarHidden = useCallback(
    (hidden: boolean) =>
      navigation.getParent()?.setOptions(tabBarVisibility(hidden)),
    [navigation],
  );
  return (
    <GridScreen
      scope={route.params.scope}
      title={scopeTitle(route.params.scope)}
      sectioned={false}
      testID="gallery-album"
      setOptions={setOptions}
      setTabBarHidden={setTabBarHidden}
    />
  );
}

const useAlbumStyles = createStyles(a => {
  const {space, color, radius} = a.tokens;
  return {
    screen: {flex: 1, backgroundColor: color.backgroundBody},
    content: {paddingVertical: space.s4, gap: space.s6},
    section: {gap: space.s3},
    sectionHeading: {paddingHorizontal: space.s4},
    albums: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      paddingHorizontal: space.s4,
      columnGap: space.s4,
      rowGap: space.s4,
    },
    card: {gap: space.s1, borderRadius: radius.container, overflow: 'hidden'},
    cover: {borderRadius: radius.container, overflow: 'hidden'},
    rail: {paddingHorizontal: space.s4, gap: space.s4},
    face: {alignItems: 'center', gap: space.s1},
    faceArt: {overflow: 'hidden'},
    place: {gap: space.s1},
    placeArt: {borderRadius: radius.container, overflow: 'hidden'},
    count: {flexDirection: 'row', alignItems: 'center', gap: space.s1},
  };
});

function AlbumCard({
  scope,
  side,
  testID,
}: {
  scope: GalleryScope;
  side: number;
  testID: string;
}): React.JSX.Element {
  const s = useAlbumStyles();
  const {state, library} = useGalleryStore();
  const nav = useAlbumsNav();
  const photos = useMemo(
    () => scopePhotos(scope, state.favorites, state.deleted, library.photos),
    [scope, state.favorites, state.deleted, library.photos],
  );
  const name = scopeTitle(scope);
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={formatMessage(STRINGS.albumLabel, {
        name,
        count: photos.length,
      })}
      onPress={() => nav(scope)}
      style={[s.card, {width: side}]}>
      <View style={[s.cover, {width: side, height: side}]}>
        {photos[0] ? (
          <PhotoArt photo={photos[0]} side={side} />
        ) : (
          <PlaceholderArt seed={`album-${name}`} ratio={1} />
        )}
      </View>
      <Text type="label" maxLines={1}>
        {name}
      </Text>
      <Text type="supporting" color="secondary" maxLines={1}>
        {formatMessage(STRINGS.albumCount, {count: photos.length})}
      </Text>
    </Pressable>
  );
}

const AlbumsNavContext = React.createContext<(scope: GalleryScope) => void>(
  () => undefined,
);
function useAlbumsNav(): (scope: GalleryScope) => void {
  return React.useContext(AlbumsNavContext);
}

export function AlbumsScreen({navigation}: Props<'Albums'>): React.JSX.Element {
  const a = useAstryx();
  const s = useAlbumStyles();
  const scroll = useScreenScrollProps();
  const contentStyle = useScreenContentStyle(s.content);
  const {width} = useWindowDimensions();
  const {state} = useGalleryStore();
  const open = useCallback(
    (scope: GalleryScope) => navigation.navigate('Album', {scope}),
    [navigation],
  );
  const gap = a.tokens.space.s4;
  const side = (width - gap * 3) / 2;
  const face = a.scaled(a.tokens.space.s12 + a.tokens.space.s6);
  const place = a.scaled(a.tokens.space.s12 * 3);
  const counts = useMemo(() => {
    const visible = scopePhotos(
      {kind: 'library'},
      state.favorites,
      state.deleted,
    );
    return {
      people: PEOPLE.map((_, id) =>
        visible.filter(photo => photo.people.includes(id)),
      ),
      places: PLACES.map((_, id) =>
        visible.filter(photo => photo.placeId === id),
      ),
      media: MEDIA_TYPES.map(type => visible.filter(type.test).length),
    };
  }, [state.favorites, state.deleted]);
  const scopes: GalleryScope[] = [
    {kind: 'library'},
    {kind: 'favorites'},
    ...ALBUMS.map(album => ({kind: 'album' as const, id: album.id})),
  ];
  return (
    <AlbumsNavContext.Provider value={open}>
      <ScrollView
        {...scroll}
        style={s.screen}
        contentContainerStyle={contentStyle}
        testID="gallery-albums">
        <View style={s.section}>
          <View style={s.sectionHeading}>
            <Heading level={3}>{STRINGS.myAlbums}</Heading>
          </View>
          <View style={s.albums}>
            {scopes.map(scope => (
              <AlbumCard
                key={'id' in scope ? `${scope.kind}-${scope.id}` : scope.kind}
                scope={scope}
                side={side}
                testID={`gallery-album-${'id' in scope ? scope.id : scope.kind}`}
              />
            ))}
          </View>
        </View>
        <View style={s.section}>
          <View style={s.sectionHeading}>
            <Heading level={3}>{STRINGS.peopleAndPlaces}</Heading>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.rail}
            accessibilityLabel={STRINGS.people}>
            {PEOPLE.map((name, id) => (
              <Pressable
                key={name}
                testID={`gallery-person-${id}`}
                accessibilityRole="button"
                accessibilityLabel={formatMessage(STRINGS.albumLabel, {
                  name,
                  count: counts.people[id]!.length,
                })}
                onPress={() => open({kind: 'person', id})}
                style={[s.face, {width: face}]}>
                <View
                  style={[
                    s.faceArt,
                    {width: face, height: face, borderRadius: face / 2},
                  ]}>
                  <PlaceholderArt
                    seed={counts.people[id]![0]?.seed ?? `person-${id}`}
                    ratio={1}
                    recipe="orbs"
                  />
                </View>
                <Text type="label" maxLines={1}>
                  {name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.rail}
            accessibilityLabel={STRINGS.places}>
            {PLACES.map((name, id) => (
              <Pressable
                key={name}
                testID={`gallery-place-${id}`}
                accessibilityRole="button"
                accessibilityLabel={formatMessage(STRINGS.albumLabel, {
                  name,
                  count: counts.places[id]!.length,
                })}
                onPress={() => open({kind: 'place', id})}
                style={[s.place, {width: place}]}>
                <View style={[s.placeArt, {width: place}]}>
                  <PlaceholderArt
                    seed={`place-${id}`}
                    recipe="grid"
                    ratio={PLACE_RATIO}
                  />
                </View>
                <Text type="label" maxLines={1}>
                  {name}
                </Text>
                <View style={s.count}>
                  <Icon icon="location" size="xsm" color="secondary" />
                  <Text type="supporting" color="secondary">
                    {formatMessage(STRINGS.albumCount, {
                      count: counts.places[id]!.length,
                    })}
                  </Text>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
        <View style={s.section}>
          <View style={s.sectionHeading}>
            <Heading level={3}>{STRINGS.mediaTypes}</Heading>
          </View>
          <View>
            {MEDIA_TYPES.map((type, index) => (
              <Item
                key={type.id}
                id={`gallery-media-${type.id}`}
                label={type.label}
                startContent={
                  <Icon icon={type.icon} size="md" color="accent" />
                }
                endContent={
                  <Text type="supporting" color="secondary">
                    {formatMessage(STRINGS.albumCount, {
                      count: counts.media[index]!,
                    })}
                  </Text>
                }
                onClick={() => open({kind: 'media', id: type.id})}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </AlbumsNavContext.Provider>
  );
}
