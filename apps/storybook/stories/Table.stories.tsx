// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {expect, waitFor} from 'storybook/test';
import * as stylex from '@stylexjs/stylex';
import {
  Table,
  TableRow,
  TableCell,
  TableHeaderCell,
  TableHeader,
  TableBody,
  proportional,
  pixel,
  useTableSortable,
  useTableColumnResize,
  useTableSelection,
  useTableStickyColumns,
  useTableHeaderGroups,
  useTableSticky,
  tableAccessibilityGrid,
} from '@astryxdesign/core/Table';
import type {
  TableSortState,
  TableStickyCapability,
} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import {Card} from '@astryxdesign/core/Card';
import {Section} from '@astryxdesign/core/Section';
import {
  Layout,
  LayoutHeader,
  LayoutContent,
  LayoutFooter,
  VStack,
  HStack,
} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {
  colorDefaults,
  spacingDefaults,
  radiusDefaults,
  textSizeDefaults,
} from '@astryxdesign/core/theme';
import {
  colorVars,
  spacingVars,
  typographyVars,
} from '@astryxdesign/core/theme/tokens.stylex';

// =============================================================================
// Sample Data
// =============================================================================

interface User extends Record<string, unknown> {
  id: string;
  name: string;
  email: string;
  role: string;
  age: number;
}

const users: User[] = [
  {
    id: '1',
    name: 'Alice Johnson',
    email: 'alice@example.com',
    role: 'Engineer',
    age: 30,
  },
  {
    id: '2',
    name: 'Bob Smith',
    email: 'bob@example.com',
    role: 'Designer',
    age: 25,
  },
  {
    id: '3',
    name: 'Charlie Brown',
    email: 'charlie@example.com',
    role: 'PM',
    age: 35,
  },
  {
    id: '4',
    name: 'Diana Prince',
    email: 'diana@example.com',
    role: 'Engineer',
    age: 28,
  },
  {
    id: '5',
    name: 'Eve Davis',
    email: 'eve@example.com',
    role: 'Designer',
    age: 32,
  },
];

const columns: TableColumn<User>[] = [
  {key: 'name', header: 'Name', width: proportional(1)},
  {key: 'email', header: 'Email', width: proportional(2)},
  {key: 'role', header: 'Role', width: proportional(1)},
  {key: 'age', header: 'Age', width: pixel(80)},
];

// =============================================================================
// Meta
// =============================================================================

const meta: Meta = {
  title: 'Core/Table',
  component: Table,
  tags: ['autodocs'],
  argTypes: {
    density: {
      control: 'select',
      options: ['compact', 'balanced', 'spacious'],
      description: 'Row density controlling padding and font size',
    },
    dividers: {
      control: 'select',
      options: ['rows', 'columns', 'grid', 'none'],
      description: 'Divider style between cells',
    },
    isStriped: {
      control: 'boolean',
      description: 'Alternate row background color',
    },
    hasHover: {
      control: 'boolean',
      description: 'Highlight rows on hover',
    },
    verticalAlign: {
      control: 'select',
      options: ['middle', 'top', 'bottom'],
      description: 'Vertical alignment for body row cells',
    },
  },
};

export default meta;
type Story = StoryObj;

// =============================================================================
// Stories
// =============================================================================

export const Default: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
  },
};

export const Compact: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
    density: 'compact',
  },
};

export const Spacious: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
    density: 'spacious',
  },
};

export const StripedWithHover: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
    isStriped: true,
    hasHover: true,
  },
};

export const GridDividers: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
    dividers: 'grid',
  },
};

export const ColumnDividers: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
    dividers: 'columns',
  },
};

export const NoDividers: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
    dividers: 'none',
  },
};

export const AutoColumns: Story = {
  render: () => (
    <Table
      data={[
        {name: 'Alice', role: 'Engineer', status: 'Active'},
        {name: 'Bob', role: 'Designer', status: 'Away'},
      ]}
      hasHover
    />
  ),
};

export const CustomCellRenderer: Story = {
  render: () => {
    const cols: TableColumn<User>[] = [
      {key: 'name', header: 'Name'},
      {
        key: 'email',
        header: 'Email',
        width: proportional(2),
        renderCell: item => (
          <a href={`mailto:${item.email}`} style={{color: 'inherit'}}>
            {item.email}
          </a>
        ),
      },
      {
        key: 'role',
        header: 'Role',
        renderCell: item => (
          <span
            style={{
              padding: `${spacingDefaults['--spacing-0-5']} ${spacingDefaults['--spacing-2']}`,
              borderRadius: radiusDefaults['--radius-inner'],
              fontSize: textSizeDefaults['--font-size-xs'],
              backgroundColor:
                item.role === 'Engineer'
                  ? colorDefaults['--color-background-blue']
                  : colorDefaults['--color-background-purple'],
              color:
                item.role === 'Engineer'
                  ? colorDefaults['--color-text-blue']
                  : colorDefaults['--color-text-purple'],
            }}>
            {item.role}
          </span>
        ),
      },
      {key: 'age', header: 'Age', width: pixel(80)},
    ];

    return <Table data={users} columns={cols} idKey="id" hasHover />;
  },
};

