// Copyright (c) Meta Platforms, Inc. and affiliates.

// The launch font warm-up (AstryxSceneDelegate). React Native's first text measure on the JavaScript thread pays for the
// process's first system font (+[UIFont systemFontOfSize:] — CoreText builds its UI font descriptors and registers the
// app's UIAppFonts files) and for the first lookups of the launch theme's faces: ~18 ms in a Release build, while every
// later measure takes a tenth of a millisecond. The scene delegate starts the warm-up on a background queue before React
// Native starts, so those one-time costs run beside the bundle load and the first measure finds CoreText's process-wide
// caches filled. UIFont and CoreText font creation are thread-safe. Nothing waits for the warm-up: the main thread only
// queues it, and a measure that comes first proceeds as it would without it (CoreText's own locking orders the two).
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** The Info.plist key the shell generator writes: the PostScript names of the launch theme's faces (an array of strings). */
FOUNDATION_EXPORT NSString *const AstryxLaunchFontsInfoKey;

/**
 * The faces to warm from an Info.plist dictionary: `AstryxLaunchFonts`'s non-empty strings, in order, duplicates
 * dropped; empty when the key is absent or not an array.
 */
FOUNDATION_EXPORT NSArray<NSString *> *AstryxLaunchFontNames(NSDictionary *info);

/**
 * Synchronously creates what React Native's first measures request: the system font as its default font properties ask
 * for it (size 0, then the default 14 pt at the regular-to-heavy weights, and the body size), each named face and the
 * faces of its family (React Native resolves a PostScript name by listing the family and reading each face's traits),
 * and one measured string in each. Returns how many of `postScriptNames` resolved to a face. Any thread.
 */
FOUNDATION_EXPORT NSUInteger AstryxFontWarmupRun(NSArray<NSString *> *postScriptNames);

/**
 * Queues AstryxFontWarmupRun for `info`'s launch faces on a background queue, once per process; later calls do nothing.
 * Returns at once.
 */
FOUNDATION_EXPORT void AstryxFontWarmupStart(NSDictionary *info);

NS_ASSUME_NONNULL_END
