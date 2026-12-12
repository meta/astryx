// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A grid page: the Library (month sections) and every album, person, place or media type (one run). Owns the column
 * count, select mode and the viewer hand-off.
 *
 * - Header (iOS native bar items; Android header buttons): a Thumbnail size menu (3 · 5 · 7 per row, the pinch's
 *   alternative) and Select; in select mode the title counts the selection and the trailing item is Cancel.
 * - Select mode hides the tab bar and shows a bottom toolbar: Share (the system share sheet), Favourite (toggles; the
 *   button shows the filled heart while every selected item is a favourite) and Delete (removes at once and leaves
 *   select mode; a Toast offers Undo until it is dismissed or the next delete, as the Chat app's row delete does).
 * - A tap opens the viewer from the thumbnail's frame.
 * - Library only: a Library source menu — Your photos (asks for access on this tap when it can; shown with `full` or
 *   `limited` access), Sample library, and Manage selection with `limited` access (the system's picker of which photos the
 *   app sees). The person's library pages in as the grid nears its end.
 * - Library only, access denied: a row above the sample photos, "Photos access is off" with Allow access — the system
 *   prompt while it can still show (Android after a first Deny), else the system Settings (`accessRow`). It is the one
 *   way back, so the source menu is gone meanwhile (the sample library is all that can show).
 * - Android Back while selecting leaves select mode (as Cancel does) before it pops the page or leaves the app.
 */
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import {Platform, View} from 'react-native';
import {
  Button,
  IconButton,
  Text,
  Toast,
  Toolbar,
  useAnnounceOnChange,
  useAstryx,
  useBackHandler,
  useHostServices,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {COLUMN_STOPS, DEFAULT_COLUMNS, scopePhotos} from '../data';
import type {GalleryScope, Photo} from '../data';
import type {GalleryRootParams} from '../routes';
import {useReserveGalleryTabBar} from '../chrome';
import {useGalleryStore} from '../store';
import type {GalleryLibrary, WindowRect} from '../store';
import {needsSettings} from '../../../shared/devicePhotos';
import {STRINGS} from '../strings';
import {PhotoGrid} from './PhotoGrid';
import {useIsFocused, useNavigation, useSafeAreaInsets} from '../../../../nav';
import type {StackNavigationProp} from '../../../../nav';

const useScreenStyles = createStyles(a => {
  const {space, color, size} = a.tokens;
  return {
    selectBar: {
      position: 'absolute',
      start: space.s0,
      end: space.s0,
      bottom: space.s0,
      backgroundColor: color.backgroundSurface,
      borderTopWidth: size.borderWidth,
      borderTopColor: a.border(),
    },
    empty: {flex: 1, alignItems: 'center', justifyContent: 'center'},
    accessRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      columnGap: space.s3,
      rowGap: space.s2,
      paddingHorizontal: space.s4,
      paddingVertical: space.s3,
    },
  };
});

/** A Library source menu choice. */
export type SourceChoice = 'device' | 'sample' | 'manage' | 'settings';

/**
 * The Library source menu's rows, or none when the person's photos cannot show here (no photos capability, a Preview
 * project, restricted): Your photos, Sample library, and Manage selection with limited access where the system's
 * picker exists; none while access is denied (the access row is the way back). Pure; exported for tests.
 */
export function sourceMenu(
  library: Pick<GalleryLibrary, 'access' | 'source'>,
): {id: SourceChoice; title: string; checked?: boolean}[] {
  const {access} = library;
  const readable = access.access === 'full' || access.access === 'limited';
  if (access.access === 'denied' || (!readable && !access.canAsk)) return [];
  const rows: {id: SourceChoice; title: string; checked?: boolean}[] = [
    {
      id: 'device',
      title: STRINGS.sourceDevice,
      checked: library.source === 'device',
    },
    {
      id: 'sample',
      title: STRINGS.sourceSample,
      checked: library.source === 'demo',
    },
  ];
  if (access.canManage)
    rows.push({id: 'manage', title: STRINGS.manageSelection});
  return rows;
}

/**
 * The Library's access row while access is denied: its action asks again while the system prompt can still show (Android
 * after a first Deny), else opens the system Settings (denied with no prompt left; iOS after its one prompt). Null
 * otherwise. Pure; exported for tests.
 */
export function accessRow(
  access: GalleryLibrary['access'],
): {action: 'ask' | 'settings'; hint: string} | null {
  if (access.access !== 'denied') return null;
  return needsSettings(access)
    ? {action: 'settings', hint: STRINGS.allowInSettingsHint}
    : {action: 'ask', hint: STRINGS.allowAccessHint};
}

/** Runs a Library source choice: Your photos asks for access on this tap when it can. */
export function chooseLibrarySource(
  library: Pick<
    GalleryLibrary,
    'access' | 'ask' | 'manage' | 'openSettings' | 'setWantsDevice'
  >,
  choice: SourceChoice,
): void {
  if (choice === 'sample') library.setWantsDevice(false);
  else if (choice === 'manage') void library.manage();
  else if (choice === 'settings') library.openSettings();
  else if (
    library.access.access === 'full' ||
    library.access.access === 'limited'
  )
    library.setWantsDevice(true);
  else void library.ask();
}

export interface GridScreenProps {
  scope: GalleryScope;
  title: string;
  sectioned: boolean;
  testID: string;
  /** Sets the page's header options (the stack screen's `navigation.setOptions`). */
  setOptions: (options: object) => void;
  /** Hides or shows the tab bar (select mode). */
  setTabBarHidden?: (hidden: boolean) => void;
}

export function GridScreen({
  scope,
  title,
  sectioned,
  testID,
  setOptions,
  setTabBarHidden,
}: GridScreenProps): React.JSX.Element {
  const hostServices = useHostServices();
  const a = useAstryx();
  const s = useScreenStyles();
  const insets = useSafeAreaInsets();
  // The root stack's Viewer is reachable from any nested page (React Navigation bubbles `navigate` up).
  const root =
    useNavigation() as unknown as StackNavigationProp<GalleryRootParams>;
  const {state, dispatch, library} = useGalleryStore();
  const photos = useMemo(
    () => scopePhotos(scope, state.favorites, state.deleted, library.photos),
    // A Favourites page re-reads on favourites; every other scope only on deletes (favouriting must not rebuild 2,400 cells).
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      scope,
      state.deleted,
      scope.kind === 'favorites' ? state.favorites : null,
      library.photos,
    ],
  );
  const readsLibrary = scope.kind === 'library' || scope.kind === 'favorites';
  const onEndReached =
    readsLibrary && library.source === 'device' && library.hasMore
      ? library.loadMore
      : undefined;
  const sourceRows = useMemo(
    () => (scope.kind === 'library' ? sourceMenu(library) : []),
    [scope.kind, library],
  );
  const onSource = useCallback(
    (id: string) => chooseLibrarySource(library, id as SourceChoice),
    [library],
  );
  const access = scope.kind === 'library' ? accessRow(library.access) : null;
  const accessAction = access?.action;
  const accessHint = access?.hint;
  const allowAccess = useCallback(() => {
    if (accessAction === 'settings') library.openSettings();
    else void library.ask();
  }, [accessAction, library]);
  const notice = useMemo(
    () =>
      accessHint ? (
        <View style={s.accessRow} testID="gallery-access-off">
          <Text color="secondary">{STRINGS.accessOff}</Text>
          <Button
            id="gallery-allow-access"
            label={STRINGS.allowAccess}
            accessibilityHint={accessHint}
            variant="secondary"
            size="sm"
            onClick={allowAccess}
          />
        </View>
      ) : undefined,
    [accessHint, s, allowAccess],
  );
  // The Library source menu: a bar item as data on both platforms (the native bar and the drawn header both render it).
  const sourceItem = useMemo(
    () =>
      sourceRows.length > 0
        ? {
            type: 'menu' as const,
            id: 'gallery-source',
            label: STRINGS.librarySource,
            icon: {glyph: 'photo'},
            accessibilityLabel: STRINGS.librarySource,
            accessibilityHint: STRINGS.librarySourceHint,
            menu: {items: sourceRows, onSelect: onSource},
          }
        : null,
    [sourceRows, onSource],
  );
  const [columns, setColumns] = useState(DEFAULT_COLUMNS);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  /** The last delete, for Undo: the items and which of them were favourites. */
  const [lastDeleted, setLastDeleted] = useState<{
    key: number;
    ids: readonly string[];
    favorites: readonly string[];
  } | null>(null);
  const [announcement, setAnnouncement] = useState<string | undefined>(
    undefined,
  );
  useAnnounceOnChange(announcement);
  // Delete gives the tab bar back and raises the Undo toast in the same tick: the bar is reserved first, so the toast's
  // first frame sits above the returning bar, not over its labels until the bar reports its height.
  const reserveTabBar = useReserveGalleryTabBar();

  const changeColumns = useCallback((next: number) => {
    setColumns(next);
    setAnnouncement(formatMessage(STRINGS.columnsAnnouncement, {count: next}));
  }, []);
  const startSelect = useCallback(() => {
    setSelected(new Set());
    setSelecting(true);
  }, []);
  const endSelect = useCallback(() => {
    setSelecting(false);
    setSelected(new Set());
  }, []);
  const onSelectedChange = useCallback(
    (next: Set<string>) => setSelected(next),
    [],
  );

  // Android Back while selecting ends select mode, the same path as Cancel (the photo libraries' behaviour): the selection
  // clears, the tab bar returns and the toolbar hides; the next Back is the page's own (pop the album, or leave). Taken
  // only while selecting on the focused page: at rest no consumer is registered, so the stack keeps the system's back.
  // iOS has no hardware Back; its edge swipe from an album still pops it (the unmount reset gives the bar back).
  const isFocused = useIsFocused();
  useBackHandler(
    () => {
      endSelect();
      return true;
    },
    Platform.OS === 'android' && selecting && isFocused,
  );

  useLayoutEffect(() => {
    const selectTitle =
      selected.size > 0
        ? formatMessage(STRINGS.selectedCount, {count: selected.size})
        : STRINGS.selectItems;
    setOptions({
      title: selecting ? selectTitle : title,
      ...(Platform.OS === 'ios'
        ? {
            // The Astryx router's bar items as data, leading to trailing: Cancel while selecting; else Select, then the
            // thumbnail size menu at the trailing edge.
            headerRightItems: selecting
              ? [
                  {
                    type: 'button' as const,
                    id: 'gallery-select-cancel',
                    label: STRINGS.cancel,
                    accessibilityLabel: STRINGS.cancel,
                    onPress: endSelect,
                  },
                ]
              : [
                  ...(sourceItem ? [sourceItem] : []),
                  {
                    type: 'button' as const,
                    id: 'gallery-select',
                    label: STRINGS.select,
                    accessibilityLabel: STRINGS.select,
                    onPress: startSelect,
                  },
                  {
                    type: 'menu' as const,
                    id: 'gallery-thumb-size',
                    label: STRINGS.thumbSize,
                    icon: {glyph: 'grid'},
                    accessibilityLabel: STRINGS.thumbSize,
                    menu: {
                      items: COLUMN_STOPS.map(stop => ({
                        id: String(stop),
                        title: formatMessage(STRINGS.columns, {count: stop}),
                        checked: stop === columns,
                      })),
                      onSelect: (id: string) => changeColumns(Number(id)),
                    },
                  },
                ],
          }
        : {
            // Android: the Library source menu, the thumbnail size button (each press steps to the next size), then Select at
            // the trailing edge.
            headerRightItems: selecting
              ? [
                  {
                    type: 'button' as const,
                    id: 'gallery-select-cancel',
                    label: STRINGS.cancel,
                    accessibilityLabel: STRINGS.cancel,
                    onPress: endSelect,
                  },
                ]
              : [
                  ...(sourceItem ? [sourceItem] : []),
                  {
                    type: 'button' as const,
                    id: 'gallery-thumb-size',
                    icon: {glyph: 'grid'},
                    accessibilityLabel: STRINGS.thumbSize,
                    onPress: () =>
                      changeColumns(
                        COLUMN_STOPS[
                          (COLUMN_STOPS.indexOf(columns) + 1) %
                            COLUMN_STOPS.length
                        ]!,
                      ),
                  },
                  {
                    type: 'button' as const,
                    id: 'gallery-select',
                    label: STRINGS.select,
                    accessibilityLabel: STRINGS.select,
                    onPress: startSelect,
                  },
                ],
          }),
    });
    setTabBarHidden?.(selecting);
  }, [
    a,
    selecting,
    selected.size,
    columns,
    title,
    setOptions,
    setTabBarHidden,
    changeColumns,
    startSelect,
    endSelect,
    sourceItem,
  ]);
  // A page popped while selecting (Back from an album) must give its tab the bar back: the option lives on the tab, and
  // the page below may not be a grid. Unmount only, so a re-render never toggles the bar.
  useEffect(() => () => setTabBarHidden?.(false), [setTabBarHidden]);

  const onOpen = useCallback(
    (photo: Photo, from: WindowRect | null) =>
      root.navigate('Viewer', {photoId: photo.id, scope, from}),
    [root, scope],
  );

  const ids = [...selected];
  const allFavorite =
    ids.length > 0 && ids.every(id => state.favorites[id] === true);
  const shareSelection = () => {
    hostServices.share.share({
      message: formatMessage(STRINGS.shareMany, {count: ids.length}),
    });
  };
  const favoriteSelection = () => {
    dispatch({type: 'favorite', ids, value: !allFavorite});
    setAnnouncement(allFavorite ? STRINGS.unfavorited : STRINGS.favorited);
  };
  const deleteSelection = () => {
    setLastDeleted(previous => ({
      key: (previous?.key ?? 0) + 1,
      ids,
      favorites: ids.filter(id => state.favorites[id] === true),
    }));
    dispatch({type: 'delete', ids});
    // The Toast announces "N deleted" itself.
    reserveTabBar();
    endSelect();
  };
  const undoDelete = () => {
    if (!lastDeleted) return;
    dispatch({
      type: 'restore',
      ids: lastDeleted.ids,
      favorites: lastDeleted.favorites,
    });
    setLastDeleted(null);
    setAnnouncement(STRINGS.restored);
  };

  // A fragment, not a wrapper View: the grid's scroll view must be the page's first native view, or UIKit never finds
  // it and the large title never collapses (a non-flattened wrapper — a testID, a background — hid it; simulator, iOS 27).
  // The page colour is the stack's content style.
  return (
    <>
      {photos.length === 0 ? (
        <View style={s.empty} testID={`${testID}-empty`}>
          <Text color="secondary">{STRINGS.emptyAlbum}</Text>
        </View>
      ) : (
        <PhotoGrid
          photos={photos}
          sectioned={sectioned}
          columns={columns}
          onColumnsChange={changeColumns}
          selecting={selecting}
          selected={selected}
          onSelectedChange={onSelectedChange}
          onOpen={onOpen}
          onEndReached={onEndReached}
          nativeCells={readsLibrary && library.source === 'device'}
          notice={notice}
          testID={`${testID}-grid`}
        />
      )}
      {selecting ? (
        <View
          style={[s.selectBar, {paddingBottom: insets.bottom}]}
          testID="gallery-select-bar">
          <Toolbar
            id="gallery-select-toolbar"
            label={STRINGS.selectionActions}
            variant="transparent"
            startContent={
              <IconButton
                id="gallery-select-share"
                label={STRINGS.share}
                accessibilityHint={STRINGS.shareHint}
                icon="share"
                variant="ghost"
                isDisabled={ids.length === 0}
                onClick={shareSelection}
              />
            }
            centerContent={
              <IconButton
                id="gallery-select-favorite"
                label={STRINGS.favorite}
                accessibilityHint={
                  allFavorite ? STRINGS.unfavoriteHint : STRINGS.favoriteHint
                }
                icon="heart"
                pressedIcon="heartFill"
                isPressed={allFavorite}
                variant="ghost"
                isDisabled={ids.length === 0}
                onPressedChange={favoriteSelection}
              />
            }
            endContent={
              <IconButton
                id="gallery-select-delete"
                label={STRINGS.delete}
                accessibilityHint={STRINGS.deleteHint}
                icon="trash"
                variant="ghost"
                isDisabled={ids.length === 0}
                onClick={deleteSelection}
              />
            }
          />
        </View>
      ) : null}
      {lastDeleted ? (
        <Toast
          key={lastDeleted.key}
          uniqueID="gallery-deleted"
          isAutoHide={false}
          body={formatMessage(STRINGS.deletedMany, {
            count: lastDeleted.ids.length,
          })}
          endContent={
            <Button
              id="gallery-undo-delete"
              label={STRINGS.undo}
              accessibilityHint={STRINGS.undoHint}
              variant="secondary"
              size="sm"
              onClick={undoDelete}
            />
          }
          onDismiss={() => setLastDeleted(null)}
        />
      ) : null}
    </>
  );
}
