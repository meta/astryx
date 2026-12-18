// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input The hierarchy a treegrid binding declares for its body rows.
 * @output DOM checks for row depth, sibling position, and expansion state.
 * @position Treegrid contract slice; shared table and keyboard checks stay separate.
 */

import type {Expectation} from '../contract';

export interface TreegridHierarchyFacts {
  /** Body rows in order. For each, the binding supplies a `row-<index>` relation. */
  readonly rows: readonly {
    readonly level: number;
    readonly position: number;
    readonly setSize: number;
    /** Null for a leaf; otherwise the branch's current expanded state. */
    readonly expanded: boolean | null;
  }[];
}

export const TREEGRID_HIERARCHY_EXPECTATIONS: readonly Expectation<TreegridHierarchyFacts>[] =
  [
    {
      id: 'treegrid.row.hierarchy',
      outcome:
        'Each body row exposes its depth and place among its siblings; only branches expose whether they are expanded.',
      sources: [
        {
          standard: 'wcag',
          id: '1.3.1',
          name: 'Info and Relationships',
          level: 'A',
          url: 'https://www.w3.org/WAI/WCAG22/Understanding/info-and-relationships.html',
        },
        {
          standard: 'apg',
          pattern: 'treegrid',
          requirement:
            'An expandable row exposes its expansion state; rows that do not control the display of child rows do not expose aria-expanded.',
          url: 'https://www.w3.org/WAI/ARIA/apg/patterns/treegrid/#wai-ariaroles,states,andproperties',
        },
        {
          standard: 'astryx',
          id: 'module:Table/TableAccessibility',
          clause: 'FR6',
          requirement:
            'Each body row exposes its level, its position and size within its sibling group, and expanded state only if it has children.',
          url: 'https://github.com/meta/astryx/blob/c3759bb485822f869acef3d9ab67ac1c1bb44d36/docs/specs/components/Table/plugins/accessibility/TableAccessibility.spec.md#L165',
        },
      ],
      covers: ['1.3.1-info-and-relationships', 'apg-interaction'],
      appliesWhen: {
        condition: 'the treegrid has body rows',
        test: facts => facts.rows.length > 0,
      },
      evidenceLayer: 'dom',
      enforcement: 'required',
      run: async ({harness, facts}) => {
        for (const [index, factsForRow] of facts.rows.entries()) {
          const row = await harness.related(`row-${index}`);
          const expectedAttributes = {
            'aria-level': String(factsForRow.level),
            'aria-posinset': String(factsForRow.position),
            'aria-setsize': String(factsForRow.setSize),
            'aria-expanded':
              factsForRow.expanded === null
                ? null
                : String(factsForRow.expanded),
          };
          for (const [attribute, expected] of Object.entries(
            expectedAttributes,
          )) {
            const actual = await row.attribute(attribute);
            if (actual !== expected) {
              throw new Error(
                `row ${index + 1} ${attribute}: expected ${expected ?? 'no attribute'}, got ${actual ?? 'no attribute'}`,
              );
            }
          }
        }
      },
    },
  ];
