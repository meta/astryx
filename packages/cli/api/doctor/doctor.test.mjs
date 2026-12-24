// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Colocated tests for the `doctor` leaf (api/doctor/doctor.mjs). `doctor`
 * had no api-level tests; this locks the envelope shape and the summary
 * invariant (the counts must always add up to the number of checks).
 */

import {describe, it, expect, afterEach, vi} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DocsCatalog} from '../../foundation/discovery/docs-discovery.mjs';
import {
  AUTHORING_ROOT,
  AUTHORING_SELF_DOCS,
  auditAuthoringSelfDocs,
} from '../../foundation/discovery/authoring-self-docs.mjs';
import {docs} from '../docs/docs.mjs';
import {auditCliSelfDocs} from '../../foundation/discovery/cli-self-docs.mjs';
import {
  doctor,
  checkCliCommand,
  checkInstallGuidance,
  checkAuthoringDocs,
  checkCliDocs,
  checkDocsTree,
  checkDocsProgressiveDisclosure,
  checkImplicitIntegrations,
  checkProviderIdentity,
  checkIntegrationIssues,
  checkIntegrationCoreRange,
  checkVersionAlignment,
  checkCoreInstalled,
  checkCoreStylesheets,
  checkPageColorScheme,
  checkPackageManager,
  checkComputerIntegrationsAvailable,
  checkComputerIntegrations,
} from './doctor.mjs';
import {installCommandFor, isLightColorLiteral} from './_adapter.mjs';
import {formatCliCommand} from '../../foundation/env/package-manager.mjs';
import {Project} from '../../foundation/config/project.mjs';
import {REPO_ROOT} from '../../test-utils/repo-root.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const cwd = REPO;
const SLOW = 30_000;

/** Throwaway project dirs, cleaned up after each test. */
const tmpDirs = [];
function mkProject(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-doctor-'));
  tmpDirs.push(dir);
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(dir, rel);
    fs.mkdirSync(path.dirname(abs), {recursive: true});
    fs.writeFileSync(abs, content);
  }
  return dir;
}
afterEach(() => {
  while (tmpDirs.length) {
    fs.rmSync(tmpDirs.pop(), {recursive: true, force: true});
  }
});

describe('doctor leaf', () => {
  it('returns a `doctor` envelope with checks + summary', async () => {
    const r = await doctor({cwd});
    expect(r.type).toBe('doctor');
    expect(Array.isArray(r.data.checks)).toBe(true);
    expect(r.data.checks.length).toBeGreaterThan(0);
    expect(r.data.summary).toBeDefined();
  }, SLOW);

  it('every check has an id, label, and a valid status', async () => {
    const r = await doctor({cwd});
    for (const c of r.data.checks) {
      expect(typeof c.id).toBe('string');
      expect(typeof c.label).toBe('string');
      expect(['pass', 'warn', 'fail', 'info']).toContain(c.status);
    }
  }, SLOW);

  it('summary counts sum to the number of checks (invariant)', async () => {
    const r = await doctor({cwd});
    const {pass, warn, fail, info} = r.data.summary;
    expect(pass + warn + fail + info).toBe(r.data.checks.length);
  }, SLOW);

  it('reports the core node-version and core-installed checks', async () => {
    const r = await doctor({cwd});
    const ids = r.data.checks.map(c => c.id);
    expect(ids).toContain('node-version');
    expect(ids).toContain('core-installed');
  }, SLOW);
});

describe('doctor never reads the carried Core (spec AST-081 FR3)', () => {
  it('loads the project to read only its installed Core, in a project with nothing installed', async () => {
    const dir = mkProject({
      'package.json': JSON.stringify({
        name: 'fresh-clone',
        dependencies: {'@astryxdesign/core': '^0.7.0'},
      }),
    });
    const load = vi.spyOn(Project, 'load');
    const coreDir = vi.spyOn(Project.prototype, 'coreDir');
    try {
      const r = await doctor({cwd: dir});
      // Doctor's own project reads only the installed Core, and no Core a
      // project read during the run is the carried one.
      expect(load.mock.calls.some(([, options]) => options?.core === 'project')).toBe(true);
      // Nothing is installed, so the Core check fails. The carried Core would
      // pass it.
      expect(
        r.data.checks.find(check => check.id === 'core-installed'),
      ).toMatchObject({status: 'fail'});
      for (const result of coreDir.mock.results) expect(result.value).toBeNull();
    } finally {
      load.mockRestore();
      coreDir.mockRestore();
    }
  });
});

describe('integration issue check', () => {
  it('surfaces cross-package replacement warnings', () => {
    const check = checkIntegrationIssues({
      integrationIssues: [
        {
          package: '@acme/later',
          code: 'ambiguous_template_replacement',
          severity: 'warning',
          message: 'Later configured replacement wins.',
        },
      ],
    });

    expect(check).toMatchObject({
      id: 'integration-issues',
      status: 'warn',
      message: expect.stringContaining('Later configured replacement wins.'),
    });
  });
});

describe('doctor leaf — degradation & error paths', () => {
  it('does not crash on multiple config files; reports a config FAIL', async () => {
    const dir = mkProject({
      'package.json': '{"name":"x","dependencies":{"@astryxdesign/core":"*"}}',
      'astryx.config.mjs': 'export default {};',
      'astryx.config.js': 'export default {};',
    });
    const r = await doctor({cwd: dir});
    const config = r.data.checks.find(c => c.id === 'config');
    expect(config).toBeDefined();
    expect(config.status).toBe('fail');
    expect(config.message).toMatch(/multiple|exactly one/i);
  }, SLOW);

  it('reports a config FAIL (not a crash) when astryx.config.mjs throws on import', async () => {
    const dir = mkProject({
      'package.json': '{"name":"x","dependencies":{"@astryxdesign/core":"*"}}',
      'astryx.config.mjs': 'throw new Error("boom");\nexport default {};',
    });
    const r = await doctor({cwd: dir});
    const config = r.data.checks.find(c => c.id === 'config');
    expect(config.status).toBe('fail');
    expect(config.message).toMatch(/failed to load/i);
  }, SLOW);

  it('flags a non-object config default export as FAIL', async () => {
    const dir = mkProject({
      'package.json': '{"name":"x","dependencies":{"@astryxdesign/core":"*"}}',
      'astryx.config.mjs': 'export default 42;',
    });
    const r = await doctor({cwd: dir});
    const config = r.data.checks.find(c => c.id === 'config');
    expect(config.status).toBe('fail');
    expect(config.message).toMatch(/not an object/i);
  }, SLOW);

  it('degrades gracefully on invalid package.json', async () => {
    const dir = mkProject({'package.json': '{ not json }'});
    const r = await doctor({cwd: dir});
    const {pass, warn, fail, info} = r.data.summary;
    expect(pass + warn + fail + info).toBe(r.data.checks.length);
  }, SLOW);
});

describe('doctor — checkVersionAlignment', () => {
  it('skips (info) when the core version is not comparable semver', () => {
    const dir = mkProject({
      'node_modules/@astryxdesign/core/package.json': JSON.stringify({
        name: '@astryxdesign/core',
        version: 'workspace:*',
      }),
    });
    const c = checkVersionAlignment({
      cwd: dir,
      coreDir: path.join(dir, 'node_modules/@astryxdesign/core'),
      nodeVersion: '',
      configPath: null,
      configTheme: null,
    });
    expect(c.status).toBe('info');
    expect(c.fix ?? '').not.toMatch(/NaN|undefined/);
  });

  it('does not leak NaN/undefined for a comparable semver core version', () => {
    const dir = mkProject({
      'node_modules/@astryxdesign/core/package.json': JSON.stringify({
        name: '@astryxdesign/core',
        version: '0.0.1',
      }),
    });
    const c = checkVersionAlignment({
      cwd: dir,
      coreDir: path.join(dir, 'node_modules/@astryxdesign/core'),
      nodeVersion: '',
      configPath: null,
      configTheme: null,
    });
    expect(['pass', 'warn']).toContain(c.status);
    expect(c.message).not.toMatch(/NaN|undefined/);
    if (c.fix) expect(c.fix).not.toMatch(/NaN|undefined/);
  });
});

describe("doctor — the project's own CLI and Core on different releases", () => {
  const cli = JSON.parse(
    fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
  ).version;
  /** @param {string} core */
  const at = core => {
    // A project as spec:AST-040 FR9 defines it: its package.json declares
    // an Astryx package.
    const dir = mkProject({
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: {'@astryxdesign/core': core},
      }),
      'package-lock.json': '{}',
      'node_modules/@astryxdesign/core/package.json': JSON.stringify({
        name: '@astryxdesign/core',
        version: core,
      }),
    });
    return checkVersionAlignment({
      cwd: dir,
      coreDir: path.join(dir, 'node_modules/@astryxdesign/core'),
      nodeVersion: '',
      configPath: null,
      configTheme: null,
    });
  };

  it('warns on any difference, patch included, and names the align command', () => {
    const older = at('0.0.1');
    expect(older.status).toBe('warn');
    expect(older.message).toContain(
      `This project's CLI ${cli} answers it, but its Core is 0.0.1`,
    );
    expect(older.fix).toBe(
      `To align them, run: npm install -E @astryxdesign/core@${cli}, then npx astryx upgrade --from 0.0.1 --apply.`,
    );
    const newer = at('99.0.0');
    expect(newer.fix).toBe(
      'To align them, run: npm install -E @astryxdesign/cli@99.0.0.',
    );
    expect(at(cli).status).toBe('pass');
  });

  it('in a project with no CLI of its own, warns that the started copy answered and names the command that adds the CLI at Core', () => {
    const dir = mkProject({
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: {'@astryxdesign/core': '0.0.1'},
      }),
      'package-lock.json': '{}',
      'node_modules/@astryxdesign/core/package.json': JSON.stringify({
        name: '@astryxdesign/core',
        version: '0.0.1',
      }),
    });
    const c = checkVersionAlignment({
      cwd: dir,
      coreDir: path.join(dir, 'node_modules/@astryxdesign/core'),
      nodeVersion: '',
      configPath: null,
      configTheme: null,
      ownCli: false,
    });
    expect(c.status).toBe('warn');
    expect(c.message).toBe(
      `This project has no Astryx CLI installed; CLI ${cli}, the one you started, answered while its Core is 0.0.1.`,
    );
    expect(c.fix).toBe('To match, run: npm install -E @astryxdesign/cli@0.0.1.');
  });
});

describe('the core-installed check in a fresh clone', () => {
  it("says to install the project's dependencies when the project lists Core, and to add Core otherwise", () => {
    const listed = mkProject({
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: {'@astryxdesign/core': '0.7.10'},
      }),
      'yarn.lock': '',
    });
    expect(
      checkCoreInstalled({
        cwd: listed,
        nodeVersion: '',
        coreDir: null,
        configPath: null,
      }).fix,
    ).toBe("Install the project's dependencies: `yarn install`.");

    // Core named only as a peer is not installed by every package manager.
    const peer = mkProject({
      'package.json': JSON.stringify({
        name: 'kit',
        peerDependencies: {'@astryxdesign/core': '0.7.10'},
      }),
    });
    expect(
      checkCoreInstalled({
        cwd: peer,
        nodeVersion: '',
        coreDir: null,
        configPath: null,
      }).fix,
    ).toBe(
      'Install the design system: `npm install -E @astryxdesign/core@0.7.10`.',
    );
  });
});

