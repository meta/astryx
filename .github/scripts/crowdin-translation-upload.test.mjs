// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file crowdin-translation-upload.test.mjs
 * @input crowdin-translation-upload.mjs with fixture catalogs and a mocked
 *   Crowdin API, and .github/workflows/crowdin-upload.yml
 * @output Fails when a push's translated messages stop reaching Crowdin, or
 *   when the upload sends a message the push did not change
 * @position Node contract for the translations job of crowdin-upload.yml
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  CROWDIN_SOURCE_PATH,
  SOURCE_FILE,
  changedMessages,
  collectUploads,
  isCrowdinExport,
  isTranslationFile,
  languageIdsByLocale,
  mergedTitles,
  splitByKnownKeys,
  uploadTranslations,
} from './crowdin-translation-upload.mjs';

const entry = (defaultMessage, description = 'context') => ({
  defaultMessage,
  description,
});

const SOURCE = {
  '@astryx.list.reorderDone': entry('Done'),
  '@astryx.list.reorderMoveUp': entry('Move up'),
  '@astryx.list.reorderMoveDown': entry('Move down'),
};

/** A `read(sha, file)` over fixture trees keyed by commit. */
function reader(trees) {
  return (sha, file) => {
    const value = trees[sha]?.[file];
    return value == null ? null : JSON.stringify(value);
  };
}

describe('isTranslationFile', () => {
  it('accepts translated locale catalogs only', () => {
    expect(isTranslationFile('packages/core/locales/pt-BR.json')).toBe(true);
    expect(isTranslationFile('packages/core/locales/en.json')).toBe(false);
    expect(isTranslationFile('packages/core/locales/pseudo.json')).toBe(false);
    expect(isTranslationFile('packages/core/locales/nested/pt-BR.json')).toBe(
      false,
    );
    expect(isTranslationFile('packages/lab/locales/pt-BR.json')).toBe(false);
  });
});

describe('isCrowdinExport', () => {
  it('matches the whole subject of a Crowdin export', () => {
    expect(isCrowdinExport('New Crowdin updates (#7626)')).toBe(true);
    expect(isCrowdinExport('New Crowdin updates')).toBe(true);
    expect(isCrowdinExport('New translations for en.json (Romanian)')).toBe(
      true,
    );
    expect(
      isCrowdinExport(
        'New translations for en.json (Portuguese, Brazilian) (#9)',
      ),
    ).toBe(true);
    expect(
      isCrowdinExport('New translations for en.json (Serbian (Cyrillic))'),
    ).toBe(true);
  });

  it('does not skip a pull request titled like one', () => {
    expect(isCrowdinExport('New translations for Dutch')).toBe(false);
    expect(
      isCrowdinExport('New translations for nl-NL.json (Dutch) (#123)'),
    ).toBe(false);
    expect(
      isCrowdinExport('New translations for Brazilian Portuguese (#102)'),
    ).toBe(false);
    expect(isCrowdinExport('New Crowdin updates for pt-BR (#5)')).toBe(false);
    expect(
      isCrowdinExport('i18n: translate list reorder strings (#14782)'),
    ).toBe(false);
  });
});

describe('mergedTitles', () => {
  it('lists the subject and each pull request a land batch merges', () => {
    expect(
      mergedTitles(
        'chore: land batch 9 (2 pull requests) (#20)\n\n- #18 New Crowdin updates\n  Author: @someone\n- #19 i18n: add nl strings\n',
      ),
    ).toEqual([
      'chore: land batch 9 (2 pull requests) (#20)',
      'New Crowdin updates',
      'i18n: add nl strings',
    ]);
    expect(mergedTitles('New Crowdin updates (#7626)')).toEqual([
      'New Crowdin updates (#7626)',
    ]);
    expect(
      mergedTitles(
        'i18n: add nl strings (#21)\n\n- #6942 New Crowdin updates\n',
      ),
    ).toEqual(['i18n: add nl strings (#21)']);
  });
});

