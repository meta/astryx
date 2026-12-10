// Copyright (c) Meta Platforms, Inc. and affiliates.

// The guarded deletes (./owned-dir.mjs, ./owned-dir.sh) and every script route that uses them. Refused, with a message
// and nothing removed: /, the home folder, a folder holding it or the working directory, a literal ~, a symbolic link to
// a folder with and without the marker, a foreign non-empty folder, an empty, relative or garbage path, a file. Removed:
// only an empty folder or one carrying the owner's marker. Routes: the hosted-bundle render gate's cleanup of the path
// it parses from the release smoke's log, the release smoke's scratch app, hermetic-ios-export.sh's --out and --work and
// its embed.sh build phase, build-lib's lib/ under --package.
// Safety: every case runs with a fake home folder, and the shell cases with an `rm` on PATH that refuses any path
// outside this test's own temporary folder, so a broken guard fails the test without removing anything real.
//   node --test packages/react-native/scripts/owned-dir.test.mjs   (npm run platform:test:scripts)

import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {after, test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {RefusedDelete, ownedCheck, ownedMkdir, ownedMkdtemp, ownedRemove} from './owned-dir.mjs';
import {LIB_MARKER, buildLib} from './build-lib.mjs';
import {SMOKE_MARKER, scratchApp} from '../../../scripts/release/release-smoke.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const HELPER = path.join(HERE, 'owned-dir.sh');
const RENDER = path.join(REPO, 'packages/react-native/platform/scripts/check-hosted-bundle-render.sh');
const EXPORT = path.join(REPO, 'scripts/hermetic-ios-export.sh');
const BUILD_LIB = path.join(HERE, 'build-lib.mjs');
const MARKER = '.astryx-owned-dir-test';
const OUT_MARKER = '.astryx-hermetic-ios-export';
const WORK_MARKER = '.astryx-hermetic-ios-export-work';

const ROOT = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'owned-dir-test-')));
after(() => fs.rmSync(ROOT, {recursive: true, force: true}));
const FAKE_HOME = path.join(ROOT, 'homes', 'me');
const CWD = path.join(ROOT, 'cwd');
const STUB = path.join(ROOT, 'stub-bin');
const STUB_LOG = path.join(ROOT, 'stub-rm.log');
fs.mkdirSync(FAKE_HOME, {recursive: true});
fs.writeFileSync(path.join(FAKE_HOME, 'data.txt'), 'the home folder\n');
fs.mkdirSync(CWD, {recursive: true});
fs.mkdirSync(STUB, {recursive: true});
fs.writeFileSync(path.join(STUB, 'rm'), `#!/bin/sh
# Test stub: removes only paths inside the test's own folder; anything else is logged and refused.
for arg in "$@"; do
  case "$arg" in -*) continue ;; esac
  case "$arg" in "$OWNED_TEST_ROOT"/?*) ;; *) printf 'rm outside the test folder: %s\\n' "$arg" >> "$OWNED_TEST_ROOT/stub-rm.log"; exit 97 ;; esac
done
exec /bin/rm "$@"
`, {mode: 0o755});
// macOS ditto, for embed.sh on Linux: `ditto SRC DST` copies SRC's contents into DST.
fs.writeFileSync(path.join(STUB, 'ditto'), '#!/bin/sh\nmkdir -p "$2" && cp -R "$1/." "$2/"\n', {mode: 0o755});
const ENV = {...process.env, HOME: FAKE_HOME, PATH: `${STUB}${path.delimiter}${process.env.PATH}`, OWNED_TEST_ROOT: ROOT};

