// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxCrashReports (iOS): the app's own crash reports, kept on the device until the app clears them.
//
// - Off unless the app declares `AstryxCrashReports` = YES (a true Bool) in its Info.plist: nothing is installed, opened
//   or written otherwise (AstryxCrashReportsEnabled). Nothing in JavaScript can turn it on.
// - Where: Application Support/AstryxCrashReports/ (excluded from backup), one JSON record per report
//   ({id, source, time, version, build, signature, detail}); `detail` is the source's whole report, never cut.
// - Sources:
//   - `metrickit`: MXMetricManager delivers crash diagnostics on a later launch (didReceiveDiagnosticPayloads); each
//     MXCrashDiagnostic is kept as MetricKit's own JSON (exception type and code, signal, termination reason, the
//     call-stack tree as binary images and offsets). Past payloads are not re-read, so a cleared report stays cleared.
//   - `exception`: NSSetUncaughtExceptionHandler, chained to the handler that was there; the record (name, reason,
//     symbolicated call stack) is written before the previous handler runs. The abort that follows is then not written
//     a second time by the signal handler.
//   - `signal`: sigaction for SIGSEGV, SIGBUS, SIGABRT, SIGILL, SIGFPE and SIGTRAP on an alternate stack (the main
//     thread's). The handler uses only async-signal-safe calls: write() of the signal number, the time and a header
//     prepared at launch (the main image's UUID, load address, slide and __TEXT size), then backtrace()'s raw return
//     addresses as hex, into a file descriptor opened at launch (no backtrace_symbols: dladdr takes dyld's lock); then
//     it hands the crash on unchanged (the previous action back; a hardware fault faults again under it, so the system
//     report and MetricKit keep EXC_BAD_ACCESS and the fault address; only SIGABRT/SI_USER is raised again). The next
//     launch turns a non-empty file into a record, main-image addresses annotated with their offsets for the dSYM.
// - Kept 14 days: records older than that are removed at launch (by their time); a record's content is never cut.
// - Only the app's own runtime reads or clears them (storage namespace `app`, as the project host hands it to each
//   module); a Preview project gets `not-allowed`.
#import "AstryxCrashReports.h"
#import "AstryxStorageNamespace.h"

#import <AstryxPlatformSpec/AstryxPlatformSpec.h>
#import <CommonCrypto/CommonDigest.h>
#import <MetricKit/MetricKit.h>
#import <React/RCTBridgeModule.h>
#import <React/RCTBundleManager.h>

#include <execinfo.h>
#include <sys/stat.h>
#include <os/log.h>
#include <mach-o/dyld.h>
#include <mach-o/loader.h>
#include <stdlib.h>
#include <fcntl.h>
#include <signal.h>
#include <string.h>
#include <time.h>
#include <unistd.h>

static const double kModuleVersion = 1;

BOOL AstryxCrashReportsEnabled(void)
{
  static BOOL enabled;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    id value = [NSBundle.mainBundle objectForInfoDictionaryKey:@"AstryxCrashReports"];
    // A Bool only (a plist <true/>): a string or number that merely reads as true does not count.
    enabled = [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID() && [value boolValue];
  });
  return enabled;
}

/** Whether a TEST build declared `AstryxCrashReportsTestTrigger` = YES (a true Bool) too: crashForTest works only then. */
static BOOL AstryxCrashReportsTestTriggerEnabled(void)
{
  static BOOL enabled;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    id value = [NSBundle.mainBundle objectForInfoDictionaryKey:@"AstryxCrashReportsTestTrigger"];
    enabled = [value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID() && [value boolValue];
  });
  return enabled;
}

#pragma mark - Store

