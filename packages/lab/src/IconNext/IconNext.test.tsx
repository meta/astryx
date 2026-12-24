// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRef} from 'react';
import {describe, expect, it} from 'vitest';
import {render} from '@testing-library/react';
import {Icon} from '@astryxdesign/core/Icon';
import {IconNext} from './IconNext';
import {readSvgMarkup} from './glyphComponent';
import {isTopoiconGlyph, topoiconGlyphs} from './glyphs';
import {topoiconStarterGlyphs as glyphs} from './starterGlyphs';
import {mono, standard, withAxis} from '../topoicon/generate/iconSet';

const bell = glyphs.bell!;
const heart = glyphs.heart!;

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
    expect(svg.getAttribute('class')).toBe(
      svgOf(core.container).getAttribute('class'),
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

  it('changes the drawing with the weight axis', () => {
    const regular = pathData(
      render(<IconNext icon={bell} weight={500} size="lg" />).container,
    );
    const bold = pathData(
      render(<IconNext icon={bell} weight={700} size="lg" />).container,
    );
    expect(bold).not.toEqual(regular);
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
    const missingBold = pathData(
      render(<IconNext icon={heart} variant="sketch" weight={700} size="lg" />)
        .container,
    );
    const outlineBold = pathData(
      render(<IconNext icon={heart} weight={700} size="lg" />).container,
    );
    expect(missingBold).toEqual(outlineBold);
    expect(missingBold).not.toEqual(outline);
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

  it('keeps the same svg mounted on a rerender, and draws a new path for a new weight', () => {
    const view = render(<IconNext icon={bell} weight={600} />);
    const before = svgOf(view.container);
    const beforePaths = pathData(view.container);
    view.rerender(<IconNext icon={bell} weight={600} />);
    expect(svgOf(view.container)).toBe(before);
    view.rerender(<IconNext icon={bell} weight={700} />);
    expect(pathData(view.container)).not.toEqual(beforePaths);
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