describe('splitByKnownKeys', () => {
  it('matches keys with or without the leading @', () => {
    const upload = {
      messages: {
        '@astryx.list.reorderDone': entry('Concluir'),
        '@astryx.list.reorderNew': entry('Novo'),
      },
    };
    expect(
      splitByKnownKeys(upload, new Set(['astryx.list.reorderDone'])),
    ).toEqual({
      known: {'@astryx.list.reorderDone': entry('Concluir')},
      unknown: ['@astryx.list.reorderNew'],
    });
  });
});

describe('changedMessages', () => {
  it('keeps added and reworded messages, and drops unchanged ones', () => {
    const before = {
      '@astryx.list.reorderDone': entry('Concluído'),
      '@astryx.list.reorderMoveUp': entry('Mover para cima'),
    };
    const after = {
      '@astryx.list.reorderDone': entry('Concluir'),
      '@astryx.list.reorderMoveUp': entry('Mover para cima', 'new context'),
      '@astryx.list.reorderMoveDown': entry('Mover para baixo'),
    };
    expect(changedMessages(before, after)).toEqual({
      '@astryx.list.reorderDone': entry('Concluir'),
      '@astryx.list.reorderMoveDown': entry('Mover para baixo'),
    });
  });

  it('drops removed messages, and keeps a key the English source lacks', () => {
    const before = {'@astryx.list.reorderDone': entry('Concluir')};
    const after = {'@astryx.stale.key': entry('Velho')};
    // Crowdin's source check names the stale key later; it is not dropped here.
    expect(changedMessages(before, after)).toEqual(after);
  });

  it('treats every message of a new locale file as added', () => {
    const after = {'@astryx.list.reorderDone': entry('Klaar')};
    expect(changedMessages(null, after)).toEqual(after);
  });
});

describe('collectUploads', () => {
  const before = 'a'.repeat(40);
  const after = 'b'.repeat(40);
  const read = reader({
    [before]: {
      [SOURCE_FILE]: SOURCE,
      'packages/core/locales/pt-BR.json': {
        '@astryx.list.reorderDone': entry('Concluir'),
      },
      'packages/core/locales/de-DE.json': {
        '@astryx.list.reorderDone': entry('Fertig'),
      },
      'packages/core/locales/fr-FR.json': {
        '@astryx.list.reorderDone': entry('Terminé'),
      },
    },
    [after]: {
      [SOURCE_FILE]: SOURCE,
      'packages/core/locales/pt-BR.json': {
        '@astryx.list.reorderDone': entry('Concluir'),
        '@astryx.list.reorderMoveUp': entry('Mover para cima'),
      },
      'packages/core/locales/de-DE.json': {
        '@astryx.list.reorderDone': entry('Fertig'),
      },
      'packages/core/locales/nl-NL.json': {
        '@astryx.list.reorderDone': entry('Klaar'),
      },
    },
  });

  it('builds one partial catalog per locale whose messages changed', () => {
    const uploads = collectUploads({
      files: [
        'packages/core/locales/pt-BR.json',
        'packages/core/locales/de-DE.json',
        'packages/core/locales/nl-NL.json',
        SOURCE_FILE,
        'packages/core/locales/pseudo.json',
      ],
      read,
      before,
      after,
    });
    expect(uploads).toEqual([
      {
        locale: 'nl-NL',
        file: 'packages/core/locales/nl-NL.json',
        messages: {'@astryx.list.reorderDone': entry('Klaar')},
      },
      {
        locale: 'pt-BR',
        file: 'packages/core/locales/pt-BR.json',
        messages: {'@astryx.list.reorderMoveUp': entry('Mover para cima')},
      },
    ]);
  });

  it('skips a locale file the push deleted', () => {
    expect(
      collectUploads({
        files: ['packages/core/locales/fr-FR.json'],
        read,
        before,
        after,
      }),
    ).toEqual([]);
  });
});

describe('languageIdsByLocale', () => {
  it('maps file locales to Crowdin language IDs, with project mappings', () => {
    const ids = languageIdsByLocale({
      targetLanguages: [
        {id: 'de', locale: 'de-DE'},
        {id: 'pt-BR', locale: 'pt-BR'},
        {id: 'no', locale: 'nb-NO'},
      ],
      languageMapping: {no: {locale: 'no-NO'}},
    });
    expect(Object.fromEntries(ids)).toEqual({
      'de-DE': 'de',
      'pt-BR': 'pt-BR',
      'no-NO': 'no',
    });
  });
});