static NSURL *_Nullable AstryxCrashDirectory(void)
{
  static NSURL *directory;
  static dispatch_once_t once;
  dispatch_once(&once, ^{
    NSURL *support = [NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
    NSURL *dir = [support URLByAppendingPathComponent:@"AstryxCrashReports" isDirectory:YES];
    if (dir == nil || ![NSFileManager.defaultManager createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:nil]) return;
    [dir setResourceValue:@YES forKey:NSURLIsExcludedFromBackupKey error:nil];
    directory = dir;
  });
  return directory;
}

static NSString *AstryxInfoString(NSString *key)
{
  id value = [NSBundle.mainBundle objectForInfoDictionaryKey:key];
  return [value isKindOfClass:NSString.class] ? value : @"";
}

/** Writes one record (atomically); an existing record of the same id is left as it is. */
static void AstryxWriteRecord(NSString *idString, NSString *source, double timeMs, NSString *version, NSString *build, NSString *signature, NSString *detail)
{
  NSURL *dir = AstryxCrashDirectory();
  if (dir == nil) return;
  NSURL *file = [dir URLByAppendingPathComponent:[idString stringByAppendingPathExtension:@"json"]];
  if ([NSFileManager.defaultManager fileExistsAtPath:file.path]) return;
  NSDictionary *record = @{@"id" : idString, @"source" : source, @"time" : @(timeMs), @"version" : version ?: @"", @"build" : build ?: @"", @"signature" : signature ?: @"", @"detail" : detail ?: @""};
  NSData *data = [NSJSONSerialization dataWithJSONObject:record options:0 error:nil];
  [data writeToURL:file options:NSDataWritingAtomic error:nil];
}

/** Records are kept 14 days (a time bound; a record's content is never cut): older ones are removed at launch. */
static const double kRetentionMs = 14.0 * 24 * 60 * 60 * 1000;

static NSArray<NSDictionary *> *AstryxReadRecords(void);

/** Removes the records older than kRetentionMs (by their `time`). */
static void AstryxPruneRecords(void)
{
  NSURL *dir = AstryxCrashDirectory();
  if (dir == nil) return;
  double now = NSDate.date.timeIntervalSince1970 * 1000.0;
  for (NSDictionary *record in AstryxReadRecords()) {
    NSString *idString = record[@"id"];
    double time = [record[@"time"] isKindOfClass:NSNumber.class] ? [record[@"time"] doubleValue] : 0;
    if (now - time <= kRetentionMs || [idString containsString:@"/"] || [idString hasPrefix:@"."]) continue;
    [NSFileManager.defaultManager removeItemAtURL:[dir URLByAppendingPathComponent:[idString stringByAppendingPathExtension:@"json"]] error:nil];
  }
}

static NSArray<NSDictionary *> *AstryxReadRecords(void)
{
  NSURL *dir = AstryxCrashDirectory();
  if (dir == nil) return @[];
  NSMutableArray *records = [NSMutableArray array];
  for (NSURL *file in [NSFileManager.defaultManager contentsOfDirectoryAtURL:dir includingPropertiesForKeys:nil options:0 error:nil] ?: @[]) {
    if (![file.pathExtension isEqualToString:@"json"]) continue;
    NSData *data = [NSData dataWithContentsOfURL:file];
    id record = data != nil ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
    if ([record isKindOfClass:NSDictionary.class] && [record[@"id"] isKindOfClass:NSString.class]) [records addObject:record];
  }
  return records;
}

#pragma mark - Signals

static const int kSignals[] = {SIGSEGV, SIGBUS, SIGABRT, SIGILL, SIGFPE, SIGTRAP};
static struct sigaction sPrevious[NSIG];
static int sFd = -1;
static dev_t sFdDev = 0; // the launch-time descriptor's file, recorded at install: the fallback writes only while it still is
static ino_t sFdIno = 0;
static char *sPath = NULL; // the signal file's path, strdup'd at launch: the handler opens it itself (open() is async-signal-safe)
static char *sHeader = NULL; // the header written at launch, sized from its strings (never cut)
static size_t sHeaderLength = 0;
static volatile sig_atomic_t sExceptionWritten = 0;
static int sHandling = 0; // taken with an atomic exchange: two threads faulting together write one report

/** Decimal digits of `value` into `out` (async-signal-safe); returns the length. */
static size_t AstryxFormatUnsigned(unsigned long value, char *out)
{
  char digits[24];
  size_t n = 0;
  do {
    digits[n++] = (char)('0' + value % 10);
    value /= 10;
  } while (value > 0 && n < sizeof(digits));
  for (size_t i = 0; i < n; i++) out[i] = digits[n - 1 - i];
  return n;
}

/** `0x` and the hexadecimal digits of `value` into `out` (async-signal-safe); returns the length. */
static size_t AstryxFormatHex(uintptr_t value, char *out)
{
  static const char kDigits[] = "0123456789abcdef";
  char digits[2 * sizeof(uintptr_t)];
  size_t n = 0;
  do {
    digits[n++] = kDigits[value & 0xf];
    value >>= 4;
  } while (value > 0 && n < sizeof(digits));
  out[0] = '0';
  out[1] = 'x';
  for (size_t i = 0; i < n; i++) out[2 + i] = digits[n - 1 - i];
  return 2 + n;
}

// The handler: write(), backtrace() and a stack buffer only. No backtrace_symbols(_fd): they call dladdr, which takes
// dyld's lock (not async-signal-safe). The raw return addresses go out as hex; the main image's load address, slide,
// __TEXT size and UUID are in the header written at launch, and the next launch turns main-image addresses into
// offsets (symbolicate with the build's dSYM).
static void AstryxSignalHandler(int sig, siginfo_t *info, void *context)
{
  if (__atomic_exchange_n(&sHandling, 1, __ATOMIC_SEQ_CST) == 0 && sExceptionWritten == 0 && (sPath != NULL || sFd >= 0)) {
    // Opened here, not only at launch: a descriptor kept open since launch can be closed or reused by other code; the
    // one opened at launch stays the fallback.
    int fd = sPath != NULL ? open(sPath, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0600) : -1;
    if (fd < 0 && sFd >= 0) {
      // The launch-time descriptor only while it is still our file (fstat is async-signal-safe): other code may have
      // closed it and reused the number for its own file or socket.
      struct stat now;
      if (fstat(sFd, &now) == 0 && now.st_dev == sFdDev && now.st_ino == sFdIno) fd = sFd;
    }
    if (fd >= 0) {
      char line[64];
      size_t n = 0;
      memcpy(line, "pid=", 4);
      n = 4 + AstryxFormatUnsigned((unsigned long)getpid(), line + 4);
      line[n++] = '\n';
      (void)write(fd, line, n);
      memcpy(line, "signal=", 7);
      n = 7 + AstryxFormatUnsigned((unsigned long)sig, line + 7);
      line[n++] = '\n';
      (void)write(fd, line, n);
      memcpy(line, "time=", 5);
      n = 5 + AstryxFormatUnsigned((unsigned long)time(NULL), line + 5);
      line[n++] = '\n';
      (void)write(fd, line, n);
      if (sHeader != NULL) (void)write(fd, sHeader, sHeaderLength);
      void *frames[128];
      int count = backtrace(frames, 128);
      for (int i = 0; i < count; i++) {
        n = AstryxFormatHex((uintptr_t)frames[i], line);
        line[n++] = '\n';
        (void)write(fd, line, n);
      }
      fsync(fd);
      if (fd != sFd) close(fd);
    }
  }
  // Hand the crash on without changing it. The previous action goes back in place first; a previous SA_SIGINFO handler
  // (another reporter) gets the original info and context. Otherwise a hardware fault simply returns: the instruction
  // faults again with its original codes under the previous action, so the system's report and MetricKit still say
  // EXC_BAD_ACCESS (and the fault address), not a signal sent from here. Only SIGABRT or a signal sent with kill/raise
  // (SI_USER) is raised again.
  struct sigaction previous = sPrevious[sig];
  sigaction(sig, &previous, NULL);
  if ((previous.sa_flags & SA_SIGINFO) != 0 && previous.sa_sigaction != NULL && (void *)previous.sa_sigaction != (void *)SIG_IGN &&
      (void *)previous.sa_sigaction != (void *)SIG_DFL) {
    previous.sa_sigaction(sig, info, context);
    return;
  }
  // Only a hardware code (0 < si_code < SI_USER) faults again on return; anything else (si_code 0, a posted signal) is
  // raised, so it is never swallowed.
  if (sig != SIGABRT && info != NULL && info->si_code > 0 && info->si_code < SI_USER) return;
  raise(sig);
}

static NSURL *_Nullable AstryxSignalFile(void)
{
  return [AstryxCrashDirectory() URLByAppendingPathComponent:@"current-run.signal"];
}

/** The last run's signal file, kept (renamed) at launch before this run's is created: evidence when no record appears. */
static NSURL *_Nullable AstryxPreviousSignalFile(void)
{
  return [AstryxCrashDirectory() URLByAppendingPathComponent:@"previous-run.signal"];
}

/**
 * The signal file with each main-image address annotated as `<image>+0x<offset>` (from the header's image_base and
 * text_size written at launch), so the build's dSYM symbolicates it; other addresses stay raw (system libraries).
 */
static NSString *AstryxSymbolicatedSignalText(NSString *text)
{
  unsigned long long base = 0, size = 0;
  NSString *image = @"main";
  for (NSString *line in [text componentsSeparatedByString:@"\n"]) {
    if ([line hasPrefix:@"image_base="]) base = strtoull([line substringFromIndex:11].UTF8String, NULL, 16);
    else if ([line hasPrefix:@"text_size="]) size = strtoull([line substringFromIndex:10].UTF8String, NULL, 16);
    else if ([line hasPrefix:@"image="]) image = [line substringFromIndex:6];
  }
  if (base == 0 || size == 0) return text;
  NSMutableArray<NSString *> *out = [NSMutableArray array];
  for (NSString *line in [text componentsSeparatedByString:@"\n"]) {
    if ([line hasPrefix:@"0x"]) {
      unsigned long long pc = strtoull(line.UTF8String, NULL, 16);
      if (pc >= base && pc < base + size) {
        [out addObject:[NSString stringWithFormat:@"%@ %@+0x%llx", line, image, pc - base]];
        continue;
      }
    }
    [out addObject:line];
  }
  return [out componentsJoinedByString:@"\n"];
}

/** The last run's signal file, if it holds a crash, as a record; then emptied for this run. */
static void AstryxCollectSignalFile(void)
{
  NSURL *current = AstryxSignalFile();
  NSURL *file = AstryxPreviousSignalFile();
  if (current == nil || file == nil) return;
  // The last run's file is kept as previous-run.signal (replacing the one before), then read from there.
  [NSFileManager.defaultManager removeItemAtURL:file error:nil];
  if (![NSFileManager.defaultManager moveItemAtURL:current toURL:file error:nil]) return;
  NSString *text = [NSString stringWithContentsOfURL:file encoding:NSUTF8StringEncoding error:nil];
  if (text.length == 0) return;
  int sig = 0;
  int pid = 0;
  long seconds = 0;
  NSString *version = @"";
  NSString *build = @"";
  for (NSString *line in [text componentsSeparatedByString:@"\n"]) {
    if ([line hasPrefix:@"signal="]) sig = [line substringFromIndex:7].intValue;
    else if ([line hasPrefix:@"time="]) seconds = (long)[line substringFromIndex:5].longLongValue;
    else if ([line hasPrefix:@"version="]) version = [line substringFromIndex:8];
    else if ([line hasPrefix:@"build="]) build = [line substringFromIndex:6];
    else if ([line hasPrefix:@"pid="]) pid = [line substringFromIndex:4].intValue;
  }
  // A file cut short before its time line (the process died mid-write) is dated now, so two never share an id.
  if (seconds <= 0) seconds = (long)time(NULL);
  const char *name = sig > 0 && sig < NSIG ? sys_signame[sig] : "unknown";
  NSString *signature = [NSString stringWithFormat:@"SIG%@", [@(name) uppercaseString]];
  // The second, the signal and the process: two crashes in one second never share an id (a shared id is skipped).
  AstryxWriteRecord([NSString stringWithFormat:@"signal-%ld-%d-%d", seconds, sig, pid], @"signal", seconds * 1000.0, version, build, signature, AstryxSymbolicatedSignalText(text));
}

/**
 * The main image's facts for the handler's header, read at launch (dyld's calls are fine here, never in the handler):
 * its file name, UUID, load address, slide and __TEXT size, one `key=value` line each.
 */
static NSString *AstryxMainImageHeader(void)
{
  const struct mach_header *header = _dyld_get_image_header(0);
  if (header == NULL || header->magic != MH_MAGIC_64) return @"";
  const struct mach_header_64 *mh = (const struct mach_header_64 *)header;
  const uint8_t *cursor = (const uint8_t *)(mh + 1);
  uint64_t textSize = 0;
  NSString *uuid = @"";
  for (uint32_t i = 0; i < mh->ncmds; i++) {
    const struct load_command *command = (const struct load_command *)cursor;
    if (command->cmd == LC_SEGMENT_64) {
      const struct segment_command_64 *segment = (const struct segment_command_64 *)command;
      if (strncmp(segment->segname, SEG_TEXT, sizeof(segment->segname)) == 0) textSize = segment->vmsize;
    } else if (command->cmd == LC_UUID) {
      uuid = [[NSUUID alloc] initWithUUIDBytes:((const struct uuid_command *)command)->uuid].UUIDString;
    }
    cursor += command->cmdsize;
  }
  const char *path = _dyld_get_image_name(0);
  NSString *image = path != NULL ? @(path).lastPathComponent : @"main";
  return [NSString stringWithFormat:@"image=%@\nimage_uuid=%@\nimage_base=0x%llx\nimage_slide=0x%llx\ntext_size=0x%llx\n", image, uuid,
                                    (unsigned long long)(uintptr_t)header, (unsigned long long)_dyld_get_image_vmaddr_slide(0), (unsigned long long)textSize];
}

static void AstryxInstallSignalHandlers(void)
{
  NSURL *file = AstryxSignalFile();
  if (file == nil) return;
  // Never through a link planted at the path, never inherited by a child process (security aacfd52c).
  sFd = open(file.fileSystemRepresentation, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0600);
  sPath = strdup(file.fileSystemRepresentation);
  struct stat opened;
  if (fstat(sFd, &opened) == 0) {
    sFdDev = opened.st_dev;
    sFdIno = opened.st_ino;
  }
  if (sFd < 0) return;
  NSString *header = [NSString stringWithFormat:@"version=%@\nbuild=%@\n%@backtrace:\n", AstryxInfoString(@"CFBundleShortVersionString"), AstryxInfoString(@"CFBundleVersion"), AstryxMainImageHeader()];
  // Allocated here, at launch (never in the handler), at the header's own size.
  sHeader = strdup(header.UTF8String);
  sHeaderLength = sHeader != NULL ? strlen(sHeader) : 0;
  // An alternate stack, so a stack overflow can still run the handler. sigaltstack is per thread: this covers the thread
  // that loads the platform (the main thread); a stack overflow on another thread has no stack for the handler, and
  // MetricKit's diagnostic (delivered on a later launch) still reports it.
  static char altStack[64 * 1024];
  stack_t stack = {.ss_sp = altStack, .ss_size = sizeof(altStack), .ss_flags = 0};
  sigaltstack(&stack, NULL);
  struct sigaction action;
  memset(&action, 0, sizeof(action));
  action.sa_sigaction = AstryxSignalHandler;
  action.sa_flags = SA_SIGINFO | SA_ONSTACK;
  sigemptyset(&action.sa_mask);
  for (size_t i = 0; i < sizeof(kSignals) / sizeof(kSignals[0]); i++) sigaction(kSignals[i], &action, &sPrevious[kSignals[i]]);
}

#pragma mark - Exceptions

static NSUncaughtExceptionHandler *sPreviousExceptionHandler = NULL;

static void AstryxExceptionHandler(NSException *exception)
{
  double now = NSDate.date.timeIntervalSince1970 * 1000.0;
  NSString *name = exception.name ?: @"NSException";
  NSMutableString *detail = [NSMutableString stringWithFormat:@"name=%@\nreason=%@\ncallStack:\n", name, exception.reason ?: @""];
  for (NSString *frame in exception.callStackSymbols ?: @[]) [detail appendFormat:@"%@\n", frame];
  AstryxWriteRecord([NSString stringWithFormat:@"exception-%.0f", now], @"exception", now, AstryxInfoString(@"CFBundleShortVersionString"), AstryxInfoString(@"CFBundleVersion"), name, detail);
  sExceptionWritten = 1;
  if (sPreviousExceptionHandler) sPreviousExceptionHandler(exception);
}

#pragma mark - MetricKit

static NSString *AstryxMachExceptionName(NSNumber *_Nullable type)
{
  switch (type.intValue) {
    case 1: return @"EXC_BAD_ACCESS";
    case 2: return @"EXC_BAD_INSTRUCTION";
    case 3: return @"EXC_ARITHMETIC";
    case 5: return @"EXC_SOFTWARE";
    case 6: return @"EXC_BREAKPOINT";
    case 10: return @"EXC_CRASH";
    case 11: return @"EXC_RESOURCE";
    case 12: return @"EXC_GUARD";
    default: return type != nil ? [NSString stringWithFormat:@"EXC_%d", type.intValue] : @"crash";
  }
}

@interface AstryxCrashMetricSubscriber : NSObject <MXMetricManagerSubscriber>
@end

@implementation AstryxCrashMetricSubscriber

- (void)didReceiveDiagnosticPayloads:(NSArray<MXDiagnosticPayload *> *)payloads API_AVAILABLE(ios(14.0))
{
  for (MXDiagnosticPayload *payload in payloads) {
    // The payload window's start: the earliest the crash can have happened (an app attributing a report to whoever was
    // signed in compares against it, so a late delivery is never credited to a later session).
    double timeMs = (payload.timeStampBegin ?: payload.timeStampEnd ?: NSDate.date).timeIntervalSince1970 * 1000.0;
    NSInteger index = 0;
    for (MXCrashDiagnostic *diagnostic in payload.crashDiagnostics) {
      NSData *json = [diagnostic JSONRepresentation];
      NSString *detail = json != nil ? [[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding] : @"";
      NSString *signature = AstryxMachExceptionName(diagnostic.exceptionType);
      if (diagnostic.signal != nil) {
        int sig = diagnostic.signal.intValue;
        const char *name = sig > 0 && sig < NSIG ? sys_signame[sig] : "unknown";
        signature = [signature stringByAppendingFormat:@" (SIG%@)", [@(name) uppercaseString]];
      }
      if (diagnostic.terminationReason.length > 0) signature = [signature stringByAppendingFormat:@" — %@", diagnostic.terminationReason];
      // The window's start and end, the diagnostic's place in the payload and the first 4 bytes of a SHA-256 of its JSON
      // (NSData's own hash covers only a prefix MetricKit's JSONs share): two payloads that share a window start never
      // collide (a colliding id would be skipped as already written).
      double endMs = (payload.timeStampEnd ?: NSDate.date).timeIntervalSince1970 * 1000.0;
      unsigned char digest[CC_SHA256_DIGEST_LENGTH] = {0};
      if (json != nil) CC_SHA256(json.bytes, (CC_LONG)json.length, digest);
      NSString *idString = [NSString stringWithFormat:@"metrickit-%.0f-%.0f-%ld-%02x%02x%02x%02x", timeMs, endMs, (long)index++, digest[0], digest[1], digest[2], digest[3]];
      AstryxWriteRecord(idString, @"metrickit", timeMs, diagnostic.applicationVersion ?: @"", diagnostic.metaData.applicationBuildVersion ?: @"", signature, detail ?: @"");
    }
  }
}

@end

static AstryxCrashMetricSubscriber *sSubscriber;
static BOOL sInstalled = NO;

/**
 * Installs the reporters at load, before the app's first frame, only when the app declared the key. Its own class:
 * RCT_EXPORT_MODULE already defines the module's +load (its registration).
 */
@interface AstryxCrashReportsInstaller : NSObject
@end

@implementation AstryxCrashReportsInstaller

+ (void)load
{
  if (!AstryxCrashReportsEnabled() || AstryxCrashDirectory() == nil) return;
  sInstalled = YES;
  // Off the launch path: pruning reads every record, so it runs on a background queue, not inside +load.
  dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY, 0), ^{
    AstryxPruneRecords();
  });
  AstryxCollectSignalFile();
  AstryxInstallSignalHandlers();
  sPreviousExceptionHandler = NSGetUncaughtExceptionHandler();
  NSSetUncaughtExceptionHandler(&AstryxExceptionHandler);
  dispatch_async(dispatch_get_main_queue(), ^{
    if (@available(iOS 14.0, *)) {
      sSubscriber = [AstryxCrashMetricSubscriber new];
      [MXMetricManager.sharedManager addSubscriber:sSubscriber];
    }
  });
  os_log(OS_LOG_DEFAULT, "AstryxCrashReports: crash reporters installed (signal fd %d, exception, metrickit)", sFd);
}

