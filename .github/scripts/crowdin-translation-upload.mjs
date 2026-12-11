#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file crowdin-translation-upload.mjs
 * @input Two commits of main, and CROWDIN_PROJECT_ID and
 *   CROWDIN_PERSONAL_TOKEN from the environment
 * @output Uploads to Crowdin, as approved translations, the locale messages
 *   that changed between the two commits; fails and names each changed
 *   message whose key Crowdin's English source does not have
 * @position Run by the translations job of .github/workflows/crowdin-upload.yml
 */

import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const LOCALES_DIR = 'packages/core/locales';
export const SOURCE_FILE = `${LOCALES_DIR}/en.json`;
const NOT_TRANSLATIONS = new Set(['en.json', 'pseudo.json']);
// The Crowdin GitHub integration puts its branch name in front of each path.
export const CROWDIN_SOURCE_PATH = `/main/${SOURCE_FILE}`;
const API = 'https://api.crowdin.com/api/v2';
const SHA = /^[0-9a-f]{40}$/;

/** Whether a repository path is a translated locale catalog. */
export function isTranslationFile(file) {
  const dir = path.posix.dirname(file);
  const name = path.posix.basename(file);
  return (
    dir === LOCALES_DIR && name.endsWith('.json') && !NOT_TRANSLATIONS.has(name)
  );
}

