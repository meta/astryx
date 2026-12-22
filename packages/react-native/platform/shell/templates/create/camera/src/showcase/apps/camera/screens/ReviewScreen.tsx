// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Photo review (`Review`, a full-screen modal, dark through MediaTheme): this session's shots in a library Pager,
 * opened at the shot the thumbnail showed (the newest). Header: the position ("2 of 5") and when it was taken, then
 * Close (screen-reader order: title, Close, content — R45). Bottom toolbar (library Toolbar of IconButtons): Share
 * (the system share sheet through React Native's Share), Favorite (a toggle: heart / filled heart), Info (a library
 * BottomSheet with a controlled `detentIndex`: a 45% stop and full height) and Delete (an action sheet — HIG: choices
 * after an intentional action, destructive first, Cancel last — composed from BottomSheet and Buttons, as the library
 * has no action-sheet preset). Deleting the last shot closes review. Simulated shots draw their scenery with
 * PlaceholderArt; shots from a camera load their file through the library Image.
 */
import React from 'react';
import {View} from 'react-native';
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
  Timestamp,
  Toolbar,
  useAnnounceOnChange,
  useHostServices,
} from '@astryxdesign/react-native';
import {Pager} from '../../../shared/Pager';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {
  FLASH_LABELS,
  facingLabel,
  formatDuration,
  formatZoom,
  MODE_LABELS,
  shotRatio,
} from '../data';
import type {CameraRootParams} from '../routes';
import {useCameraStore} from '../store';
import type {Shot} from '../store';
import {STRINGS} from '../strings';
import {ShotArt} from '../components/ShotArt';
import {useSafeAreaInsets} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

/** The Info sheet's stops, tallest first as BottomSheet counts them: 0 = full height, 1 = the 45% stop. */
export const INFO_SNAP_POINTS: readonly number[] = [0.45];
export const INFO_INITIAL_DETENT = 1;
/** The review toolbar's spacing step between neighbouring buttons (`space.s5`): see the R8 note at the Toolbar. */
export const REVIEW_TOOLBAR_GAP = 5;

const useReviewStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    root: {flex: 1, backgroundColor: color.backgroundBody},
    header: {
      minHeight: space.s11 + space.s4,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: space.s12 + space.s2,
    },
    close: {
      position: 'absolute',
      start: space.s2,
      top: 0,
      bottom: 0,
      justifyContent: 'center',
    },
    // The pager takes the height between the header and the toolbar; each page centres its shot in it. A page must not
    // flex: the pager's scroller sizes its content to the pages, so a flexed page (basis 0) collapses it to no height.
    pagerFrame: {flex: 1, justifyContent: 'center'},
    page: {justifyContent: 'center'},
    badge: {position: 'absolute', top: space.s3, start: space.s3},
    sheetBody: {gap: space.s3},
    actionSheet: {gap: space.s2},
  };
});

export function ReviewScreen({
  navigation,
  route,
}: StackScreenProps<CameraRootParams, 'Review'>): React.JSX.Element {
  return (
    <ReviewBody
      initialShotId={route.params?.shotId}
      onClose={() => navigation.goBack()}
    />
  );
}

function ReviewSurface({
  children,
  insets,
}: {
  children?: React.ReactNode;
  insets?: {top: number; bottom: number; left: number; right: number};
}): React.JSX.Element {
  return (
    <MediaTheme mode="dark">
      <ReviewSurfaceFrame insets={insets}>{children}</ReviewSurfaceFrame>
    </MediaTheme>
  );
}

function ReviewSurfaceFrame({
  children,
  insets,
}: {
  children?: React.ReactNode;
  insets?: {top: number; bottom: number; left: number; right: number};
}): React.JSX.Element {
  const s = useReviewStyles();
  const padding = insets
    ? {
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
        paddingStart: insets.left,
        paddingEnd: insets.right,
      }
    : null;
  return (
    <View style={[s.root, padding]} testID="camera-review">
      {children}
    </View>
  );
}

function shotAlt(shot: Shot, index: number, count: number): string {
  const time = new Date(shot.photo.takenAt).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
  return shot.kind === 'video'
    ? formatMessage(STRINGS.videoAlt, {
        index,
        count,
        duration: formatDuration(shot.durationMs),
        time,
      })
    : formatMessage(STRINGS.photoAlt, {
        index,
        count,
        mode: MODE_LABELS[shot.mode],
        time,
      });
}