describe("the check that the app loads Core's component styles", () => {
  const ctx = (/** @type {string} */ cwd) => ({
    cwd,
    nodeVersion: '',
    coreDir: path.join(cwd, 'node_modules', '@astryxdesign', 'core'),
    configPath: null,
  });
  const app = (/** @type {Record<string, string>} */ files) =>
    mkProject({
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: {'@astryxdesign/core': '0.7.16'},
      }),
      'src/App.tsx':
        'import {Button} from \'@astryxdesign/core/Button\';\nexport default () => <Button label="Hi" />;\n',
      ...files,
    });

  it('passes for a global stylesheet that @imports it, or a module that imports it', () => {
    const css = app({
      'src/index.css':
        "@import '@astryxdesign/core/reset.css';\n@import url('@astryxdesign/core/astryx.css');\n",
    });
    expect(checkCoreStylesheets(ctx(css))).toMatchObject({
      id: 'core-stylesheets',
      status: 'pass',
      message: `${path.join('src', 'index.css')} loads @astryxdesign/core/astryx.css, Core's component styles.`,
    });
    const entry = app({
      'src/main.tsx':
        "import '@astryxdesign/core/astryx.css';\nimport App from './App';\n",
    });
    expect(checkCoreStylesheets(ctx(entry))?.status).toBe('pass');
  });

  it('warns when no source imports it, a commented-out import included, and names the imports to add', () => {
    const missing = app({
      'src/index.css':
        "/* @import '@astryxdesign/core/astryx.css'; */\nbody { margin: 0; }\n",
      'src/main.tsx':
        "// import '@astryxdesign/core/astryx.css';\nimport App from './App';\n",
    });
    expect(checkCoreStylesheets(ctx(missing))).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('render unstyled'),
      fix: expect.stringContaining("@import '@astryxdesign/core/astryx.css';"),
    });
  });

  it('passes for a page that links it, from a package CDN or the installed package, but not in a comment', () => {
    for (const href of [
      'https://cdn.jsdelivr.net/npm/@astryxdesign/core@0.7.16/dist/astryx.css',
      '/node_modules/@astryxdesign/core/dist/astryx.css',
    ]) {
      const page = app({
        'index.html': `<!doctype html><head><link rel="stylesheet" href="${href}" /></head>`,
      });
      expect(checkCoreStylesheets(ctx(page))).toMatchObject({
        status: 'pass',
        message: expect.stringMatching(/^index\.html loads /),
      });
    }
    const commented = app({
      'index.html':
        '<!-- <link rel="stylesheet" href="/node_modules/@astryxdesign/core/dist/astryx.css"> -->',
    });
    expect(checkCoreStylesheets(ctx(commented))?.status).toBe('warn');
  });

  it.each([
    [
      'withAstryx() in next.config.mjs',
      {
        'next.config.mjs':
          "import {withAstryx} from '@astryxdesign/build/next';\nexport default withAstryx({});\n",
      },
    ],
    [
      'astryxStylex() in vite.config.ts',
      {
        'vite.config.ts':
          "import {defineConfig} from 'vite';\nimport {astryxStylex} from '@astryxdesign/build/vite';\nexport default defineConfig({plugins: [...astryxStylex()]});\n",
      },
    ],
    [
      `the \`@astryx;\` rule in ${path.join('src', 'app', 'globals.css')}`,
      {
        'src/app/globals.css':
          "@import '@astryxdesign/core/reset.css';\n@astryx;\n",
      },
    ],
    [
      `the \`@stylex;\` rule in ${path.join('src', 'app', 'globals.css')}, with @astryxdesign/build in postcss.config.mjs`,
      {
        'src/app/globals.css':
          "@import '@astryxdesign/core/reset.css';\n@stylex;\n",
        'postcss.config.mjs':
          "export default {plugins: {'@astryxdesign/build/postcss': {}}};\n",
      },
    ],
    [
      `the \`@stylex;\` rule in ${path.join('src', 'app', 'globals.css')}, with @astryxdesign/build in .postcssrc.json`,
      {
        'src/app/globals.css':
          "@import '@astryxdesign/core/reset.css';\n@stylex;\n",
        '.postcssrc.json': JSON.stringify({
          plugins: {'@astryxdesign/build/postcss': {}},
        }),
      },
    ],
  ])(
    'is not checked in an app that compiles Core from source: %s',
    (setup, files) => {
      expect(checkCoreStylesheets(ctx(app(files)))).toMatchObject({
        id: 'core-stylesheets',
        status: 'info',
        message: expect.stringContaining(`(${setup})`),
      });
    },
  );

  it('warns an app whose `@stylex;` rule is its own StyleX, with no PostCSS plugin of @astryxdesign/build', () => {
    const own = app({
      'src/app/globals.css':
        "@import '@astryxdesign/core/reset.css';\n@stylex;\n",
      'postcss.config.mjs':
        "export default {plugins: {'@stylexjs/postcss-plugin': {}}};\n",
    });
    expect(checkCoreStylesheets(ctx(own))?.status).toBe('warn');
  });

  it('passes an app that loads it beside a StyleX rule of its own', () => {
    const stylex = app({
      'src/app/globals.css':
        "@import '@astryxdesign/core/reset.css';\n@import '@astryxdesign/core/astryx.css';\n@stylex;\n",
    });
    expect(checkCoreStylesheets(ctx(stylex))?.status).toBe('pass');
  });

  it('still checks an app that names the source build only in a comment', () => {
    const commented = app({
      'next.config.mjs':
        "// import {withAstryx} from '@astryxdesign/build/next';\nexport default {};\n",
      'src/app/globals.css': '/* @astryx; */\nbody { margin: 0; }\n',
    });
    expect(checkCoreStylesheets(ctx(commented))?.status).toBe('warn');
  });

  it('is left out when Core is not installed', () => {
    expect(checkCoreStylesheets({...ctx(app({})), coreDir: null})).toBeNull();
  });
});