// The subjects a Crowdin export lands with on main: the integration's pull
// request title, and its commit message from crowdin.yml (`commit_message`).
const CROWDIN_EXPORT_SUBJECTS = [
  /^New Crowdin updates( \(#\d+\))?$/,
  /^New translations for en\.json \((?:[^()]|\([^()]*\))+\)( \(#\d+\))?$/,
];

/**
 * Whether a commit subject is a Crowdin export. Its messages already come from
 * Crowdin; sending them back would replace newer Crowdin work with older text.
 * The whole subject must match, so a pull request titled like one is not
 * skipped.
 */
export function isCrowdinExport(subject) {
  return CROWDIN_EXPORT_SUBJECTS.some(pattern => pattern.test(subject));
}

/**
 * The entries of `after` whose message `before` does not have, limited to the
 * keys of the English source. A removed message is not sent: Crowdin keeps
 * its own translation until a translator removes it.
 */
export function changedMessages(before, after, sourceKeys) {
  const changed = {};
  for (const [key, entry] of Object.entries(after ?? {})) {
    const message = entry?.defaultMessage;
    if (typeof message !== 'string' || !sourceKeys.has(key)) continue;
    if (before?.[key]?.defaultMessage === message) continue;
    changed[key] = entry;
  }
  return changed;
}

/**
 * One upload per locale file whose messages changed.
 * `read(sha, file)` returns the file's text at `sha`, or null where it does
 * not exist.
 */
export function collectUploads({files, read, before, after}) {
  const source = JSON.parse(read(after, SOURCE_FILE));
  const sourceKeys = new Set(Object.keys(source));
  const uploads = [];
  for (const file of [...files].sort()) {
    if (!isTranslationFile(file)) continue;
    const next = read(after, file);
    if (next == null) continue;
    const previous = read(before, file);
    const messages = changedMessages(
      previous == null ? null : JSON.parse(previous),
      JSON.parse(next),
      sourceKeys,
    );
    if (Object.keys(messages).length === 0) continue;
    uploads.push({
      locale: path.posix.basename(file, '.json'),
      file,
      messages,
    });
  }
  return uploads;
}

/**
 * Crowdin language IDs by the locale that names their file. crowdin.yml names
 * each file with `%locale%`, which a project language mapping can change.
 */
export function languageIdsByLocale(project) {
  const ids = new Map();
  for (const language of project.targetLanguages ?? []) {
    const mapped = project.languageMapping?.[language.id]?.locale;
    ids.set(mapped ?? language.locale, language.id);
  }
  return ids;
}

async function crowdin(
  fetchImpl,
  token,
  route,
  {method = 'GET', body, headers} = {},
) {
  const response = await fetchImpl(`${API}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...headers,
    },
    body,
  });
  const text = await response.text();
  if (!response.ok) {
    throw new Error(
      `Crowdin ${method} ${route} returned ${response.status}: ${text.slice(0, 400)}`,
    );
  }
  return text ? JSON.parse(text) : null;
}

/** Every item of a paged Crowdin list. */
async function listAll(fetchImpl, token, route) {
  const limit = 500;
  const items = [];
  for (let offset = 0; ; offset += limit) {
    const separator = route.includes('?') ? '&' : '?';
    const page = await crowdin(
      fetchImpl,
      token,
      `${route}${separator}limit=${limit}&offset=${offset}`,
    );
    const data = (page?.data ?? []).map(item => item.data);
    items.push(...data);
    if (data.length < limit) return items;
  }
}

async function findSourceFileId(fetchImpl, token, projectId) {
  const files = await listAll(fetchImpl, token, `/projects/${projectId}/files`);
  const source = files.find(file => file.path === CROWDIN_SOURCE_PATH);
  if (!source)
    throw new Error(`Crowdin has no file at ${CROWDIN_SOURCE_PATH}.`);
  return source.id;
}

/**
 * The keys of Crowdin's English source. Crowdin drops an imported translation
 * whose key its source does not have, and the import still succeeds.
 */
async function sourceKeys(fetchImpl, token, projectId, fileId) {
  const strings = await listAll(
    fetchImpl,
    token,
    `/projects/${projectId}/strings?fileId=${fileId}`,
  );
  return new Set(strings.map(string => bareKey(string.identifier ?? '')));
}

/** A catalog key without its leading `@`, as Crowdin may store it either way. */
function bareKey(key) {
  return key.replace(/^@/, '');
}

/**
 * Splits an upload's messages by whether Crowdin's source has their key.
 * `knownKeys` holds keys without the leading `@`.
 */
export function splitByKnownKeys(upload, knownKeys) {
  const known = {};
  const unknown = [];
  for (const [key, entry] of Object.entries(upload.messages)) {
    if (knownKeys.has(bareKey(key))) known[key] = entry;
    else unknown.push(key);
  }
  return {known, unknown};
}

/**
 * Uploads each locale's changed messages as approved translations of the
 * English source file. Every locale is matched to a Crowdin language before
 * the first upload, so a missing language uploads nothing. A message whose
 * key Crowdin's source does not have yet is not sent; after the other
 * uploads, the run fails and names it.
 */
export async function uploadTranslations({
  uploads,
  projectId,
  token,
  fetchImpl = fetch,
  log = console.log,
}) {
  if (uploads.length === 0) return;
  const project = await crowdin(fetchImpl, token, `/projects/${projectId}`);
  const languages = languageIdsByLocale(project.data);
  const missing = uploads.filter(upload => !languages.has(upload.locale));
  if (missing.length > 0) {
    throw new Error(
      `Crowdin has no target language for ${missing.map(upload => upload.file).join(', ')}.`,
    );
  }
  const fileId = await findSourceFileId(fetchImpl, token, projectId);
  const knownKeys = await sourceKeys(fetchImpl, token, projectId, fileId);
  const notInSource = [];
  for (const upload of uploads) {
    const {known, unknown} = splitByKnownKeys(upload, knownKeys);
    for (const key of unknown) notInSource.push(`${upload.file}: ${key}`);
    if (Object.keys(known).length === 0) continue;
    const storage = await crowdin(fetchImpl, token, '/storages', {
      method: 'POST',
      headers: {'Crowdin-API-FileName': `${upload.locale}.json`},
      body: `${JSON.stringify(known, null, 2)}\n`,
    });
    const languageId = languages.get(upload.locale);
    await crowdin(
      fetchImpl,
      token,
      `/projects/${projectId}/translations/${languageId}`,
      {
        method: 'POST',
        body: JSON.stringify({
          storageId: storage.data.id,
          fileId,
          // A translation can equal its English source, such as a message
          // that is only placeholders. Crowdin skips those unless told, and a
          // skipped message is missing from the next export.
          importEqSuggestions: true,
          autoApproveImported: true,
          translateHidden: false,
        }),
      },
    );
    log(
      `${upload.file}: uploaded ${Object.keys(known).length} message(s) to Crowdin language ${languageId}`,
    );
  }
  if (notInSource.length > 0) {
    throw new Error(
      `Crowdin's copy of ${SOURCE_FILE} has no key for ${notInSource.length} changed message(s), so they were not uploaded. After Crowdin syncs ${SOURCE_FILE}, run this workflow by hand with "since" set to the commit before this push. ${notInSource.join('; ')}`,
    );
  }
}

function git(args) {
  return execFileSync('git', args, {encoding: 'utf8', maxBuffer: 64 << 20});
}

function readAt(sha, file) {
  try {
    return execFileSync('git', ['show', `${sha}:${file}`], {
      encoding: 'utf8',
      maxBuffer: 64 << 20,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }
}

function parseArgs(argv) {
  const options = {dryRun: false};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') options.dryRun = true;
    else if (arg === '--before' || arg === '--after')
      options[arg.slice(2)] = argv[++i];
    else throw new Error(`Unknown argument: ${arg}`);
  }
  for (const name of ['before', 'after']) {
    if (!SHA.test(options[name] ?? '')) {
      throw new Error(
        `--${name} needs a full commit SHA, not "${options[name] ?? ''}".`,
      );
    }
  }
  return options;
}

async function main() {
  const {before, after, dryRun} = parseArgs(process.argv.slice(2));
  if (process.env.GITHUB_EVENT_NAME === 'push') {
    const subject = git(['log', '-1', '--format=%s', after]).trim();
    if (isCrowdinExport(subject)) {
      console.log(`Skipped: ${after} is a Crowdin export ("${subject}").`);
      return;
    }
  }
  const files = git([
    'diff',
    '--name-only',
    '--no-renames',
    '--diff-filter=AM',
    before,
    after,
    '--',
    LOCALES_DIR,
  ])
    .split('\n')
    .filter(Boolean);
  const uploads = collectUploads({files, read: readAt, before, after});
  if (uploads.length === 0) {
    console.log('No translated message changed.');
    return;
  }
  if (dryRun) {
    for (const upload of uploads) {
      console.log(`${upload.file}: ${Object.keys(upload.messages).join(', ')}`);
    }
    return;
  }
  const projectId = process.env.CROWDIN_PROJECT_ID;
  const token = process.env.CROWDIN_PERSONAL_TOKEN;
  if (!projectId || !token) {
    throw new Error(
      'CROWDIN_PROJECT_ID and CROWDIN_PERSONAL_TOKEN must be set.',
    );
  }
  await uploadTranslations({uploads, projectId, token});
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`::error::${error.message}`);
    process.exit(1);
  });
}