let serial = 0;
const fresh = name => path.join(ROOT, 'cases', `${name}-${serial++}`);
function folder(name, {marker = null, data = true} = {}) {
  const dir = fresh(name);
  fs.mkdirSync(dir, {recursive: true});
  if (data) fs.writeFileSync(path.join(dir, 'data.txt'), 'someone else\'s file\n');
  if (marker) fs.writeFileSync(path.join(dir, marker), 'written by the test\n');
  return dir;
}
function link(name, target) {
  const at = fresh(name);
  fs.mkdirSync(path.dirname(at), {recursive: true});
  fs.symlinkSync(target, at, 'dir');
  return at;
}
const intact = dir => assert.ok(fs.existsSync(path.join(dir, 'data.txt')), `${dir} still holds its files`);
function noStrayRm() {
  assert.equal(fs.existsSync(STUB_LOG) ? fs.readFileSync(STUB_LOG, 'utf8') : '', '', 'no rm was attempted outside the test folder');
}
const run = (command, args, options = {}) => spawnSync(command, args, {encoding: 'utf8', env: ENV, cwd: CWD, ...options});
const bashHelper = (body, ...args) => run('bash', ['-c', `. "$0"; ${body}`, HELPER, ...args]);

/** The refusal matrix every guard and route is held to: [label, path, reason class, the folder that must stay]. */
function refusalCases(marker) {
  const markedTarget = folder('marked-target', {marker});
  const unmarkedTarget = folder('unmarked-target');
  const foreign = folder('foreign');
  const file = path.join(folder('holder'), 'data.txt');
  const markerIsLink = folder('marker-link');
  fs.symlinkSync(path.join(markerIsLink, 'data.txt'), path.join(markerIsLink, marker));
  return [
    ['the filesystem root', '/', 'root', null],
    ['the home folder', FAKE_HOME, 'home', FAKE_HOME],
    ['a folder holding the home folder', path.dirname(FAKE_HOME), 'home', FAKE_HOME],
    ['the working directory', CWD, 'home', null],
    ['a literal ~', '~', 'relative', null],
    ['a literal ~/path', '~/x', 'relative', null],
    ['an empty path', '', 'empty', null],
    ['a relative path', 'tmp/scratch', 'relative', null],
    ['a path holding a control character', `${ROOT}/bad\u0001name`, 'garbage', null],
    ['a path holding a newline', `${ROOT}/line\nbreak`, 'garbage', null],
    ['a symbolic link to a marked folder', link('to-marked', markedTarget), 'symlink', markedTarget],
    ['a symbolic link to an unmarked folder', link('to-unmarked', unmarkedTarget), 'symlink', unmarkedTarget],
    ['a foreign non-empty folder', foreign, 'foreign', foreign],
    ['a folder whose marker is a symbolic link', markerIsLink, 'foreign', markerIsLink],
    ['a file', file, 'not-folder', path.dirname(file)],
  ];
}

test('Node guard: refuses /, the home folder, ~, symbolic links, foreign folders, empty, relative and garbage paths; nothing removed', () => {
  const removed = [];
  const where = {home: FAKE_HOME, cwd: CWD, rm: dir => removed.push(dir)};
  for (const [label, dir, reason, keep] of refusalCases(MARKER)) {
    assert.throws(() => ownedRemove(dir, MARKER, where), error => error instanceof RefusedDelete && error.reason === reason && /nothing was removed/.test(error.message), label);
    if (keep) intact(keep);
  }
  assert.deepEqual(removed, [], 'the remover was never called');
  assert.throws(() => ownedCheck(folder('x', {marker: MARKER}), 'astryx-no-dot'), /not \.astryx-<tool>/);
});

test('Node guard: removes an empty or marked folder, leaves an absent one; ownedMkdir and ownedMkdtemp write the marker first', () => {
  const where = {home: FAKE_HOME, cwd: CWD};
  assert.equal(ownedRemove(fresh('absent'), MARKER, where), false);
  for (const dir of [folder('empty', {data: false}), folder('marked', {marker: MARKER})]) {
    assert.equal(ownedRemove(dir, MARKER, where), true);
    assert.equal(fs.existsSync(dir), false, `${dir} removed`);
  }
  const made = ownedMkdir(fresh('made'), MARKER, 'the test', where);
  assert.match(fs.readFileSync(path.join(made, MARKER), 'utf8'), /^written by the test;/);
  assert.equal(ownedCheck(made, MARKER, where), 'marked');
  assert.throws(() => ownedMkdir(folder('foreign-mkdir'), MARKER, 'the test', where), RefusedDelete);
  const temp = ownedMkdtemp('owned-dir-test-temp-', MARKER, 'the test');
  try {
    assert.deepEqual(fs.readdirSync(temp), [MARKER]);
  } finally {
    ownedRemove(temp, MARKER);
  }
});