@end

/**
 * Where the reporters stand now, one line for diagnostics (list()'s `diagnostics`): installed or not, whether each
 * signal's action and the uncaught-exception handler are still ours (another library may replace them after launch),
 * the signal file's descriptor and the last run's signal file size.
 */
static NSString *AstryxCrashDiagnostics(void)
{
  if (!sInstalled) return @"not installed (the app does not declare AstryxCrashReports)";
  NSMutableArray<NSString *> *parts = [NSMutableArray arrayWithObject:@"installed"];
  for (size_t i = 0; i < sizeof(kSignals) / sizeof(kSignals[0]); i++) {
    struct sigaction now;
    memset(&now, 0, sizeof(now));
    sigaction(kSignals[i], NULL, &now);
    BOOL ours = (now.sa_flags & SA_SIGINFO) != 0 && now.sa_sigaction == AstryxSignalHandler;
    BOOL dflt = (now.sa_flags & SA_SIGINFO) == 0 && now.sa_handler == SIG_DFL;
    [parts addObject:[NSString stringWithFormat:@"SIG%@ %@", [@(sys_signame[kSignals[i]]) uppercaseString], ours ? @"ours" : dflt ? @"default" : @"other"]];
  }
  NSUncaughtExceptionHandler *handler = NSGetUncaughtExceptionHandler();
  [parts addObject:[NSString stringWithFormat:@"exception %@", handler == &AstryxExceptionHandler ? @"ours" : handler == NULL ? @"none" : @"other"]];
  struct stat fdStat, fileStat;
  BOOL fdOurs = sFd >= 0 && fstat(sFd, &fdStat) == 0 && sPath != NULL && stat(sPath, &fileStat) == 0 && fdStat.st_ino == fileStat.st_ino && fdStat.st_dev == fileStat.st_dev;
  [parts addObject:[NSString stringWithFormat:@"fd %d %@", sFd, fdOurs ? @"ours" : @"replaced"]];
  NSDictionary *attributes = [NSFileManager.defaultManager attributesOfItemAtPath:AstryxPreviousSignalFile().path error:nil];
  [parts addObject:[NSString stringWithFormat:@"previous-run.signal %@", attributes != nil ? [NSString stringWithFormat:@"%llu bytes", attributes.fileSize] : @"none"]];
  return [parts componentsJoinedByString:@"; "];
}


