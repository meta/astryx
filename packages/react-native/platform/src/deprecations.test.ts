// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * scripts/check-deprecations.mjs: every `@deprecated` tag names the release that removes the member (R12, package-wide),
 * that release is a breaking release ahead of package.json's version (R17), and reaching it deletes the member — the
 * release commit fails while a tagged member or a dangling `exports` key remains (R18). `--inventory` lists the
 * deprecated public exports per entry through the type checker.
 */
import {execFileSync} from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const SCRIPT = path.resolve(__dirname, '../scripts/check-deprecations.mjs');

function run(
  args: string[],
  env: NodeJS.ProcessEnv = {},
): {status: number; out: string} {
  try {
    return {
      status: 0,
      out: execFileSync(process.execPath, [SCRIPT, ...args], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        env: {...process.env, ...env},
      }),
    };
  } catch (error) {
    const failed = error as {status: number; stdout: string; stderr: string};
    return {
      status: failed.status,
      out: `${failed.stdout ?? ''}${failed.stderr ?? ''}`,
    };
  }
}

function writeTree(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'deprecations-'));
  for (const [relative, text] of Object.entries(files)) {
    const full = path.join(root, relative);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, text);
  }
  return root;
}

function packageJson(
  version: string,
  exports: Record<string, string> = {'.': './src/index.ts'},
): string {
  return JSON.stringify({name: 'fixture', version, exports}, null, 2);
}

test('this package keeps every rule', () => {
  const result = run([]);
  expect(result.out).toContain('check:deprecations: PASS');
  expect(result.status).toBe(0);
});

test('R12: a tag without its removal sentence fails, a `//` deprecation fails, prose in backticks and a complete tag pass', () => {
  const root = writeTree({
    'package.json': packageJson('0.1.0'),
    'src/index.ts': "export {a, b, c, d} from './members';\n",
    'src/members.ts': [
      '/** @deprecated Use `b` (one build). */',
      'export const a = 1;',
      '/** @deprecated Use `c`. Removed in 0.8.0. */',
      'export const b = 2;',
      '// @deprecated: use `d`',
      'export const c = 3;',
      "/** Removed here with the switcher, following core's deprecation (its api-report `@deprecated`). */",
      'export const d = 4;',
      '',
    ].join('\n'),
    // Tests and node_modules are not read.
    'src/members.test.ts': '/** @deprecated */\nexport const t = 1;\n',
    'platform/src/node_modules/x/index.js':
      '/** @deprecated */\nmodule.exports = 1;\n',
  });
  const result = run(['--root', root]);
  expect(result.status).toBe(1);
  expect(result.out).toContain('FAIL (2)');
  expect(result.out).toContain(
    'src/members.ts:1: R12 a `@deprecated` tag ends with the release that removes the member (`Removed in 0.8.0.`)',
  );
  expect(result.out).toContain(
    'src/members.ts:5: R12 `@deprecated` in a `//` or `/* */` comment is not a doc tag',
  );
  expect(result.out).not.toContain('src/members.ts:3:');
  expect(result.out).not.toContain('src/members.ts:7:');
  fs.rmSync(root, {recursive: true, force: true});
});

test('R12 exception (ruling P2-10): a removal that waits on a condition passes without a release, and R17/R18 leave it alone', () => {
  const root = writeTree({
    'package.json': packageJson('0.9.0'),
    'src/index.ts': [
      '/**',
      ' * @packageDocumentation',
      ' * @deprecated Migrate to the router. Removed no earlier than the minor',
      ' * after the Android native stack host ships. Until then it is the only stack.',
      ' */',
      "export * from './legacy';",
      '',
    ].join('\n'),
    // Exactly the form, with a named event: anything else is still an R12 finding.
    'src/legacy.ts': [
      '/** @deprecated Use `next`. Removed no earlier than the release after. */',
      'export const otherWords = 1;',
      '/** @deprecated Use `next`. Removed no earlier than the minor after. */',
      'export const noEvent = 2;',
      '/** @deprecated Use `next`. Removed no earlier than the minor after it ships. */',
      'export const notNamed = 3;',
      '/** @deprecated Use `next`. Removed no earlier than the minor after the release. */',
      'export const tooShort = 4;',
      '/** @deprecated Use `next`. Removed no earlier than the minor after the next release ships. */',
      'export const vague = 5;',
      '/** @deprecated Use `next`. Removed no earlier than the minor after the iOS sheet host lands. */',
      'export const named = 6;',
      '',
    ].join('\n'),
  });
  const result = run(['--root', root]);
  expect(result.out).not.toContain('src/index.ts:');
  for (const line of [1, 3, 5, 7, 9])
    expect(result.out).toContain(
      `src/legacy.ts:${line}: R12 a \`@deprecated\` tag ends with the release that removes the member`,
    );
  expect(result.out).not.toContain('src/legacy.ts:11:');
  expect(result.out).toContain('FAIL (5)');
  expect(result.status).toBe(1);
  fs.rmSync(root, {recursive: true, force: true});
});

