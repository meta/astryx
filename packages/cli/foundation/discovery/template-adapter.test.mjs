// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Colocated tests for template-adapter's `extractComponents`.
 *
 * `extractComponents` scrapes the components a page template renders out of its
 * JSX. Three callers depend on it: `template <name>` and `template --skeleton`
 * print it as "components used", and `search`/`build` index it as keywords.
 * It had no test coverage, and the tag regex was matching TypeScript generic
 * argument lists as if they were JSX tags — so type names (`Record`,
 * `SVGProps`, `ReadonlySet`, and every local type alias) were being reported as
 * rendered components and indexed as search keywords.
 */

import {describe, it, expect, beforeAll, afterAll} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {
  effectiveTemplateDiscovery,
  extractComponents,
  findPageDocFile,
  stripTemplateAssetRefs,
} from './template-adapter.mjs';

/** @type {string} */
let dir;

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-extract-'));
});

afterAll(() => {
  fs.rmSync(dir, {recursive: true, force: true});
});

/**
 * @param {string} name
 * @param {string} src
 * @returns {string}
 */
function writePage(name, src) {
  const file = path.join(dir, `${name}.tsx`);
  fs.writeFileSync(file, src);
  return file;
}

describe('extractComponents — JSX tags', () => {
  it('extracts rendered components', () => {
    const file = writePage(
      'basic',
      `'use client';
      import {Layout} from '@astryxdesign/core/Layout';
      import {Dialog} from '@astryxdesign/core/Dialog';
      import {TreeList} from '@astryxdesign/core/TreeList';
      export default function Page() {
        return (
          <Layout content={<Dialog><TreeList /></Dialog>} />
        );
      }`,
    );
    const got = extractComponents(file);
    expect(got).toContain('Layout');
    expect(got).toContain('Dialog');
    expect(got).toContain('TreeList');
  });

  it('extracts a component opening a JSX expression, not just a statement', () => {
    const file = writePage(
      'mapped',
      `import {List} from '@astryxdesign/core/List';
      import {Avatar} from '@astryxdesign/core/Avatar';
      export default function Page() {
        return <List>{rows.map(r => <Avatar key={r.id} />)}</List>;
      }`,
    );
    expect(extractComponents(file)).toContain('Avatar');
  });

  it('drops ubiquitous primitives so they do not drown the signal', () => {
    const file = writePage(
      'ubiquitous',
      `import {VStack} from '@astryxdesign/core/Stack';
      import {Text} from '@astryxdesign/core/Text';
      import {Button} from '@astryxdesign/core/Button';
      import {Card} from '@astryxdesign/core/Card';
      export default function Page() {
        return <VStack><Text>hi</Text><Button /><Card /></VStack>;
      }`,
    );
    const got = extractComponents(file);
    expect(got).not.toContain('VStack');
    expect(got).not.toContain('Text');
    expect(got).not.toContain('Button');
    expect(got).toContain('Card');
  });
});

describe('extractComponents — TypeScript generics are not components', () => {
  it('ignores generic argument lists', () => {
    const file = writePage(
      'generics',
      `import type {ComponentType, SVGProps} from 'react';
      import {Dialog} from '@astryxdesign/core/Dialog';
      type Phase = 'a' | 'b';
      export default function Page() {
        const [sel, setSel] = useState<ReadonlySet<string>>(new Set());
        const rows = useMemo<Array<StockRow>>(() => [], []);
        const icon: ComponentType<SVGProps<SVGSVGElement>> = Placeholder;
        const byPhase: Record<string, Phase> = {};
        return <Dialog />;
      }`,
    );
    const got = extractComponents(file);
    for (const typeName of [
      'ReadonlySet',
      'Array',
      'StockRow',
      'SVGProps',
      'SVGSVGElement',
      'Record',
      'Phase',
    ]) {
      expect(got).not.toContain(typeName);
    }
    expect(got).toContain('Dialog');
  });

  it('still ignores a generic when the JSX it precedes is valid', () => {
    const file = writePage(
      'mixed',
      `import {Banner} from '@astryxdesign/core/Banner';
      export default function Page() {
        const m = new Map<string, Severity>();
        return <Banner />;
      }`,
    );
    const got = extractComponents(file);
    expect(got).not.toContain('Severity');
    expect(got).toEqual(['Banner']);
  });

  it('does not treat a closing tag as a component', () => {
    const file = writePage(
      'closing',
      `import {Card} from '@astryxdesign/core/Card';
      export default function Page() {
        return <Card>x</Card>;
      }`,
    );
    expect(extractComponents(file)).toEqual(['Card']);
  });
});

