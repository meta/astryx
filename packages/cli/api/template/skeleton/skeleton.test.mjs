// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `template --skeleton` outlines the JSX the default export renders:
 * each element keeps its own layout props, a JSX-valued prop prints as a slot
 * with its subtree, and nesting follows the tree.
 */

import {describe, it, expect, beforeEach, afterEach} from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {templateSkeleton} from './skeleton.mjs';
import {template} from '../template.mjs';

const SLOW = 60_000;

describe('templateSkeleton', () => {
  let dir;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tmpl-skeleton-'));
  });
  afterEach(() => fs.rmSync(dir, {recursive: true, force: true}));

  /** @param {string} source */
  const skeletonOf = source => {
    const filePath = path.join(dir, 'page.tsx');
    fs.writeFileSync(filePath, source);
    /** @type {any} */
    const match = {
      dirName: 'fixture',
      name: 'Fixture',
      description: '',
      type: 'page',
      filePath,
      docPath: '',
    };
    return templateSkeleton(match, []).data.skeleton;
  };

  it('keeps a slot element’s props on that element, not on its parent', () => {
    const skeleton = skeletonOf(`
export default function Page() {
  return (
    <Layout height="fill" content={<LayoutContent role="main" padding={6}>
      <Card />
    </LayoutContent>} />
  );
}
`);
    expect(skeleton).toBe(
      [
        '<Layout height="fill">',
        '  /* content: */',
        '  <LayoutContent role="main" padding={6}>',
        '    <Card />',
        '  </LayoutContent>',
        '</Layout>',
      ].join('\n'),
    );
  });

  it('reads no prop from text or from a child', () => {
    const skeleton = skeletonOf(`
export default function Page() {
  return (
    <Layout>
      <Text>padding and width</Text>
      <MoreMenu items={[{label: 'role'}]} />
    </Layout>
  );
}
`);
    expect(skeleton).toBe(
      ['<Layout>', '  <Text />', '  <MoreMenu />', '</Layout>'].join('\n'),
    );
  });

  it('starts at the default export’s own return, not an Effect’s or a callback’s', () => {
    const skeleton = skeletonOf(`
const sample = 'export default function Demo() { return (<Fake />); }';
export default function Page() {
  useEffect(() => {
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  const renderRow = row => {
    return (
      <VStack gap={2}>
        <Text />
      </VStack>
    );
  };
  if (loading) {
    return <Spinner />;
  }
  return (
    <Layout padding={4}>
      <Card />
    </Layout>
  );
}
`);
    expect(skeleton).toBe(
      ['<Layout padding={4}>', '  <Card />', '</Layout>'].join('\n'),
    );
  });

  it('outlines a return written on one line', () => {
    expect(
      skeletonOf(`
export default function Page() {
  return <ComponentDetailView doc={doc} />;
}
`),
    ).toBe('<ComponentDetailView />');
  });

  it('nests children under an element whose JSX prop holds a closing angle bracket', () => {
    const skeleton = skeletonOf(`
export default function Page() {
  return (
    <AppShell
      contentPadding={6}
      topNav={<TopNav heading={<TopNavHeading />} />}
      sideNav={<SideNav />}>
      <VStack gap={4}>
        <Heading />
      </VStack>
    </AppShell>
  );
}
`);
    expect(skeleton).toBe(
      [
        '<AppShell contentPadding={6}>',
        '  /* topNav: */',
        '  <TopNav>',
        '    /* heading: */',
        '    <TopNavHeading />',
        '  </TopNav>',
        '  /* sideNav: */',
        '  <SideNav />',
        '  /* children: */',
        '  <VStack gap={4}>',
        '    <Heading />',
        '  </VStack>',
        '</AppShell>',
      ].join('\n'),
    );
  });

  it('outlines JSX the page binds to a const', () => {
    const skeleton = skeletonOf(`
const footer = <LayoutFooter padding={3} />;
export default function Page() {
  const sideNav = isOpen ? <SideNav density="compact" /> : null;
  return <AppShell sideNav={sideNav}><Layout footer={footer} /></AppShell>;
}
`);
    expect(skeleton).toBe(
      [
        '<AppShell>',
        '  /* sideNav: */',
        '  <SideNav density="compact" />',
        '  /* children: */',
        '  <Layout>',
        '    /* footer: */',
        '    <LayoutFooter padding={3} />',
        '  </Layout>',
        '</AppShell>',
      ].join('\n'),
    );
  });

  it('follows a const built by .map() and a helper the page calls, not a parameter that shares a name', () => {
    const skeleton = skeletonOf(`
const footer = <LayoutFooter padding={3} />;
function renderRows(rows) {
  const cards = rows.map(footer => <Card key={footer.id} />);
  return <VStack gap={2}>{cards}</VStack>;
}
export default function Page() {
  const columns = useMemo(() => [<Spinner />], []);
  return <Layout items={columns}>{renderRows(data)}</Layout>;
}
`);
    expect(skeleton).toBe(
      [
        '<Layout>',
        '  <VStack gap={2}>',
        '    <Card />',
        '  </VStack>',
        '</Layout>',
      ].join('\n'),
    );
  });

  it('expands a helper that calls itself once on each path', () => {
    const skeleton = skeletonOf(`
function renderNode(node) {
  return <VStack gap={1}>{node.children.map(renderNode)}</VStack>;
}
export default function Page() {
  return <Card>{renderNode(tree)}</Card>;
}
`);
    expect(skeleton).toBe(
      ['<Card>', '  <VStack gap={1} />', '</Card>'].join('\n'),
    );
  });

  it('reads every return of a helper, and leaves data that holds JSX out', () => {
    const skeleton = skeletonOf(`
const ICONS = {done: <Icon icon={Check} />};
function panelBody(view) {
  switch (view) {
    case 'list':
      return <List />;
    default:
      return <Table />;
  }
}
const renderField = field => <TextInput key={field.id} />;
export default function Page() {
  return (
    <Layout icons={ICONS}>
      {sources.map(source => <Citation key={source.id} icon={source.icon} />)}
      {panelBody(view)}
      {FIELDS.map(renderField)}
    </Layout>
  );
}
`);
    expect(skeleton).toBe(
      [
        '<Layout>',
        '  <Citation />',
        '  <List />',
        '  <Table />',
        '  <TextInput />',
        '</Layout>',
      ].join('\n'),
    );
  });

  it('reads JSX passed to other calls and spread into a list, and a name bound alone', () => {
    const skeleton = skeletonOf(`
const [first, second] = [<Card />, <Section />];
function panel() {
  const api = {
    render() {
      return <Spinner />;
    },
  };
  return <Banner />;
}
export default function Page() {
  return (
    <Layout>
      {Array.from({length: 2}, (_, i) => <Avatar key={i} />)}
      {[<Badge key="a" />, ...FIELDS.map(field => <TextInput key={field} />)]}
      {layer.render(<Popover />)}
      {rows?.map(row => <Token key={row} />)}
      {first}
      {panel()}
    </Layout>
  );
}
`);
    expect(skeleton).toBe(
      [
        '<Layout>',
        '  <Avatar />',
        '  <Badge />',
        '  <TextInput />',
        '  <Popover />',
        '  <Token />',
        '  <Banner />',
        '</Layout>',
      ].join('\n'),
    );
  });

  it('finds a page exported by name, reads a page that ends in if/else, and skips a hook call', () => {
    expect(
      skeletonOf(`
function useBanner() {
  return <Banner />;
}
function Page() {
  if (loading) {
    return <Spinner />;
  } else {
    return <Card>{useBanner()}</Card>;
  }
}
export {Page as default};
`),
    ).toBe(['<Spinner />', '<Card />'].join('\n'));
  });

  it('follows a function only from a const or a declaration, and prints a style value on one line', () => {
    expect(
      skeletonOf(`
let render = () => <Card />;
render = () => <Banner />;
export default function Page() {
  return (
    <VStack gap={2}>
      <div
        style={{
          padding: compact
            ? 8
            : 16,
        }}
      />
      {render()}
    </VStack>
  );
}
`),
    ).toBe(
      [
        '<VStack gap={2}>',
        '  /* div: padding: compact ? 8 : 16 */',
        '</VStack>',
      ].join('\n'),
    );
  });

  it('skips optional and computed hook calls, and reads a numeric style key', () => {
    expect(
      skeletonOf(`
export default function Page() {
  return (
    <VStack gap={2}>
      <div style={{0: 1, padding: 4}} />
      {React?.useMemo(() => <Card />, [])}
      {React['useMemo'](() => <Banner />, [])}
    </VStack>
  );
}
`),
    ).toBe(
      ['<VStack gap={2}>', '  /* div: padding: 4 */', '</VStack>'].join('\n'),
    );
  });

  it('prints JSX in a layout prop as a slot, reads hook and style keys written as text, and finds the page a memo wraps', () => {
    expect(
      skeletonOf(`
export default memo(function Page() {
  return (
    <Layout width={<HStack><Text /></HStack>}>
      <div style={{[\`margin\`]: 5}} />
      {React[\`useMemo\`](() => <Card />, [])}
      {React.useMemo!(() => <Card />, [])}
      {(React.useMemo as any)(() => <Card />, [])}
    </Layout>
  );
});
`),
    ).toBe(
      [
        '<Layout>',
        '  /* width: */',
        '  <HStack>',
        '    <Text />',
        '  </HStack>',
        '  /* children: */',
        '  /* div: margin: 5 */',
        '</Layout>',
      ].join('\n'),
    );
  });

  it('never reads a callback passed ahead of the page as the page', () => {
    expect(
      skeletonOf(`
function Page() {
  return <Card />;
}
export default withFallback(() => <Spinner />, Page);
`),
    ).toBe('');
  });

  it('reads a page and helpers behind TypeScript assertions, a nested memo and forwardRef, and keeps a JSX-holding layout prop on one line', () => {
    expect(
      skeletonOf(`
const renderRow = ((row) => <Token key={row} />) as RowRenderer;
export default memo(forwardRef(function Page(props, ref) {
  return (
    <VStack gap={2}>
      <div style={{padding: 16} as React.CSSProperties} />
      <Table columns={[{key: 'a', renderCell: row => <HStack gap={2}><Text /></HStack>}]} />
      {rows.map(renderRow)}
    </VStack>
  );
}));
`),
    ).toBe(
      [
        '<VStack gap={2}>',
        '  /* div: padding: 16 */',
        '  <Table columns={…} />',
        '  <Token />',
        '</VStack>',
      ].join('\n'),
    );
    expect(
      skeletonOf(`
const Page = (() => <Card />) satisfies FC;
export default Page;
`),
    ).toBe('<Card />');
    expect(
      skeletonOf('export default (() => <Banner />) as ComponentType;'),
    ).toBe('<Banner />');
  });

  it('follows callbacks, callees and arguments behind TypeScript assertions, and a page in an optional memo call', () => {
    expect(
      skeletonOf(`
const renderRow = (row) => <Token key={row} />;
export default React?.memo(function Page() {
  return (
    <VStack gap={2}>
      {rows.map(((row) => <Card key={row} />) satisfies RowRenderer)}
      {rows.map(renderRow as RowRenderer)}
      {(renderRow as RowRenderer)(first)}
      {renderRow!(first)}
      {Array.from(items, ((item) => <Avatar key={item} />) as Fn)}
    </VStack>
  );
});
`),
    ).toBe(
      [
        '<VStack gap={2}>',
        '  <Card />',
        '  <Token />',
        '  <Token />',
        '  <Token />',
        '  <Avatar />',
        '</VStack>',
      ].join('\n'),
    );
  });

  it('prints a prop written over several lines on one line', () => {
    const skeleton = skeletonOf(`
export default function Page() {
  return (
    <Table
      columns={[
        {key: 'date'},
        {key: 'amount'},
      ]}
    />
  );
}
`);
    expect(skeleton).toBe(
      "<Table columns={[ {key: 'date'}, {key: 'amount'}, ]} />",
    );
  });

  it('keeps a stack that sets no spacing, with its alignment', () => {
    const skeleton = skeletonOf(`
export default function Page() {
  return (
    <VStack gap={6}>
      <HStack hAlign="between">
        <Heading />
        <Button />
      </HStack>
      {rows.map(row => (
        <Card key={row.id} />
      ))}
    </VStack>
  );
}
`);
    expect(skeleton).toBe(
      [
        '<VStack gap={6}>',
        '  <HStack hAlign="between">',
        '    <Heading />',
        '    <Button />',
        '  </HStack>',
        '  <Card />',
        '</VStack>',
      ].join('\n'),
    );
  });
});

describe('template --skeleton on shipped templates', () => {
  it(
    'opens the AppShell block with its nav slots and nested content',
    async () => {
      const result = await template('AppShellTopNavWithSideNav', {
        skeleton: true,
      });
      const lines = result.data.skeleton.split('\n');
      expect(lines[0]).toBe('<AppShell contentPadding={6}>');
      expect(lines).toContain('  /* topNav: */');
      expect(lines.at(-1)).toBe('</AppShell>');
    },
    SLOW,
  );

  it(
    'outlines documentation-design',
    async () => {
      const result = await template('documentation-design', {skeleton: true});
      expect(result.data.skeleton.trim()).not.toBe('');
    },
    SLOW,
  );
});
