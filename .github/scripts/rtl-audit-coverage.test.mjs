// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests for RTL contextual decorations and applicability coverage.
 */

import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {describe, expect, it} from 'vitest';
import componentPackages from '../../scripts/component-packages.cjs';
import {
  assertSelectorParses,
  AUDITED_PACKAGE_NAMES,
  AUDITED_STORY_PREFIXES,
  bindDetectorValue,
  buildAuditedComponentRoster,
  buildComponentCoverage,
  buildD1Target,
  buildStoryComponentRoutes,
  classifyDirectionalDecorationPair,
  classifyLogicalGroupedCorners,
  classifyLogicalInlinePair,
  collectDirectionalDecorations,
  compareTargets,
  d1GlyphKey,
  d1PairKey,
  filterStoryRoutesByPackages,
  finishFiniteAnimations,
  firstUnsortedTarget,
  glyphRendersOnBlockAxis,
  gradeDirectionalPair,
  gradePositionedPair,
  ignoredStoryIdentities,
  isUnchangedBlockAxisPair,
  orderD1StoryCandidates,
  resolveD1Applicability,
  resolveFilterRoutes,
  sortTargets,
  storyIdsForComponentFilters,
  unresolvedComponentFilters,
  validateStoryRtlAuditParameters,
  withD1CompletionIdentity,
} from '../../apps/storybook/rtl-audit/rtl-audit-coverage.mjs';

const {
  componentPackage,
  flatPackageComponentNames,
  nestedPackageComponentNames,
} = componentPackages;

const IDENTITY = [1, 0, 0, 1];
const MIRROR = [-1, 0, 0, 1];

function decoration(glyph, policy, matrix = IDENTITY) {
  return {glyph, policy, matrix};
}

describe('collectDirectionalDecorations', () => {
  it('detects a slash used between repeated list items', () => {
    const dom = new JSDOM(`
      <ol>
        <li><span aria-hidden="true">/</span><a>Home</a></li>
        <li><span aria-hidden="true">/</span><a>Docs</a></li>
      </ol>
      <p>Control: and/or · 08/24 · /settings</p>
    `);
    const found = collectDirectionalDecorations({
      root: dom.window.document,
      requireVisible: false,
    });
    expect(found).toHaveLength(2);
    expect(found[0]).toMatchObject({glyph: '/', policy: 'explicit'});
  });

  it('follows a nested glyph element that carries the mirror transform', () => {
    const dom = new JSDOM(`
      <ol>
        <li><span aria-hidden="true"><span style="transform: matrix(-1, 0, 0, 1, 0, 0)">→</span></span><a>Home</a></li>
        <li><span aria-hidden="true"><span style="transform: matrix(-1, 0, 0, 1, 0, 0)">→</span></span><a>Docs</a></li>
      </ol>
    `);
    const found = collectDirectionalDecorations({
      root: dom.window.document,
      requireVisible: false,
    });
    expect(found[0].matrix).toEqual(MIRROR);
  });

  it('ignores the same slash without a directional decoration context', () => {
    const dom = new JSDOM('<p aria-hidden="true">/</p><p>and/or</p>');
    expect(
      collectDirectionalDecorations({
        root: dom.window.document,
        requireVisible: false,
      }),
    ).toEqual([]);
  });
});

describe('classifyDirectionalDecorationPair', () => {
  it('fails a bare contextual arrow', () => {
    expect(
      classifyDirectionalDecorationPair(
        decoration('→', 'explicit'),
        decoration('→', 'explicit'),
      ),
    ).toMatchObject({verdict: 'fail'});
  });

  it('passes a mirrored contextual arrow', () => {
    expect(
      classifyDirectionalDecorationPair(
        decoration('→', 'explicit'),
        decoration('→', 'explicit', MIRROR),
      ),
    ).toMatchObject({verdict: 'pass'});
  });

  it('passes an unchanged Unicode-mirrored angle quote', () => {
    expect(
      classifyDirectionalDecorationPair(
        decoration('›', 'auto-bidi'),
        decoration('›', 'auto-bidi'),
      ),
    ).toMatchObject({verdict: 'pass'});
  });

  it('fails an explicitly mirrored Unicode-mirrored angle quote', () => {
    expect(
      classifyDirectionalDecorationPair(
        decoration('›', 'auto-bidi'),
        decoration('›', 'auto-bidi', MIRROR),
      ),
    ).toMatchObject({verdict: 'fail'});
  });
});

