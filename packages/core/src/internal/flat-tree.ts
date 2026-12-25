// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * @file flat-tree.ts
 * @input Core's flat-tree helpers
 * @output `@astryxdesign/core/internal/flat-tree`: parentAcrossShadow,
 *   containsAlongFlatTree and the cross-window node checks isNode,
 *   isDocument and isShadowRoot, re-exported by name for Charts
 * @position An internal entry for Astryx's own packages, outside the public
 *   API and its compatibility promise, versioned in lockstep with Core, and
 *   allowed only in Core, Lab and Charts by
 *   `@astryx/no-core-internal-import`.
 *   Named re-exports only.
 *
 * SYNC: When modified, update scripts/sync-exports.js.
 */
export {containsAlongFlatTree, parentAcrossShadow} from '../utils/flatTree';
export {isDocument, isNode, isShadowRoot} from '../utils/nodeType';