describe("the check that the page's color scheme matches the app's colors", () => {
  const ctx = (/** @type {string} */ cwd) => ({
    cwd,
    nodeVersion: '',
    coreDir: path.join(cwd, 'node_modules', '@astryxdesign', 'core'),
    configPath: null,
  });
  const IMPORTS =
    "@import 'tailwindcss';\n@import '@astryxdesign/core/reset.css';\n@import '@astryxdesign/core/astryx.css';\n";
  const app = (/** @type {Record<string, string>} */ files) =>
    mkProject({
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: {'@astryxdesign/core': '0.7.22'},
      }),
      'src/App.tsx':
        'import {Button} from \'@astryxdesign/core/Button\';\nexport default () => <Button label="Hi" />;\n',
      ...files,
    });
  const check = (/** @type {Record<string, string>} */ files) =>
    checkPageColorScheme(ctx(app(files)));

  it('passes an app that paints only with Astryx tokens', () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}body { background: var(--color-background-body); }\n`,
      }),
    ).toMatchObject({
      id: 'page-color-scheme',
      status: 'pass',
      message: expect.stringContaining('paint no fixed light colors'),
    });
  });

  it('warns an app with fixed light colors, naming the place and the light pin', () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}:root {\n  --surface: #ffffff;\n}\n`,
      }),
    ).toMatchObject({
      status: 'warn',
      message: expect.stringContaining(
        `fixed light colors (${path.join('src', 'index.css')}:5)`,
      ),
      fix: expect.stringContaining(
        ':where(html:not([data-theme])) { color-scheme: light; }',
      ),
    });
    expect(
      check({
        'src/index.css': `${IMPORTS}body { background: rgb(250 250 250); }\n`,
      })?.status,
    ).toBe('warn');
  });

  it('reads a color-mix() whole and named colors in any case', () => {
    const app = (/** @type {string} */ css) =>
      check({'src/index.css': `${IMPORTS}${css}`})?.status;
    expect(
      app(
        '.row:hover { background: color-mix(in srgb, white 10%, transparent); }\n',
      ),
    ).toBe('pass');
    expect(app('body { background: White; }\n')).toBe('warn');
    expect(
      app(':root { --surface: color-mix(in srgb, white 95%, black); }\n'),
    ).toBe('warn');
  });

  it('does not count a variable, a URL or a translucent color as a light surface', () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}body { background: var(--color-white) url(/img/white-bg.png); }\n.card { background: rgba(255, 255, 255, 0.1); }\n:root { --veil: #ffffff1a; }\n`,
      })?.message,
    ).toContain('paint no fixed light colors');
  });

  it('warns an app whose colors switch on a dark class, with the class rule to add', () => {
    for (const css of [
      ':root { --surface: #fff; }\n.dark { --surface: #111; }\n',
      '@custom-variant dark (&:where(.dark, .dark *));\n',
      "[data-theme='dark'] { --surface: #111; }\n",
    ]) {
      expect(check({'src/index.css': `${IMPORTS}${css}`})).toMatchObject({
        status: 'warn',
        message: expect.stringContaining('switch on a dark class'),
        fix: expect.stringContaining(
          "} .dark { color-scheme: dark; }` after the imports, using the app's own dark class on <html>",
        ),
      });
    }
    expect(
      check({
        'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n.dark { --surface: #111; }\n`,
      })?.message,
    ).toContain(`switch on a dark class (${path.join('src', 'index.css')}:5)`);
  });

  it("checks an app that loads a two-mode theme's CSS without reset.css", () => {
    const TWO_MODE =
      '@layer reset {\n  :root { color-scheme: light dark; }\n}\n';
    const ONE_MODE =
      '@layer reset {\n  :root[data-astryx-theme="night"] { color-scheme: dark; }\n}\n';
    const themed = (
      /** @type {string} */ built,
      /** @type {Record<string, string>} */ files,
    ) =>
      check({
        'package.json': JSON.stringify({
          name: 'app',
          dependencies: {
            '@astryxdesign/core': '0.7.22',
            '@astryxdesign/theme-night': '0.7.22',
          },
        }),
        'node_modules/@astryxdesign/theme-night/package.json':
          '{"name": "@astryxdesign/theme-night"}',
        'node_modules/@astryxdesign/theme-night/dist/theme.css': built,
        ...files,
      });
    const fromCss = {
      'src/index.css':
        "@import '@astryxdesign/core/astryx.css';\n@import '@astryxdesign/theme-night/theme.css';\n:root { --surface: #ffffff; }\n",
    };
    expect(themed(TWO_MODE, fromCss)).toMatchObject({
      status: 'warn',
      message: expect.stringContaining(
        `${path.join('src', 'index.css')} loads @astryxdesign/theme-night/theme.css, which makes the page follow`,
      ),
    });
    // A module import, the way most apps load a theme's CSS.
    expect(
      themed(TWO_MODE, {
        'src/main.tsx':
          "import '@astryxdesign/core/astryx.css';\nimport '@astryxdesign/theme-night/theme.css';\n",
        'src/index.css': ':root { --surface: #ffffff; }\n',
      }),
    ).toMatchObject({
      status: 'warn',
      message: expect.stringContaining(
        `${path.join('src', 'main.tsx')} loads @astryxdesign/theme-night/theme.css`,
      ),
    });
    expect(themed(ONE_MODE, fromCss)).toBeNull();
  });

  it('warns a dark class even when some colors follow the OS', () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}:root { --accent: light-dark(#06c, #6af); }\n.dark { --surface: #111; }\n`,
      })?.message,
    ).toContain('switch on a dark class');
  });

  it("follows the app's imports into another package's stylesheet, but not Astryx's or Tailwind's", () => {
    const kit = {
      'node_modules/ui-kit/package.json': JSON.stringify({
        name: 'ui-kit',
        exports: {'./styles': './src/index.css'},
      }),
      'node_modules/ui-kit/src/index.css': "@import './tokens.css';\n",
      'node_modules/ui-kit/src/tokens.css':
        '@layer base {\n  :root {\n    --background: oklch(1 0 0);\n  }\n}\n',
    };
    expect(
      check({...kit, 'src/index.css': `${IMPORTS}@import 'ui-kit/styles';\n`}),
    ).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('(ui-kit/src/tokens.css:3)'),
    });
    expect(
      check({
        'node_modules/tailwindcss/package.json': JSON.stringify({
          name: 'tailwindcss',
          exports: {'.': {style: './index.css'}, './index.css': './index.css'},
        }),
        'node_modules/tailwindcss/index.css':
          ':root { --color-white: #fff; }\n',
        'node_modules/@astryxdesign/theme-neutral/theme.css':
          '@media (prefers-color-scheme: dark) { :root { --x: 1px; } }\n',
        'src/index.css': `${IMPORTS}@import 'tailwindcss/index.css';\n@import '@astryxdesign/theme-neutral/theme.css';\n`,
      })?.message,
    ).toContain('paint no fixed light colors');
  });

  it.each([
    [
      'a color-scheme of its own',
      ':root { --surface: #fff; color-scheme: light; }\n',
    ],
    [
      'the light pin that leaves a forced Theme mode alone',
      ':root { --surface: #fff; }\n:where(html:not([data-theme])) { color-scheme: light; }\n',
    ],
    [
      'a root pin outside its dark class',
      ':root { --surface: #fff; }\n:root:not(.dark) { color-scheme: light; }\n.dark { --surface: #111; }\n',
    ],
  ])('passes an app with %s', (_, css) => {
    expect(check({'src/index.css': `${IMPORTS}${css}`})).toMatchObject({
      status: 'pass',
      message: expect.stringContaining("sets the page's color-scheme"),
    });
  });

  it.each([
    [
      'a prefers-color-scheme rule',
      ':root { --surface: #fff; }\n@media (prefers-color-scheme: dark) { :root { --surface: #111; } }\n',
    ],
    [
      'light-dark() colors',
      ':root { --surface: light-dark(#fff, #111); }\nbody { background: #fff; }\n',
    ],
  ])('passes an app whose colors follow the OS with %s', (_, css) => {
    expect(check({'src/index.css': `${IMPORTS}${css}`})?.message).toContain(
      'follow it too',
    );
  });

  it('passes an app whose markup sets the scheme, with an outermost Theme mode or <html data-theme>', () => {
    const css = {'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n`};
    for (const mode of ['"light"', "{'dark'}", '{resolvedTheme}']) {
      expect(
        check({
          ...css,
          'src/Root.tsx': `import {Theme as AstryxTheme} from '@astryxdesign/core/theme';\nexport default ({children, resolvedTheme}) => <html><body><AstryxTheme mode=${mode}>{children}</AstryxTheme></body></html>;\n`,
        }),
      ).toMatchObject({
        status: 'pass',
        message: expect.stringContaining('Root.tsx sets the page'),
      });
    }
    expect(
      check({
        ...css,
        'src/main.tsx':
          "import {createRoot} from 'react-dom/client';\nimport {Theme} from '@astryxdesign/core';\ncreateRoot(el).render(<Theme mode=\"system\"><App /></Theme>);\n",
      })?.status,
    ).toBe('warn');
    expect(
      check({
        ...css,
        'src/main.tsx':
          "import {createRoot} from 'react-dom/client';\nimport {Theme} from '@astryxdesign/core';\ncreateRoot(el).render(<Theme mode=\"light\"><App /></Theme>);\n",
      })?.status,
    ).toBe('pass');
    expect(
      check({
        ...css,
        'app/layout.tsx':
          'export default ({children}) => <html lang="en" data-theme="light"><body>{children}</body></html>;\n',
      })?.status,
    ).toBe('pass');
    expect(
      check({
        ...css,
        'app/providers.tsx':
          "'use client';\nimport {Theme} from '@astryxdesign/core';\nexport function Providers({children}) {\n  return <Theme mode=\"light\">{children}</Theme>;\n}\n",
      })?.status,
    ).toBe('pass');
  });

  it("does not count a color-scheme or Theme mode that leaves the page's scheme alone", () => {
    const css = `${IMPORTS}:root { --surface: #fff; }\n`;
    const theme = (/** @type {string} */ jsx) =>
      `import {Theme} from '@astryxdesign/core';\nexport default ({children}) => ${jsx};\n`;
    for (const files of [
      {
        'src/index.css': `${IMPORTS}/* :root { color-scheme: light; } */\n:root { --surface: #fff; }\n`,
      },
      {'src/index.css': `${css}.preview { color-scheme: dark; }\n`},
      {'src/index.css': `${css}body .preview { color-scheme: dark; }\n`},
      {'src/index.css': `${css}body { color-scheme: light; }\n`},
      {'src/index.css': `${css}:root { color-scheme: light dark; }\n`},
      {'src/index.css': `${css}.dark { color-scheme: dark; }\n`},
      {
        'src/index.css': css,
        'src/__fixtures__/pinned.css': ':root { color-scheme: light; }\n',
      },
      {
        'src/index.css': css,
        'src/__tests__/Root.test.tsx': theme(
          '<html><body><Theme mode="dark" /></body></html>',
        ),
      },
      {
        'src/index.css': css,
        'app/layout.tsx': theme(
          '<html><body><Theme mode="system"><Theme mode="dark">{children}</Theme></Theme></body></html>',
        ),
      },
      {
        'src/index.css': css,
        'app/layout.tsx': theme(
          '<html><body><Theme mode="auto">{children}</Theme></body></html>',
        ),
      },
      {
        'src/index.css': css,
        'app/layout.tsx':
          'export default ({children}) => <html lang="en" data-theme="system"><body>{children}</body></html>;\n',
      },
      {
        'src/index.css': css,
        'app/layout.tsx':
          'export default ({children}) => <html lang="en" data-theme={\'system\'}><body>{children}</body></html>;\n',
      },
      {
        'src/index.css': css,
        'app/layout.tsx':
          '// <html data-theme="light">\nexport default ({children}) => <html lang="en"><body>{children}</body></html>;\n',
      },
    ]) {
      expect(check(files)?.status, JSON.stringify(files)).toBe('warn');
    }
  });

  it('reads Astro pages for <html data-theme>, and ignores Storybook config', () => {
    const css = {'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n`};
    expect(
      check({
        ...css,
        'src/layouts/Layout.astro':
          '---\n---\n<html lang="en" data-theme="light"><body><slot /></body></html>\n',
      })?.status,
    ).toBe('pass');
    expect(
      check({
        ...css,
        '.storybook/preview.tsx':
          "import {Theme} from '@astryxdesign/core';\nexport const decorators = [(Story, {globals}) => <Theme mode={globals.theme}><Story /></Theme>];\n",
      })?.status,
    ).toBe('warn');
    expect(
      check({
        'src/index.css': `${IMPORTS}body { background: var(--color-background-body); }\n`,
        '.storybook/preview.css': '.dark { --surface: #111; }\n',
      })?.status,
    ).toBe('pass');
  });

  it("counts a layered pin unless the app orders its layer before Core's reset", () => {
    const pin =
      ':root { --surface: #fff; }\n@layer base { :root { color-scheme: light; } }\n';
    expect(
      check({
        'src/index.css': `@layer reset, theme, base, astryx-base, astryx-theme, components, utilities;\n${IMPORTS}${pin}`,
      })?.status,
    ).toBe('pass');
    for (const order of [
      '@layer base, reset, theme;\n',
      '',
      '@layer theme, base;\n',
    ]) {
      expect(
        check({'src/index.css': `${order}${IMPORTS}${pin}`})?.status,
        order,
      ).toBe('warn');
    }
    expect(
      check({
        'src/layers.css': '@layer reset, base;\n',
        'src/index.css': `${IMPORTS}@import './layers.css';\n${pin}`,
      })?.status,
    ).toBe('pass');
  });

  it('reads a sheet imported with layer() as being in that layer', () => {
    const files = {
      'src/index.css': `${IMPORTS}@import './pin.css' layer(base);\n:root { --surface: #fff; }\n`,
      'src/pin.css': ':root { color-scheme: light; }\n',
    };
    expect(check(files)?.status).toBe('warn');
    expect(
      check({
        ...files,
        'src/index.css': `@layer reset, base;\n${files['src/index.css']}`,
      })?.status,
    ).toBe('pass');
  });

  it('counts next-themes and an inline color-scheme on <html> as setting the scheme', () => {
    const css = {
      'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n.dark { --surface: #111; }\n`,
    };
    const provider = (/** @type {string} */ props) =>
      `'use client';\nimport {ThemeProvider} from 'next-themes';\nexport const Providers = ({children}) => <ThemeProvider attribute="class"${props}>{children}</ThemeProvider>;\n`;
    expect(check({...css, 'app/providers.tsx': provider('')})?.status).toBe(
      'pass',
    );
    expect(
      check({
        ...css,
        'app/providers.tsx': provider(' enableColorScheme={false}'),
      })?.status,
    ).toBe('warn');
    expect(
      check({
        ...css,
        'app/layout.tsx':
          'export default ({children}) => <html lang="en" style={{colorScheme: \'light\'}}><body>{children}</body></html>;\n',
      })?.status,
    ).toBe('pass');
    expect(
      check({
        ...css,
        'index.html':
          '<!doctype html>\n<html style="color-scheme: light dark"><body></body></html>\n',
      })?.status,
    ).toBe('warn');
  });

  it('reads an MDX page without its code samples, at any indent', () => {
    const fenced = (/** @type {string} */ code) =>
      `# Setup\n\n\`\`\`css\n${code}\n\`\`\`\n`;
    expect(
      check({
        'src/pages/docs.mdx': fenced("import '@astryxdesign/core/reset.css';"),
        'src/styles/global.css': ':root { --surface: #fff; }\n',
      }),
    ).toBeNull();
    expect(
      check({
        'src/pages/docs.mdx':
          "1. Import the reset:\n\n   ```css\n   import '@astryxdesign/core/reset.css';\n   ```\n",
        'src/styles/global.css': ':root { --surface: #fff; }\n',
      }),
    ).toBeNull();
    expect(
      check({
        'src/pages/docs.mdx':
          "```npm i @astryxdesign/core``` installs Core.\n\nimport '@astryxdesign/core/reset.css';\n",
        'src/styles/global.css': ':root { --surface: #fff; }\n',
      })?.status,
    ).toBe('warn');
    for (const page of [
      "```css\nimport '@astryxdesign/core/reset.css';\n````\n",
      "```css\nimport '@astryxdesign/core/reset.css';\n",
      "# Setup\r\n\r\n```css\r\nimport '@astryxdesign/core/reset.css';\r\n```\r\n",
    ]) {
      expect(
        check({
          'src/pages/docs.mdx': page,
          'src/styles/global.css': ':root { --surface: #fff; }\n',
        }),
        page,
      ).toBeNull();
    }
    expect(
      check({
        'src/pages/docs.mdx':
          "import '@astryxdesign/core/reset.css';\n\n# Docs\n",
        'src/styles/global.css': ':root { --surface: #fff; }\n',
      })?.status,
    ).toBe('warn');
    expect(
      check({
        'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n`,
        'src/pages/theme.mdx': fenced('<html data-theme="light">'),
      })?.status,
    ).toBe('warn');
  });

  it('checks an Astro app whose layout imports the reset', () => {
    expect(
      check({
        'src/layouts/Layout.astro':
          "---\nimport '@astryxdesign/core/reset.css';\nimport '../styles/global.css';\n---\n<html lang=\"en\"><body><slot /></body></html>\n",
        'src/styles/global.css': ':root { --surface: #fff; }\n',
      }),
    ).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('Layout.astro loads'),
    });
  });

  it('does not count a pin under a media query, and turns on only for an app page that loads the reset', () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n@media print { :root { color-scheme: light; } }\n`,
      })?.status,
    ).toBe('warn');
    expect(
      check({
        '.storybook/preview.tsx':
          "import '@astryxdesign/core/reset.css';\nexport const parameters = {};\n",
        'src/index.css': ':root { --surface: #fff; }\n',
      }),
    ).toBeNull();
  });

  it("reads no build output as the app's colors or page", () => {
    const tokens = {
      'src/index.css': `${IMPORTS}body { background: var(--color-background-body); }\n`,
    };
    for (const built of [
      'out/_next/static/css/app.css',
      'storybook-static/assets/iframe.css',
      '.output/public/_nuxt/app.css',
      '.vercel/output/static/assets/app.css',
    ]) {
      expect(
        check({...tokens, [built]: '.dark { --surface: #111; }\n'})?.status,
        built,
      ).toBe('pass');
    }
  });

  it('does not count a root pin that needs a mark the app sets, or read a built theme', () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}:root { --surface: #fff; }\nhtml[data-theme="light"] { color-scheme: light; }\n`,
      })?.status,
    ).toBe('warn');
    const built =
      '/**\n * @generated by `astryx theme build` — do not edit manually.\n */\n@layer reset, astryx-base, astryx-theme;\nhtml[data-theme="light"] { color-scheme: light; }\nhtml[data-theme="dark"] { color-scheme: dark; }\n';
    expect(
      check({
        'src/theme/brand.css': built,
        'src/index.css': `${IMPORTS}@import './theme/brand.css';\nbody { background: var(--color-background-body); }\n`,
      })?.status,
    ).toBe('pass');
    expect(
      check({
        'src/theme/brand.css': built,
        'src/index.css': `${IMPORTS}@import './theme/brand.css';\n:root { --surface: #fff; }\n`,
      })?.status,
    ).toBe('warn');
  });

  it('reads root pins with a selector parser, and not in nested rules', () => {
    const app = (/** @type {string} */ pin) =>
      check({
        'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n${pin}\n`,
      })?.status;
    for (const pin of [
      ':root:not(.dark, .dim) { color-scheme: light; }',
      ':where(html, body) { color-scheme: light; }',
      ':where(html):not(.dark) { color-scheme: light; }',
      ':root/* note */:not(.x) { color-scheme: light; }',
      'html:not([data-x="()"]) { color-scheme: light; }',
    ]) {
      expect(app(pin), pin).toBe('pass');
    }
    for (const pin of [
      '.theme { :root { color-scheme: light; } }',
      'html { &:not(.dark) { color-scheme: light; } }',
      'html body { color-scheme: light; }',
    ]) {
      expect(app(pin), pin).toBe('warn');
    }
  });

  it('reads <html> and next-themes from the module tree, so strings never hide them', () => {
    const css = {
      'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n.dark { --surface: #111; }\n`,
    };
    const layout = (/** @type {string} */ html) =>
      check({
        ...css,
        'app/layout.tsx': `const Upload = () => <input accept="image/*" />;\nexport default ({children}) => ${html};\n{/* the page */}\n`,
      })?.status;
    expect(
      layout(
        '<html lang="en" data-theme="light"><body>{children}</body></html>',
      ),
    ).toBe('pass');
    expect(
      layout(
        '<html lang="en" style={{colorScheme: \'light\'}}><body>{children}</body></html>',
      ),
    ).toBe('pass');
    expect(
      layout(
        '<html lang="en" data-theme="system"><body>{children}</body></html>',
      ),
    ).toBe('warn');
    expect(
      check({
        ...css,
        'app/providers.tsx':
          "'use client';\nimport {ThemeProvider} from 'next-themes';\nconst PUBLIC = ['/docs/*'];\nexport const Providers = ({children}) => <ThemeProvider attribute=\"class\" enableColorScheme={false}>{children}</ThemeProvider>;\n{/* done */}\n",
      })?.status,
    ).toBe('warn');
  });

  it('matches a page data-theme value in lowercase only, as the reset does', () => {
    const page = (/** @type {string} */ theme) =>
      check({
        'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n`,
        'index.html': `<!doctype html>\n<html lang="en" data-theme="${theme}"><body></body></html>\n`,
      })?.status;
    expect(page('light')).toBe('pass');
    expect(page('Light')).toBe('warn');
    expect(page('DARK')).toBe('warn');
  });

  it('reads next-themes and a root Theme in an MDX page that parses as JSX', () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}.dark { --surface: #111; }\n`,
        'src/pages/providers.mdx':
          'import {ThemeProvider} from \'next-themes\';\n\n<ThemeProvider attribute="class">Hi</ThemeProvider>\n',
      })?.status,
    ).toBe('pass');
    expect(
      check({
        'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n`,
        'src/pages/page.mdx':
          'import {Theme} from \'@astryxdesign/core\';\n\n<Theme mode="light">Hi</Theme>\n',
      })?.status,
    ).toBe('pass');
  });

  it("skips Tailwind's and Astryx's stylesheets imported by a path", () => {
    expect(
      check({
        'node_modules/tailwindcss/index.css':
          ':root { --color-white: #fff; }\n',
        'src/index.css': `${IMPORTS}@import '../node_modules/tailwindcss/index.css';\nbody { background: var(--color-background-body); }\n`,
      })?.status,
    ).toBe('pass');
  });

  it('does not count a pin in a sheet imported under a media query', () => {
    const files = {
      'src/print.css': ':root { color-scheme: light; }\n',
      'src/index.css': `${IMPORTS}@import './print.css' print;\n:root { --surface: #fff; }\n`,
    };
    expect(check(files)?.status).toBe('warn');
    expect(
      check({
        ...files,
        'src/index.css': `${IMPORTS}@import './print.css' layer(base) supports(display: grid);\n@layer reset, base;\n:root { --surface: #fff; }\n`,
      })?.status,
    ).toBe('pass');
  });

  it("reads no test, story or fixture stylesheet as the app's colors", () => {
    expect(
      check({
        'src/index.css': `${IMPORTS}body { background: var(--color-background-body); }\n`,
        'src/stories/Card.css': '.dark .card { background: #fff; }\n',
      })?.status,
    ).toBe('pass');
  });

  it('checks a page that links the reset from a package CDN', () => {
    expect(
      check({
        'index.html':
          '<!doctype html>\n<html><head><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@astryxdesign/core@0.7.22/src/reset.css"></head><body></body></html>\n',
        'src/index.css': ':root { --surface: #fff; }\n',
      }),
    ).toMatchObject({
      status: 'warn',
      message: expect.stringContaining('index.html loads'),
    });
  });

  it('is left out when the app does not load the reset, or Core is not installed', () => {
    expect(
      check({
        'src/index.css':
          "@import '@astryxdesign/core/astryx.css';\n:root { --surface: #fff; }\n",
      }),
    ).toBeNull();
    expect(
      checkPageColorScheme({
        ...ctx(
          app({'src/index.css': `${IMPORTS}:root { --surface: #fff; }\n`}),
        ),
        coreDir: null,
      }),
    ).toBeNull();
  });

  it('reads light colors in every supported notation', () => {
    for (const light of [
      'white',
      '#fff',
      '#fafafaff',
      'rgb(255 255 255)',
      'rgba(250, 250, 250, 1)',
      'hsl(0 0% 98%)',
      'oklch(0.97 0 0)',
      'oklab(95% 0 0)',
      'lab(96 0 0)',
      'lch(98% 0 0)',
      'whitesmoke',
      'hwb(0 98% 0%)',
      'color(srgb 1 1 1)',
    ]) {
      expect(isLightColorLiteral(light), light).toBe(true);
    }
    for (const other of [
      '#111',
      '#c2410c',
      'rgb(0 0 0)',
      'hsl(220 90% 40%)',
      'oklch(0.2 0 0)',
      'var(--x)',
      'transparent',
      'red',
      'rgba(255, 255, 255, 0.1)',
      '#ffffff00',
      'oklch(1 0 0 / 0.5)',
    ]) {
      expect(isLightColorLiteral(other), other).toBe(false);
    }
  });
});

