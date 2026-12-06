// Copyright (c) Meta Platforms, Inc. and affiliates.

// A skipped CI run (a draft) has no visual artifacts, so the PR Comment
// workflow does not start its frames job for it. Its report still moves to the
// current head. Every other source conclusion runs the workflow as before: a
// cancelled run at the current head (CI full, or a hand cancel) still updates
// the report, and resolve already stands down for a head that has moved.
import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(import.meta.dirname, '../..');
const workflow = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/pr-comment.yml'), 'utf8'),
);

describe('PR Comment and its source CI run', () => {
  it('starts no frames job for a skipped CI run', () => {
    expect(workflow.jobs.frames.if).toContain(
      "github.event.workflow_run.conclusion != 'skipped'",
    );
  });

  it('still reports for a skipped or cancelled CI run', () => {
    for (const name of [
      'resolve',
      'comment',
      'report',
      'spec-only-reconcile',
    ]) {
      const condition = String(workflow.jobs[name].if);
      expect(condition, name).not.toContain("conclusion != 'skipped'");
      expect(condition, name).not.toContain("conclusion != 'cancelled'");
    }
  });
});
