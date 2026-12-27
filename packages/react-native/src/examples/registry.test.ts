// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Cross-cutting registry gate (rn-library.md section 8.2). Lives under src/examples because B00 owns
 * that folder. It keeps the generated files, the runtime examples and coverage.json in agreement.
 */
import fs from 'fs';
import path from 'path';
import {execFileSync} from 'child_process';
import {examples, libraryAdditions} from './index';
import coverage from '../coverage.json';
import manifest from './manifest.generated.json';
import {derivedStatus, validateExamples} from './defineExamples';

const packageRoot = path.resolve(__dirname, '../..');
const src = path.join(packageRoot, 'src');
const FILE_SET = [
  '.additions.ts',
  '.contract.ts',
  '.tsx',
  '.styles.ts',
  '.examples.tsx',
  '.test.tsx',
  '.typecheck.ts',
];
const manifestNames = new Set(manifest.components.map(entry => entry.name));
/** The coverage status an examples file's `status` reads as (scripts/generate-index.mjs coverageStatus). */
const coverageStatus = (status: string) =>
  status === 'implemented'
    ? 'library-implemented'
    : status === 'platform-differences'
      ? 'library-platform-differences'
      : status === 'mobile-only'
        ? 'library-mobile-only'
        : 'library-partial';
type CoverageRow = {
  status: string;
  folder: string | null;
  examples: string[];
  stories: string[];
  gaps: string[];
  gapKinds: string[];
  platforms: string[];
  nativeAdditions: string[];
  aliasOf: string | null;
};
const rows = coverage.components as Record<string, CoverageRow>;
type AdditionRow = Omit<CoverageRow, 'aliasOf'> & {
  catalog: string;
  file: string | null;
};
/** Library additions: components core and lab do not have, listed apart from the catalog names and counts. */
const additionRows =
  (coverage as {additions?: Record<string, AdditionRow>}).additions ?? {};

function runNode(script: string, args: string[] = []): string {
  return execFileSync(
    process.execPath,
    [path.join(packageRoot, script), ...args],
    {cwd: packageRoot, encoding: 'utf8', stdio: 'pipe'},
  );
}

/**
 * Every top-level folder of src/. Catalog names also live in the infrastructure folders (`theme/Theme.tsx`,
 * `i18n/InternationalizationProvider.tsx`), so none is skipped: a `<Name>.tsx` counts wherever its name is a
 * manifest name, and only those files count.
 */
function sourceFolders(): string[] {
  return fs
    .readdirSync(src, {withFileTypes: true})
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
}