describe('the command that adds an integration installed for the computer', () => {
  const app = () =>
    mkProject({
      'package.json': JSON.stringify({
        name: 'app',
        dependencies: {'@astryxdesign/core': '0.7.0'},
      }),
      'pnpm-lock.yaml': '',
      'tools/codegen/package.json': JSON.stringify({name: 'codegen'}),
    });

  it('adds it in the project, with its package manager', () => {
    const dir = app();
    expect(installCommandFor(dir)?.('@acme/a')).toBe('pnpm add @acme/a');
  });

  // A package.json that is not the project's (spec AST-040 FR9): a run
  // there loads integrations from it, so a package added to the project
  // stays unused there. No command; the fix points at the project.
  it("from a tool folder inside the project, names no command and points at the project's folder", () => {
    const dir = app();
    expect(installCommandFor(path.join(dir, 'tools', 'codegen'))).toBeNull();
    const c = checkComputerIntegrationsAvailable({
      installed: new Set(),
      candidates: [/** @type {any} */ ({name: '@acme/a'})],
      install: null,
      elsewhere: true,
    });
    expect(c.fix).toBe(
      "Run this from the Astryx project's folder, or declare an Astryx package in this folder's package.json to make it a project of its own.",
    );
  });

  it('in a folder that belongs to no project, names no command', () => {
    const dir = mkProject({'package.json': JSON.stringify({name: 'tool'})});
    expect(installCommandFor(dir)).toBeNull();
    const c = checkComputerIntegrationsAvailable({
      installed: new Set(),
      candidates: [/** @type {any} */ ({name: '@acme/a'})],
      install: null,
    });
    expect(c.status).toBe('info');
    expect(c).not.toHaveProperty('fix');
  });
});

describe('checkComputerIntegrations outside a project', () => {
  const widgets = /** @type {any} */ ({
    name: '@acme/widgets',
    version: '1.0.0',
  });
  const ctx = (
    /** @type {any[]} */ issues,
    /** @type {any} */ update = null,
    withTool = false,
  ) =>
    /** @type {any} */ ({
      cwd: os.tmpdir(),
      computerIntegrations: [widgets],
      loadedComputerIntegrations: ['@acme/widgets'],
      computerIntegrationIssues: issues,
      integrationUpdate: update,
      integrationsUpdateWithTool: withTool,
    });
  const thing = {
    package: '@acme/widgets',
    severity: 'warning',
    message:
      'Component source "Thing.tsx" has no same-stem metadata file Thing.doc.mjs, so Astryx ignores it.',
  };

  it('passes for an integration it uses whose contributions have no issues', () => {
    expect(checkComputerIntegrations(ctx([]))).toMatchObject({
      status: 'pass',
      message: 'Used outside a project: @acme/widgets@1.0.0.',
    });
  });

  // The everyday commands point at doctor for these issues
  // (integration-warnings.mjs), so doctor names them.
  it('warns and names each issue in the contributions of an integration it uses', () => {
    const c = checkComputerIntegrations(
      ctx([thing], (/** @type {string} */ name) => `npm i -g ${name}@latest`),
    );
    expect(c.status).toBe('warn');
    expect(c.message).toBe(
      'Used outside a project: @acme/widgets@1.0.0. @acme/widgets@1.0.0 has 1 integration issue: Component source "Thing.tsx" has no same-stem metadata file Thing.doc.mjs, so Astryx ignores it.',
    );
    expect(c.fix).toBe(
      'If you maintain @acme/widgets, the fix in the issue is yours. Otherwise, a newer release of @acme/widgets needs to fix it. To get one, run `npm i -g @acme/widgets@latest`.',
    );
  });

  it("counts several issues, and in a tool's package set says the tool updates it", () => {
    const c = checkComputerIntegrations(
      ctx(
        [thing, {...thing, message: 'Template "x" names no source.'}],
        null,
        true,
      ),
    );
    expect(c.message).toContain(
      '@acme/widgets@1.0.0 has 2 integration issues: ',
    );
    expect(c.fix).toBe(
      'If you maintain @acme/widgets, the fixes in the issues are yours. Otherwise, a newer release of @acme/widgets needs to fix them. It updates with the tool that runs this CLI.',
    );
  });

  it('names no update step where none can be named, as under Volta', () => {
    const c = checkComputerIntegrations(ctx([thing], () => null));
    expect(c.fix).toBe(
      'If you maintain @acme/widgets, the fix in the issue is yours. Otherwise, a newer release of @acme/widgets needs to fix it.',
    );
  });
});

describe('checkInstallGuidance', () => {
  it('is left out when no integration gives guidance', () => {
    expect(checkInstallGuidance({cwd: mkProject({}), integrations: [{name: '@acme/a'}]})).toBeNull();
  });

  it('passes and names the guidance and who gave it', () => {
    const c = checkInstallGuidance({
      cwd: mkProject({}),
      integrations: [{name: '@acme/a', installGuidance: 'Add {packages}, then relock'}],
    });
    expect(c).toMatchObject({id: 'install-guidance', status: 'pass'});
    expect(c.message).toContain('@acme/a');
    expect(c.message).toContain('Add {packages}, then relock');
  });

  it('warns when integrations give different guidance', () => {
    const c = checkInstallGuidance({
      cwd: mkProject({}),
      integrations: [
        {name: '@acme/a', installGuidance: 'Add {packages}, then relock'},
        {name: '@acme/b', installGuidance: 'Ask the platform team'},
      ],
    });
    expect(c).toMatchObject({id: 'install-guidance', status: 'warn'});
    expect(c.message).toContain('@acme/a (`Add {packages}, then relock`)');
    expect(c.fix).toContain('installGuidance');
  });
});

describe('checkCliCommand', () => {
  it('is informational when no integration declares a command', () => {
    const dir = mkProject({'pnpm-lock.yaml': ''});
    const c = checkCliCommand({cwd: dir, integrations: [{name: '@acme/a'}]});
    expect(c).toMatchObject({id: 'cli-command', status: 'info'});
  });

  it('passes and names the command and who declared it', () => {
    const c = checkCliCommand({
      cwd: mkProject({}),
      integrations: [{name: '@acme/a', cliCommand: 'acme astryx'}],
    });
    expect(c).toMatchObject({id: 'cli-command', status: 'pass'});
    expect(c.message).toContain('`acme astryx`');
    expect(c.message).toContain('@acme/a');
  });

  it('warns when integrations declare different commands', () => {
    const dir = mkProject({'pnpm-lock.yaml': ''});
    const c = checkCliCommand({
      cwd: dir,
      integrations: [
        {name: '@acme/a', cliCommand: 'acme astryx'},
        {name: '@acme/b', cliCommand: 'other astryx'},
      ],
    });
    expect(c).toMatchObject({id: 'cli-command', status: 'warn'});
    expect(c.message).toContain('@acme/a (`acme astryx`)');
    expect(c.message).toContain('@acme/b (`other astryx`)');
    expect(c.message).toContain('pnpm dlx @astryxdesign/cli');
    expect(c.fix).toContain('cliCommand');
  });
});

