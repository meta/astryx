// Copyright (c) Meta Platforms, Inc. and affiliates.

// See AstryxStaticHermes.h.
#import "AstryxStaticHermes.h"

#import <os/log.h>

// Hermes' JSI headers come with React Native's hermes-engine pod. A build without them (none of today's) compiles the
// entry point as a no-op: such a build has no Static Hermes record either (its bundle phase never runs pod install's
// setup), so main.jsbundle is the whole bundle there.
#if __has_include(<jsi/hermes-interfaces.h>) && __has_include(<jsi/jsi.h>)
#define ASTRYX_STATIC_HERMES_JSI 1
#include <jsi/hermes-interfaces.h>
#include <jsi/jsi.h>
#else
#define ASTRYX_STATIC_HERMES_JSI 0
#endif

#include <chrono>
#include <cstring>
#include <exception>
#include <memory>
#include <string>

namespace {
using UnitCreator = struct SHUnit *(*)(void);
UnitCreator gUnitCreator = nullptr;
const char *gUnitKey = nullptr;
} // namespace

#if !DEBUG && ASTRYX_STATIC_HERMES_JSI
using namespace facebook;

namespace {

// Written by the build (static-hermes/unit.mjs); the names are part of that contract.
NSString *const kRecordName = @"AstryxStaticHermes";
NSString *const kAppBundleName = @"main";
// Hermes bytecode file header: 8-byte magic, 4-byte version, then the 20-byte source hash (BytecodeFileHeader).
constexpr uint64_t kHermesBytecodeMagic = 0x1F1903C103BC1FC6;
constexpr size_t kSourceHashOffset = 12;
constexpr size_t kSourceHashSize = 20;

os_log_t Log()
{
  static os_log_t log;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    log = os_log_create("org.astryx.platform", "static-hermes");
  });
  return log;
}

using Clock = std::chrono::steady_clock;

double MillisSince(Clock::time_point start)
{
  return std::chrono::duration<double, std::milli>(Clock::now() - start).count();
}


// The source hash in a Hermes bytecode file's header, as lowercase hex; nil when the file is not Hermes bytecode.
NSString *_Nullable BytecodeSourceHash(NSURL *url)
{
  NSFileHandle *file = [NSFileHandle fileHandleForReadingFromURL:url error:nil];
  if (file == nil) return nil;
  NSData *head = [file readDataUpToLength:kSourceHashOffset + kSourceHashSize error:nil];
  [file closeFile];
  if (head.length < kSourceHashOffset + kSourceHashSize) return nil;
  const uint8_t *bytes = (const uint8_t *)head.bytes;
  uint64_t magic = 0;
  std::memcpy(&magic, bytes, sizeof magic);
  if (magic != kHermesBytecodeMagic) return nil;
  NSMutableString *hex = [NSMutableString stringWithCapacity:kSourceHashSize * 2];
  for (size_t i = 0; i < kSourceHashSize; i++) [hex appendFormat:@"%02x", bytes[kSourceHashOffset + i]];
  return hex;
}

class DataBuffer final : public jsi::Buffer {
 public:
  explicit DataBuffer(NSData *data) : data_(data) {}
  size_t size() const override { return data_.length; }
  const uint8_t *data() const override { return (const uint8_t *)data_.bytes; }

 private:
  NSData *data_;
};

void Report(jsi::Runtime &runtime, const char *mode, NSString *reason, double ms)
{
  jsi::Object info(runtime);
  info.setProperty(runtime, "mode", mode);
  info.setProperty(runtime, "reason", reason.UTF8String);
  info.setProperty(runtime, "ms", ms);
  runtime.global().setProperty(runtime, "__astryxStaticHermes", info);
}

// The framework part threw. Its marker is then unset, so main.jsbundle's first statement throws a JavaScript error
// naming this reason, through React Native's usual error path (as a throw in a whole bundle would).
void Failed(jsi::Runtime &runtime, const char *mode, const char *what)
{
  NSString *reason = [NSString stringWithFormat:@"the framework part (%s) threw: %s", mode, what ?: "?"];
  os_log_error(Log(), "%{public}@", reason);
  Report(runtime, "failed", reason, 0);
}

} // namespace
#endif

extern "C" BOOL AstryxStaticHermesUnitAllowed(NSArray<NSString *> *arguments)
{
  for (NSUInteger i = 0; i + 1 < arguments.count; i++) {
    if ([arguments[i] caseInsensitiveCompare:@"-AstryxStaticHermes"] != NSOrderedSame) continue;
    NSString *value = arguments[i + 1].lowercaseString;
    return !([value isEqualToString:@"no"] || [value isEqualToString:@"0"] || [value isEqualToString:@"false"] ||
             [value isEqualToString:@"off"]);
  }
  return YES;
}

extern "C" void AstryxStaticHermesRegisterUnit(struct SHUnit *(*creator)(void), const char *key)
{
  gUnitCreator = creator;
  gUnitKey = key;
}

