// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Jest guard: no file of the library or the platform packages
 * imports React Navigation (any package, `core` included), react-native-screens, react-native-safe-area-context or
 * @callstack/liquid-glass, and none of their package.json files depends on them. The router subpath stays out of the
 * library's root entry. (scripts/check-repository.py holds the same rule for every commit.)
 *
 * One exemption until 0.8.0 removes it: src/navigation-legacy (`./navigation-legacy`: aliases plus a router-agnostic
 * core that reads safe-area-context), whose safe-area-context peer stays OPTIONAL. It imports no React Navigation (the
 * package dropped it, and react-native-screens; asserted below). Nothing outside it imports it (check:source).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {moduleReferences, parseSource} from '../../test/sourceAst';

const PACKAGES = path.resolve(__dirname, '../../..');
const MODULES =
  '(?:@react-navigation/[^\'"]+|react-native-screens|react-native-safe-area-context|@callstack/liquid-glass)';
const IMPORT = new RegExp(
  `(?:\\bfrom\\s+|\\brequire\\s*\\(\\s*|\\bimport\\s*\\(\\s*|\\bimport\\s+|jest\\.mock\\s*\\(\\s*)['"]${MODULES}(?:/[^'"]*)?['"]`,
);
const PACKAGE_NAME = new RegExp(`^${MODULES}$`);
const SOURCE = /\.(?:[cm]?[jt]sx?)$/;

const LEGACY = new Set(
  [
    'react-native/src/navigation-legacy',
    'react-native/test/navigation-legacy',
  ].map(dir => path.join(PACKAGES, dir)),
);

/**
 * The guarded packages under `root`: the library and any separate platform package. A directory without a package.json
 * is no package (a stale `react-native-platform/` from before the one-package layout, holding only ignored build output) and is
 * skipped.
 */
function guardedPackages(root: string = PACKAGES): string[] {
  return fs
    .readdirSync(root)
    .filter(
      name =>
        name === 'react-native' ||
        /^react-native-platform(?:-[a-z]+)?$/.test(name),
    )
    .map(name => path.join(root, name))
    .filter(dir => fs.existsSync(path.join(dir, 'package.json')));
}

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (
      entry.name === 'node_modules' ||
      entry.name === 'upstream' ||
      entry.name.startsWith('.')
    )
      continue;
    const full = path.join(dir, entry.name);
    if (LEGACY.has(full)) continue;
    if (entry.isDirectory()) sources(full, out);
    else if (SOURCE.test(entry.name)) out.push(full);
  }
  return out;
}

