// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Router events a native host sends only from a named contract feature on (platform/contracts/features.json): a screen
 * that listens for one on a binary without it hears nothing, so the router says so once (development and Release)
 * instead of staying silent. Only where a platform info module answers (a native binary or a test that installs one).
 */
import {platformInfoHandle} from '../../../platform/src/platformInfo/handle';
import {isAndroid, isIOS} from '../../platform/constants';
import {
  hasContractFeature,
  warnMissingContractFeature,
} from '../../../platform/src/revisionEpoch';

/** A screen subscribed to `type`: warn once when the native stack host of this binary never sends it. */
export function noteNativeEventListener(type: string): void {
  if (
    type !== 'popStart' ||
    (!isIOS() && !isAndroid()) ||
    platformInfoHandle() === null
  ) {
    return;
  }
  if (!hasContractFeature('AstryxStackHost', 'pop-start')) {
    warnMissingContractFeature(
      'AstryxStackHost',
      'pop-start',
      "a 'popStart' listener hears no native pop on it (router actions never send it anyway)",
    );
  }
}
