// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scripts/accepted-gaps.test.ts
 * The accepted-gaps ledger check (scripts/check-accepted-gaps.mjs at the repository root) against small repositories
 * built in a temporary folder: the check passes on a sound ledger, renders its view, and fails for a drawn component
 * with a known counterpart that has no row (a folder's own component, a seam name, or a part spec under another
 * folder), a component with a row for one platform only, a stale view, a row naming a component that no longer exists,
 * a review date older than the OS majors and the shape rules; the unreviewed backlog is reported, never a failure. The
 * real ledger passes too.
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = path.resolve(__dirname, '../../..');
const SCRIPT = path.join(REPO, 'scripts/check-accepted-gaps.mjs');
const LEDGER = 'packages/react-native/docs/accepted-gaps.json';
const VIEW = 'packages/react-native/docs/accepted-gaps.md';
/** The view's text with its table cells unpadded (the view is written as Prettier formats it, which pads the columns). */
const unpadded = (text: string) =>
  text.replace(/^\|.*$/gm, line => line.replace(/ {2,}/g, ' '));

interface Run {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

function run(root: string, ...args: string[]): Run {
  const result = spawnSync(
    process.execPath,
    [SCRIPT, '--root', root, ...args],
    {encoding: 'utf8'},
  );
  return {status: result.status, stdout: result.stdout, stderr: result.stderr};
}

function write(root: string, relative: string, text: string): void {
  const file = path.join(root, relative);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, text);
}

const header = (name: string, line: string): string =>
  `// Copyright (c) Meta Platforms, Inc. and affiliates.\n\n/**\n * ${name} — a thing.\n * RN/system control: ${line}\n */\nexport const ${name} = 1;\n`;

interface Entry {
  readonly component: string;
  readonly platform: 'ios' | 'android';
  readonly counterpart: string;
  readonly status?: 'reviewed' | 'unreviewed';
  readonly reviewedAt?: Record<string, string>;
  readonly gaps?: ReadonlyArray<{area: string; gap: string}>;
  readonly source?: string;
}

function entry(options: Entry): Record<string, unknown> {
  const status = options.status ?? 'reviewed';
  const reviewedAt =
    options.reviewedAt ??
    (status === 'reviewed'
      ? {[options.platform]: options.platform === 'ios' ? '26.2' : '16'}
      : undefined);
  return {
    component: options.component,
    platform: options.platform,
    counterpart: options.counterpart,
    drawn: 'always',
    status,
    costPerOsRelease: 'visual',
    ...(reviewedAt === undefined ? {} : {reviewedAt}),
    sources: [
      options.source ??
        `packages/react-native/src/${options.component}/${options.component}.tsx`,
    ],
    gaps:
      options.gaps ??
      (status === 'reviewed'
        ? [{area: 'appearance', gap: 'Drawn from tokens.'}]
        : []),
  };
}

/** A small library: the seam lists Switch; Switch's and Toast's headers name a control; Badge's names none. */
function fixture(ledger: Record<string, unknown>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'accepted-gaps-'));
  write(
    root,
    'packages/react-native/src/platform/presentation/controls.ts',
    "export const NATIVE_CONTROL_NAMES: readonly NativeControlName[] = [\n  'Switch',\n];\n",
  );
  write(
    root,
    'packages/react-native/src/Switch/Switch.tsx',
    header('Switch', 'React Native `Switch` (UISwitch / Material switch).'),
  );
  write(
    root,
    'packages/react-native/src/Toast/Toast.tsx',
    header(
      'Toast',
      "none fits — Android's Snackbar cannot carry the theme; iOS has no toast.",
    ),
  );
  write(
    root,
    'packages/react-native/src/Badge/Badge.tsx',
    header('Badge', 'none fits — a View and Text drawn from tokens.'),
  );
  write(
    root,
    'packages/react-native/platform/shell/templates/android/build.gradle',
    'ext {\n    targetSdkVersion = 36\n}\n',
  );
  write(root, LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
  return root;
}

