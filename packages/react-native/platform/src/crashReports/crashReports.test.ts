// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AstryxCrashReports: the wrapper reads the module's answers (reports kept whole, unknown sources dropped, oldest first)
 * and never rejects; and the iOS side is off unless the app declares it, refuses a Preview project, and keeps its signal
 * handler to async-signal-safe calls (source checks; real crashes are device evidence).
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  AstryxCrashReports,
  setCrashReportsModuleForTesting,
} from './crashReports';
import type {Spec} from '../specs/NativeAstryxCrashReports';

afterEach(() => setCrashReportsModuleForTesting(undefined));

const fake = (over: Partial<Record<keyof Spec, unknown>> = {}): Spec =>
  ({
    getConstants: () => ({version: 1, isEnabled: true}),
    list: jest.fn(async () => ({
      status: 'ok',
      reason: '',
      message: '',
      reports: [
        {
          id: 'signal-2',
          source: 'signal',
          time: 20,
          version: '1.0',
          build: '410',
          signature: 'SIGSEGV',
          detail: 'x'.repeat(100000),
        },
        {
          id: 'metrickit-1',
          source: 'metrickit',
          time: 10,
          version: '1.0',
          build: '409',
          signature: 'EXC_BAD_ACCESS (SIGSEGV)',
          detail: '{}',
        },
        {
          id: 'odd',
          source: 'other',
          time: 5,
          version: '',
          build: '',
          signature: '',
          detail: '',
        },
      ],
    })),
    clear: jest.fn(async () => ({
      status: 'ok',
      removed: 2,
      reason: '',
      message: '',
    })),
    ...over,
  }) as unknown as Spec;

test('without the module: unavailable, not enabled, no-module answers', async () => {
  setCrashReportsModuleForTesting(null);
  expect(AstryxCrashReports.isAvailable()).toBe(false);
  expect(AstryxCrashReports.isEnabled()).toBe(false);
  await expect(AstryxCrashReports.list()).resolves.toEqual({
    ok: false,
    reason: 'no-module',
  });
});

test('list: reports oldest first, each whole; an unknown source is dropped', async () => {
  setCrashReportsModuleForTesting(fake());
  expect(AstryxCrashReports.isEnabled()).toBe(true);
  const result = await AstryxCrashReports.list();
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.reports.map(r => r.id)).toEqual(['metrickit-1', 'signal-2']);
  expect(result.reports[1]!.detail).toHaveLength(100000);
});

test('clear: ids passed through, or {} for all; a refusal is data', async () => {
  const module = fake();
  setCrashReportsModuleForTesting(module);
  await expect(AstryxCrashReports.clear(['a'])).resolves.toEqual({
    ok: true,
    removed: 2,
  });
  expect(module.clear).toHaveBeenCalledWith({ids: ['a']});
  await AstryxCrashReports.clear();
  expect(module.clear).toHaveBeenLastCalledWith({});
  setCrashReportsModuleForTesting(
    fake({
      list: async () => ({
        status: 'error',
        reason: 'not-allowed',
        message: 'The app’s own runtime only',
        reports: [],
      }),
    }),
  );
  await expect(AstryxCrashReports.list()).resolves.toEqual({
    ok: false,
    reason: 'not-allowed',
    message: 'The app’s own runtime only',
  });
});

