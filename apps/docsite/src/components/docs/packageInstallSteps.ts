// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The Install steps a package page shows.
 *
 * @input A package's registry entry.
 * @output The install commands and the import line, in order.
 * @position Used by the package reference page at `/docs/<package>`.
 */

import type {PackageMeta} from '../../generated/packageRegistry';
import type {InstallStep} from './PackageActions';

type InstallPackage = Pick<
  PackageMeta,
  'name' | 'canaryOnly' | 'optionalPeerDependencies' | 'hasComponentSubpaths'
>;

export function getInstallSteps(pkg: InstallPackage): InstallStep[] {
  const installTarget = pkg.canaryOnly ? `${pkg.name}@canary` : pkg.name;
  if (pkg.name.endsWith('/cli')) {
    return [
      {label: 'Install the CLI', code: `npm install -D ${installTarget}`},
      {label: 'Run a command', code: `npx @astryxdesign/cli component --list`},
    ];
  }
  // npm skips optional peers, so the package's own components that import
  // them fail until the app installs them at the declared range.
  const optionalPeers = Object.entries(pkg.optionalPeerDependencies).map(
    ([name, range]) => `${name}@${range}`,
  );
  return [
    {label: 'Install the package', code: `npm install ${installTarget}`},
    ...(optionalPeers.length > 0
      ? [
          {
            label: 'Install the optional peers its components import',
            code: `npm install ${optionalPeers.join(' ')}`,
          },
        ]
      : []),
    {
      label: 'Import a component',
      code: pkg.hasComponentSubpaths
        ? `import {...} from '${pkg.name}/ComponentName';`
        : `import {...} from '${pkg.name}';`,
      language: 'typescript',
    },
  ];
}
