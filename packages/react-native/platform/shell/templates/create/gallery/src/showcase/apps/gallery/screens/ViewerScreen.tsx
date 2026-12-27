// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The photo viewer (`Viewer`, a transparent modal over the grid, dark through MediaTheme). It grows out of the tapped
 * thumbnail and shrinks back into it (`_standins/ZoomPager`): swipe between photos, pinch or double-tap to zoom, drag
 * down to close, swipe up for Info, one tap to hide or show the chrome.
 *
 * - Top: Close, then the day as the title and the time under it, on a backdrop so they and the status bar stay legible
 *   over the photo (screen-reader order: title, Close, photo — R45).
 * - Bottom: the library Toolbar of IconButtons — Share (React Native's Share), Favourite (a toggle: heart / filled
 *   heart), Info (a library BottomSheet with a 45% stop and full height: date, camera, size, place, people, file) and
 *   Delete (an action sheet composed from BottomSheet and Buttons; deleting the last item closes the viewer).
 * - The person's photos: each page shows the native thumbnail at once and the full-size copy (`exportAssets` at the
 *   screen's pixel size) over it when written; copies more than one page away are let go, and all of them when the
 *   viewer closes. A video page keeps its thumbnail (no playback). Favourite and Delete stay in this session (the photo library is never written).
 * - Screen readers: the photo is one adjustable element (swipe up/down for the next or previous photo) with Zoom in,
 *   Zoom out and escape to close; the chrome stays reachable.
 */
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BackHandler,
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Badge,
  BottomSheet,
  Button,
  Heading,
  IconButton,
  MediaTheme,
  MetadataList,
  MetadataListItem,
  Text,
  Toolbar,
  useAnnounceOnChange,
  useAstryx,
  useFloatingInsets,
  useHostServices,
} from '@astryxdesign/react-native';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {MIN_TOUCH_TARGET} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {
  fileName,
  formatDuration,
  PEOPLE,
  photoDay,
  photoRatio,
  photoTime,
  PLACES,
  scopePhotos,
} from '../data';
import type {Photo} from '../data';
import type {GalleryRootParams} from '../routes';
import {useGalleryStore} from '../store';
import {STRINGS} from '../strings';
import {PhotoThumbnail} from '@astryxdesign/react-native/photos';
import {ExportWindow, screenPixels} from '../../../shared/devicePhotos';
import {ZoomPager} from '../_standins/ZoomPager';
import type {ZoomPagerHandle} from '../_standins/ZoomPager';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** The Info sheet's stops, tallest first as BottomSheet counts them: 0 = full height, 1 = the 45% stop. */
export const INFO_SNAP_POINTS: readonly number[] = [0.45];
export const INFO_INITIAL_DETENT = 1;
/** The toolbar's spacing step (`space.s2`): the 48 pt glass circles keep 8 pt apart (R8). */
export const VIEWER_TOOLBAR_GAP = 2;

const useViewerStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    top: {position: 'absolute', top: space.s0, start: space.s0, end: space.s0},
    // Close is a 44 pt glass circle 16 pt from the edge, the Photos viewer's Back (Showcase icon-button references); the
    // title keeps clear of it on both sides, at any text size (the circle grows with the text).
    header: {
      minHeight: MIN_TOUCH_TARGET,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal:
        space.s4 * 2 + Math.max(MIN_TOUCH_TARGET, a.scaled(MIN_TOUCH_TARGET)),
    },
    close: {
      position: 'absolute',
      start: space.s4,
      top: space.s0,
      bottom: space.s0,
      justifyContent: 'center',
    },
    bottom: {
      position: 'absolute',
      bottom: space.s0,
      start: space.s0,
      end: space.s0,
    },
    badge: {position: 'absolute', top: space.s3, start: space.s3},
    sheetBody: {gap: space.s3},
    actionSheet: {gap: space.s2},
    fill: {flex: 1},
  };
});

/**
 * The top bar's own backdrop over the photo (the status bar, the day and the time stay legible over any picture): the
 * media theme's body colour, mostly opaque, as the photo viewers' bar material. A component, so it reads the media
 * theme it is drawn in (the screen's own styles resolve in the app's theme, light in light mode).
 */
