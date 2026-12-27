// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DrawerHeader — a drawer's title row: title, optional subtitle, start/end content and a close button
 * (core DrawerHeader, "same API as DialogHeader").
 * @input title (required), subtitle, onOpenChange (close button when given; pass the Drawer's own),
 *   startContent, endContent, endContentEdgeCompensation, hasDivider; id/isHidden
 * @output A row View: start slot, title block (Heading + supporting Text), end slot with the close IconButton
 * @position First child of a Drawer's content. Unlike DialogHeader it does not name the drawer (Drawer's `label` does)
 * RN/system control: none fits — RN has no side-panel title bar; Dialog's header frame composes B03 Heading,
 *   Text and IconButton (the same frame DialogHeader uses).
 * hasDivider: core defaults it to the parent Layout's defaultHasDividers; Layout ships in another batch, so an
 *   omitted hasDivider draws the divider, as DialogHeader's default does (listed in the examples' gaps).
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import {HeaderFrame} from '../Dialog/internal/HeaderFrame';
import type {DrawerHeaderCoreProps} from './DrawerHeader.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DrawerHeaderProps = DrawerHeaderCoreProps & RNBaseProps;

export function DrawerHeader({
  title,
  subtitle,
  onOpenChange,
  startContent,
  endContent,
  endContentEdgeCompensation,
  hasDivider = true,
  id,
  isHidden,
}: DrawerHeaderProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('DrawerHeader', inspectBase);
  return (
    <HeaderFrame
      title={title}
      subtitle={subtitle}
      startContent={startContent}
      endContent={endContent}
      hasDivider={hasDivider}
      {...(onOpenChange !== undefined ? {onOpenChange} : null)}
      {...(endContentEdgeCompensation !== undefined
        ? {endContentEdgeCompensation}
        : null)}
      {...inspectBase}
    />
  );
}
DrawerHeader.astryxPart = 'DrawerHeader';
