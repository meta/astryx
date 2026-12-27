// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The appearance override TurboModule: the app's own light / dark choice, kept on the
// device so the generated shell applies it before the first frame of every launch
// (src/specs/NativeAstryxAppearance.ts). See AstryxAppearance.mm.
#import <UIKit/UIKit.h>

#import "AstryxAppearanceModule.h"
#import "AstryxAppearanceService.h"

NS_ASSUME_NONNULL_BEGIN

/** `light`, `dark` or `system`. */
FOUNDATION_EXPORT NSString *const AstryxAppearanceOverrideLight;
FOUNDATION_EXPORT NSString *const AstryxAppearanceOverrideDark;
FOUNDATION_EXPORT NSString *const AstryxAppearanceOverrideSystem;

/** Where the choice is kept: `Application Support/AstryxAppearance/override`; nil without Application Support. */
FOUNDATION_EXPORT NSURL *_Nullable AstryxAppearanceFileURL(void);

/** The choice kept in `file`: `light` or `dark`, else `system` (no file, unreadable, or anything else). Pure but for the read (XCTest). */
FOUNDATION_EXPORT NSString *AstryxAppearanceReadOverride(NSURL *_Nullable file);

/**
 * Keeps `override` in `file`: `light` / `dark` are written (atomically; the folder is created, and excluded from the
 * backup under the app's `ios.backup: 'none'`), `system` removes the file. Returns whether the file now says so; NO for
 * any other value (nothing changes).
 */
FOUNDATION_EXPORT BOOL AstryxAppearanceWriteOverride(NSString *override, NSURL *file);

/**
 * The store's half of a change (AstryxAppearance's setOverride, before it applies the change): with `persist`, keeps
 * `override` in `file` (AstryxAppearanceWriteOverride; NO without a file); without (the `persist-false` feature's `persist: false`,
 * a choice for this run only), writes nothing — the file, and every other store, stays as it was — and answers whether
 * the value is one this binary knows.
 */
FOUNDATION_EXPORT BOOL AstryxAppearanceKeepOverride(NSString *override, BOOL persist, NSURL *_Nullable file);

/**
 * The windows' half of a change (main thread): `override` becomes the style of each of `windows` the choice applies to
 * (AstryxAppearanceAppliesToWindow), each root controller re-reading its status bar. Without `persist` the override is
 * also this run's own (AstryxAppearanceRunOverride), so a window the app opens later in this process starts in it too
 * (AstryxAppearanceApplySaved); with `persist` the run's own is forgotten (the saved choice is in force again).
 */
FOUNDATION_EXPORT void AstryxAppearanceApplyOverride(NSString *override, BOOL persist, NSArray<UIWindow *> *windows);

/**
 * This process's run-only override (a `persist: false` change, or the opted-in launch link's), or nil (the saved choice
 * is in force). Any thread (the module's synchronous `getRunOverride` reads it on the JavaScript thread); never saved.
 */
FOUNDATION_EXPORT NSString *_Nullable AstryxAppearanceRunOverride(void);

/** The Info.plist key naming the launch link's query parameter (the config plugin's `appearance.launchLinkParameter`). */
FOUNDATION_EXPORT NSString *const AstryxAppearanceLaunchLinkParameterKey;

/**
 * The override a link asks for (the opt-in launch link), or nil: `info` (the app's Info.plist) names the query parameter under
 * AstryxAppearanceLaunchLinkParameterKey (absent or blank: the app has not opted in); `url`'s scheme is one of the app's
 * own (CFBundleURLTypes' CFBundleURLSchemes, compared without case); the parameter's first value is exactly `light`,
 * `dark` or `system`. Anything else answers nil. Pure (XCTest).
 */
FOUNDATION_EXPORT NSString *_Nullable AstryxAppearanceLaunchLinkOverride(NSURL *_Nullable url, NSDictionary *info);

/**
 * The launch link's step: the last of `urls` that asks for an override (AstryxAppearanceLaunchLinkOverride)
 * becomes this run's own override, exactly as `setOverride(value, {persist: false})` — applied to `windows` now
 * (AstryxAppearanceApplyOverride without persist; nothing is written to the file or user defaults; nil `windows`: every
 * window of the app's connected scenes, as setOverride applies), and to every window
 * the shell shows later in this process (AstryxAppearanceApplySaved). The generated shell calls it from
 * AstryxSceneDelegate before its window is shown (the scene's connection URLs: the first frame is in the link's mode) and
 * for each URL the scene opens later. Returns the override applied, or nil (nothing changed). Main thread.
 */
FOUNDATION_EXPORT NSString *_Nullable AstryxAppearanceApplyLaunchLinks(NSArray<NSURL *> *urls, NSDictionary *info, NSArray<UIWindow *> *_Nullable windows);

#if ASTRYX_TEST_SEAMS
/**
 * Test seam: forgets this process's run-only override (as a new process starts). Compiled only into the XCTest build
 * (ASTRYX_TEST_SEAMS); an app binary has none (scripts/check-release-test-seams.sh). Main thread.
 */
FOUNDATION_EXPORT void AstryxAppearanceResetRunOverrideForTesting(void);
#endif

/** The window style for an override: light / dark, `system` (and anything else) unspecified (the window follows the system). */
FOUNDATION_EXPORT UIUserInterfaceStyle AstryxAppearanceStyleForOverride(NSString *_Nullable override);

/**
 * Whether the app's choice is written on `window`: the app's own windows at the normal level only. A namespaced runtime's
 * window keeps the project's own appearance (and a later `system` must not wipe a style the embedder set on it), the host's
 * chrome window follows the app window under it, and windows at other levels (the keyboard's, an alert's) belong to
 * the system or another framework. Main thread.
 */
FOUNDATION_EXPORT BOOL AstryxAppearanceAppliesToWindow(UIWindow *window);

/**
 * The shell's launch step (AstryxSceneDelegate, before the window is shown): a saved `light` / `dark` becomes the window's
 * `overrideUserInterfaceStyle`, so the first frame and the status bar glyphs are in it. A window opened later in a run
 * with a run-only override (AstryxAppearanceRunOverride) takes that instead (a new process has none: the saved choice). With nothing saved, or for a
 * window the choice does not apply to (AstryxAppearanceAppliesToWindow), the window is left as it is. Main thread.
 */
FOUNDATION_EXPORT void AstryxAppearanceApplySaved(UIWindow *window);

/**
 * The shell's step once the window is key (after React Native starts in it): with a style override on the window, the
 * status bar reads the root controller again, without animation, so its glyphs take the window's style at once instead
 * of keeping the launch screen's until a later (animated) update. Nothing without an override. Main thread.
 */
FOUNDATION_EXPORT void AstryxAppearanceSettleStatusBar(UIWindow *window);

@interface AstryxAppearance : NSObject
@end

NS_ASSUME_NONNULL_END
