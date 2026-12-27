// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {runCli} from '../../../test-utils/run-cli.mjs';
import {overlayAuthoredDoc} from '../../../foundation/doc-compiler/overlays.mjs';

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-component-overlay-'));

/**
 * The prop lines a component read prints.
 * @param {string} text
 * @returns {string[]}
 */
const propNames = text =>
  [...text.matchAll(/^- `([^`]+)`/gm)].map(match => match[1]);

// These docs keep their props under `components` only. A translated read
// prints every prop the English read prints, at each detail level.
describe('a translated read of a family doc keeps its members’ props', () => {
  const families = ['Link', 'Stack', 'Stepper', 'Tooltip', 'TreeList'];
  for (const detail of ['compact', 'full']) {
    it.each(families)(`%s --zh --detail ${detail}`, async name => {
      const english = await runCli(['component', name, '--detail', detail], {
        cwd,
      });
      const zh = await runCli(['component', name, '--zh', '--detail', detail], {
        cwd,
      });
      expect(zh.status, zh.stderr).toBe(0);
      expect(propNames(zh.stdout)).toEqual(propNames(english.stdout));
      expect(/^## Props$/m.test(zh.stdout)).toBe(
        /^## Props$/m.test(english.stdout),
      );
    });
  }
});

describe('a dense read matches member translations by name only', () => {
  it('keeps the English text for a member the dense translation leaves out', () => {
    const english = {
      name: 'Pair',
      components: [
        {
          name: 'PairStart',
          description: 'The leading half.',
          props: [{name: 'gap', type: 'number', description: 'Space after.'}],
        },
        {
          name: 'PairEnd',
          description: 'The trailing half.',
          props: [{name: 'gap', type: 'number', description: 'Space before.'}],
        },
      ],
    };
    const dense = {
      components: [
        {
          name: 'PairEnd',
          description: 'Trailing half.',
          propDescriptions: {gap: 'Gap before.'},
        },
      ],
    };
    const read = overlayAuthoredDoc(english, dense);
    expect(read.components[0]).toEqual(english.components[0]);
    expect(read.components[1]).toEqual({
      ...english.components[1],
      description: 'Trailing half.',
      props: [{name: 'gap', type: 'number', description: 'Gap before.'}],
    });
  });
});

describe('component --blocks reads alsoExampleFor and alsoShowcaseFor', () => {
  it('shows a block that names the hook in alsoShowcaseFor', async () => {
    const run = await runCli(
      ['component', 'useTooltip', '--blocks', '--json'],
      {
        cwd,
      },
    );
    expect(run.status, run.stderr).toBe(0);
    const {data} = JSON.parse(run.stdout);
    expect(data.showcase?.name).toBe('TooltipHookUsage');
  });

  it('prints that showcase with --showcase', async () => {
    const run = await runCli(['component', 'useTooltip', '--showcase'], {
      cwd,
    });
    expect(run.status, run.stderr).toBe(0);
    expect(run.stdout).toContain('useTooltip');
  });

  it('keeps the component’s own showcase and examples', async () => {
    const run = await runCli(['component', 'Tooltip', '--blocks', '--json'], {
      cwd,
    });
    const {data} = JSON.parse(run.stdout);
    expect(data.showcase?.name).not.toBe('TooltipHookUsage');
    expect(data.examples.map((/** @type {any} */ b) => b.name)).toContain(
      'TooltipHookUsage',
    );
  });
});