describe('checkPackageManager', () => {
  it('is informational when one lockfile answers', () => {
    const dir = mkProject({'pnpm-lock.yaml': ''});
    const c = checkPackageManager({cwd: dir});
    expect(c).toMatchObject({id: 'package-manager', status: 'info'});
    expect(c.message).toContain('pnpm');
  });

  it('fails when several lockfiles tie and nothing project-owned breaks it', () => {
    // Without this the CLI answers from array order, and every command it
    // prints — including the agent-docs invocation line — names a package
    // manager the project may not use at all. Silence is the bug; say it.
    const dir = mkProject({'pnpm-lock.yaml': '', 'yarn.lock': ''});
    const c = checkPackageManager({cwd: dir});
    expect(c.status).toBe('fail');
    expect(c.message).toContain('yarn');
    expect(c.message).toContain('pnpm');
    expect(c.fix).toContain('packageManager');
  });

  it('is informational when the declaration and the lockfile agree', () => {
    const dir = mkProject({
      'pnpm-lock.yaml': '',
      'package.json': JSON.stringify({packageManager: 'pnpm@11.10.0'}),
    });
    const c = checkPackageManager({cwd: dir});
    expect(c.status).toBe('info');
    expect(c.message).toContain('pnpm');
    expect(c.fix).toBeUndefined();
  });

  it('warns when a lockfile contradicts the declared packageManager', () => {
    // The regression: a stray yarn.lock used to OUTRANK the declaration, and
    // doctor then reported the project as healthy while every command the CLI
    // printed named the wrong package manager. The declaration now decides, and
    // the contradiction is reported instead of hidden.
    const dir = mkProject({
      'yarn.lock': '',
      'package.json': JSON.stringify({packageManager: 'pnpm@11.10.0'}),
    });
    const c = checkPackageManager({cwd: dir});
    expect(c.status).toBe('warn');
    expect(c.message).toContain('yarn.lock');
    expect(c.message).toContain('pnpm');
    expect(c.fix).toContain('yarn.lock');
  });

  it('still warns when the declaration resolved a multi-lockfile tie', () => {
    const dir = mkProject({
      'pnpm-lock.yaml': '',
      'yarn.lock': '',
      'package.json': JSON.stringify({packageManager: 'pnpm@11.10.0'}),
    });
    const c = checkPackageManager({cwd: dir});
    expect(c.status).toBe('warn');
    expect(c.message).toContain('yarn.lock');
  });
});

describe('checkProviderIdentity', () => {
  /** @param {object} [fields] */
  const loaded = (fields = {}) => ({
    name: '@acme/widgets',
    providerId: '@acme/widgets',
    version: '1.0.0',
    __spec: '@acme/widgets',
    __packageDir: '/abs/node_modules/@acme/widgets',
    __manifestFile: '/abs/node_modules/@acme/widgets/astryx.integration.mjs',
    ...fields,
  });

  it('skips when the project could not be read', () => {
    expect(checkProviderIdentity({integrations: null}).status).toBe('info');
  });

  it('reports none when nothing is loaded', () => {
    const c = checkProviderIdentity({integrations: []});
    expect(c.status).toBe('info');
    expect(c.message).toContain('None');
  });

  it('passes when each loaded integration has its own provider ID', () => {
    const c = checkProviderIdentity({
      integrations: [
        loaded(),
        loaded({
          name: '@acme/charts',
          providerId: '@acme/charts',
          __spec: '@acme/charts',
        }),
      ],
    });
    expect(c.status).toBe('pass');
    expect(c.message).toContain('2 loaded integrations');
  });

  it('warns and names both packages when a later claimant is set aside', () => {
    const message =
      '@acme/renamed@2.0.0 and @acme/widgets@1.0.0 both claim provider ID ' +
      '"@acme/widgets". @acme/widgets@1.0.0 loads first and is used; ' +
      '@acme/renamed@2.0.0 contributes nothing until one package changes ' +
      'its providerId.';
    const c = checkProviderIdentity({
      integrations: [
        loaded(),
        loaded({
          name: '@acme/renamed',
          version: '2.0.0',
          __spec: '@acme/renamed',
          __providerConflict: {
            providerId: '@acme/widgets',
            claimedBy: '@acme/widgets',
            message,
          },
        }),
      ],
    });
    expect(c.status).toBe('warn');
    expect(c.message).toBe(message);
    expect(c.fix).toBe(
      'Give each integration its own `providerId` in astryx.integration.*. ' +
        "A renamed package may keep its predecessor's ID only when the " +
        'predecessor is no longer installed.',
    );
  });

  it('names both fixes when only some conflicts are declared by both', () => {
    /** @param {string} name @param {boolean} bothDeclare */
    const conflict = (name, bothDeclare) =>
      loaded({
        name,
        __spec: name,
        __providerConflict: {
          providerId: '@acme/widgets',
          claimedBy: '@acme/widgets',
          message: `${name} message.`,
          ...(bothDeclare ? {bothDeclare: true} : {}),
        },
      });
    const c = checkProviderIdentity({
      integrations: [
        loaded(),
        conflict('@acme/widgets-legacy', true),
        conflict('@acme/renamed', false),
      ],
    });
    expect(c.status).toBe('warn');
    expect(c.message).toBe(
      '@acme/widgets-legacy message. @acme/renamed message.',
    );
    expect(c.fix).toBe(
      'Where both manifests declare the ID: Both manifests declare the same ' +
        '`providerId`. If they are one integration installed under two ' +
        'names, keep one of the two dependencies; if they are different ' +
        'integrations, give each its own `providerId` in ' +
        'astryx.integration.*. For the other conflicts: Give each ' +
        'integration its own `providerId` in astryx.integration.*. A ' +
        "renamed package may keep its predecessor's ID only when the " +
        'predecessor is no longer installed.',
    );
  });

  it('offers keeping one dependency when both manifests declare the ID', () => {
    const message =
      '@acme/widgets-legacy@1.0.0 and @acme/widgets@1.0.0 both claim ' +
      'provider ID "@acme/widgets". @acme/widgets@1.0.0 loads first and is ' +
      'used; @acme/widgets-legacy@1.0.0 contributes nothing. Both manifests ' +
      'declare this provider ID. If they are one integration installed ' +
      'under two names, keep one of the two dependencies; otherwise one ' +
      'package must change its providerId.';
    const c = checkProviderIdentity({
      integrations: [
        loaded(),
        loaded({
          name: '@acme/widgets-legacy',
          __spec: '@acme/widgets-legacy',
          __providerConflict: {
            providerId: '@acme/widgets',
            claimedBy: '@acme/widgets',
            message,
            bothDeclare: true,
          },
        }),
      ],
    });
    expect(c.status).toBe('warn');
    expect(c.message).toBe(message);
    expect(c.fix).toBe(
      'Both manifests declare the same `providerId`. If they are one ' +
        'integration installed under two names, keep one of the two ' +
        'dependencies; if they are different integrations, give each its ' +
        'own `providerId` in astryx.integration.*.',
    );
  });

  it('is part of the report doctor returns', async () => {
    const r = await doctor({cwd});
    expect(r.data.checks.map(check => check.id)).toContain(
      'provider-identity',
    );
  }, SLOW);
});

describe('checkImplicitIntegrations', () => {
  /** @param {object} [fields] */
  const autolinked = (fields = {}) => ({
    name: '@acme/widgets',
    version: '1.0.0',
    components: '/abs/components',
    __spec: '@acme/widgets',
    __autolinked: true,
    __dependencyField: 'dependencies',
    ...fields,
  });

  it('skips when the project could not be read', () => {
    const c = checkImplicitIntegrations({integrations: null});
    expect(c.status).toBe('info');
    expect(c.message).toContain('Skipped');
  });

  it('reports none when nothing is installed', () => {
    const c = checkImplicitIntegrations({integrations: []});
    expect(c.status).toBe('info');
    expect(c.message).toContain('no installed dependency');
    expect(c.fix).toBeUndefined();
  });

  it('reports none when every loaded integration is configured', () => {
    const c = checkImplicitIntegrations({
      integrations: [autolinked({__autolinked: false})],
    });
    expect(c.status).toBe('info');
    expect(c.message).toContain('named in astryx.config');
  });

  // A package with no astryx.config that loads its own manifest: there is no
  // config file, so the message must not say anything is named in one.
  it("names the package's own manifest instead of a config that does not exist", () => {
    const c = checkImplicitIntegrations({
      integrations: [autolinked({__autolinked: false, __local: true, name: '@acme/kit'})],
    });
    expect(c.status).toBe('info');
    expect(c.message).toBe(
      "None — the only loaded integration is this package's own manifest (@acme/kit).",
    );
    expect(c.message).not.toContain('astryx.config');
  });

  // An own manifest that failed to load keeps a `__local` record carrying
  // `__loadError`; it loaded nothing, so it is never named as loaded.
  it("does not name the package's own manifest as loaded when it failed to load", () => {
    const failed = autolinked({
      __autolinked: false,
      __local: true,
      name: '@acme/kit',
      __loadError: 'astryx.integration.mjs threw: boom',
    });
    const alone = checkImplicitIntegrations({integrations: [failed]});
    expect(alone.status).toBe('info');
    expect(alone.message).toBe('None loaded.');
    const beside = checkImplicitIntegrations({
      integrations: [autolinked({__autolinked: false}), failed],
    });
    expect(beside.message).toBe('None — every loaded integration is named in astryx.config.');
  });

  it('names both when configured integrations load beside the own manifest', () => {
    const c = checkImplicitIntegrations({
      integrations: [
        autolinked({__autolinked: false}),
        autolinked({__autolinked: false, __local: true, name: '@acme/kit'}),
      ],
    });
    expect(c.message).toBe(
      "None — every loaded integration is named in astryx.config or is this package's own manifest (@acme/kit).",
    );
  });

  it('names the package, the field, and what it contributes', () => {
    // Roots count only when they exist, so this one gives them real folders.
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-implicit-'));
    try {
      const dir = name => {
        fs.mkdirSync(path.join(root, name));
        return path.join(root, name);
      };
      const c = checkImplicitIntegrations({
        integrations: [
          autolinked({
            components: dir('components'),
            templates: dir('templates'),
            themes: dir('themes'),
          }),
        ],
      });
      expect(c.message).toContain('@acme/widgets@1.0.0');
      expect(c.message).toContain('from dependencies');
      expect(c.message).toContain(
        'contributing components, templates, themes',
      );
      expect(c.message).not.toContain('missing on disk');
    } finally {
      fs.rmSync(root, {recursive: true, force: true});
    }
  });

  it('names the declared key too when an npm alias makes them differ', () => {
    const c = checkImplicitIntegrations({
      integrations: [
        autolinked({
          name: '@acme/ui',
          version: '0.1.22',
          __spec: '@acme/legacy-ui',
        }),
      ],
    });
    expect(c.message).toContain('@acme/ui@0.1.22');
    expect(c.message).toContain('declared as "@acme/legacy-ui"');
  });

  it('marks the dependency load-bearing for an unused-dependency check', () => {
    const c = checkImplicitIntegrations({integrations: [autolinked()]});
    expect(c.fix).toContain('unused-dependency check');
    expect(c.fix).toContain('astryx.config');
  });

  it('is always informational, so the CI gate stays green', () => {
    for (const integrations of [
      null,
      [],
      [autolinked()],
      [autolinked({components: undefined})],
      [autolinked({__autolinked: false})],
    ]) {
      expect(checkImplicitIntegrations({integrations}).status).toBe('info');
    }
  });

  it('is part of the report doctor returns', async () => {
    const r = await doctor({cwd});
    expect(r.data.checks.map(c => c.id)).toContain('implicit-integrations');
  }, SLOW);
});

describe('checkDocsProgressiveDisclosure', () => {
  it('passes when every topic index and section fits one read', async () => {
    const c = await checkDocsProgressiveDisclosure({
      docsCatalog: DocsCatalog.fromBuiltins(),
      docsCatalogIssues: [],
    });
    expect(c).toMatchObject({id: 'docs-progressive-disclosure', status: 'pass'});
    expect(c.message).toMatch(/^\d+ topics: /);
  }, SLOW);

  it('warns on an invalid doc an integration contributed', async () => {
    const c = await checkDocsProgressiveDisclosure({
      docsCatalogIssues: [
        {
          package: '@acme/widgets',
          code: 'invalid_doc',
          severity: 'error',
          message: 'bad.doc.mjs exports no doc',
        },
      ],
    });
    expect(c.status).toBe('warn');
    expect(c.message).toBe('@acme/widgets: bad.doc.mjs exports no doc');
  });

  it('warns when the docs catalog cannot be built', async () => {
    const c = await checkDocsProgressiveDisclosure({docsCatalogError: 'boom'});
    expect(c.status).toBe('warn');
    expect(c.message).toContain('boom');
  });

  it('names a section over the budget and a topic that fails to load', async () => {
    const dir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-docs-'));
    tmpDirs.push(dir);
    const huge = {
      name: 'huge',
      title: 'Huge',
      description: 'Too big for one read.',
      sections: [
        {title: 'Small', content: [{type: 'prose', text: 'Fits.'}]},
        {title: 'Everything', content: [{type: 'prose', text: 'x'.repeat(40 * 1024)}]},
      ],
    };
    fs.writeFileSync(
      path.join(dir, 'huge.doc.mjs'),
      `export const docs = ${JSON.stringify(huge)};\n`,
    );
    fs.writeFileSync(path.join(dir, 'broken.doc.mjs'), 'export const docs = {;\n');
    const c = await checkDocsProgressiveDisclosure({
      docsCatalog: DocsCatalog.fromBuiltins({
        huge: path.join(dir, 'huge.doc.mjs'),
        broken: path.join(dir, 'broken.doc.mjs'),
      }),
      docsCatalogIssues: [],
    });
    expect(c.status).toBe('warn');
    expect(c.message).toMatch(/^2 problems: /);
    expect(c.message).toContain('huge everything: 41 KB, over the 32 KB one read may return');
    expect(c.message).toContain('broken: ');
    expect(c.message).not.toContain('huge small');
  });
});

