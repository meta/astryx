// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file vegaLiteConfig.test.ts
 * @input Uses vitest, buildVegaLiteConfig, withAstryxConfig, its exported layout
 *   constants, and the shared palette from @astryxdesign/charts
 * @output Functional tests for the Astryx-themed Vega-Lite config builder and
 *   the compile-options merge that applies it
 * @position Colocated test for vegaLiteConfig.ts (issue #4295 vega coverage)
 */

import {describe, it, expect} from 'vitest';
import {compile, type TopLevelSpec} from 'vega-lite';
import {
  getChartColorsFromResolver,
  type TokenResolver,
} from '@astryxdesign/charts';
import {
  buildVegaLiteConfig,
  withAstryxConfig,
  DEFAULT_STROKE_WIDTH,
  DEFAULT_POINT_SIZE,
  DEFAULT_LEGEND_ORIENT,
  LEGEND_OFFSET,
  TITLE_OFFSET,
} from './vegaLiteConfig';

/** Resolver that makes every resolved token traceable to its name. */
const token = (name: string) => `resolved(${name})`;

/** Echoes the token name back, so resolved output is inspectable by name. */
const echo: TokenResolver = name => name;

describe('buildVegaLiteConfig', () => {
  it('resolves chart chrome colors through the provided token resolver', () => {
    const config = buildVegaLiteConfig(token);
    expect(config.axis?.domainColor).toBe('resolved(--color-icon-primary)');
    expect(config.axis?.labelColor).toBe('resolved(--color-text-secondary)');
    expect(config.background).toBe('resolved(--color-background-card)');
    expect(config.text?.color).toBe('resolved(--color-text-primary)');
    expect(config.point?.fill).toBe('resolved(--color-background-card)');
    expect(config.legend?.labelFont).toBe('resolved(--font-family-body)');
    expect(config.title?.subtitleColor).toBe(
      'resolved(--color-text-secondary)',
    );
  });

  it('orders the categorical palette across the ten categorical data tokens', () => {
    const config = buildVegaLiteConfig(token);
    expect(config.range?.category).toEqual([
      'resolved(--color-data-categorical-blue)',
      'resolved(--color-data-categorical-orange)',
      'resolved(--color-data-categorical-purple)',
      'resolved(--color-data-categorical-green)',
      'resolved(--color-data-categorical-pink)',
      'resolved(--color-data-categorical-cyan)',
      'resolved(--color-data-categorical-red)',
      'resolved(--color-data-categorical-teal)',
      'resolved(--color-data-categorical-brown)',
      'resolved(--color-data-categorical-indigo)',
    ]);
  });

  it('draws its categorical range from the shared @astryxdesign/charts token list', () => {
    // Pins the palette to charts' single source of truth: with an echoing
    // resolver the range IS the shared token list, so a re-introduced local
    // copy in this package drifts and fails here.
    const config = buildVegaLiteConfig(echo);
    expect(config.range?.category).toEqual(
      getChartColorsFromResolver(echo).categorical(10),
    );
  });

  it('resolves every categorical slot through the caller token resolver', () => {
    const config = buildVegaLiteConfig(name => `value(${name})`);
    expect(config.range?.category).toEqual(
      getChartColorsFromResolver(echo)
        .categorical(10)
        .map(name => `value(${name})`),
    );
  });

  it('builds the diverging range as a blue-to-red ramp around a gray midpoint', () => {
    const config = buildVegaLiteConfig(token);
    expect(config.range?.diverging).toEqual([
      'resolved(--color-data-blue-5)',
      'resolved(--color-data-blue-4)',
      'resolved(--color-data-blue-3)',
      'resolved(--color-data-blue-2)',
      'resolved(--color-data-blue-1)',
      'resolved(--color-data-gray-1)',
      'resolved(--color-data-red-1)',
      'resolved(--color-data-red-2)',
      'resolved(--color-data-red-3)',
      'resolved(--color-data-red-4)',
      'resolved(--color-data-red-5)',
    ]);
    // Sequential ranges are ascending blues.
    expect(config.range?.heatmap).toEqual([
      'resolved(--color-data-blue-1)',
      'resolved(--color-data-blue-2)',
      'resolved(--color-data-blue-3)',
      'resolved(--color-data-blue-4)',
      'resolved(--color-data-blue-5)',
    ]);
  });

  it('applies the structural mark and layout constants', () => {
    const config = buildVegaLiteConfig(token);
    expect(config.line?.strokeWidth).toBe(DEFAULT_STROKE_WIDTH);
    expect(config.line?.strokeWidth).toBe(2);
    expect(config.point?.size).toBe(DEFAULT_POINT_SIZE);
    expect(config.point?.size).toBe(64);
    expect(config.legend?.orient).toBe(DEFAULT_LEGEND_ORIENT);
    expect(config.legend?.orient).toBe('right');
    expect(config.legend?.offset).toBe(LEGEND_OFFSET);
    expect(config.legend?.offset).toBe(16);
    expect(config.title?.offset).toBe(TITLE_OFFSET);
    expect(config.title?.offset).toBe(16);
    expect(config.padding).toBe(16);
    expect(config.scale?.barBandPaddingInner).toBe(0.1);
    expect(config.scale?.rectBandPaddingInner).toBe(0.1);
    expect(config.scale?.tickBandPaddingInner).toBe(0.1);
    expect(config.view?.stroke).toBeNull();
  });
});

describe('withAstryxConfig', () => {
  it('applies the themed config by default when no compile options are given', () => {
    const options = withAstryxConfig(echo);
    expect(options.config).toEqual(buildVegaLiteConfig(echo));
  });

  it('applies the themed config when compile options carry no config', () => {
    const logger = {
      level: () => logger,
      error: () => logger,
      warn: () => logger,
      info: () => logger,
      debug: () => logger,
    };
    const options = withAstryxConfig(echo, {logger});
    expect(options.logger).toBe(logger);
    expect(options.config).toEqual(buildVegaLiteConfig(echo));
  });

  it('lets user config win over the derived theme config', () => {
    const options = withAstryxConfig(echo, {
      config: {background: '#ff0000', axis: {labelFontSize: 99}},
    });
    expect(options.config?.background).toBe('#ff0000');
    expect(options.config?.axis?.labelFontSize).toBe(99);
  });

  it('keeps theme values the user did not override', () => {
    const options = withAstryxConfig(echo, {
      config: {background: '#ff0000'},
    });
    // Untouched theme keys survive the merge.
    expect(options.config?.range?.category).toEqual(
      getChartColorsFromResolver(echo).categorical(10),
    );
    expect(options.config?.axis?.labelColor).toBe('--color-text-secondary');
  });
});

describe('theme, caller and spec config through Vega-Lite', () => {
  const spec = {
    $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
    data: {
      values: [
        {a: 1, b: 1},
        {a: 2, b: 3},
      ],
    },
    mark: 'point',
    encoding: {
      x: {field: 'a', type: 'quantitative'},
      y: {field: 'b', type: 'quantitative'},
    },
  } as TopLevelSpec;

  /** The orients of the grid axes the compiled spec draws. */
  const gridOrients = (compiled: ReturnType<typeof compile>) =>
    (compiled.spec.axes ?? [])
      .filter(axis => axis.grid === true)
      .map(axis => axis.orient);

  it('draws only the y grid under the theme alone', () => {
    const orients = gridOrients(compile(spec, withAstryxConfig(echo)));
    expect(orients).toContain('left');
    expect(orients).not.toContain('bottom');
  });

  it("lets the caller's generic axis key outrank the theme's per-axis value", () => {
    const orients = gridOrients(
      compile(spec, withAstryxConfig(echo, {config: {axis: {grid: true}}})),
    );
    expect(orients).toContain('bottom');
  });

  it("lets the spec's inline generic axis key outrank the theme's per-axis value", () => {
    const inline = {
      ...spec,
      config: {axis: {grid: true}},
    } as TopLevelSpec;
    const orients = gridOrients(
      compile(inline, withAstryxConfig(echo, undefined, inline)),
    );
    expect(orients).toContain('bottom');
  });

  it("lets the caller's channel-level axis key outrank the theme's channel-and-type value", () => {
    const orients = gridOrients(
      compile(spec, withAstryxConfig(echo, {config: {axisY: {grid: false}}})),
    );
    expect(orients).not.toContain('left');
  });

  it("lets the spec's inline channel-level axis key outrank the theme's channel-and-type value", () => {
    const inline = {
      ...spec,
      config: {axisY: {grid: false}},
    } as TopLevelSpec;
    const orients = gridOrients(
      compile(inline, withAstryxConfig(echo, undefined, inline)),
    );
    expect(orients).not.toContain('left');
  });

  it("lets the caller's type-level axis key outrank the theme's channel-and-type value", () => {
    const orients = gridOrients(
      compile(
        spec,
        withAstryxConfig(echo, {
          config: {axisQuantitative: {grid: false}},
        }),
      ),
    );
    expect(orients).not.toContain('left');
  });

  it('ignores an orient block for an orient the chart does not draw', () => {
    // The x axis is at the bottom, so axisTop applies to no axis.
    const orients = gridOrients(
      compile(
        spec,
        withAstryxConfig(echo, {config: {axisTop: {grid: true}}}, spec),
      ),
    );
    expect(orients).not.toContain('bottom');
    const options = withAstryxConfig(
      echo,
      {config: {axisRight: {domain: true}}},
      spec,
    );
    expect(options.config?.axisY?.domain).toBe(false);
  });

  it('counts an orient block for an orient the chart draws', () => {
    const rightY = {
      ...spec,
      encoding: {
        ...(spec as {encoding: object}).encoding,
        y: {field: 'b', type: 'quantitative', axis: {orient: 'right'}},
      },
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisRight: {domain: true}}},
      rightY,
    );
    expect(options.config?.axisY).not.toHaveProperty('domain');
  });

  it('keeps the left axis themed when a key names only the right orient of a dual-axis chart', () => {
    const dual = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {
        values: [
          {a: 1, b: 1, c: 5},
          {a: 2, b: 3, c: 2},
        ],
      },
      layer: [
        {
          mark: 'line',
          encoding: {
            x: {field: 'a', type: 'quantitative'},
            y: {field: 'b', type: 'quantitative'},
          },
        },
        {
          mark: 'line',
          encoding: {
            x: {field: 'a', type: 'quantitative'},
            y: {field: 'c', type: 'quantitative', axis: {orient: 'right'}},
          },
        },
      ],
      resolve: {scale: {y: 'independent'}},
    } as TopLevelSpec;
    const compiled = compile(
      dual,
      withAstryxConfig(
        echo,
        {config: {axisRight: {domain: true, gridWidth: 2}}},
        dual,
      ),
    );
    const config = compiled.spec.config as Record<
      string,
      Record<string, unknown> | undefined
    >;
    expect(config.axisY?.domain).toBeUndefined();
    expect(config.axisLeft?.domain).toBe(false);
    expect(config.axisRight?.domain).toBe(true);
    expect(config.axisLeft?.gridWidth).toBe(0.5);
    expect(config.axisRight?.gridWidth).toBe(2);
  });

  it("keeps the caller's channel-level key on every axis of a dual-axis chart", () => {
    const dual = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {
        values: [
          {a: 1, b: 1, c: 5},
          {a: 2, b: 3, c: 2},
        ],
      },
      layer: [
        {
          mark: 'line',
          encoding: {
            x: {field: 'a', type: 'quantitative'},
            y: {field: 'b', type: 'quantitative'},
          },
        },
        {
          mark: 'line',
          encoding: {
            x: {field: 'a', type: 'quantitative'},
            y: {field: 'c', type: 'quantitative', axis: {orient: 'right'}},
          },
        },
      ],
      resolve: {scale: {y: 'independent'}},
    } as TopLevelSpec;
    const compiled = compile(
      dual,
      withAstryxConfig(
        echo,
        {config: {axisY: {domain: true}, axisRight: {domain: true}}},
        dual,
      ),
    );
    const config = compiled.spec.config as Record<
      string,
      Record<string, unknown> | undefined
    >;
    expect(config.axisLeft?.domain).not.toBe(false);
    expect(config.axisRight?.domain).toBe(true);
  });

  it('skips inline data when it reads the drawn axes', () => {
    const many = {
      ...spec,
      data: {
        values: Array.from({length: 150_000}, (_, index) => ({
          a: index,
          b: index,
        })),
      },
    } as TopLevelSpec;
    expect(() =>
      withAstryxConfig(echo, {config: {axisTop: {grid: true}}}, many),
    ).not.toThrow();
  });

  it('keeps the theme per-axis value for a key no override sets', () => {
    const options = withAstryxConfig(echo, {
      config: {axis: {labelFontSize: 14}},
    });
    expect(options.config?.axisX?.grid).toBe(false);
  });
});