test('R17: the removal release is a breaking release ahead of the version (a later 0.<minor>.0 or 1.0.0 while 0.x; a later <major>.0.0 from 1.0)', () => {
  const zero = writeTree({
    'package.json': packageJson('0.7.0-rc.1'),
    'src/index.ts': [
      '/** @deprecated Removed in 0.8.5. */',
      'export const patch = 1;',
      '/** @deprecated Removed in 0.9.0. */',
      'export const laterMinor = 2;',
      '/** @deprecated Removed in 1.0.0. */',
      'export const major = 3;',
      '/** @deprecated Removed in 0.8.0. */',
      'export const nextMinor = 4;',
      '/** @deprecated Removed in 0.10.0. */',
      'export const twoDigitMinor = 5;',
      '',
    ].join('\n'),
  });
  const zeroResult = run(['--root', zero]);
  expect(zeroResult.status).toBe(1);
  expect(zeroResult.out).toContain('FAIL (1)');
  expect(zeroResult.out).toContain(
    'src/index.ts:1: R17 `Removed in 0.8.5.` is not a breaking release ahead of 0.7.0',
  );
  fs.rmSync(zero, {recursive: true, force: true});

  const one = writeTree({
    'package.json': packageJson('1.8.0'),
    'src/index.ts': [
      '/** @deprecated Removed in 1.9.0. */',
      'export const minor = 1;',
      '/** @deprecated Removed in 2.0.0. */',
      'export const major = 2;',
      '',
    ].join('\n'),
  });
  const oneResult = run(['--root', one]);
  expect(oneResult.status).toBe(1);
  expect(oneResult.out).toContain('FAIL (1)');
  expect(oneResult.out).toContain(
    'src/index.ts:1: R17 `Removed in 1.9.0.` is not a breaking release ahead of 1.8.0',
  );
  fs.rmSync(one, {recursive: true, force: true});
});

