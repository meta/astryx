// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Reference-doc (topic) discovery — the CLI's own topics plus the ones
 * configured integrations contribute, resolved into one catalog.
 *
 * @input packages/cli/assets/docs/{topic}.doc.mjs (built in), and each loaded
 *   integration's resolved `docs` root ({topic}.doc.{ts,mjs,js}).
 * @output A {@link DocsCatalog}: every topic the project can read, keyed by
 *   name, carrying its owner package, its file, and any extension overlays —
 *   plus the alias a renamed replacement leaves behind.
 * @position foundation/discovery — the single seam every docs surface reads
 *   (api/docs, api/search, and the agent-docs block), so a topic contributed
 *   once shows up in all of them.
 *
 * An integration contributes a topic the way it contributes a component: a
 * root in its manifest, a file per artifact. What a doc says about its
 * relationship to an existing topic is authored on the doc itself, not in a
 * second registry that has to be kept in step with it:
 *
 *   (neither)         add a topic under its own name
 *   replaces: 'x'     take over topic x — core's, or another integration's
 *   extends:  'x'     merge onto topic x, section by section
 *
 * A topic whose name collides with an existing one and declares neither is an
 * `invalid_doc` issue rather than silent shadowing. Shadowing by name would
 * make a core rename swallow an integration's guide (or the reverse) with no
 * diagnostic anywhere, which is the failure mode integration discovery already
 * refuses for components provided by two packages.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import {listDir, listDirEntries} from '../fs/listing-cache.mjs';
import {importDocModule} from '../doc-compiler/import.mjs';
import {readLiteralDoc} from '../doc-compiler/literal-doc.mjs';
import {CLI_PROVIDER_ID} from '../identity/providers.mjs';
import {
  BUILTIN_DOCS_DIR,
  BUILTIN_TOPIC_FILE_RE,
  isCliDocFile,
} from './name-roots.mjs';
import {
  IMAGE_IN_INTEGRATION_DOC,
  imageBlockProblems,
  isImageItem,
  listItemProblems,
} from './doc-images.mjs';
import {parseReadableDoc} from '../doc-compiler/parse-readable.mjs';
import {ReplacementAliases} from './replacement-aliases.mjs';
import {
  answersTitleQuery,
  sectionKey,
  sectionKeyErrors,
  sourceTitle,
  withSourceTitle,
} from './docs-section-key.mjs';
import {currentNonCoreBase} from '../bases/state.mjs';
import {topicLevel} from '../doc-compiler/generated-levels.mjs';

export {withSourceTitle};

/**
 * Owner package recorded for the built-in topics. They ship inside the CLI
 * (assets/docs), not in @astryxdesign/core, so this is the CLI's own name —
 * unlike component discovery, whose built-ins belong to core.
 */
export const BUILTIN_DOCS_PACKAGE = CLI_PROVIDER_ID;

/** Conventional doc-file suffixes for an integration's topics. */
const INTEGRATION_DOC_SUFFIXES = ['.doc.ts', '.doc.mjs', '.doc.js'];

/** A topic name is a CLI argument and a URL segment; keep it to both. */
const TOPIC_NAME_RE = /^[\w-]+$/;

/**
 * Whether a `replaces` or `extends` names a route of the docs tree rather than
 * a flat topic: a topic name never holds a `/`, and a guide the tree places is
 * always read by a route that does.
 * @param {unknown} target
 * @returns {target is string}
 */
export function isGuideRoute(target) {
  return typeof target === 'string' && target.includes('/');
}

/**
 * What the integrations do to one guide the docs tree places, in configured
 * order: a replacement, and the extensions merged onto whatever is there.
 * Set on the guide's tree node where the project's tree is built.
 * @typedef {object} GuideOverlay
 * @property {DocsTopicRecord | null} replacement the doc readers get at the
 *   route instead of the guide; the last package configured wins
 * @property {Array<{package: string, path: string, providerId?: string}>} extensions
 *   every extension of the guide, in configured order, whether it was
 *   configured before or after a replacement: an extension adds to whatever
 *   answers its route
 * @property {string} [replacedPackage] the package of the replacement this one
 *   took over from, when the guide was replaced twice
 */

/**
 * @typedef {object} DocsTopicRecord A doc file discovered under a docs root.
 * @property {string} name
 * @property {string} package owner package
 * @property {string} [providerId] the owner's ProviderId, when it differs from
 *   the package name
 * @property {string} path absolute path to the doc file
 * @property {string} [title]
 * @property {string} [description]
 * @property {string|null} [category]
 * @property {string[]} [keywords] the search keywords the doc declares
 * @property {string} [replaces] topic this doc takes the place of
 * @property {string} [extendsTopic] topic this doc merges onto (`extends`)
 */

/**
 * @typedef {object} DocsTopicEntry A resolved topic in the catalog.
 * @property {string} name
 * @property {string} package owner package
 * @property {string} [providerId] the owner's ProviderId; the package name when
 *   absent. Links in the topic resolve against it.
 * @property {string} path absolute path to the doc file
 * @property {string} [title]
 * @property {string} [description]
 * @property {string|null} [category]
 * @property {string[]} [keywords] the search keywords the topic declares
 * @property {string} [replaces] the topic this one took the place of
 * @property {string} [replacedPackage] the package whose topic or guide this
 *   one took the place of
 * @property {Array<{package: string, path: string, providerId?: string}>} extensions
 *   overlays to merge onto the base doc, in the order their integrations were
 *   configured; each section an extension adds resolves its links against the
 *   extension's provider id (its package name when absent)
 * @property {string} [parent] the route of the namespace a tree guide sits in
 * @property {string} [route] a tree guide's route
 * @property {boolean} [tree] a guide that only the docs tree reads, by its
 *   route; never a flat topic
 */

/**
 * Discover the CLI's own topics.
 * @returns {Record<string, string>} topic name → absolute doc path
 */
export function discoverBuiltinTopics() {
  // These topics describe Core; they show only in a run whose base is Core.
  if (currentNonCoreBase()) return Object.create(null);
  return builtinTopicsForCore();
}