describe('library registry', () => {
  it('generated files are current', () => {
    expect(runNode('scripts/generate-index.mjs', ['--check'])).toMatch(
      /check:generated: PASS/,
    );
  });

  it('source rules hold', () => {
    expect(runNode('scripts/check-source-rules.mjs')).toMatch(
      /check:source: PASS/,
    );
  });

  it('every implementation <Name>.tsx (component or infrastructure folder) has the full per-component file set', () => {
    const missing: string[] = [];
    let implementations = 0;
    for (const folder of sourceFolders()) {
      for (const file of fs.readdirSync(path.join(src, folder))) {
        const name = file.replace(/\.tsx$/, '');
        if (
          !file.endsWith('.tsx') ||
          name.includes('.') ||
          !(manifestNames.has(name) || name in additionRows)
        ) {
          continue;
        }
        if (manifestNames.has(name)) {
          implementations += 1;
        }
        for (const suffix of FILE_SET) {
          if (!fs.existsSync(path.join(src, folder, `${name}${suffix}`))) {
            missing.push(`${folder}/${name}${suffix}`);
          }
        }
      }
    }
    expect(missing).toEqual([]);
    expect(implementations).toBe(
      Object.values(rows).filter(
        row => row.status.startsWith('library-') && !row.aliasOf,
      ).length,
    );
  });

  it('every examples entry is keyed by its manifest name and passes defineExamples validation; additions are registered apart', () => {
    for (const [key, entry] of Object.entries(libraryAdditions)) {
      expect(entry.name).toBe(key);
      expect(entry.catalog).toBe('library-addition');
      expect(key in examples).toBe(false);
      expect(validateExamples(entry)).toEqual([]);
    }
    for (const [key, entry] of Object.entries(examples)) {
      expect(entry.name).toBe(key);
      expect(entry.catalog).toBeUndefined();
      expect(manifestNames.has(key)).toBe(true);
      expect(validateExamples(entry)).toEqual([]);
      for (const covered of entry.covers ?? []) {
        expect(manifestNames.has(covered)).toBe(true);
      }
    }
  });

  it('coverage.json covers every manifest name once and its counts add up', () => {
    expect(coverage.names).toBe(manifest.components.length);
    expect(Object.keys(rows).sort()).toEqual([...manifestNames].sort());
    const tally: Record<string, number> = {};
    for (const row of Object.values(rows)) {
      tally[row.status] = (tally[row.status] ?? 0) + 1;
    }
    for (const [status, count] of Object.entries(coverage.counts)) {
      expect(tally[status] ?? 0).toBe(count);
    }
    expect(
      Object.values(coverage.counts).reduce((sum, count) => sum + count, 0),
    ).toBe(manifest.components.length);
    expect(coverage.counts['not-implemented']).toBe(0);
    expect(coverage.qualification).toBe('not-assessed');
  });

  it('every coverage status matches the runtime examples', () => {
    for (const [name, row] of Object.entries(rows)) {
      const own = examples[name];
      if (own) {
        expect(row.status).toBe(coverageStatus(own.status));
        expect(own.status).toBe(derivedStatus(own));
        expect(row.gaps).toEqual(own.gaps.map(gap => gap.text));
        expect(row.gapKinds).toEqual(own.gaps.map(gap => gap.kind));
        expect(row.nativeAdditions).toEqual([...(own.nativeAdditions ?? [])]);
        expect(row.platforms).toEqual([...own.platforms]);
        expect(row.examples).toEqual(own.examples.map(example => example.id));
        expect(row.stories).toEqual((own.stories ?? []).map(story => story.id));
      } else if (row.status.startsWith('library-')) {
        expect(row.aliasOf).not.toBeNull();
        expect(examples[row.aliasOf as string]).toBeDefined();
      } else {
        expect(row.folder).toBeNull();
        expect(row.examples).toEqual([]);
      }
      // Every gap has a kind, and the status follows them.
      expect(row.gapKinds.length).toBe(row.gaps.length);
      if (row.status === 'library-partial') {
        expect(row.gapKinds).toContain('missing');
      }
      if (row.status === 'library-platform-differences') {
        expect(row.gaps.length).toBeGreaterThan(0);
        expect(row.gapKinds.every(kind => kind === 'platform')).toBe(true);
      }
      if (row.status === 'library-implemented') {
        expect(row.gaps).toEqual([]);
      }
    }
  });

  it('library additions: listed apart from the catalog, outside the counts, matching their runtime examples', () => {
    expect(Object.keys(additionRows).sort()).toEqual(
      Object.keys(libraryAdditions).sort(),
    );
    for (const [name, row] of Object.entries(additionRows)) {
      const own = libraryAdditions[name];
      expect(own).toBeDefined();
      expect(manifestNames.has(name)).toBe(false);
      expect(row.catalog).toBe('library-addition');
      expect(row.status).toBe(coverageStatus(own?.status ?? ''));
      expect(row.gaps).toEqual((own?.gaps ?? []).map(gap => gap.text));
      expect(row.gapKinds).toEqual((own?.gaps ?? []).map(gap => gap.kind));
      expect(row.nativeAdditions).toEqual([...(own?.nativeAdditions ?? [])]);
      expect(row.examples).toEqual(own?.examples.map(example => example.id));
      expect(row.file).toBe(`src/${row.folder}/${name}.tsx`);
      if (row.status === 'library-partial') {
        expect(row.gaps.length).toBeGreaterThan(0);
      }
      // A mobile-only addition is a library addition: no catalog name reads it.
      if (row.status === 'library-mobile-only') {
        expect(row.catalog).toBe('library-addition');
      }
    }
  });

  it('page examples are plain cards: no sub-regions (states, variants, matrices); those live in the Storybook', () => {
    // A page example is a title, a preview and its code; nothing else may hang off it.
    const PLAIN = new Set([
      'id',
      'title',
      'description',
      'platforms',
      'props',
      'render',
      'source',
    ]);
    const extra: string[] = [];
    for (const file of [
      ...Object.values(examples),
      ...Object.values(libraryAdditions),
    ]) {
      for (const example of file.examples) {
        for (const key of Object.keys(example)) {
          if (!PLAIN.has(key)) {
            extra.push(`${file.name} ${example.id}: ${key}`);
          }
        }
      }
      for (const story of file.stories ?? []) {
        for (const key of Object.keys(story)) {
          if (!['id', 'label', 'example', 'props', 'render'].includes(key)) {
            extra.push(`${file.name} story ${story.id}: ${key}`);
          }
        }
      }
    }
    expect(extra).toEqual([]);
  });

  it('a generated artefact never exists without the generator that owns it', () => {
    // The marker opens the file, or follows a copyright line and a blank line (where the contracts are authored source,
    // the marker is gone with the generator).
    const generatedContracts: string[] = [];
    const visit = (directory: string) => {
      for (const entry of fs.readdirSync(directory, {withFileTypes: true})) {
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          visit(full);
        } else if (
          entry.name.endsWith('.contract.ts') &&
          fs
            .readFileSync(full, 'utf8')
            .split('\n', 3)
            .some(line =>
              line.startsWith('// GENERATED by `npm run contracts`'),
            )
        ) {
          generatedContracts.push(full);
        }
      }
    };
    visit(src);
    if (generatedContracts.length) {
      expect(
        fs.existsSync(path.join(packageRoot, 'scripts/contracts/generate.ts')),
      ).toBe(true);
    }
    if (fs.existsSync(path.join(src, 'theme/generated'))) {
      expect(
        fs.existsSync(
          path.join(packageRoot, 'scripts/theme/generate-rn-theme.mjs'),
        ),
      ).toBe(true);
    }
    expect(generatedContracts.every(file => file.startsWith(src))).toBe(true);
  });
});
