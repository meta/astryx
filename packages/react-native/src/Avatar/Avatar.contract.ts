// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Avatar/Avatar.doc.mjs) with this library's additions (./Avatar.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (web element choice)
//   target (HTML link target)
//   rel (HTML link relationship)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   tooltip (an omitted tooltip is off in an Item or List row (core: on, the name): the row already names the person and owns the press and long press, so a per-row avatar tooltip was a hidden second press target; pass tooltip explicitly to have one there)
//   initials (initials given by the data source: core derives initials from `name`; a data source that already has the person's initials (two letters chosen by the server, or a non-Latin name's short form) can't say them, so `initials` draws them as given)
//   color (Core's fallback is one gray circle; a roster where people are told apart by colour (core apps pass a hue) takes one of the theme's palette pairings here, never a raw colour, so contrast and dark mode stay the theme's (`avatarColorForHue` maps a hue to the nearest))
//   size (core's numeric sizes (16 to 180) beside the named ones: upstream keeps only the names because a union of names and numbers has no Swift or Kotlin enum form; TypeScript says both, so this library offers core's whole scale (64 and 96 among them))
// core pixel values offered beside the names:
//   size (16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180)
// library additions (core does not document them; offered on iOS and Android): onPress, initials, color
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';

/** Avatar core contract: shared by iOS and Android. */
export interface AvatarCoreProps extends AstryxSharedBaseProps {
  /** Primary image source URL. */
  src?: string;
  /** Fallback image when primary fails. */
  fallbackSrc?: string;
  /** User name for initials and alt text. */
  name?: string;
  /** Alt text (falls back to name). */
  alt?: string;
  /** Avatar size: named sizes are 'xsm' (20px), 'sm' (24px), 'md' (36px), 'lg' (48px), and 'xl' (128px); numeric sizes must be one of the pixel values listed in the type. Inside an AvatarGroup, the group's size always overrides this prop, including when the group uses its default size. Native values: `xsm` is the web's `"xsm"`, `sm` is the web's `"sm"`, `md` is the web's `"md"`, `lg` is the web's `"lg"`, `xl` is the web's `"xl"`. */
  size?:
    | 'xsm'
    | 'sm'
    | 'md'
    | 'lg'
    | 'xl'
    | 16
    | 20
    | 24
    | 32
    | 36
    | 40
    | 48
    | 60
    | 64
    | 72
    | 96
    | 128
    | 144
    | 180;
  /** Shape variant of the avatar. 'circle' (default) stays fully round. 'rounded' uses the element radius token so it matches UI corner rounding and can be set globally via theme. 'square' has no radius. Status dot positioning adapts automatically: 4-o'clock on circle, bottom-right corner on rounded/square. */
  shape?: 'circle' | 'rounded' | 'square';
  /** Corner content for status indicators. AvatarStatusDot reports its `label` to the avatar, which composes it into the accessible name (e.g. "Jane Doe, Online") so screen readers announce the status. Reporting goes through context, so it still works when the dot sits inside a wrapper component of your own. */
  status?: React.ReactNode;
  /** Tooltip shown on hover and keyboard focus. Omitted or true shows the avatar's name; a string shows that text instead; false shows no tooltip. Not auto-disabled when wrapped in your own Tooltip/HoverCard. Set tooltip={false} if you supply your own overlay. No tooltip is shown when tooltip is true/omitted and there is no name. */
  tooltip?: string | boolean;
  /** When set, the avatar renders as an interactive link (`<a>` or a custom link component) pointing here. This follows the same element-swap rule as Button. Requires a meaningful accessible name via `alt` or `name`: an interactive avatar without one warns in development. Inside an AvatarGroup, interactive avatars share a single Tab stop and are reached with arrow keys. */
  href?: string;
  /** Click handler. When set without `href`, the avatar renders as a focusable `<button type="button">`. Requires a meaningful accessible name via `alt` or `name`: an interactive avatar without one warns in development. */
  onClick?: () => void;
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** The initials drawn when there is no photo, as given (one to three letters), instead of the ones derived from `name`. `name` (or `alt`) still names the avatar for screen readers. */
  initials?: string;
  /** The fallback's palette pairing (the theme's background<Color> fill and text<Color> initials and silhouette) when there is no photo. Default 'gray'. A hue from data maps to the nearest with avatarColorForHue(hue). */
  color?:
    | 'gray'
    | 'blue'
    | 'cyan'
    | 'green'
    | 'orange'
    | 'pink'
    | 'purple'
    | 'red'
    | 'teal'
    | 'yellow';
}

export const AVATAR_CONTRACT: ContractData = {
  name: 'Avatar',
  baseTarget: 'root',
  core: {
    src: {kind: 'string', required: false},
    fallbackSrc: {kind: 'string', required: false},
    name: {kind: 'string', required: false},
    alt: {kind: 'string', required: false},
    size: {
      kind: 'enum',
      required: false,
      values: [
        'xsm',
        'sm',
        'md',
        'lg',
        'xl',
        16,
        20,
        24,
        32,
        36,
        40,
        48,
        60,
        64,
        72,
        96,
        128,
        144,
        180,
      ],
      default: 'md',
    },
    shape: {
      kind: 'enum',
      required: false,
      values: ['circle', 'rounded', 'square'],
      default: 'circle',
    },
    status: {kind: 'content', required: false},
    tooltip: {kind: 'textOrBoolean', required: false, default: true},
    href: {kind: 'string', required: false},
    onClick: {kind: 'fn', required: false},
    onPress: {kind: 'fn', required: false},
    initials: {kind: 'string', required: false},
    color: {
      kind: 'enum',
      required: false,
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
  },
  platforms: {ios: [], android: []},
  projections: {size: {xsm: 'xsm', sm: 'sm', md: 'md', lg: 'lg', xl: 'xl'}},
  webOnly: ['as', 'target', 'rel'],
  divergesFromUpstream: ['onPress', 'tooltip', 'initials', 'color', 'size'],
  typeOverrides: [],
};