export const ChildrenMode: Story = {
  render: () => (
    <Table density="balanced" dividers="rows" isStriped hasHover>
      <TableHeader>
        <TableRow>
          <TableHeaderCell>Name</TableHeaderCell>
          <TableHeaderCell>Email</TableHeaderCell>
          <TableHeaderCell>Role</TableHeaderCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell>Alice</TableCell>
          <TableCell>alice@example.com</TableCell>
          <TableCell>Engineer</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>Bob</TableCell>
          <TableCell>bob@example.com</TableCell>
          <TableCell>Designer</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>Charlie</TableCell>
          <TableCell>charlie@example.com</TableCell>
          <TableCell>PM</TableCell>
        </TableRow>
        <TableRow>
          <TableCell>Diana</TableCell>
          <TableCell>diana@example.com</TableCell>
          <TableCell>Engineer</TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

/**
 * A children-mode table that is wider than its container scrolls inside its
 * own box. Columns keep whole words and full headings; nothing breaks letter
 * by letter.
 */
export const ChildrenModeNarrow: Story = {
  render: () => (
    <div
      style={{width: '320px', border: '1px dashed #ccc', borderRadius: '8px'}}>
      <Table density="compact" dividers="rows">
        <TableHeader>
          <TableRow>
            <TableHeaderCell>Priority</TableHeaderCell>
            <TableHeaderCell>Workflow</TableHeaderCell>
            <TableHeaderCell>Median wait</TableHeaderCell>
            <TableHeaderCell>Slowest wait</TableHeaderCell>
            <TableHeaderCell>Jobs</TableHeaderCell>
            <TableHeaderCell>Status</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell>Background</TableCell>
            <TableCell>Continuous</TableCell>
            <TableCell>12 min</TableCell>
            <TableCell>95 min</TableCell>
            <TableCell>48,210</TableCell>
            <TableCell>Watching</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Interactive</TableCell>
            <TableCell>Landing</TableCell>
            <TableCell>2 min</TableCell>
            <TableCell>19 min</TableCell>
            <TableCell>9,804</TableCell>
            <TableCell>Healthy</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
  play: async ({canvasElement}) => {
    await document.fonts.ready;
    await new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );

    const wrappers = canvasElement.querySelectorAll<HTMLElement>(
      '.astryx-table-scroll-wrapper',
    );
    expect(wrappers).toHaveLength(1);
    const [wrapper] = Array.from(wrappers);
    await waitFor(() => {
      expect(wrapper).toHaveAttribute('data-scrollable-inline', 'true');
    });
    expect(wrapper.scrollWidth).toBeGreaterThan(wrapper.clientWidth);

    // Every heading shows in full.
    for (const header of canvasElement.querySelectorAll('th')) {
      expect(header.scrollWidth).toBeLessThanOrEqual(header.clientWidth + 1);
    }
    // Every cell keeps its words whole: the text of each cell stays on as
    // many lines as it has words, never more.
    for (const cell of canvasElement.querySelectorAll('td')) {
      const range = document.createRange();
      range.selectNodeContents(cell);
      const lines = new Set(
        Array.from(range.getClientRects(), rect => Math.round(rect.top)),
      );
      const words = (cell.textContent ?? '').trim().split(/\s+/).length;
      expect(lines.size).toBeLessThanOrEqual(words);
    }
  },
};

export const AllDensities: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '32px'}}>
      <div>
        <p style={{margin: '0 0 8px', fontWeight: 600}}>Compact</p>
        <Table
          data={users.slice(0, 3)}
          columns={columns}
          idKey="id"
          density="compact"
        />
      </div>
      <div>
        <p style={{margin: '0 0 8px', fontWeight: 600}}>Balanced (default)</p>
        <Table
          data={users.slice(0, 3)}
          columns={columns}
          idKey="id"
          density="balanced"
        />
      </div>
      <div>
        <p style={{margin: '0 0 8px', fontWeight: 600}}>Spacious</p>
        <Table
          data={users.slice(0, 3)}
          columns={columns}
          idKey="id"
          density="spacious"
        />
      </div>
    </div>
  ),
};

export const KitchenSink: Story = {
  args: {
    data: users,
    columns,
    idKey: 'id',
    density: 'compact',
    dividers: 'grid',
    isStriped: true,
    hasHover: true,
  },
};

// =============================================================================
// Overflow & Text Wrapping
// =============================================================================