describe('D1 story applicability', () => {
  const defaultStory = {
    id: 'lab-svgicon--default',
    importPath: './stories/SVGIcon.stories.tsx',
    sourceOrder: 10,
  };
  const registryFixture = {
    id: 'lab-svgicon--default-registry-icons',
    importPath: './stories/SVGIconRegistry.stories.tsx',
    sourceOrder: 10,
  };

  it.each([
    [registryFixture, defaultStory],
    [defaultStory, registryFixture],
  ])(
    'selects the same representative when Storybook order changes',
    (...stories) => {
      expect(orderD1StoryCandidates(stories).map(story => story.id)).toEqual([
        defaultStory.id,
        registryFixture.id,
      ]);
    },
  );

  it('preserves source export order for stories in one file', () => {
    const later = {
      id: 'core-example--later',
      importPath: './stories/Example.stories.tsx',
      sourceOrder: 200,
    };
    const earlier = {...later, id: 'core-example--earlier', sourceOrder: 100};
    expect(orderD1StoryCandidates([later, earlier])).toEqual([earlier, later]);
  });

  it('discloses exclusions ordered after the selected representative', () => {
    const rationale =
      'Reference glyphs preserve caller-supplied geometry as data.';
    const resolved = resolveD1Applicability(
      'lab/SVGIcon',
      [registryFixture, defaultStory],
      new Map([
        [defaultStory.id, {}],
        [registryFixture.id, {D1: {applicable: false, reason: rationale}}],
      ]),
    );

    expect(resolved.selectedCandidate).toEqual(defaultStory);
    expect(resolved.declaredExclusions).toEqual([
      {
        component: 'lab/SVGIcon',
        storyId: registryFixture.id,
        dimension: 'D1',
        reason: rationale,
      },
    ]);
  });

  it('fails closed when one candidate has no resolved metadata', () => {
    expect(() =>
      resolveD1Applicability(
        'lab/SVGIcon',
        [defaultStory, registryFixture],
        new Map([[defaultStory.id, {}]]),
      ),
    ).toThrow(
      `${registryFixture.id} resolved rtlAudit metadata was not collected`,
    );
  });

  it('keeps completion identity stable when metadata selects another candidate', () => {
    const excludedFirst = {
      ...registryFixture,
      importPath: './stories/ASVGIconRegistry.stories.tsx',
    };
    const target = buildD1Target('lab/SVGIcon', [defaultStory, excludedFirst]);
    const completed = withD1CompletionIdentity(
      {
        component: 'lab/SVGIcon',
        storyId: defaultStory.id,
        verdict: 'N-A',
        skippedStories: [
          {storyId: excludedFirst.id, reason: 'Reference fixture.'},
        ],
      },
      target.id,
    );

    expect(target).toMatchObject({
      comp: 'lab/SVGIcon',
      id: excludedFirst.id,
    });
    expect(completed).toMatchObject({
      component: 'lab/SVGIcon',
      storyId: excludedFirst.id,
      selectedStoryId: defaultStory.id,
    });
    expect(`${target.comp}::${target.id}`).toBe(
      `${completed.component}::${completed.storyId}`,
    );
  });

  it('keeps all-excluded completion identity non-null and deterministic', () => {
    const target = buildD1Target('lab/SVGIcon', [
      registryFixture,
      defaultStory,
    ]);
    const completed = withD1CompletionIdentity(
      {
        component: 'lab/SVGIcon',
        storyId: null,
        verdict: 'N-A',
        skippedStories: [
          {storyId: defaultStory.id, reason: 'First fixture.'},
          {storyId: registryFixture.id, reason: 'Second fixture.'},
        ],
      },
      target.id,
    );

    expect(completed.storyId).toBe(defaultStory.id);
    expect(completed).not.toHaveProperty('selectedStoryId');
    expect(`${target.comp}::${target.id}`).toBe(
      `${completed.component}::${completed.storyId}`,
    );
  });

  it('requires a reason for a story-level D1 exclusion', () => {
    expect(
      validateStoryRtlAuditParameters(
        {
          D1: {
            applicable: false,
            reason: '  Reference glyphs preserve caller-supplied geometry.  ',
          },
        },
        registryFixture.id,
      ),
    ).toEqual({
      D1: {
        applicable: false,
        reason: 'Reference glyphs preserve caller-supplied geometry.',
      },
    });
    expect(() =>
      validateStoryRtlAuditParameters(
        {D1: {applicable: false, reason: '  '}},
        registryFixture.id,
      ),
    ).toThrow('needs a non-empty reason');
  });

  it('rejects mistyped dimensions instead of silently ignoring them', () => {
    expect(() =>
      validateStoryRtlAuditParameters(
        {D7: {applicable: false, reason: 'Typo.'}},
        registryFixture.id,
      ),
    ).toThrow('unknown dimension D7');
  });
});

function logicalMeasurement(overrides = {}) {
  return {
    count: 1,
    visible: true,
    width: 320,
    height: 120,
    direction: 'ltr',
    writingMode: 'horizontal-tb',
    inlineStart: 8,
    inlineEnd: 24,
    top: 4,
    right: 24,
    bottom: 12,
    left: 8,
    ...overrides,
  };
}

describe('classifyLogicalInlinePair', () => {
  it('passes asymmetric logical edges on a horizontal inline axis', () => {
    expect(
      classifyLogicalInlinePair(
        logicalMeasurement(),
        logicalMeasurement({direction: 'rtl', left: 24, right: 8}),
      ),
    ).toMatchObject({
      verdict: 'pass',
      reason:
        'logical start/end stay stable and resolved left/right sides swap for horizontal-tb',
    });
  });

  it('passes asymmetric logical edges on a vertical inline axis', () => {
    expect(
      classifyLogicalInlinePair(
        logicalMeasurement({
          writingMode: 'vertical-rl',
          top: 8,
          right: 4,
          bottom: 24,
          left: 12,
        }),
        logicalMeasurement({
          direction: 'rtl',
          writingMode: 'vertical-rl',
          top: 24,
          right: 4,
          bottom: 8,
          left: 12,
        }),
      ),
    ).toMatchObject({
      verdict: 'pass',
      reason:
        'logical start/end stay stable and resolved top/bottom sides swap for vertical-rl',
    });
  });

  it('fails a hidden zero-size subject even when its values mirror', () => {
    expect(
      classifyLogicalInlinePair(
        logicalMeasurement({visible: false, width: 0, height: 0}),
        logicalMeasurement({
          direction: 'rtl',
          visible: false,
          width: 0,
          height: 0,
          left: 24,
          right: 8,
        }),
      ),
    ).toMatchObject({
      verdict: 'fail',
      reason: 'logical inline-edge subject is not one visible non-zero box',
    });
  });

  it('fails horizontal logical edges that stay on physical sides', () => {
    expect(
      classifyLogicalInlinePair(
        logicalMeasurement(),
        logicalMeasurement({direction: 'rtl'}),
      ),
    ).toMatchObject({verdict: 'fail'});
  });

  it('fails vertical writing that swaps left/right instead of top/bottom', () => {
    expect(
      classifyLogicalInlinePair(
        logicalMeasurement({
          writingMode: 'vertical-rl',
          top: 8,
          right: 4,
          bottom: 24,
          left: 12,
        }),
        logicalMeasurement({
          direction: 'rtl',
          writingMode: 'vertical-rl',
          top: 8,
          right: 12,
          bottom: 24,
          left: 4,
        }),
      ),
    ).toMatchObject({
      verdict: 'fail',
      reason:
        'logical start/end did not mirror on the top/bottom inline axis for vertical-rl',
    });
  });

  it('fails when the writing mode changes between directions', () => {
    expect(
      classifyLogicalInlinePair(
        logicalMeasurement(),
        logicalMeasurement({
          direction: 'rtl',
          writingMode: 'vertical-rl',
          top: 24,
          right: 4,
          bottom: 8,
          left: 12,
        }),
      ),
    ).toMatchObject({
      verdict: 'fail',
      reason:
        'logical inline-edge writing mode is missing or changed between directions',
    });
  });
});

