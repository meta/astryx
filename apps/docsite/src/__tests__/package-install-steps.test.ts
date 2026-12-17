// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Package page Install steps.
 * @input Package registry entries shaped like the published manifests.
 * @output The install commands and import line each package page shows.
 * @position Docsite regression coverage for `/docs/<package>` install guidance.
 */

import {describe, expect, it} from 'vitest';
import {getInstallSteps} from '../components/docs/packageInstallSteps';

const base = {
  canaryOnly: false,
  optionalPeerDependencies: {},
  hasComponentSubpaths: false,
};

describe('package page install steps', () => {
  it('imports from a component subpath only when the package exports one per component', () => {
    const core = getInstallSteps({
      ...base,
      name: '@astryxdesign/core',
      hasComponentSubpaths: true,
    });
    expect(core.at(-1)?.code).toBe(
      "import {...} from '@astryxdesign/core/ComponentName';",
    );

    const lab = getInstallSteps({
      ...base,
      name: '@astryxdesign/lab',
      canaryOnly: true,
    });
    expect(lab.map(step => step.code)).toEqual([
      'npm install @astryxdesign/lab@canary',
      "import {...} from '@astryxdesign/lab';",
    ]);
  });

  it('installs the optional peers at their declared ranges', () => {
    const steps = getInstallSteps({
      ...base,
      name: '@astryxdesign/richtext',
      optionalPeerDependencies: {
        lexical: '^0.52.0',
        '@lexical/react': '^0.52.0',
      },
    });
    expect(steps.map(step => step.code)).toEqual([
      'npm install @astryxdesign/richtext',
      'npm install lexical@^0.52.0 @lexical/react@^0.52.0',
      "import {...} from '@astryxdesign/richtext';",
    ]);
  });

  it("adds the CLI at the project's Core version, which its exact Core peer needs", () => {
    const steps = getInstallSteps({...base, name: '@astryxdesign/cli'});
    expect(steps.map(s => s.code)).toEqual([
      'npm install -D -E @astryxdesign/cli@<core version>',
      'npx @astryxdesign/cli component --list',
    ]);
    expect(steps[0].label).toContain('@astryxdesign/core version');
  });
});