describe('axes Vega-Lite places itself', () => {
  const values = [
    {a: 1, b: 1, c: 10},
    {a: 2, b: 3, c: 30},
  ];

  /** The orients of the axes the compiled spec draws. */
  const orients = (compiled: ReturnType<typeof compile>) =>
    (compiled.spec.axes ?? []).map(axis => axis.orient);

  it("keeps the caller's top block on a layer's second, independent x axis", () => {
    const dualX = {
      data: {values},
      layer: [
        {mark: 'point', encoding: {x: {field: 'a', type: 'quantitative'}}},
        {mark: 'point', encoding: {x: {field: 'c', type: 'quantitative'}}},
      ],
      resolve: {scale: {x: 'independent'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisTop: {domain: false}}},
      dualX,
    );
    // Vega-Lite moves the second x axis to the top.
    expect(orients(compile(dualX, options))).toEqual(
      expect.arrayContaining(['bottom', 'top']),
    );
    expect(options.config?.axisXQuantitative?.domain).toBeUndefined();
    expect(options.config?.axisTop?.domain).toBe(false);
    expect(options.config?.axisBottom?.domain).toBe(true);
  });

  it("keeps the theme on a layer's right y axis when the caller sets only the left one", () => {
    const dualY = {
      data: {values},
      encoding: {x: {field: 'a', type: 'quantitative'}},
      layer: [
        {mark: 'line', encoding: {y: {field: 'b', type: 'quantitative'}}},
        {mark: 'line', encoding: {y: {field: 'c', type: 'quantitative'}}},
      ],
      resolve: {scale: {y: 'independent'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisLeft: {domain: true}}},
      dualY,
    );
    // Vega-Lite moves the second y axis to the right.
    expect(orients(compile(dualY, options))).toEqual(
      expect.arrayContaining(['left', 'right']),
    );
    expect(options.config?.axisY?.domain).toBeUndefined();
    expect(options.config?.axisLeft?.domain).toBe(true);
    expect(options.config?.axisRight?.domain).toBe(false);
  });

  it("follows an x orient the caller's config sets", () => {
    const single = {
      data: {values},
      mark: 'point',
      encoding: {
        x: {field: 'a', type: 'quantitative'},
        y: {field: 'b', type: 'quantitative'},
      },
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisX: {orient: 'top'}, axisTop: {domain: false}}},
      single,
    );
    expect(orients(compile(single, options))).toContain('top');
    expect(options.config?.axisXQuantitative?.domain).toBeUndefined();
    expect(options.config?.axisTop?.domain).toBe(false);
  });

  it("keeps the caller's top block when a layer's views inherit the x encoding", () => {
    const inheritedX = {
      data: {values},
      encoding: {x: {field: 'a', type: 'quantitative'}},
      layer: [
        {mark: 'point', encoding: {y: {field: 'b', type: 'quantitative'}}},
        {mark: 'point', encoding: {y: {field: 'c', type: 'quantitative'}}},
      ],
      resolve: {scale: {x: 'independent'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisTop: {domain: false}}},
      inheritedX,
    );
    expect(orients(compile(inheritedX, options))).toEqual(
      expect.arrayContaining(['bottom', 'top']),
    );
    expect(options.config?.axisTop?.domain).toBe(false);
    expect(options.config?.axisBottom?.domain).toBe(true);
  });

  it("keeps the theme on a repeated layer's right y axis", () => {
    const repeatedY = {
      data: {values},
      repeat: {layer: ['b', 'c']},
      spec: {
        mark: 'line',
        encoding: {
          x: {field: 'a', type: 'quantitative'},
          y: {field: {repeat: 'layer'}, type: 'quantitative'},
        },
      },
      resolve: {scale: {y: 'independent'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisLeft: {domain: true}}},
      repeatedY,
    );
    expect(orients(compile(repeatedY, options))).toEqual(
      expect.arrayContaining(['left', 'right']),
    );
    expect(options.config?.axisRight?.domain).toBe(false);
  });
});

