// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Hook doc formatting — render HookDoc objects to text
 *
 * Mirrors component-format.mjs conventions:
 * - Full: markdown with ## sections, import block, tables, best practices
 * - Compact: markdown with import block, params table, abbreviated practices
 * - Brief: signature line with import hint, description, key params
 */

import {
  discoverHooks,
  findHookDoc,
} from '../../../foundation/discovery/hook-discovery.mjs';
import {loadDocs} from '../../../foundation/discovery/component-loader.mjs';
import {
  formatAccessibility,
  formatBestPractices,
  formatBrief,
  formatCompact,
  formatFull,
  mdCell,
} from './component-format.mjs';

/**
 * Whether a hook doc documents its options as `props`, as a component doc
 * does, with no `params` or `returns`. A read of such a doc prints it the
 * way a component read does, so its description, props and examples show.
 * @param {any} docs
 * @returns {boolean}
 */
function isPropsShaped(docs) {
  return (
    Array.isArray(docs.props) && !('params' in docs) && !('returns' in docs)
  );
}

/**
 * Build a signature string from hook docs.
 * e.g. 'useFocusTrap(options: UseFocusTrapOptions): { containerRef, focusFirst }'
 * @param {any} docs
 * @returns {string}
 */
export function buildSignature(docs) {
  const name = docs.name;

  // Build params string — only top-level params (skip options.foo nested params)
  const topParams = (docs.params || []).filter(
    (/** @type {any} */ p) => !p.name.includes('.'),
  );
  const paramStr = topParams
    .map((/** @type {any} */ p) => {
      const opt = p.required ? '' : '?';
      return `${p.name}${opt}: ${p.type}`;
    })
    .join(', ');

  // Build return type
  const returns = docs.returns || [];
  let returnStr;
  if (returns.length === 0) {
    returnStr = 'void';
  } else if (returns.length === 1 && returns[0].name === 'value') {
    returnStr = returns[0].type;
  } else {
    returnStr = `{ ${returns.map((/** @type {any} */ r) => r.name).join(', ')} }`;
  }

  return `${name}(${paramStr}): ${returnStr}`;
}

/**
 * Format a parameters table (matches component props table style).
 * @param {any[]} [params]
 * @returns {string}
 */
function formatParamsTable(params) {
  if (!params || params.length === 0) return '';
  /** @type {string[]} */
  const lines = [];
  lines.push('| Param | Type | Default | Description |');
  lines.push('|---|---|---|---|');
  for (const p of params) {
    const def = p.default ? `\`${mdCell(p.default)}\`` : '-';
    const req = p.required ? ' **(required)**' : '';
    lines.push(
      `| \`${mdCell(p.name)}\` | \`${mdCell(p.type)}\` | ${def} | ${mdCell(p.description)}${req} |`,
    );
  }
  return lines.join('\n');
}

/**
 * Format a returns table.
 * @param {any[]} [returns]
 * @returns {string}
 */
function formatReturnsTable(returns) {
  if (!returns || returns.length === 0) return '';
  /** @type {string[]} */
  const lines = [];
  lines.push('| Field | Type | Description |');
  lines.push('|---|---|---|');
  for (const r of returns) {
    lines.push(
      `| \`${mdCell(r.name)}\` | \`${mdCell(r.type)}\` | ${mdCell(r.description)} |`,
    );
  }
  return lines.join('\n');
}

/**
 * The `## Parameters` section: what the hook takes, one row per parameter. A
 * hook read prints it, and so does a component read that resolves to a hook.
 * @param {any} docs
 * @returns {string[]}
 */
export function formatHookParameters(docs) {
  if (!docs.params?.length) return [];
  return ['## Parameters\n', formatParamsTable(docs.params) + '\n'];
}

/**
 * The `## Returns` section: what the hook returns, one row per field. A hook
 * read prints it, and so does a component read that resolves to a hook.
 * @param {any} docs
 * @returns {string[]}
 */
export function formatHookReturns(docs) {
  if (!docs.returns?.length) return [];
  return ['## Returns\n', formatReturnsTable(docs.returns) + '\n'];
}

/**
 * The `## Import` block a hook read prints, or nothing without an import.
 * @param {string} name
 * @param {string | undefined} importPath
 * @returns {string[]}
 */
function formatHookImport(name, importPath) {
  if (!importPath) return [];
  return [
    '## Import\n',
    `\`\`\`tsx\nimport { ${name} } from '${importPath}';\n\`\`\`\n`,
  ];
}

/**
 * Format full hook docs (default mode).
 * Matches component formatFull structure:
 *   # Name, description, import, best practices, params, returns
 * @param {any} docs
 * @param {string} [importPath] - the caller's import when the doc names none
 * @returns {string}
 */