function groupedCornerMeasurement(direction = 'ltr', physicalSide = 'left') {
  const full = 28;
  const inset = 6;
  const left = physicalSide === 'left';
  const corners = (topInset, bottomInset) => ({
    topLeft: left && topInset ? inset : full,
    topRight: !left && topInset ? inset : full,
    bottomRight: !left && bottomInset ? inset : full,
    bottomLeft: left && bottomInset ? inset : full,
  });
  return {
    direction,
    writingMode: 'horizontal-tb',
    boxes: [
      {
        visible: true,
        width: 180,
        height: 44,
        corners: corners(false, true),
      },
      {
        visible: true,
        width: 180,
        height: 44,
        corners: corners(true, true),
      },
      {
        visible: true,
        width: 180,
        height: 44,
        corners: corners(true, false),
      },
    ],
  };
}

describe('classifyLogicalGroupedCorners', () => {
  it('passes an inline-start group that mirrors left to right', () => {
    expect(
      classifyLogicalGroupedCorners(
        groupedCornerMeasurement('ltr', 'left'),
        groupedCornerMeasurement('rtl', 'right'),
        'inline-start',
      ),
    ).toMatchObject({
      verdict: 'pass',
      ltr: {physicalSide: 'left', insetRadius: 6, fullRadius: 28},
      rtl: {physicalSide: 'right', insetRadius: 6, fullRadius: 28},
    });
  });

  it('passes an inline-end group that mirrors right to left', () => {
    expect(
      classifyLogicalGroupedCorners(
        groupedCornerMeasurement('ltr', 'right'),
        groupedCornerMeasurement('rtl', 'left'),
        'inline-end',
      ),
    ).toMatchObject({
      verdict: 'pass',
      ltr: {physicalSide: 'right'},
      rtl: {physicalSide: 'left'},
    });
  });

  it('fails grouped corners that stay on the LTR physical side', () => {
    expect(
      classifyLogicalGroupedCorners(
        groupedCornerMeasurement('ltr', 'left'),
        groupedCornerMeasurement('rtl', 'left'),
        'inline-start',
      ),
    ).toMatchObject({verdict: 'fail'});
  });

  it('fails when any grouped subject is missing or hidden', () => {
    const rtl = groupedCornerMeasurement('rtl', 'right');
    rtl.boxes[1] = null;
    expect(
      classifyLogicalGroupedCorners(
        groupedCornerMeasurement('ltr', 'left'),
        rtl,
        'inline-start',
      ),
    ).toMatchObject({
      verdict: 'fail',
      reason:
        'grouped-corner subjects must be three visible horizontal LTR/RTL boxes',
    });
  });
});

describe('buildComponentCoverage', () => {
  it('classifies measured, verified N/A, unexplained gaps, and stale declarations', () => {
    const coverage = buildComponentCoverage({
      components: [
        'core/Breadcrumbs',
        'core/Button',
        'core/Text',
        'core/Pagination',
      ],
      decorationResults: [
        {
          component: 'core/Breadcrumbs',
          storyId: 'core-breadcrumbs--default',
          verdict: 'pass',
        },
      ],
      autoResults: [
        {
          component: 'core/Pagination',
          storyId: 'core-pagination--default',
          verdict: 'pass',
        },
      ],
      verifiedNa: [
        {
          component: 'core/Text',
          reason: 'Text has no direction-sensitive visual or behavior.',
        },
        {component: 'core/Pagination', reason: 'stale reason'},
      ],
    });

    expect(coverage).toMatchObject({
      total: 4,
      measured: 1,
      verifiedNa: 1,
      gaps: 1,
      staleVerifiedNa: 1,
    });
    expect(
      Object.fromEntries(
        coverage.results.map(result => [result.component, result.status]),
      ),
    ).toEqual({
      'core/Breadcrumbs': 'measured',
      'core/Button': 'coverage-gap',
      'core/Pagination': 'stale-verified-na',
      'core/Text': 'verified-na',
    });
  });

  it('keeps missing stories and audit errors as coverage gaps', () => {
    const coverage = buildComponentCoverage({
      components: ['core/MissingStory', 'core/BrokenAudit'],
      autoResults: [
        {
          component: 'core/BrokenAudit',
          storyId: 'core-broken--default',
          verdict: 'ERROR',
        },
      ],
      curatedResults: [
        {
          component: 'core/MissingStory',
          storyId: 'core-missing--default',
          rollup: 'MISSING-STORY',
        },
      ],
    });
    expect(coverage.measured).toBe(0);
    expect(coverage.gaps).toBe(2);
  });

  it('keeps same-named Core and Lab components distinct', () => {
    const coverage = buildComponentCoverage({
      components: ['core/Chat', 'lab/Chat'],
    });
    expect(coverage.results.map(result => result.component)).toEqual([
      'core/Chat',
      'lab/Chat',
    ]);
    expect(coverage.gaps).toBe(2);
  });
});

