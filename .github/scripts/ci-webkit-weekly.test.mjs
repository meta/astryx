// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Contract tests for the weekly and the daily full WebKit runs and the
 * release check's WebKit scope (spec:AST-030 DEC-24).
 */

import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const read = name =>
  yaml.parse(
    fs.readFileSync(
      path.resolve(import.meta.dirname, '../workflows', name),
      'utf8',
    ),
  );
const ci = read('ci.yml');
const step = (job, name) => job.steps.find(each => each.name === name);

/**
 * Evaluates a job condition as Actions would, for a workflow_dispatch: every
 * needed job succeeded, and no status function means success() too.
 */
function starts(id, {github, inputs}) {
  const job = ci.jobs[id];
  if (job.if == null) return true;
  const expression = String(job.if)
    .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
    .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
    .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]')
    .replace(/inputs\[('[^']+')\]/g, 'inputs[$1]');
  const hasStatus = /\b(always|cancelled|failure|success)\(\)/.test(expression);
  const needs = new Proxy({}, {get: () => ({result: 'success', outputs: {}})});
  return Boolean(
    Function(
      'github',
      'needs',
      'inputs',
      'always',
      'cancelled',
      'success',
      'failure',
      'startsWith',
      'contains',
      'fromJSON',
      `return ${hasStatus ? '' : 'success() && '}(${expression});`,
    )(
      github,
      needs,
      inputs,
      () => true,
      () => false,
      () => true,
      () => false,
      (value, prefix) => String(value ?? '').startsWith(prefix),
      (list, item) => (list ?? []).includes(item),
      JSON.parse,
    ),
  );
}

const weeklyDispatch = {
  github: {
    event_name: 'workflow_dispatch',
    ref: 'refs/heads/main',
    ref_name: 'main',
    repository: 'meta/astryx',
    triggering_actor: 'github-actions[bot]',
    event: {},
  },
  inputs: {operation: 'webkit-weekly', recheck: false},
};

// The weekly run's verdict artifacts (nothing reads them to scope a release:
// a release runs every WebKit spec, spec:AST-030 DEC-24).
const GREEN = 'webkit-weekly-green';
const FAILED = 'webkit-weekly-failed';

describe('the weekly full WebKit run', () => {
  const weekly = read('webkit-weekly.yml');

  it('dispatches the WebKit-only operation of ci.yml on main every Sunday at 10:00 UTC', () => {
    expect(weekly.on.schedule).toEqual([{cron: '0 10 * * 0'}]);
    expect(Object.keys(weekly.on)).toEqual(['schedule', 'workflow_dispatch']);
    const job = Object.values(weekly.jobs)[0];
    expect(job.permissions).toEqual({actions: 'write'});
    const dispatch = job.steps.at(-1).run;
    expect(dispatch).toContain('gh workflow run ci.yml');
    expect(dispatch).toContain('--ref main');
    expect(dispatch).toContain('-f operation=webkit-weekly');
    expect(ci.on.workflow_dispatch.inputs.operation.options).toContain(
      'webkit-weekly',
    );
  });

  it('starts only the jobs the WebKit proofs and accessibility contracts need, and its verdict', () => {
    const started = Object.keys(ci.jobs).filter(id =>
      starts(id, weeklyDispatch),
    );
    expect(started.sort()).toEqual(
      [
        'admission',
        'build-storybook',
        'firefox-weekly-hover',
        'interaction-legs',
        'pr-interaction-webkit',
        'room',
        'webkit-weekly-a11y',
        'webkit-weekly-request',
        'webkit-weekly-verdict',
      ].sort(),
    );
  });

  it('waits in a group of its own, so a release-check never replaces it', () => {
    const group = ci.concurrency.group;
    // Only a run on main takes the group, so a dispatch from another branch
    // never replaces a waiting run on main.
    const weekly =
      "(github.event_name == 'workflow_dispatch' && inputs.operation == 'webkit-weekly' && github.ref == 'refs/heads/main' && 'webkit-weekly')";
    expect(group).toContain(weekly);
    expect(group.indexOf(weekly)).toBeLessThan(
      group.indexOf("'main-heavy-lanes'"),
    );
  });

  it('runs no WebKit leg when the main-only guard fails', () => {
    const failedGuard = id => {
      const job = ci.jobs[id];
      const expression = String(job.if)
        .replace(/^\$\{\{\s*|\s*\}\}$/g, '')
        .replace(/\.labels\.\*\.name/g, '.labels.map(l => l.name)')
        .replace(/needs\.([a-z][a-z0-9-]*)/g, 'needs["$1"]');
      const needs = new Proxy(
        {},
        {
          get: (_, key) => ({
            result: key === 'webkit-weekly-request' ? 'failure' : 'success',
            outputs: {},
          }),
        },
      );
      return Boolean(
        Function(
          'github',
          'needs',
          'inputs',
          'always',
          'cancelled',
          'startsWith',
          'contains',
          `return (${expression});`,
        )(
          {...weeklyDispatch.github, ref: 'refs/heads/fix/thing'},
          needs,
          weeklyDispatch.inputs,
          () => true,
          () => false,
          (v, p) => String(v ?? '').startsWith(p),
          (l, i) => (l ?? []).includes(i),
        ),
      );
    };
    expect(failedGuard('interaction-legs')).toBe(false);
    expect(failedGuard('pr-interaction-webkit')).toBe(false);
  });

  it('runs only from main, like the other operations', () => {
    const request = ci.jobs['webkit-weekly-request'];
    expect(request.if).toBe(
      "github.event_name == 'workflow_dispatch' && (inputs.operation == 'webkit-weekly' || inputs.operation == 'webkit-interaction')",
    );
    expect(step(request, 'Require main').run).toContain(
      '[ "$GITHUB_REF" != \'refs/heads/main\' ]',
    );
    for (const id of ['interaction-legs', 'pr-interaction-webkit'])
      expect(ci.jobs[id].needs, id).toContain('webkit-weekly-request');
  });

  it('builds no Storybook for a dispatch from another branch', () => {
    const fromBranch = {
      ...weeklyDispatch,
      github: {
        ...weeklyDispatch.github,
        ref: 'refs/heads/feature',
        ref_name: 'feature',
      },
    };
    expect(starts('build-storybook', weeklyDispatch)).toBe(true);
    expect(starts('build-storybook', fromBranch)).toBe(false);
  });

  it('builds and uploads the Storybook the WebKit legs download', () => {
    const build = ci.jobs['build-storybook'];
    const upload = step(build, 'Upload Storybook artifact');
    const condition = String(upload.if)
      .replace(/steps\.scope\.outputs\.[a-z_]+/g, "'false'")
      .replace(/^\$\{\{\s*|\s*\}\}$/g, '');
    expect(
      Function(
        'github',
        'inputs',
        `return (${condition});`,
      )(weeklyDispatch.github, weeklyDispatch.inputs),
    ).toBe(true);
    expect(upload.with.name).toBe(`storybook-${build.outputs.short_hash}`);
    expect(
      step(ci.jobs['pr-interaction-webkit'], 'Download Storybook artifact').with
        .name,
    ).toBe('storybook-${{ needs.build-storybook.outputs.short_hash }}');
  });

  it("names its commit, so the main heavy lanes don't count it as a release-check", () => {
    expect(ci['run-name']).toContain(
      "github.event_name == 'workflow_dispatch' && inputs.operation == 'webkit-weekly' && format('WebKit weekly of {0}', github.sha)",
    );
  });

  it('runs every WebKit spec at the dispatched main commit', () => {
    const webkit = ci.jobs['pr-interaction-webkit'];
    expect(webkit.env.WEBKIT_WEEKLY).toBe(
      "${{ github.event_name == 'workflow_dispatch' && (inputs.operation == 'webkit-weekly' || inputs.operation == 'webkit-interaction') }}",
    );
    expect(
      step(webkit, "Decide this job's scope").with['outside-pull-request'],
    ).toBe(
      "${{ (inputs.operation == 'webkit-weekly' || inputs.operation == 'webkit-interaction') && 'run' || 'skip' }}",
    );
    expect(step(webkit, 'Checkout').with.ref).toBe(
      '${{ github.event.pull_request.head.sha || github.sha }}',
    );
    expect(step(webkit, 'Verify evidence checkout').env.EXPECTED_HEAD_SHA).toBe(
      '${{ github.event.pull_request.head.sha || github.sha }}',
    );
    expect(step(webkit, 'Decide the WebKit scope').run).toContain(
      'if [ "${WEBKIT_WEEKLY:-}" = true ]; then',
    );
  });

  it('records a green or failed verdict of each weekly run (no release check reads it)', () => {
    const verdict = ci.jobs['webkit-weekly-verdict'];
    expect(verdict.needs).toEqual([
      'webkit-weekly-request',
      'pr-interaction-webkit',
    ]);
    expect(verdict.if).toBe(
      "${{ always() && github.event_name == 'workflow_dispatch' && inputs.operation == 'webkit-weekly' && needs.webkit-weekly-request.result == 'success' }}",
    );
    const upload = step(verdict, 'Record the verdict');
    expect(upload.with.name).toBe(
      `\${{ needs.pr-interaction-webkit.result == 'success' && '${GREEN}' || '${FAILED}' }}`,
    );
    expect(upload.with['retention-days']).toBe(90);
  });
});

const dailyDispatch = {
  ...weeklyDispatch,
  inputs: {operation: 'webkit-interaction', recheck: false},
};

describe('the daily full WebKit run (report-only)', () => {
  const daily = read('webkit-daily.yml');

  it('dispatches the WebKit interaction operation of ci.yml on main from Monday to Saturday at 10:00 UTC', () => {
    expect(daily.on.schedule).toEqual([{cron: '0 10 * * 1-6'}]);
    expect(Object.keys(daily.on)).toEqual(['schedule', 'workflow_dispatch']);
    expect(daily.permissions).toEqual({});
    const job = Object.values(daily.jobs)[0];
    expect(job.permissions).toEqual({actions: 'write'});
    const dispatch = job.steps.at(-1).run;
    expect(dispatch).toContain('gh workflow run ci.yml');
    expect(dispatch).toContain('--ref main');
    expect(dispatch).toContain('-f operation=webkit-interaction');
    expect(ci.on.workflow_dispatch.inputs.operation.options).toContain(
      'webkit-interaction',
    );
    // Sunday keeps the weekly run, which also runs the accessibility and
    // Firefox reports.
    expect(read('webkit-weekly.yml').on.schedule).toEqual([
      {cron: '0 10 * * 0'},
    ]);
  });

  it('starts only the Storybook build, the WebKit legs and its result: no new job', () => {
    const started = Object.keys(ci.jobs).filter(id =>
      starts(id, dailyDispatch),
    );
    expect(started.sort()).toEqual(
      [
        'admission',
        'build-storybook',
        'interaction-legs',
        'pr-interaction-webkit',
        'room',
        'webkit-weekly-request',
        'webkit-interaction-verdict',
      ].sort(),
    );
  });

  it('runs only from main, and no WebKit leg when the main-only guard fails', () => {
    expect(ci.jobs['webkit-weekly-request'].if).toBe(
      "github.event_name == 'workflow_dispatch' && (inputs.operation == 'webkit-weekly' || inputs.operation == 'webkit-interaction')",
    );
    expect(
      starts('build-storybook', {
        ...dailyDispatch,
        github: {...dailyDispatch.github, ref: 'refs/heads/feature'},
      }),
    ).toBe(false);
  });

  it('waits in a group of its own, so a release-check never replaces it and it never replaces the weekly run', () => {
    const group = ci.concurrency.group;
    const own =
      "(github.event_name == 'workflow_dispatch' && inputs.operation == 'webkit-interaction' && github.ref == 'refs/heads/main' && 'webkit-interaction')";
    expect(group).toContain(own);
    expect(group.indexOf(own)).toBeLessThan(
      group.indexOf("'main-heavy-lanes'"),
    );
  });

  it('names its commit, so admission and the main heavy lanes tell it from a release-check', () => {
    expect(ci['run-name']).toContain(
      "github.event_name == 'workflow_dispatch' && inputs.operation == 'webkit-interaction' && format('WebKit interaction of {0}', github.sha)",
    );
  });

  it('runs every WebKit spec at the dispatched main commit', () => {
    for (const [id, scope] of [
      ['interaction-legs', "Decide the WebKit proofs' scope"],
      ['pr-interaction-webkit', "Decide this job's scope"],
    ]) {
      const job = ci.jobs[id];
      expect(job.env.WEBKIT_WEEKLY, id).toBe(
        "${{ github.event_name == 'workflow_dispatch' && (inputs.operation == 'webkit-weekly' || inputs.operation == 'webkit-interaction') }}",
      );
      expect(step(job, scope).with['outside-pull-request'], id).toBe(
        "${{ (inputs.operation == 'webkit-weekly' || inputs.operation == 'webkit-interaction') && 'run' || 'skip' }}",
      );
    }
  });

  it('publishes its result with the commit it ran, and no check or join reads it', () => {
    const verdict = ci.jobs['webkit-interaction-verdict'];
    expect(verdict.needs).toEqual([
      'webkit-weekly-request',
      'pr-interaction-webkit',
    ]);
    expect(verdict.if).toBe(
      "${{ always() && github.event_name == 'workflow_dispatch' && inputs.operation == 'webkit-interaction' && needs.webkit-weekly-request.result == 'success' }}",
    );
    const write = step(verdict, 'Write the result').run;
    expect(write).toContain('"sha":"%s","result":"%s","run":"%s"');
    expect(write).toContain('"$GITHUB_SHA" "$RESULT" "$GITHUB_RUN_ID"');
    expect(write).toContain('>> "$GITHUB_STEP_SUMMARY"');
    const upload = step(verdict, 'Record the result');
    expect(upload.with.name).toBe(
      "${{ needs.pr-interaction-webkit.result == 'success' && 'webkit-interaction-green' || 'webkit-interaction-failed' }}",
    );
    expect(upload.with['retention-days']).toBe(90);
    // Report-only: no job waits for the result, so it fails no join and
    // holds no release.
    for (const [id, job] of Object.entries(ci.jobs))
      expect([job.needs ?? []].flat(), id).not.toContain(
        'webkit-interaction-verdict',
      );
    // A release check never runs it.
    expect(
      starts('webkit-interaction-verdict', {
        ...weeklyDispatch,
        inputs: {operation: 'release-check', recheck: false},
      }),
    ).toBe(false);
  });
});

describe('the release check WebKit scope', () => {
  it('runs every WebKit interaction spec at the release commit, in both jobs that decide it', () => {
    const lane = step(
      ci.jobs['pr-interaction-webkit'],
      'Decide the WebKit scope',
    );
    const counter = step(
      ci.jobs['interaction-legs'],
      'Decide the WebKit scope',
    );
    // The same decision; only the scope step it waits on is named apart.
    expect(counter.run).toBe(lane.run);
    expect(lane.if).toBe("steps.scope.outputs.applies == 'true'");
    expect(counter.if).toBe("steps.scope-webkit.outputs.applies == 'true'");
    const release =
      /elif \[ "\$\{WEBKIT_RELEASE_CHECK:-\}" = true \]; then\n([\s\S]*?)\n\s*else/.exec(
        lane.run,
      );
    expect(release, lane.run).not.toBe(null);
    expect(release[1]).toContain(
      'echo "WEBKIT_ALL_SPECS=true" >> "$GITHUB_ENV"',
    );
    // No weekly verdict, subset or selection decides a release's scope.
    expect(lane.run).not.toContain('webkit-release-scope');
    expect(lane.env ?? {}).toEqual({});
    expect(
      fs.existsSync(
        path.resolve(import.meta.dirname, 'webkit-release-scope.mjs'),
      ),
    ).toBe(false);
  });

  it('gives the deciding job no Actions read it no longer needs', () => {
    expect(ci.jobs['interaction-legs'].permissions.actions).toBeUndefined();
    // heavy-ci reads the author's runs for the heavy-suite caps, so the WebKit
    // lane needs no Actions read of its own.
    expect(
      ci.jobs['pr-interaction-webkit'].permissions.actions,
    ).toBeUndefined();
    expect(ci.jobs['heavy-ci'].permissions.actions).toBe('read');
  });
});

describe("the weekly run's WebKit accessibility contracts (report-only)", () => {
  const job = ci.jobs['webkit-weekly-a11y'];

  it('runs only on the weekly run, never on a pull request or a release-check', () => {
    expect(starts('webkit-weekly-a11y', weeklyDispatch)).toBe(true);
    expect(
      starts('webkit-weekly-a11y', {
        github: {...weeklyDispatch.github},
        inputs: {operation: 'release-check', recheck: false},
      }),
    ).toBe(false);
    expect(
      starts('webkit-weekly-a11y', {
        github: {event_name: 'pull_request', event: {pull_request: {}}},
        inputs: {},
      }),
    ).toBe(false);
  });

  it('runs the cross-browser accessibility specs in WebKit, and a failing spec cannot fail the job', () => {
    const specs = job.steps.find(each => each.id === 'specs');
    expect(specs['continue-on-error']).toBe(true);
    expect(specs.run).toContain(
      'playwright test --config playwright.config.ts --project webkit',
    );
    expect(job.container.image).toBe(
      ci.jobs['pr-interaction-webkit'].container.image,
    );
  });

  it('stays out of the weekly verdict, so a red holds no release', () => {
    const verdict = ci.jobs['webkit-weekly-verdict'];
    expect(verdict.needs).not.toContain('webkit-weekly-a11y');
    expect(JSON.stringify(verdict)).not.toContain('webkit-weekly-a11y');
  });

  it('always reports each failure and uploads the report', () => {
    const report = step(job, 'Report the WebKit accessibility results');
    expect(report.if).toBe('always()');
    expect(report.run).toContain('.github/scripts/webkit-a11y-report.mjs');
    // The report reads the JSON the specs write.
    const specs = job.steps.find(each => each.id === 'specs');
    expect(report.run).toContain(specs.env.PLAYWRIGHT_JSON_OUTPUT_NAME);
    const upload = step(job, 'Upload the WebKit accessibility report');
    expect(upload.if).toBe('always()');
    expect(upload.with.name).toBe('webkit-weekly-a11y-report');
  });
});

describe("the weekly run's Firefox hover specs (report-only)", () => {
  const job = ci.jobs['firefox-weekly-hover'];

  it('runs only on the weekly run, never on a pull request or a release-check', () => {
    expect(starts('firefox-weekly-hover', weeklyDispatch)).toBe(true);
    expect(
      starts('firefox-weekly-hover', {
        github: {...weeklyDispatch.github},
        inputs: {operation: 'release-check', recheck: false},
      }),
    ).toBe(false);
    expect(
      starts('firefox-weekly-hover', {
        github: {event_name: 'pull_request', event: {pull_request: {}}},
        inputs: {},
      }),
    ).toBe(false);
  });

  it('runs the Firefox project on a standard runner, and a failing spec cannot fail the job', () => {
    const specs = job.steps.find(each => each.id === 'specs');
    expect(specs['continue-on-error']).toBe(true);
    expect(specs.run).toContain(
      'playwright test --config playwright.config.ts --project firefox',
    );
    expect(job['runs-on']).toBe('ubuntu-latest');
    expect(job.container.image).toBe(
      ci.jobs['pr-interaction-webkit'].container.image,
    );
    // Firefox does not start as root in a HOME the runner's user owns.
    expect(specs.env.HOME).toBe('/root');
    // Its git reads the safe-directory entry the trust step wrote: the
    // trust step writes it under the same HOME.
    const trust = job.steps.find(
      each => each.name === 'Trust the checkout in the container',
    );
    expect(trust.env?.HOME).toBe(specs.env.HOME);
  });

  it('stays out of the weekly verdict, so a red holds no release', () => {
    const verdict = ci.jobs['webkit-weekly-verdict'];
    expect(verdict.needs).not.toContain('firefox-weekly-hover');
    expect(JSON.stringify(verdict)).not.toContain('firefox-weekly-hover');
  });

  it('always reports known and new failures and uploads the report', () => {
    const report = step(job, 'Report the Firefox hover results');
    expect(report.if).toBe('always()');
    expect(report.run).toContain('.github/scripts/firefox-hover-report.mjs');
    const specs = job.steps.find(each => each.id === 'specs');
    expect(report.run).toContain(specs.env.PLAYWRIGHT_JSON_OUTPUT_NAME);
    const upload = step(job, 'Upload the Firefox hover report');
    expect(upload.if).toBe('always()');
    expect(upload.with.name).toBe('firefox-weekly-hover-report');
  });
});
