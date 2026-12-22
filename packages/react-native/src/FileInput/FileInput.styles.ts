// Copyright (c) Meta Platforms, Inc. and affiliates.

// FileInput styles (rn-library.md section 4; proposal B §2.2). The input-mode trigger is B07's field control box
// (useFieldStyles: border, fill, element height, status border, disabled fill); this table adds the dropzone (core
// `styles.dropzone`: a taller dashed box, centred column, `space.s6` block / `space.s4` inline padding), the trigger's
// words, the not-available note (supporting text in textSecondary) and the chosen-file list (library addition: core
// lists the names in the trigger). The list is an inset group: the field's border and `radius.container`, one row per
// file at the touch floor, a leading `elementLg` square (the image itself, or a glyph tile on `backgroundMuted`), the
// name in body text, size and kind in supporting text, the remove button trailing, hairline separators between rows.
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

/** core: the upload glyph leads the trigger; sm in the input box, md in the dropzone. */
export const FILE_INPUT_ICON = 'upload' as const;
export const FILE_INPUT_ICON_SLOT = {input: 'sm', dropzone: 'md'} as const;
/** The remove button beside each file row (B03 IconButton). */
export const FILE_REMOVE_ICON = 'close' as const;
/** The glyph a row draws when it has no image to show: by kind, anything that is not media a document. */
export const FILE_KIND_ICONS = {
  image: 'photo',
  video: 'video',
  audio: 'speakerWave',
  document: 'file',
} as const;
/** The source menu's row icons (SF Symbols / Material through the platform's symbol table). */
export const FILE_SOURCE_ICONS = {
  photos: 'photo',
  camera: 'camera',
  files: 'folder',
} as const;

export const useFileInputStyles = createStyles(a => {
  const t = a.tokens;
  const c = t.color;
  const thumb = a.scaled(t.size.elementLg);
  return {
    dropzone: {
      flexDirection: 'column',
      justifyContent: 'center',
      borderStyle: 'dashed',
      paddingVertical: t.space.s6,
      paddingHorizontal: t.space.s4,
      gap: t.space.s2,
    },
    placeholder: {
      ...textStyle(a, 'body'),
      color: c.textSecondary,
      flexShrink: 1,
    },
    /** Input mode: the words take the row, so the spinner and the status icon sit at the trailing edge (core). */
    wordsInput: {flexGrow: 1},
    chosen: {color: c.textPrimary},
    disabledWords: {color: c.textDisabled},
    icon: {color: c.iconSecondary},
    note: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      marginTop: t.space.s1,
    },
    files: {
      marginTop: t.space.s2,
      borderWidth: t.size.borderWidth,
      borderColor: c.border,
      borderRadius: t.radius.container,
      backgroundColor: c.backgroundSurface,
      overflow: 'hidden',
    },
    fileRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.s3,
      minHeight: Math.max(MIN_TOUCH_TARGET, thumb + 2 * t.space.s2),
      paddingVertical: t.space.s2,
      paddingStart: t.space.s3,
      paddingEnd: t.space.s1,
    },
    /** The hairline between rows, inset to the words (iOS list separators; Material list dividers run inset too). */
    separator: {
      height: t.size.borderWidth,
      backgroundColor: c.border,
      marginStart: t.space.s3 + thumb + t.space.s3,
    },
    thumb: {
      width: thumb,
      height: thumb,
      borderRadius: t.radius.inner,
      overflow: 'hidden',
      backgroundColor: c.backgroundMuted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    thumbImage: {width: thumb, height: thumb},
    glyph: {color: c.iconSecondary},
    fileText: {flexShrink: 1, flexGrow: 1, gap: t.space.s0_5},
    fileName: {...textStyle(a, 'body'), color: c.textPrimary},
    fileSize: {...textStyle(a, 'supporting'), color: c.textSecondary},
    fileDisabled: {color: c.textDisabled},
    /** IconButton sits at its row's top by itself; the slot centres it on the row. */
    removeSlot: {justifyContent: 'center', alignSelf: 'stretch'},
  };
});

/** The space between grid cells: the hairline gap the system photo grids use. */
export const PHOTO_GRID_GAP = 2;

// The photo grid sheet (./internal/PhotoGrid.tsx): a header row (Cancel, the album title, Add with its count), the
// limited-access notice, square cells (the thumbnail filling it on backgroundMuted; a video's length bottom-trailing on
// a scrim; the selection ring and its order badge in the accent), and the access-off notice centred in the body.
export const usePhotoGridStyles = createStyles(a => {
  const t = a.tokens;
  const c = t.color;
  const badge = a.scaled(t.size.elementSm);
  return {
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: t.space.s2,
      minHeight: MIN_TOUCH_TARGET,
      paddingHorizontal: t.space.s2,
    },
    headerSide: {flexBasis: 0, flexGrow: 1, flexDirection: 'row'},
    headerEnd: {justifyContent: 'flex-end'},
    title: {
      ...textStyle(a, 'label'),
      color: c.textPrimary,
      textAlign: 'center',
      flexShrink: 1,
    },
    notice: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.s2,
      paddingVertical: t.space.s2,
    },
    noticeText: {
      ...textStyle(a, 'supporting'),
      color: c.textSecondary,
      flexShrink: 1,
      flexGrow: 1,
    },
    body: {flex: 1},
    row: {
      flexDirection: 'row',
      gap: PHOTO_GRID_GAP,
      marginBottom: PHOTO_GRID_GAP,
    },
    cell: {backgroundColor: c.backgroundMuted, overflow: 'hidden'},
    fill: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
    unavailable: {opacity: 0.4},
    selectedRing: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      borderWidth: 3,
      borderColor: c.accent,
    },
    badge: {
      position: 'absolute',
      top: t.space.s1,
      end: t.space.s1,
      minWidth: badge,
      height: badge,
      borderRadius: badge / 2,
      paddingHorizontal: t.space.s1,
      backgroundColor: c.accent,
      borderWidth: 1.5,
      borderColor: c.onAccent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    badgeText: {
      ...textStyle(a, 'supporting'),
      color: c.onAccent,
      fontWeight: '600',
    },
    duration: {
      position: 'absolute',
      bottom: 0,
      end: 0,
      start: 0,
      paddingHorizontal: t.space.s1,
      paddingVertical: t.space.s0_5,
      backgroundColor: c.overlay,
      alignItems: 'flex-end',
    },
    durationText: {...textStyle(a, 'supporting'), color: c.onDark},
    empty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.s3,
      padding: t.space.s6,
    },
    emptyTitle: {
      ...textStyle(a, 'label'),
      color: c.textPrimary,
      textAlign: 'center',
    },
    progress: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.space.s2,
      marginTop: t.space.s2,
    },
    progressBar: {flexGrow: 1, flexShrink: 1},
  };
});
