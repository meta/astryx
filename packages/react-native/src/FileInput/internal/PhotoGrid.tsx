// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FileInput/internal/PhotoGrid.tsx
 * @input Whether the sheet is open and in which access form (`grid`, `off`, `restricted`), the photos capability, the
 *   field's label, the media `accept` allows, single or multiple, the selection limit, `maxDuration`, the field's grid
 *   items (preselected), and the confirm / cancel / system-picker callbacks
 * @output FileInput's photo grid in a full-height sheet: Cancel, the title, Add with its count (multiple); newest-first
 *   pages of the photos and videos the app can see, as square cells of natively decoded thumbnails; the limited-access
 *   notice with Manage (Select More Photos, Open Settings); the access-off and restricted notices with Choose Photos
 * @position The photo source of a FileInput whose app links the photos capability (./photoGridModel.ts decides). The rows
 *   window (FlatList over rows of cells, fixed row heights); thumbnails decode natively at the cell's size and cancel
 *   as cells leave; pages load as the person nears the end, and a library change re-reads what was loaded. Nothing
 *   reaches the caller but the confirmed selection, in the person's order.
 */
import React from 'react';
import {
  FlatList,
  Linking,
  Text as RNText,
  View,
  useWindowDimensions,
} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {
  PhotoAccess,
  PhotoAlbum,
  PhotoAsset,
  PhotoMediaType,
  PhotosCapabilityModule,
} from '../../../platform/src/index';
import {BottomSheetBody} from '../../BottomSheet/BottomSheet.shared';
import {Button} from '../../Button/Button';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import {
  formatCountMessage,
  formatMessage,
  useStrings,
} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {announcePolite} from '../../internal/a11y';
import {Pressable} from '../../platform/Pressable';
import {textRamp} from '../../theme/typography';
import {PHOTO_GRID_GAP, usePhotoGridStyles} from '../FileInput.styles';
import {
  cellLabel,
  formatDuration,
  gridColumns,
  isTooLong,
  orderLabel,
  toggleSelection,
} from './photoGridModel';

/** The sheet's form: the grid, or why it cannot show (photo access off; restricted by a device policy). */
export type PhotoGridForm = 'grid' | 'off' | 'restricted';

export interface PhotoGridProps {
  readonly isOpen: boolean;
  readonly form: PhotoGridForm;
  readonly access: PhotoAccess;
  readonly photos: PhotosCapabilityModule;
  readonly label: string;
  readonly mediaTypes: readonly PhotoMediaType[];
  readonly isMultiple: boolean;
  /** Most items selected at once (undefined: no limit). */
  readonly limit: number | undefined;
  readonly maxDuration: number | undefined;
  readonly initialSelection: readonly string[];
  /** The confirmed selection in the person's order, with each selected asset's record. */
  readonly onConfirm: (
    selection: readonly string[],
    assets: ReadonlyMap<string, PhotoAsset>,
  ) => void;
  readonly onCancel: () => void;
  /** Choose Photos / Select More Photos where the device has no limited picker: the system photo picker for this pick. */
  readonly onSystemPicker: () => void;
  readonly id?: string | undefined;
}

type Row = {readonly key: string; readonly assets: readonly PhotoAsset[]};

/** Rows of a page: the grid sizes rows, not cells, so FlatList windows and knows each row's height. */
function toRows(assets: readonly PhotoAsset[], columns: number): Row[] {
  const rows: Row[] = [];
  for (let i = 0; i < assets.length; i += columns) {
    const slice = assets.slice(i, i + columns);
    rows.push({key: slice[0]?.id ?? String(i), assets: slice});
  }
  return rows;
}

/** About fifteen rows a page: a few screens of the grid (a page size, never a limit on the library). */
const ROWS_PER_PAGE = 15;