describe('iOS (source checks)', () => {
  const mm = fs.readFileSync(
    path.join(__dirname, '../../ios/crash/AstryxCrashReports.mm'),
    'utf8',
  );
  const handler = mm.slice(
    mm.indexOf('static void AstryxSignalHandler('),
    mm.indexOf('\n}\n', mm.indexOf('static void AstryxSignalHandler(')),
  );

  test('off unless the app declares the Bool key; the app runtime only', () => {
    expect(mm).toContain(
      '[value isKindOfClass:NSNumber.class] && CFGetTypeID((__bridge CFTypeRef)value) == CFBooleanGetTypeID() && [value boolValue]',
    );
    expect(mm).toContain('objectForInfoDictionaryKey:@"AstryxCrashReports"');
    expect(mm).toContain('if (![[self ns] isEqualToString:@"app"])');
    // The namespace the project host hands each project module, never one derived from the bundle URL.
    expect(mm).toContain('return AstryxStorageNamespaceForModule(self);');
    expect(mm).not.toContain('AstryxStorageNamespaceForBundleURL');
    // clear() creates nothing without the key.
    expect(mm).toContain(
      'NSURL *dir = sInstalled ? AstryxCrashDirectory() : nil;',
    );
  });

  test('the signal handler uses only async-signal-safe calls, chains to the previous action and re-raises', () => {
    expect(handler.length).toBeGreaterThan(100);
    // No allocation, Objective-C, stdio or locks in the handler.
    expect(handler).not.toMatch(
      /@"|NSString|NSDate|malloc|printf|fopen|dispatch_|os_log|strdup|objc_|stringWith/,
    );
    expect(handler).not.toMatch(/\[[A-Za-z_]+ [A-Za-z_]+[\]:]/); // no Objective-C message send
    // The handler opens the signal file itself (open() is async-signal-safe), the launch-time descriptor as fallback.
    // Never through a link planted at the path, never inherited by a child (security aacfd52c): both opens carry the flags.
    expect(handler).toContain(
      'int fd = sPath != NULL ? open(sPath, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0600) : -1;',
    );
    expect(mm).toContain(
      'sFd = open(file.fileSystemRepresentation, O_WRONLY | O_CREAT | O_TRUNC | O_NOFOLLOW | O_CLOEXEC, 0600);',
    );
    expect(handler).toContain('(void)write(fd, line, n);');
    expect(handler).toContain(
      'if (fstat(sFd, &now) == 0 && now.st_dev == sFdDev && now.st_ino == sFdIno) fd = sFd;',
    );
    expect(handler).toContain('backtrace(frames,');
    // Raw return addresses as hex; no backtrace_symbols(_fd) (dladdr takes dyld's lock) and no dyld call at all.
    expect(handler).toContain(
      'n = AstryxFormatHex((uintptr_t)frames[i], line);',
    );
    expect(handler).not.toMatch(/backtrace_symbols|dladdr|_dyld_/);
    // One report when threads fault together; the crash handed on unchanged: the previous action back first, a previous
    // SA_SIGINFO handler called with the original info and context, a hardware fault left to fault again (never
    // re-raised from here, so the system report keeps EXC_BAD_ACCESS and the fault address), only SIGABRT/SI_USER raised.
    expect(handler).toContain(
      '__atomic_exchange_n(&sHandling, 1, __ATOMIC_SEQ_CST) == 0',
    );
    expect(handler).toContain('sigaction(sig, &previous, NULL);');
    expect(handler).toContain('previous.sa_sigaction(sig, info, context);');
    expect(handler).toContain(
      'if (sig != SIGABRT && info != NULL && info->si_code > 0 && info->si_code < SI_USER) return;',
    );
    expect(handler).toContain(
      '(void *)previous.sa_sigaction != (void *)SIG_IGN',
    );
    expect(handler.indexOf('sigaction(sig, &previous, NULL);')).toBeLessThan(
      handler.indexOf('previous.sa_sigaction(sig, info, context);'),
    );
  });

  test("the main image's UUID, load address, slide and __TEXT size are read at launch for the header; the next launch adds main-image offsets", () => {
    expect(mm).toContain('static NSString *AstryxMainImageHeader(void)');
    expect(mm).toContain('image_base=0x%llx');
    expect(mm).toContain('AstryxSymbolicatedSignalText(text)');
  });

  test('crashForTest is a no-op unless a test build declares AstryxCrashReportsTestTrigger as a true Bool (and the reporters are installed)', () => {
    expect(mm).toContain(
      'objectForInfoDictionaryKey:@"AstryxCrashReportsTestTrigger"',
    );
    expect(mm).toContain(
      'if (!sInstalled || !AstryxCrashReportsTestTriggerEnabled()) {',
    );
  });

  test('both Info.plist keys are declared for the app shell; the test trigger may be set in a shell profile only', () => {
    const core = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, '../../declarations/core.json'),
        'utf8',
      ),
    ) as {
      ios: {
        infoPlist: Array<{
          key: string;
          value: unknown;
          owner?: string;
          profileOnly?: boolean;
        }>;
      };
    };
    const entry = (key: string) => core.ios.infoPlist.find(e => e.key === key);
    expect(entry('AstryxCrashReports')).toMatchObject({
      value: false,
      owner: 'app',
    });
    expect(entry('AstryxCrashReports')?.profileOnly).toBeUndefined();
    // A generated shell refuses the trigger in the base manifest and accepts it in a profile (e.g. `testing`).
    expect(entry('AstryxCrashReportsTestTrigger')).toMatchObject({
      value: false,
      owner: 'app',
      profileOnly: true,
    });
  });

  test("a signal record id carries the second, the signal and the process; the last run's file is kept as previous-run.signal; list() reports diagnostics", () => {
    expect(mm).toContain(
      '[NSString stringWithFormat:@"signal-%ld-%d-%d", seconds, sig, pid]',
    );
    expect(mm).toContain('moveItemAtURL:current toURL:file');
    expect(mm).toContain('@"diagnostics" : AstryxCrashDiagnostics()');
  });

  test('records are kept 14 days (pruned at launch by their time), never cut', () => {
    expect(mm).toContain(
      'static const double kRetentionMs = 14.0 * 24 * 60 * 60 * 1000;',
    );
    expect(mm).toMatch(
      /sInstalled = YES;\n[^\n]*\n\s*dispatch_async\(dispatch_get_global_queue\(QOS_CLASS_UTILITY, 0\), \^\{\n\s*AstryxPruneRecords\(\);/,
    );
  });

  test('MetricKit crash diagnostics are kept whole, and the exception handler chains', () => {
    expect(mm).toContain(
      'for (MXCrashDiagnostic *diagnostic in payload.crashDiagnostics)',
    );
    expect(mm).toContain('[diagnostic JSONRepresentation]');
    expect(mm).toContain(
      'if (sPreviousExceptionHandler) sPreviousExceptionHandler(exception);',
    );
  });

  test("the reporters install from their own class's +load (RCT_EXPORT_MODULE owns the module's)", () => {
    const module = mm.slice(mm.indexOf('@implementation AstryxCrashReports\n'));
    expect(module).toContain('RCT_EXPORT_MODULE(AstryxCrashReports)');
    expect(module).not.toContain('+ (void)load');
    expect(mm).toContain('@implementation AstryxCrashReportsInstaller');
  });
});