void AstryxStaticHermesEvaluate(facebook::jsi::Runtime &runtime)
{
#if DEBUG || !ASTRYX_STATIC_HERMES_JSI
  (void)runtime;
#else
  NSBundle *bundle = NSBundle.mainBundle;
  NSURL *recordURL = [bundle URLForResource:kRecordName withExtension:@"json"];
  if (recordURL == nil) {
    // Not a Static Hermes build: main.jsbundle is the whole bundle. A framework part without its record means the app
    // was repackaged without the record: name that, so a split main.jsbundle's first statement throws with the reason
    // (React Native's fatal-error path, never a silent app without React). The framework part cannot run unverified.
    if ([bundle URLForResource:@"astryx-sh-framework" withExtension:@"jsbundle"] != nil) {
      NSString *reason = [NSString stringWithFormat:@"%@.json is missing beside astryx-sh-framework.jsbundle (an app repackaged without it)", kRecordName];
      os_log_fault(Log(), "%{public}@", reason);
      Report(runtime, "failed", reason, 0);
    }
    return;
  }
  NSData *recordData = [NSData dataWithContentsOfURL:recordURL];
  NSDictionary *record = recordData ? [NSJSONSerialization JSONObjectWithData:recordData options:0 error:nil] : nil;
  NSString *key = [record isKindOfClass:NSDictionary.class] ? record[@"key"] : nil;
  NSString *appSourceHash = [record isKindOfClass:NSDictionary.class] ? record[@"appSourceHash"] : nil;
  NSString *frameworkName = [record isKindOfClass:NSDictionary.class] ? record[@"framework"] : nil;
  if (![key isKindOfClass:NSString.class] || ![appSourceHash isKindOfClass:NSString.class] ||
      ![frameworkName isKindOfClass:NSString.class]) {
    NSString *reason = [NSString stringWithFormat:@"unreadable %@.json: main.jsbundle loads alone", kRecordName];
    os_log_fault(Log(), "%{public}@", reason);
    Report(runtime, "failed", reason, 0);
    return;
  }
  // main.jsbundle must be this build's app part; anything else (a swapped whole bundle) loads alone, as before.
  NSURL *appURL = [bundle URLForResource:kAppBundleName withExtension:@"jsbundle"];
  NSString *actual = appURL ? BytecodeSourceHash(appURL) : nil;
  if (![appSourceHash isEqualToString:actual ?: @""]) {
    // A whole bundle swapped in runs as before; a split app part from another build stops at its first statement with
    // this reason.
    NSString *reason = [NSString stringWithFormat:@"main.jsbundle is not the app part %@.json records: it loads alone", kRecordName];
    os_log_info(Log(), "%{public}@", reason);
    Report(runtime, "skipped", reason, 0);
    return;
  }

  Clock::time_point t0 = Clock::now();
  NSString *reason = nil;
  if (!AstryxStaticHermesUnitAllowed(NSProcessInfo.processInfo.arguments)) {
    reason = @"switched off by the launch argument -AstryxStaticHermes";
  } else if (gUnitCreator == nullptr || gUnitKey == nullptr) {
    reason = @"no unit linked";
  } else if (![key isEqualToString:@(gUnitKey)]) {
    reason = [NSString stringWithFormat:@"the linked unit is %s, the bundle needs %@", gUnitKey, key];
  } else if (auto *hermes = jsi::castInterface<facebook::hermes::IHermes>(&runtime)) {
    // Evaluated from native code with no interpreter frame below it (React Native has not started the bundle), so the
    // unit's calls into the VM need nothing restored afterwards.
    try {
      hermes->evaluateSHUnit(gUnitCreator);
    } catch (const std::exception &error) {
      Failed(runtime, "native", error.what());
      return;
    }
    double ms = MillisSince(t0);
    os_log_info(Log(), "framework part ran as native code in %.2f ms", ms);
    Report(runtime, "native", @"", ms);
    return;
  } else {
    reason = @"the runtime is not Hermes";
  }

  // Fallback: the same framework part as bytecode, then main.jsbundle (plain bytecode end to end).
  NSURL *frameworkURL = [bundle.bundleURL URLByAppendingPathComponent:frameworkName];
  NSData *framework = [NSData dataWithContentsOfURL:frameworkURL options:NSDataReadingMappedIfSafe error:nil];
  if (framework == nil) {
    // main.jsbundle's first statement throws with this reason (React Native's fatal-error path, never a silent app
    // without React).
    NSString *missing = [NSString stringWithFormat:@"%@ is missing (an app repackaged without it; the unit did not run: %@)", frameworkName, reason];
    os_log_fault(Log(), "%{public}@", missing);
    Report(runtime, "failed", missing, 0);
    return;
  }
  try {
    runtime.evaluateJavaScript(std::make_shared<DataBuffer>(framework), frameworkName.UTF8String);
  } catch (const std::exception &error) {
    Failed(runtime, "bytecode", error.what());
    return;
  }
  double ms = MillisSince(t0);
  os_log_info(Log(), "framework part ran as bytecode in %.2f ms: %{public}@", ms, reason);
  Report(runtime, "bytecode", reason, ms);
#endif
}