export function PhotoGrid(props: PhotoGridProps): React.JSX.Element {
  const {
    isOpen,
    form,
    access,
    photos,
    label,
    mediaTypes,
    isMultiple,
    limit,
    maxDuration,
    initialSelection,
    onConfirm,
    onCancel,
    onSystemPicker,
    id,
  } = props;
  const strings = useStrings();
  const s = usePhotoGridStyles();
  const window = useWindowDimensions();
  const library = photos.AstryxPhotoLibrary;
  const Thumbnail = photos.PhotoThumbnail;
  const [width, setWidth] = React.useState(window.width);
  const columns = gridColumns(width, window.fontScale);
  const cell = Math.floor((width - PHOTO_GRID_GAP * (columns - 1)) / columns);
  const [selection, setSelection] =
    React.useState<readonly string[]>(initialSelection);
  const [assets, setAssets] = React.useState<readonly PhotoAsset[]>([]);
  const [isDone, setDone] = React.useState(false);
  const [isLoaded, setLoaded] = React.useState(false);
  const known = React.useRef(new Map<string, PhotoAsset>());
  // `requested` counts the restarts asked for, `applied` names the one the grid shows; `session` changes on close.
  const paging = React.useRef({
    cursor: null as string | null,
    busy: false,
    requested: 0,
    applied: 0,
    session: 0,
  });
  const mediaKey = mediaTypes.join(',');
  // The album switcher: Recents (the whole library) first, then the albums the app can see (a binary without albums
  // answers `unsupported` and the title stays Recents).
  const [albums, setAlbums] = React.useState<readonly PhotoAlbum[]>([]);
  const [album, setAlbum] = React.useState<PhotoAlbum | null>(null);
  const assetsCount = React.useRef(0);
  assetsCount.current = assets.length;

  // A fresh open starts from the field's grid items, Recents and the newest page.
  React.useEffect(
    () => {
      if (isOpen) {
        setSelection(initialSelection);
        setAlbum(null);
      }
      // Only an open resets the selection; the field's items cannot change while the sheet is up.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [isOpen],
  );

  const load = React.useCallback(
    async (restart: boolean, pageSize: number) => {
      const state = paging.current;
      if (!restart && state.busy) {
        return;
      }
      const session = state.session;
      // A restart is newer than every one asked before it; a next page belongs to the restart the grid shows.
      const token = restart ? (state.requested += 1) : state.applied;
      if (!restart) {
        state.busy = true;
      }
      const page = await library.listAssets({
        cursor: restart ? null : state.cursor,
        pageSize,
        mediaTypes: mediaKey.split(',') as PhotoMediaType[],
        ...(album !== null ? {albumId: album.id} : null),
      });
      if (session !== state.session) {
        return;
      }
      if (!restart) {
        state.busy = false;
      }
      // A restart's first page shows at once unless a newer restart already showed (a change event that reads again
      // while the first read is slow must not leave the grid empty); a next page only extends the list it continues.
      if (restart ? token < state.applied : token !== state.applied) {
        return;
      }
      if (restart) {
        state.applied = token;
      }
      if (!page.ok) {
        // The library changed under a positional cursor: read again from the newest.
        if (page.reason === 'stale-cursor' && !restart) {
          void load(true, pageSize);
        } else {
          setLoaded(true);
        }
        return;
      }
      for (const asset of page.assets) {
        known.current.set(asset.id, asset);
      }
      state.cursor = page.nextCursor;
      setDone(page.nextCursor === null);
      setLoaded(true);
      setAssets(previous =>
        restart ? page.assets : [...previous, ...page.assets],
      );
    },
    [library, mediaKey, album],
  );

  const pageSize = columns * ROWS_PER_PAGE;
  React.useEffect(
    () => {
      if (!isOpen || form !== 'grid') {
        return undefined;
      }
      void load(true, pageSize);
      void library
        .listAlbums({mediaTypes: mediaKey.split(',') as PhotoMediaType[]})
        .then(result => {
          if (result.ok) {
            setAlbums(result.albums);
          }
        });
      // A change (a new limited selection, an asset added or removed) re-reads as many items as are loaded.
      const subscription = library.addChangeListener(() => {
        void load(true, Math.max(pageSize, assetsCount.current));
      });
      const state = paging.current;
      return () => {
        subscription.remove();
        state.session += 1;
        state.busy = false;
      };
      // pageSize is read once per open: a rotation re-flows rows without re-reading.
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [isOpen, form, load, library],
  );
  const rows = React.useMemo(() => toRows(assets, columns), [assets, columns]);
  const bound = maxDuration;
  const isFull = limit !== undefined && selection.length >= limit;
  const changed =
    selection.length !== initialSelection.length ||
    selection.some((entry, index) => initialSelection[index] !== entry);

  const confirm = (chosen: readonly string[]) => {
    const map = new Map<string, PhotoAsset>();
    for (const entry of chosen) {
      const asset = known.current.get(entry);
      if (asset) {
        map.set(entry, asset);
      }
    }
    onConfirm(chosen, map);
  };

  const press = (asset: PhotoAsset) => {
    if (!isMultiple) {
      confirm([asset.id]);
      return;
    }
    const next = toggleSelection(selection, asset.id, limit);
    if (next.length === selection.length && !selection.includes(asset.id)) {
      return;
    }
    setSelection(next);
    announcePolite(
      formatCountMessage(
        strings,
        strings.photosSelected,
        next.length,
        strings.photosSelectedOne,
      ),
    );
  };

  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    if (next > 0 && next !== width) {
      setWidth(next);
    }
  };

  const canManage = library.canPresentLimitedPicker();
  const manageItems = [
    {
      label: strings.photoSelectMore,
      onClick: () => {
        if (canManage) {
          void library.presentLimitedPicker();
        } else {
          onSystemPicker();
        }
      },
    },
    {
      label: strings.openSettings,
      onClick: () => void Linking.openSettings().catch(() => undefined),
    },
  ];

  const header = (
    <View style={s.header}>
      <View style={s.headerSide}>
        <Button
          label={strings.cancel}
          variant="ghost"
          size="sm"
          onClick={onCancel}
        />
      </View>
      {form === 'grid' && albums.length > 0 ? (
        <DropdownMenu
          button={{
            label: album?.title ?? strings.photoRecents,
            variant: 'ghost',
            size: 'sm',
          }}
          items={[
            {label: strings.photoRecents, onClick: () => setAlbum(null)},
            ...albums.map(entry => ({
              id: entry.id,
              label: entry.title,
              description: formatNumber(strings, entry.count),
              onClick: () => setAlbum(entry),
            })),
          ]}
          {...(id !== undefined ? {id: `${id}-albums`} : null)}
        />
      ) : (
        <RNText
          style={s.title}
          numberOfLines={1}
          accessibilityRole="header"
          {...textRamp('label')}>
          {form === 'grid' ? strings.photoRecents : label}
        </RNText>
      )}
      <View style={[s.headerSide, s.headerEnd]}>
        {isMultiple && form === 'grid' ? (
          <Button
            label={
              selection.length > 0
                ? formatCountMessage(
                    strings,
                    strings.photoAddCount,
                    selection.length,
                  )
                : strings.add
            }
            variant="primary"
            size="sm"
            isDisabled={!changed}
            onClick={() => confirm(selection)}
          />
        ) : null}
      </View>
    </View>
  );

  const renderCell = (asset: PhotoAsset) => {
    const place = selection.indexOf(asset.id);
    const isSelected = place >= 0;
    const tooLong =
      asset.mediaType === 'video' && isTooLong(asset.duration, bound);
    const isUnavailable = tooLong || (isMultiple && isFull && !isSelected);
    const hint =
      tooLong && bound !== undefined
        ? formatMessage(strings.videoTooLong, {duration: formatDuration(bound)})
        : undefined;
    return (
      <Pressable
        key={asset.id}
        onPress={() => press(asset)}
        disabled={isUnavailable}
        accessible
        accessibilityRole="button"
        accessibilityLabel={cellLabel(strings, asset)}
        {...(hint !== undefined ? {accessibilityHint: hint} : null)}
        accessibilityState={{selected: isSelected, disabled: isUnavailable}}
        {...(isSelected && isMultiple
          ? {accessibilityValue: {text: orderLabel(strings, place + 1)}}
          : null)}
        {...(id !== undefined ? {testID: `${id}-photo-${asset.id}`} : null)}
        style={[
          s.cell,
          {width: cell, height: cell},
          isUnavailable && s.unavailable,
        ]}>
        <Thumbnail assetId={asset.id} style={s.fill} />
        {asset.mediaType === 'video' ? (
          <View style={s.duration}>
            <RNText style={s.durationText} {...textRamp('supporting')}>
              {formatDuration(asset.duration)}
            </RNText>
          </View>
        ) : null}
        {isSelected && isMultiple ? (
          <>
            <View style={s.selectedRing} />
            <View style={s.badge}>
              <RNText style={s.badgeText} {...textRamp('supporting')}>
                {place + 1}
              </RNText>
            </View>
          </>
        ) : null}
      </Pressable>
    );
  };

  let body: React.ReactNode;
  if (form !== 'grid') {
    body = (
      <View
        style={s.empty}
        {...(id !== undefined ? {testID: `${id}-photos-${form}`} : null)}>
        <RNText style={s.emptyTitle} {...textRamp('label')}>
          {form === 'off'
            ? strings.photoAccessOff
            : strings.photoAccessRestricted}
        </RNText>
        {form === 'off' ? (
          <Button
            label={strings.openSettings}
            variant="secondary"
            onClick={() => void Linking.openSettings().catch(() => undefined)}
          />
        ) : null}
        <Button
          label={strings.choosePhotos}
          variant={form === 'off' ? 'ghost' : 'secondary'}
          onClick={onSystemPicker}
        />
      </View>
    );
  } else {
    body = (
      <View style={s.body} onLayout={onLayout}>
        {access === 'limited' ? (
          <View
            style={s.notice}
            {...(id !== undefined ? {testID: `${id}-photos-limited`} : null)}>
            <RNText style={s.noticeText} {...textRamp('supporting')}>
              {strings.photoLimitedNotice}
            </RNText>
            <DropdownMenu
              button={{
                label: strings.photoManage,
                variant: 'secondary',
                size: 'sm',
              }}
              items={manageItems}
            />
          </View>
        ) : null}
        {isLoaded && assets.length === 0 ? (
          <View style={s.empty}>
            <RNText style={s.emptyTitle} {...textRamp('label')}>
              {strings.photoNone}
            </RNText>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={row => row.key}
            renderItem={({item}) => (
              <View style={s.row}>{item.assets.map(renderCell)}</View>
            )}
            getItemLayout={(_, index) => ({
              length: cell + PHOTO_GRID_GAP,
              offset: (cell + PHOTO_GRID_GAP) * index,
              index,
            })}
            extraData={selection}
            onEndReached={() => {
              if (!isDone) {
                void load(false, pageSize);
              }
            }}
            onEndReachedThreshold={1.5}
            initialNumToRender={
              Math.ceil(window.height / Math.max(cell, 1)) + 1
            }
            windowSize={5}
            maxToRenderPerBatch={4}
            {...(id !== undefined ? {testID: `${id}-photos-grid`} : null)}
          />
        )}
      </View>
    );
  }

  return (
    <BottomSheetBody
      isOpen={isOpen}
      onOpenChange={open => {
        if (!open) {
          onCancel();
        }
      }}
      label={label}
      height="tall"
      bodyLayout="fixed"
      padding={0}
      closeButton="own"
      header={header}
      {...(id !== undefined ? {id: `${id}-photos`} : null)}>
      {body}
    </BottomSheetBody>
  );
}
