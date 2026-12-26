// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import * as stylex from '@stylexjs/stylex';
import {createRef} from 'react';
import {describe, expect, it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {render} from '@testing-library/react';
import {Icon} from '@astryxdesign/core/Icon';
import {IconNext, type IconNextProps} from './IconNext';
import {readSvgMarkup} from './glyphComponent';
import {isTopoiconGlyph, topoiconGlyphs} from './glyphs';
import {topoiconStarterGlyphs as glyphs} from './starterGlyphs';
import {cssWeightDrawing} from '../topoicon/generate/cssWeight';
import {applyMatrixToLoop} from '../topoicon/generate/geometry';
import {mono, standard, withAxis} from '../topoicon/generate/iconSet';
import {
  drawGlyph,
  masterBounds,
  selectGlyph,
  type SourceIcon,
} from '../topoicon/generate/renderer';

const bell = glyphs.bell!;
const heart = glyphs.heart!;

const overrides = stylex.create({weight: {fontWeight: 300}});

function svgOf(container: HTMLElement): SVGSVGElement {
  const svg = container.querySelector('svg');
  if (svg === null) {
    throw new Error('no svg');
  }
  return svg;
}

const pathData = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('path')).map(p => p.getAttribute('d'));

function Stub(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" {...props}>
      <path d="M0 0h24v24H0z" />
    </svg>
  );
}

describe('IconNext', () => {
  it('renders a semantic name exactly as core Icon does', () => {
    const next = render(<IconNext icon="close" size="lg" color="accent" />);
    const core = render(<Icon icon="close" size="lg" color="accent" />);
    expect(next.container.innerHTML).toBe(core.container.innerHTML);
  });

  it('renders an SVG component exactly as core Icon does', () => {
    const next = render(<IconNext icon={Stub} size="sm" label="Stub" />);
    const core = render(<Icon icon={Stub} size="sm" label="Stub" />);
    expect(next.container.innerHTML).toBe(core.container.innerHTML);
  });

  it('draws a glyph as an svg with core Icon size and colour classes', () => {
    const {container} = render(
      <IconNext icon={bell} size="lg" color="accent" />,
    );
    const svg = svgOf(container);
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.querySelectorAll('path').length).toBeGreaterThan(0);
    const core = render(<Icon icon={Stub} size="lg" color="accent" />);
    expect([...svg.classList]).toEqual(
      expect.arrayContaining([...svgOf(core.container).classList]),
    );
  });

  it('is decorative by default and named with a label', () => {
    const decorative = svgOf(render(<IconNext icon={bell} />).container);
    expect(decorative.getAttribute('aria-hidden')).toBe('true');
    const named = svgOf(
      render(<IconNext icon={bell} label="Alerts" />).container,
    );
    expect(named.getAttribute('role')).toBe('img');
    expect(named.getAttribute('aria-label')).toBe('Alerts');
    expect(named.querySelector('title')).toBeNull();
  });

  it('forwards the ref to the svg', () => {
    const ref = createRef<SVGSVGElement>();
    render(<IconNext icon={bell} ref={ref} />);
    expect(ref.current?.tagName.toLowerCase()).toBe('svg');
  });

  it('paints with currentColor', () => {
    const {container} = render(<IconNext icon={bell} />);
    for (const path of container.querySelectorAll('path')) {
      expect(path.getAttribute('fill')).toBe('currentColor');
    }
  });

  it('draws the filled variant, and the outline for a variant the glyph lacks', () => {
    const outline = pathData(
      render(<IconNext icon={heart} size="lg" />).container,
    );
    const filled = pathData(
      render(<IconNext icon={heart} variant="filled" size="lg" />).container,
    );
    const missing = pathData(
      render(<IconNext icon={heart} variant="sketch" size="lg" />).container,
    );
    expect(filled).not.toEqual(outline);
    expect(missing).toEqual(outline);
  });

  it('draws crisp cells on the pixel grid', () => {
    const svg = svgOf(
      render(<IconNext icon={bell} pixelGrid={12} />).container,
    );
    expect(svg.getAttribute('shape-rendering')).toBe('crispEdges');
  });

  it('uses the given icon set', () => {
    const standardBold = pathData(
      render(<IconNext icon={bell} weight={700} size="lg" />).container,
    );
    const monoBold = pathData(
      render(<IconNext icon={bell} set={mono} weight={700} size="lg" />)
        .container,
    );
    expect(monoBold).not.toEqual(standardBold);
  });

  it('draws two sets with the same name apart', () => {
    const offsetAxis = (delta: number) => ({
      type: 'number' as const,
      min: 0,
      max: 1000,
      default: 500,
      apply: () => ({transforms: [{name: 'offset' as const, delta}]}),
    });
    const thin = withAxis(standard, 'weight', offsetAxis(-0.2));
    const thick = withAxis(standard, 'weight', offsetAxis(0.4));
    expect(thin.name).toBe(thick.name);
    const a = pathData(
      render(<IconNext icon={bell} set={thin} weight={500} />).container,
    );
    const b = pathData(
      render(<IconNext icon={bell} set={thick} weight={500} />).container,
    );
    expect(a).not.toEqual(b);
  });

  it("reads a glyph's own value axes from the model and announces the value", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const bytes = new Uint8Array(
      fs.readFileSync(
        path.join(
          here,
          '..',
          'topoicon',
          '__fixtures__',
          'exact',
          'axes-v4.bin',
        ),
      ),
    );
    const house = topoiconGlyphs(bytes).house!;
    expect(house.axes).toBeDefined();
    // Without axes the glyph stays decorative, as an Icon without a label.
    expect(
      svgOf(
        render(<IconNext icon={house} variant="filled" />).container,
      ).getAttribute('aria-hidden'),
    ).toBe('true');
    expect(
      svgOf(
        render(
          <IconNext
            icon={house}
            variant="filled"
            axes={{level: 0.5}}
            label=""
          />,
        ).container,
      ).getAttribute('aria-hidden'),
    ).toBe('true');
    // A glyph without an outline draws its first variant by default.
    expect(
      pathData(render(<IconNext icon={house} />).container).length,
    ).toBeGreaterThan(0);
    const svg = svgOf(
      render(<IconNext icon={house} variant="filled" axes={{level: 0.5}} />)
        .container,
    );
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('House 50%');
    const named = svgOf(
      render(
        <IconNext
          icon={house}
          variant="filled"
          axes={{level: 0.5}}
          label="Home"
        />,
      ).container,
    );
    expect(named.getAttribute('aria-label')).toBe('Home');
  });

  it('ignores axes the set and glyph do not declare, even ones named like render options', () => {
    const plain = pathData(
      render(<IconNext icon={bell} size="lg" />).container,
    );
    const stray = render(
      <IconNext icon={bell} size="lg" axes={{size: 12, title: 7}} />,
    ).container;
    expect(pathData(stray)).toEqual(plain);
    expect(svgOf(stray).getAttribute('aria-hidden')).toBe('true');
  });

  it('tells glyphs from names and components', () => {
    expect(isTopoiconGlyph(bell)).toBe(true);
    expect(isTopoiconGlyph('bell')).toBe(false);
    expect(isTopoiconGlyph(Stub)).toBe(false);
    expect(isTopoiconGlyph({variants: {}})).toBe(false);
  });
});