interface OverflowRow extends Record<string, unknown> {
  scenario: string;
  content: string;
}

const overflowData: OverflowRow[] = [
  {
    scenario: 'Long unbroken string',
    content:
      'a_very_long_string_like_this_that_overflows_the_column_without_any_spaces_or_hyphens',
  },
  {
    scenario: 'Normal prose',
    content:
      'This is a longer sentence that might wrap or truncate depending on the textOverflow setting of the table.',
  },
  {
    scenario: 'Short text',
    content: 'Fits fine.',
  },
];

/**
 * Text wraps by default — rows grow taller and no content is hidden.
 * Set `textOverflow="truncate"` for dense data tables where fixed row
 * height matters. In truncate mode, default-rendered cells show a
 * tooltip on hover when text is actually overflowing.
 */
export const OverflowBehavior: Story = {
  render: () => {
    const cols: TableColumn<OverflowRow>[] = [
      {key: 'scenario', header: 'Scenario', width: pixel(160)},
      {key: 'content', header: 'Content', width: proportional(1)},
    ];

    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '32px',
          width: '480px',
        }}>
        <div>
          <h4 style={{margin: '0 0 8px'}}>Wrap (default)</h4>
          <Table
            data={overflowData}
            columns={cols}
            dividers="grid"
            density="balanced"
          />
        </div>
        <div>
          <h4 style={{margin: '0 0 8px'}}>Truncate (with tooltip on hover)</h4>
          <Table
            data={overflowData}
            columns={cols}
            dividers="grid"
            density="balanced"
            textOverflow="truncate"
          />
        </div>
      </div>
    );
  },
};

// =============================================================================
// Container Bleed — Table inside Card, Section, and Layout
// =============================================================================

const containerStoryStyles = stylex.create({
  pageWrapper: {
    backgroundColor: colorVars['--color-background-body'],
    padding: spacingVars['--spacing-6'],
  },
  storyWrapper: {
    display: 'flex',
    gap: spacingVars['--spacing-6'],
    flexWrap: 'wrap',
    alignItems: 'start',
  },
  text: {
    fontFamily: typographyVars['--font-family-body'],
    color: colorVars['--color-text-secondary'],
    fontSize: 14,
    margin: 0,
  },
  heading: {
    margin: `0 0 ${spacingVars['--spacing-2']} 0`,
    fontFamily: typographyVars['--font-family-body'],
    fontSize: 14,
    color: colorVars['--color-text-secondary'],
  },
});

const simpleColumns: TableColumn<User>[] = [
  {key: 'name', header: 'Name', width: proportional(1)},
  {key: 'role', header: 'Role', width: proportional(1)},
  {key: 'email', header: 'Email', width: proportional(2)},
];

/**
 * Table inside a Card automatically bleeds to the card edges.
 * The first column's start padding and last column's end padding
 * align with the card's content padding, so text lines up with
 * other content in the card.
 */
