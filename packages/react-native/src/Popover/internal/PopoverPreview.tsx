// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Popover/internal/PopoverPreview.tsx
 * @input A surface name (`label`), a padding step and the content
 * @output The content in an in-flow popover box (the floating surface's look and padding, laid out in the page): one
 *   accessibility element "Preview of <label>, open" over content hidden from screen readers (internal/staticPreview),
 *   so the drawn rows never read as live controls beside the live trigger
 * @position The doc-site frame for the examples that show an open surface (Popover, MultiSelector, Selector, MoreMenu),
 *   so the surface renders under its live trigger without a floating layer over the page. Not exported.
 */
import React from 'react';
import {SurfaceContent} from '../../Dialog/internal/SurfaceContent';
import {StaticPreview} from '../../internal/staticPreview';
import {spaceValue, type SpaceStep} from '../../Stack/Stack.styles';
import {useAstryx} from '../../theme/useAstryx';
import {usePopoverStyles} from '../Popover.styles';

export interface PopoverPreviewProps {
  readonly label?: string | undefined;
  /** The surface padding step (Popover's `padding`, default 3). */
  readonly padding?: SpaceStep | undefined;
  /** As wide as its column (an option panel is at least as wide as its control). */
  readonly isFill?: boolean;
  /** No gap above: drawn over its anchor (iOS pop-up list). */
  readonly isOver?: boolean;
  readonly testID?: string | undefined;
  readonly children: React.ReactNode;
}

export function PopoverPreview({
  label,
  padding = 3,
  isFill = false,
  isOver = false,
  testID,
  children,
}: PopoverPreviewProps): React.JSX.Element {
  const a = useAstryx();
  const styles = usePopoverStyles();
  const inset = React.useMemo(
    () => ({padding: spaceValue(a, padding)}),
    [a, padding],
  );
  return (
    <StaticPreview
      name={label}
      style={[
        styles.surface.inFlow,
        inset,
        isFill && styles.preview.fill,
        isOver && styles.preview.over,
      ]}
      testID={testID}>
      <SurfaceContent>{children}</SurfaceContent>
    </StaticPreview>
  );
}