describe('uploadTranslations', () => {
  const PROJECT = {
    data: {
      targetLanguages: [
        {id: 'de', locale: 'de-DE'},
        {id: 'pt-BR', locale: 'pt-BR'},
      ],
    },
  };
  const FILES = {
    data: [
      {data: {id: 7, path: '/main/packages/core/locales/zz.json'}},
      {data: {id: 42, path: CROWDIN_SOURCE_PATH}},
    ],
  };
  const STRINGS = {
    data: Object.keys(SOURCE).map((identifier, id) => ({
      data: {id, identifier},
    })),
  };

  /** A fetch that answers from `routes` and records each request. */
  function fakeFetch(routes) {
    const calls = [];
    const impl = async (url, init) => {
      const route = url.replace('https://api.crowdin.com/api/v2', '');
      calls.push({
        route,
        method: init.method,
        headers: init.headers,
        body: init.body,
      });
      const key = `${init.method} ${route.split('?')[0]}`;
      const answer = routes[key];
      if (answer == null) throw new Error(`unexpected request ${key}`);
      const [status, json] = typeof answer === 'function' ? answer() : answer;
      return {
        ok: status >= 200 && status < 300,
        status,
        text: async () => JSON.stringify(json),
      };
    };
    return {impl, calls};
  }

  const upload = {
    locale: 'pt-BR',
    file: 'packages/core/locales/pt-BR.json',
    messages: {'@astryx.list.reorderMoveUp': entry('Mover para cima')},
  };

  it('uploads the partial catalog as approved translations of en.json', async () => {
    const {impl, calls} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': [200, STRINGS],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    await uploadTranslations({
      uploads: [upload],
      sourceCatalog: SOURCE,
      projectId: '9',
      token: 'secret',
      fetchImpl: impl,
      log: () => {},
    });
    expect(calls.map(call => `${call.method} ${call.route}`)).toEqual([
      'GET /projects/9',
      'GET /projects/9/files?limit=500&offset=0',
      'GET /projects/9/strings?fileId=42&limit=500&offset=0',
      'POST /storages',
      'POST /projects/9/translations/pt-BR',
    ]);
    expect(calls[0].headers.Authorization).toBe('Bearer secret');
    expect(calls[3].headers['Crowdin-API-FileName']).toBe('pt-BR.json');
    expect(JSON.parse(calls[3].body)).toEqual(upload.messages);
    expect(JSON.parse(calls[4].body)).toEqual({
      storageId: 555,
      fileId: 42,
      importEqSuggestions: true,
      autoApproveImported: true,
      translateHidden: true,
    });
  });

  it('uploads the locales Crowdin has, then names the rest', async () => {
    const {impl, calls} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': [200, STRINGS],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    await expect(
      uploadTranslations({
        uploads: [
          {
            ...upload,
            locale: 'xx-XX',
            file: 'packages/core/locales/xx-XX.json',
          },
          upload,
        ],
        projectId: '9',
        token: 'secret',
        fetchImpl: impl,
        log: () => {},
      }),
    ).rejects.toThrow(
      'Crowdin has no target language for packages/core/locales/xx-XX.json (@astryx.list.reorderMoveUp).',
    );
    expect(
      calls.map(call => `${call.method} ${call.route.split('?')[0]}`),
    ).toEqual([
      'GET /projects/9',
      'GET /projects/9/files',
      'GET /projects/9/strings',
      'POST /storages',
      'POST /projects/9/translations/pt-BR',
    ]);
  });

  it('uploads the other locales when Crowdin refuses one, then fails with its answer', async () => {
    const {impl, calls} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': [200, STRINGS],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/de': [
        403,
        {error: {message: 'Forbidden'}},
      ],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    await expect(
      uploadTranslations({
        uploads: [
          {
            ...upload,
            locale: 'de-DE',
            file: 'packages/core/locales/de-DE.json',
          },
          upload,
        ],
        projectId: '9',
        token: 'secret',
        fetchImpl: impl,
        log: () => {},
      }),
    ).rejects.toThrow(
      /packages\/core\/locales\/de-DE\.json \(@astryx\.list\.reorderMoveUp\) was not uploaded: .*returned 403: .*Forbidden/,
    );
    expect(
      calls.some(call => call.route === '/projects/9/translations/pt-BR'),
    ).toBe(true);
  });

  it('fails when Crowdin has no English source file', async () => {
    const {impl} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, {data: []}],
    });
    await expect(
      uploadTranslations({
        uploads: [upload],
        projectId: '9',
        token: 'secret',
        fetchImpl: impl,
        log: () => {},
      }),
    ).rejects.toThrow(CROWDIN_SOURCE_PATH);
  });

  it('uploads the messages Crowdin has a key for, then names the rest', async () => {
    const {impl, calls} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': [
        200,
        {data: [{data: {id: 1, identifier: 'astryx.list.reorderMoveUp'}}]},
      ],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    await expect(
      uploadTranslations({
        uploads: [
          {
            ...upload,
            messages: {
              ...upload.messages,
              '@astryx.list.reorderNew': entry('Novo'),
            },
          },
        ],
        sourceCatalog: SOURCE,
        projectId: '9',
        token: 'secret',
        fetchImpl: impl,
        log: () => {},
      }),
    ).rejects.toThrow(
      /no key for 1 changed message.*packages\/core\/locales\/pt-BR\.json: @astryx\.list\.reorderNew/,
    );
    expect(calls.filter(call => call.route.includes('/strings?'))).toHaveLength(
      1,
    );
    const storage = calls.find(call => call.route === '/storages');
    expect(JSON.parse(storage.body)).toEqual(upload.messages);
  });

  it('waits for an English source key to sync before uploading its translation', async () => {
    let reads = 0;
    const {impl, calls} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': () => [
        200,
        ++reads === 1 ? {data: []} : STRINGS,
      ],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    await uploadTranslations({
      uploads: [upload],
      sourceCatalog: SOURCE,
      projectId: '9',
      token: 'secret',
      fetchImpl: impl,
      log: () => {},
      wait: async () => {},
    });
    expect(
      calls.map(call => `${call.method} ${call.route.split('?')[0]}`),
    ).toEqual([
      'GET /projects/9',
      'GET /projects/9/files',
      'GET /projects/9/strings',
      'GET /projects/9/strings',
      'POST /storages',
      'POST /projects/9/translations/pt-BR',
    ]);
    expect(JSON.parse(calls[4].body)).toEqual(upload.messages);
  });

  it('uploads the keys Crowdin has before it waits for a late one', async () => {
    const late = '@astryx.list.reorderNew';
    const moveUp = {data: {id: 1, identifier: 'astryx.list.reorderMoveUp'}};
    let reads = 0;
    const {impl, calls} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': () => [
        200,
        ++reads === 1
          ? {data: [moveUp]}
          : {data: [moveUp, {data: {id: 2, identifier: late.slice(1)}}]},
      ],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    await uploadTranslations({
      uploads: [
        {...upload, messages: {...upload.messages, [late]: entry('Novo')}},
      ],
      sourceCatalog: {...SOURCE, [late]: entry('New')},
      projectId: '9',
      token: 'secret',
      fetchImpl: impl,
      log: () => {},
      wait: async ms => {
        calls.push({method: 'WAIT', route: String(ms)});
      },
    });
    expect(
      calls.map(call => `${call.method} ${call.route.split('?')[0]}`),
    ).toEqual([
      'GET /projects/9',
      'GET /projects/9/files',
      'GET /projects/9/strings',
      'POST /storages',
      'POST /projects/9/translations/pt-BR',
      'WAIT 15000',
      'GET /projects/9/strings',
      'POST /storages',
      'POST /projects/9/translations/pt-BR',
    ]);
    const storages = calls.filter(call => call.route === '/storages');
    expect(JSON.parse(storages[0].body)).toEqual(upload.messages);
    expect(JSON.parse(storages[1].body)).toEqual({[late]: entry('Novo')});
  });

  it('still uploads known messages and fails when an English key does not sync', async () => {
    const {impl, calls} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': [
        200,
        {data: [{data: {id: 1, identifier: 'astryx.list.reorderMoveUp'}}]},
      ],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    const key = '@astryx.list.reorderNew';
    const waits = [];
    await expect(
      uploadTranslations({
        uploads: [
          {...upload, messages: {...upload.messages, [key]: entry('Novo')}},
        ],
        sourceCatalog: {...SOURCE, [key]: entry('New')},
        projectId: '9',
        token: 'secret',
        fetchImpl: impl,
        log: () => {},
        wait: async ms => {
          waits.push(ms);
        },
      }),
    ).rejects.toThrow(
      /no key for 1 changed message.*@astryx\.list\.reorderNew/,
    );
    expect(waits).toEqual(Array(6).fill(15_000));
    const storage = calls.find(call => call.route === '/storages');
    expect(JSON.parse(storage.body)).toEqual(upload.messages);
  });

  it('keeps earlier failures and the waiting keys when a source re-read fails', async () => {
    const late = '@astryx.list.reorderNew';
    let reads = 0;
    const {impl} = fakeFetch({
      'GET /projects/9': [200, PROJECT],
      'GET /projects/9/files': [200, FILES],
      'GET /projects/9/strings': () =>
        ++reads === 1
          ? [200, STRINGS]
          : [503, {error: {message: 'Unavailable'}}],
      'POST /storages': [201, {data: {id: 555}}],
      'POST /projects/9/translations/de': [
        403,
        {error: {message: 'Forbidden'}},
      ],
      'POST /projects/9/translations/pt-BR': [200, {data: {}}],
    });
    const error = await uploadTranslations({
      uploads: [
        {...upload, locale: 'de-DE', file: 'packages/core/locales/de-DE.json'},
        {...upload, messages: {...upload.messages, [late]: entry('Novo')}},
      ],
      sourceCatalog: {...SOURCE, [late]: entry('New')},
      projectId: '9',
      token: 'secret',
      fetchImpl: impl,
      log: () => {},
      wait: async () => {},
    }).catch(caught => caught);
    expect(error.message).toMatch(
      /de-DE\.json \(@astryx\.list\.reorderMoveUp\) was not uploaded: .*returned 403/,
    );
    expect(error.message).toMatch(/could not be read again: .*returned 503/);
    expect(error.message).toMatch(
      /no key for 1 changed message.*@astryx\.list\.reorderNew/,
    );
  });

  it('sends no request when nothing changed', async () => {
    const {impl, calls} = fakeFetch({});
    await uploadTranslations({
      uploads: [],
      projectId: '9',
      token: 'secret',
      fetchImpl: impl,
    });
    expect(calls).toEqual([]);
  });
});