export const InCard: Story = {
  decorators: [
    Story => (
      <div {...stylex.props(containerStoryStyles.pageWrapper)}>
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div {...stylex.props(containerStoryStyles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(containerStoryStyles.heading)}>
          Table in Card (auto bleed)
        </h4>
        <Card width={480}>
          <Table data={users.slice(0, 4)} columns={simpleColumns} />
        </Card>
      </div>
      <div>
        <h4 {...stylex.props(containerStoryStyles.heading)}>
          Before: Card padding={0} (old pattern)
        </h4>
        <Card width={480} padding={0}>
          <Table data={users.slice(0, 4)} columns={simpleColumns} />
        </Card>
      </div>
    </div>
  ),
};

/**
 * Card with a heading above the table. The table bleeds edge-to-edge
 * while the heading respects the card's content padding — text in the
 * first column aligns with the heading.
 */
export const InCardWithHeading: Story = {
  decorators: [
    Story => (
      <div {...stylex.props(containerStoryStyles.pageWrapper)}>
        <Story />
      </div>
    ),
  ],
  render: () => (
    <Card width={520}>
      <VStack gap={3}>
        <Heading level={3}>Team Members</Heading>
        <Table data={users.slice(0, 4)} columns={simpleColumns} hasHover />
      </VStack>
    </Card>
  ),
};

/**
 * Table inside a Card with Layout — header, content with table, footer.
 * The table bleeds within the layout content area while header/footer
 * retain their own padding.
 */
export const InCardWithLayout: Story = {
  decorators: [
    Story => (
      <div {...stylex.props(containerStoryStyles.pageWrapper)}>
        <Story />
      </div>
    ),
  ],
  render: () => (
    <Card width={560}>
      <Layout
        header={
          <LayoutHeader hasDivider>
            <Heading level={3}>User Directory</Heading>
          </LayoutHeader>
        }
        content={
          <LayoutContent>
            <Table data={users} columns={simpleColumns} hasHover isStriped />
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end">
              <Button label="Export" variant="secondary">
                Export
              </Button>
              <Button label="Add User" variant="primary">
                Add User
              </Button>
            </HStack>
          </LayoutFooter>
        }
      />
    </Card>
  ),
};

/**
 * Table inside a Section with wash background. The section escapes
 * the card padding, and the table bleeds within the section.
 */
export const InCardWithSection: Story = {
  decorators: [
    Story => (
      <div {...stylex.props(containerStoryStyles.pageWrapper)}>
        <Story />
      </div>
    ),
  ],
  render: () => (
    <Card width={520}>
      <VStack gap={3}>
        <Heading level={3}>Dashboard</Heading>
        <p {...stylex.props(containerStoryStyles.text)}>
          The table below is in a wash section for visual separation.
        </p>
      </VStack>
      <Section variant="muted">
        <Table
          data={users.slice(0, 3)}
          columns={simpleColumns}
          density="compact"
        />
      </Section>
    </Card>
  ),
};

/**
 * Compares all three density levels inside cards to show how
 * the edge padding adapts — it always matches the container padding,
 * with a minimum of 8px even for compact tables.
 */
export const InCardDensities: Story = {
  decorators: [
    Story => (
      <div {...stylex.props(containerStoryStyles.pageWrapper)}>
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div {...stylex.props(containerStoryStyles.storyWrapper)}>
      {(['compact', 'balanced', 'spacious'] as const).map(density => (
        <div key={density}>
          <h4 {...stylex.props(containerStoryStyles.heading)}>{density}</h4>
          <Card width={400}>
            <VStack gap={2}>
              <Heading level={4}>Team</Heading>
              <Table
                data={users.slice(0, 3)}
                columns={simpleColumns}
                density={density}
              />
            </VStack>
          </Card>
        </div>
      ))}
    </div>
  ),
};

/**
 * Standalone table (no container) — behaves normally with
 * density-based cell padding. No bleed, no edge compensation.
 */
export const StandaloneVsContainer: Story = {
  decorators: [
    Story => (
      <div {...stylex.props(containerStoryStyles.pageWrapper)}>
        <Story />
      </div>
    ),
  ],
  render: () => (
    <div {...stylex.props(containerStoryStyles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(containerStoryStyles.heading)}>
          Standalone (no container)
        </h4>
        <div style={{width: 400}}>
          <Table data={users.slice(0, 3)} columns={simpleColumns} />
        </div>
      </div>
      <div>
        <h4 {...stylex.props(containerStoryStyles.heading)}>Inside Card</h4>
        <Card width={400}>
          <Table data={users.slice(0, 3)} columns={simpleColumns} />
        </Card>
      </div>
    </div>
  ),
};

// =============================================================================
// Column Alignment
// =============================================================================

interface Transaction extends Record<string, unknown> {
  id: string;
  description: string;
  category: string;
  quantity: number;
  amount: string;
}

const transactions: Transaction[] = [
  {
    id: '1',
    description: 'Cloud hosting (monthly)',
    category: 'Infrastructure',
    quantity: 1,
    amount: '$2,400.00',
  },
  {
    id: '2',
    description: 'Design software licenses',
    category: 'Tools',
    quantity: 12,
    amount: '$1,188.00',
  },
  {
    id: '3',
    description: 'Team offsite catering',
    category: 'Events',
    quantity: 45,
    amount: '$3,150.00',
  },
  {
    id: '4',
    description: 'Ergonomic keyboards',
    category: 'Hardware',
    quantity: 8,
    amount: '$1,592.00',
  },
  {
    id: '5',
    description: 'Annual conference tickets',
    category: 'Travel',
    quantity: 3,
    amount: '$4,500.00',
  },
];

const alignedColumns: TableColumn<Transaction>[] = [
  {key: 'description', header: 'Description', width: proportional(2)},
  {key: 'category', header: 'Category'},
  {key: 'quantity', header: 'Qty', align: 'center', width: pixel(80)},
  {key: 'amount', header: 'Amount', align: 'end', width: pixel(120)},
];

/**
 * Per-column horizontal alignment via the `align` prop.
 *
 * - `'start'` (default) — left in LTR, right in RTL
 * - `'center'` — centered text
 * - `'end'` — right in LTR, left in RTL
 *
 * Alignment applies to both the header `<th>` and body `<td>` cells.
 * Numeric columns typically use `align: 'end'`, while status or icon
 * columns work well with `align: 'center'`.
 */
export const ColumnAlignment: Story = {
  render: () => (
    <Table
      data={transactions}
      columns={alignedColumns}
      idKey="id"
      hasHover
      dividers="rows"
    />
  ),
};

// =============================================================================
// Vertical Alignment
// =============================================================================

interface TeamMember extends Record<string, unknown> {
  id: string;
  name: string;
  bio: string;
  role: string;
}

const teamMembers: TeamMember[] = [
  {
    id: '1',
    name: 'Alice Johnson',
    bio: 'Full-stack engineer with 8 years of experience. Specializes in distributed systems and performance optimization. Previously at Stripe and Google.',
    role: 'Staff Engineer',
  },
  {
    id: '2',
    name: 'Bob Smith',
    bio: 'Product designer focused on design systems and accessibility.',
    role: 'Senior Designer',
  },
  {
    id: '3',
    name: 'Charlie Brown',
    bio: 'Engineering manager leading the platform team. Passionate about developer experience, tooling, and building inclusive teams that ship with confidence.',
    role: 'EM',
  },
];

const verticalAlignColumns: TableColumn<TeamMember>[] = [
  {key: 'name', header: 'Name', width: pixel(140)},
  {
    key: 'bio',
    header: 'Bio',
    width: proportional(3),
    renderCell: item => (
      <span
        style={{
          whiteSpace: 'normal',
          overflow: 'visible',
          display: 'block',
        }}>
        {item.bio}
      </span>
    ),
  },
  {key: 'role', header: 'Role', align: 'end', width: pixel(140)},
];

/**
 * Compares all three `verticalAlign` options side by side.
 *
 * - `'middle'` (default) — vertically centers cell content
 * - `'top'` — aligns to the top, useful for multi-line cells
 * - `'bottom'` — aligns to the bottom
 *
 * Uses a multi-line "Bio" column with wrapping text to make
 * the vertical alignment difference visible.
 */
export const VerticalAlignment: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '32px'}}>
      {(['middle', 'top', 'bottom'] as const).map(vAlign => (
        <div key={vAlign}>
          <p style={{margin: '0 0 8px', fontWeight: 600}}>
            verticalAlign=&quot;{vAlign}&quot;
          </p>
          <Table
            data={teamMembers}
            columns={verticalAlignColumns}
            idKey="id"
            verticalAlign={vAlign}
            dividers="rows"
          />
        </div>
      ))}
    </div>
  ),
};