describe('the namespace self-gate (security review, 8205f6fa on c7de6d175)', () => {
  const mm = fs.readFileSync(
    path.join(__dirname, '../../ios/crash/AstryxCrashReports.mm'),
    'utf8',
  );
  const specMethods: string[] = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, '../specs/first-release.json'),
      'utf8',
    ),
  ).NativeAstryxCrashReports.methods;

  test('iOS: every spec method refuses a project runtime (namespace not `app`) with not-allowed as its first statement, before any store read', () => {
    expect(specMethods.sort()).toEqual(['clear', 'crashForTest', 'list']);
    for (const name of specMethods) {
      const head = `- (void)${name}:(JS::NativeAstryxCrashReports::`;
      const at = mm.indexOf(head);
      expect([name, at > 0]).toEqual([name, true]);
      const body = mm.slice(mm.indexOf('{', at) + 1, mm.indexOf('\n}\n', at));
      // The first statement is the gate, and it returns.
      expect([
        name,
        body
          .trimStart()
          .startsWith('if (![[self ns] isEqualToString:@"app"]) {'),
      ]).toEqual([name, true]);
      const gate = body.slice(0, body.indexOf('return;') + 'return;'.length);
      expect([name, gate]).toEqual([
        name,
        expect.stringContaining('@"not-allowed"'),
      ]);
      expect([name, gate]).not.toEqual([
        name,
        expect.stringMatching(
          /AstryxCrashDirectory|AstryxReadRecords|AstryxCrashDiagnostics|sInstalled/,
        ),
      ]);
    }
    // The namespace is the one the project host hands the module (never derived from the bundle URL).
    expect(mm).toContain('return AstryxStorageNamespaceForModule(self);');
  });

  test('Android: no native AstryxCrashReports module yet (JS answers no-module); one that lands must add the same gate and its test here', () => {
    const roots = [
      '../../android/src/main/java',
      '../../android/src/preview/java',
    ].map(p => path.join(__dirname, p));
    const kotlin: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(kt|java)$/.test(e.name)) kotlin.push(p);
      }
    };
    roots.filter(r => fs.existsSync(r)).forEach(walk);
    const modules = kotlin.filter(f =>
      /NAME\s*=\s*"AstryxCrashReports"|@ReactModule\(name\s*=\s*"AstryxCrashReports"/.test(
        fs.readFileSync(f, 'utf8'),
      ),
    );
    expect(modules).toEqual([]);
  });
});