describe('mark and scale keys under the caller', () => {
  const lineSpec = {
    data: {
      values: [
        {a: 1, b: 1},
        {a: 2, b: 3},
      ],
    },
    mark: 'line',
    encoding: {
      x: {field: 'a', type: 'quantitative'},
      y: {field: 'b', type: 'quantitative'},
    },
  } as TopLevelSpec;

  it("lets the caller's mark key outrank the theme's line value", () => {
    const options = withAstryxConfig(
      echo,
      {config: {mark: {strokeWidth: 6}}},
      lineSpec,
    );
    // Vega-Lite reads `line` before `mark`, so the theme's line width is gone.
    expect(options.config?.line?.strokeWidth).toBeUndefined();
    expect(options.config?.line?.strokeCap).toBe('round');
    expect(options.config?.mark?.strokeWidth).toBe(6);
  });

  it("lets the caller's per-mark band padding apply", () => {
    const barSpec = {
      data: {
        values: [
          {a: 'x', b: 1},
          {a: 'y', b: 3},
        ],
      },
      mark: 'bar',
      encoding: {
        x: {field: 'a', type: 'nominal'},
        y: {field: 'b', type: 'quantitative'},
      },
    } as TopLevelSpec;
    const compiled = compile(
      barSpec,
      withAstryxConfig(echo, {config: {scale: {barBandPaddingInner: 0.5}}}),
    );
    const xScale = (compiled.spec.scales ?? []).find(
      scale => scale.name === 'x',
    ) as {paddingInner?: number} | undefined;
    expect(xScale?.paddingInner).toBe(0.5);
  });

  it('keeps a filled point in its own color', () => {
    const filledSpec = {
      data: {
        values: [
          {a: 1, b: 1},
          {a: 2, b: 3},
        ],
      },
      mark: {type: 'point', filled: true},
      encoding: {
        x: {field: 'a', type: 'quantitative'},
        y: {field: 'b', type: 'quantitative'},
      },
    } as TopLevelSpec;
    const compiled = compile(
      filledSpec,
      withAstryxConfig(echo, undefined, filledSpec),
    );
    expect(JSON.stringify(compiled.spec.marks)).not.toContain(
      '--color-background-card',
    );
  });

  it("keeps a line's point dots in the line color", () => {
    const dotted = {
      ...lineSpec,
      mark: {type: 'line', point: true},
    } as TopLevelSpec;
    const compiled = compile(dotted, withAstryxConfig(echo, undefined, dotted));
    expect(JSON.stringify(compiled.spec.marks)).not.toContain(
      '--color-background-card',
    );
  });

  it("lets the caller's point color fill a filled point", () => {
    const options = withAstryxConfig(echo, {
      config: {point: {color: 'red', filled: true}},
    });
    expect(options.config?.point?.fill).toBeUndefined();
  });

  it("keeps the hollow point fill under a caller's point color alone", () => {
    const options = withAstryxConfig(echo, {config: {point: {color: 'red'}}});
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it("keeps the hollow point fill under a spec's own point size", () => {
    const sized = {
      ...lineSpec,
      mark: 'point',
      config: {point: {size: 80}},
    } as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, sized);
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it("keeps the hollow point fill under a caller's mark color alone", () => {
    const pointSpec = {...lineSpec, mark: 'point'} as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {mark: {color: 'red'}}},
      pointSpec,
    );
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it('keeps the hollow point fill when nothing fills a point', () => {
    const pointSpec = {...lineSpec, mark: 'point'} as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, pointSpec);
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it("keeps the dots a caller's line config turns on in their color", () => {
    const options = withAstryxConfig(
      echo,
      {config: {line: {point: true}}},
      lineSpec,
    );
    expect(options.config?.point?.fill).toBeUndefined();
    const compiled = compile(lineSpec, options);
    expect(JSON.stringify(compiled.spec.marks)).not.toContain(
      '--color-background-card',
    );
  });

  it("keeps the dots a spec's own area config turns on in their color", () => {
    const areaSpec = {
      ...lineSpec,
      mark: 'area',
      config: {area: {point: true}},
    } as TopLevelSpec;
    const compiled = compile(
      areaSpec,
      withAstryxConfig(echo, undefined, areaSpec),
    );
    expect(JSON.stringify(compiled.spec.marks)).not.toContain(
      '--color-background-card',
    );
  });

  it("keeps the dots a line's shape encoding draws in their color", () => {
    const shaped = {
      ...lineSpec,
      encoding: {
        ...(lineSpec as {encoding: object}).encoding,
        shape: {field: 'a', type: 'nominal'},
      },
    } as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, shaped);
    expect(options.config?.point?.fill).toBeUndefined();
  });

  it('keeps the hollow point fill on a point mark with a shape encoding', () => {
    const shaped = {
      ...lineSpec,
      mark: 'point',
      encoding: {
        ...(lineSpec as {encoding: object}).encoding,
        shape: {field: 'a', type: 'nominal'},
      },
    } as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, shaped);
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it("keeps the dots a rule's shape encoding draws in their color", () => {
    const ruleSpec = {
      ...lineSpec,
      mark: 'rule',
      encoding: {
        ...(lineSpec as {encoding: object}).encoding,
        shape: {field: 'a', type: 'nominal'},
      },
    } as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, ruleSpec);
    expect(options.config?.point?.fill).toBeUndefined();
  });

  it('keeps the hollow point fill under a hollow line overlay', () => {
    const hollow = {
      ...lineSpec,
      mark: {type: 'line', point: {filled: false}},
    } as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, hollow);
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it("keeps a scatter plot's hollow fill under a shared line point config", () => {
    const pointSpec = {...lineSpec, mark: 'point'} as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {line: {point: true}}},
      pointSpec,
    );
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it('keeps points a named style fills in their color', () => {
    const pointSpec = {...lineSpec, mark: 'point'} as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {style: {point: {filled: true}}}},
      pointSpec,
    );
    expect(options.config?.point?.fill).toBeUndefined();
  });

  it("keeps the hollow point fill under a caller's guide style fill", () => {
    const pointSpec = {...lineSpec, mark: 'point'} as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {style: {'guide-label': {fill: 'red'}}}},
      pointSpec,
    );
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it("keeps the hollow point fill when a point mark's own filled: false wins", () => {
    const hollow = {
      ...lineSpec,
      mark: {type: 'point', filled: false},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {point: {filled: true}}},
      hollow,
    );
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  describe('a dual-axis chart whose left y is not quantitative', () => {
    const dualWith = (left: Record<string, unknown>) =>
      ({
        $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
        data: {values: [{a: 1, c: 2, category: 'x'}]},
        layer: [
          {
            mark: 'bar',
            encoding: {x: {field: 'a', type: 'quantitative'}, y: left},
          },
          {
            mark: 'line',
            encoding: {
              x: {field: 'a', type: 'quantitative'},
              y: {field: 'c', type: 'quantitative', axis: {orient: 'right'}},
            },
          },
        ],
        resolve: {scale: {y: 'independent'}},
      }) as TopLevelSpec;
    const leftGrid = (left: Record<string, unknown>) => {
      const spec = dualWith(left);
      const options = withAstryxConfig(
        echo,
        {config: {axisRight: {grid: false}}},
        spec,
      );
      return (options.config as Record<string, Record<string, unknown>>)
        .axisLeft?.grid;
    };

    it('reads an untyped field as nominal', () => {
      expect(leftGrid({field: 'category'})).toBeUndefined();
    });

    it('reads an untyped field with an array sort as ordinal', () => {
      expect(leftGrid({field: 'category', sort: ['y', 'x']})).toBeUndefined();
    });

    it('reads an untyped string datum as nominal', () => {
      expect(leftGrid({datum: 'x'})).toBeUndefined();
    });

    it('still moves the quantitative grid to a typed quantitative left axis', () => {
      expect(leftGrid({field: 'a', type: 'quantitative'})).toBe(true);
    });
  });

  it('keeps points that name a style in their color under a filled point style', () => {
    const styled = {
      ...lineSpec,
      mark: {type: 'point', style: 'emphasis'},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {style: {point: {filled: true}}}},
      styled,
    );
    expect(options.config?.point?.fill).toBeUndefined();
  });

  it("lets the caller's orient key beat the theme on an untyped log-scale axis", () => {
    const logSpec = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {values: [{a: 1, b: 10}]},
      mark: 'line',
      encoding: {
        x: {field: 'a', type: 'quantitative'},
        y: {field: 'b', scale: {type: 'log'}},
      },
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisLeft: {grid: false}}},
      logSpec,
    );
    const config = options.config as Record<string, Record<string, unknown>>;
    expect(config.axisYQuantitative?.grid).toBeUndefined();
    expect(config.axisLeft?.grid).toBe(false);
  });

  it("keeps a boxplot's filled outliers in their color", () => {
    const box = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {values: [{v: 1}, {v: 2}, {v: 3}, {v: 40}]},
      mark: {type: 'boxplot', outliers: {filled: true}},
      encoding: {y: {field: 'v', type: 'quantitative'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, box);
    expect(options.config?.point?.fill).toBeUndefined();
    const compiled = compile(box, options);
    expect(JSON.stringify(compiled.spec.marks)).not.toContain(
      '--color-background-card',
    );
  });

  it("keeps a boxplot's hollow outliers on the card fill", () => {
    const box = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {values: [{v: 1}, {v: 2}, {v: 3}, {v: 40}]},
      mark: 'boxplot',
      encoding: {y: {field: 'v', type: 'quantitative'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(echo, undefined, box);
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it("lets the caller's orient key beat the theme on an untyped sequential-scale axis", () => {
    const seqSpec = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {values: [{a: 1, b: 10}]},
      mark: 'line',
      encoding: {
        x: {field: 'a', type: 'quantitative'},
        y: {field: 'b', scale: {type: 'sequential'}},
      },
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {axisLeft: {grid: false}}},
      seqSpec,
    );
    const config = options.config as Record<string, Record<string, unknown>>;
    expect(config.axisYQuantitative?.grid).toBeUndefined();
    expect(config.axisLeft?.grid).toBe(false);
  });

  it("keeps a boxplot's outliers in their color when their own style fills them", () => {
    const box = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {values: [{v: 1}, {v: 2}, {v: 3}, {v: 40}]},
      mark: {type: 'boxplot', outliers: {style: 'dots'}},
      encoding: {y: {field: 'v', type: 'quantitative'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {style: {dots: {filled: true}}}},
      box,
    );
    expect(options.config?.point?.fill).toBeUndefined();
    const compiled = compile(box, options);
    expect(JSON.stringify(compiled.spec.marks)).not.toContain(
      '--color-background-card',
    );
  });

  it('keeps hollow outliers on the card fill when their own style replaces a filled boxplot-outliers style', () => {
    const box = {
      $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
      data: {values: [{v: 1}, {v: 2}, {v: 3}, {v: 40}]},
      mark: {type: 'boxplot', outliers: {style: 'dots'}},
      encoding: {y: {field: 'v', type: 'quantitative'}},
    } as TopLevelSpec;
    const options = withAstryxConfig(
      echo,
      {config: {style: {'boxplot-outliers': {filled: true}}}},
      box,
    );
    expect(options.config?.point?.fill).toBe('--color-background-card');
  });

  it('keeps the card fill under a min-max boxplot, which draws no outliers', () => {
    for (const box of [
      {
        mark: {type: 'boxplot', extent: 'min-max', outliers: {filled: true}},
        config: undefined,
      },
      {
        mark: {type: 'boxplot', outliers: {filled: true}},
        config: {boxplot: {extent: 'min-max'}},
      },
    ] as const) {
      const spec = {
        $schema: 'https://vega.github.io/schema/vega-lite/v6.json',
        data: {values: [{v: 1}, {v: 2}, {v: 3}, {v: 40}]},
        mark: box.mark,
        encoding: {y: {field: 'v', type: 'quantitative'}},
      } as TopLevelSpec;
      const options = withAstryxConfig(
        echo,
        box.config == null ? undefined : {config: box.config},
        spec,
      );
      expect(options.config?.point?.fill).toBe('--color-background-card');
      // Vega-Lite draws no outlier marks for it.
      expect(JSON.stringify(compile(spec, options).spec.marks)).not.toContain(
        'boxplot-outliers',
      );
    }
  });
});