interface Employee extends Record<string, unknown> {
  id: string;
  name: string;
  department: string;
  title: string;
  location: string;
  email: string;
  status: string;
}

const mobileData: Employee[] = [
  {
    id: '1',
    name: 'Alice Johnson',
    department: 'Engineering',
    title: 'Senior Software Engineer',
    location: 'San Francisco',
    email: 'alice.johnson@example.com',
    status: 'Active',
  },
  {
    id: '2',
    name: 'Bob Martinez',
    department: 'Product Design',
    title: 'Lead Product Designer',
    location: 'New York',
    email: 'bob.martinez@example.com',
    status: 'Active',
  },
  {
    id: '3',
    name: 'Carol Williams',
    department: 'Data Science',
    title: 'Staff Data Scientist',
    location: 'Seattle',
    email: 'carol.williams@example.com',
    status: 'On Leave',
  },
];

const mobileColumns: TableColumn<Employee>[] = [
  {key: 'name', header: 'Name'},
  {key: 'department', header: 'Department'},
  {key: 'title', header: 'Title'},
  {key: 'location', header: 'Location'},
  {key: 'email', header: 'Email'},
  {key: 'status', header: 'Status'},
];

/**
 * Demonstrates table behavior in narrow containers (mobile viewports).
 *
 * With many columns, the table's minimum width (driven by per-column
 * minimums) exceeds the container width. Instead of squishing columns
 * to illegible widths, the table scrolls horizontally.
 *
 * Each column without an explicit `width` keeps an equal flexible share and a
 * compact 60px readability floor. Six columns therefore require at least 360px:
 * the 320px container scrolls, while the 480px container fits without needless
 * overflow.
 */