describe('no third-party navigation in the library or platform', () => {
  const packages = guardedPackages();

  it('skips a package-named directory without a package.json (a stale leftover from the old layout)', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'guarded-packages-'));
    try {
      fs.mkdirSync(path.join(root, 'react-native'));
      fs.writeFileSync(path.join(root, 'react-native/package.json'), '{}');
      fs.mkdirSync(path.join(root, 'react-native-platform/android/build'), {
        recursive: true,
      });
      fs.mkdirSync(path.join(root, 'react-native-platform-extra'));
      fs.writeFileSync(
        path.join(root, 'react-native-platform-extra/package.json'),
        '{}',
      );
      fs.mkdirSync(path.join(root, 'something-else'));
      expect(
        guardedPackages(root)
          .map(dir => path.basename(dir))
          .sort(),
      ).toEqual(['react-native', 'react-native-platform-extra']);
    } finally {
      fs.rmSync(root, {recursive: true, force: true});
    }
  });

  it('finds the library and the platform packages', () => {
    // One package: the platform lives in react-native/platform.
    expect(packages.map(p => path.basename(p))).toEqual(
      expect.arrayContaining(['react-native']),
    );
    expect(
      fs.existsSync(path.join(PACKAGES, 'react-native/platform/src')),
    ).toBe(true);
  });

  it('no source file imports them', () => {
    const offenders = packages
      .flatMap(pkg =>
        ['src', 'test', 'scripts', 'platform/src', 'platform/scripts']
          .map(sub => path.join(pkg, sub))
          .filter(dir => fs.existsSync(dir)),
      )
      .flatMap(dir => sources(dir))
      // Guard tests that quote the import forms they reject: this file, and the chrome scroll source's router guard.
      .filter(
        file =>
          file !== __filename &&
          file !==
            path.join(
              PACKAGES,
              'react-native/src/platform/chromeScroll.test.tsx',
            ),
      )
      .filter(file => IMPORT.test(fs.readFileSync(file, 'utf8')))
      .map(file => path.relative(PACKAGES, file));
    expect(offenders).toEqual([]);
  });

  it('no package.json depends on them', () => {
    const offenders = packages.flatMap(pkg => {
      const manifest = JSON.parse(
        fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'),
      ) as Record<string, Record<string, unknown> | undefined>;
      // The deprecated core's peer (safe-area-context), optional only; the package's tests of that core install it as a
      // development dependency.
      const optionalPeer = (name: string) =>
        (
          manifest.peerDependenciesMeta?.[name] as
            {optional?: boolean} | undefined
        )?.optional === true;
      return [
        'dependencies',
        'devDependencies',
        'peerDependencies',
        'optionalDependencies',
      ].flatMap(field =>
        Object.keys(manifest[field] ?? {})
          .filter(
            name =>
              PACKAGE_NAME.test(name) &&
              !(
                (field === 'peerDependencies' || field === 'devDependencies') &&
                optionalPeer(name)
              ),
          )
          .map(name => `${path.basename(pkg)}: ${field}.${name}`),
      );
    });
    expect(offenders).toEqual([]);
  });

  it('the deprecated navigation-legacy entries import no React Navigation (the package dropped it in build 59)', () => {
    const reactNavigation =
      /(?:\bfrom\s+|\brequire\s*\(\s*|\bimport\s*\(\s*|\bimport\s+|jest\.mock\s*\(\s*)['"]@react-navigation\//;
    const walk = (dir: string): string[] =>
      fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return walk(full);
        return SOURCE.test(entry.name) ? [full] : [];
      });
    const files = [...LEGACY].filter(dir => fs.existsSync(dir)).flatMap(walk);
    expect(files.length).toBeGreaterThan(0);
    expect(
      files
        .filter(file => reactNavigation.test(fs.readFileSync(file, 'utf8')))
        .map(file => path.relative(PACKAGES, file)),
    ).toEqual([]);
    const manifest = JSON.parse(
      fs.readFileSync(path.join(PACKAGES, 'react-native/package.json'), 'utf8'),
    ) as Record<string, Record<string, unknown> | undefined>;
    for (const field of [
      'dependencies',
      'peerDependencies',
      'peerDependenciesMeta',
      'optionalDependencies',
      'devDependencies',
    ]) {
      expect(
        Object.keys(manifest[field] ?? {}).filter(
          name =>
            name.startsWith('@react-navigation/') ||
            name === 'react-native-screens',
        ),
      ).toEqual([]);
    }
  });

  it('the guard pattern catches each import form', () => {
    for (const line of [
      "import {useNavigationBuilder} from '@react-navigation/core';",
      "import '@react-navigation/native';",
      "const s = require('react-native-screens');",
      "jest.mock('react-native-safe-area-context');",
      "const g = import('@callstack/liquid-glass/lib');",
    ]) {
      expect(IMPORT.test(line)).toBe(true);
    }
    expect(IMPORT.test("const names = ['react-native-screens'];")).toBe(false);
  });

  it('the library root entry does not export the router', () => {
    const root = fs.readFileSync(
      path.join(PACKAGES, 'react-native/src/index.ts'),
      'utf8',
    );
    // Neither the router nor the deprecated ./navigation-legacy binding (its optional peers must not reach the root).
    const specifiers = moduleReferences(parseSource('index.ts', root)).map(
      reference => reference.specifier,
    );
    expect(specifiers.length).toBeGreaterThan(20);
    expect(
      specifiers.filter(specifier => /^\.\/navigation/.test(specifier)),
    ).toEqual([]);
    for (const name of [
      'createStack',
      'createTabs',
      'NavigationRoot',
      'createNavigationRef',
    ])
      expect(root).not.toMatch(new RegExp(`\\b${name}\\b`));
  });
});
