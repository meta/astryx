// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform package's action sheet host for the library's `ActionSheetProvider` seam: ActionSheet's choices as
 * UIKit's own action sheet (`UIAlertController`, `.actionSheet` style; ios/actionSheet/AstryxActionSheet.mm). Available
 * only on iOS with the pod linked; elsewhere (Android, web, Jest) `isAvailable()` is false and ActionSheet draws.
 * `show` settles with an `AstryxResult` (`{ok: true, index}`, or `cancelled` / `no-window` / `busy` / `no-module` /
 * `error`; Cancel is the one failure that is not an error). Tests replace the module through
 * `/testing` (`setActionSheetModuleForTesting`). Simulator Release build only.
 */
import type {
  ActionSheetDescription,
  ActionSheetHost,
  ActionSheetReason,
  ShowActionSheetResult,
} from './types';
import type {Spec} from '../specs/NativeAstryxActionSheet';
import {moduleVersion} from '../modules';
import {fail, ok} from '../result';
import {actionSheetModule} from './module';

let override: Spec | null | undefined;
const module = (): Spec | null =>
  override !== undefined ? override : actionSheetModule;

/** @internal Test seam (`/testing`): replace the action sheet module (`undefined` restores it, `null` simulates its absence). */
export function setActionSheetModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}

/** Builds a host over this package's TurboModule for the running platform (read at each call). */
export function createNativeActionSheet(): ActionSheetHost {
  let supported: {module: Spec; value: boolean} | undefined;
  return {
    isAvailable: () => {
      const current = module();
      if (current === null) {
        return false;
      }
      if (supported === undefined || supported.module !== current) {
        supported = {module: current, value: current.isSupported()};
      }
      return supported.value;
    },
    show: async (
      sheet: ActionSheetDescription,
    ): Promise<ShowActionSheetResult> => {
      const current = module();
      if (current === null) {
        return fail('no-module');
      }
      const destructive = sheet.actions.flatMap((action, index) =>
        action.isDestructive === true ? [index] : [],
      );
      const labels = sheet.actions.map(action => action.label);
      const chosen = (index: unknown): ShowActionSheetResult =>
        typeof index === 'number' && index >= 0 && index < sheet.actions.length
          ? ok({index})
          : fail('cancelled');
      try {
        // Version 2 (`present`, optional): one request with the calling surface, so the sheet shows over it, and a
        // reason when nothing was chosen. An older binary has only `show` (the top-most controller; -1 for Cancel).
        if (typeof current.present === 'function') {
          const result = await current.present({
            title: sheet.title ?? '',
            message: sheet.message ?? '',
            actions: labels,
            destructive,
            cancelLabel: sheet.cancelLabel,
            ...(sheet.rootTag !== undefined ? {rootTag: sheet.rootTag} : null),
          });
          // '' (an action chosen) and `cancelled` map by the index; the module's own reasons pass; anything else is
          // `error` (an unknown token never reads as the person's Cancel, which is never logged).
          const reason =
            typeof result?.reason === 'string' ? result.reason : '';
          if (reason === 'no-window' || reason === 'busy') {
            return fail<ActionSheetReason>(reason, result.message);
          }
          if (reason !== '' && reason !== 'cancelled') {
            return fail('error', result.message || `action sheet: ${reason}`);
          }
          return chosen(result?.index);
        }
        return chosen(
          await current.show(
            sheet.title ?? '',
            sheet.message ?? '',
            labels,
            destructive,
            sheet.cancelLabel,
          ),
        );
      } catch (error) {
        return fail(
          'error',
          error instanceof Error ? error.message : String(error),
        );
      }
    },
  };
}

/** The platform package's action sheet host: the library's `AstryxAppRoot` wires it by default (`<ActionSheetProvider host={nativeActionSheet}>`; `null` = the drawn sheet). */
export const nativeActionSheet: ActionSheetHost = createNativeActionSheet();