/**
 * The CLI's own topics as a run on Core reads them, whatever the run's base.
 * @returns {Record<string, string>} topic name → absolute doc path
 */
export function builtinTopicsForCore() {
  /** @type {Record<string, string>} */
  const topics = Object.create(null);
  if (!fs.existsSync(BUILTIN_DOCS_DIR)) return topics;
  for (const file of listDir(BUILTIN_DOCS_DIR)) {
    const match = file.match(BUILTIN_TOPIC_FILE_RE);
    if (match) topics[match[1]] = path.join(BUILTIN_DOCS_DIR, file);
  }
  return topics;
}

/**
 * The name an integration doc declares, whether it is placed (has
 * `placement`, so it is no topic or root namespace), and the generated level
 * its category puts it in when it is a flat topic (null for a placed doc or
 * a namespace, which sit in no level), as docs discovery reads the doc; null when
 * the doc does not load or parse, or names nothing. A doc of exported
 * literals is read as data ({@link readDocAsData}).
 *
 * @param {string} file an integration doc file
 * @returns {Promise<{name: string, placed: boolean, level: string | null} | null>}
 */
export async function integrationDocDeclaration(file) {
  let doc;
  try {
    doc = /** @type {any} */ (
      parseReadableDoc(await readDocAsData(file), path.basename(file))
    );
  } catch {
    return null;
  }
  if (typeof doc?.name !== 'string') return null;
  const placed = doc.placement != null;
  return {
    name: doc.name,
    placed,
    level: placed || doc.type === 'namespace' ? null : topicLevel(doc.category),
  };
}

/**
 * The CLI's own guide files: every flat topic and every doc in its docs tree,
 * without the dense, translated, and draft variants.
 *
 * @returns {string[]}
 */
export function builtinGuideFiles() {
  const files = Object.values(discoverBuiltinTopics());
  const tree = path.join(BUILTIN_DOCS_DIR, 'tree');
  if (fs.existsSync(tree)) {
    for (const file of listDir(tree).sort()) {
      if (BUILTIN_TOPIC_FILE_RE.test(file)) files.push(path.join(tree, file));
    }
  }
  return files;
}

/**
 * Load a topic doc from disk. A `.ts` doc is loaded through jiti, the rest
 * natively; both the historical `export const docs` and the stamped
 * `export default` forms are accepted, because core authors the first and the
 * integration guide documents the second.
 *
 * @param {string} file absolute path to a doc file
 * @returns {Promise<unknown>} the authored doc value
 */
export async function loadTopicModule(file) {
  const mod = await importDocModule(file);
  const doc = mod?.docs ?? mod?.default;
  if (doc == null) {
    throw new Error(
      `${path.basename(file)} exports no doc. A topic exports \`docs\` (or a default export).`,
    );
  }
  return doc;
}

/**
 * The doc `file` exports, as {@link loadTopicModule} gives it, read as data
 * when the file holds only exported literals (../doc-compiler/literal-doc.mjs),
 * so the read is the file alone; else imported.
 * @param {string} file absolute path to a doc file
 * @returns {Promise<unknown>} the authored doc value
 */
export async function readDocAsData(file) {
  return readLiteralDoc(file) ?? loadTopicModule(file);
}

/**
 * The CLI's own topics with what these integrations' docs add, in
 * configured order, each package's docs read with `read` and withdrawn as
 * the project's catalog withdraws them ({@link DocsCatalog#addDiscovered}).
 * Icon sets and issues are the project's (config/project.mjs docs); this
 * reads the doc files alone.
 * @param {Array<{name?: string, docs?: unknown} | null | undefined>} integrations
 * @param {{read?: (file: string) => Promise<unknown>}} [options] `read`: how
 *   a doc file gives its value; {@link readDocAsData} by default
 * @returns {Promise<DocsCatalog>}
 */
export async function integrationDocsCatalog(
  integrations,
  {read = readDocAsData} = {},
) {
  const catalog = DocsCatalog.fromBuiltins();
  for (const [at, integration] of integrations.entries()) {
    if (!integration?.docs) continue;
    try {
      catalog.addDiscovered(
        await discoverIntegrationDocs(
          /** @type {{name: string, docs: string}} */ (integration),
          {read},
        ),
        {package: integration.name ?? '', rank: at + 1},
      );
    } catch {
      // A package whose docs fail to read adds none, as the project's
      // catalog withdraws it.
    }
  }
  return catalog;
}

/** Every block kind a section may hold, with the fields each one requires. */
const BLOCK_FIELDS = {
  prose: ['text'],
  heading: ['level', 'text'],
  code: ['lang', 'code'],
  table: ['headers', 'rows'],
  list: ['style', 'items'],
  'token-ref': ['topic', 'section'],
  // A read inlines it as the doc it names includes (spec:AST-047 FR9).
  reference: ['target'],
};

/**
 * Blocks that are valid authoring but require the compiled graph renderer: a
 * namespace doc's `blocks` hold them, a topic section does not.
 */
export const GRAPH_BLOCK_TYPES = new Set(['workflow', 'collection']);

/**
 * Doc fields only the docs tree reads. A flat topic that sets one fails to
 * load; a guide the tree places may set `placement` (spec:AST-046).
 */
export const GRAPH_ONLY_FIELDS = ['placement', 'aliases', 'audience'];

/**
 * Fields a block kind may carry but does not need. Kept per kind rather than
 * globally: only a code block renders a `label`, so allowing it everywhere
 * would wave through the misspellings this check exists to catch.
 */
/** @type {Record<string, string[]>} */
const OPTIONAL_BLOCK_FIELDS = {
  code: ['label'],
  reference: ['projection', 'presentation'],
};

/**
 * Fields whose value has to be one of a set, because the renderer indexes on
 * it. An unlisted heading level renders at the wrong depth and an unlisted
 * list style resolves to undefined, so the value is checked, not just its
 * presence.
 */
const BLOCK_FIELD_VALUES = {
  heading: {level: [3, 4, 5, 6]},
  list: {style: ['ordered', 'unordered', 'do', 'dont']},
  reference: {presentation: ['summary', 'compact', 'full']},
};