describe('extractComponents — only Astryx components', () => {
  it('leaves out tags from other libraries, React, comments and local helpers', () => {
    const file = writePage(
      'foreign',
      `import {Fragment} from 'react';
      import {BarChart, Bar, Tooltip, XAxis} from 'recharts';
      import {Bookmark} from 'lucide-react';
      import {Card} from '@astryxdesign/core/Card';
      import {Table} from '@astryxdesign/core/Table';
      function TrendTooltip() {
        return <Tooltip />;
      }
      export default function Page() {
        // A <HoverCard> could show the details here.
        return (
          <Fragment>
            <Card>
              <BarChart><Bar /><XAxis /><Tooltip content={<TrendTooltip />} /></BarChart>
              <Bookmark />
            </Card>
            <Table />
          </Fragment>
        );
      }`,
    );
    expect(extractComponents(file)).toEqual(['Card', 'Table']);
  });

  it('names a part with no doc of its own by its family root, and leaves out a provider Core does not document', () => {
    const file = writePage(
      'parts',
      `import {ChatComposerTrigger} from '@astryxdesign/core/Chat';
      import {LinkProvider} from '@astryxdesign/core/Link';
      import {SizeProvider} from '@astryxdesign/core/SizeContext';
      import {Card as Panel} from '@astryxdesign/core';
      export default function Page() {
        return (
          <SizeProvider size="small">
            <LinkProvider component={RouterLink}>
              <Panel>
                <ChatComposerTrigger />
              </Panel>
            </LinkProvider>
          </SizeProvider>
        );
      }`,
    );
    expect(extractComponents(file)).toEqual(['Card', 'Chat', 'LinkProvider']);
  });
});

describe('extractComponents — other Astryx packages and member tags', () => {
  it('keeps a tag from another Astryx package by its imported name, and leaves a member tag out', () => {
    const file = writePage(
      'other-package',
      `import {LineChart as Chart} from '@astryxdesign/charts';
      import {AppShellMobileContext} from '@astryxdesign/core/AppShell';
      export default function Page() {
        return (
          <AppShellMobileContext.Provider value={null}>
            <Chart />
          </AppShellMobileContext.Provider>
        );
      }`,
    );
    expect(extractComponents(file)).toEqual(['LineChart']);
  });
});

describe('extractComponents — filled placeholders', () => {
  it('lists a filled placeholder, and not a placeholder-named import from elsewhere', () => {
    const file = writePage(
      'filled',
      `import {TrashIcon as DeleteIcon} from '@heroicons/react/24/outline';
      import {StarIcon} from './icons';
      import {CheckIcon} from 'lucide-react';
      import {StarIcon as FavoriteIcon} from 'lucide-react';
      import {BinIcon as RemoveIcon} from '@acme/icon-set';
      export default function Page() {
        return <><DeleteIcon /><StarIcon /><CheckIcon /><FavoriteIcon /><RemoveIcon /></>;
      }`,
    );
    expect(extractComponents(file)).toEqual(['TrashIcon']);
  });
});

