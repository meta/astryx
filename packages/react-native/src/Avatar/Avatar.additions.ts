// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Avatar (rn-library.md section 4). The upstream object, packages/native/src/components/Avatar.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged.
// Its contract is the `.contract.ts` beside it.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'Avatar',
  baseTarget: 'root',
  // `status` holds one AvatarStatusDot in the bottom trailing corner.
  slots: {status: 'content'},
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  // The named sizes every platform draws; core's pixel sizes are offered beside them here (numericValues).
  projections: {
    size: {xsm: 'xsm', sm: 'sm', md: 'md', lg: 'lg', xl: 'xl'},
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    tooltip:
      'an omitted tooltip is off in an Item or List row (core: on, the name): the row already names the person and owns the press and long press, so a per-row avatar tooltip was a hidden second press target; pass tooltip explicitly to have one there',
    initials:
      "initials given by the data source: core derives initials from `name`; a data source that already has the person's initials (two letters chosen by the server, or a non-Latin name's short form) can't say them, so `initials` draws them as given",
    color:
      "Core's fallback is one gray circle; a roster where people are told apart by colour (core apps pass a hue) takes one of the theme's palette pairings here, never a raw colour, so contrast and dark mode stay the theme's (`avatarColorForHue` maps a hue to the nearest)",
    size: "core's numeric sizes (16 to 180) beside the named ones: upstream keeps only the names because a union of names and numbers has no Swift or Kotlin enum form; TypeScript says both, so this library offers core's whole scale (64 and 96 among them)",
  },
  numericValues: {
    size: [16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180],
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    initials: {
      type: {kind: 'string'},
      optional: true,
      doc: 'The initials drawn when there is no photo, as given (one to three letters), instead of the ones derived from `name`. `name` (or `alt`) still names the avatar for screen readers.',
    },
    color: {
      type: {
        kind: 'enum',
        values: [
          'gray',
          'blue',
          'cyan',
          'green',
          'orange',
          'pink',
          'purple',
          'red',
          'teal',
          'yellow',
        ],
      },
      optional: true,
      doc: "The fallback's palette pairing (the theme's background<Color> fill and text<Color> initials and silhouette) when there is no photo. Default 'gray'. A hue from data maps to the nearest with avatarColorForHue(hue).",
    },
  },
  webOnly: {
    target: 'HTML link target',
    rel: 'HTML link relationship',
  },
};