describe('IconNext weight from CSS', () => {
  const draw = (props: Partial<IconNextProps> = {}) => {
    const {container} = render(<IconNext icon={bell} size="lg" {...props} />);
    return {svg: svgOf(container), paths: pathData(container)};
  };
  const fontWeight = (svg: SVGSVGElement) =>
    svg.style.getPropertyValue('--x-fontWeight');
  const outline = (svg: SVGSVGElement) =>
    svg.querySelector<SVGGElement>('g > g');

  it('sets no font weight by default, so the icon inherits it', () => {
    expect(fontWeight(draw().svg)).toBe('');
    expect(fontWeight(draw({weight: 'inherit'}).svg)).toBe('');
  });

  it("sets a number, or the theme's weight for a text type", () => {
    expect(fontWeight(draw({weight: 650}).svg)).toBe('650');
    expect(fontWeight(draw({weight: 'heading-1'}).svg)).toBe(
      'var(--text-heading-1-weight)',
    );
  });

  it('lets xstyle win over weight', () => {
    const {svg} = draw({weight: 700, xstyle: overrides.weight});
    expect(getComputedStyle(svg).fontWeight).toBe('300');
  });

  it('keeps one drawing and the same svg for every weight', () => {
    const view = render(<IconNext icon={bell} weight={300} />);
    const svg = svgOf(view.container);
    const paths = pathData(view.container);
    for (const weight of [700, 'label', 'inherit'] as const) {
      view.rerender(<IconNext icon={bell} weight={weight} />);
      expect(svgOf(view.container)).toBe(svg);
      expect(pathData(view.container)).toEqual(paths);
    }
  });

  it('outlines the ink in its own colour, and not the duotone wash', () => {
    const {svg} = draw({variant: 'duotone'});
    const ink = [...outline(svg)!.querySelectorAll('path')];
    const all = [...svg.querySelectorAll('path')];
    expect(ink.length).toBeGreaterThan(0);
    expect(all.length).toBeGreaterThan(ink.length);
    for (const path of all) {
      expect(path.getAttribute('stroke')).toBe(
        ink.includes(path) ? path.getAttribute('fill') : null,
      );
    }
  });

  it('limits the outline where a gap would close', () => {
    const limit = (size: IconNextProps['size']) =>
      outline(draw({icon: glyphs.settings!, size}).svg)!.style.getPropertyValue(
        '--_icon-max-outline',
      );
    expect(limit('lg')).toBe('');
    expect(parseFloat(limit('xsm'))).toBeLessThan(1);
  });

  it('draws a number, or the default, where CSS cannot set the weight', () => {
    for (const props of [
      {set: mono},
      {pixelGrid: 24},
      {icon: heart, variant: 'filled'},
    ] as const) {
      const drawn = draw(props);
      expect(outline(drawn.svg)).toBeNull();
      expect(drawn.paths).toEqual(draw({...props, weight: 500}).paths);
      expect(drawn.paths).toEqual(draw({...props, weight: 'label'}).paths);
    }
    expect(draw({set: mono, weight: 700}).paths).not.toEqual(
      draw({set: mono}).paths,
    );
  });

  it('writes the font once, in the head, in server markup', () => {
    const markup = renderToStaticMarkup(
      <html>
        <head />
        <body>
          <IconNext icon={bell} />
          <IconNext icon={heart} weight={700} />
        </body>
      </html>,
    );
    expect(markup.match(/@font-face/g)).toHaveLength(1);
    expect(markup.indexOf('@font-face')).toBeLessThan(
      markup.indexOf('</head>'),
    );
  });

  it('renders names and SVG components as core Icon does with a weight', () => {
    for (const icon of ['close', Stub] as const) {
      const next = render(<IconNext icon={icon} weight="heading-1" />);
      const core = render(<Icon icon={icon} />);
      expect(next.container.innerHTML).toBe(core.container.innerHTML);
    }
  });
});

