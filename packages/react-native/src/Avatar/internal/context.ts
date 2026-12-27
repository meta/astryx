// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Avatar/internal/context.ts
 * @input An Avatar's resolved size and shape; an AvatarGroup's size and shape
 * @output `AvatarSlotContext` (what a status dot inside an Avatar reads and reports to) and `AvatarGroupContext`
 *   (the size/shape a group imposes on its avatars and overflow chip)
 * @position Private to the Avatar group (Avatar, AvatarStatusDot, AvatarGroup, AvatarGroupOverflow); never exported.
 */
import React from 'react';
import type {AvatarCoreProps} from '../Avatar.contract';

export type AvatarSize = NonNullable<AvatarCoreProps['size']>;
/** Core's named sizes (xsm 20, sm 24, md 36, lg 48, xl 128). */
export type AvatarNamedSize = Extract<AvatarSize, string>;
export const AVATAR_NAMED_SIZES: ReadonlyArray<AvatarNamedSize> = [
  'xsm',
  'sm',
  'md',
  'lg',
  'xl',
];
/** Core's pixel sizes (Avatar.doc.mjs `size`), offered beside the names (Avatar.additions.ts numericValues). */
export const AVATAR_PIXEL_SIZES: ReadonlyArray<Extract<AvatarSize, number>> = [
  16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180,
];
/** Every size an avatar, group or status dot styles itself for. */
export const AVATAR_SIZES: ReadonlyArray<AvatarSize> = [
  ...AVATAR_NAMED_SIZES,
  ...AVATAR_PIXEL_SIZES,
];
export type AvatarShape = NonNullable<AvatarCoreProps['shape']>;

export interface AvatarSlotValue {
  readonly size: AvatarSize;
  readonly shape: AvatarShape;
  /** A status dot reports its label; the avatar composes it into its accessible name ("Jane Doe, Online"). */
  report(label: string | undefined): void;
}

/** Provided by Avatar around its `status` slot; null outside an Avatar (a standalone dot). */
export const AvatarSlotContext = React.createContext<AvatarSlotValue | null>(
  null,
);
AvatarSlotContext.displayName = 'AstryxAvatarSlotContext';

export interface AvatarGroupValue {
  readonly size: AvatarSize;
  readonly shape: AvatarShape;
}

/** Provided by AvatarGroup; its size and shape win over each child's own props (core AvatarGroup `size`/`shape`). */
export const AvatarGroupContext = React.createContext<AvatarGroupValue | null>(
  null,
);
AvatarGroupContext.displayName = 'AstryxAvatarGroupContext';

export function useAvatarGroup(): AvatarGroupValue | null {
  return React.useContext(AvatarGroupContext);
}
