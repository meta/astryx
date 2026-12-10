// Copyright (c) Meta Platforms, Inc. and affiliates.

// Self-test of the per-platform version history (platform/scripts/revision-history.mjs, rule C10). `npm run platform:test:scripts`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {historyEntries, latestRevision, platformRevisionProblem} from './revision-history.mjs';

const spec = history => `/**\n * A view.\n *\n * Owner: x. Platforms: iOS, Android. Since: today. Stability: exploration.\n * Version history: ${history}\n */\nexport const REVISION = 0;\n`;

test('entries carry their platform mark, after the dash or before it; an unmarked entry concerns every platform', () => {
  const entries = historyEntries(spec('1 — first release; 2 — `colorScheme` (a revision-1 binary ignores it); 3 (iOS) — glass; 4 — (iOS, Android) both; 5 — (iOS) the first-show large title.'));
  assert.deepEqual(entries, [
    {revision: 1, platforms: null},
    {revision: 2, platforms: null},
    {revision: 3, platforms: ['ios']},
    {revision: 4, platforms: ['ios', 'android']},
    {revision: 5, platforms: ['ios']},
  ]);
  assert.equal(latestRevision(entries), 5);
  assert.equal(latestRevision([]), 1);
});

test('a platform may report below the latest only when every entry above is marked for other platforms', () => {
  const iosOnlyOnTop = historyEntries(spec('1 — first; 4 — `topBarBottom`; 5 — (iOS) the first-show large title.'));
  // An iOS-only entry above Android's table: Android stays at 4.
  assert.equal(platformRevisionProblem(iosOnlyOnTop, 'android', 4), null);
  assert.equal(platformRevisionProblem(iosOnlyOnTop, 'android', 5), null);
  assert.equal(platformRevisionProblem(iosOnlyOnTop, 'ios', 5), null);
  // iOS below its own entry fails.
  assert.match(platformRevisionProblem(iosOnlyOnTop, 'ios', 4), /ios reports 4, below 5/);
  // Android below an unmarked entry fails.
  assert.match(platformRevisionProblem(iosOnlyOnTop, 'android', 3), /android reports 3, below 4/);

  const unmarkedOnTop = historyEntries(spec('1 — first; 4 — `topBarBottom`; 5 — vertical bars.'));
  assert.match(platformRevisionProblem(unmarkedOnTop, 'android', 4), /android reports 4, below 5/);

  const androidOnlyOnTop = historyEntries(spec('1 — first; 4 — `topBarBottom`; 5 — (Android) predictive back.'));
  assert.equal(platformRevisionProblem(androidOnlyOnTop, 'ios', 4), null);
  assert.match(platformRevisionProblem(androidOnlyOnTop, 'android', 4), /android reports 4, below 5/);

  // Above the latest is always wrong.
  assert.match(platformRevisionProblem(iosOnlyOnTop, 'android', 6), /above the latest entry \(5\)/);
});

test('a non-platform note in parentheses is not a mark', () => {
  assert.deepEqual(historyEntries(spec('1 — first; 2 (build 23) — later; 3 — (a revision-2 binary ignores it) more.')), [
    {revision: 1, platforms: null},
    {revision: 2, platforms: null},
    {revision: 3, platforms: null},
  ]);
});

test('only "N —" with an em dash is an entry: an en-dash range and a number before an em dash in prose are not', () => {
  const entries = historyEntries(spec('1 — first release; 2 — bar items (declared in revisions 2–3, never in a release); 3 — `accessibilityHint` at 44 — the bar row height stays.'));
  assert.deepEqual(entries.map(entry => entry.revision), [1, 2, 3]);
});

test("the stack screen's history is the one entry `1 — initial.`, and every platform's binary registers 1 (contract revisions stay at 1)", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const source = fs.readFileSync(path.join(here, '../src/specs/navigation/AstryxStackScreenNativeComponent.ts'), 'utf8');
  const entries = historyEntries(source);
  assert.deepEqual(entries, [{revision: 1, platforms: null}]);
  assert.equal(Number(/export const REVISION = (\d+);/.exec(source)?.[1]), 1);
  const contract = JSON.parse(fs.readFileSync(path.join(here, '../../contracts.json'), 'utf8')).contracts['view:AstryxStackScreen'];
  assert.equal(contract.revision, 1);
  assert.deepEqual(contract.revisions, {android: 1, ios: 1});
  for (const [platform, reported] of Object.entries(contract.revisions)) assert.equal(platformRevisionProblem(entries, platform, reported), null, `${platform} registers ${reported}`);
});
