// Copyright (c) Meta Platforms, Inc. and affiliates.

// The PR Comment workflow runs only where its source CI run gives it something
// to do. A cancelled run was replaced by a newer run, which comments on its
// own. A skipped run (a draft, or an outside contributor's pull request before
// its label) still moves the report to the current head, but it has no visual
// artifacts, so the frames job does not start.
import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

const root = path.resolve(import.meta.dirname, '../..');
const workflow = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/pr-comment.yml'), 'utf8'),
);

describe('PR Comment and its source CI run', () => {
  it('starts nothing for a cancelled CI run', () => {
    expect(workflow.jobs.resolve.if).toContain(
      "github.event.workflow_run.conclusion != 'cancelled'",
    );
    // Every other job needs resolve, so none starts either.
    for (const [name, job] of Object.entries(workflow.jobs)) {
      if (name === 'resolve') continue;
      expect([job.needs].flat()).toContain('resolve');
    }
  });

  it('still comments for a skipped CI run, without the frames job', () => {
    expect(workflow.jobs.resolve.if).not.toContain("!= 'skipped'");
    expect(workflow.jobs.frames.if).toContain(
      "github.event.workflow_run.conclusion != 'skipped'",
    );
    expect(workflow.jobs.comment.if).not.toContain("!= 'skipped'");
  });
});
