// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/DropdownMenu/internal/MenuPreview.tsx
 * @input A menu name, its visible title (`byline`) and rows
 * @output The rows in an in-flow menu box (the floating surface's look, laid out in the page) with a live
 *   MenuContext: rows press, check and drill in; closing does nothing
 * @position The doc-site frame for the part examples (DropdownMenuItem, …, DropdownMenuSubMenu), so a part renders
 *   as it does inside an open menu without a floating layer over the page; on iOS and Android in the platform look
 *   (internal/drawnLook), as the open menu draws. Not exported.
 */
import React from 'react';
import {View} from 'react-native';
import {SurfaceContent} from '../../Dialog/internal/SurfaceContent';
import {StaticPreview} from '../../internal/staticPreview';
import {usePopoverStyles} from '../../Popover/Popover.styles';
import {useDropdownMenuStyles} from '../DropdownMenu.styles';
import {useDrawnMenuFor} from './drawnLook';
import {MenuViews} from './MenuViews';

const NOTHING = () => undefined;

/**
 * `isStatic`: the drawing of an open menu beside its live trigger (MoreMenu's examples): one accessibility element,
 * "Preview of <title>, open", over rows hidden from screen readers (internal/staticPreview), so they never read as live
 * controls. Without it the rows are live (the part examples, where a row is the subject).
 */
export function MenuPreview({
  title,
  byline,
  isStatic = false,
  children,
}: {
  title: string;
  byline?: string | undefined;
  isStatic?: boolean;
  children: React.ReactNode;
}): React.JSX.Element {
  const popover = usePopoverStyles();
  const s = useDropdownMenuStyles();
  const drawn = useDrawnMenuFor('preview');
  const style = drawn
    ? drawn.s.surfaceInFlow
    : [popover.surface.inFlow, s.surfacePadding];
  const content = (
    <SurfaceContent>
      <MenuViews
        surface="preview"
        density="md"
        title={title}
        byline={byline}
        canFlyOut={false}
        close={NOTHING}
        markInside={NOTHING}
        focusOnOpen={false}>
        {children}
      </MenuViews>
    </SurfaceContent>
  );
  return isStatic ? (
    <StaticPreview name={title} style={style}>
      {content}
    </StaticPreview>
  ) : (
    <View style={style}>{content}</View>
  );
}