describe('buildAuditedComponentRoster', () => {
  it('uses an umbrella Storybook surface without adding an unknown duplicate', () => {
    expect(
      buildAuditedComponentRoster({
        sourceComponents: ['core/ChatComposer', 'core/ChatMessage'],
        storyComponents: ['core/chat', 'core/chatcomposer'],
        filters: ['chat'],
      }),
    ).toEqual(['core/chat']);
  });

  it('leaves out a story identity that names no public component', () => {
    const input = {
      sourceComponents: ['core/Button', 'core/Table'],
      storyComponents: [
        'core/button',
        'core/hooks-useclipboard',
        'core/tablesortable',
      ],
    };
    // A public component keeps its entry (the story spelling, as before).
    expect(buildAuditedComponentRoster(input)).toEqual([
      'core/button',
      'core/Table',
    ]);
    expect(ignoredStoryIdentities(input)).toEqual([
      {component: 'core/hooks-useclipboard', reason: 'no-public-component'},
      {component: 'core/tablesortable', reason: 'no-public-component'},
    ]);
  });

  it('keeps a documented component discovery misses, whatever its story is titled', () => {
    // The caller passes Core's Theme and MediaTheme as package-qualified
    // public components; a retitled or missing story cannot drop them.
    const input = {
      sourceComponents: [
        'core/Button',
        'core/Theme',
        'core/MediaTheme',
        'lab/CodeEditor',
      ],
      storyComponents: [
        'core/button',
        'core/appearance-theming',
        'lab/codeeditor',
        'lab/themes-codeeditortheme',
      ],
    };
    expect(buildAuditedComponentRoster(input)).toEqual([
      'core/button',
      'core/Theme',
      'core/MediaTheme',
      'lab/codeeditor',
    ]);
    // Core's Theme no longer keeps a Lab story identity that ends in "theme".
    expect(ignoredStoryIdentities(input)).toEqual([
      {component: 'core/appearance-theming', reason: 'no-public-component'},
      {component: 'lab/themes-codeeditortheme', reason: 'no-public-component'},
    ]);
  });

  it('ignores nothing in a package whose public roster is empty', () => {
    const input = {
      sourceComponents: ['core/Button'],
      storyComponents: ['core/button', 'lab/chart-interactions'],
    };
    expect(ignoredStoryIdentities(input)).toEqual([]);
    expect(buildAuditedComponentRoster(input)).toEqual([
      'core/button',
      'lab/chart-interactions',
    ]);
  });

  it('keeps a public component with no story as a roster entry', () => {
    expect(
      buildAuditedComponentRoster({
        sourceComponents: ['core/Button', 'core/LayerProvider'],
        storyComponents: ['core/button'],
      }),
    ).toEqual(['core/button', 'core/LayerProvider']);
  });

  it('keeps a story identity a filter names explicitly', () => {
    const input = {
      sourceComponents: ['core/ChatComposer'],
      storyComponents: ['core/chat'],
      filters: ['chat'],
    };
    expect(buildAuditedComponentRoster(input)).toEqual(['core/chat']);
    expect(ignoredStoryIdentities(input)).toEqual([]);
  });

  it('retains an unknown entry when neither source nor stories match', () => {
    expect(
      buildAuditedComponentRoster({
        sourceComponents: ['core/Button'],
        storyComponents: ['core/button'],
        filters: ['missing'],
      }),
    ).toEqual(['unknown/missing']);
  });
});

describe('documented components outside component directories', () => {
  it('routes a Core/Themes/Theme story to the documented Theme component', () => {
    const routes = buildStoryComponentRoutes({
      stories: [{id: 'core-themes-theme--default', title: 'Core/Themes/Theme'}],
      publicComponentsByPackage: {core: ['Button', 'Theme']},
    });
    expect(routes.map(route => route.component)).toEqual(['core/Theme']);
  });

  it('finds Core Theme-family exports that live in a lowercase directory', () => {
    const names =
      componentPackages.documentedComponentsOutsideComponentDirectories(
        fileURLToPath(new URL('../..', import.meta.url)),
        componentPackages.componentPackage('core'),
      );
    expect(names).toEqual(expect.arrayContaining(['MediaTheme', 'Theme']));
  });
});