const soundLedger = (): Record<string, unknown> => ({
  about: 'Test ledger.',
  osMajors: {ios: '26.2', android: '16'},
  entries: [
    entry({component: 'Switch', platform: 'ios', counterpart: 'UISwitch'}),
    entry({
      component: 'Switch',
      platform: 'android',
      counterpart: 'Material 3 Switch',
      status: 'unreviewed',
    }),
    entry({
      component: 'Toast',
      platform: 'android',
      counterpart: 'Material 3 Snackbar',
    }),
  ],
  withoutCounterpart: [
    {component: 'Toast', platform: 'ios', reason: 'iOS has no toast.'},
  ],
});

// The ledger check is a repository script (scripts/check-accepted-gaps.mjs); a checkout of the package alone has none.
(fs.existsSync(SCRIPT) ? describe : describe.skip)(
  'check-accepted-gaps',
  () => {
    const roots: string[] = [];
    const make = (ledger: Record<string, unknown>): string => {
      const root = fixture(ledger);
      roots.push(root);
      return root;
    };
    afterAll(() => {
      for (const root of roots) {
        fs.rmSync(root, {recursive: true, force: true});
      }
    });

    test('a sound ledger passes once its view is rendered, and the unreviewed backlog is reported', () => {
      const root = make(soundLedger());
      const missing = run(root);
      expect(missing.status).toBe(1);
      expect(missing.stderr).toContain(`${VIEW} is missing`);

      const written = run(root, '--write');
      expect(written.status).toBe(0);
      expect(fs.existsSync(path.join(root, VIEW))).toBe(true);
      const view = unpadded(fs.readFileSync(path.join(root, VIEW), 'utf8'));
      expect(view).toContain('### Switch');
      expect(view).toContain(
        '| Switch | seam; spec: Material switch, UISwitch | entry | entry |',
      );
      expect(view).toContain(
        '| Toast | spec: Snackbar | no counterpart | entry |',
      );
      expect(view).not.toContain('Badge');

      const checked = run(root);
      expect(checked.status).toBe(0);
      expect(checked.stdout).toContain('1 of 3 entries unreviewed');
      expect(checked.stdout).toContain('Switch/android');
      expect(checked.stdout).toContain(
        'PASS (3 entries, 1 without a counterpart, 2 derived components)',
      );
    });

    test('a drawn component whose spec names a counterpart must have a row for each platform', () => {
      const root = make(soundLedger());
      run(root, '--write');
      write(
        root,
        'packages/react-native/src/Slider/Slider.tsx',
        header('Slider', 'none in React Native core; UISlider is not used.'),
      );
      run(root, '--write');
      const result = run(root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'Slider (iOS): a drawn component with a known counterpart (spec: UISlider) has no ledger row',
      );
      expect(result.stderr).toContain(
        'Slider (Android): a drawn component with a known counterpart (spec: UISlider) has no ledger row',
      );
      expect(result.stderr).toContain('FAIL (2 findings)');
    });

    test('a seam control needs rows even when its header names nothing', () => {
      const root = make(soundLedger());
      write(
        root,
        'packages/react-native/src/platform/presentation/controls.ts',
        "export const NATIVE_CONTROL_NAMES: readonly NativeControlName[] = ['Switch', 'Badge'];\n",
      );
      run(root, '--write');
      const result = run(root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'Badge (iOS): a drawn component with a known counterpart (seam) has no ledger row',
      );
    });

    test('a stale view fails until it is re-rendered', () => {
      const root = make(soundLedger());
      run(root, '--write');
      fs.appendFileSync(path.join(root, VIEW), 'hand edit\n');
      const stale = run(root);
      expect(stale.status).toBe(1);
      expect(stale.stderr).toContain(`${VIEW} is stale; run with --write`);
      expect(run(root, '--write').status).toBe(0);
      expect(run(root).status).toBe(0);
    });

    test('a row naming a component that no longer exists fails, as does a missing source', () => {
      const ledger = soundLedger();
      (ledger.entries as unknown[]).push(
        entry({component: 'Ghost', platform: 'ios', counterpart: 'UIGhost'}),
      );
      const root = make(ledger);
      run(root, '--write');
      const result = run(root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        "(Ghost, ios): names a component that has no spec in packages/react-native/src (a <Name>.contract.ts, or a folder's <Folder>.tsx): Ghost",
      );
      expect(result.stderr).toContain(
        '(Ghost, ios): source does not exist: packages/react-native/src/Ghost/Ghost.tsx',
      );
    });

    test('a review date whose major is older than the OS majors fails; one newer asks for osMajors to be raised; a minor is the same major', () => {
      const ledger = soundLedger();
      const entries = ledger.entries as Record<string, unknown>[];
      entries[0] = entry({
        component: 'Switch',
        platform: 'ios',
        counterpart: 'UISwitch',
        reviewedAt: {ios: '18.4'},
      });
      entries[2] = entry({
        component: 'Toast',
        platform: 'android',
        counterpart: 'Material 3 Snackbar',
        reviewedAt: {android: '17'},
      });
      const root = make(ledger);
      run(root, '--write');
      const result = run(root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'Switch (iOS): reviewed at 18.4, older than iOS 26.2',
      );
      expect(result.stderr).toContain(
        'Toast (Android): reviewed at 17, newer than osMajors.android 16: raise osMajors',
      );

      entries[0] = entry({
        component: 'Switch',
        platform: 'ios',
        counterpart: 'UISwitch',
        reviewedAt: {ios: '26.3'},
      });
      entries[2] = entry({
        component: 'Toast',
        platform: 'android',
        counterpart: 'Material 3 Snackbar',
      });
      write(root, LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
      run(root, '--write');
      expect(run(root).status).toBe(0);
    });

    test("osMajors.android may not lag the doc-site app's targetSdkVersion", () => {
      const ledger = soundLedger();
      ledger.osMajors = {ios: '26.2', android: '15'};
      const entries = ledger.entries as Record<string, unknown>[];
      entries[2] = entry({
        component: 'Toast',
        platform: 'android',
        counterpart: 'Material 3 Snackbar',
        reviewedAt: {android: '15'},
      });
      const root = make(ledger);
      run(root, '--write');
      const result = run(root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'osMajors.android is 15, older than the Android 16 the doc-site app targets',
      );
    });

    test('the shape rules: an unreviewed entry with gaps or a review date, a reviewed one without gaps or its platform date, duplicates, an unknown area', () => {
      const ledger = soundLedger();
      const entries = ledger.entries as Record<string, unknown>[];
      entries[1] = entry({
        component: 'Switch',
        platform: 'android',
        counterpart: 'Material 3 Switch',
        status: 'unreviewed',
        gaps: [{area: 'appearance', gap: 'x'}],
        reviewedAt: {android: '16'},
      });
      entries[2] = entry({
        component: 'Toast',
        platform: 'android',
        counterpart: 'Material 3 Snackbar',
        gaps: [],
        reviewedAt: {ios: '26.2'},
      });
      entries.push(
        entry({
          component: 'Switch',
          platform: 'ios',
          counterpart: 'UISwitch',
          gaps: [{area: 'smell', gap: 'y'}],
        }),
      );
      (ledger.withoutCounterpart as unknown[]).push({
        component: 'Toast',
        platform: 'android',
        reason: 'twice',
      });
      const root = make(ledger);
      const result = run(root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        '(Switch, android): an unreviewed entry lists gaps',
      );
      expect(result.stderr).toContain(
        '(Switch, android): an unreviewed entry carries no `reviewedAt`',
      );
      expect(result.stderr).toContain(
        '(Toast, android): a reviewed entry lists no gaps',
      );
      expect(result.stderr).toContain(
        '(Toast, android): reviewedAt has no android version',
      );
      expect(result.stderr).toContain(
        'entries[3] (Switch, ios): a second row for Switch/ios',
      );
      expect(result.stderr).toContain(
        'withoutCounterpart[1] (Toast, android): a second row for Toast/android',
      );
      expect(result.stderr).toContain('gaps[0].area must be one of');
    });

    test('a component with a row for one platform only fails, even when no spec derived it', () => {
      const ledger = soundLedger();
      (ledger.entries as unknown[]).push(
        entry({
          component: 'Badge',
          platform: 'android',
          counterpart: 'Material 3 Badge',
        }),
      );
      const root = make(ledger);
      run(root, '--write');
      const result = run(root);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(
        'Badge (iOS): the component has a row for the other platform only',
      );
      expect(result.stderr).toContain('FAIL (1 finding)');
    });

    test('a part spec under another folder is derived, may have its own rows, and is covered by its owner otherwise', () => {
      const ledger = soundLedger();
      const root = make(ledger);
      // Pager/ holds Pager (its own spec, names nothing) and the part PageDots (names UIPageControl) and a part naming nothing.
      write(
        root,
        'packages/react-native/src/Pager/Pager.tsx',
        header('Pager', 'React Native horizontal `ScrollView` with paging.'),
      );
      write(
        root,
        'packages/react-native/src/Pager/Pager.contract.ts',
        'export {};\n',
      );
      write(
        root,
        'packages/react-native/src/Pager/PageDots.tsx',
        header(
          'PageDots',
          'none fits — UIPageControl is not exposed by React Native.',
        ),
      );
      write(
        root,
        'packages/react-native/src/Pager/PageDots.contract.ts',
        'export {};\n',
      );
      write(
        root,
        'packages/react-native/src/Pager/PageStrip.tsx',
        header('PageStrip', 'Views.'),
      );
      write(
        root,
        'packages/react-native/src/Pager/PageStrip.contract.ts',
        'export {};\n',
      );
      run(root, '--write');
      const missing = run(root);
      expect(missing.status).toBe(1);
      expect(missing.stderr).toContain(
        'PageDots (iOS): a drawn component with a known counterpart (spec: UIPageControl) has no ledger row: add an entry, or a withoutCounterpart reason, or a row for its owner Pager',
      );
      expect(missing.stderr).toContain('FAIL (2 findings)');

      // Its own rows: an entry names the part (its source is the part's file) and an exclusion.
      (ledger.entries as unknown[]).push(
        entry({
          component: 'PageDots',
          platform: 'ios',
          counterpart: 'UIPageControl',
          source: 'packages/react-native/src/Pager/PageDots.tsx',
        }),
      );
      (ledger.withoutCounterpart as unknown[]).push({
        component: 'PageDots',
        platform: 'android',
        reason: 'Android has no page control.',
      });
      write(root, LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
      run(root, '--write');
      const own = run(root);
      expect(own.status).toBe(0);
      expect(own.stdout).toContain('3 derived components');
      const view = unpadded(fs.readFileSync(path.join(root, VIEW), 'utf8'));
      expect(view).toContain(
        '| PageDots (in Pager) | spec: UIPageControl | entry | no counterpart |',
      );
      expect(view).toContain('### PageDots (in Pager)');
      expect(view).not.toContain('PageStrip');

      // Covered by the owner instead: rows for Pager, none for PageDots.
      ledger.entries = (ledger.entries as Record<string, unknown>[]).filter(
        row => row.component !== 'PageDots',
      );
      ledger.withoutCounterpart = (
        ledger.withoutCounterpart as Record<string, unknown>[]
      ).filter(row => row.component !== 'PageDots');
      (ledger.withoutCounterpart as unknown[]).push(
        {
          component: 'Pager',
          platform: 'ios',
          reason: 'The scroll view itself.',
        },
        {
          component: 'Pager',
          platform: 'android',
          reason: 'The scroll view itself.',
        },
      );
      write(root, LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
      run(root, '--write');
      const viaOwner = run(root);
      expect(viaOwner.status).toBe(0);
      expect(
        unpadded(fs.readFileSync(path.join(root, VIEW), 'utf8')),
      ).toContain(
        '| PageDots (in Pager) | spec: UIPageControl | via Pager | via Pager |',
      );
    });

    test('the repository ledger passes and its view is current', () => {
      const result = run(REPO);
      expect(result.stderr).toBe('');
      expect(result.status).toBe(0);
      expect(result.stdout).toMatch(
        /PASS \(\d+ entries, \d+ without a counterpart, \d+ derived components\)/,
      );
    });
  },
);