function TopBackdrop(): React.JSX.Element {
  const a = useAstryx();
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        {backgroundColor: a.tokens.color.backgroundBody, opacity: 0.78},
      ]}
      pointerEvents="none"
      testID="gallery-viewer-top-backdrop"
    />
  );
}

/** A photo from the person's library on a viewer page: the native thumbnail at once, the full-size copy over it when written. */
function DevicePhoto({
  assetId,
  exports,
}: {
  assetId: string;
  exports: ExportWindow;
}): React.JSX.Element {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let current = true;
    void exports.request(assetId).then(file => {
      if (current) {
        setUri(file);
      }
    });
    return () => {
      current = false;
    };
  }, [assetId, exports]);
  return (
    <View style={StyleSheet.absoluteFill}>
      <PhotoThumbnail
        assetId={assetId}
        contentMode="contain"
        style={StyleSheet.absoluteFill}
      />
      {uri !== null ? (
        <Image
          source={{uri}}
          style={StyleSheet.absoluteFill}
          resizeMode="contain"
          testID="gallery-viewer-full-size"
        />
      ) : null}
    </View>
  );
}

/** Whether the viewer's count is a floor: the library still pages, or loaded more items after the viewer opened. Pure; exported for tests. */
export function isCountOpen(
  hasMore: boolean,
  libraryLength: number,
  openedLength: number,
): boolean {
  return hasMore || libraryLength > openedLength;
}

function nextFrame(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => resolve()));
}

/** A photo's contain-fit frame in a window of `width` × `height`. */
export function containSize(
  photo: Photo,
  width: number,
  height: number,
): {width: number; height: number} {
  const ratio = photoRatio(photo);
  const w = Math.min(width, height * ratio);
  return {width: w, height: w / ratio};
}

