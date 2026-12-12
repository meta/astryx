#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Checks that a built app's platform library carries no test seam (a function a test calls to stand in for the app's
# configuration): those compile only under ASTRYX_TEST_SEAMS, which the podspec defines for the XCTest pod install
# (ASTRYX_POD_TESTS=1) and never for an app. Reads every symbol of the AstryxPlatform library in a build's products
# directory (a static library or a framework binary). Also checks every app's Info.plist there for the test-build keys
# (TEST_KEYS: declared profile-only, set only by a test shell profile): a shipped build carrying one set to true fails
# (security aacfd52c: `AstryxCrashReportsTestTrigger` lets the app's own JS crash it on purpose).
#
#   platform/scripts/check-release-test-seams.sh <Build/Products/<Configuration>-<sdk> directory>
set -euo pipefail
products="${1:?usage: check-release-test-seams.sh <build products directory>}"
# The seams that must never ship (security 8205f6fa: the WebRTC hardening override).
SEAMS=(AstryxWebSetPrivateHardeningForTesting sPrivateHardeningOverride
  # The appearance relay's pre-iOS 17 probe path, forced on in XCTests (ios/presentation/AstryxAppearanceRelay.h).
  AstryxAppearanceRelaySetWindowProbeForTesting sUsesWindowProbeForTesting
  # The appearance override's run-only reset (a new process), called by XCTests (ios/appearance/AstryxAppearance.h).
  AstryxAppearanceResetRunOverrideForTesting
  # The identity-redirect wiring seams: the keychain stand-in and the task registrations the XCTests drive.
  AstryxSetIdentityCredentialProviderForTesting sCredentialProviderForTesting astryx_registerTaskForTesting AstryxFilesDownloadDelegateForTesting
  # The Preview compile cache's stand-ins (a compiler, a MAC key, a keychain answer, a cache directory).
  AstryxPreviewCompileCacheTestSetCompiler AstryxPreviewCompileCacheTestSetMACKey AstryxPreviewCompileCacheTestSetKeychainStatus AstryxPreviewCompileCacheTestReset
  # The photo thumbnail loader's held requests (ios/photos/AstryxPhotoAssets.h: the stand-in XCTests answer them).
  AstryxPhotoThumbnailsHoldRequestsForTesting AstryxPhotoThumbnailsDeliverForTesting AstryxPhotoThumbnailsDropBoundedCachesForTesting sHoldRequestsForTesting)
# Info.plist keys only a test build may set to true.
TEST_KEYS=(AstryxCrashReportsTestTrigger)
found=0
checked=0
while IFS= read -r -d '' plist; do
  for key in "${TEST_KEYS[@]}"; do
    value="$(/usr/libexec/PlistBuddy -c "Print :$key" "$plist" 2>/dev/null || true)"
    if [[ "$value" == true ]]; then
      echo "check-release-test-seams: $plist sets $key = true (a test profile's key; never in a shipped build)" >&2
      found=1
    fi
  done
done < <(find "$products" -maxdepth 2 -path '*.app/Info.plist' -print0 2>/dev/null)
while IFS= read -r -d '' binary; do
  checked=$((checked + 1))
  symbols="$(nm -a "$binary" 2>/dev/null || true)"
  for seam in "${SEAMS[@]}"; do
    if grep -q "$seam" <<<"$symbols"; then
      echo "check-release-test-seams: $seam is in $binary (ASTRYX_TEST_SEAMS must be off in app builds)" >&2
      found=1
    fi
  done
done < <(find "$products" \( -name 'libAstryxPlatform*.a' -o -path '*/AstryxPlatform.framework/AstryxPlatform' \) -print0 2>/dev/null)
if [[ $checked -eq 0 ]]; then
  echo "check-release-test-seams: no AstryxPlatform library under $products" >&2
  exit 2
fi
[[ $found -eq 0 ]] && echo "check-release-test-seams: PASS ($checked library binaries, no test seam)"
exit $found
