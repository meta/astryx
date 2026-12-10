// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxAppRoot (proposal docs/architecture/proposals/platform-lessons-from-production-app.md §3.3): the one root an
 * app mounts, collapsing the documented provider order into a single tested contract. Outermost first:
 *
 *   NativeHostsProvider  the platform's native hosts (gesture owner and root, the platform preferences, presentation,
 *                        system menu and action sheet), rendered by default with `nativeHosts` options; `nativeHosts:
 *                        null` leaves every host on its JavaScript default (the components still call the platform's
 *                        objects; `nativeHosts: {isPlatformEnabled: false}` turns those off too). The `native` slot
 *                        still wraps the tree (deprecated).
 *   SafeAreaProvider     the platform's measured safe area (`useSafeAreaInsets`/`useSafeAreaFrame`/`SafeAreaView` work
 *                        anywhere under the root; `safeArea: false` leaves it out). It feeds `insets` below when the app
 *                        passes none.
 *   HostServicesProvider the host's services (`hostServices`; defaults: React Native core).
 *   AstryxProvider       theme, mode, fonts, icons, component overrides, text scale.
 *   InsetsProvider       the safe area and chrome (DECISIONS B3): the app's `insets`, else the SafeAreaProvider's live
 *                        measurement (rotation, a call bar), else the measured window safe area (useInsets()'s default).
 *   LayerProvider        the overlay host every popover, sheet, dialog and toast mounts in.
 *   navigation slot      the host's navigation container (React Navigation's, a native router's), around the app.
 *
 * Every piece is optional: `<AstryxAppRoot>{app}</AstryxAppRoot>` gives an app the defaults of every seam. The separate
 * providers stay exported and keep working for apps that compose them by hand. Exploration code, not a stable API.
 */
import React, {useContext, useMemo} from 'react';
import {LayerProvider} from '../Layer/LayerProvider';
import type {ThemeComponentOverrides} from '../theme/componentOverrideTypes';
import {AstryxProvider} from '../theme/AstryxProvider';
import type {FontRegistry} from '../theme/fonts';
import type {ThemeDefinition} from '../theme/generated/Tokens';
import type {ModePreference} from '../theme/internal/state';
import type {IconAssetRegistry, NativeTheme} from '../icons/registry';
import {HostServicesProvider, type HostServicesInput} from './hostServices';
import {
  NativeHostsProvider,
  type NativeHostsProviderProps,
} from './hosts/NativeHostsProvider';
import {InsetsProvider, useInsets, type Insets4} from './insets';
import {
  SafeAreaInsetsContext,
  SafeAreaProvider,
} from '../../platform/src/safeArea/index';

/** A host slot: a component that wraps the app (the platform package's native root, a navigation container). */
export type AstryxAppRootSlot = React.ComponentType<{
  children?: React.ReactNode;
}>;

export interface AstryxAppRootProps {
  /** The theme (default: core's defaults, as AstryxProvider). */
  readonly theme?: ThemeDefinition;
  readonly nativeTheme?: NativeTheme;
  readonly components?: ThemeComponentOverrides;
  /** `light`, `dark` or `system` (default). */
  readonly mode?: ModePreference;
  readonly fonts?: FontRegistry;
  readonly icons?: IconAssetRegistry;
  readonly textScaleOverride?: number;
  /**
   * The safe area, fed by the app (its safe-area library or navigator). When omitted: the root's SafeAreaProvider's
   * measurement (live), else the measured window safe area (zero where the platform has no safe-area module).
   */
  readonly insets?: Insets4;
  /** The app's chrome beyond the safe area (a tab bar's height above the bottom inset). */
  readonly chrome?: Partial<Insets4>;
  /** The host's services; the rest keep their React Native core defaults. */
  readonly hostServices?: HostServicesInput;
  /**
   * The platform's native hosts: options for `NativeHostsProvider` (the default: every host on), or `null` to leave
   * every seam on its JavaScript default (the web preview, a pure-JS host).
   */
  readonly nativeHosts?: Omit<NativeHostsProviderProps, 'children'> | null;
  /** @deprecated A component wrapped around the tree; the hosts are rendered by default now (`nativeHosts`). Removed in 0.2.0. */
  readonly native?: AstryxAppRootSlot | null;
  /** The host's navigation container, mounted inside the layer host around the app. */
  readonly navigation?: AstryxAppRootSlot | null;
  /** Mount the platform's `SafeAreaProvider` around the tree (default true; false when the app mounts its own). */
  readonly safeArea?: boolean;
  readonly children?: React.ReactNode;
}

export function AstryxAppRoot({
  theme,
  nativeTheme,
  components,
  mode,
  fonts,
  icons,
  textScaleOverride,
  insets,
  chrome,
  hostServices,
  nativeHosts,
  native: Native,
  navigation: Navigation,
  safeArea = true,
  children,
}: AstryxAppRootProps): React.JSX.Element {
  const app = Navigation ? <Navigation>{children}</Navigation> : children;
  const services = (
    <HostServicesProvider
      {...(hostServices !== undefined ? {services: hostServices} : null)}>
      <AstryxProvider
        {...(theme !== undefined ? {theme} : null)}
        {...(nativeTheme !== undefined ? {nativeTheme} : null)}
        {...(components !== undefined ? {components} : null)}
        {...(mode !== undefined ? {mode} : null)}
        {...(fonts !== undefined ? {fonts} : null)}
        {...(icons !== undefined ? {icons} : null)}
        {...(textScaleOverride !== undefined ? {textScaleOverride} : null)}>
        <AppInsets
          insets={insets}
          {...(chrome !== undefined ? {chrome} : null)}>
          <LayerProvider>{app}</LayerProvider>
        </AppInsets>
      </AstryxProvider>
    </HostServicesProvider>
  );
  const tree = safeArea ? (
    <SafeAreaProvider>{services}</SafeAreaProvider>
  ) : (
    services
  );
  // The hosts wrap the whole tree (the gesture root is the native root view; layers and sheets render inside it).
  // A deprecated `native` slot supplies the hosts itself unless `nativeHosts` is given too.
  const hosted =
    nativeHosts === null || (nativeHosts === undefined && Native) ? (
      tree
    ) : (
      <NativeHostsProvider {...(nativeHosts ?? {})}>{tree}</NativeHostsProvider>
    );
  return Native ? <Native>{hosted}</Native> : hosted;
}

/** The root's InsetsProvider: the app's insets, else the SafeAreaProvider's live measurement, else the measured default. */
function AppInsets({
  insets,
  chrome,
  children,
}: {
  insets: Insets4 | undefined;
  chrome?: Partial<Insets4>;
  children: React.ReactNode;
}): React.JSX.Element {
  const measured = useContext(SafeAreaInsetsContext);
  const fallback = useInsets();
  const top = measured?.top;
  const right = measured?.right;
  const bottom = measured?.bottom;
  const left = measured?.left;
  const live = useMemo<Insets4 | undefined>(
    () =>
      top === undefined ||
      right === undefined ||
      bottom === undefined ||
      left === undefined
        ? undefined
        : {top, right, bottom, left},
    [top, right, bottom, left],
  );
  return (
    <InsetsProvider
      insets={insets ?? live ?? fallback}
      {...(chrome !== undefined ? {chrome} : null)}>
      {children}
    </InsetsProvider>
  );
}
