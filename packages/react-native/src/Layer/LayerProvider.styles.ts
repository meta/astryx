// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LayerProvider styles. The root fills its parent (the app mounts it once around everything, inside
 * AstryxProvider); the host is an absolute-fill box above the app that lets touches through except where a
 * layer draws; the dismiss shield fills the host under the layers while an outside-dismissed surface is open. None
 * paints. `sample` styles the doc-site preview only: two triggers and a presented note.
 */
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';

export const useLayerProviderStyles = createStyles(a => {
  const {color, space, radius, size} = a.tokens;
  return {
    root: {
      // Grows into a sized parent and shrinks with it, but sized by its content where the parent is (auto basis, not
      // flex: 1's zero): a hug sheet's window wraps its content in a LayerProvider, and a zero basis there made the
      // content 0 pt tall in Yoga, so the sheet measured no height and was never presented.
      fill: {flexGrow: 1, flexShrink: 1},
      host: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        start: 0,
        end: 0,
        pointerEvents: 'box-none',
      },
      // The dismiss shield fills the host and takes touches (it never paints).
      shield: {position: 'absolute', top: 0, bottom: 0, start: 0, end: 0},
    },
    sample: {
      column: {gap: space.s3, paddingVertical: space.s4},
      trigger: {
        minHeight: MIN_TOUCH_TARGET,
        minWidth: MIN_TOUCH_TARGET,
        alignSelf: 'flex-start',
        justifyContent: 'center',
        paddingHorizontal: space.s4,
        borderRadius: radius.element,
        borderWidth: size.borderWidth,
        borderColor: a.border(),
        backgroundColor: color.backgroundCard,
      },
      label: {color: color.textPrimary},
      note: {
        position: 'absolute',
        top: space.s2,
        end: space.s2,
        paddingHorizontal: space.s3,
        paddingVertical: space.s2,
        borderRadius: radius.container,
        backgroundColor: color.backgroundPopover,
        borderWidth: size.borderWidth,
        borderColor: a.border(),
        ...shadowStyle(a.tokens.shadow.med),
      },
      noteText: {color: color.textPrimary},
    },
  };
});