export const ResponsiveScroll: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '32px'}}>
      <div>
        <p style={{margin: '0 0 8px', fontWeight: 600}}>
          320px container — 6 columns, horizontal scroll
        </p>
        <div
          style={{
            width: '320px',
            border: '1px dashed #ccc',
            borderRadius: '8px',
          }}>
          <Table
            data={mobileData}
            columns={mobileColumns}
            idKey="id"
            dividers="rows"
            density="compact"
            textOverflow="truncate"
          />
        </div>
      </div>
      <div>
        <p style={{margin: '0 0 8px', fontWeight: 600}}>
          480px container — same table, no unnecessary scroll
        </p>
        <div
          style={{
            width: '480px',
            border: '1px dashed #ccc',
            borderRadius: '8px',
          }}>
          <Table
            data={mobileData}
            columns={mobileColumns}
            idKey="id"
            dividers="rows"
            density="compact"
            textOverflow="truncate"
          />
        </div>
      </div>
      <div>
        <p style={{margin: '0 0 8px', fontWeight: 600}}>
          Full width — no scroll needed
        </p>
        <Table
          data={mobileData}
          columns={mobileColumns}
          idKey="id"
          dividers="rows"
          density="compact"
          textOverflow="truncate"
        />
      </div>
    </div>
  ),
  play: async ({canvasElement}) => {
    await document.fonts.ready;
    await new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );

    const wrappers = canvasElement.querySelectorAll<HTMLElement>(
      '.astryx-table-scroll-wrapper',
    );
    expect(wrappers).toHaveLength(3);
    const [narrow, medium, wide] = Array.from(wrappers);

    await waitFor(() => {
      expect(narrow).toHaveAttribute('data-scrollable-inline', 'true');
    });
    expect(narrow.scrollWidth).toBeGreaterThan(narrow.clientWidth);
    expect(narrow.querySelector('table')?.style.minWidth).toBe('360px');
    for (const header of narrow.querySelectorAll('th')) {
      expect(header.getBoundingClientRect().width).toBeGreaterThanOrEqual(59);
    }

    for (const fitting of [medium, wide]) {
      await waitFor(() => {
        expect(fitting).not.toHaveAttribute('data-scrollable-inline');
      });
      expect(fitting.scrollWidth).toBeLessThanOrEqual(fitting.clientWidth + 1);
    }
  },
};

/**
 * Shows horizontal scroll behavior when a table with many columns
 * is placed inside a Card in a narrow container, verifying that
 * container bleed and scroll compose correctly.
 */
export const ResponsiveScrollInCard: Story = {
  render: () => (
    <div
      style={{
        width: '360px',
        border: '1px dashed #ccc',
        borderRadius: '8px',
      }}>
      <Card>
        <Table
          data={mobileData}
          columns={mobileColumns}
          idKey="id"
          dividers="rows"
          density="compact"
          textOverflow="truncate"
        />
      </Card>
    </div>
  ),
};

interface AppComparison extends Record<string, unknown> {
  id: string;
  criterion: string;
  obsidian: string;
  notion: string;
  apple: string;
}

const appComparison: AppComparison[] = [
  {
    id: 'best',
    criterion: 'Best at',
    obsidian: 'Linked notes',
    notion: 'Team docs',
    apple: 'Quick capture',
  },
  {
    id: 'data',
    criterion: 'Your data',
    obsidian: 'Local files',
    notion: 'Their cloud',
    apple: 'iCloud',
  },
  {
    id: 'offline',
    criterion: 'Offline',
    obsidian: 'Full',
    notion: 'Partial',
    apple: 'Full',
  },
];

const appComparisonColumns: TableColumn<AppComparison>[] = [
  {key: 'criterion', header: 'Criterion'},
  {key: 'obsidian', header: 'Obsidian'},
  {key: 'notion', header: 'Notion'},
  {key: 'apple', header: 'Apple Notes'},
];

function SortableHeadingTable() {
  const [sort, setSort] = useState<TableSortState>([]);
  const sortPlugin = useTableSortable<AppComparison>({
    sort,
    onSortChange: setSort,
  });
  return (
    <Table
      data={appComparison}
      columns={appComparisonColumns.map(column => ({
        ...column,
        sortable: column.key !== 'criterion',
      }))}
      idKey="id"
      density="compact"
      dividers="grid"
      plugins={{sort: sortPlugin}}
    />
  );
}

/**
 * Column headings follow the Table's `textOverflow`, like the body cells. On a
 * phone, a heading longer than its column wraps by default, so the reader
 * still sees what each column is. Under `textOverflow="truncate"` the heading
 * stays on one line and ends in an ellipsis.
 */
export const HeadingOverflow: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '32px'}}>
      <div data-heading-overflow="wrap">
        <Table
          data={appComparison}
          columns={appComparisonColumns}
          idKey="id"
          density="compact"
          dividers="grid"
        />
      </div>
      <div data-heading-overflow="sortable">
        <SortableHeadingTable />
      </div>
      <div data-heading-overflow="truncate">
        <Table
          data={appComparison}
          columns={appComparisonColumns}
          idKey="id"
          density="compact"
          dividers="grid"
          textOverflow="truncate"
        />
      </div>
    </div>
  ),
};

// The longest heading sits in a resizable column. The last column takes the
// remaining space and has no resize boundary.
const resizableComparisonColumns: TableColumn<AppComparison>[] = [
  {key: 'criterion', header: 'Criterion'},
  {key: 'apple', header: 'Apple Notes'},
  {key: 'obsidian', header: 'Obsidian'},
  {key: 'notion', header: 'Notion'},
];