describe('audited package and story routing', () => {
  const publicComponentsByPackage = Object.fromEntries(
    AUDITED_PACKAGE_NAMES.map(packageName => {
      const pkg = componentPackage(packageName);
      const components =
        pkg.layout === 'flat'
          ? flatPackageComponentNames(process.cwd(), pkg)
          : nestedPackageComponentNames(process.cwd(), pkg);
      return [packageName, components];
    }),
  );
  const chartsComponents = publicComponentsByPackage.charts;
  const richTextComponents = publicComponentsByPackage.richtext;
  const vegaComponents = publicComponentsByPackage.vega;

  it('uses the canonical registry for all five component packages', () => {
    expect(chartsComponents).toEqual([
      'AreaChart',
      'Chart',
      'ChartAxis',
      'ChartGrid',
      'ChartLegend',
      'ChartSwatch',
      'ChartTooltip',
    ]);
    expect(richTextComponents).toEqual([
      'RichTextEditor',
      'RichTextEditorAutoLinkPlugin',
      'RichTextEditorLinkPopoverPlugin',
      'RichTextEditorSelectionToolbar',
      'RichTextEditorTablePlugin',
      'RichTextEditorToolbar',
      'RichTextView',
    ]);
    expect(vegaComponents).toEqual(['VegaChart']);
    expect(AUDITED_PACKAGE_NAMES).toEqual([
      'core',
      'lab',
      'charts',
      'richtext',
      'vega',
    ]);
    expect(AUDITED_STORY_PREFIXES).toEqual([
      'core-',
      'lab-',
      'charts-',
      'richtext-',
      'vega-',
    ]);
  });

  it('routes public owners across all five packages without losing aliases', () => {
    const routes = buildStoryComponentRoutes({
      stories: [
        {id: 'core-button--default', title: 'Core/Button'},
        {id: 'lab-chart--bar-chart', title: 'Lab/Chart'},
        {id: 'charts-chart--playground', title: 'Charts/Chart'},
        {id: 'charts-bar--simple', title: 'Charts/Bar'},
        {
          id: 'charts-chrome-legend--default',
          title: 'Charts/Chrome/Legend',
        },
        {
          id: 'charts-chrome-axes-grids--playground',
          title: 'Charts/Chrome/Axes & Grids',
        },
        {
          id: 'charts-chrome-swatch--gallery',
          title: 'Charts/Chrome/Swatch',
        },
        {
          id: 'charts-chrome-tooltip--default',
          title: 'Charts/Chrome/Tooltip',
        },
        {
          id: 'richtext-richtexteditor--default',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--with-toolbar',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--with-auto-link',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--markdown-serializers',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'vega-vegachart--radial-plot',
          title: 'Vega/VegaChart',
        },
      ],
      targets: [
        {
          component: 'lab/Chart',
          storyId: 'lab-chart--bar-chart',
        },
        {
          component: 'ChartLegend',
          storyId: 'charts-chrome-legend--default',
        },
        {
          component: 'richtext/RichTextEditor',
          storyId: 'richtext-richtexteditor--default',
        },
        {
          component: 'richtext/RichTextEditorToolbar',
          storyId: 'richtext-richtexteditor--with-toolbar',
        },
        {
          component: 'richtext/RichTextEditorAutoLinkPlugin',
          storyId: 'richtext-richtexteditor--with-auto-link',
        },
        {
          component: 'richtext/RichTextView',
          storyId: 'richtext-richtexteditor--markdown-serializers',
        },
      ],
      publicComponentsByPackage,
    });

    expect(routes).toEqual([
      {id: 'core-button--default', component: 'core/Button'},
      {id: 'lab-chart--bar-chart', component: 'lab/Chart'},
      {id: 'charts-chart--playground', component: 'charts/Chart'},
      {id: 'charts-bar--simple', component: 'charts/Chart'},
      {
        id: 'charts-chrome-legend--default',
        component: 'charts/ChartLegend',
      },
      {
        id: 'charts-chrome-axes-grids--playground',
        component: 'charts/ChartAxis',
      },
      {
        id: 'charts-chrome-axes-grids--playground',
        component: 'charts/ChartGrid',
      },
      {
        id: 'charts-chrome-swatch--gallery',
        component: 'charts/ChartSwatch',
      },
      {
        id: 'charts-chrome-tooltip--default',
        component: 'charts/ChartTooltip',
      },
      {
        id: 'richtext-richtexteditor--default',
        component: 'richtext/RichTextEditor',
      },
      {
        id: 'richtext-richtexteditor--with-toolbar',
        component: 'richtext/RichTextEditorToolbar',
      },
      {
        id: 'richtext-richtexteditor--with-auto-link',
        component: 'richtext/RichTextEditorAutoLinkPlugin',
      },
      {
        id: 'richtext-richtexteditor--markdown-serializers',
        component: 'richtext/RichTextView',
      },
      {
        id: 'vega-vegachart--radial-plot',
        component: 'vega/VegaChart',
      },
    ]);

    const routesWithUnknown = [
      ...routes,
      {id: 'core-mystery--default', component: 'unknown/mystery'},
    ];
    const shardRoutes = Object.fromEntries(
      AUDITED_PACKAGE_NAMES.map(packageName => [
        packageName,
        filterStoryRoutesByPackages(routesWithUnknown, [packageName]),
      ]),
    );
    const routeKey = route => `${route.id}::${route.component}`;
    const assigned = Object.values(shardRoutes).flat().map(routeKey).sort();
    expect(assigned).toEqual(routesWithUnknown.map(routeKey).sort());
    expect(shardRoutes.richtext.map(routeKey)).toContain(
      'richtext-richtexteditor--with-toolbar::richtext/RichTextEditorToolbar',
    );
    expect(shardRoutes.lab.map(routeKey)).not.toContain(
      'richtext-richtexteditor--with-toolbar::richtext/RichTextEditorToolbar',
    );
    expect(shardRoutes.core.map(routeKey)).toContain(
      'core-mystery--default::unknown/mystery',
    );

    const groupedOwners = [
      'charts/ChartAxis',
      'charts/ChartGrid',
      'charts/ChartLegend',
      'charts/ChartSwatch',
      'charts/ChartTooltip',
      'richtext/RichTextEditorAutoLinkPlugin',
      'richtext/RichTextEditorToolbar',
      'richtext/RichTextView',
    ];
    expect(storyIdsForComponentFilters(routes, groupedOwners)).toEqual([
      'charts-chrome-legend--default',
      'charts-chrome-axes-grids--playground',
      'charts-chrome-swatch--gallery',
      'charts-chrome-tooltip--default',
      'richtext-richtexteditor--with-toolbar',
      'richtext-richtexteditor--with-auto-link',
      'richtext-richtexteditor--markdown-serializers',
    ]);
    expect(unresolvedComponentFilters(routes, groupedOwners)).toEqual([]);
    expect(unresolvedComponentFilters(routes, ['charts/MissingOwner'])).toEqual(
      ['charts/MissingOwner'],
    );

    expect(
      buildAuditedComponentRoster({
        sourceComponents: [
          'core/Button',
          'lab/Chart',
          ...chartsComponents.map(component => `charts/${component}`),
          ...richTextComponents.map(component => `richtext/${component}`),
          ...vegaComponents.map(component => `vega/${component}`),
        ],
        storyComponents: routes.map(route => route.component),
        filters: [
          'Button',
          'Chart',
          ...chartsComponents.filter(component => component !== 'Chart'),
          ...richTextComponents,
          ...vegaComponents,
        ],
      }),
    ).toEqual([
      'core/Button',
      'lab/Chart',
      ...chartsComponents.map(component => `charts/${component}`),
      ...richTextComponents.map(component => `richtext/${component}`),
      ...vegaComponents.map(component => `vega/${component}`),
    ]);
    expect(
      buildAuditedComponentRoster({
        sourceComponents: [
          ...chartsComponents.map(component => `charts/${component}`),
          ...richTextComponents.map(component => `richtext/${component}`),
        ],
        storyComponents: routes.map(route => route.component),
        filters: groupedOwners,
      }),
    ).toEqual(groupedOwners);
  });

  it('routes every public Rich Text owner to a story that renders it', () => {
    const targets = JSON.parse(
      fs.readFileSync(
        new URL('../../apps/storybook/rtl-audit/targets.json', import.meta.url),
        'utf8',
      ),
    );
    const routes = buildStoryComponentRoutes({
      stories: [
        {
          id: 'richtext-richtexteditor--default',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--with-toolbar',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--with-auto-link',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--with-link-popover-plugin',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--with-selection-toolbar',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--with-table',
          title: 'RichText/RichTextEditor',
        },
        {
          id: 'richtext-richtexteditor--markdown-serializers',
          title: 'RichText/RichTextEditor',
        },
      ],
      targets,
      publicComponentsByPackage,
    });
    const owners = richTextComponents.map(component => `richtext/${component}`);
    expect(unresolvedComponentFilters(routes, owners)).toEqual([]);
    expect(storyIdsForComponentFilters(routes, owners)).toEqual([
      'richtext-richtexteditor--default',
      'richtext-richtexteditor--with-toolbar',
      'richtext-richtexteditor--with-auto-link',
      'richtext-richtexteditor--with-link-popover-plugin',
      'richtext-richtexteditor--with-selection-toolbar',
      'richtext-richtexteditor--with-table',
      'richtext-richtexteditor--markdown-serializers',
    ]);
  });

  it('classifies measured Chart owners and verified direction-neutral owners without gaps', () => {
    const coverage = buildComponentCoverage({
      components: chartsComponents.map(component => `charts/${component}`),
      curatedResults: [
        {
          component: 'charts/Chart',
          storyId: 'charts-chart--playground',
          rollup: 'RTL-ready',
        },
        {
          component: 'charts/ChartLegend',
          storyId: 'charts-chrome-legend--default',
          rollup: 'RTL-ready',
        },
      ],
      verifiedNa: [
        'AreaChart',
        'ChartAxis',
        'ChartGrid',
        'ChartSwatch',
        'ChartTooltip',
      ].map(component => ({
        component: `charts/${component}`,
        reason: 'Direction-neutral chart-space rendering.',
      })),
    });

    expect(coverage).toMatchObject({
      total: 7,
      measured: 2,
      verifiedNa: 5,
      gaps: 0,
      staleVerifiedNa: 0,
    });
  });

  it('classifies Rich Text and Vega owners without package aliases, with the table plugin, the link popover plugin and the selection toolbar still gaps', () => {
    const components = [
      ...richTextComponents.map(component => `richtext/${component}`),
      ...vegaComponents.map(component => `vega/${component}`),
    ];
    const coverage = buildComponentCoverage({
      components,
      curatedResults: [
        {
          component: 'richtext/RichTextEditor',
          storyId: 'richtext-richtexteditor--error-status',
          rollup: 'RTL-ready',
        },
        {
          component: 'richtext/RichTextEditorToolbar',
          storyId: 'richtext-richtexteditor--with-toolbar',
          rollup: 'RTL-ready',
        },
      ],
      verifiedNa: [
        'richtext/RichTextEditorAutoLinkPlugin',
        'richtext/RichTextView',
        'vega/VegaChart',
      ].map(component => ({
        component,
        reason: 'Direction-neutral rendering.',
      })),
    });

    // The table plugin, the link popover plugin and the selection toolbar
    // have route-only stories and no curated measurement or verified N/A yet.
    // The table plugin owns arrow-key movement between cells and its table's
    // scroll region; the link popover plugin and the selection toolbar own
    // anchored layers whose start edge follows the text direction, and the
    // toolbar's arrow keys follow it too. Each stays a gap until it is
    // measured in RTL.
    expect(coverage).toMatchObject({
      total: 8,
      measured: 2,
      verifiedNa: 3,
      gaps: 3,
      staleVerifiedNa: 0,
    });
    expect(coverage.results.map(result => result.component)).toEqual(
      components,
    );
  });
});

