// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Layout/internal/content.tsx
 * @input A container's children, and an optional region name
 * @output Children with bare strings/numbers wrapped in Text; a leading screen-reader-only name for a region
 * @position Shared by the B05 containers. Core accepts words as children (`<LayoutHeader>Page Title</LayoutHeader>`);
 *   React Native draws words only inside Text, so they render as body Text (B03). A region `label` follows B04's
 *   group pattern (X5): the container stays unlabelled and not an element, and a VisuallyHidden copy of the name is
 *   read first. React Native has no landmark roles, so the name is not a landmark (each component lists that gap).
 */
import React from 'react';
import {Text} from '../../Text/Text';
import {VisuallyHidden} from '../../VisuallyHidden/VisuallyHidden';

export function textContent(children: React.ReactNode): React.ReactNode {
  if (typeof children === 'string' || typeof children === 'number') {
    return <Text>{String(children)}</Text>;
  }
  if (!Array.isArray(children)) {
    return children;
  }
  return React.Children.map(children, child =>
    typeof child === 'string' || typeof child === 'number' ? (
      <Text>{String(child)}</Text>
    ) : (
      child
    ),
  );
}

/** The region's name, read first by a screen reader; nothing when the label is unset or empty. */
export function RegionName({
  label,
}: {
  label: string | undefined;
}): React.JSX.Element | null {
  if (label === undefined || label === '') {
    return null;
  }
  return <VisuallyHidden>{label}</VisuallyHidden>;
}