test('shell guard: the same refusals, a message for each, nothing removed', () => {
  for (const [label, dir, , keep] of refusalCases(MARKER)) {
    const result = bashHelper(`astryx_owned_rm "$1" ${MARKER}`, dir);
    assert.equal(result.status, 1, `${label}: ${result.stderr}`);
    assert.match(result.stderr, /refused to delete or empty .*; nothing was removed/s, label);
    if (keep) intact(keep);
  }
  noStrayRm();
  const quiet = bashHelper(`ASTRYX_OWNED_QUIET=1 astryx_owned_rm "$1" ${MARKER}; printf '%s|%s' "$ASTRYX_OWNED_REFUSAL" "$ASTRYX_OWNED_WHY"`, folder('foreign-quiet'));
  assert.equal(quiet.stderr, '');
  assert.match(quiet.stdout, /^foreign\|refused to delete or empty .* carries no \.astryx-owned-dir-test marker/);
});

test('shell guard: removes an empty or marked folder, only the named entries of a marked one, and marks what it creates', () => {
  for (const dir of [folder('empty', {data: false}), folder('marked', {marker: MARKER})]) {
    const result = bashHelper(`astryx_owned_rm "$1" ${MARKER}`, dir);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.existsSync(dir), false);
  }
  assert.equal(bashHelper(`astryx_owned_rm "$1" ${MARKER}`, fresh('absent')).status, 0);
  const owner = folder('entries', {marker: MARKER});
  fs.mkdirSync(path.join(owner, 'ours'));
  const entries = bashHelper(`astryx_owned_rm_entries "$1" ${MARKER} ours`, owner);
  assert.equal(entries.status, 0, entries.stderr);
  assert.equal(fs.existsSync(path.join(owner, 'ours')), false);
  intact(owner);
  for (const name of ['..', '../x', 'a/b', '']) {
    const bad = bashHelper(`astryx_owned_rm_entries "$1" ${MARKER} "$2"`, owner, name);
    assert.equal(bad.status, 1, `entry ${JSON.stringify(name)}`);
  }
  intact(owner);
  assert.equal(bashHelper(`astryx_owned_rm_entries "$1" ${MARKER} data.txt`, folder('foreign-entries')).status, 1);
  const made = fresh('made');
  assert.equal(bashHelper(`astryx_owned_mkdir "$1" ${MARKER} 'the test'`, made).status, 0);
  assert.match(fs.readFileSync(path.join(made, MARKER), 'utf8'), /^written by the test;/);
  assert.equal(bashHelper(`astryx_owned_mkdir "$1" ${MARKER} 'the test'`, folder('foreign-mkdir')).status, 1);
  noStrayRm();
});

/** A release-smoke log whose `kept:` line names `kept` (or none, for `null`). */
function smokeLog(kept) {
  const log = path.join(fresh('smoke-log'));
  fs.writeFileSync(log, `PASS preview-bundle wrote ios/index.js\n${kept === null ? '' : `kept: ${kept}\n`}`);
  return log;
}