describe('finishFiniteAnimations', () => {
  const animation = (endTime, {throws = false} = {}) => {
    const record = {finished: false};
    record.effect = {getComputedTiming: () => ({endTime})};
    record.finish = () => {
      if (throws) {
        throw new Error('InvalidStateError');
      }
      record.finished = true;
    };
    return record;
  };

  it('finishes a running entrance transition and leaves infinite ones', () => {
    const entrance = animation(300);
    const spinner = animation(Infinity);
    const doc = {getAnimations: () => [entrance, spinner]};
    expect(finishFiniteAnimations(doc)).toBe(1);
    expect(entrance.finished).toBe(true);
    expect(spinner.finished).toBe(false);
  });

  it('skips an animation that cannot finish and continues', () => {
    const stuck = animation(500, {throws: true});
    const fade = animation(200);
    const doc = {getAnimations: () => [stuck, fade]};
    expect(finishFiniteAnimations(doc)).toBe(1);
    expect(fade.finished).toBe(true);
  });

  it('does nothing in a document without the Web Animations API', () => {
    expect(finishFiniteAnimations({})).toBe(0);
  });
});

describe('gradePositionedPair', () => {
  const ltr = (physical = null) => ({parentW: 1000, relCenterX: 200, physical});
  const at = relCenterX => ({parentW: 1000, relCenterX});

  it('requires an unmarked element to mirror about its parent center', () => {
    expect(gradePositionedPair(ltr(), at(800), 3)).toMatchObject({
      expectation: 'mirror',
      pass: true,
    });
    expect(gradePositionedPair(ltr(), at(200), 3).pass).toBe(false);
  });

  it('requires a chart overlay to keep its physical position (DR5)', () => {
    expect(gradePositionedPair(ltr('chart'), at(200), 3)).toMatchObject({
      expectation: 'physical',
      pass: true,
    });
  });

  it('fails a mirrored chart tooltip', () => {
    expect(gradePositionedPair(ltr('chart'), at(800), 3)).toMatchObject({
      expectation: 'physical',
      pass: false,
    });
  });

  it('fails closed on an unknown physical kind', () => {
    expect(gradePositionedPair(ltr('map'), at(200), 3)).toMatchObject({
      expectation: 'invalid-marker',
      pass: false,
    });
  });
});

describe('rtlAudit.D5 physical-region metadata', () => {
  const within = '[aria-label="Quarterly performance chart"]';

  it('admits a chart plot declaration', () => {
    expect(
      validateStoryRtlAuditParameters({D5: {physical: 'chart', within}}, 's'),
    ).toEqual({D5: {physical: 'chart', within}});
  });

  it('rejects an unknown physical kind', () => {
    expect(() =>
      validateStoryRtlAuditParameters({D5: {physical: 'map', within}}, 's'),
    ).toThrow(/D5.physical/);
  });

  it('rejects a declaration without a plot selector', () => {
    expect(() =>
      validateStoryRtlAuditParameters({D5: {physical: 'chart'}}, 's'),
    ).toThrow(/D5.within/);
    expect(() =>
      validateStoryRtlAuditParameters(
        {D5: {physical: 'chart', within: '  '}},
        's',
      ),
    ).toThrow(/D5.within/);
  });
});

describe('assertSelectorParses', () => {
  const doc = {
    querySelector(selector) {
      if (selector.includes('[[')) {
        throw new SyntaxError('not a valid selector');
      }
      return null;
    },
  };

  it('accepts a selector the page can parse, matched or not', () => {
    expect(() =>
      assertSelectorParses(doc, '[aria-label="Plot"]'),
    ).not.toThrow();
  });

  it('fails closed on a selector the page cannot parse', () => {
    expect(() => assertSelectorParses(doc, '[[aria-label')).toThrow(
      /rtlAudit.D5.within/,
    );
  });
});

