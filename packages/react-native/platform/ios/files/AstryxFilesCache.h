// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A namespace's AstryxFiles cache folder for native writers outside the files module (a
// picture an object renders into the cache: AstryxPageSnapshots, AstryxPdf's page images), and its clear generation: a
// counter every path that empties the folder, or part of it, bumps BEFORE it removes anything — AstryxFiles' clearCache
// (with or without a prefix) and AstryxStorage's clearProjectData. A writer reads the generation when its job starts,
// writes to a hidden temporary file in the folder (listCache skips hidden names; the folder's clear removes it with the
// rest), and commits it under its name only if the generation is unchanged: a clear (a sign-out) that ran while it
// worked drops its result instead of the file appearing after the clear. The check and the rename hold one lock the
// bump also takes, so a commit either lands before the bump (and the clear that follows removes it) or is refused.
// Implemented in AstryxFiles.mm; any thread.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

#ifdef __cplusplus
extern "C" {
#endif

/**
 * The files module's serial queue, where every cache change and AstryxFiles' clear run. A native writer's module that
 * uses it as its methodQueue reads the clear generation at a call's entry in the order JavaScript made the calls: a
 * clear called after the writer's call then always drops that call's result.
 */
dispatch_queue_t AstryxFilesCacheQueue(void);

/** `<Caches>/AstryxFiles/<namespace>/` (the folder AstryxFiles' cache calls use; not created here). */
NSURL *AstryxFilesCacheDirectoryForNamespace(NSString *ns);

/** How many clears of the namespace's cache folder this process has seen (0 before the first). */
uint64_t AstryxFilesCacheGeneration(NSString *ns);

/** Records a clear of the namespace's cache folder: call before removing any of its files. */
void AstryxFilesBumpCacheGeneration(NSString *ns);

/**
 * A new hidden temporary file's URL in the namespace's cache folder for the eventual name `name` (`.<name>.tmp-<UUID>`),
 * creating the folder; nil when it cannot be created.
 */
NSURL *_Nullable AstryxFilesTemporaryURLForName(NSString *ns, NSString *name);

/**
 * Moves `temporary` to the cache file `name` (replacing one of that name) only if the namespace's generation is still
 * `generation`; otherwise, or when the move fails, deletes `temporary`. Answers the committed file's URL, or nil.
 */
NSURL *_Nullable AstryxFilesCommitIfGeneration(NSString *ns, uint64_t generation, NSURL *temporary, NSString *name);

#ifdef __cplusplus
}
#endif

NS_ASSUME_NONNULL_END
