// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file first-load-report.test.mjs
 * @input first-load-report.mjs with a fixture comparison and a measurement
 *   that throws, and ci.yml's release-first-load-report and release-check jobs
 * @output Checks that growth far past any notional budget is reported per
 *   entry and still exits 0, that the base tag is the newest stable tag below
 *   the release version, that a failed measurement is reported, not thrown,
 *   and that the release-check neither waits for nor fails on the report job
 *   (spec:AST-030 FR34)
 * @position Unit and workflow contract test of the release-check's
 *   first-load report
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it, vi} from 'vitest';
import yaml from 'yaml';
import {
  CONSUMER_ENTRY,
  buildReport,
  lastStableTag,
  main,
} from './first-load-report.mjs';

const REPO = path.resolve(import.meta.dirname, '../..');

function row(page, components, base, head) {
  return {
    page,
    components,
    base,
    head,
    delta: {
      gzip: head.gzip - base.gzip,
      chunks: head.chunks - base.chunks,
      moduleDepth: head.moduleDepth - base.moduleDepth,
    },
  };
}

// Growth far past any budget a person might set: 90 KB gzip and 12 chunks.
const GROWN = {
  pages: [
    row(
      'consumer',
      CONSUMER_ENTRY,
      {gzip: 100_000, chunks: 3, moduleDepth: 9},
      {gzip: 190_000, chunks: 15, moduleDepth: 12},
    ),
    row(
      'docs',
      ['Text', 'Heading'],
      {gzip: 60_000, chunks: 1, moduleDepth: 8},
      {gzip: 60_000, chunks: 1, moduleDepth: 8},
    ),
  ],
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('lastStableTag', () => {
  const tags = ['v0.7.25', 'v0.7.26', 'v0.7.27-canary.3', 'v0.8.0', 'nope'];

  it('takes the newest stable tag below the release version', () => {
    expect(lastStableTag(tags, '0.8.0')).toBe('v0.7.26');
    expect(lastStableTag(tags, '0.7.26')).toBe('v0.7.25');
  });

  it('takes the newest stable tag for a check of main', () => {
    expect(lastStableTag(tags, '')).toBe('v0.8.0');
  });

  it('skips prerelease tags and finds none below the first release', () => {
    expect(lastStableTag(['v0.7.27-canary.3'], '')).toBeNull();
    expect(lastStableTag(tags, '0.7.0')).toBeNull();
  });
});

describe('buildReport', () => {
  it('reports each entry with its growth, however large', () => {
    const report = buildReport({
      releaseVersion: '0.7.27',
      tags: ['v0.7.26'],
      measure: base => {
        expect(base).toBe('v0.7.26');
        return GROWN;
      },
    });
    expect(report).toContain('## First-load size vs v0.7.26');
    expect(report).toContain('never fails or blocks the release');
    expect(report).toMatch(
      /\| consumer \| SegmentedControl, Button, .* \| 190,000 \| \+90,000 \| 15 \(\+12\) \| 12 \(\+3\) \|/,
    );
    expect(report).toMatch(/\| docs \| Text, Heading \| 60,000 \| \+0 \|/);
  });

  it('reports a measurement that cannot run instead of throwing', () => {
    const report = buildReport({
      releaseVersion: '0.7.27',
      tags: ['v0.7.26'],
      measure: () => {
        throw new Error('Core did not build');
      },
    });
    expect(report).toContain('Not measured');
    expect(report).toContain('Core did not build');
  });

  it('reports a missing tag and a malformed version', () => {
    expect(
      buildReport({releaseVersion: '', tags: [], measure: () => GROWN}),
    ).toContain('no stable release tag');
    expect(
      buildReport({
        releaseVersion: 'next',
        tags: ['v0.7.26'],
        measure: () => GROWN,
      }),
    ).toContain('is not X.Y.Z');
  });
});

describe('main', () => {
  it('exits 0 and writes the report and the job summary, growth or failure', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'first-load-report-'));
    const summary = path.join(dir, 'summary.md');
    vi.stubEnv('GITHUB_STEP_SUMMARY', summary);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const out = path.join(dir, 'report.md');
    expect(
      main(['--release-version', '0.7.27', '--out', out], {
        tags: ['v0.7.26'],
        measure: () => GROWN,
      }),
    ).toBe(0);
    expect(fs.readFileSync(out, 'utf8')).toContain('+90,000');
    expect(fs.readFileSync(summary, 'utf8')).toContain('+90,000');
    expect(
      main(['--out', out], {
        tags: ['v0.7.26'],
        measure: () => {
          throw new Error('out of memory');
        },
      }),
    ).toBe(0);
    expect(fs.readFileSync(out, 'utf8')).toContain('out of memory');
    // A missing --out value keeps the default file and still exits 0.
    const cwd = process.cwd();
    process.chdir(dir);
    try {
      expect(main(['--out'], {tags: ['v0.7.26'], measure: () => GROWN})).toBe(
        0,
      );
      expect(fs.existsSync(path.join(dir, 'first-load-report.md'))).toBe(true);
    } finally {
      process.chdir(cwd);
    }
    vi.unstubAllEnvs();
    fs.rmSync(dir, {recursive: true, force: true});
  });
});

describe('the release-check workflow', () => {
  const jobs = yaml.parse(
    fs.readFileSync(path.join(REPO, '.github/workflows/ci.yml'), 'utf8'),
  ).jobs;
  const report = jobs['release-first-load-report'];

  it('runs the report beside every release-check, report only', () => {
    expect(report.if).toBe(jobs['release-authority'].if);
    expect(report['continue-on-error']).toBe(true);
    const steps = report.steps.map(step => step.run ?? step.uses ?? '');
    expect(steps.join('\n')).toContain(
      'node scripts/release/first-load-report.mjs --release-version "$RELEASE_VERSION"',
    );
    const checkout = report.steps.find(step =>
      step.uses?.startsWith('actions/checkout'),
    );
    expect(checkout.with).toMatchObject({'fetch-depth': 0, 'fetch-tags': true});
    const upload = report.steps.find(step =>
      step.uses?.startsWith('actions/upload-artifact'),
    );
    expect(upload.with.name).toBe('first-load-report-${{ github.sha }}');
  });

  it('leaves a report when the job stops before or during its measurement', () => {
    const names = report.steps.map(step => step.name ?? step.uses);
    const fallback = report.steps.find(
      step =>
        step.name === 'Write a report when the measurement did not finish',
    );
    expect(fallback.if).toBe('always()');
    expect(fallback.run).toContain('[ ! -s first-load-report.md ]');
    expect(fallback.run).toContain('Not measured');
    expect(names.indexOf(fallback.name)).toBeLessThan(
      names.indexOf('Upload the first-load report'),
    );
    const measure = report.steps.find(step =>
      step.run?.includes('first-load-report.mjs'),
    );
    expect(measure['timeout-minutes']).toBeLessThan(report['timeout-minutes']);
  });

  it('keeps the report off the release-check path: no job waits for it', () => {
    for (const [id, job] of Object.entries(jobs)) {
      const needs = [job.needs ?? []].flat();
      expect(needs, `${id} waits for the report`).not.toContain(
        'release-first-load-report',
      );
    }
  });
});