/** The parts of a doc a reference block's `projection` may select. */
const PROJECTION_FIELDS = ['fields', 'sections'];

/** Keys a section may carry. */
const SECTION_FIELDS = [
  'id',
  'title',
  'category',
  'content',
  'previewType',
  'before',
  'after',
];

/**
 * The fields an extension section places itself with: the key of the base
 * section it goes before or after. Read only by a merge, never by a reader.
 */
export const SECTION_POSITION_FIELDS = ['before', 'after'];

/**
 * Check the fields the docs surfaces actually read. `parseDoc` is the outer
 * gate, but the reference-doc schema is a passthrough over `{name, type}` —
 * a doc with no `sections`, or a prose block whose `text` is misspelled,
 * passes it and reaches a reader as a missing section or a blank gap. Those
 * are hard to trace back from the rendered output, so they are caught here,
 * where the file that needs fixing can be named.
 *
 * @param {any} doc a parsed doc
 * @param {{placement?: boolean, cli?: boolean}} [options] `placement`: the doc
 *   is a guide the docs tree places, so its `placement` field is read, not
 *   rejected. `cli`: the doc is one the CLI ships, so it may hold images
 * @returns {string[]} problems, each already pointed at a place in the doc
 */
export function problemsInTopic(doc, {placement = false, cli = false} = {}) {
  // A namespace doc is valid authoring that only the docs tree reads. Said
  // plainly, instead of as the topic fields it does not have.
  if (doc?.type === 'namespace') {
    return [
      `"${doc.name}" is a namespace doc, which the docs tree reads, not the topic list. The CLI keeps its own in assets/docs/tree; an integration ships its namespace docs in its docs directory.`,
    ];
  }
  /** @type {string[]} */
  const problems = [];
  for (const field of ['name', 'title', 'description']) {
    if (typeof doc?.[field] !== 'string' || doc[field] === '') {
      problems.push(`${field}: expected a non-empty string`);
    }
  }
  if (typeof doc?.name === 'string' && !TOPIC_NAME_RE.test(doc.name)) {
    problems.push(
      `name: "${doc.name}" is not URL-safe. A topic name is its CLI argument and its docsite path, so it may hold only letters, digits, "_" and "-".`,
    );
  }
  for (const field of GRAPH_ONLY_FIELDS) {
    // A guide the docs tree places carries `placement`; the tree reads it.
    if (field === 'placement' && placement) continue;
    if (doc?.[field] != null) {
      problems.push(
        `${field}: requires the compiled graph reader and is not supported by legacy topic readers`,
      );
    }
  }
  if (!Array.isArray(doc?.sections) || doc.sections.length === 0) {
    problems.push('sections: expected at least one section');
    return problems;
  }

  doc.sections.forEach(
    (/** @type {any} */ section, /** @type {number} */ s) => {
      const at = `sections[${s}]`;
      if (typeof section?.title !== 'string' || section.title === '') {
        problems.push(`${at}.title: expected a non-empty string`);
      }
      for (const key of Object.keys(section ?? {})) {
        if (!SECTION_FIELDS.includes(key)) {
          problems.push(`${at}.${key}: not a field of a section`);
        }
      }
      for (const field of SECTION_POSITION_FIELDS) {
        const value = section?.[field];
        if (value != null && (typeof value !== 'string' || value === '')) {
          problems.push(
            `${at}.${field}: expected the key of a section, as \`--index\` shows it`,
          );
        }
      }
      if (section?.before != null && section?.after != null) {
        problems.push(
          `${at}: sets both \`before\` and \`after\`; a section goes in one place`,
        );
      }
      if (!Array.isArray(section?.content)) {
        problems.push(`${at}.content: expected an array of blocks`);
        return;
      }
      section.content.forEach(
        (/** @type {any} */ block, /** @type {number} */ b) => {
          const blockAt = `${at}.content[${b}]`;
          if (block?.type === 'image') {
            problems.push(
              ...(cli
                ? imageBlockProblems(block, blockAt, doc.name)
                : [`${blockAt}: ${IMAGE_IN_INTEGRATION_DOC}`]),
            );
            return;
          }
          if (block?.type === 'list' && Array.isArray(block.items)) {
            if (cli) {
              problems.push(...listItemProblems(block, blockAt, doc.name));
            } else if (block.items.some(isImageItem)) {
              problems.push(`${blockAt}: ${IMAGE_IN_INTEGRATION_DOC}`);
            }
          }
          const fields = /** @type {Record<string, string[]>} */ (BLOCK_FIELDS)[
            block?.type
          ];
          if (fields == null) {
            if (GRAPH_BLOCK_TYPES.has(block?.type)) {
              problems.push(
                `${blockAt}.type: ${JSON.stringify(block.type)} requires the compiled graph renderer and is not supported by legacy topic readers`,
              );
            } else {
              problems.push(
                `${blockAt}.type: ${JSON.stringify(block?.type)} is not one of ${Object.keys(BLOCK_FIELDS).join(', ')}`,
              );
            }
            return;
          }
          for (const field of fields) {
            const value = block[field];
            // Empty counts as missing, the way it does for the doc's own title: a
            // block whose text is '' passes every other check and renders as a gap.
            if (value == null) {
              problems.push(
                `${blockAt}.${field}: required for a ${block.type} block`,
              );
            } else if (typeof value === 'string' && value.trim() === '') {
              problems.push(`${blockAt}.${field}: expected a non-empty string`);
            } else if (Array.isArray(value) && value.length === 0) {
              problems.push(`${blockAt}.${field}: expected a non-empty array`);
            }
          }
          const allowedValues =
            /** @type {Record<string, Record<string, unknown[]>>} */ (
              BLOCK_FIELD_VALUES
            )[block.type] ?? {};
          for (const [field, values] of Object.entries(allowedValues)) {
            const value = block[field];
            if (value != null && !values.includes(value)) {
              problems.push(
                `${blockAt}.${field}: ${JSON.stringify(value)} is not one of ${values.join(', ')}`,
              );
            }
          }
          // A table's cells are read by column index, so a short row renders blank
          // cells and a long one drops its tail — both silently.
          if (
            block.type === 'table' &&
            Array.isArray(block.headers) &&
            Array.isArray(block.rows)
          ) {
            block.rows.forEach(
              (/** @type {any} */ row, /** @type {number} */ r) => {
                if (!Array.isArray(row)) {
                  problems.push(
                    `${blockAt}.rows[${r}]: expected an array of cells`,
                  );
                } else if (row.length !== block.headers.length) {
                  problems.push(
                    `${blockAt}.rows[${r}]: has ${row.length} cells but the table has ${block.headers.length} headers`,
                  );
                }
              },
            );
          }
          // An unknown key is almost always a misspelled required one, and it
          // would otherwise reach a reader as a block that renders nothing.
          const allowed = [
            'type',
            ...fields,
            ...(OPTIONAL_BLOCK_FIELDS[block.type] ?? []),
          ];
          for (const key of Object.keys(block)) {
            if (!allowed.includes(key)) {
              problems.push(
                `${blockAt}.${key}: not a field of a ${block.type} block`,
              );
            }
          }
          // A projection names the parts of the doc to include, so each part
          // it names is a non-empty list of names.
          if (block.type === 'reference' && block.projection != null) {
            const projection = block.projection;
            if (typeof projection !== 'object' || Array.isArray(projection)) {
              problems.push(
                `${blockAt}.projection: expected {fields?, sections?}, naming the parts of the doc to include`,
              );
            } else {
              for (const [key, names] of Object.entries(projection)) {
                if (!PROJECTION_FIELDS.includes(key)) {
                  problems.push(
                    `${blockAt}.projection.${key}: not a field of a projection`,
                  );
                } else if (
                  !Array.isArray(names) ||
                  names.length === 0 ||
                  names.some(
                    name => typeof name !== 'string' || name.trim() === '',
                  )
                ) {
                  problems.push(
                    `${blockAt}.projection.${key}: expected a non-empty array of names`,
                  );
                }
              }
            }
          }
        },
      );
    },
  );
  // Explicit authored IDs are a new opt-in contract and remain strict. Topics
  // that relied on 0.6.x title-only sections keep loading; the compiler assigns
  // deterministic fallback/suffixed keys for the additive index API.
  problems.push(...sectionKeyErrors(doc.sections));
  return problems;
}