#pragma mark - Module

@interface AstryxCrashReports () <NativeAstryxCrashReportsSpec>
@end

@implementation AstryxCrashReports

@synthesize bundleManager = _bundleManager;

RCT_EXPORT_MODULE(AstryxCrashReports)

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (NSString *)ns
{
  // The namespace the project host hands each project module (AstryxPreviewHostView), as every other module reads it:
  // a project runtime is never `app`.
  return AstryxStorageNamespaceForModule(self);
}

- (facebook::react::ModuleConstants<JS::NativeAstryxCrashReports::Constants>)constantsToExport
{
  return [self getConstants];
}

- (facebook::react::ModuleConstants<JS::NativeAstryxCrashReports::Constants>)getConstants
{
  return facebook::react::typedConstants<JS::NativeAstryxCrashReports::Constants>({.version = kModuleVersion, .isEnabled = sInstalled});
}

static NSDictionary *AstryxRefusal(NSDictionary *base, NSString *reason, NSString *message)
{
  NSMutableDictionary *result = [base mutableCopy];
  result[@"status"] = @"error";
  result[@"reason"] = reason;
  result[@"message"] = message;
  return result;
}

- (void)list:(JS::NativeAstryxCrashReports::CrashReportsRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  if (![[self ns] isEqualToString:@"app"]) {
    resolve(AstryxRefusal(@{@"reports" : @[]}, @"not-allowed", @"Crash reports belong to the app's own runtime"));
    return;
  }
  if (!sInstalled) {
    resolve(AstryxRefusal(@{@"reports" : @[]}, @"unsupported", @"The app does not declare AstryxCrashReports"));
    return;
  }
  resolve(@{@"status" : @"ok", @"reports" : AstryxReadRecords(), @"diagnostics" : AstryxCrashDiagnostics(), @"reason" : @"", @"message" : @""});
}

