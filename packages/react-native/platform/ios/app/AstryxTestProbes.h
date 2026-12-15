// Copyright (c) Meta Platforms, Inc. and affiliates.

// TEST PROBES, NOT API. Launch-argument hooks of the app's test harnesses, kept out of a hand-written SceneDelegate; a
// generated shell has no such file, so they live here, installed by AstryxSceneDelegate when the scene connects. Each is
// inert without its argument (one dictionary lookup), compiled into every build, documented only here and in the
// harnesses' READMEs (the doc app's src/dev/…), and may change with the tests. They read no NSUserDefaults (the
// core's privacy manifest declares no required-reason API for them): the channel is files in the app runtime's
// AstryxFiles cache directory, which the harness reads and writes through `AstryxFiles` (`readCache`, `writeCache`;
// `listCache().directory` is the directory's file URL). Platform-private header.
//
// - `-astryxForceProjectNamespace project-<id>`: every component view the registry resolves to the app resolves to that
//   project's namespace instead, so the app's own views load their icons, images and pages under a project's rules. It
//   only ever restricts: a view the project host's pod already gives a project keeps its own project; nothing gains the app's
//   access. Wired through the registry's own slot (AstryxPlatformRegistry.forcedNamespaceForAppViews), so the project host
//   pod's resolver stays in place whenever it registers. The tab-icon check's PNG is the harness's own to write
//   (`AstryxFiles.writeCache`, in the app's directory, which the forced project may not read — the refusal the check
//   proves); its `-astryxTabIconProbe 1` argument reaches JavaScript through React Native's Settings.
// - `-astryxLeakProbe 1`: a request/answer channel for the leak test over two files in the app's AstryxFiles cache
//   directory: the harness writes `leak-probe-request.json` (`{"request": <n>}`); the probe reads it four times a second
//   on the main queue and, when the number changed, after two more main-queue turns — so the cycle under test has run its
//   deallocations — asks the registered snapshot provider (the leak probe registers it at load when it is on; none
//   registered: no answer) and writes `leak-probe-snapshot.json` (`{"request": <n>, "snapshot": <the provider's JSON>}`),
//   which the harness polls until the request matches. Both files are removed when the channel starts.
#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** The arguments (`-key value`, AstryxShellConfiguration's AstryxLaunchArguments) and the file names. */
FOUNDATION_EXPORT NSString *const AstryxTestProbeForceNamespaceArgument;
FOUNDATION_EXPORT NSString *const AstryxTestProbeLeakArgument;
FOUNDATION_EXPORT NSString *const AstryxTestProbeLeakRequestFile;
FOUNDATION_EXPORT NSString *const AstryxTestProbeLeakSnapshotFile;

/** The leak probe's snapshot for a request number, as JSON. */
typedef NSString *_Nullable (^AstryxLeakSnapshotProvider)(double request);

/** Installs the probes the arguments ask for; nothing for an empty dictionary. Main thread, once per process. */
FOUNDATION_EXPORT void AstryxTestProbesInstall(NSDictionary<NSString *, NSString *> *arguments);

/** The leak probe (when on) registers what answers a request; nil clears it. Safe from any thread. */
FOUNDATION_EXPORT void AstryxTestProbesSetLeakSnapshotProvider(AstryxLeakSnapshotProvider _Nullable provider);

/** The app runtime's AstryxFiles cache directory (`<caches>/AstryxFiles/app`), where the channel's files live. */
FOUNDATION_EXPORT NSURL *AstryxTestProbesDirectory(void);

/** The request number in a request file's content, or NAN when the content is not `{"request": <number>}`. For the XCTest target. */
FOUNDATION_EXPORT double AstryxTestProbesRequestIn(NSData *_Nullable content);

/** A snapshot file's content for a request and the provider's JSON (`{"request": n, "snapshot": …}`). For the XCTest target. */
FOUNDATION_EXPORT NSData *AstryxTestProbesSnapshotContent(double request, NSString *snapshotJSON);

NS_ASSUME_NONNULL_END