test('R18: once the version reaches a removal release every tagged member fails — the release candidate included — and a dangling exports key fails', () => {
  const files = {
    'src/index.ts': [
      "export {keys} from './storage';",
      "export type {Old} from './storage';",
      '',
    ].join('\n'),
    'src/storage.ts': [
      'export const storage = {',
      '  /** @deprecated Pass one options object: `keys({prefix})`. Removed in 0.8.0. */',
      '  keys(prefix: string): string[] {',
      '    return [prefix];',
      '  },',
      '};',
      'export const keys = storage.keys;',
      '/** @deprecated Use `New`. Removed in 0.9.0. */',
      'export type Old = string;',
      '',
    ].join('\n'),
    'src/legacy/index.ts': [
      '/**',
      ' * The old binding.',
      ' * @packageDocumentation',
      ' * @deprecated Migrate to `./new`. Removed in 0.8.0.',
      ' */',
      "export {legacy} from './binding';",
      '',
    ].join('\n'),
    'src/legacy/binding.ts': 'export const legacy = 1;\n',
  };
  const exportsMap = {
    '.': './src/index.ts',
    './legacy': './src/legacy/index.ts',
  };
  for (const version of ['0.8.0', '0.8.0-rc.1', '0.8.1']) {
    const root = writeTree({
      ...files,
      'package.json': packageJson(version, exportsMap),
    });
    const result = run(['--root', root]);
    expect(result.status).toBe(1);
    expect(result.out).toContain('FAIL (2)');
    expect(result.out).toContain(
      `src/storage.ts:2: R18 \`Removed in 0.8.0.\` has come (package.json is ${version}): delete \`keys\``,
    );
    expect(result.out).toContain(
      `src/legacy/index.ts:1: R18 \`Removed in 0.8.0.\` has come (package.json is ${version}): delete this entry`,
    );
    // 0.9.0 is still ahead.
    expect(result.out).not.toContain('src/storage.ts:8:');
    fs.rmSync(root, {recursive: true, force: true});
  }

  // Before the release every tag is fine; after the deletion the tree passes — unless the exports key outlived the entry.
  const before = writeTree({
    ...files,
    'package.json': packageJson('0.7.3', exportsMap),
  });
  expect(run(['--root', before]).out).toContain('check:deprecations: PASS');
  fs.rmSync(before, {recursive: true, force: true});

  const cleaned = writeTree({
    'package.json': packageJson('0.8.0', exportsMap),
    'src/index.ts': "export type {Old} from './storage';\n",
    'src/storage.ts': [
      'export const storage = {keys(options: {prefix?: string}): string[] {',
      '  return [options.prefix ?? ""];',
      '}};',
      '/** @deprecated Use `New`. Removed in 0.9.0. */',
      'export type Old = string;',
      '',
    ].join('\n'),
  });
  const dangling = run(['--root', cleaned]);
  expect(dangling.status).toBe(1);
  expect(dangling.out).toContain('FAIL (1)');
  expect(dangling.out).toContain(
    'package.json: R18 exports["./legacy"] points at ./src/legacy/index.ts, which does not exist',
  );
  fs.writeFileSync(path.join(cleaned, 'package.json'), packageJson('0.8.0'));
  expect(run(['--root', cleaned]).out).toContain('check:deprecations: PASS');
  fs.rmSync(cleaned, {recursive: true, force: true});
});

test('--inventory lists the deprecated public exports per entry (alias and target tags) and a deprecated entry', () => {
  const root = writeTree({
    'package.json': packageJson('0.1.0', {
      '.': './src/index.ts',
      './legacy': './src/legacy/index.ts',
      './data.json': './src/data.json',
    }),
    'src/index.ts': [
      'export {',
      '  /** @deprecated Import it from `./host`. Removed in 0.8.0. */',
      '  plumbing,',
      '  current,',
      "} from './members';",
      "export {oldName} from './members';",
      "export type {OldShape} from './members';",
      '',
    ].join('\n'),
    'src/members.ts': [
      'export const plumbing = 1;',
      'export const current = 2;',
      '/** @deprecated Use `newName`. Removed in 0.8.0. */',
      'export const oldName = 3;',
      '/** @deprecated Use `Shape`. Removed in 0.8.0. */',
      'export type OldShape = {a: number};',
      '',
    ].join('\n'),
    // The entry's comment precedes an `export … from` line: TypeScript attaches it to no export (a declaration would take it).
    'src/legacy/index.ts': [
      '/**',
      ' * @packageDocumentation',
      ' * @deprecated Migrate to `./new`. Removed in 0.8.0.',
      ' */',
      "export {legacy} from './binding';",
      '',
    ].join('\n'),
    'src/legacy/binding.ts': 'export const legacy = 1;\n',
    'src/data.json': '{}\n',
  });
  const result = run(['--root', root, '--inventory', '--json']);
  expect(result.status).toBe(0);
  const parsed = JSON.parse(result.out) as {
    rows: {
      entry: string;
      name: string;
      kind: string;
      removal: string | null;
      origin: string;
    }[];
    entries: string[];
  };
  expect(parsed.entries).toEqual(['.', './legacy']);
  expect(
    parsed.rows.map(row => [row.entry, row.name, row.kind, row.removal]),
  ).toEqual([
    ['.', 'plumbing', 'value', '0.8.0'],
    ['.', 'oldName', 'value', '0.8.0'],
    ['.', 'OldShape', 'type', '0.8.0'],
    ['./legacy', '*', 'entry', '0.8.0'],
  ]);
  expect(parsed.rows[0]?.origin).toBe('src/index.ts:3');
  expect(parsed.rows[1]?.origin).toBe('src/index.ts:6');
  const table = run(['--root', root, '--inventory']).out;
  expect(table).toContain(
    '| `./legacy` | *(the whole entry)* | entry | 0.8.0 |',
  );
  expect(table).toContain('4 deprecated public exports over 2 entries');
  fs.rmSync(root, {recursive: true, force: true});
});