describe('cssWeightDrawing', () => {
  it.each(Object.keys(glyphs))(
    'keeps the %s outline within the critical values of the model',
    name => {
      const glyph = glyphs[name]!;
      for (const size of [12, 16, 20, 24]) {
        const drawing = cssWeightDrawing(glyph, 'outline', size)!;
        const delta = (weight: number) =>
          drawGlyph(selectGlyph(glyph as SourceIcon, 'outline'), {
            size,
            weight,
          }).delta;
        expect(drawing.maxOutline).toBeGreaterThan(0);
        expect(drawing.maxOutline / 2).toBeCloseTo(
          delta(0.25) - delta(-0.25),
          6,
        );
      }
    },
  );

  it('keeps the widest outline of every variant inside the frame', () => {
    const square = (inset: number): Array<[number, number]> => [
      [inset, inset],
      [24 - inset, inset],
      [24 - inset, 24 - inset],
      [inset, 24 - inset],
    ];
    const edgeToEdge = {
      ...bell,
      name: 'edge-to-edge',
      variants: {
        outline: {
          critical: {
            delta_max_u: 0.9,
            delta_vis_u: 0.5,
            delta_predicted_u: 0,
            delta_binding: null,
            deaths: [],
          },
          surfaces: [{outer: square(0), holes: [square(2).reverse()]}],
        },
      },
    } as unknown as typeof bell;
    for (const glyph of [...Object.values(glyphs), edgeToEdge]) {
      for (const variant of Object.keys(glyph!.variants)) {
        for (const size of [12, 16, 20, 24]) {
          const drawing = cssWeightDrawing(glyph!, variant, size);
          if (drawing === null) {
            continue;
          }
          const lightest = drawGlyph(
            selectGlyph(glyph as SourceIcon, variant),
            {size, weight: -0.25},
          );
          const [x0, y0, x1, y1] = masterBounds(lightest.master);
          const half = drawing.maxOutline / 2;
          const matrix = drawing.matrix?.match(/-?[\d.]+/g)?.map(Number);
          const corners: Array<[number, number]> = [
            [x0 - half, y0 - half],
            [x1 + half, y1 + half],
          ];
          const fitted = matrix ? applyMatrixToLoop(corners, matrix) : corners;
          const name = `${glyph!.name} ${variant} at ${size}px`;
          expect(Math.min(...fitted.flat()), name).toBeGreaterThan(-0.005);
          expect(Math.max(...fitted.flat()), name).toBeLessThan(24.005);
        }
      }
    }
  });

  it('has no drawing for a filled glyph or a glyph drawn per weight', () => {
    expect(cssWeightDrawing(heart, 'filled', 24)).toBeNull();
    const {outline: master} = bell.variants as Record<string, never>;
    const drawnBold = {
      ...bell,
      variants: {...bell.variants, 'outline@700': master},
    };
    expect(
      cssWeightDrawing(drawnBold as typeof bell, 'outline', 24),
    ).toBeNull();
  });
});

describe('readSvgMarkup', () => {
  it('keeps the viewBox and nested shapes, renames attributes and drops the title', () => {
    const markup = readSvgMarkup(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" role="img"><title>Bell</title>' +
        '<g transform="matrix(1 0 0 1 0 0)"><path d="M1 1L2 2Z" fill="currentColor" fill-rule="evenodd"/></g></svg>',
    );
    expect(markup.attributes).toEqual({viewBox: '0 0 24 24'});
    expect(markup.children).toHaveLength(1);
    const {container} = render(<svg>{markup.children}</svg>);
    const path = container.querySelector('g > path');
    expect(path?.getAttribute('fill-rule')).toBe('evenodd');
    expect(container.querySelector('title')).toBeNull();
  });
});
