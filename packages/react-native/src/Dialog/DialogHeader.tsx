// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DialogHeader — a dialog's title row: title, optional subtitle, start/end content and a close button (core DialogHeader).
 * @input title, subtitle, onOpenChange (close button when given), startContent, endContent,
 *   endContentEdgeCompensation, hasDivider (default true); id/isHidden
 * @output A row View: start slot, title block (Heading + supporting Text), end slot with the close IconButton
 * @position First child of a Dialog's content (core anatomy: Header)
 * RN/system control: none fits — RN has no dialog title bar; composed from B03 Heading, Text and IconButton.
 *   The system Modal moves screen-reader focus to its first element, which is this title when the header comes
 *   first; core's `aria-labelledby` naming of the dialog has no RN equivalent (the title is read, not the name).
 * Composition: Dialog/internal/HeaderFrame (shared with DrawerHeader); slots hold any content.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import type {DialogHeaderCoreProps} from './DialogHeader.contract';
import {HeaderFrame} from './internal/HeaderFrame';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type DialogHeaderProps = DialogHeaderCoreProps & RNBaseProps;

export function DialogHeader({
  hasDivider = true,
  ...rest
}: DialogHeaderProps): React.JSX.Element {
  useInspectable('DialogHeader', rest);
  return <HeaderFrame {...rest} hasDivider={hasDivider} />;
}
DialogHeader.astryxPart = 'DialogHeader';
