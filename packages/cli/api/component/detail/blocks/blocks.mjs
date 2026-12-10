// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `component.detail.blocks` leaf — a component's example/related blocks.
 *
 * @input  a component name + the project cwd
 * @output the `component.detail.blocks` envelope (showcase, examples, related)
 * @position api/component/detail/blocks (projection leaf; routed by component.mjs)
 */

import * as path from 'node:path';
import {findRelatedBlocks, pkgOf} from '../../../template/template.mjs';

/**
 * Project a component's related blocks into the `component.detail.blocks`
 * envelope, splitting them into the hero showcase, component-specific examples,
 * and broader related blocks.
 * @param {string} componentName
 * @param {string} cwd - project to discover blocks from; never the process cwd
 * @param {string} ownerPackage - the npm package that owns the component
 * @returns {Promise<import('../../component.type.mjs').ComponentDetailBlocksResponse>}
 */
export async function componentDetailBlocks(componentName, cwd, ownerPackage) {
  const allBlocks = await findRelatedBlocks(componentName, cwd);
  const toEntry = (/** @type {any} */ b) => ({
    name: b.dirName,
    package: pkgOf(b),
    displayName: b.name,
    description: b.description,
    isShowcase: b.isShowcase ?? false,
    category: b.category,
    isReady: b.isReady !== false,
  });

  // Examples: blocks in the component's own directory, or
  // componentsUsed match for sub-components without a directory, plus the
  // blocks that name the component in alsoExampleFor or alsoShowcaseFor.
  const ownDir = allBlocks.filter(
    (/** @type {any} */ b) => path.basename(b.category) === componentName,
  );
  const primary =
    ownDir.length > 0
      ? ownDir
      : allBlocks.filter(b => b.componentsUsed?.some(c => c === componentName));
  const alsoShowcase = allBlocks.filter(b =>
    b.alsoShowcaseFor?.includes(componentName),
  );
  const alsoExample = allBlocks.filter(b =>
    b.alsoExampleFor?.includes(componentName),
  );
  const examples = [...new Set([...primary, ...alsoExample, ...alsoShowcase])];
  const exampleSet = new Set(examples.map(b => b.dirName));

  // Showcase: the component's own hero example, else a block that names the
  // component in alsoShowcaseFor. A block that names it only in
  // alsoExampleFor never takes the hero slot.
  const showcaseBlock =
    primary.find(b => b.isShowcase) || alsoShowcase[0] || null;

  // Related: everything else that uses this component but isn't
  // primarily about it (e.g. a Dialog block that has a Button).
  const related = allBlocks.filter(b => !exampleSet.has(b.dirName));

  return {
    type: 'component.detail.blocks',
    package: ownerPackage,
    data: {
      component: componentName,
      showcase: showcaseBlock ? toEntry(showcaseBlock) : null,
      examples: examples.filter(b => b !== showcaseBlock).map(toEntry),
      related: related.map(toEntry),
    },
  };
}