test('comments come from the scanner: a comment-shaped string, template or regular expression is not a tag, and messages name the member on the same line, a union value or a re-exported alias', () => {
  const files = {
    'src/index.ts':
      "export {Thing} from './thing';\nexport {options, type Reason, TEMPLATE, STRING, REGEX, a} from './members';\n",
    'src/thing.ts': 'export const Thing = 1;\n',
    'src/members.ts': [
      "export const TEMPLATE = `/** @deprecated template */ ${'x'} /** @deprecated ${{a: 1}.a} more */ // @deprecated`;",
      "export const STRING = '/** @deprecated string */';",
      'export const REGEX = /\\/\\*\\* @deprecated \\*\\//;',
      'export const options = {',
      '  /** @deprecated Use `next`. Removed in 0.8.0. */ previous: 1,',
      '};',
      'export type Reason =',
      '  /** @deprecated Never answered. Removed in 0.8.0. */',
      "  | 'unsupported-option'",
      "  | 'http';",
      '/** Real. @deprecated Use `b`. Removed in 0.8.0. */',
      'export const a = 1;',
      '',
    ].join('\n'),
    'src/aliases.ts': [
      'export {',
      '  /** @deprecated Import it from `./host`. Removed in 0.8.0. */',
      '  Thing,',
      "} from './thing';",
      '',
    ].join('\n'),
  };
  const before = writeTree({...files, 'package.json': packageJson('0.1.0')});
  const clean = run(['--root', before]);
  expect(clean.out).toContain('check:deprecations: PASS');
  fs.rmSync(before, {recursive: true, force: true});

  const reached = writeTree({...files, 'package.json': packageJson('0.8.0')});
  const result = run(['--root', reached]);
  expect(result.out).toContain('FAIL (4)');
  expect(result.out).toContain(
    'src/members.ts:5: R18 `Removed in 0.8.0.` has come (package.json is 0.8.0): delete `previous`',
  );
  expect(result.out).toContain(
    "src/members.ts:8: R18 `Removed in 0.8.0.` has come (package.json is 0.8.0): delete `'unsupported-option'`",
  );
  expect(result.out).toContain(
    'src/members.ts:11: R18 `Removed in 0.8.0.` has come (package.json is 0.8.0): delete `a`',
  );
  expect(result.out).toContain(
    'src/aliases.ts:2: R18 `Removed in 0.8.0.` has come (package.json is 0.8.0): delete `Thing`',
  );
  fs.rmSync(reached, {recursive: true, force: true});
});

