// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/MobileNav/internal/DrawerPreview.tsx
 * @input MobileNav's header, side and children (navigation content)
 * @output The open drawer drawn in flow: a screen-shaped frame under the scrim with the panel on its start or end edge
 *   (Drawer's panel look and padding, DrawerHeader with the header, the children in drawer render mode), the page
 *   revealed beside it; one accessibility element "Preview of <header>, open" over content hidden from screen readers
 * @position The doc-site drawing of an open MobileNav under its live trigger, so the drawer, its header and edge show
 *   without a modal over the page. Not exported.
 */
import React from 'react';
import {View} from 'react-native';
import {SurfaceContent} from '../../Dialog/internal/SurfaceContent';
import {StaticPreview} from '../../internal/staticPreview';
import {DIALOG_CONTAINER_INSET} from '../../Dialog/Dialog.styles';
import {useDrawerStyles} from '../../Drawer/Drawer.styles';
import {DrawerHeader} from '../../Drawer/DrawerHeader';
import {useStrings} from '../../i18n/strings';
import {
  NavRenderModeContext,
  type NavRenderMode,
} from '../../TopNav/internal/context';
import type {MobileNavCoreProps} from '../MobileNav.contract';
import {useMobileNavStyles} from '../MobileNav.styles';

const NOTHING = () => undefined;
const MODE: NavRenderMode = {mode: 'drawer', closeNav: NOTHING};

export type DrawerPreviewProps = Pick<
  MobileNavCoreProps,
  'header' | 'children'
> & {readonly side?: 'start' | 'end'};

export function DrawerPreview({
  header,
  side = 'start',
  children,
}: DrawerPreviewProps): React.JSX.Element {
  const s = useMobileNavStyles();
  const drawer = useDrawerStyles();
  const strings = useStrings();
  const label =
    typeof header === 'string' && header !== '' ? header : strings.navigation;
  return (
    <StaticPreview
      name={label}
      style={[s.preview.frame, side === 'end' && s.preview.frameEnd]}>
      <View style={[drawer.scrim.box, drawer.scrim.paint]} />
      <View
        style={[
          s.preview.panel,
          drawer.body.padding,
          side === 'end'
            ? [drawer.panel.end, s.preview.panelEnd]
            : [drawer.panel.start, s.preview.panelStart],
        ]}>
        <SurfaceContent inset={DIALOG_CONTAINER_INSET}>
          <DrawerHeader title={header ?? null} onOpenChange={NOTHING} />
          <NavRenderModeContext.Provider value={MODE}>
            <View style={s.content}>{children}</View>
          </NavRenderModeContext.Provider>
        </SurfaceContent>
      </View>
    </StaticPreview>
  );
}
