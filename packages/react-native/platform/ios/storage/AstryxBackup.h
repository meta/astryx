// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app's iOS backup policy (Info.plist `AstryxBackup`, written by the shell generator
// from the manifest's `ios.backup`; docs/architecture/web-storage-policy.md §2.4): `system` (absent; the default — the
// app's container is backed up as iOS does) or `none` — nothing the app persists outside Caches reaches an iCloud
// backup or a device transfer: at start the platform marks `Documents` and `Library` with NSURLIsExcludedFromBackupKey
// (a directory's key covers everything beneath it, files created later included; Caches is never backed up, tmp
// neither), and every container the platform creates (AstryxStorage's, AstryxWebData's marks) is marked at creation, so
// a first run is covered before the start pass. Keychain items stay this-device-only (AstryxSecureStorage's default)
// either way.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** The app's backup policy from its Info.plist: `none` or `system` (absent, or anything else). Read once. */
typedef NS_ENUM(NSInteger, AstryxBackupPolicy) {
  AstryxBackupPolicySystem = 0,
  AstryxBackupPolicyNone = 1,
};

#ifdef __cplusplus
extern "C" {
#endif

/** The policy the Info.plist names (`AstryxBackup`): `none`, else `system`. */
AstryxBackupPolicy AstryxBackupPolicyFromInfoPlist(void);

/** `AstryxBackupPolicyFromPlistValue(@"none")` → none; anything else (nil included) → system. Pure (XCTest). */
AstryxBackupPolicy AstryxBackupPolicyFromPlistValue(id _Nullable value);

/**
 * Under `none`: `url` (a directory or file the platform persists outside Caches) gets NSURLIsExcludedFromBackupKey; under
 * `system` nothing happens. Returns whether the key is set afterwards (NO under `system`, or when the item does not exist).
 */
BOOL AstryxBackupMarkExcluded(NSURL *url, AstryxBackupPolicy policy);

/**
 * The start pass under `none`: `Documents` and `Library` of `container` (the app's home directory in the app; a temporary
 * directory in a test) are marked, and every existing child of `Library` but `Caches` with them (belt and braces for a
 * reader that does not inherit the directory's key). Returns the URLs marked (empty under `system`).
 */
NSArray<NSURL *> *AstryxBackupApplyPolicy(AstryxBackupPolicy policy, NSURL *container);

/** Whether `url` carries NSURLIsExcludedFromBackupKey (NO when it does not exist). */
BOOL AstryxBackupIsExcluded(NSURL *url);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