describe('crowdin-upload.yml translations job', () => {
  const workflow = yaml.parse(
    fs.readFileSync(
      path.resolve(import.meta.dirname, '../workflows/crowdin-upload.yml'),
      'utf8',
    ),
  );
  const on = workflow.on ?? workflow[true];
  const job = workflow.jobs.translations;
  const step = job.steps.find(
    candidate => candidate.name === 'Upload changed translations',
  );

  it('runs on a push to main that changes a locale catalog', () => {
    expect(on.push.branches).toEqual(['main']);
    expect(on.push.paths).toContain('packages/core/locales/*.json');
    expect(on.push.paths).toContain(
      '.github/scripts/crowdin-translation-upload.mjs',
    );
    expect(job.if).toBe(
      "github.ref == 'refs/heads/main' && (github.event_name == 'push' || inputs.since != '')",
    );
  });

  it('compares the push with the commit before it, or a dispatched base', () => {
    expect(step.env.BEFORE).toBe(
      "${{ github.event_name == 'push' && github.event.before || inputs.since }}",
    );
    expect(step.env.AFTER).toBe('${{ github.sha }}');
    expect(step.run).toContain('[[ ! "$BEFORE" =~ ^[0-9a-f]{40}$ ]]');
    expect(step.run.indexOf('=~ ^[0-9a-f]{40}$')).toBeLessThan(
      step.run.indexOf('git fetch'),
    );
    expect(step.run).toContain(
      'git fetch --no-tags --depth=1 origin "$BEFORE"',
    );
    expect(step.run).toContain(
      'node .github/scripts/crowdin-translation-upload.mjs --before "$BEFORE" --after "$AFTER"',
    );
  });

  it('reads the repository only, with the Crowdin token as its one secret', () => {
    expect(job.permissions).toEqual({contents: 'read'});
    expect(step.env.CROWDIN_PERSONAL_TOKEN).toBe(
      '${{ secrets.CROWDIN_PERSONAL_TOKEN }}',
    );
    expect(step.env.CROWDIN_PROJECT_ID).toBe('${{ vars.CROWDIN_PROJECT_ID }}');
  });
});