function ResizableHeadingTable() {
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const resizePlugin = useTableColumnResize<AppComparison>({
    columnWidths,
    columns: resizableComparisonColumns as TableColumn<
      Record<string, unknown>
    >[],
    onColumnResizeEnd: updates => {
      setColumnWidths(previous => ({...previous, ...updates}));
    },
  });
  return (
    <Table
      data={appComparison}
      columns={resizableComparisonColumns}
      idKey="id"
      density="compact"
      dividers="grid"
      textOverflow="truncate"
      plugins={{columnResize: resizePlugin}}
    />
  );
}

/**
 * A resizable column's heading under `textOverflow="truncate"`: it stays on
 * one line and ends in an ellipsis inside its own column, as a heading with no
 * resize boundary does.
 */
export const HeadingOverflowResizable: Story = {
  tags: ['no-visual'],
  render: () => (
    <div data-heading-overflow="resizable">
      <ResizableHeadingTable />
    </div>
  ),
};

interface PropEntry extends Record<string, unknown> {
  name: string;
  type: string;
  description: string;
}

const propData: PropEntry[] = [
  {
    name: 'label',
    type: 'string',
    description: 'The visible text label for the button.',
  },
  {
    name: 'variant',
    type: "'primary' | 'secondary' | 'ghost' | 'danger'",
    description:
      'Visual style variant. Primary for main actions, secondary for supporting actions, ghost for minimal emphasis, danger for destructive operations.',
  },
  {
    name: 'size',
    type: "'sm' | 'md' | 'lg'",
    description: 'Controls button height, padding, and font size.',
  },
  {
    name: 'isDisabled',
    type: 'boolean',
    description:
      'Disables the button, preventing interactions and applying disabled styling.',
  },
  {
    name: 'onClick',
    type: '(event: MouseEvent) => void',
    description: 'Callback fired when the button is clicked.',
  },
  {
    name: 'startIcon',
    type: 'ReactNode',
    description: 'Icon rendered before the label text.',
  },
];

/**
 * Mirrors the docsite props-table pattern: two fixed pixel columns
 * (Prop name + Type) and a flexible Description column.
 *
 * On mobile (320px), the fixed columns consume most of the space,
 * leaving description unreadable. With horizontal scroll, all three
 * columns maintain usable widths.
 */
export const PropsTablePattern: Story = {
  render: () => {
    const cols: TableColumn<PropEntry>[] = [
      {
        key: 'name',
        header: 'Prop',
        width: pixel(140),
        renderCell: (item: PropEntry) => (
          <Text type="code" weight="bold">
            {item.name}
          </Text>
        ),
      },
      {
        key: 'type',
        header: 'Type',
        width: pixel(240),
        renderCell: (item: PropEntry) => (
          <Text type="code" color="secondary">
            {item.type}
          </Text>
        ),
      },
      {key: 'description', header: 'Description'},
    ];

    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: '32px'}}>
        <div>
          <p style={{margin: '0 0 8px', fontWeight: 600}}>
            360px — docsite props table on mobile
          </p>
          <div
            style={{
              width: '360px',
              border: '1px dashed #ccc',
              borderRadius: '8px',
            }}>
            <Table
              data={propData}
              columns={cols}
              density="spacious"
              dividers="rows"
            />
          </div>
        </div>
        <div>
          <p style={{margin: '0 0 8px', fontWeight: 600}}>
            Full width — normal desktop experience
          </p>
          <Table
            data={propData}
            columns={cols}
            density="spacious"
            dividers="rows"
          />
        </div>
      </div>
    );
  },
};

interface QuarterSales extends Record<string, unknown> {
  id: string;
  region: string;
  jan: number;
  feb: number;
  mar: number;
  apr: number;
  may: number;
  total: number;
}

const quarterSales: QuarterSales[] = [
  {
    id: 'n',
    region: 'North',
    jan: 12,
    feb: 18,
    mar: 25,
    apr: 31,
    may: 28,
    total: 114,
  },
  {
    id: 's',
    region: 'South',
    jan: 41,
    feb: 38,
    mar: 44,
    apr: 52,
    may: 49,
    total: 224,
  },
  {
    id: 'e',
    region: 'East',
    jan: 63,
    feb: 70,
    mar: 58,
    apr: 61,
    may: 66,
    total: 318,
  },
  {
    id: 'w',
    region: 'West',
    jan: 80,
    feb: 86,
    mar: 91,
    apr: 95,
    may: 90,
    total: 442,
  },
];

const YEAR = {key: '2026', header: '2026'};
const Q1 = {key: 'q1', header: 'Q1'};
const Q2 = {key: 'q2', header: 'Q2'};