describe('bindDetectorValue', () => {
  it('binds a selector containing $ patterns verbatim', () => {
    const physical = {physical: 'chart', within: "[data-plot='q$']"};
    expect(bindDetectorValue('run(__P__)', '__P__', physical)).toBe(
      `run(${JSON.stringify(physical)})`,
    );
    const tricky = {physical: 'chart', within: "[data-plot='$&$1$$']"};
    expect(bindDetectorValue('run(__P__)', '__P__', tricky)).toBe(
      `run(${JSON.stringify(tricky)})`,
    );
  });

  it('binds null when no region is declared', () => {
    expect(bindDetectorValue('run(__P__)', '__P__', null)).toBe('run(null)');
  });
});

describe('glyphRendersOnBlockAxis', () => {
  // CSS matrix(a, b, c, d) order: rotate(90deg) is [0, 1, -1, 0].
  const identity = [1, 0, 0, 1];
  const mirror = [-1, 0, 0, 1];
  const quarterTurn = [0, 1, -1, 0];
  const mirroredQuarterTurn = [0, 1, 1, 0]; // scaleX(-1) . rotate(90deg)
  const negativeQuarterTurn = [0, -1, 1, 0]; // rotate(-90deg)

  it('keeps an unrotated chevron on the inline axis, mirrored or not', () => {
    expect(glyphRendersOnBlockAxis('right', identity)).toBe(false);
    expect(glyphRendersOnBlockAxis('right', mirror)).toBe(false);
    expect(glyphRendersOnBlockAxis('left', identity)).toBe(false);
    expect(glyphRendersOnBlockAxis('left', mirror)).toBe(false);
  });

  it('puts a chevron turned a quarter either way on the block axis', () => {
    expect(glyphRendersOnBlockAxis('right', quarterTurn)).toBe(true);
    expect(glyphRendersOnBlockAxis('right', mirroredQuarterTurn)).toBe(true);
    expect(glyphRendersOnBlockAxis('right', negativeQuarterTurn)).toBe(true);
    expect(glyphRendersOnBlockAxis('left', quarterTurn)).toBe(true);
  });

  it('keeps a half-turned chevron on the inline axis', () => {
    expect(glyphRendersOnBlockAxis('right', [-1, 0, 0, -1])).toBe(false);
  });

  it('ignores a glyph with no horizontal direction or no matrix', () => {
    expect(glyphRendersOnBlockAxis(null, quarterTurn)).toBe(false);
    expect(glyphRendersOnBlockAxis('right', undefined)).toBe(false);
  });
});

describe('isUnchangedBlockAxisPair', () => {
  const down = {dir: 'right', matrix: [0, 1, -1, 0]}; // rotate(90deg)
  const up = {dir: 'right', matrix: [0, -1, 1, 0]}; // rotate(-90deg)
  const mirroredDown = {dir: 'right', matrix: [0, 1, 1, 0]};
  const right = {dir: 'right', matrix: [1, 0, 0, 1]};

  it('leaves an expanded chevron that points down in both directions', () => {
    expect(isUnchangedBlockAxisPair(down, down)).toBe(true);
    expect(isUnchangedBlockAxisPair(down, mirroredDown)).toBe(true);
  });

  it('judges a chevron that points down in LTR and up in RTL', () => {
    expect(isUnchangedBlockAxisPair(down, up)).toBe(false);
  });

  it('judges a pair that is horizontal on either side or missing', () => {
    expect(isUnchangedBlockAxisPair(right, right)).toBe(false);
    expect(isUnchangedBlockAxisPair(down, right)).toBe(false);
    expect(isUnchangedBlockAxisPair(down, undefined)).toBe(false);
  });
});

describe('d1GlyphKey', () => {
  const path = 'm9 18 6-6-6-6';
  const expanded = [0, 1, -1, 0]; // rotate(90deg): points down
  const collapsed = [1, 0, 0, 1]; // points right, never mirrored

  it('keeps an expanded and a collapsed copy of one chevron apart', () => {
    expect(d1GlyphKey('right', path, expanded)).not.toBe(
      d1GlyphKey('right', path, collapsed),
    );
  });

  it('still merges repeated copies on the same axis', () => {
    expect(d1GlyphKey('right', path, collapsed)).toBe(
      d1GlyphKey('right', path, [1, 0, 0, 1]),
    );
  });

  it('leaves the collapsed copy judged when it never mirrors', () => {
    // The expanded copy is unjudged; the collapsed copy, kept separately,
    // is still a pair D1 judges (and fails, since RTL equals LTR).
    const down = {dir: 'right', matrix: expanded};
    const right = {dir: 'right', matrix: collapsed};
    expect(isUnchangedBlockAxisPair(down, down)).toBe(true);
    expect(isUnchangedBlockAxisPair(right, right)).toBe(false);
  });
});

describe('d1PairKey', () => {
  const collapsed = {dir: 'right', aria: 'Toggle Docs', matrix: [1, 0, 0, 1]};
  const expanded = {dir: 'right', aria: 'Toggle Docs', matrix: [0, 1, -1, 0]};

  it('pairs a collapsed and an expanded chevron under one label apart', () => {
    expect(d1PairKey(collapsed, 0)).not.toBe(d1PairKey(expanded, 1));
  });

  it('pairs the same labelled glyph across directions', () => {
    const mirrored = {...collapsed, matrix: [-1, 0, 0, 1]};
    expect(d1PairKey(collapsed, 0)).toBe(d1PairKey(mirrored, 3));
  });

  it('falls back to position for an unlabelled glyph', () => {
    const bare = {dir: 'right', aria: '', matrix: [1, 0, 0, 1]};
    expect(d1PairKey(bare, 2)).toBe('idx:2::inline');
  });
});