describe('parsedComponents — icon set mapping', () => {
  const glyphs = async () => {
    const {glyphsData} = await import('../../test-utils/icon-set-fixture.mjs');
    const set = {
      name: 'glyphs',
      package: '@acme/glyphs',
      license: 'MIT',
      data: {
        ...glyphsData(),
        module: '@acme/glyphs',
        map: {close: 'x', search: 'search', delete: 'trash', home: 'home'},
      },
    };
    return /** @type {any} */ ({
      sets: [set],
      choice: {status: 'selected', set, reason: 'only set'},
    });
  };
  /**
   * @param {string} template
   * @param {Record<string, string>} [declared]
   */
  const listedWithSet = async (template, declared = {}) => {
    const {parsedComponents, setIconImports} =
      await import('./template-adapter.mjs');
    const {mapTemplateIcons} = await import('./template-icons.mjs');
    const {source, placeholderIcons} = mapTemplateIcons(
      template,
      await glyphs(),
      declared,
    );
    return parsedComponents(source, setIconImports(placeholderIcons, template));
  };

  it("lists each rendered placeholder as the set's icon, and leaves out a library icon the set maps", async () => {
    const template = [
      "import {CloseIcon, DeleteIcon} from '@astryxdesign/template-icons';",
      "import {CloseGlyph} from '@acme/library';",
      "import {Card} from '@astryxdesign/core/Card';",
      'export default () => <Card><CloseIcon /><DeleteIcon /><CloseGlyph /></Card>;',
      '',
    ].join('\n');
    expect(await listedWithSet(template, {CloseGlyph: 'close'})).toEqual([
      'Card',
      'TrashIcon',
      'XIcon',
    ]);
  });

  it('leaves out a library icon the template renders beside a placeholder of the same icon under another meaning', async () => {
    const template = [
      "import {CloseIcon} from '@astryxdesign/template-icons';",
      "import {XMarkIcon} from '@heroicons/react/24/outline';",
      "import {Card} from '@astryxdesign/core/Card';",
      'export default () => <Card><CloseIcon /><XMarkIcon /></Card>;',
      '',
    ].join('\n');
    expect(await listedWithSet(template, {XMarkIcon: 'search'})).toEqual([
      'Card',
      'XIcon',
    ]);
    expect(await listedWithSet(template)).toEqual(['Card', 'XIcon']);
  });

  it('adds nothing for a placeholder passed only as a prop', async () => {
    const template = [
      "import {DeleteIcon} from '@astryxdesign/template-icons';",
      "import {Icon} from '@astryxdesign/core/Icon';",
      "import {Card} from '@astryxdesign/core/Card';",
      'export default () => <Card><Icon icon={DeleteIcon} /></Card>;',
      '',
    ].join('\n');
    expect(await listedWithSet(template)).toEqual(['Card']);
  });
});

describe('stripTemplateAssetRefs', () => {
  it('uses the last extension on dotted demo asset names', () => {
    const src = 'src="/template-assets/clip.min.mp4"';
    expect(stripTemplateAssetRefs(src)).toBe('src=""');
  });

  it('strips m4v demo assets as video', () => {
    const src = 'src="/template-assets/demo.m4v"';
    expect(stripTemplateAssetRefs(src)).toBe('src=""');
  });

  it('keeps the image placeholder for known image extensions', () => {
    const src = 'src="/template-assets/hero.png"';
    const out = stripTemplateAssetRefs(src);
    expect(out).toContain('data:image/svg+xml');
    expect(out).not.toContain('/template-assets/hero.png');
  });

  it('throws for an unrecognized demo asset extension', () => {
    expect(() =>
      stripTemplateAssetRefs('src="/template-assets/clip.bin"'),
    ).toThrow(
      /Unrecognized template asset format bin for \/template-assets\/clip\.bin/,
    );
  });
});

describe('findPageDocFile', () => {
  it('keeps the released precedence when one page has two specs', () => {
    const page = fs.mkdtempSync(path.join(dir, 'page-'));
    fs.writeFileSync(path.join(page, 'template.doc.mjs'), 'export {};\n');
    fs.writeFileSync(path.join(page, 'template.doc.ts'), 'export {};\n');
    expect(findPageDocFile(page)).toBe(path.join(page, 'template.doc.ts'));

    fs.writeFileSync(path.join(page, 'template.template.mjs'), 'export {};\n');
    expect(findPageDocFile(page)).toBe(
      path.join(page, 'template.template.mjs'),
    );
  });
});

describe('effectiveTemplateDiscovery', () => {
  it('shadows only the matching template kind', () => {
    const pageReplacement = {
      type: 'page',
      dirName: 'acme-dashboard',
      name: 'Acme dashboard',
      description: '',
      filePath: '/acme-dashboard.tsx',
      docPath: '/acme-dashboard.doc.mjs',
      package: '@acme/widgets',
      replaces: 'dashboard',
    };
    const corePage = {
      type: 'page',
      dirName: 'dashboard',
      name: 'Dashboard page',
      description: '',
      filePath: '/dashboard-page.tsx',
      docPath: '/dashboard-page.doc.mjs',
    };
    const coreBlock = {
      type: 'block',
      dirName: 'dashboard',
      name: 'Dashboard block',
      description: '',
      filePath: '/dashboard-block.tsx',
      docPath: '/dashboard-block.doc.mjs',
    };

    const effective = effectiveTemplateDiscovery([
      corePage,
      coreBlock,
      pageReplacement,
    ]);

    expect(effective).toContain(pageReplacement);
    expect(effective).toContain(coreBlock);
    expect(effective).not.toContain(corePage);
  });
});
