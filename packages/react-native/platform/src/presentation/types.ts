// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The presentation host's contracts: what a presentation is (kind, sheet options, dismiss reasons), the props a host takes
 * and the host object (`nativePresentationHost`: UIKit's sheet and popover presentation).
 */
import type * as React from 'react';
import type {ColorScheme} from '../appearance';
import type {AstryxCapability} from '../capability';
import type {AstryxFailure} from '../result';

/**
 * What the host presents. `sheet`: the detent sheet `SheetOptions` configures. `pageSheet`, `formSheet`: the platform's
 * page and form sheets as the system configures them (one full stop, dismissed by the swipe down; a form sheet is a page
 * sheet on a phone). `fullScreen`: covers the screen, no dismissal gesture (the content offers the way out; the
 * VoiceOver escape still asks). `overFullScreen`: the same, with what is behind still drawn under the content. `popover`,
 * `dialog`, `alert`, `overlay`: reserved, presented by no host yet. The union may grow: `supports(kind)` says what a host
 * builds here, and a `switch` over it keeps a `default` branch.
 */
export type PresentationKind =
  | 'sheet'
  | 'pageSheet'
  | 'formSheet'
  | 'fullScreen'
  | 'overFullScreen'
  | 'popover'
  | 'dialog'
  | 'alert'
  | 'overlay';

export type PresentationChoice = 'auto' | 'native' | 'drawn';

/** How a presentation comes and goes (`PresentationHostProps.animation`; the stack screen's values). The union may grow. */
export type PresentationAnimation = 'default' | 'fade' | 'none';

/** Why the user dismissed a surface through the host: `swipe` (a sheet) and `escape` (the VoiceOver escape) are reported today. */
export type DismissReason = 'swipe' | 'scrim' | 'escape' | 'back' | 'system';

export interface SheetOptions {
  /** The tallest stop: the platform's full height, the content's own height (`fitHeight`), or `heights[0]`. */
  readonly tallest: 'large' | 'fit' | 'height';
  /** Visible heights in dp, tallest first. `heights[0]` is the tallest stop's budget when `tallest` is not `height`. Default: none (one stop). */
  readonly heights?: ReadonlyArray<number>;
  /** The content's measured height for `tallest: 'fit'` (0 until measured; the component waits for it). Default 0. */
  readonly fitHeight?: number;
  /** The stop the sheet opens at (index into `heights`). Default 0. */
  readonly selectedIndex?: number;
  /** The platform's grabber (default true). */
  readonly hasGrabber?: boolean;
  /** Scrolling the content to its edge expands the sheet (default true). */
  readonly expandsOnScroll?: boolean;
  /** A corner radius in dp; omitted keeps the platform's (the default). */
  readonly cornerRadius?: number;
  /**
   * Another modal sheet is stacked over this one. The iOS host then rests the sheet at the large detent (UIKit shows a
   * covered sheet stepped back only from there) until it is uncovered. BottomSheet no longer sets it: a covered sheet
   * keeps its own detent.
   */
  readonly isCovered?: boolean;
  /**
   * Another sheet replaced this one (core's replace handoff) and has come up: the host keeps it presented beneath its
   * replacer, faded out and hidden from assistive technology, and shows it again when this goes false (Back).
   */
  readonly isRetained?: boolean;
  /** @deprecated Use `hasGrabber`. Removed in 0.8.0. */
  readonly grabber?: boolean;
  /** @deprecated Use `expandsOnScroll`. Removed in 0.8.0. */
  readonly scrollExpands?: boolean;
  /** @deprecated Use `isCovered`. Removed in 0.8.0. */
  readonly covered?: boolean;
  /** @deprecated Use `isRetained`. Removed in 0.8.0. */
  readonly retained?: boolean;
}

/** The host's events take one object each (principle 9), so a field can join without a new signature. */
export type PresentationPresentedEvent = Readonly<Record<string, never>>;
/**
 * `onDismissAttempt`: a blocked dismissal (`canDismiss` false): the host resisted the swipe (`swipe`) or refused the
 * VoiceOver escape (`escape`, native host revision 2). Optional, so a host written before it still type-checks: absent
 * reads as `swipe` (an older binary reports every attempt that way).
 */
export interface PresentationDismissAttemptEvent {
  readonly reason?: 'swipe' | 'escape';
}
/** `onUserDismiss`: the person dismissed the surface through the host (`reason`: how). */
export interface PresentationUserDismissEvent {
  readonly reason: DismissReason;
}
/** `onDismissed`: the surface left the screen, by any route. No fields yet. */
export type PresentationDismissedEvent = Readonly<Record<string, never>>;
/** `onStopChange`: the person moved a sheet to the stop `index` (into `SheetOptions.heights`, tallest first). */
export interface PresentationStopChangeEvent {
  readonly index: number;
}

/**
 * The host's props. It carries no accessibility props of its own by design: the presented content (`children`) is the
 * accessibility surface — the component gives it its name, role (`dialog`), modal flag and escape — and the container
 * (grabber, dimming) is the OS's own.
 */
export interface PresentationHostProps {
  readonly kind: PresentationKind;
  /** Present (true) or dismiss (false). The host stays mounted until `onDismissed`. */
  readonly isPresented: boolean;
  /** Dims what is behind and blocks it (false: the page stays interactive, no dimming; kind `sheet` only — the other kinds always block). */
  readonly isModal: boolean;
  /**
   * The user may dismiss it with the system gesture (a sheet's swipe) or the VoiceOver escape; otherwise the host resists
   * and reports `onDismissAttempt`.
   */
  readonly canDismiss: boolean;
  /** Kind `sheet` only; the other kinds keep the platform's configuration. */
  readonly sheet?: SheetOptions;
  /**
   * How it comes and goes (the stack's `animation`): `default` (the platform's), `fade` (a cross-dissolve), `none` (no
   * animation: content that draws its own entrance). Read when the presentation starts; the dismissal mirrors it. Native
   * host revision 2; an older binary always animates the default way. Default `default`.
   */
  readonly animation?: PresentationAnimation;
  /**
   * The presented route's status bar (iOS, native host revision 3): hidden while a full-screen presentation shows, and
   * its style (`auto` = the platform's default). An older binary or another platform ignores them.
   */
  readonly statusBarHidden?: boolean;
  readonly statusBarStyle?: 'auto' | 'light' | 'dark';
  /**
   * The colour mode of the platform's own container material: `light` or `dark` pins it, `system` lets it follow the
   * OS. Default: the `PlatformAppearanceProvider`'s scheme, else `system`.
   */
  readonly colorScheme?: ColorScheme;
  /** The content's layout size until the platform reports the presented size. */
  readonly estimatedSize: {readonly width: number; readonly height: number};
  readonly testID?: string;
  /** The presentation finished. */
  readonly onPresented?: (event: PresentationPresentedEvent) => void;
  /** A blocked system dismissal (`canDismiss` false): the host resisted it (a sheet rubber-banded, an escape refused). */
  readonly onDismissAttempt?: (event: PresentationDismissAttemptEvent) => void;
  /** The user dismissed it through the host (`reason`); it is already gone, and `onDismissed` follows. */
  readonly onUserDismiss: (event: PresentationUserDismissEvent) => void;
  /**
   * It left the screen, by any route: once per presentation (every `onPresented`, a user dismissal included), in the
   * order the presentations were dismissed. The library pairs these reports with its presentations by that order
   * (`onDismissed` on its surfaces).
   */
  readonly onDismissed: (event: PresentationDismissedEvent) => void;
  /** The user moved a sheet to another stop (`index`). */
  readonly onStopChange?: (event: PresentationStopChangeEvent) => void;
  /**
   * A `kind` this build does not present (`popover`, `dialog`, `alert`, `overlay` are reserved; the page, form and
   * full-screen kinds need the native host at revision 2): reported once per mount as `{ok: false, reason: 'unsupported'}` and nothing is presented — never a silent no-op
   * (principle 11). `supports(kind)` on the host says beforehand.
   */
  readonly onError?: (failure: AstryxFailure<never>) => void;
  /** The content: laid out at the size of the presented container. */
  readonly children: React.ReactNode;
}

/**
 * A presentation host: an `AstryxCapability` (`isAvailable()`: the host's native component is linked and runs here;
 * `version()`: its revision, null for a view without one or a drawn host) with `supports(kind)` over the presentation
 * kinds, and the component that presents.
 */
export interface PresentationHost extends AstryxCapability<PresentationKind> {
  /** Whether the host can present this kind here now (the native component is linked and builds it). */
  supports(kind: PresentationKind): boolean;
  readonly component: React.ComponentType<PresentationHostProps>;
}