describe('checkAuthoringDocs', () => {
  it('passes when every authoring self-doc is reachable and fits one read', async () => {
    const c = await checkAuthoringDocs();
    expect(c).toMatchObject({id: 'authoring-docs', status: 'pass'});
    expect(c.message).toContain(formatCliCommand('docs authoring/field-reference'));
  }, SLOW);
});

describe('checkCliDocs', () => {
  const CLI_DOCS_FIX =
    'Set `namespace` on each CLI doc to the one that reads it: cli/commands for a command, cli/api for an API function or the output schema, error codes, and response types, and authoring for a file an author writes (and list it in AUTHORING_SELF_DOCS).';

  /** A doc tree under the working directory, as the CLI root. */
  function writeRoot(/** @type {Record<string, any>} */ docsByPath) {
    const root = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-cli-docs-'));
    tmpDirs.push(root);
    for (const [rel, doc] of Object.entries(docsByPath)) {
      const file = path.join(root, rel);
      fs.mkdirSync(path.dirname(file), {recursive: true});
      fs.writeFileSync(file, `export const doc = ${JSON.stringify(doc)};\n`);
    }
    return root;
  }

  it(
    'passes on this repo, counting where each CLI doc is read',
    async () => {
      const audit = await auditCliSelfDocs();
      expect(await checkCliDocs()).toEqual({
        id: 'cli-docs',
        label: 'CLI docs',
        status: 'pass',
        // Experimental docs are checked but not counted (spec:AST-017 FR27).
        message: `All ${audit.docs - audit.experimental.docs} CLI docs are readable: ${audit.tree - audit.experimental.tree} in the \`${formatCliCommand('docs cli')}\` tree and ${audit.authoring - audit.experimental.authoring} in \`${formatCliCommand('docs authoring/field-reference')}\`.`,
      });
    },
    SLOW,
  );

  it(
    'fails on a doc with no namespace and one no topic reads, and names the fix',
    async () => {
      const root = writeRoot({
        'api/alpha/alpha.doc.mjs': {
          type: 'function',
          kind: 'api',
          name: 'alpha',
          displayName: 'alpha()',
          summary: 'The alpha function.',
          params: [],
          returns: [{type: 'alpha', description: 'The alpha.'}],
        },
        'clients/cli/commands/beta.doc.mjs': {
          type: 'command',
          name: 'beta',
          displayName: 'astryx beta',
          namespace: 'cli',
          summary: 'Do beta',
        },
      });
      expect(
        await checkCliDocs(undefined, {root, authoringSources: []}),
      ).toEqual({
        id: 'cli-docs',
        label: 'CLI docs',
        status: 'fail',
        message:
          `2 problems: api/alpha/alpha.doc.mjs has no namespace, so no \`${formatCliCommand('docs')}\` topic reads it; clients/cli/commands/beta.doc.mjs has namespace "cli", which no \`${formatCliCommand('docs')}\` topic reads`,
        fix: CLI_DOCS_FIX,
      });
    },
    SLOW,
  );
});

describe('checkDocsTree', () => {
  it(
    'passes on this repo: every CLI doc in a cli group has one route',
    async () => {
      const {loadDocsTree} = await import(
        '../../foundation/doc-compiler/tree.mjs'
      );
      const tree = await loadDocsTree({fresh: true});
      const nodes = [...tree.nodes.values()];
      const namespaces = nodes.filter(node => node.kind === 'namespace').length;
      expect(await checkDocsTree()).toEqual({
        id: 'docs-tree',
        label: 'Docs tree',
        status: 'pass',
        message: expect.stringMatching(
          /^The docs tree has \d+ docs in \d+ sections \(\d+ at the top\), each at one route\.$/,
        ),
      });
    },
    SLOW,
  );

  it('fails on a tree with a broken placement, and names the fix', async () => {
    const {buildDocsTree} = await import(
      '../../foundation/doc-compiler/tree.mjs'
    );
    const tree = buildDocsTree({
      namespaces: [
        {
          provider: '@acme/kit',
          providerId: '@acme/kit',
          source: '@acme/kit/tree/guides.doc.mjs',
          doc: {
            type: 'namespace',
            name: 'guides',
            title: 'Guides',
            summary: 'Every guide.',
            slots: {all: {title: 'All', accepts: {kinds: ['generic']}}},
          },
        },
      ],
      docs: [
        {
          provider: '@acme/kit',
          providerId: '@acme/kit',
          source: '@acme/kit/tree/setup.doc.mjs',
          kind: 'generic',
          name: 'setup',
          title: 'Setup',
          summary: 'Set it up.',
          group: null,
          placement: {parent: 'namespace:guidez'},
        },
      ],
    });
    const c = await checkDocsTree(undefined, {tree});
    // New findings warn (0.6 compatibility): a broken tree is named, not fatal.
    expect(c).toMatchObject({id: 'docs-tree', status: 'warn'});
    expect(c.message).toContain(
      '@acme/kit/tree/setup.doc.mjs: placement.parent "namespace:guidez" names no namespace; @acme/kit declares "guides".',
    );
    expect(c.fix).toMatch(/a placement names a namespace of its own package/);
  });
});

describe('checkAuthoringDocs against the public authoring surface', () => {
  const NAMESPACE = 'doctypes/namespace/namespace.doc.mjs';
  const NAMESPACE_TYPES =
    `NamespaceDoc, NamespaceProviderScope, NamespaceSlotAcceptance, NamespaceSlot, NamespaceAdoptionSource, NamespaceAdoptionRule from doctypes/namespace/type.ts have no doc in \`${formatCliCommand('docs authoring/field-reference')}\``;
  const SURFACE_FIX =
    'Put a self-doc beside each module whose types @astryxdesign/cli/authoring exports and list it in AUTHORING_SELF_DOCS; export what each listed self-doc documents, or remove that self-doc.';

  /** A copy of this repo's authoring tree, to break one piece of at a time. */
  function copyAuthoring() {
    const root = fs.mkdtempSync(
      path.join(REPO_ROOT, '.astryx-doctor-authoring-'),
    );
    tmpDirs.push(root);
    fs.cpSync(AUTHORING_ROOT, root, {
      recursive: true,
      filter: src => !src.endsWith('.test.mjs'),
    });
    return root;
  }

  /** @param {string} source */
  const without = source => AUTHORING_SELF_DOCS.filter(s => s !== source);

  /** @param {string} text */
  const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  it(
    'passes on this repo and prints exactly what it printed before',
    async () => {
      expect(await checkAuthoringDocs()).toEqual({
        id: 'authoring-docs',
        label: 'Authoring docs',
        status: 'pass',
        // The three experimental icon-set schemas are checked but not
        // counted (spec:AST-017 FR27).
        message: `All ${AUTHORING_SELF_DOCS.length - 3} authoring schemas are readable in \`${formatCliCommand('docs authoring/field-reference')}\`.`,
      });
    },
    SLOW,
  );

  it(
    'passes on an unchanged copy of the tree, and writes nothing to it',
    async () => {
      const root = copyAuthoring();
      const before = snapshot(root);
      expect(await checkAuthoringDocs(undefined, {root})).toMatchObject({
        status: 'pass',
      });
      expect(snapshot(root)).toEqual(before);
    },
    SLOW,
  );

  it(
    'fails when the NamespaceDoc self-doc is left out of AUTHORING_SELF_DOCS',
    async () => {
      const root = copyAuthoring();
      const c = await checkAuthoringDocs(undefined, {
        root,
        sources: without(NAMESPACE),
      });
      expect(c.status).toBe('fail');
      expect(c.message).toBe(
        `2 problems: ${NAMESPACE} is not in \`${formatCliCommand('docs authoring/field-reference')}\`; ${NAMESPACE_TYPES}: ${NAMESPACE} is not listed in AUTHORING_SELF_DOCS`,
      );
    },
    SLOW,
  );

  it(
    "fails when the topic's index no longer exposes the NamespaceDoc section",
    async () => {
      const index = await docs('authoring/field-reference', undefined, {index: true});
      const topicKeys = new Set(
        index.data.sections
          .map((/** @type {any} */ s) => s.id)
          .filter((/** @type {string} */ id) => id !== 'namespace-doc'),
      );
      const c = await checkAuthoringDocs(undefined, {topicKeys});
      expect(c).toMatchObject({
        status: 'fail',
        message: `${NAMESPACE_TYPES}: ${NAMESPACE} renders section "namespace-doc", which the topic's index does not list`,
        fix: SURFACE_FIX,
      });
    },
    SLOW,
  );

  it(
    'fails when @astryxdesign/cli/authoring stops exporting NamespaceDoc',
    async () => {
      const root = copyAuthoring();
      const index = path.join(root, 'index.d.ts');
      const before = fs.readFileSync(index, 'utf8');
      const after = before.replace(
        /^export type \{NamespaceDoc\} from .*\n/m,
        '',
      );
      expect(after).not.toBe(before);
      fs.writeFileSync(index, after);
      expect(await checkAuthoringDocs(undefined, {root})).toMatchObject({
        status: 'fail',
        message: `${NAMESPACE} documents NamespaceDoc, which @astryxdesign/cli/authoring does not export`,
        fix: SURFACE_FIX,
      });
    },
    SLOW,
  );

  it.each([
    [
      'the graph-fields doc',
      'doctypes/base/graph-fields.doc.mjs',
      'doctypes/base/type.ts',
      [
        'AuthoredDocKind',
        'DocAudience',
        'DocPlacement',
        'AuthoredDocGraphFields',
      ],
    ],
    [
      'the identity doc',
      'identity/identity.doc.mjs',
      'identity/type.ts',
      [
        'ProviderId',
        'ArtifactId',
        'DocId',
        'ProviderInstance',
        'AuthoredDocEntry',
      ],
    ],
    [
      'the semantic-block doc',
      'doctypes/reference/reference.doc.mjs',
      'doctypes/reference/type.ts',
      [
        'WorkflowStep',
        'WorkflowDocBlock',
        'CollectionDocBlock',
        'ReferenceDocBlock',
      ],
    ],
  ])(
    'fails when %s is removed, which the self-doc audit alone passes',
    async (_what, source, module, names) => {
      const root = copyAuthoring();
      fs.rmSync(path.join(root, source));
      const sources = without(source);
      expect(await auditAuthoringSelfDocs({root, sources})).toEqual({
        sections: sources.length - 3,
        experimental: 3,
        unreachable: [],
        failed: [],
        oversized: [],
      });
      const c = await checkAuthoringDocs(undefined, {root, sources});
      expect(c.status).toBe('fail');
      expect(c.fix).toBe(SURFACE_FIX);
      expect(c.message).toMatch(
        new RegExp(
          `^[A-Za-z, ]+ from ${escape(module)} have no doc in \`${escape(formatCliCommand('docs authoring/field-reference'))}\`: no self-doc sits beside ${escape(module)}$`,
        ),
      );
      for (const name of names) {
        expect(c.message).toMatch(new RegExp(`(^|, )${name}(,| from)`));
      }
    },
    SLOW,
  );

  it(
    'keeps the message and fix of a failure only the self-doc audit reports',
    async () => {
      const root = copyAuthoring();
      fs.writeFileSync(
        path.join(root, 'identity', 'broken.doc.mjs'),
        'export const doc = {;\n',
      );
      const c = await checkAuthoringDocs(undefined, {
        root,
        sources: [...AUTHORING_SELF_DOCS, 'identity/broken.doc.mjs'],
      });
      expect(c.status).toBe('fail');
      expect(c.message).toMatch(/^identity\/broken\.doc\.mjs failed to load: /);
      expect(c.fix).toBe(
        'List every authoring self-doc in AUTHORING_SELF_DOCS, fix the one that fails to load, and split a section that is too large.',
      );
    },
    SLOW,
  );

  it(
    'reports a topic it cannot read rather than skipping the comparison',
    async () => {
      const spy = vi
        .spyOn(DocsCatalog, 'fromBuiltins')
        .mockImplementationOnce(() => {
          throw new Error('no built-in docs');
        });
      try {
        expect(await checkAuthoringDocs()).toMatchObject({
          status: 'fail',
          message:
            `\`${formatCliCommand('docs authoring/field-reference')}\` could not be read: no built-in docs`,
          fix: SURFACE_FIX,
        });
      } finally {
        spy.mockRestore();
      }
    },
    SLOW,
  );

  it(
    'fails rather than passes when the surface exports no types at all',
    async () => {
      const root = copyAuthoring();
      fs.writeFileSync(
        path.join(root, 'index.d.ts'),
        "export {parseDoc} from './doctypes/parse.mjs';\n",
      );
      const c = await checkAuthoringDocs(undefined, {root});
      expect(c.status).toBe('fail');
      expect(c.message).toContain(
        `@astryxdesign/cli/authoring exports no types, so nothing was compared with \`${formatCliCommand('docs authoring/field-reference')}\``,
      );
    },
    SLOW,
  );
});

