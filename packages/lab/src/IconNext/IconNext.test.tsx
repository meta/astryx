// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRef} from 'react';
import {describe, expect, it} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {render} from '@testing-library/react';
import {Icon} from '@astryxdesign/core/Icon';
import {defineTheme, Theme, type DefinedTheme} from '@astryxdesign/core/theme';
import {IconNext, type IconNextProps} from './IconNext';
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

describe('IconNext weight from the theme', () => {
  type WeightTokens = NonNullable<Parameters<typeof defineTheme>[0]['tokens']>;
  const themeWith = (name: string, tokens: WeightTokens) =>
    defineTheme({name: `icon-next-${name}`, tokens});
  const draw = (
    props: Partial<IconNextProps> = {},
    theme?: DefinedTheme,
  ): Array<string | null> => {
    const icon = <IconNext icon={bell} size="lg" {...props} />;
    const view = render(theme ? <Theme theme={theme}>{icon}</Theme> : icon);
    const paths = pathData(view.container);
    view.unmount();
    return paths;
  };
  const regular = themeWith('regular', {});
  const bolder = themeWith('bolder', {
    '--font-weight-normal': '500',
    '--font-weight-semibold': '700',
  });

  it('draws the five standard weights apart, so the checks below can tell them', () => {
    const drawings = [300, 400, 500, 600, 700].map(weight =>
      JSON.stringify(draw({weight})),
    );
    expect(new Set(drawings).size).toBe(5);
  });

  it('keeps the default drawing without a theme and in a theme with normal body text', () => {
    expect(draw()).toEqual(draw({weight: 500}));
    expect(draw({}, regular)).toEqual(draw({weight: 500}));
    expect(draw({set: mono}, regular)).toEqual(draw({set: mono, weight: 500}));
  });

  it("moves an omitted weight with the theme's body text", () => {
    expect(draw({}, bolder)).toEqual(draw({weight: 600}));
    const lighter = themeWith('lighter', {'--text-body-weight': '300'});
    expect(draw({}, lighter)).toEqual(draw({weight: 400}));
  });

  it('follows typography.body.weight', () => {
    const theme = defineTheme({
      name: 'icon-next-typography',
      typography: {scale: {base: 14, ratio: 1.2}, body: {weight: 'medium'}},
    });
    expect(draw({}, theme)).toEqual(draw({weight: 600}));
  });

  it("takes the theme's weight for a named text type", () => {
    expect(draw({weight: 'body'}, regular)).toEqual(draw({weight: 400}));
    expect(draw({weight: 'label'}, regular)).toEqual(draw({weight: 500}));
    expect(draw({weight: 'heading-1'}, regular)).toEqual(draw({weight: 600}));
    expect(draw({weight: 'heading-1'}, bolder)).toEqual(draw({weight: 700}));
    expect(draw({weight: 'heading-1'})).toEqual(draw({weight: 600}));
  });

  it('uses the nearest theme and redraws when the theme changes', () => {
    const icon = <IconNext icon={bell} size="lg" />;
    const nested = render(
      <Theme theme={bolder}>
        <Theme theme={regular}>{icon}</Theme>
      </Theme>,
    );
    expect(pathData(nested.container)).toEqual(draw({weight: 500}));
    const view = render(<Theme theme={regular}>{icon}</Theme>);
    view.rerender(<Theme theme={bolder}>{icon}</Theme>);
    expect(pathData(view.container)).toEqual(draw({weight: 600}));
  });

  it('lets a numeric weight win over the theme', () => {
    expect(draw({weight: 300}, bolder)).toEqual(draw({weight: 300}));
  });

  it('snaps to the standard set and clamps to the mono set', () => {
    const odd = themeWith('odd', {
      '--text-body-weight': '1000',
      '--text-label-weight': '630',
      '--text-code-weight': '50',
    });
    expect(draw({}, odd)).toEqual(draw({weight: 700}));
    expect(draw({weight: 'label'}, odd)).toEqual(draw({weight: 600}));
    expect(draw({weight: 'code'}, odd)).toEqual(draw({weight: 300}));
    expect(draw({set: mono}, odd)).toEqual(draw({set: mono, weight: 900}));
    expect(draw({set: mono, weight: 'label'}, odd)).toEqual(
      draw({set: mono, weight: 630}),
    );
    expect(draw({set: mono, weight: 'code'}, odd)).toEqual(
      draw({set: mono, weight: 100}),
    );
  });

  it('reads var() references and keywords, and draws the default for unusable values', () => {
    const values = themeWith('values', {
      '--text-body-weight': 'inherit',
      '--text-label-weight': 'var(--text-heading-2-weight)',
      '--text-heading-2-weight': 'var(--missing, var(--font-weight-bold))',
      '--text-code-weight': 'bold',
      '--text-supporting-weight': 'normal',
      '--text-large-weight': 'var(--missing)',
      '--text-heading-3-weight': '0',
    });
    expect(draw({weight: 'label'}, values)).toEqual(draw({weight: 700}));
    expect(draw({weight: 'code'}, values)).toEqual(draw({weight: 700}));
    expect(draw({weight: 'supporting'}, values)).toEqual(draw({weight: 400}));
    for (const weight of [undefined, 'large', 'heading-3'] as const) {
      expect(draw({weight}, values)).toEqual(draw({weight: 500}));
    }
    expect(draw({weight: 'unknown' as 'body'}, values)).toEqual(
      draw({weight: 500}),
    );
  });

  it('draws the theme weight in server markup', () => {
    const paths = (markup: string) =>
      [...markup.matchAll(/ d="([^"]*)"/g)].map(match => match[1]);
    const markup = renderToStaticMarkup(
      <Theme theme={bolder}>
        <IconNext icon={bell} size="lg" />
      </Theme>,
    );
    expect(paths(markup)).toEqual(draw({weight: 600}));
  });

  it('renders names and SVG components as core Icon does in a bolder theme', () => {
    for (const icon of ['close', Stub] as const) {
      const next = render(
        <Theme theme={bolder}>
          <IconNext icon={icon} weight="heading-1" />
        </Theme>,
      );
      const core = render(
        <Theme theme={bolder}>
          <Icon icon={icon} />
        </Theme>,
      );
      expect(next.container.innerHTML).toBe(core.container.innerHTML);
    }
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