- (void)clear:(JS::NativeAstryxCrashReports::CrashReportsClearRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  if (![[self ns] isEqualToString:@"app"]) {
    resolve(AstryxRefusal(@{@"removed" : @0}, @"not-allowed", @"Crash reports belong to the app's own runtime"));
    return;
  }
  // sInstalled first: without the key, nothing (not even the folder) is created.
  NSURL *dir = sInstalled ? AstryxCrashDirectory() : nil;
  if (dir == nil) {
    resolve(AstryxRefusal(@{@"removed" : @0}, @"unsupported", @"The app does not declare AstryxCrashReports"));
    return;
  }
  NSMutableSet<NSString *> *wanted = nil;
  // The optional is held for the loop: ids() returns it by value, and iterating a member of a temporary dangles.
  auto ids = request.ids();
  if (ids.has_value()) {
    wanted = [NSMutableSet set];
    for (NSString *one : *ids) [wanted addObject:one];
    if (wanted.count == 0) wanted = nil;
  }
  NSInteger removed = 0;
  for (NSDictionary *record in AstryxReadRecords()) {
    NSString *idString = record[@"id"];
    if (wanted != nil && ![wanted containsObject:idString]) continue;
    // Only a plain file name of this folder: an id with a path separator is never followed.
    if ([idString containsString:@"/"] || [idString hasPrefix:@"."]) continue;
    if ([NSFileManager.defaultManager removeItemAtURL:[dir URLByAppendingPathComponent:[idString stringByAppendingPathExtension:@"json"]] error:nil]) removed++;
  }
  resolve(@{@"status" : @"ok", @"removed" : @(removed), @"reason" : @"", @"message" : @""});
}

