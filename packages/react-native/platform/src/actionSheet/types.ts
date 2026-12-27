// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The action sheet's contract: a sheet described as data and the host that shows it (`nativeActionSheet`: UIAlertController
 * on iOS). `show` settles with an `AstryxResult` (src/result.ts): the chosen index, or why not — `cancelled` (the
 * person's Cancel: not an error), `no-window` (nothing to present from), `busy` (a sheet is already up), `no-module`
 * (not linked here) or `error`.
 */
import type {AstryxCapability} from '../capability';
import type {AstryxResult} from '../result';

/** What a host is asked to show: words in, destructive actions marked; Cancel is always the last choice. */
export interface ActionSheetDescription {
  readonly title?: string;
  readonly message?: string;
  readonly actions: ReadonlyArray<{
    readonly label: string;
    readonly isDestructive?: boolean;
  }>;
  readonly cancelLabel: string;
  /** The calling surface's root tag (useSurfaceRootTag): a native host presents over that surface. */
  readonly rootTag?: number;
}

/** The reasons `show` answers besides the common ones (src/result.ts). */
export type ActionSheetReason = 'no-window' | 'busy';

/** What `show` settles with: the chosen action's index, or the reason (`cancelled` for the person's Cancel). */
export type ShowActionSheetResult = AstryxResult<
  {readonly index: number},
  ActionSheetReason
>;

/**
 * A system action sheet implementation: an `AstryxCapability` (`isAvailable()`: linked and able to show a sheet here;
 * `version()`: the module's behaviour revision, or null) and `show`, which settles once with the choice or the reason.
 */
export interface ActionSheetHost extends AstryxCapability {
  /** Shows the sheet and resolves `{ok: true, index}`, or `{ok: false, reason}` (`cancelled` for Cancel). Never rejects. */
  show(sheet: ActionSheetDescription): Promise<ShowActionSheetResult>;
}