/**
 * The fields the docs tree reads from a namespace doc an integration ships.
 * @param {any} doc
 * @returns {string[]}
 */
export function problemsInNamespace(doc) {
  /** @type {string[]} */
  const problems = [];
  for (const field of ['name', 'title', 'summary']) {
    if (typeof doc?.[field] !== 'string' || doc[field] === '') {
      problems.push(`${field}: expected a non-empty string`);
    }
  }
  const slots = doc?.slots;
  if (
    slots == null ||
    typeof slots !== 'object' ||
    Object.keys(slots).length === 0
  ) {
    problems.push('slots: expected at least one slot');
    return problems;
  }
  for (const [name, slot] of Object.entries(slots)) {
    if (typeof slot?.title !== 'string' || slot.title === '') {
      problems.push(`slots.${name}.title: expected a non-empty string`);
    }
    if (
      !Array.isArray(slot?.accepts?.kinds) ||
      slot.accepts.kinds.length === 0
    ) {
      problems.push(`slots.${name}.accepts.kinds: expected at least one kind`);
    }
  }
  return problems;
}

/**
 * Whether `dir` is a folder to list. A declared root that is a file is
 * reported by the root check; discovery finds nothing in it.
 * @param {string} dir
 */
function isFolder(dir) {
  try {
    return fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Every doc file under an integration's docs root, sorted: the files
 * {@link discoverIntegrationDocs} reads, and the skill places read for the
 * docs that declare a skill.
 * @param {string} docsDir
 * @returns {string[]}
 */
export function docsRootFiles(docsDir) {
  /** @type {string[]} */
  const files = [];
  /** @param {string} dirPath */
  function scanDir(dirPath) {
    for (const entry of listDirEntries(dirPath)) {
      if (entry.name === 'node_modules' || entry.name === '__tests__') continue;
      const full = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        scanDir(full);
      } else if (
        INTEGRATION_DOC_SUFFIXES.some(suffix => entry.name.endsWith(suffix))
      ) {
        files.push(full);
      }
    }
  }
  if (isFolder(docsDir)) scanDir(docsDir);
  return files.sort();
}

/**
 * Discover the topics contributed by a single loaded integration. Mirrors
 * `discoverIntegrationComponents`: walk the resolved root, take every
 * conventional doc file, and record what it declares. Unlike component
 * discovery this loads each doc, because a topic's name and its relationship
 * to an existing topic are fields inside the file.
 *
 * A namespace doc and a guide with `placement` go to the docs tree instead of
 * the topic list (spec:AST-046): they come back in `namespaces` and `guides`,
 * named by the integration's provider id.
 *
 * Errors are returned, not thrown: one unusable doc is reported as an issue
 * against its package while the rest of the CLI keeps working.
 *
 * @param {{name: string, docs?: string, providerId?: string}} integration a loaded integration
 * @param {{read?: (file: string) => Promise<unknown>}} [options] `read`: how
 *   a doc file gives its value; {@link loadTopicModule} by default
 * @returns {Promise<{records: DocsTopicRecord[], errors: Error[], namespaces: import('../doc-compiler/tree.mjs').TreeNamespaceInput[], guides: import('../doc-compiler/tree.mjs').TreeDocInput[]}>}
 */
export async function discoverIntegrationDocs(
  integration,
  {read = loadTopicModule} = {},
) {
  const docsDir = integration?.docs;
  /** @type {DocsTopicRecord[]} */
  const records = [];
  /** @type {Error[]} */
  const errors = [];
  /** @type {import('../doc-compiler/tree.mjs').TreeNamespaceInput[]} */
  const namespaces = [];
  /** @type {import('../doc-compiler/tree.mjs').TreeDocInput[]} */
  const guides = [];
  if (!docsDir || !isFolder(docsDir)) {
    return {records, errors, namespaces, guides};
  }
  const providerId = integration.providerId ?? integration.name;

  const files = docsRootFiles(docsDir);

  /** @type {Map<string, string>} */
  const seen = new Map();
  for (const file of files) {
    let doc;
    try {
      doc = parseReadableDoc(await read(file), path.basename(file), {
        cli: isCliDocFile(file),
      });
    } catch (err) {
      errors.push(
        new Error(
          `${path.relative(docsDir, file)}: ${/** @type {any} */ (err).message}`,
        ),
      );
      continue;
    }
    const relative = path.relative(docsDir, file);
    const source = `${integration.name}/${relative.split(path.sep).join('/')}`;
    if (/** @type {any} */ (doc)?.type === 'namespace') {
      const problems = problemsInNamespace(doc);
      if (problems.length > 0) {
        errors.push(
          new Error(
            `${relative} is not a usable namespace doc:\n${problems
              .map(problem => `  ${problem}`)
              .join('\n')}`,
          ),
        );
        continue;
      }
      namespaces.push({
        provider: integration.name,
        providerId,
        source,
        doc: /** @type {any} */ (doc),
      });
      continue;
    }
    const placed = /** @type {any} */ (doc)?.placement != null;
    const problems = problemsInTopic(doc, {
      placement: placed,
      cli: isCliDocFile(file),
    });
    if (problems.length > 0) {
      errors.push(
        new Error(
          `${relative} is not a usable topic:\n${problems
            .map(problem => `  ${problem}`)
            .join('\n')}`,
        ),
      );
      continue;
    }
    const parsed = /** @type {any} */ (doc);
    // Two files claiming one name would collapse into a single entry, and the
    // one that lost would never be reachable. Named here, where both files are.
    const topicKey = parsed.name.toLowerCase();
    const previous = seen.get(topicKey);
    if (previous) {
      errors.push(
        new Error(
          `${path.relative(docsDir, file)} and ${previous} both define the topic "${parsed.name}". Each topic name is a URL and a CLI argument, so they have to be unique.`,
        ),
      );
      continue;
    }
    seen.set(topicKey, path.relative(docsDir, file));
    if (placed) {
      if (parsed.replaces != null || parsed.extends != null) {
        errors.push(
          new Error(
            `${relative} is placed in the docs tree and also declares \`${parsed.replaces != null ? 'replaces' : 'extends'}\`. A placed guide has its own route; only a flat topic takes over or extends another.`,
          ),
        );
        continue;
      }
      guides.push({
        provider: integration.name,
        providerId,
        source,
        kind: 'generic',
        name: parsed.name,
        title: parsed.title,
        // Rendered once, where the tree is built (api/docs/_adapter.mjs).
        summary: parsed.description,
        ...(Array.isArray(parsed.keywords) ? {keywords: parsed.keywords} : {}),
        group: null,
        placement: parsed.placement,
        ref: {topicFile: file},
      });
      continue;
    }
    if (parsed.replaces != null && parsed.extends != null) {
      errors.push(
        new Error(
          `${path.relative(docsDir, file)} declares both \`replaces\` and \`extends\`. A topic either takes another's place or merges onto it.`,
        ),
      );
      continue;
    }
    records.push({
      name: parsed.name,
      package: integration.name,
      path: file,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category ?? null,
      ...(Array.isArray(parsed.keywords) ? {keywords: parsed.keywords} : {}),
      replaces: parsed.replaces,
      extendsTopic: parsed.extends,
      ...(providerId === integration.name ? {} : {providerId}),
    });
  }

  return {records, errors, namespaces, guides};
}

/**
 * Merge an extension onto a base topic: a section with a stable `id` replaces
 * the base section with the same `id`; legacy sections without IDs fall back to
 * title matching. A section with no match is added: before or after the
 * section whose key its `before` or `after` names, else at the end. The title
 * and description stay the base topic's: an extension adds to a topic, it never
 * renames it. A topic that `replaces` another is the one that renames.
 *
 * Keyed by section TITLE rather than by position, the way the localization
 * overlays are — position keying grafts an overlay onto whichever section
 * happens to share its index, so a partial or reordered overlay corrupts
 * everything after it (#2182).
 *
 * A section another package added is replaced only when one side's authored
 * `id` is the other's key or a title query the other answers. A title, or two
 * keys titles derive, never match it, so two packages that add sections with
 * one title both keep them.
 *
 * @param {any} base
 * @param {any} overlay
 * @param {MergeOptions} [options]
 * @returns {any} a new doc; neither input is mutated
 */
export function mergeTopic(base, overlay, options) {
  return mergeTopicReport(base, overlay, options).doc;
}

/**
 * @typedef {object} MergeOptions
 * @property {string} [contributor] the package that writes the overlay. A
 *   section it adds is marked with it. It replaces a section another package
 *   added only when one side's authored `id` is the other's key or a title
 *   query the other answers.
 */

/** The package whose extension added a merged section. */
const CONTRIBUTOR = Symbol('astryx.docs.contributor');

/**
 * The package whose extension added a merged section, or undefined for a
 * section of the topic itself, including one a package replaced.
 * @param {any} section
 * @returns {string | undefined}
 */
export function sectionContributor(section) {
  return section?.[CONTRIBUTOR];
}

/**
 * {@link mergeTopic}, also naming each `before` or `after` that found no
 * section: that section was added at the end instead.
 *
 * @param {any} base
 * @param {any} overlay
 * @param {MergeOptions} [options]
 * @returns {{doc: any, unplaced: Array<{section: string, field: 'before' | 'after', key: string}>}}
 */
export function mergeTopicReport(base, overlay, {contributor} = {}) {
  const sections = [...(base.sections ?? [])];
  /** @type {Array<{section: string, field: 'before' | 'after', key: string}>} */
  const unplaced = [];

  for (const authored of overlay.sections ?? []) {
    const authoredSection = withoutPosition(authored);
    const at = findMergeTarget(sections, authoredSection, contributor);
    if (at === -1) {
      // An added section belongs to its package: no other package's section
      // replaces it by title.
      const section = withContributor(authoredSection, contributor);
      const field = authored.before != null ? 'before' : 'after';
      const key = authored[field];
      if (typeof key !== 'string') {
        sections.push(section);
        continue;
      }
      const anchor = sections.findIndex(
        candidate => sectionKey(candidate) === key || candidate.id === key,
      );
      if (anchor === -1) {
        unplaced.push({section: sectionKey(section), field, key});
        sections.push(section);
      } else if (field === 'before') {
        // Placed just before a section another was placed `after`, it joins
        // that section's group, so later sections placed there follow both.
        if (sections[anchor][PLACED_AFTER] != null) {
          Object.defineProperty(section, PLACED_AFTER, {
            value: sections[anchor][PLACED_AFTER],
            configurable: true,
          });
        }
        sections.splice(anchor, 0, section);
      } else {
        // Sections placed after one key keep their order, across every
        // extension merged onto the topic: each goes after every section
        // placed there before it, and after the sections placed after those.
        const group = new Set([key]);
        let at = anchor + 1;
        while (at < sections.length && group.has(sections[at][PLACED_AFTER])) {
          group.add(sectionKey(sections[at]));
          at += 1;
        }
        Object.defineProperty(section, PLACED_AFTER, {
          value: key,
          configurable: true,
        });
        sections.splice(at, 0, section);
      }
    } else {
      // A legacy extension that replaces a section which has since gained a
      // stable ID keeps that ID, so readers addressing it keep working. A
      // replacing section keeps the place of the one it replaces.
      const replaced = sections[at];
      // A section that takes the place of one the topic itself holds leaves
      // that place open to later packages, so the last package configured
      // wins it. One that takes the place of a package's section belongs to
      // the package that wrote it.
      const section =
        replaced[CONTRIBUTOR] == null
          ? authoredSection
          : withContributor(authoredSection, contributor);
      const replacing =
        section.id == null && replaced.id != null
          ? withSourceTitle({...section, id: replaced.id}, sourceTitle(section))
          : section;
      // It also keeps the place an earlier `after` gave the one it replaces,
      // so sections placed after that key later still follow it.
      if (replaced[PLACED_AFTER] != null) {
        const placed =
          replacing === section ? withoutPosition({...section}) : replacing;
        copyOwnSymbols(section, placed);
        Object.defineProperty(placed, PLACED_AFTER, {
          value: replaced[PLACED_AFTER],
          configurable: true,
        });
        sections[at] = placed;
      } else {
        sections[at] = replacing;
      }
    }
  }
  return {doc: {...base, sections}, unplaced};
}

/**
 * Does a section answer an authored id: is the id its key, or a fragment of
 * its authored title?
 * @param {any} section
 * @param {string} id
 * @returns {boolean}
 */
function answers(section, id) {
  return sectionKey(section) === id || answersTitleQuery(section, id);
}

/**
 * A copy of a section marked with the package that added it.
 * @param {any} section
 * @param {string | undefined} contributor
 * @returns {any}
 */
function withContributor(section, contributor) {
  if (contributor == null) return section;
  const marked = copyOwnSymbols(section, {...section});
  marked[CONTRIBUTOR] = contributor;
  return marked;
}

/** The key a merged section was placed `after`, so later ones follow it. */
const PLACED_AFTER = Symbol('astryx.docs.placedAfter');

/**
 * A section without the fields that place it; readers never see them.
 * @param {any} section
 * @returns {any}
 */
export function withoutPosition(section) {
  if (section?.before == null && section?.after == null) return section;
  const {before: _before, after: _after, ...rest} = section;
  return copyOwnSymbols(section, rest);
}

/**
 * Copy each own symbol of a section (the provider, contributor, and
 * authored-title marks) that the copy does not have yet. A spread drops the
 * marks that are not enumerable.
 * @param {any} from
 * @param {any} to
 * @returns {any} `to`
 */
function copyOwnSymbols(from, to) {
  for (const symbol of Object.getOwnPropertySymbols(from)) {
    if (Object.prototype.hasOwnProperty.call(to, symbol)) continue;
    Object.defineProperty(
      to,
      symbol,
      /** @type {PropertyDescriptor} */ (
        Object.getOwnPropertyDescriptor(from, symbol)
      ),
    );
  }
  return to;
}

/**
 * The base section an extension section replaces. A stable ID matches first.
 * Otherwise the exact title matches when at least one side has no ID: the
 * migration window in which the base or the extension adopts stable IDs
 * before the other does. Two different authored IDs stay distinct even under
 * one title. A section another package added matches only when one side's
 * authored ID is the other's key or a title query the other answers, never
 * by title alone or two derived keys.
 *
 * @param {any[]} sections
 * @param {any} section
 * @param {string | undefined} contributor
 * @returns {number}
 */
function findMergeTarget(sections, section, contributor) {
  const title = sourceTitle(section);
  const key = sectionKey(section);
  // Across packages, an authored id is the only address: a section matches
  // another package's section when one side's authored id is the other's key,
  // or a title query the other's title answers. Keeping such a pair would let
  // a title lookup shadow the id, which section keys refuse.
  /** @param {any} candidate */
  const addressedById = candidate =>
    (section.id != null && answers(candidate, section.id)) ||
    (candidate.id != null && answers(section, candidate.id));
  /** @param {(candidate: any) => boolean} test */
  const find = test =>
    sections.findIndex(
      candidate =>
        (candidate[CONTRIBUTOR] == null ||
          candidate[CONTRIBUTOR] === contributor ||
          addressedById(candidate)) &&
        test(candidate),
    );
  // A section is addressed by its key: an authored id, or the key its title
  // derives, which is the key the topic's index shows. Matching on it means an
  // extension never appends a second section under a key already in use.
  const byKey = () => find(candidate => sectionKey(candidate) === key);
  const legacyTitleMatch = () =>
    find(candidate => candidate.id == null && sourceTitle(candidate) === title);
  if (section.id != null) {
    const byId = byKey();
    return byId === -1 ? legacyTitleMatch() : byId;
  }
  const legacy = legacyTitleMatch();
  if (legacy !== -1) return legacy;
  const sameTitle = find(candidate => sourceTitle(candidate) === title);
  if (sameTitle !== -1) return sameTitle;
  // A base section retitled later keeps its old key as its `id`, so an
  // extension that still names it by the old title finds it by that id. A
  // title variant of a section with no id stays a separate section.
  return find(candidate => candidate.id === key);
}

/**
 * A component a link can name: its owner's provider id, package, and name,
 * and the doc file that describes it.
 * @typedef {object} LinkableComponent
 * @property {string} providerId
 * @property {string} package
 * @property {string} name
 * @property {string | null} docPath
 * @property {string} [replaces] the Core component whose name it answers to
 *   in unqualified lookups (spec:AST-035 FR11)
 */

/**
 * A page or block template a link can name, by the id `astryx template` takes.
 * @typedef {object} LinkableTemplate
 * @property {string} providerId
 * @property {string} package
 * @property {'page' | 'block'} type
 * @property {string} id
 * @property {string} name
 * @property {string} [displayName]
 * @property {string} [description]
 * @property {string} [replaces] the Core template id it answers to in
 *   unqualified lookups
 */

/**
 * The component and template docs links can name (spec:AST-047 FR9). No docs
 * tree holds them, so a catalog carries the records the project reads.
 * @typedef {{components: LinkableComponent[], templates: LinkableTemplate[]}} LinkableContributions
 */

/**
 * Every topic a project can read, and the relationships between them.
 *
 * Insertion order is the read order: the built-in topics in discovery order,
 * then whatever the configured integrations add, in the order they are
 * configured. A replacement keeps the position of the topic it replaced, so
 * "the first topic" stays stable for a reader that opens it by default.
 */
export class DocsCatalog {
  /** @type {Map<string, DocsTopicEntry>} */
  #topics = new Map();
  /** @type {(() => Promise<LinkableContributions>) | null} */
  #contributions = null;
  /** @type {Promise<LinkableContributions> | null} */
  #contributionsLoaded = null;
  /** old topic names, each pointing at the topic that replaced it */
  #aliases = new ReplacementAliases(name => name.toLowerCase());
  /** @type {Array<{namespaces: import('../doc-compiler/tree.mjs').TreeNamespaceInput[], guides: import('../doc-compiler/tree.mjs').TreeDocInput[]}>} */
  #treeInputs = [];
  /** @type {Array<{package: string, message: string}>} */
  #issues = [];
  /** @type {DocsTopicRecord[]} every doc that targets a route, in order */
  #guideTargeters = [];

  /**
   * Record a doc that replaces or extends a guide the docs tree places, by
   * its route. Whether the route holds such a guide, under that route or one
   * it moved from, is known only once the tree is built, so the project tree
   * applies each record there, in configured order ({@link GuideOverlay}); a
   * route that holds none applies nothing.
   * @param {DocsTopicRecord} record
   * @returns {import('../integrations/issue').AstryxIntegrationIssue | null}
   */
  #targetGuide(record) {
    this.#guideTargeters.push(record);
    return null;
  }

  /**
   * Every doc that replaces or extends a guide by its route, in configured
   * order, so a check can name a route that holds no guide.
   * @returns {ReadonlyArray<DocsTopicRecord>}
   */
  get guideTargeters() {
    return this.#guideTargeters;
  }

  /**
   * Record a doc file a package ships that did not load. Its package's docs
   * are withdrawn; readers name the package so an author knows where to look.
   * @param {{package: string, message: string}} issue
   */
  addIssue(issue) {
    this.#issues.push(issue);
  }

  /**
   * The doc files that did not load, by package.
   * @returns {ReadonlyArray<{package: string, message: string}>}
   */
  get issues() {
    return this.#issues;
  }

  /**
   * Add what one integration's docs discovery found
   * ({@link discoverIntegrationDocs}): its topics and tree inputs, or, when
   * any doc is unusable, none of them and each failure as an issue of the
   * catalog. A partial contribution is the state where a `replaces` silently
   * does nothing, so one unusable doc withdraws the package's docs.
   * @param {Awaited<ReturnType<typeof discoverIntegrationDocs>>} discovered
   * @param {{package: string, rank: number}} owner the package the catalog
   *   names in an issue, and the integration's place in configured order
   * @returns {import('../integrations/issue').AstryxIntegrationIssue[]} the
   *   issues of the package's docs, in order
   */
  addDiscovered({records, errors, namespaces, guides}, {package: pkg, rank}) {
    if (errors.length > 0) {
      for (const e of errors) {
        this.addIssue({package: pkg, message: e.message});
      }
      return errors.map(e => ({
        code: 'invalid_doc',
        severity: 'error',
        message: e.message,
      }));
    }
    /** @type {import('../integrations/issue').AstryxIntegrationIssue[]} */
    const issues = [];
    for (const record of records) {
      const issue = this.add(record);
      if (issue) issues.push(issue);
    }
    this.addTreeInputs({
      namespaces: namespaces.map(input => ({...input, rank})),
      guides: guides.map(input => ({...input, rank})),
    });
    return issues;
  }

  /**
   * Add the namespace docs and placed guides one integration ships to the
   * docs tree (spec:AST-046).
   * @param {{namespaces: import('../doc-compiler/tree.mjs').TreeNamespaceInput[], guides: import('../doc-compiler/tree.mjs').TreeDocInput[]}} inputs
   */
  addTreeInputs(inputs) {
    if (inputs.namespaces.length > 0 || inputs.guides.length > 0) {
      this.#treeInputs.push(inputs);
    }
  }

  /**
   * What the integrations add to the docs tree, in configured order.
   * @returns {ReadonlyArray<{namespaces: import('../doc-compiler/tree.mjs').TreeNamespaceInput[], guides: import('../doc-compiler/tree.mjs').TreeDocInput[]}>}
   */
  get treeInputs() {
    return this.#treeInputs;
  }

  /**
   * Say where links find component, page, and block docs: the records
   * `astryx component` and `astryx template` read, loaded on first use.
   * @param {() => Promise<LinkableContributions>} load
   */
  setContributions(load) {
    this.#contributions = load;
    this.#contributionsLoaded = null;
  }

  /**
   * The component and template docs links can name, or null when nothing set
   * them, so no link to one resolves.
   * @returns {Promise<LinkableContributions | null>}
   */
  contributions() {
    if (!this.#contributions) return Promise.resolve(null);
    this.#contributionsLoaded ??= this.#contributions();
    return this.#contributionsLoaded;
  }

  /**
   * Seed a catalog with the CLI's own topics.
   * @param {Record<string, string>} [builtins] topic name → absolute path
   * @returns {DocsCatalog}
   */
  static fromBuiltins(builtins = discoverBuiltinTopics()) {
    const catalog = new DocsCatalog();
    for (const [name, file] of Object.entries(builtins)) {
      catalog.#topics.set(name.toLowerCase(), {
        name,
        package: BUILTIN_DOCS_PACKAGE,
        path: file,
        extensions: [],
      });
    }
    return catalog;
  }

  /**
   * Add one integration-contributed doc, honoring what it declares. Returns
   * the issue it caused, or null when it applied cleanly — the caller owns
   * routing (an `error` skips the contribution, a `warning` keeps it).
   *
   * @param {DocsTopicRecord} record
   * @returns {import('../integrations/issue').AstryxIntegrationIssue | null}
   */
  add(record) {
    if (record.extendsTopic != null) {
      const target = this.resolve(record.extendsTopic);
      if (!target && isGuideRoute(record.extendsTopic)) {
        return this.#targetGuide(record);
      }
      if (!target) {
        return {
          code: 'invalid_doc',
          severity: 'error',
          message: `"${record.name}" extends "${record.extendsTopic}", which is not a topic in this project.`,
        };
      }
      target.extensions.push({
        package: record.package,
        path: record.path,
        ...(record.providerId ? {providerId: record.providerId} : {}),
      });
      return null;
    }

    if (record.replaces != null) {
      const target = this.resolve(record.replaces);
      if (!target && isGuideRoute(record.replaces)) {
        return this.#targetGuide(record);
      }
      if (!target) {
        return {
          code: 'invalid_doc',
          severity: 'error',
          message: `"${record.name}" replaces "${record.replaces}", which is not a topic in this project.`,
        };
      }
      /** @type {import('../integrations/issue').AstryxIntegrationIssue | null} */
      let warning = null;
      if (target.package !== BUILTIN_DOCS_PACKAGE) {
        // Two integrations replacing one topic is a real configuration, not a
        // broken one: the later-configured package wins, the way the last
        // writer does everywhere else. Both are named so the loser is visible.
        warning = {
          code: 'duplicate_doc',
          severity: 'warning',
          message: `Topic "${record.replaces}" is replaced by both ${target.package} and ${record.package}. ${record.package} is configured later, so it wins.`,
        };
      }
      // The replacement takes the base topic's slot, so a reader that opens
      // the first topic (or the nth) sees the same one it did before.
      const replaced = target.name;
      const replacedKey = replaced.toLowerCase();
      const replacementKey = record.name.toLowerCase();
      this.#replaceAt(replacedKey, {
        name: record.name,
        package: record.package,
        path: record.path,
        title: record.title,
        description: record.description,
        category: record.category,
        ...(record.keywords ? {keywords: record.keywords} : {}),
        replaces: replaced,
        // The package whose topic it took over: an earlier replacement's, when
        // the topic was already replaced.
        replacedPackage: target.package,
        ...(record.providerId ? {providerId: record.providerId} : {}),
        // An extension adds to the topic a reader reads under the name it
        // extends, so it carries over to the replacement: otherwise configured
        // order alone would decide whether its sections show (a theme
        // package's sections on `theme` would vanish in an app whose base
        // library, configured later, replaces `theme`).
        extensions: [...target.extensions],
      });
      if (replacementKey !== replacedKey) {
        this.#aliases.record(replacedKey, replacementKey);
      }
      return warning;
    }

    const topicKey = record.name.toLowerCase();
    const existing = this.#topics.get(topicKey);
    if (existing) {
      return {
        code: 'invalid_doc',
        severity: 'error',
        message: `Topic "${record.name}" is already provided by ${existing.package}. Give it another name, or declare \`replaces: '${record.name}'\` to take its place.`,
      };
    }
    this.#topics.set(topicKey, {
      name: record.name,
      package: record.package,
      path: record.path,
      title: record.title,
      description: record.description,
      category: record.category,
      ...(record.keywords ? {keywords: record.keywords} : {}),
      ...(record.providerId ? {providerId: record.providerId} : {}),
      extensions: [],
    });
    return null;
  }

  /**
   * Every other name a topic answers to, lowercased: the names of the topics
   * it replaced, directly or through a chain of replacements. `resolve` finds
   * the topic by each of them.
   * @param {DocsTopicEntry} entry
   * @returns {string[]}
   */
  aliasesOf(entry) {
    return this.#aliases.aliasesOf(entry.name);
  }

  /**
   * Look a topic up by name, case-insensitively, following the alias a renamed
   * replacement left behind.
   * @param {unknown} name
   * @returns {DocsTopicEntry | undefined}
   */
  resolve(name) {
    if (typeof name !== 'string') return undefined;
    const key = this.#aliases.resolve(name, each => this.#topics.has(each));
    return key == null ? undefined : this.#topics.get(key);
  }

  /** @returns {string[]} every topic name, in read order */
  names() {
    return [...this.#topics.values()].map(entry => entry.name);
  }

  /** @returns {DocsTopicEntry[]} every topic, in read order */
  entries() {
    return [...this.#topics.values()];
  }

  /**
   * Swap an entry in place, preserving its position in the read order.
   * @param {string} name
   * @param {DocsTopicEntry} entry
   */
  #replaceAt(name, entry) {
    /** @type {Map<string, DocsTopicEntry>} */
    const next = new Map();
    for (const [key, value] of this.#topics) {
      if (key === name.toLowerCase()) next.set(entry.name.toLowerCase(), entry);
      else next.set(key, value);
    }
    this.#topics = next;
  }
}