- (void)crashForTest:(JS::NativeAstryxCrashReports::CrashTestRequest &)request resolve:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  if (![[self ns] isEqualToString:@"app"]) {
    resolve(AstryxRefusal(@{}, @"not-allowed", @"Crash reports belong to the app's own runtime"));
    return;
  }
  // Twice gated: the reporters are installed, and a TEST build declared the trigger key.
  if (!sInstalled || !AstryxCrashReportsTestTriggerEnabled()) {
    resolve(AstryxRefusal(@{}, @"unsupported", @"Only a test build that declares AstryxCrashReportsTestTrigger crashes on purpose"));
    return;
  }
  NSString *kind = request.kind();
  if (![@[ @"segv", @"abort", @"exception" ] containsObject:kind ?: @""]) {
    resolve(AstryxRefusal(@{}, @"error", @"kind is segv, abort or exception"));
    return;
  }
  resolve(@{@"status" : @"ok", @"reason" : @"", @"message" : @""});
  // On the main queue, outside React Native's method call (which would catch an exception), once the answer is out.
  dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(0.3 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
    if ([kind isEqualToString:@"segv"]) {
      volatile uintptr_t address = 0x10; // unmapped: EXC_BAD_ACCESS (SIGSEGV) at 0x10
      *(volatile int *)address = 1;
    } else if ([kind isEqualToString:@"abort"]) {
      abort();
    } else {
      @throw [NSException exceptionWithName:@"AstryxCrashReportsTestException" reason:@"crashForTest" userInfo:nil];
    }
  });
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:(const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeAstryxCrashReportsSpecJSI>(params);
}

@end
