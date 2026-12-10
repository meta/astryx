// Copyright (c) Meta Platforms, Inc. and affiliates.

// Static Hermes for the app's Release bundle (platform README, "Static Hermes").
//
// A Release build splits its Metro bundle in two (platform/scripts/hermes/static-hermes/): the framework part (Metro's
// prelude and polyfills, React, React Native's renderer/reconciler and the scheduler) compiled by Static Hermes to native
// code and linked into the app binary as one unit, plus the same part as Hermes bytecode (astryx-sh-framework.jsbundle,
// the fallback); and the app part, every other module, as main.jsbundle (Hermes bytecode). AstryxStaticHermes.json in
// the app records the build: the unit's key and the app part's bytecode source hash.
//
// AstryxStaticHermesEvaluate runs the framework part on the app's runtime before React Native loads main.jsbundle: the
// linked unit when its key matches and the launch arguments do not switch it off (`-AstryxStaticHermes NO`), else its
// bytecode.
// Without AstryxStaticHermes.json (Debug, an opted-out Release build), or when main.jsbundle is not the app part the
// record names (a swapped full bundle), it does nothing and main.jsbundle loads exactly as before. Preview runtimes
// never call it (their host has its own factory delegate). A split main.jsbundle whose record or framework part is
// missing (an app repackaged without them) stops at its first statement with a JavaScript error naming what is missing
// (the reason is left in `__astryxStaticHermes`; a fault in the log), never as an app without React.

#import <Foundation/Foundation.h>

#ifdef __cplusplus
extern "C" {
#endif

struct SHUnit;
/**
 * Called once, before `main`, by the unit the build links (its generated registration object); the creator is the
 * unit's `sh_export_astryx_main`, the key the build's framework-part key. Apps never call it.
 */
void AstryxStaticHermesRegisterUnit(struct SHUnit *(*creator)(void), const char *key);

/**
 * The runtime kill switch: NO when `arguments` (the process's launch arguments) carry `-AstryxStaticHermes` (any case)
 * followed by NO, 0, false or off (any case); the framework part then runs as its bytecode on the same binary, for an
 * A/B on one signed build. YES otherwise. Read from the process arguments, not NSUserDefaults' argument domain: that
 * would be a required-reason API (UserDefaults) the platform's privacy manifest does not declare.
 */
BOOL AstryxStaticHermesUnitAllowed(NSArray<NSString *> *arguments);

#ifdef __cplusplus
}

namespace facebook::jsi {
class Runtime;
}
/** Runs the framework part on the app runtime (see above). Safe to call on any runtime; inert without the record. */
void AstryxStaticHermesEvaluate(facebook::jsi::Runtime &runtime);
#endif