const quarterColumns: TableColumn<QuarterSales>[] = [
  {key: 'region', header: 'Region', width: pixel(120)},
  {
    key: 'jan',
    header: 'Jan',
    width: pixel(88),
    align: 'end',
    sortable: true,
    headerGroups: [YEAR, Q1],
  },
  {
    key: 'feb',
    header: 'Feb',
    width: pixel(88),
    align: 'end',
    headerGroups: [YEAR, Q1],
  },
  {
    key: 'mar',
    header: 'Mar',
    width: pixel(88),
    align: 'end',
    headerGroups: [YEAR, Q1],
  },
  {
    key: 'apr',
    header: 'Apr',
    width: pixel(88),
    align: 'end',
    headerGroups: [YEAR, Q2],
  },
  {
    key: 'may',
    header: 'May',
    width: pixel(88),
    align: 'end',
    headerGroups: [YEAR, Q2],
  },
  {key: 'total', header: 'Total', width: pixel(96), align: 'end'},
];

/**
 * Two levels of column header groups above the column headers. Region and
 * Total have no group, so empty cells sit above them. The table pins Region
 * and Total, sorts by Jan and selects rows; the sort and selection controls
 * stay in the column header row.
 */
export const ColumnHeaderGroups: Story = {
  args: {density: 'balanced', dividers: 'rows'},
  render: function Render(args) {
    const [sort, setSort] = useState<TableSortState>([
      {sortKey: 'jan', direction: 'descending'},
    ]);
    const [selected, setSelected] = useState<ReadonlySet<string>>(
      () => new Set(['e']),
    );
    const sortable = useTableSortable<QuarterSales>({
      sort,
      onSortChange: setSort,
    });
    const selection = useTableSelection<QuarterSales>({
      getIsItemSelected: row => selected.has(row.id),
      onSelectItem: ({item, isSelected}) =>
        setSelected(current => {
          const next = new Set(current);
          if (isSelected) {
            next.add(item.id);
          } else {
            next.delete(item.id);
          }
          return next;
        }),
      onSelectAll: ({isAllSelected}) =>
        setSelected(
          isAllSelected ? new Set(quarterSales.map(row => row.id)) : new Set(),
        ),
      getIsAllSelected: () => selected.size === quarterSales.length,
      getIsIndeterminate: () =>
        selected.size > 0 && selected.size < quarterSales.length,
    });
    const groups = useTableHeaderGroups<QuarterSales>();
    const sticky = useTableStickyColumns<QuarterSales>({
      startKeys: ['region'],
      endKeys: ['total'],
    });
    const rows = [...quarterSales].sort((a, b) => {
      const [entry] = sort;
      if (entry == null) {
        return 0;
      }
      const key = entry.sortKey as keyof QuarterSales;
      const order = Number(a[key]) - Number(b[key]);
      return entry.direction === 'ascending' ? order : -order;
    });
    return (
      <div style={{maxWidth: 560}}>
        <Table
          {...args}
          data={rows}
          columns={quarterColumns}
          idKey="id"
          aria-label="Sales by month"
          plugins={{sort: sortable, selection, sticky, groups}}
        />
      </div>
    );
  },
};

/** The grid exposes group headings without announcing empty layout cells. */
export const ColumnHeaderGroupsGrid: Story = {
  ...ColumnHeaderGroups,
  args: {...ColumnHeaderGroups.args, accessibility: tableAccessibilityGrid},
};

const scrollableQuarterSales = Array.from({length: 48}, (_, index) => ({
  ...quarterSales[index % quarterSales.length],
  id: String(index),
}));
const scrollableQuarterColumns = quarterColumns.slice(0, 3);

function ScrollableHeaderGroups({
  args,
  sticky,
}: {
  args: Story['args'];
  sticky?: TableStickyCapability;
}) {
  const groups = useTableHeaderGroups<QuarterSales>();
  return (
    <VStack height={240} width={480}>
      <Table
        {...args}
        aria-label="Scrollable sales by month"
        data={scrollableQuarterSales}
        columns={scrollableQuarterColumns}
        idKey="id"
        plugins={{groups}}
        sticky={sticky}
      />
    </VStack>
  );
}

/** The ungrouped Region column has a filler in the sticky header. */
export const ColumnHeaderGroupsSticky: Story = {
  args: {isScrollable: true},
  render: function Render(args) {
    const sticky = useTableSticky();
    return <ScrollableHeaderGroups args={args} sticky={sticky} />;
  },
};

/** Without `sticky` the header and its filler stay in flow. */
export const ColumnHeaderGroupsScrollDisabled: Story = {
  args: {isScrollable: false},
  render: function Render(args) {
    return <ScrollableHeaderGroups args={args} />;
  },
};

export const ColumnHeaderGroupsScrollOmitted: Story = {
  ...ColumnHeaderGroupsScrollDisabled,
  args: {},
};