export function formatHookFull(docs, importPath) {
  if (isPropsShaped(docs)) {
    // The component read prints the usage text in place of the description;
    // the whole hook read prints both, description first.
    const usage = docs.usage?.description;
    const both =
      usage && docs.description && usage !== docs.description
        ? {
            ...docs,
            usage: {
              ...docs.usage,
              description: `${docs.description}\n\n${usage}`,
            },
          }
        : docs;
    return formatFull(both, {importHint: docs.importPath});
  }
  /** @type {string[]} */
  const sections = [];

  sections.push(`# ${docs.name}\n`);

  const desc = docs.usage?.description || '';
  if (desc) sections.push(desc + '\n');

  sections.push(...formatHookImport(docs.name, importPath || docs.importPath));

  // Best Practices (same position as component format)
  sections.push(...formatBestPractices(docs.usage?.bestPractices));

  sections.push(...formatAccessibility(docs.usage?.accessibility));

  sections.push(...formatHookParameters(docs));

  sections.push(...formatHookReturns(docs));

  return sections.join('\n');
}

/**
 * Format compact hook docs for LLM consumption.
 * Matches component formatCompact structure:
 *   # Name, description, ## Import, ## Best Practices, ## Parameters, ## Returns
 * @param {any} docs
 * @param {string} [importPath]
 * @param {{propsCommand?: string | null, fullCommand?: string | null}} [options]
 *   - for a hook documented with props: the commands its short answer names,
 *   as a component read's does
 * @returns {string}
 */
export function formatHookCompact(docs, importPath, options = {}) {
  // The caller's fallback import names the hooks entry point, which a hook
  // documented with a component (useTableSelection) is not exported from.
  if (isPropsShaped(docs))
    return formatCompact(docs, docs.name, docs.importPath, options);
  /** @type {string[]} */
  const sections = [];

  sections.push(`# ${docs.name}\n`);

  // Description
  const desc = docs.usage?.description || '';
  if (desc) sections.push(desc + '\n');

  sections.push(...formatHookImport(docs.name, importPath || docs.importPath));

  // Best Practices (matches component compact)
  sections.push(...formatBestPractices(docs.usage?.bestPractices));

  sections.push(...formatAccessibility(docs.usage?.accessibility));

  sections.push(...formatHookParameters(docs));

  sections.push(...formatHookReturns(docs));

  // Related components (compact footer)
  /** @type {string[]} */
  const relatedParts = [];
  if (docs.relatedComponents?.length) {
    relatedParts.push(`Components: ${docs.relatedComponents.join(', ')}`);
  }
  if (docs.relatedHooks?.length) {
    relatedParts.push(`Hooks: ${docs.relatedHooks.join(', ')}`);
  }
  if (relatedParts.length) {
    sections.push('## Related\n');
    for (const part of relatedParts) sections.push(part);
    sections.push('');
  }

  return sections.join('\n');
}

/**
 * Format a brief, LLM-optimized hook summary.
 * Matches component formatBrief conventions:
 *   signature  <- from 'import/path'
 *   description
 *   key params
 * @param {any} docs
 * @returns {string}
 */
export function formatHookBrief(docs) {
  if (isPropsShaped(docs)) return formatBrief(docs, docs.name, docs.importPath);
  /** @type {string[]} */
  const output = [];

  // Signature line with import hint (matches component brief)
  const sig = buildSignature(docs);
  const imp = docs.importPath;
  output.push(imp ? `${sig}  <- from '${imp}'` : sig);

  // Description (shortened, matches component brief)
  const desc = docs.usage?.description || '';
  if (desc) {
    const shortDesc = desc.length > 80 ? desc.slice(0, 77) + '...' : desc;
    output.push(`  ${shortDesc}`);
  }

  // Related components (compact)
  if (docs.relatedComponents?.length) {
    output.push(`  Related: ${docs.relatedComponents.join(', ')}`);
  }

  // Key params (matches component brief 'prop, prop' line)
  const paramNames = (docs.params || [])
    .filter((/** @type {any} */ p) => !p.name.includes('.'))
    .map((/** @type {any} */ p) =>
      p.required ? `${p.name}: ${p.type.split('|')[0].trim()}` : p.name,
    );
  if (paramNames.length > 0) {
    output.push(`  ${paramNames.join(', ')}`);
  }

  return output.join('\n') + '\n';
}

/**
 * Format brief summaries for ALL hooks in one output.
 * Matches component formatBriefAll: group headers with ##.
 * @param {string} coreDir
 * @returns {Promise<string>}
 */
export async function formatHookBriefAll(coreDir) {
  const hooks = discoverHooks(coreDir);
  /** @type {string[]} */
  const output = [];

  for (const [category, hookNames] of Object.entries(hooks)) {
    output.push(`## ${category}\n`);
    for (const hookName of hookNames) {
      const docPath = findHookDoc(coreDir, hookName);
      if (docPath) {
        try {
          const docs = await loadDocs(docPath, {root: 'hooks'});
          output.push(formatHookBrief(docs));
        } catch {
          output.push(`${hookName}\n  (no docs)\n`);
        }
      } else {
        output.push(`${hookName}\n  (no docs)\n`);
      }
    }
  }

  return output.join('\n');
}

/**
 * Format only the parameters table (matches component formatProps).
 * @param {any} docs
 * @returns {string}
 */
export function formatHookParams(docs) {
  if (docs.params?.length) return formatHookParameters(docs).join('\n');
  return `No parameters documentation found for ${docs.name}.\n`;
}