/**
 * Every file under `root` with its contents.
 * @param {string} root
 * @returns {Record<string, string>}
 */
function snapshot(root) {
  /** @type {Record<string, string>} */
  const out = {};
  /** @param {string} dir */
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else out[path.relative(root, full)] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(root);
  return out;
}

describe('doctor docs checks', () => {
  it('runs both docs checks and they pass on the repo', async () => {
    const r = await doctor({cwd});
    const byId = Object.fromEntries(r.data.checks.map(c => [c.id, c.status]));
    expect(byId['authoring-docs']).toBe('pass');
    expect(byId['docs-progressive-disclosure']).toBe('pass');
  }, SLOW);
});

describe('checkDocsProgressiveDisclosure languages', () => {
  it('checks every overlay a topic ships, not only English', async () => {
    const dir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-lang-'));
    tmpDirs.push(dir);
    const deploying = {
      name: 'deploying',
      title: 'Deploying',
      description: 'Ship it.',
      sections: [{title: 'Overview', content: [{type: 'prose', text: 'Push the button.'}]}],
    };
    fs.writeFileSync(
      path.join(dir, 'deploying.doc.mjs'),
      `export const docs = ${JSON.stringify(deploying)};\n`,
    );
    fs.writeFileSync(
      path.join(dir, 'deploying.doc.zh.mjs'),
      "throw new Error('zh overlay broken');\n",
    );
    fs.writeFileSync(
      path.join(dir, 'deploying.doc.dense.mjs'),
      `export const docsDense = ${JSON.stringify({
        sections: [
          {
            section: 'Overview',
            title: 'Overview',
            content: [{type: 'prose', text: 'x'.repeat(40 * 1024)}],
          },
        ],
      })};\n`,
    );
    const c = await checkDocsProgressiveDisclosure({
      docsCatalog: DocsCatalog.fromBuiltins({deploying: path.join(dir, 'deploying.doc.mjs')}),
      docsCatalogIssues: [],
    });
    expect(c.status).toBe('warn');
    expect(c.message).toContain('deploying [zh]: zh overlay broken');
    expect(c.message).toContain('deploying [dense] overview: 41 KB');
    expect(c.message).not.toMatch(/deploying overview:/);
  });
});

describe('doctor says what it could not check', () => {
  const CORE = {
    'node_modules/@astryxdesign/core/package.json': JSON.stringify({
      name: '@astryxdesign/core',
      version: '0.6.3',
    }),
  };

  /** Installed dependency whose manifest declares roots that do not exist. */
  const dangling = {
    'node_modules/@acme/dangling/package.json': JSON.stringify({
      name: '@acme/dangling',
      version: '2.0.0',
    }),
    'node_modules/@acme/dangling/astryx.integration.mjs':
      "export default {providerId: 'acme-dangling', components: './components', templates: './templates', docs: './docs'};\n",
  };

  /** Installed dependency whose manifest cannot be parsed at all. */
  const broken = {
    'node_modules/@acme/broken/package.json': JSON.stringify({
      name: '@acme/broken',
      version: '1.0.0',
    }),
    'node_modules/@acme/broken/astryx.integration.mjs':
      'export default {  this is not valid javascript ((\n',
  };

  /** @param {Record<string, string>} extra @param {string[]} deps */
  const project = (extra, deps) =>
    mkProject({
      'package.json': JSON.stringify({
        name: 'consumer',
        version: '1.0.0',
        dependencies: Object.fromEntries(
          ['@astryxdesign/core', ...deps].map(d => [d, '1.0.0']),
        ),
      }),
      ...CORE,
      ...extra,
    });

  // An unparseable manifest is kept out of the loaded set on purpose, and
  // doctor used to report that no installed dependency ships a manifest.
  it('names an installed dependency whose manifest cannot be loaded', async () => {
    const report = (await doctor({cwd: project(broken, ['@acme/broken'])})).data;
    const check = report.checks.find(c => c.id === 'implicit-integrations');

    expect(check.status).toBe('info');
    expect(check.message).toContain('@acme/broken');
    expect(check.message).toContain('could not be loaded');
    expect(check.message).not.toContain('no installed dependency ships');
    expect(report.summary.fail).toBe(0);
  }, SLOW);

  it('does not claim contributions from roots that are missing on disk', async () => {
    const report = (await doctor({cwd: project(dangling, ['@acme/dangling'])}))
      .data;
    const implicit = report.checks.find(c => c.id === 'implicit-integrations');
    const issues = report.checks.find(c => c.id === 'integration-issues');

    expect(implicit.message).toContain('contributing nothing');
    expect(implicit.message).toContain('missing on disk');
    expect(implicit.message).not.toContain('contributing components');
    expect(issues.status).toBe('warn');
    expect(issues.message).toContain('@acme/dangling');
  }, SLOW);

  it('still says no dependency ships a manifest when none does', async () => {
    const report = (await doctor({cwd: project({}, [])})).data;
    const check = report.checks.find(c => c.id === 'implicit-integrations');

    expect(check.message).toBe(
      'None — no installed dependency ships an astryx.integration.* manifest.',
    );
  }, SLOW);

  it('says how many integrations could not be read, rather than counting silently', () => {
    /** @type {any} */
    const ctx = {
      cwd: '/x',
      nodeVersion: process.versions.node,
      coreDir: null,
      configPath: null,
      configTheme: null,
      integrations: [
        {name: '@acme/ok', __spec: '@acme/ok', providerId: 'ok'},
        {name: '@acme/bad', __spec: '@acme/bad', __loadError: 'boom'},
      ],
    };
    const check = checkProviderIdentity(ctx);

    expect(check.message).toContain('1 loaded integration has its own provider ID.');
    expect(check.message).toContain('could not be read');
  });
});

describe('doctor says why it skipped and what it checked', () => {
  const CORE_STUB = {
    'node_modules/@astryxdesign/core/package.json': JSON.stringify({
      name: '@astryxdesign/core',
      version: '0.6.3',
    }),
  };

  /** A project under the working directory, so its config can be imported. */
  function cwdProject(files) {
    const dir = fs.mkdtempSync(
      path.join(REPO_ROOT, '.astryx-doctor-shape-'),
    );
    tmpDirs.push(dir);
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), {recursive: true});
      fs.writeFileSync(abs, content);
    }
    return dir;
  }

  it(
    'fails, and quotes the reason, when the CLI cannot load the project from a config that imports',
    async () => {
      const dir = cwdProject({
        'package.json': '{"name":"app"}',
        ...CORE_STUB,
        'astryx.config.mjs': "export default { integrations: 'oops' };\n",
      });
      const {checks, summary} = (await doctor({cwd: dir})).data;
      const by = Object.fromEntries(checks.map(c => [c.id, c]));
      expect(by.config.status).toBe('fail');
      expect(by.config.message).toMatch(
        /^astryx\.config\.mjs loads, but the CLI could not load the project from it: .*integrations/,
      );
      expect(by.config.fix).toContain(' docs authoring config`');
      for (const id of ['implicit-integrations', 'provider-identity']) {
        expect(by[id].message).toMatch(
          /^Skipped — the project configuration could not be read: .*integrations/,
        );
      }
      expect(by['integration-issues'].message).toMatch(
        /^Skipped — the project integration graph could not be loaded: .*integrations/,
      );
      // The config check is the one failure; the skipped checks stay info.
      expect(summary.fail).toBe(1);
    },
    SLOW,
  );

  it(
    'passes the config check when the CLI loads the project from it',
    async () => {
      const dir = cwdProject({
        'package.json': '{"name":"app"}',
        ...CORE_STUB,
        'astryx.config.mjs': 'export default { integrations: [] };\n',
      });
      const by = Object.fromEntries(
        (await doctor({cwd: dir})).data.checks.map(c => [c.id, c]),
      );
      expect(by.config.status).toBe('pass');
      expect(by['implicit-integrations'].message).not.toContain('Skipped');
    },
    SLOW,
  );

  it('says there is nothing to check when no integration is loaded', () => {
    expect(
      checkIntegrationIssues({integrationIssues: [], integrations: []}),
    ).toEqual({
      id: 'integration-issues',
      label: 'Integration contributions',
      status: 'info',
      message:
        'No integration is loaded, so there are no integration contributions to check.',
    });
  });

  it('names what it checked when every loaded integration is clean', () => {
    expect(
      checkIntegrationIssues({
        integrationIssues: [],
        integrations: [{name: '@acme/widgets'}],
      }),
    ).toMatchObject({
      status: 'pass',
      message:
        '1 loaded integration checked (@acme/widgets): contributions and cross-package relationships are valid.',
    });
  });

  it('bounds the names it lists', () => {
    const integrations = Array.from({length: 12}, (_, i) => ({
      name: `@acme/kit-${i}`,
    }));
    const c = checkIntegrationIssues({integrationIssues: [], integrations});
    expect(c.message).toMatch(
      /^12 loaded integrations checked \(.* and 2 more\): /,
    );
  });
});