function ReviewBody({
  initialShotId,
  onClose,
}: {
  initialShotId: string | undefined;
  onClose: () => void;
}): React.JSX.Element {
  const s = useReviewStyles();
  const insets = useSafeAreaInsets();
  const hostServices = useHostServices();
  const {state, dispatch} = useCameraStore();
  const shots = state.shots;
  const [page, setPage] = React.useState(() => {
    const index = shots.findIndex(shot => shot.id === initialShotId);
    return (index >= 0 ? index : shots.length - 1) + 1;
  });
  const [isInfoOpen, setInfoOpen] = React.useState(false);
  const [infoDetent, setInfoDetent] = React.useState(INFO_INITIAL_DETENT);
  const [isDeleteOpen, setDeleteOpen] = React.useState(false);
  const [announcement, setAnnouncement] = React.useState<string | undefined>(
    undefined,
  );
  useAnnounceOnChange(announcement);

  const count = shots.length;
  const index = Math.min(Math.max(1, page), Math.max(1, count));
  const shot = shots[index - 1];

  // Nothing left to review (the last shot was deleted): close.
  React.useEffect(() => {
    if (count === 0) {
      onClose();
    }
  }, [count, onClose]);

  if (!shot) {
    return <ReviewSurface />;
  }

  const share = () => {
    const {photo} = shot;
    const message = photo.isSimulated
      ? STRINGS.shareSimulated
      : formatMessage(STRINGS.shareMessage, {
          width: photo.width,
          height: photo.height,
        });
    hostServices.share.share(photo.uri ? {url: photo.uri, message} : {message});
  };
  const toggleFavorite = (next: boolean) => {
    dispatch({type: 'toggleFavorite', id: shot.id});
    setAnnouncement(next ? STRINGS.favorited : STRINGS.unfavorited);
  };
  const confirmDelete = () => {
    setDeleteOpen(false);
    dispatch({type: 'delete', id: shot.id});
    setPage(current => Math.max(1, Math.min(current, count - 1)));
    setAnnouncement(STRINGS.deleted);
  };
  const isVideo = shot.kind === 'video';

  return (
    <>
      <ReviewSurface insets={insets}>
        <View style={s.header}>
          <Heading level={6} accessibilityLevel={1} id="camera-review-title">
            {formatMessage(STRINGS.reviewTitle, {index, count})}
          </Heading>
          <Timestamp
            value={new Date(shot.photo.takenAt).toISOString()}
            format="relative_short"
            hasTooltip={false}
          />
          <View style={s.close}>
            <IconButton
              id="camera-review-close"
              label={STRINGS.close}
              icon="close"
              variant="ghost"
              onClick={onClose}
            />
          </View>
        </View>
        <View style={s.pagerFrame} testID="camera-review-pager-frame">
          <Pager
            id="camera-review-pager"
            label={STRINGS.review}
            page={index}
            onPageChange={setPage}>
            {shots.map((item, position) => (
              <View
                key={item.id}
                style={s.page}
                testID={`camera-review-page-${item.id}`}>
                <ShotArt
                  shot={item}
                  alt={shotAlt(item, position + 1, count)}
                  ratio={shotRatio(
                    item.mode,
                    item.photo.width,
                    item.photo.height,
                  )}
                  fit="contain"
                  id={`camera-review-art-${item.id}`}
                />
                {item.kind === 'video' ? (
                  <View style={s.badge} pointerEvents="none">
                    <Badge
                      label={formatDuration(item.durationMs)}
                      icon="video"
                      variant="neutral"
                    />
                  </View>
                ) : item.isLive ? (
                  <View style={s.badge} pointerEvents="none">
                    <Badge
                      label={STRINGS.livePhoto}
                      icon="camera:live"
                      variant="neutral"
                    />
                  </View>
                ) : null}
              </View>
            ))}
          </Pager>
        </View>
        <Toolbar
          id="camera-review-toolbar"
          label={STRINGS.reviewActions}
          variant="transparent"
          // Favorite and Info sit side by side: 20 pt apart keeps 8 pt between their 44 pt hit regions (R8).
          gap={REVIEW_TOOLBAR_GAP}
          startContent={
            <IconButton
              id="camera-review-share"
              label={STRINGS.share}
              icon="share"
              variant="ghost"
              onClick={share}
            />
          }
          centerContent={
            <>
              <IconButton
                id="camera-review-favorite"
                label={STRINGS.favorite}
                icon="heart"
                pressedIcon="heartFill"
                variant="ghost"
                isPressed={shot.isFavorite}
                onPressedChange={toggleFavorite}
              />
              <IconButton
                id="camera-review-info"
                label={STRINGS.info}
                icon="camera:info"
                variant="ghost"
                onClick={() => {
                  setInfoDetent(INFO_INITIAL_DETENT);
                  setInfoOpen(true);
                }}
              />
            </>
          }
          endContent={
            <IconButton
              id="camera-review-delete"
              label={STRINGS.delete}
              icon="trash"
              variant="ghost"
              onClick={() => setDeleteOpen(true)}
            />
          }
        />
      </ReviewSurface>
      <BottomSheet
        id="camera-review-info-sheet"
        label={STRINGS.infoTitle}
        isOpen={isInfoOpen}
        onOpenChange={setInfoOpen}
        height="tall"
        snapPoints={INFO_SNAP_POINTS}
        detentIndex={infoDetent}
        onDetentChange={setInfoDetent}
        padding={4}>
        <View style={s.sheetBody}>
          <Heading level={5}>{STRINGS.infoTitle}</Heading>
          <MetadataList columns="single" label={{position: 'start'}}>
            <MetadataListItem label={STRINGS.infoTaken}>
              <Timestamp
                value={new Date(shot.photo.takenAt).toISOString()}
                format="date_time"
                hasTooltip={false}
              />
            </MetadataListItem>
            <MetadataListItem label={STRINGS.infoMode}>
              <Text>
                {[
                  MODE_LABELS[shot.mode],
                  shot.isLive ? STRINGS.livePhotoOn : null,
                  shot.isHdr ? STRINGS.hdrOn : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </MetadataListItem>
            {isVideo ? (
              <MetadataListItem label={STRINGS.infoDuration}>
                <Text>{formatDuration(shot.durationMs)}</Text>
              </MetadataListItem>
            ) : null}
            <MetadataListItem label={STRINGS.infoSize}>
              <Text>
                {formatMessage(STRINGS.infoSizeValue, {
                  width: shot.photo.width,
                  height: shot.photo.height,
                  megapixels:
                    Math.round((shot.photo.width * shot.photo.height) / 1e5) /
                    10,
                })}
              </Text>
            </MetadataListItem>
            <MetadataListItem label={STRINGS.infoLens}>
              <Text>
                {formatMessage(STRINGS.infoLensValue, {
                  facing: facingLabel(shot.facing),
                  zoom: formatZoom(shot.zoom),
                })}
              </Text>
            </MetadataListItem>
            <MetadataListItem label={STRINGS.infoFlash}>
              <Text>{FLASH_LABELS[shot.flash]}</Text>
            </MetadataListItem>
            <MetadataListItem label={STRINGS.infoSource}>
              <Text>
                {shot.photo.isSimulated
                  ? STRINGS.infoSourceSimulated
                  : STRINGS.infoSourceCamera}
              </Text>
            </MetadataListItem>
            {shot.photo.uri ? (
              <MetadataListItem label={STRINGS.infoFile}>
                <Text type="supporting" maxLines={2}>
                  {shot.photo.uri.split('/').pop() ?? shot.photo.uri}
                </Text>
              </MetadataListItem>
            ) : null}
          </MetadataList>
        </View>
      </BottomSheet>
      <BottomSheet
        id="camera-review-delete-sheet"
        label={isVideo ? STRINGS.deleteVideo : STRINGS.deletePhoto}
        isOpen={isDeleteOpen}
        onOpenChange={setDeleteOpen}
        height="hug"
        padding={4}
        closeButton="hidden">
        <View style={s.actionSheet}>
          <Text type="supporting" color="secondary" justify="center">
            {isVideo ? STRINGS.deleteVideoTitle : STRINGS.deleteTitle}
          </Text>
          <Button
            id="camera-review-confirm-delete"
            label={isVideo ? STRINGS.deleteVideo : STRINGS.deletePhoto}
            variant="destructive"
            width="fill"
            onClick={confirmDelete}
          />
          <Button
            id="camera-review-cancel-delete"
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