describe('crowdin-translation-upload.mjs in a repository', () => {
  const script = path.resolve(
    import.meta.dirname,
    'crowdin-translation-upload.mjs',
  );

  /** A repository with one commit per tree; returns the commit SHAs. */
  function repository(trees) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crowdin-upload-'));
    const git = (...args) =>
      execFileSync('git', args, {cwd: dir, encoding: 'utf8'}).trim();
    git('init', '-q');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test');
    const shas = [];
    for (const {subject, files} of trees) {
      for (const [file, value] of Object.entries(files)) {
        fs.mkdirSync(path.join(dir, path.dirname(file)), {recursive: true});
        fs.writeFileSync(path.join(dir, file), JSON.stringify(value));
      }
      git('add', '-A');
      git('commit', '-q', '-m', subject);
      shas.push(git('rev-parse', 'HEAD'));
    }
    return {dir, shas};
  }

  function run(dir, before, after, env = {}) {
    return execFileSync(
      process.execPath,
      [script, '--dry-run', '--before', before, '--after', after],
      {cwd: dir, encoding: 'utf8', env: {...process.env, ...env}},
    );
  }

  const base = {
    [SOURCE_FILE]: SOURCE,
    'packages/core/locales/pt-BR.json': {
      '@astryx.list.reorderDone': entry('Concluir'),
    },
  };
  const added = {
    'packages/core/locales/pt-BR.json': {
      '@astryx.list.reorderDone': entry('Concluir'),
      '@astryx.list.reorderMoveUp': entry('Mover para cima'),
    },
  };

  it('lists the messages a push changed', () => {
    const {dir, shas} = repository([
      {subject: 'base', files: base},
      {subject: 'i18n: add pt-BR strings (#1)', files: added},
    ]);
    expect(run(dir, shas[0], shas[1], {GITHUB_EVENT_NAME: 'push'})).toBe(
      'packages/core/locales/pt-BR.json: @astryx.list.reorderMoveUp\n',
    );
  });

  it('skips a push that merges a Crowdin export', () => {
    const {dir, shas} = repository([
      {subject: 'base', files: base},
      {subject: 'New Crowdin updates (#2)', files: added},
    ]);
    expect(run(dir, shas[0], shas[1], {GITHUB_EVENT_NAME: 'push'})).toMatch(
      /^::notice::Skipped: .* merges a Crowdin export \(New Crowdin updates \(#2\)\)/,
    );
  });

  it('skips a land batch that merges a Crowdin export', () => {
    const {dir, shas} = repository([
      {subject: 'base', files: base},
      {
        subject:
          'chore: land batch 3 (2 pull requests) (#4)\n\n- #2 New Crowdin updates\n- #3 i18n: add pt-BR strings\n',
        files: added,
      },
    ]);
    expect(run(dir, shas[0], shas[1], {GITHUB_EVENT_NAME: 'push'})).toMatch(
      /^::notice::Skipped: .* merges a Crowdin export \(New Crowdin updates\)/,
    );
  });

  it('uploads a pull request titled like an export', () => {
    const {dir, shas} = repository([
      {subject: 'base', files: base},
      {
        subject: 'New translations for Brazilian Portuguese (#102)',
        files: added,
      },
    ]);
    expect(run(dir, shas[0], shas[1], {GITHUB_EVENT_NAME: 'push'})).toBe(
      'packages/core/locales/pt-BR.json: @astryx.list.reorderMoveUp\n',
    );
  });

  it('refuses a base that is not a full commit SHA', () => {
    const {dir, shas} = repository([{subject: 'base', files: base}]);
    expect(() => run(dir, 'main', shas[0])).toThrow(
      /--before needs a full commit SHA/,
    );
  });
});