test("the shipped native and build files keep the rules too: the package's own notices carry the sentence (R12), and a reached release fails every `removed in` phrase (R18)", () => {
  const files = {
    'src/index.ts': 'export {};\n',
    'platform/android/build.gradle': [
      "if (legacy != null) logger.warn('[astryx] oldProperty is deprecated: set newProperty. Removed in 0.8.0.')",
      "if (older != null) logger.warn('[astryx] olderProperty is deprecated: set newProperty')",
      '',
    ].join('\n'),
    'platform/scripts/podfile/helper.rb':
      "Pod::UI.warn '[astryx] old_helper is deprecated: call new_helper. Removed in 0.8.0.'\n",
    'platform/android/src/main/java/x/A.kt': [
      'class A : ReactPackage {',
      '  @Deprecated("Legacy packages provide their modules here")',
      '  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> = emptyList()',
      '',
      '  @Deprecated("Use newThing(). Removed in 0.8.0.")',
      '  fun oldThing() = newThing()',
      '',
      '  @Deprecated("Use newer()")',
      '  fun older() = newer()',
      '}',
      '',
    ].join('\n'),
    'platform/android/src/test/java/x/ATest.kt':
      '@Deprecated("no sentence, but a test")\nfun t() = Unit\n',
    'platform/ios/thing/AstryxThing.h': [
      "// EncryptedSharedPreferences is deprecated upstream; not the package's notice.",
      '- (void)oldMethod __attribute__((deprecated("Use newMethod. Removed in 0.8.0.")));',
      '- (void)olderMethod DEPRECATED_MSG_ATTRIBUTE("Use newMethod");',
      '',
    ].join('\n'),
    'platform/ios/thing/AstryxThing.swift': [
      '@available(iOS, deprecated: 17.0)',
      'override func traitCollectionDidChange(_ previous: UITraitCollection?) {}',
      '@available(*, deprecated, message: "Use newThing(). Removed in 0.8.0.")',
      'func oldThing() {}',
      '',
    ].join('\n'),
  };
  const before = writeTree({...files, 'package.json': packageJson('0.1.0')});
  const result = run(['--root', before]);
  expect(result.status).toBe(1);
  expect(result.out).toContain('FAIL (3)');
  expect(result.out).toContain(
    'platform/android/build.gradle:2: R12 a deprecation notice names the release that removes the member',
  );
  expect(result.out).toContain(
    'platform/android/src/main/java/x/A.kt:8: R12 a deprecation notice names the release that removes the member (`Removed in 0.8.0.`): @Deprecated("Use newer()")',
  );
  expect(result.out).toContain(
    'platform/ios/thing/AstryxThing.h:3: R12 a deprecation notice names the release that removes the member',
  );
  expect(result.out).not.toContain('A.kt:2:'); // an override of a deprecated framework method
  expect(result.out).not.toContain('ATest.kt'); // tests are not read
  expect(result.out).not.toContain('AstryxThing.swift:1:'); // a platform-version availability, not the package's notice
  fs.rmSync(before, {recursive: true, force: true});

  const reached = writeTree({...files, 'package.json': packageJson('0.8.0')});
  const teeth = run(['--root', reached]);
  expect(teeth.out).toContain('FAIL (8)');
  for (const where of [
    'platform/android/build.gradle:1',
    'platform/scripts/podfile/helper.rb:1',
    'platform/android/src/main/java/x/A.kt:5',
    'platform/ios/thing/AstryxThing.h:2',
    'platform/ios/thing/AstryxThing.swift:3',
  ]) {
    expect(teeth.out).toContain(
      `${where}: R18 \`removed in 0.8.0\` has come (package.json is 0.8.0): delete what this line keeps`,
    );
  }
  fs.rmSync(reached, {recursive: true, force: true});
});

test('without TypeScript the walk falls back to comment patterns, says so, and still holds R12, R17 and R18', () => {
  const root = writeTree({
    'package.json': packageJson('0.8.0'),
    'src/index.ts': [
      '/** @deprecated Use `b` (one build). */',
      'export const a = 1;',
      '// @deprecated line',
      'export const b = 2;',
      '/** @deprecated Use `c`. Removed in 0.8.0. */',
      'export const c = 3;',
      '/** @deprecated Use `d`. Removed in 0.8.1. */',
      'export const d = 4;',
      '',
    ].join('\n'),
  });
  const result = run(['--root', root], {
    ASTRYX_CHECK_DEPRECATIONS_NO_TYPESCRIPT: '1',
  });
  expect(result.status).toBe(1);
  expect(result.out).toContain('TypeScript not found');
  expect(result.out).toContain('FAIL (4)');
  expect(result.out).toContain(
    'src/index.ts:1: R12 a `@deprecated` tag ends with the release that removes the member',
  );
  expect(result.out).toContain(
    'src/index.ts:3: R12 `@deprecated` in a `//` or `/* */` comment is not a doc tag',
  );
  expect(result.out).toContain(
    'src/index.ts:5: R18 `Removed in 0.8.0.` has come (package.json is 0.8.0): delete `c`',
  );
  expect(result.out).toContain(
    'src/index.ts:7: R17 `Removed in 0.8.1.` is not a breaking release ahead of 0.8.0',
  );
  expect(run([], {ASTRYX_CHECK_DEPRECATIONS_NO_TYPESCRIPT: '1'}).out).toContain(
    'check:deprecations: PASS',
  );
  fs.rmSync(root, {recursive: true, force: true});
});
