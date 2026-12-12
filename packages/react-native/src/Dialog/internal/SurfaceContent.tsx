// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The content boundary every B09 presentation surface (Dialog, AlertDialog, BottomSheet, Drawer, Popover, HoverCard,
 * Lightbox) wraps its children in. Core: "Modal and inline content starts with theme body text defaults. Ancestor
 * surface/group membership ends as a whole … explicit props and unrelated contexts remain unchanged."
 * Here that means: body text style and `color.textPrimary` through SurroundingText, no owner slot size
 * (SlotSizeContext null) and no position in an owner's slot or collection row (PositionContext and RowIndexContext null). Not exported from the package.
 * It also sets the container inset a nested Layout uses (src/internal/containerInset.ts): `inset` for the dialog-like
 * surfaces (Dialog, AlertDialog, Drawer, BottomSheet), `null` for the others, so an outer Section's padding ends here.
 * Row-group membership (src/internal/rowGroup.ts) ends here too: rows on a surface keep their own radius.
 * `surface` (the colour a presented surface paints) sets the nearest surface (src/internal/nearestSurface.ts) for
 * controls that tint against what is under them (SearchField's fill).
 */
import React from 'react';
import type {ColorValue} from 'react-native';
import {PositionContext, RowIndexContext} from '../../internal/composition';
import {
  ContainerInsetContext,
  type ContainerInsetStep,
} from '../../internal/containerInset';
import {
  NearestSurfaceContext,
  type NearestSurface,
} from '../../internal/nearestSurface';
import {RowGroupContext} from '../../internal/rowGroup';
import {SlotSizeContext} from '../../internal/size';
import {SurroundingText} from '../../internal/surroundingText';
import {textStyle} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';

export function SurfaceContent({
  children,
  inset = null,
  surface,
}: {
  children: React.ReactNode;
  inset?: ContainerInsetStep | null;
  surface?: ColorValue | undefined;
}): React.JSX.Element {
  const a = useAstryx();
  const body = React.useMemo(() => textStyle(a, 'body'), [a]);
  const nearest = React.useMemo<NearestSurface | null>(
    () => (surface !== undefined ? {color: surface, isElevated: true} : null),
    [surface],
  );
  const content = (
    <PositionContext.Provider value={null}>
      <RowIndexContext.Provider value={null}>
        <SlotSizeContext.Provider value={null}>
          <ContainerInsetContext.Provider value={inset}>
            <RowGroupContext.Provider value={false}>
              <SurroundingText
                color={a.tokens.color.textPrimary}
                textStyle={body}>
                {children}
              </SurroundingText>
            </RowGroupContext.Provider>
          </ContainerInsetContext.Provider>
        </SlotSizeContext.Provider>
      </RowIndexContext.Provider>
    </PositionContext.Provider>
  );
  return nearest !== null ? (
    <NearestSurfaceContext.Provider value={nearest}>
      {content}
    </NearestSurfaceContext.Provider>
  ) : (
    content
  );
}
