// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The command a rendered file's note gives to update a project's CLI
 * names Core and the packages released with Core at the same version, since
 * the CLI and each of them name Core's exact release as their peer.
 */

import {describe, expect, it} from 'vitest';
import {cliUpdateSpecs, headerNote} from './file-header.mjs';

/** @param {Partial<import('./file-header.mjs').FileFacts>} overrides */
const facts = overrides => ({
  cli: '0.8.0',
  format: 1,
  file: 'report.html',
  page: 'src/report.tsx',
  restored: 'report-restored/report.tsx',
  files: ['report.tsx'],
  packages: {
    '@astryxdesign/core': '0.8.0',
    '@astryxdesign/theme-neutral': '0.8.0',
    react: '19.2.0',
  },
  install: [],
  ...overrides,
});

describe('the project CLI update in the note', () => {
  it('updates Core, the CLI and the themes the page rendered with to one version, then runs the codemods', () => {
    const note = headerNote(facts({withCore: ['@astryxdesign/theme-neutral']}));
    expect(note).toContain(
      '         npm install @astryxdesign/core@0.8.0 @astryxdesign/cli@0.8.0 @astryxdesign/theme-neutral@0.8.0\n',
    );
    expect(note).toContain(
      '         npx @astryxdesign/cli upgrade --from OLD_CORE --apply\n',
    );
    expect(note).not.toContain('--save-dev');
    expect(note).toContain('(add -E when package.json pins Core exactly)');
  });

  it('names Core and the CLI alone when the page used no package released with Core', () => {
    expect(headerNote(facts({}))).toContain(
      '         npm install @astryxdesign/core@0.8.0 @astryxdesign/cli@0.8.0\n',
    );
  });

  it('names latest when the rendering CLI did not know its version', () => {
    expect(cliUpdateSpecs('latest', ['@astryxdesign/core'])).toBe(
      '@astryxdesign/core@latest @astryxdesign/cli@latest',
    );
  });
});