export function ViewerScreen({
  navigation,
  route,
}: StackScreenProps<GalleryRootParams, 'Viewer'>): React.JSX.Element {
  const hostServices = useHostServices();
  const a = useAstryx();
  const s = useViewerStyles();
  const insets = useSafeAreaInsets();
  const floating = useFloatingInsets();
  const {width, height} = useWindowDimensions();
  const {state, dispatch, hero, library, photoLibrary} = useGalleryStore();
  const {scope, photoId, from} = route.params;
  // The items as the viewer opened, less any deleted since (favouriting must not reorder a Favourites album under the finger).
  const [opened] = useState(() =>
    scopePhotos(scope, state.favorites, state.deleted, library.photos),
  );
  // The person's library as long as it was when the viewer opened: more items loaded since, or more pages to come,
  // make the count a floor.
  const [openedLibraryLength] = useState(() => library.photos.length);
  const exports = useMemo(
    () =>
      new ExportWindow(photoLibrary.api, photoLibrary.files, screenPixels()),
    [photoLibrary],
  );
  const photos = useMemo(
    () => opened.filter(photo => state.deleted[photo.id] !== true),
    [opened, state.deleted],
  );
  const [index, setIndex] = useState(() =>
    Math.max(
      0,
      photos.findIndex(photo => photo.id === photoId),
    ),
  );
  const [isChromeShown, setChromeShown] = useState(true);
  const [isInfoOpen, setInfoOpen] = useState(false);
  const [infoDetent, setInfoDetent] = useState(INFO_INITIAL_DETENT);
  const [isDeleteOpen, setDeleteOpen] = useState(false);
  const [announcement, setAnnouncement] = useState<string | undefined>(
    undefined,
  );
  useAnnounceOnChange(announcement);
  const pager = useRef<ZoomPagerHandle>(null);
  const isOpened = useRef(false);

  const count = photos.length;
  const at = Math.min(index, Math.max(0, count - 1));
  const photo = photos[at];

  // Full-size copies of the person's photos: kept for the page in view and its neighbours, all removed on close.
  useEffect(() => {
    exports.keep(
      [photos[at - 1], photos[at], photos[at + 1]].flatMap(item =>
        item?.assetId !== undefined && item.kind === 'photo'
          ? [item.assetId]
          : [],
      ),
    );
  }, [exports, photos, at]);
  useEffect(() => () => exports.releaseAll(), [exports]);

  // The thumbnail of the photo in view is "lifted" (hidden in the grid) once the open finishes.
  useEffect(() => {
    if (isOpened.current && photo) {
      hero.lift(photo.id);
    }
  }, [hero, photo]);
  useEffect(() => () => hero.lift(null), [hero]);

  const close = useCallback(() => pager.current?.close(), []);
  const onClosed = useCallback(() => navigation.goBack(), [navigation]);
  const closeTarget = useCallback(async () => {
    if (!photo) {
      return null;
    }
    // A hidden status bar comes back first: its return moves the grid's safe area, so measure after it settles.
    if (!isChromeShown) {
      setChromeShown(true);
      await new Promise<void>(resolve =>
        setTimeout(() => resolve(), a.tokens.motion.medium),
      );
    }
    hero.reveal(photo.id);
    await nextFrame();
    await nextFrame();
    const rect = await hero.measure(photo.id);
    hero.lift(null);
    return rect && rect.y + rect.height > 0 && rect.y < height ? rect : null;
  }, [hero, photo, height, isChromeShown, a.tokens.motion.medium]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        close();
        return true;
      },
    );
    return () => subscription.remove();
  }, [close]);
  useEffect(() => {
    if (count === 0) {
      navigation.goBack();
    }
  }, [count, navigation]);
  // The status bar is light over the dark viewer and hides with the chrome (the native stack owns it).
  // On iOS a transparent modal does not take the status bar, so the grid page under it applies this (GalleryHero).
  useEffect(() => {
    navigation.setOptions({
      statusBarStyle: 'light',
      statusBarHidden: !isChromeShown,
      statusBarAnimation: 'fade',
    });
    hero.setViewerBar(isChromeShown ? 'shown' : 'hidden');
  }, [navigation, isChromeShown, hero]);
  useEffect(() => () => hero.setViewerBar('none'), [hero]);

  if (!photo) {
    return <View />;
  }

  const date = photoDay(photo);
  const time = photoTime(photo);
  const when = time ? `${date}, ${time}` : date;
  const isVideo = photo.kind === 'video';
  const isDevice = photo.assetId !== undefined;
  const isFavorite = state.favorites[photo.id] === true;
  // The person's library has no total until paging reaches its end (the photos entry pages with no count): a floor.
  const position = formatMessage(
    photo.assetId !== undefined &&
      isCountOpen(library.hasMore, library.photos.length, openedLibraryLength)
      ? STRINGS.viewerPositionMore
      : STRINGS.viewerPosition,
    {index: at + 1, count},
  );
  const alt = isVideo
    ? formatMessage(STRINGS.videoAlt, {
        duration: formatDuration(photo.durationMs),
        date: when,
      })
    : formatMessage(STRINGS.photoAlt, {date: when});

  const share = () => {
    hostServices.share.share({
      message: formatMessage(STRINGS.shareMessage, {
        width: photo.width,
        height: photo.height,
      }),
    });
  };
  const toggleFavorite = (next: boolean) => {
    dispatch({type: 'favorite', ids: [photo.id], value: next});
    setAnnouncement(next ? STRINGS.favorited : STRINGS.unfavorited);
  };
  const openInfo = () => {
    setInfoDetent(INFO_INITIAL_DETENT);
    setInfoOpen(true);
  };
  const confirmDelete = () => {
    setDeleteOpen(false);
    dispatch({type: 'delete', ids: [photo.id]});
    setIndex(current => Math.max(0, Math.min(current, count - 2)));
    setAnnouncement(STRINGS.deleted);
  };

  const chrome = (
    <View style={s.fill} pointerEvents="box-none">
      <View style={[s.top, {paddingTop: insets.top}]}>
        <TopBackdrop />
        <View style={s.header}>
          <Heading
            level={6}
            accessibilityLevel={1}
            id="gallery-viewer-title"
            maxLines={1}>
            {date}
          </Heading>
          <Text type="supporting" maxLines={1}>
            {time}
          </Text>
          <View style={s.close}>
            <IconButton
              id="gallery-viewer-close"
              label={STRINGS.close}
              icon="close"
              variant="ghost"
              surface="glass"
              onClick={close}
            />
          </View>
        </View>
      </View>
      {isVideo ? (
        <View
          style={[
            s.badge,
            {top: insets.top + a.tokens.space.s12 + a.tokens.space.s4},
          ]}
          pointerEvents="none">
          <Badge
            label={formatDuration(photo.durationMs)}
            icon="video"
            variant="neutral"
          />
        </View>
      ) : null}
      {/* The toolbar's 48 pt glass circles sit concentric with the display's corners (28 pt in on a Face ID iPhone), the
          Photos viewer's toolbar; the Toolbar's own padding (space.s4 inline, space.s2 block) is part of that inset. */}
      <View
        style={[
          s.bottom,
          {
            paddingHorizontal: Math.max(
              0,
              floating.corner(floating.side.floating) - a.tokens.space.s4,
            ),
            paddingBottom: Math.max(
              0,
              floating.bottom(floating.side.floating) - a.tokens.space.s2,
            ),
          },
        ]}>
        <Toolbar
          id="gallery-viewer-toolbar"
          label={STRINGS.viewerActions}
          variant="transparent"
          gap={VIEWER_TOOLBAR_GAP}
          startContent={
            <IconButton
              id="gallery-viewer-share"
              label={STRINGS.share}
              icon="share"
              variant="ghost"
              surface="glass"
              size="xl"
              onClick={share}
            />
          }
          centerContent={
            <>
              <IconButton
                id="gallery-viewer-favorite"
                label={STRINGS.favorite}
                icon="heart"
                pressedIcon="heartFill"
                variant="ghost"
                surface="glass"
                size="xl"
                isPressed={isFavorite}
                onPressedChange={toggleFavorite}
              />
              <IconButton
                id="gallery-viewer-info"
                label={STRINGS.info}
                icon="info"
                variant="ghost"
                surface="glass"
                size="xl"
                onClick={openInfo}
              />
            </>
          }
          endContent={
            <IconButton
              id="gallery-viewer-delete"
              label={STRINGS.delete}
              icon="trash"
              variant="ghost"
              surface="glass"
              size="xl"
              onClick={() => setDeleteOpen(true)}
            />
          }
        />
      </View>
    </View>
  );

  return (
    <>
      <MediaTheme mode="dark">
        <ViewerSurface>
          {backdrop => (
            <ZoomPager
              ref={pager}
              count={count}
              index={at}
              onIndexChange={setIndex}
              contentSize={i => containSize(photos[i]!, width, height)}
              renderPage={i => {
                const item = photos[i]!;
                if (item.assetId === undefined) {
                  return <PlaceholderArt seed={item.seed} />;
                }
                // A video keeps its thumbnail (no playback here; exporting would re-encode or download a movie an Image cannot draw).
                return item.kind === 'photo' ? (
                  <DevicePhoto assetId={item.assetId} exports={exports} />
                ) : (
                  <PhotoThumbnail
                    assetId={item.assetId}
                    contentMode="contain"
                    style={StyleSheet.absoluteFill}
                  />
                );
              }}
              pageKey={i => photos[i]!.id}
              from={from ?? null}
              closeTarget={closeTarget}
              onOpened={() => {
                isOpened.current = true;
                hero.lift(photos[at]?.id ?? null);
              }}
              onClosed={onClosed}
              onTap={() => setChromeShown(shown => !shown)}
              onSwipeUp={openInfo}
              overlay={chrome}
              overlayVisible={isChromeShown}
              backdropColor={backdrop}
              label={`${alt}, ${position}`}
              hint={STRINGS.viewerHint}
              actionLabels={{
                next: STRINGS.next,
                previous: STRINGS.previous,
                zoomIn: STRINGS.zoomIn,
                zoomOut: STRINGS.zoomOut,
              }}
              testID="gallery-viewer"
            />
          )}
        </ViewerSurface>
      </MediaTheme>
      <BottomSheet
        id="gallery-info-sheet"
        label={STRINGS.infoTitle}
        isOpen={isInfoOpen}
        onOpenChange={setInfoOpen}
        height="tall"
        snapPoints={INFO_SNAP_POINTS}
        detentIndex={infoDetent}
        onDetentChange={setInfoDetent}
        padding={4}>
        {/* The sheet's label is its title (VoiceOver reads it once); no heading repeats it. */}
        <View style={s.sheetBody}>
          <MetadataList columns="single" label={{position: 'start'}}>
            <MetadataListItem label={STRINGS.infoTaken}>
              <Text>{when}</Text>
            </MetadataListItem>
            {isVideo ? (
              <MetadataListItem label={STRINGS.infoDuration}>
                <Text>{formatDuration(photo.durationMs)}</Text>
              </MetadataListItem>
            ) : isDevice ? null : (
              <MetadataListItem label={STRINGS.infoCamera}>
                <Text>
                  {formatMessage(STRINGS.infoCameraValue, {
                    lens: photo.lens,
                    aperture: photo.aperture,
                    iso: photo.iso,
                  })}
                </Text>
              </MetadataListItem>
            )}
            <MetadataListItem label={STRINGS.infoSize}>
              <Text>
                {isDevice
                  ? formatMessage(STRINGS.infoSizeDevice, {
                      width: photo.width,
                      height: photo.height,
                    })
                  : formatMessage(STRINGS.infoSizeValue, {
                      width: photo.width,
                      height: photo.height,
                      megapixels:
                        Math.round((photo.width * photo.height) / 1e5) / 10,
                      megabytes: Math.round(photo.bytes / 104857.6) / 10,
                    })}
              </Text>
            </MetadataListItem>
            {photo.placeId !== null ? (
              <MetadataListItem label={STRINGS.infoPlace}>
                <Text>{PLACES[photo.placeId]!}</Text>
              </MetadataListItem>
            ) : null}
            {photo.people.length > 0 ? (
              <MetadataListItem label={STRINGS.infoPeople}>
                <Text>
                  {photo.people.map(person => PEOPLE[person]!).join(', ')}
                </Text>
              </MetadataListItem>
            ) : null}
            {isDevice ? null : (
              <MetadataListItem label={STRINGS.infoFile}>
                <Text>{fileName(photo)}</Text>
              </MetadataListItem>
            )}
            <MetadataListItem label={STRINGS.infoSource}>
              <Text type="supporting" color="secondary">
                {isDevice ? STRINGS.infoSourceDevice : STRINGS.infoSourceValue}
              </Text>
            </MetadataListItem>
          </MetadataList>
        </View>
      </BottomSheet>
      <BottomSheet
        id="gallery-delete-sheet"
        label={isVideo ? STRINGS.deleteVideo : STRINGS.deletePhoto}
        isOpen={isDeleteOpen}
        onOpenChange={setDeleteOpen}
        height="hug"
        padding={4}>
        <View style={s.actionSheet}>
          <Text type="supporting" color="secondary" justify="center">
            {STRINGS.deleteTitle}
          </Text>
          <Button
            id="gallery-confirm-delete"
            label={isVideo ? STRINGS.deleteVideo : STRINGS.deletePhoto}
            variant="destructive"
            width="fill"
            onClick={confirmDelete}
          />
          <Button
            id="gallery-cancel-delete"
            label={STRINGS.cancel}
            variant="secondary"
            width="fill"
            onClick={() => setDeleteOpen(false)}
          />
        </View>
      </BottomSheet>
    </>
  );
}

/** Reads the media theme's body colour for the backdrop (the pager draws it under the pages). */
function ViewerSurface({
  children,
}: {
  children: (backdrop: string) => React.ReactNode;
}): React.JSX.Element {
  const a = useAstryx();
  // Modal to VoiceOver: the grid under the transparent modal is skipped.
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      {children(String(a.tokens.color.backgroundBody))}
    </View>
  );
}