test('hosted-bundle render gate: the scratch path parsed from the smoke log is removed only when it carries the smoke\'s marker', () => {
  const script = fs.readFileSync(RENDER, 'utf8');
  assert.match(script, new RegExp(`^SMOKE_MARKER=${SMOKE_MARKER.replace('.', '\\.')}( |$)`, 'm'), 'the gate checks the marker release-smoke.mjs writes');
  assert.doesNotMatch(script.replace(/^\s*#.*$/gm, ''), /\brm -r|\brm -fr|\brmdir\b/, 'no unguarded delete left in the gate');
  // (A newline cannot reach the gate inside a path: the log line ends there, so it is covered by the split-line case.)
  const cases = [...refusalCases(SMOKE_MARKER).filter(([label]) => label !== 'a file' && label !== 'a path holding a newline'), ['a folder another tool marked', folder('other-marker', {marker: MARKER}), 'foreign', null]];
  for (const [label, dir, , keep] of cases) {
    const result = run('bash', [RENDER, '--remove-kept', smokeLog(dir)]);
    assert.equal(result.status, 1, `${label}: ${result.stderr}`);
    assert.match(result.stderr, /refused to delete or empty .*; nothing was removed/s, label);
    if (keep) intact(keep);
  }
  const none = run('bash', [RENDER, '--remove-kept', smokeLog(null)]);
  assert.equal(none.status, 1);
  assert.match(none.stderr, /the path is empty/, 'a log with no kept: line names nothing to remove');
  for (const dir of [folder('kept-marked', {marker: SMOKE_MARKER}), folder('kept-empty', {data: false})]) {
    const result = run('bash', [RENDER, '--remove-kept', smokeLog(dir)]);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.existsSync(dir), false, `${dir} removed`);
  }
  assert.equal(run('bash', [RENDER, '--remove-kept', smokeLog(fresh('gone'))]).status, 0, 'an absent folder: nothing to do');
  const split = folder('split-target', {marker: MARKER});
  const splitResult = run('bash', [RENDER, '--remove-kept', smokeLog(`${split}\nbreak`)]);
  assert.equal(splitResult.status, 1, 'a kept: path split by a newline names only its first line, which is refused unless the smoke marked it');
  intact(split);
  noStrayRm();
});

test('release smoke: its scratch app carries the marker first, so the gate\'s cleanup removes exactly that folder', () => {
  const base = folder('tarball', {data: false});
  fs.mkdirSync(path.join(base, 'package'));
  fs.writeFileSync(path.join(base, 'package', 'package.json'), '{"name": "@astryxdesign/react-native", "version": "0.0.0"}\n');
  const tarball = path.join(base, 'p.tgz');
  assert.equal(run('tar', ['-czf', tarball, '-C', base, 'package']).status, 0);
  // The scratch app goes under os.tmpdir(): pointed inside this test's folder, where the stub rm allows removal.
  const previous = process.env.TMPDIR;
  process.env.TMPDIR = folder('tmpdir', {data: false});
  let app;
  try {
    ({app} = scratchApp(tarball, folder('app-modules', {data: false})));
  } finally {
    if (previous === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = previous;
  }
  assert.ok(app.startsWith(`${ROOT}${path.sep}`), app);
  assert.ok(fs.existsSync(path.join(app, SMOKE_MARKER)), 'the scratch app carries .astryx-release-smoke');
  const result = run('bash', [RENDER, '--remove-kept', smokeLog(app)]);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.existsSync(app), false);
  noStrayRm();
});

test('hermetic-ios-export.sh: --out and --work are refused before the build unless new, empty, marked or an earlier export', () => {
  const exportArgs = (out, extra = []) => [EXPORT, '--name', 'Astryx', '--bundle-id', 'org.example.astryx', '--out', out, ...extra, '--check-folders'];
  for (const [flag, marker] of [['--out', OUT_MARKER], ['--work', WORK_MARKER]]) {
    for (const [label, dir, , keep] of refusalCases(marker).filter(([, dir]) => dir !== '' && !dir.startsWith('~') && dir !== 'tmp/scratch' && dir !== CWD)) {
      const args = flag === '--out' ? exportArgs(dir) : exportArgs(fresh('out'), ['--work', dir]);
      const result = run('bash', args);
      assert.equal(result.status, 1, `${flag} ${label}: ${result.stderr}`);
      assert.match(result.stderr, new RegExp(`hermetic-ios-export: ${flag}: refused to delete or empty`), `${flag} ${label}`);
      if (keep) intact(keep);
    }
  }
  const legacyOut = folder('legacy-export');
  fs.mkdirSync(path.join(legacyOut, 'Prebuilt'));
  fs.writeFileSync(path.join(legacyOut, 'Prebuilt', 'MANIFEST.txt'), `source_commit ${'a'.repeat(40)}\nxcode Xcode 27\n`);
  const legacyWork = folder('legacy-work', {data: false});
  for (const entry of ['src', 'dd']) fs.mkdirSync(path.join(legacyWork, entry));
  const fresher = fresh('new-out');
  for (const [label, args] of [
    ['a new --out', exportArgs(fresher)],
    ['an empty --out', exportArgs(folder('empty-out', {data: false}))],
    ['a marked --out', exportArgs(folder('marked-out', {marker: OUT_MARKER}))],
    ['an export from before the marker', exportArgs(legacyOut)],
    ['a marked --work', exportArgs(fresh('out'), ['--work', folder('marked-work', {marker: WORK_MARKER})])],
    ['a scratch folder from before the marker', exportArgs(fresh('out'), ['--work', legacyWork])],
  ]) {
    const result = run('bash', args);
    assert.equal(result.status, 0, `${label}: ${result.stderr}`);
  }
  assert.equal(fs.existsSync(fresher), false, '--check-folders creates nothing');
  const tilde = run('bash', exportArgs('~'));
  assert.equal(tilde.status, 0, tilde.stderr);
  assert.match(tilde.stdout, new RegExp(`--out ${CWD.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/~ may be used`), 'a literal ~ is a folder named ~ under the working directory, never the home folder');
  const extra = folder('work-with-more', {data: true});
  fs.mkdirSync(path.join(extra, 'src'));
  assert.equal(run('bash', exportArgs(fresh('out'), ['--work', extra])).status, 1, 'a scratch folder holding anything but src/ dd/ verify/ verify-src/ is not an earlier one');
  intact(FAKE_HOME);
  noStrayRm();
});

test('hermetic-ios-export.sh embed.sh: removes only its own framework copy inside the product folder Xcode names', () => {
  const source = fs.readFileSync(EXPORT, 'utf8');
  const embed = /cat > "\$OUT\/Prebuilt\/embed\.sh" <<'EOF'\n([\s\S]*?)\nEOF\n/.exec(source)?.[1];
  assert.ok(embed, 'embed.sh found in the export script');
  const script = path.join(ROOT, 'embed.sh');
  fs.writeFileSync(script, `${embed}\n`, {mode: 0o755});
  const project = folder('project', {data: false});
  fs.mkdirSync(path.join(project, 'Prebuilt', 'Resources'), {recursive: true});
  fs.mkdirSync(path.join(project, 'Prebuilt', 'Frameworks', 'Foo.framework'), {recursive: true});
  fs.writeFileSync(path.join(project, 'Prebuilt', 'Frameworks', 'Foo.framework', 'Foo'), 'new\n');
  const build = folder('build', {data: false});
  const settings = (over = {}) => ({...ENV, PROJECT_DIR: project, TARGET_BUILD_DIR: build, FRAMEWORKS_FOLDER_PATH: 'App.app/Frameworks', UNLOCALIZED_RESOURCES_FOLDER_PATH: 'App.app', CODE_SIGNING_ALLOWED: 'NO', ...over});
  for (const [label, over] of [
    ['an empty TARGET_BUILD_DIR', {TARGET_BUILD_DIR: ''}],
    ['a relative TARGET_BUILD_DIR', {TARGET_BUILD_DIR: 'build'}],
    ['TARGET_BUILD_DIR /', {TARGET_BUILD_DIR: '/'}],
    ['a frameworks path climbing out', {FRAMEWORKS_FOLDER_PATH: '../../..'}],
    ['an absolute frameworks path', {FRAMEWORKS_FOLDER_PATH: '/'}],
    ['an empty resources path', {UNLOCALIZED_RESOURCES_FOLDER_PATH: ''}],
  ]) {
    const result = run('sh', [script], {env: settings(over)});
    assert.equal(result.status, 1, `${label}: ${result.stderr}`);
    assert.match(result.stderr, /nothing removed/, label);
  }
  const frameworks = path.join(build, 'App.app', 'Frameworks');
  fs.mkdirSync(frameworks, {recursive: true});
  const victim = folder('framework-link-target');
  fs.symlinkSync(victim, path.join(frameworks, 'Foo.framework'), 'dir');
  const linked = run('sh', [script], {env: settings()});
  assert.equal(linked.status, 1, linked.stderr);
  assert.match(linked.stderr, /is not a framework folder; nothing removed/);
  intact(victim);
  fs.unlinkSync(path.join(frameworks, 'Foo.framework'));
  fs.mkdirSync(path.join(frameworks, 'Foo.framework'));
  fs.writeFileSync(path.join(frameworks, 'Foo.framework', 'stale'), 'old\n');
  const copied = run('sh', [script], {env: settings()});
  assert.equal(copied.status, 0, copied.stderr);
  assert.deepEqual(fs.readdirSync(path.join(frameworks, 'Foo.framework')), ['Foo'], 'the stale copy is replaced by the prebuilt one');
  noStrayRm();
});

test('build-lib: lib/ under --package is replaced only when absent, empty or marked; checked before anything else', () => {
  const pkg = (name, makeLib) => {
    const dir = folder(name, {data: false});
    makeLib?.(path.join(dir, 'lib'));
    return dir;
  };
  const foreignLib = pkg('pkg-foreign', lib => {
    fs.mkdirSync(lib);
    fs.writeFileSync(path.join(lib, 'data.txt'), 'not build output\n');
  });
  fs.mkdirSync(path.join(FAKE_HOME, 'lib'), {recursive: true});
  fs.writeFileSync(path.join(FAKE_HOME, 'lib', 'data.txt'), 'the home folder\'s lib\n');
  const markedTarget = folder('lib-marked-target', {marker: LIB_MARKER});
  const unmarkedTarget = folder('lib-unmarked-target');
  const cases = [
    ['a foreign lib/', foreignLib, /carries no \.astryx-build-lib marker/, path.join(foreignLib, 'lib')],
    ['--package at the home folder', FAKE_HOME, /carries no \.astryx-build-lib marker/, path.join(FAKE_HOME, 'lib')],
    ['lib/ a symbolic link to a marked folder', pkg('pkg-link-marked', lib => fs.symlinkSync(markedTarget, lib, 'dir')), /symbolic link/, markedTarget],
    ['lib/ a symbolic link to an unmarked folder', pkg('pkg-link-unmarked', lib => fs.symlinkSync(unmarkedTarget, lib, 'dir')), /symbolic link/, unmarkedTarget],
    ['lib a file', pkg('pkg-file', lib => fs.writeFileSync(lib, 'x')), /not a folder/, null],
  ];
  for (const [label, dir, message, keep] of cases) {
    const result = run(process.execPath, [BUILD_LIB, '--package', dir]);
    assert.equal(result.status, 1, `${label}: ${result.stderr}`);
    assert.match(result.stderr, /^build-lib: refused to delete or empty/m, label);
    assert.match(result.stderr, message, label);
    if (keep) intact(keep);
  }
  // The check comes first: with no toolchain at all the refusal, not a toolchain error, is what stops it.
  assert.throws(() => buildLib({pkgDir: foreignLib, appDir: path.join(ROOT, 'no-app')}), error => error instanceof RefusedDelete);
  intact(path.join(foreignLib, 'lib'));
  assert.equal(ownedCheck(path.join(pkg('pkg-marked', lib => fs.mkdirSync(lib) || fs.writeFileSync(path.join(lib, LIB_MARKER), 'x')), 'lib'), LIB_MARKER), 'marked');
  assert.equal(ownedCheck(path.join(pkg('pkg-none'), 'lib'), LIB_MARKER), 'absent');
  intact(FAKE_HOME);
});