describe('a configured integration that cannot load fails the gate', () => {
  const CORE_STUB = {
    'node_modules/@astryxdesign/core/package.json': JSON.stringify({
      name: '@astryxdesign/core',
      version: '0.6.3',
    }),
  };
  const WIDGETS = 'node_modules/@acme/widgets';
  /** @param {string} [manifest] */
  const widgets = (
    manifest = "export default {components: './components'};\n",
  ) => ({
    [`${WIDGETS}/package.json`]: JSON.stringify({
      name: '@acme/widgets',
      version: '1.0.0',
    }),
    [`${WIDGETS}/astryx.integration.mjs`]: manifest,
    [`${WIDGETS}/components/AcmeCard.doc.mjs`]:
      "export default {type: 'component', name: 'AcmeCard', displayName: 'AcmeCard', description: 'Fixture.', props: []};\n",
    [`${WIDGETS}/components/AcmeCard.tsx`]:
      'export default function AcmeCard() { return null; }\n',
  });
  const APP = {
    'package.json': '{"name":"app"}',
    ...CORE_STUB,
    'astryx.config.mjs': "export default { integrations: ['@acme/widgets'] };\n",
  };

  /**
   * Run doctor on a project under the working directory, in its folder `at`.
   * @param {Record<string, string>} files
   * @param {string} [at]
   */
  async function report(files, at = '.') {
    const dir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-gate-'));
    tmpDirs.push(dir);
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), {recursive: true});
      fs.writeFileSync(abs, content);
    }
    const {checks, summary} = (await doctor({cwd: path.join(dir, at)})).data;
    return {by: Object.fromEntries(checks.map(c => [c.id, c])), summary};
  }

  it.each([
    ['not installed', {}, /Could not find installed integration package "@acme\/widgets"/],
    [
      'installed without a manifest',
      {[`${WIDGETS}/package.json`]: JSON.stringify({name: '@acme/widgets', version: '1.0.0'})},
      /no conventional root manifest/,
    ],
    ['installed with a manifest that throws', widgets('export default {  not valid ((\n'), /Unexpected/],
  ])(
    'fails when a configured integration is %s, and names it',
    async (_shape, extra, reason) => {
      const {by, summary} = await report({...APP, ...extra});
      const check = by['configured-integrations'];
      expect(check.status).toBe('fail');
      expect(check.message).toMatch(
        /^1 of 1 integration named in astryx\.config could not be loaded, so it contributes nothing: @acme\/widgets \(/,
      );
      expect(check.message).toMatch(reason);
      expect(check.fix).toContain(' doctor integration validate <package>`');
      expect(summary.fail).toBe(1);
    },
    SLOW,
  );

  it(
    'passes in a workspace member whose configured integration is hoisted to the root',
    async () => {
      const {by} = await report(
        {
          'package.json': JSON.stringify({name: 'root', private: true, workspaces: ['apps/*']}),
          ...CORE_STUB,
          ...widgets(),
          'apps/web/package.json': '{"name":"web"}',
          'apps/web/astryx.config.mjs': "export default { integrations: ['@acme/widgets'] };\n",
        },
        'apps/web',
      );
      expect(by['configured-integrations'].status).toBe('pass');
      expect(by['configured-integrations'].message).toBe(
        '1 integration named in astryx.config loaded: @acme/widgets.',
      );
    },
    SLOW,
  );

  it(
    'counts the package being authored when its own config names it',
    async () => {
      const {by} = await report({
        ...CORE_STUB,
        'package.json': JSON.stringify({name: '@acme/widgets', version: '1.0.0'}),
        'astryx.integration.mjs': "export default {components: './components'};\n",
        'components/AcmeCard.doc.mjs':
          "export default {type: 'component', name: 'AcmeCard', displayName: 'AcmeCard', description: 'Fixture.', props: []};\n",
        'components/AcmeCard.tsx': 'export default function AcmeCard() { return null; }\n',
        'astryx.config.mjs': "export default { integrations: ['@acme/widgets'] };\n",
      });
      expect(by['configured-integrations'].status).toBe('pass');
      expect(by['configured-integrations'].message).toBe(
        '1 integration named in astryx.config loaded: @acme/widgets.',
      );
    },
    SLOW,
  );

  it(
    'fails when the package being authored is named by its own config and its manifest throws',
    async () => {
      const {by, summary} = await report({
        ...CORE_STUB,
        'package.json': JSON.stringify({name: '@acme/widgets', version: '1.0.0'}),
        'astryx.integration.mjs': 'export default {  not valid ((\n',
        'astryx.config.mjs': "export default { integrations: ['@acme/widgets'] };\n",
      });
      const check = by['configured-integrations'];
      expect(check.status).toBe('fail');
      expect(check.message).toMatch(
        /^1 of 1 integration named in astryx\.config could not be loaded, so it contributes nothing: @acme\/widgets \(/,
      );
      expect(summary.fail).toBe(1);
    },
    SLOW,
  );

  it(
    'fails when node_modules links the configured name back to the authored package and its manifest throws',
    async () => {
      const dir = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-gate-'));
      tmpDirs.push(dir);
      const files = {
        ...CORE_STUB,
        'package.json': JSON.stringify({name: '@acme/widgets', version: '1.0.0'}),
        'astryx.integration.mjs': 'export default {  not valid ((\n',
        'astryx.config.mjs': "export default { integrations: ['@acme/widgets'] };\n",
      };
      for (const [rel, content] of Object.entries(files)) {
        const abs = path.join(dir, rel);
        fs.mkdirSync(path.dirname(abs), {recursive: true});
        fs.writeFileSync(abs, content);
      }
      fs.mkdirSync(path.join(dir, 'node_modules/@acme'), {recursive: true});
      fs.symlinkSync(dir, path.join(dir, 'node_modules/@acme/widgets'), 'dir');
      const {checks, summary} = (await doctor({cwd: dir})).data;
      const by = Object.fromEntries(checks.map(c => [c.id, c]));
      expect(by['configured-integrations'].status).toBe('fail');
      expect(by['configured-integrations'].message).toMatch(
        /^1 of 1 integration named in astryx\.config could not be loaded/,
      );
      expect(summary.fail).toBe(1);
    },
    SLOW,
  );

  it(
    'fails for the self-linked authored package when the working directory is itself a symlink',
    async () => {
      const real = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-gate-'));
      tmpDirs.push(real);
      const linkParent = fs.mkdtempSync(path.join(REPO_ROOT, '.astryx-doctor-gate-'));
      tmpDirs.push(linkParent);
      const cwd = path.join(linkParent, 'link');
      fs.symlinkSync(real, cwd, 'dir');
      const files = {
        ...CORE_STUB,
        'package.json': JSON.stringify({name: '@acme/widgets', version: '1.0.0'}),
        'astryx.integration.mjs': 'export default {  not valid ((\n',
        'astryx.config.mjs': "export default { integrations: ['@acme/widgets'] };\n",
      };
      for (const [rel, content] of Object.entries(files)) {
        const abs = path.join(real, rel);
        fs.mkdirSync(path.dirname(abs), {recursive: true});
        fs.writeFileSync(abs, content);
      }
      fs.mkdirSync(path.join(real, 'node_modules/@acme'), {recursive: true});
      fs.symlinkSync(real, path.join(real, 'node_modules/@acme/widgets'), 'dir');
      const {checks, summary} = (await doctor({cwd})).data;
      const by = Object.fromEntries(checks.map(c => [c.id, c]));
      expect(by['configured-integrations'].status).toBe('fail');
      expect(summary.fail).toBe(1);
    },
    SLOW,
  );

  it(
    'still counts a configured package that was set aside for a provider conflict',
    async () => {
      const CHARTS = 'node_modules/@acme/charts';
      const {by} = await report({
        ...APP,
        'astryx.config.mjs':
          "export default { integrations: ['@acme/widgets', '@acme/charts'] };\n",
        ...widgets("export default {providerId: 'acme', components: './components'};\n"),
        [`${CHARTS}/package.json`]: JSON.stringify({name: '@acme/charts', version: '1.0.0'}),
        [`${CHARTS}/astryx.integration.mjs`]:
          "export default {providerId: 'acme', components: './components'};\n",
        [`${CHARTS}/components/AcmeChart.doc.mjs`]:
          "export default {type: 'component', name: 'AcmeChart', displayName: 'AcmeChart', description: 'Fixture.', props: []};\n",
        [`${CHARTS}/components/AcmeChart.tsx`]: 'export default function AcmeChart() { return null; }\n',
      });
      expect(by['configured-integrations'].status).toBe('pass');
      expect(by['configured-integrations'].message).toMatch(/^2 integrations named in astryx\.config loaded: /);
      expect(by['configured-integrations'].message).toContain('@acme/charts');
    },
    SLOW,
  );

  it(
    'passes, naming each one, when every configured integration loads',
    async () => {
      const {by, summary} = await report({...APP, ...widgets()});
      expect(by['configured-integrations']).toEqual({
        id: 'configured-integrations',
        label: 'Configured integrations',
        status: 'pass',
        message: '1 integration named in astryx.config loaded: @acme/widgets.',
      });
      expect(summary.fail).toBe(0);
    },
    SLOW,
  );

  it.each([
    [
      'an invalid component doc',
      {[`${WIDGETS}/components/AcmeCard.doc.mjs`]: 'export default {;\n'},
    ],
    [
      'a declared root missing on disk',
      {
        [`${WIDGETS}/astryx.integration.mjs`]:
          "export default {components: './components', templates: './templates'};\n",
      },
    ],
  ])(
    'keeps %s a warning, because the rest of the integration still loads (spec:AST-035 FR9)',
    async (_shape, extra) => {
      const {by, summary} = await report({...APP, ...widgets(), ...extra});
      expect(by['configured-integrations'].status).toBe('pass');
      expect(by['integration-issues'].status).toBe('warn');
      expect(summary.fail).toBe(0);
    },
    SLOW,
  );

  it(
    'leaves an autolinked dependency that cannot load informational',
    async () => {
      const {by, summary} = await report({
        'package.json': JSON.stringify({
          name: 'app',
          dependencies: {'@acme/widgets': '1.0.0'},
        }),
        ...CORE_STUB,
        ...widgets('export default {  not valid ((\n'),
      });
      expect(by['configured-integrations']).toMatchObject({
        status: 'info',
        message: 'No integration is named in astryx.config.',
      });
      expect(by['implicit-integrations'].status).toBe('info');
      expect(summary.fail).toBe(0);
    },
    SLOW,
  );
});

describe('no Astryx-owned environment variables (spec:AST-017 FR14)', () => {
  it('no source file reads an ASTRYX_* env var', () => {
    const cliDir = path.resolve(REPO, 'packages/cli');
    const SKIP = new Set(['node_modules', 'dist', 'coverage']);
    const ENV_READ = /process\.env(?:\.|\[\s*['"`])ASTRYX_/;
    /** @type {string[]} */
    const hits = [];
    /** @param {string} dir */
    const walk = dir => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        if (SKIP.has(entry.name)) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
          continue;
        }
        if (!/\.[cm]?[jt]sx?$/.test(entry.name)) continue;
        if (/\.test\.|\.d\.[cm]?ts$/.test(entry.name)) continue;
        if (ENV_READ.test(fs.readFileSync(full, 'utf8'))) {
          hits.push(path.relative(cliDir, full));
        }
      }
    };
    walk(cliDir);
    expect(hits).toEqual([]);
  });
});

describe('integration-core-range: each loaded integration supports the installed Core', () => {
  /**
   * A package folder with this package.json.
   * @param {object} pkg
   */
  const packageDir = pkg => {
    const dir = mkProject({'package.json': JSON.stringify(pkg)});
    return dir;
  };
  const theme = (range, name = '@acme/theme') =>
    ({name, __packageDir: packageDir({name, version: '0.2.0', peerDependencies: {'@astryxdesign/core': range}})});
  /** An installed Core at `version`. @param {string} version */
  const core = version => packageDir({name: '@astryxdesign/core', version});

  it('is left out when no loaded integration declares a Core range', () => {
    const plain = {name: '@acme/plain', __packageDir: packageDir({name: '@acme/plain', version: '1.0.0'})};
    expect(checkIntegrationCoreRange({coreDir: core('0.7.4'), integrations: [plain]})).toBeNull();
  });

  it('is left out when Core is not installed', () => {
    expect(checkIntegrationCoreRange({coreDir: null, integrations: [theme('>=0.6.3 <0.7.0')]})).toBeNull();
  });

  it('passes and names the packages when every range includes the Core', () => {
    expect(
      checkIntegrationCoreRange({coreDir: core('0.7.4'), integrations: [theme('>=0.7.0 <0.8.0')]}),
    ).toEqual({
      id: 'integration-core-range',
      label: 'Integrations support the installed Core',
      status: 'pass',
      message: '1 loaded integration supports @astryxdesign/core 0.7.4 (@acme/theme).',
    });
  });

  it('warns, naming the package, its range and the installed Core, when a range excludes it', () => {
    const check = checkIntegrationCoreRange({
      coreDir: core('0.7.4'),
      integrations: [theme('>=0.6.3 <0.7.0'), theme('^0.7.1', '@acme/ok')],
    });
    expect(check).toMatchObject({id: 'integration-core-range', status: 'warn'});
    expect(check?.message).toBe(
      '@acme/theme@0.2.0 supports @astryxdesign/core >=0.6.3 <0.7.0, but the project has 0.7.4. Its components, themes and docs were made for another Core and may not work.',
    );
    expect(check?.fix).toContain('whose @astryxdesign/core range includes 0.7.4');
  });

  it('skips a package that failed to load: configured-integrations reports it', () => {
    const broken = {...theme('>=0.6.3 <0.7.0'), __loadError: new Error('boom')};
    expect(checkIntegrationCoreRange({coreDir: core('0.7.4'), integrations: [broken]})).toBeNull();
  });

  it('leaves an added theme package to theme-core-peers, which applies the same rule', () => {
    const check = checkIntegrationCoreRange({
      coreDir: core('0.7.4'),
      addedThemePackages: ['@acme/theme'],
      integrations: [theme('>=0.6.3 <0.7.0'), theme('^0.7.1', '@acme/ok')],
    });
    expect(check).toMatchObject({
      status: 'pass',
      message: '1 loaded integration supports @astryxdesign/core 0.7.4 (@acme/ok).',
    });
    expect(
      checkIntegrationCoreRange({
        coreDir: core('0.7.4'),
        addedThemePackages: ['@acme/theme'],
        integrations: [theme('>=0.6.3 <0.7.0')],
      }),
    ).toBeNull();
  });

  it(
    'doctor warns for an installed theme package made for an older Core',
    async () => {
      const dir = mkProject({
        'package.json': JSON.stringify({name: 'app', dependencies: {'@acme/theme': '0.2.0'}}),
        'node_modules/@astryxdesign/core/package.json': JSON.stringify({name: '@astryxdesign/core', version: '0.7.4'}),
        'node_modules/@acme/theme/package.json': JSON.stringify({
          name: '@acme/theme',
          version: '0.2.0',
          peerDependencies: {'@astryxdesign/core': '>=0.6.3 <0.7.0'},
        }),
        'node_modules/@acme/theme/astryx.integration.mjs': "export default {docs: './docs'};\n",
        'node_modules/@acme/theme/docs/acme-theme.doc.mjs':
          "export default {type: 'guide', name: 'acme-theme', title: 'Acme theme', description: 'Fixture.', sections: [{id: 'use', title: 'Use', content: [{type: 'prose', text: 'Use it.'}]}]};\n",
      });
      const {checks} = (await doctor({cwd: dir})).data;
      const check = checks.find(c => c.id === 'integration-core-range');
      expect(check?.status).toBe('warn');
      expect(check?.message).toMatch(/^@acme\/theme@0\.2\.0 supports @astryxdesign\/core >=0\.6\.3 <0\.7\.0, but the project has 0\.7\.4\./);
    },
    SLOW,
  );
});
