// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The modal host's dismissal rule (ios/modal/AstryxModalHandDown.mm, the pure C block between `BEGIN`/`END`), compiled
 * with the machine's C compiler and run: where the survivors start in the chain above a closing window, and how it is
 * dismissed. UIKit's behaviour around it is simulator and XCTest evidence (ios/Tests/AstryxModalHandDownTests.mm).
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const source = fs.readFileSync(
  path.join(__dirname, '../../ios/modal/AstryxModalHandDown.mm'),
  'utf8',
);
const rule =
  /\/\/ BEGIN AstryxModalDismissPlan[^\n]*\n([\s\S]*?)\/\/ END AstryxModalDismissPlan/.exec(
    source,
  )?.[1];
const compiler = ['cc', 'clang', 'gcc'].find(
  name => spawnSync(name, ['--version'], {stdio: 'ignore'}).status === 0,
);

const HARNESS = `
#include <stdio.h>
int main(void) {
  bool none[1] = {false};
  bool alert[1] = {false};
  bool host[1] = {true};
  bool alertThenHost[3] = {false, true, false};
  bool twoHosts[2] = {true, true};
  printf("start-empty %d\\n", AstryxModalSurvivorStart(none, 0));
  printf("start-alert %d\\n", AstryxModalSurvivorStart(alert, 1));
  printf("start-host %d\\n", AstryxModalSurvivorStart(host, 1));
  printf("start-alert-host-alert %d\\n", AstryxModalSurvivorStart(alertThenHost, 3));
  printf("start-two-hosts %d\\n", AstryxModalSurvivorStart(twoHosts, 2));
  printf("plan-none %d\\n", (int)AstryxModalDismissPlanFor(0, 0));
  printf("plan-owned %d\\n", (int)AstryxModalDismissPlanFor(1, 0));
  printf("plan-survivors %d\\n", (int)AstryxModalDismissPlanFor(0, 2));
  printf("plan-both %d\\n", (int)AstryxModalDismissPlanFor(1, 2));
  printf("bound %d\\n", AstryxHandDownMaxWaitTurns);
  printf("watchdog %d\\n", AstryxHandDownWatchdogMs);
  printf("step %d\\n", AstryxHandDownStepMs);
  return 0;
}
`;

describe('modal host dismissal', () => {
  it('the rule is in the native source', () => {
    expect(rule).toBeDefined();
  });

  (compiler ? it : it.skip)(
    'the closing window keeps what it presented; survivors start at the next modal-host window; the plan follows',
    () => {
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'modal-decisions-'));
      try {
        const file = path.join(dir, 'decisions.c');
        fs.writeFileSync(file, `${rule}\n${HARNESS}`);
        const binary = path.join(dir, 'decisions');
        execFileSync(compiler!, [
          '-std=c11',
          '-Wall',
          '-Werror',
          '-o',
          binary,
          file,
        ]);
        const r = Object.fromEntries(
          execFileSync(binary, {encoding: 'utf8'})
            .trim()
            .split('\n')
            .map(line => line.split(' '))
            .map(([k, v]) => [k, Number(v)]),
        );
        // An alert the closing window showed is its own (start 1 = none survive); from the first host up everything survives.
        expect([
          r['start-empty'],
          r['start-alert'],
          r['start-host'],
          r['start-alert-host-alert'],
          r['start-two-hosts'],
        ]).toEqual([0, 1, 0, 1, 0]);
        // AstryxModalDismissPlan: direct 0, with owned 1, hand down 2.
        expect([
          r['plan-none'],
          r['plan-owned'],
          r['plan-survivors'],
          r['plan-both'],
        ]).toEqual([0, 1, 2, 2]);
        expect(r.bound).toBeGreaterThan(0);
        // The run-wide watchdog that takes the cover off whatever happens: about a second.
        expect(r.watchdog).toBeGreaterThanOrEqual(500);
        expect(r.watchdog).toBeLessThanOrEqual(2000);
        // Each dismissal step above a closing window is bounded below the run's watchdog.
        expect(r.step).toBeGreaterThan(0);
        expect(r.step).toBeLessThan(r.watchdog);
      } finally {
        fs.rmSync(dir, {recursive: true, force: true});
      }
    },
  );
});