describe('resolveFilterRoutes (filters resolve through the Storybook index)', () => {
  // Core/Resizable's stories route to `core/resizable`, which no public
  // component is called; ResizeHandle, the folder's export, has no title and
  // its story file renders it. Core/Chat's stories route to `core/Chat`, also
  // no public component, and Chat.stories.tsx never renders the scroll button.
  const routes = [
    {id: 'core-resizable--horizontal-split', component: 'core/resizable'},
    {id: 'core-resizable--snap-points', component: 'core/resizable'},
    {id: 'core-button--primary', component: 'core/Button'},
    {id: 'core-chat--default', component: 'core/Chat'},
  ];
  const componentPaths = {
    'core-resizable--horizontal-split':
      '../../packages/core/src/Resizable/index.ts',
    'core-resizable--snap-points': '../../packages/core/src/Resizable/index.ts',
    'core-button--primary': '../../packages/core/src/Button/index.ts',
    'core-chat--default': '../../packages/core/src/Chat/index.ts',
  };
  const owners = {
    'core/resizehandle': {
      component: 'core/ResizeHandle',
      folder: 'packages/core/src/Resizable',
    },
    'core/chatlayoutscrollbutton': {
      component: 'core/ChatLayoutScrollButton',
      folder: 'packages/core/src/Chat',
    },
  };
  const resolve = filters =>
    resolveFilterRoutes({
      routes,
      filters,
      knownComponents: [
        'core/Button',
        'core/ChatLayout',
        'core/ChatLayoutScrollButton',
        'core/ResizeHandle',
      ],
      componentPathOf: id => componentPaths[id],
      ownerOf: filter => owners[filter] ?? null,
      // Which story files use which component.
      renders: (id, component) =>
        id.startsWith('core-resizable--') && component === 'core/ResizeHandle',
    });

  it("audits a sub-component's stories under its own name (ResizeHandle → Core/Resizable)", () => {
    const resolved = resolve(['core/resizehandle']);
    expect(resolved.routes).toEqual([
      {id: 'core-resizable--horizontal-split', component: 'core/ResizeHandle'},
      {id: 'core-resizable--snap-points', component: 'core/ResizeHandle'},
    ]);
    expect(resolved.adopted).toEqual({
      'core/ResizeHandle': [
        'core-resizable--horizontal-split',
        'core-resizable--snap-points',
      ],
    });
  });

  it('adopts only stories that render the component: ChatLayoutScrollButton adopts none of Core/Chat', () => {
    const resolved = resolve(['core/chatlayoutscrollbutton']);
    expect(resolved.routes).toEqual([]);
    expect(resolved.adopted).toEqual({});
  });

  it('keeps a filter a story title names, unchanged', () => {
    expect(resolve(['core/button']).routes).toEqual([
      {id: 'core-button--primary', component: 'core/Button'},
    ]);
  });

  it('selects nothing for a filter with no story, which stays a coverage gap', () => {
    expect(resolve(['core/nosuchthing']).routes).toEqual([]);
  });

  it('keeps every route in a full run and adopts the same orphan stories there', () => {
    const full = resolve([]);
    // Every existing route stays, including the orphan route itself.
    for (const route of routes) expect(full.routes).toContainEqual(route);
    expect(full.adopted).toEqual({
      'core/ResizeHandle': [
        'core-resizable--horizontal-split',
        'core-resizable--snap-points',
      ],
    });
  });

  it('agrees with a filtered run on ResizeHandle and ChatLayoutScrollButton', () => {
    const owned = (result, component) =>
      result.routes
        .filter(route => route.component === component)
        .map(route => route.id)
        .sort();
    const full = resolve([]);
    expect(owned(full, 'core/ResizeHandle')).toEqual(
      owned(resolve(['core/resizehandle']), 'core/ResizeHandle'),
    );
    // Core/Chat never renders the scroll button: no adoption in either run,
    // so its verified-N/A record still stands.
    expect(owned(full, 'core/ChatLayoutScrollButton')).toEqual([]);
    expect(
      owned(
        resolve(['core/chatlayoutscrollbutton']),
        'core/ChatLayoutScrollButton',
      ),
    ).toEqual([]);
  });
});

describe('gradeDirectionalPair (D2 order, D3 scroll direction)', () => {
  it('passes a relationship that holds in LTR and reverses in RTL', () => {
    expect(gradeDirectionalPair(true, true)).toBe('pass');
  });

  it('fails a relationship that keeps its LTR physical order in RTL', () => {
    expect(gradeDirectionalPair(true, false)).toBe('fail');
  });

  it('fails a relationship already wrong in LTR, or wrong in both', () => {
    expect(gradeDirectionalPair(false, true)).toBe('fail');
    expect(gradeDirectionalPair(false, false)).toBe('fail');
  });
});

describe('curated target order (targets.json)', () => {
  it('sorts by component, then story, case-insensitively and stably', () => {
    const targets = [
      {component: 'Table', storyId: 'core-table--b'},
      {component: 'button', storyId: 'core-button--a'},
      {component: 'Table', storyId: 'core-table--a', dims: ['D2']},
      {component: 'Table', storyId: 'core-table--a', dims: []},
    ];
    expect(firstUnsortedTarget(targets)).toBe(1);
    expect(sortTargets(targets)).toEqual([
      targets[1],
      targets[2],
      targets[3],
      targets[0],
    ]);
    expect(compareTargets(targets[2], targets[3])).toBe(0);
  });

  it('keeps apps/storybook/rtl-audit/targets.json sorted (fix: sort-targets.mjs --fix)', () => {
    const targets = JSON.parse(
      fs.readFileSync(
        new URL('../../apps/storybook/rtl-audit/targets.json', import.meta.url),
        'utf8',
      ),
    );
    const index = firstUnsortedTarget(targets);
    expect(
      index === -1
        ? null
        : `${targets[index].component} / ${targets[index].storyId}`,
    ).toBeNull();
  });
});

describe('verified N/A registry (verified-not-applicable.json)', () => {
  it('declares each component once', () => {
    const registry = JSON.parse(
      fs.readFileSync(
        new URL(
          '../../apps/storybook/rtl-audit/verified-not-applicable.json',
          import.meta.url,
        ),
        'utf8',
      ),
    );
    // The coverage rollup keys declarations by component name, so a second
    // entry for one component silently replaces the first.
    const seen = new Set();
    const duplicates = [];
    for (const {component} of registry) {
      const key = component.toLowerCase();
      if (seen.has(key)) {
        duplicates.push(component);
      }
      seen.add(key);
    }
    expect(duplicates).toEqual([]);
  });
});
