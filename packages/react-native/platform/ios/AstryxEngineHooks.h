// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. What the platform's engine-neutral work (the Astryx*Work / Astryx*Service classes)
// asks of the engine that hosts it, with no engine type in sight: running a block on the main queue synchronously (an
// engine may have to keep its own JavaScript thread serviced while it waits), the key window, and the controller a
// calling surface presents from. React Native installs its own at load (AstryxReactEngineHooks.mm); another engine
// installs its own before its first module call, or the plain UIKit fallbacks below apply.
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

/** Runs `block` on the main queue and returns once it has run (at once when already on the main queue). */
typedef void (^AstryxMainQueueSyncRunner)(dispatch_block_t block);
/** The window the app's input goes to: the foreground scene's key window, or nil. Main queue. */
typedef UIWindow *_Nullable (^AstryxKeyWindowProvider)(void);
/**
 * The controller a module presents from for the calling surface `rootTag` (nil: the request named none) of runtime
 * namespace `ns`, or nil when there is nothing to present from. `owner`, when given, gets who the presentation is for:
 * a namespaced runtime's view-controller boundary, or nil for the app's runtime (AstryxSurfacePresenter.h). Main queue.
 */
typedef UIViewController *_Nullable (^AstryxSurfacePresenterProvider)(NSNumber *_Nullable rootTag, NSString *_Nullable ns,
                                                                       UIViewController *_Nullable __autoreleasing *_Nullable owner);

/** Installs the engine's main-queue runner (nil: the fallback, a plain dispatch_sync to the main queue). */
FOUNDATION_EXPORT void AstryxSetMainQueueSyncRunner(AstryxMainQueueSyncRunner _Nullable runner);
/** Runs `block` on the main queue synchronously, through the engine's runner. */
FOUNDATION_EXPORT void AstryxRunOnMainQueueSync(dispatch_block_t block);

/** Installs the engine's key-window lookup (nil: the fallback, the first foreground window scene's key window). */
FOUNDATION_EXPORT void AstryxSetKeyWindowProvider(AstryxKeyWindowProvider _Nullable provider);
/** The key window, through the engine's lookup. Main queue. */
FOUNDATION_EXPORT UIWindow *_Nullable AstryxHostKeyWindow(void);

/** The shared application, or nil inside an app extension (which has none). */
FOUNDATION_EXPORT UIApplication *_Nullable AstryxSharedApplication(void);

NS_ASSUME_NONNULL_END
