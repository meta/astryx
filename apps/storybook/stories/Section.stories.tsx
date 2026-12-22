// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import * as stylex from '@stylexjs/stylex';
import {Section} from '@astryxdesign/core/Section';
import {VStack, HStack} from '@astryxdesign/core/Layout';
import {
  Layout,
  LayoutHeader,
  LayoutContent,
  LayoutFooter,
  LayoutPanel,
} from '@astryxdesign/core/Layout';
import {Button} from '@astryxdesign/core/Button';
import {
  colorVars,
  spacingVars,
  typographyVars,
} from '@astryxdesign/core/theme/tokens.stylex';

const styles = stylex.create({
  surfaceWrapper: {
    backgroundColor: colorVars['--color-background-surface'],
    padding: spacingVars['--spacing-6'],
  },
  pageWrapper: {
    backgroundColor: colorVars['--color-background-body'],
    padding: spacingVars['--spacing-6'],
  },
  text: {
    fontFamily: typographyVars['--font-family-body'],
    color: colorVars['--color-text-primary'],
    margin: 0,
  },
  textSecondary: {
    color: colorVars['--color-text-secondary'],
    fontSize: 14,
  },
  storyWrapper: {
    display: 'flex',
    gap: spacingVars['--spacing-6'],
    flexWrap: 'wrap',
  },
  heading: {
    margin: `0 0 ${spacingVars['--spacing-2']} 0`,
    fontFamily: typographyVars['--font-family-body'],
    fontSize: 14,
    color: colorVars['--color-text-secondary'],
  },
  fixedColumn: {
    height: 400,
  },
  floated: {
    float: 'left',
    width: 40,
    height: 100,
  },
  tallBlock: {
    height: 200,
  },
  spacedText: {
    fontFamily: typographyVars['--font-family-body'],
    color: colorVars['--color-text-primary'],
    marginBlock: 16,
  },
});

const meta: Meta<typeof Section> = {
  title: 'Core/Section',
  component: Section,
  tags: ['autodocs'],
  decorators: [
    Story => (
      <div {...stylex.props(styles.surfaceWrapper)}>
        <Story />
      </div>
    ),
  ],
  argTypes: {
    variant: {
      control: 'select',
      options: ['section', 'transparent', 'muted'],
      description: 'Visual variant of the section',
    },
    width: {
      control: {type: 'range', min: 100, max: 800, step: 10},
      description: 'Width in pixels',
    },
    height: {
      control: {type: 'range', min: 100, max: 600, step: 10},
      description: 'Height in pixels',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Section>;

export const Default: Story = {
  args: {
    variant: 'section',
    width: 300,
  },
  render: args => (
    <Section {...args}>
      <p {...stylex.props(styles.text)}>
        A section with default padding. Sections are used to define distinct
        areas within a page.
      </p>
    </Section>
  ),
};

export const Variants: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>section (default)</h4>
        <Section variant="section" width={200}>
          <p {...stylex.props(styles.text)}>Surface background</p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>muted</h4>
        <Section variant="muted" width={200}>
          <p {...stylex.props(styles.text)}>Wash background</p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>transparent</h4>
        <Section variant="transparent" width={200}>
          <p {...stylex.props(styles.text)}>Transparent background</p>
        </Section>
      </div>
    </div>
  ),
};

export const WithSimpleContent: Story = {
  render: () => (
    <Section variant="muted" width={320}>
      <VStack gap={2}>
        <h3 {...stylex.props(styles.text)}>Section Title</h3>
        <p {...stylex.props(styles.text, styles.textSecondary)}>
          This section contains simple content without Layout. The container
          padding is applied automatically.
        </p>
      </VStack>
    </Section>
  ),
};

export const WithInnerLayout: Story = {
  render: () => (
    <Section variant="muted" width={350} height={250}>
      <Layout
        header={
          <LayoutHeader hasDivider>
            <h3 {...stylex.props(styles.text)}>Section with Layout</h3>
          </LayoutHeader>
        }
        content={
          <LayoutContent>
            <p {...stylex.props(styles.text, styles.textSecondary)}>
              When using Layout, the layout manages its own padding
              independently from the container padding.
            </p>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} hAlign="end">
              <Button label="Action" variant="primary">
                Action
              </Button>
            </HStack>
          </LayoutFooter>
        }
      />
    </Section>
  ),
};

export const PageLayout: Story = {
  render: () => (
    <Section variant="section" width={600} height={300}>
      <Layout
        header={
          <LayoutHeader hasDivider>
            <VStack gap={2}>
              <h2 {...stylex.props(styles.text)}>Page Header</h2>
              <p {...stylex.props(styles.text, styles.textSecondary)}>
                Welcome to the application
              </p>
            </VStack>
          </LayoutHeader>
        }
        start={
          <LayoutPanel hasDivider width={150}>
            <h3 {...stylex.props(styles.text)}>Sidebar</h3>
          </LayoutPanel>
        }
        content={
          <LayoutContent>
            <VStack gap={2}>
              <h3 {...stylex.props(styles.text)}>Main Content</h3>
              <p {...stylex.props(styles.text, styles.textSecondary)}>
                This demonstrates how Layout can be used to create page layouts
                with header, sidebar, and content areas.
              </p>
            </VStack>
          </LayoutContent>
        }
      />
    </Section>
  ),
};

export const FullBleed: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>Default (with padding)</h4>
        <Section variant="muted" width={250}>
          <div style={{backgroundColor: 'rgba(0,100,200,0.2)', padding: 8}}>
            <p {...stylex.props(styles.text)}>Content with section padding</p>
          </div>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>Full Bleed (no padding)</h4>
        <Section variant="muted" width={250} padding={0}>
          <div style={{backgroundColor: 'rgba(0,100,200,0.2)', padding: 8}}>
            <p {...stylex.props(styles.text)}>Content touches section edges</p>
          </div>
        </Section>
      </div>
    </div>
  ),
};

export const NestedPaddingInheritance: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=6 → nested (inherits 6)
        </h4>
        <Section variant="section" width={350} padding={6}>
          <Section variant="muted">
            <p {...stylex.props(styles.text)}>
              Inner section inherits padding=6 from parent. Edge compensation
              and content inset should both use 24px.
            </p>
          </Section>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>padding=6 → nested padding=2</h4>
        <Section variant="section" width={350} padding={6}>
          <Section variant="muted" padding={2}>
            <p {...stylex.props(styles.text)}>
              Inner section explicitly sets padding=2, overriding the parent's
              padding=6. Content inset is 8px.
            </p>
          </Section>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=2 → nested (inherits 2)
        </h4>
        <Section variant="section" width={350} padding={2}>
          <Section variant="muted">
            <p {...stylex.props(styles.text)}>
              Inner section inherits padding=2 from parent. Both edge
              compensation and content inset use 8px.
            </p>
          </Section>
        </Section>
      </div>
    </div>
  ),
};

/** A nested Section escapes a block edge only as its parent's direct first or last child. */
export const NestedInWrapper: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          after a paragraph, first in a wrapper
        </h4>
        <Section
          data-evidence="wrapped-after-text"
          variant="section"
          width={260}>
          <p
            data-evidence="wrapped-after-text-paragraph"
            {...stylex.props(styles.text)}>
            Text above the wrapper.
          </p>
          <div>
            <Section variant="muted">
              <p {...stylex.props(styles.text)}>
                First in its wrapper, not at the parent&apos;s edge.
              </p>
            </Section>
          </div>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          before a paragraph, last in a wrapper
        </h4>
        <Section
          data-evidence="wrapped-before-text"
          variant="section"
          width={260}>
          <div>
            <Section variant="muted">
              <p {...stylex.props(styles.text)}>
                Last in its wrapper, not at the parent&apos;s edge.
              </p>
            </Section>
          </div>
          <p
            data-evidence="wrapped-before-text-paragraph"
            {...stylex.props(styles.text)}>
            Text below the wrapper.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          first in a stack at the parent&apos;s edge
        </h4>
        <Section data-evidence="stack-at-edge" variant="section" width={260}>
          <VStack>
            <Section variant="muted">
              <p {...stylex.props(styles.text)}>
                First in a VStack that starts at the parent&apos;s edge.
              </p>
            </Section>
          </VStack>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          direct first child, and one deeper in a wrapper
        </h4>
        <Section
          data-evidence="direct-and-deeper"
          variant="section"
          width={260}>
          <Section variant="muted">
            <p {...stylex.props(styles.text)}>Direct first child.</p>
          </Section>
          <p {...stylex.props(styles.text)}>Text between.</p>
          <div>
            <Section variant="muted">
              <p {...stylex.props(styles.text)}>
                First in its wrapper, deeper.
              </p>
            </Section>
          </div>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          direct last child, and one deeper in a wrapper
        </h4>
        <Section
          data-evidence="direct-and-deeper-end"
          variant="section"
          width={260}>
          <div>
            <Section variant="muted">
              <p {...stylex.props(styles.text)}>Last in its wrapper, deeper.</p>
            </Section>
          </div>
          <p {...stylex.props(styles.text)}>Text between.</p>
          <Section variant="muted">
            <p {...stylex.props(styles.text)}>Direct last child.</p>
          </Section>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          direct first child beside a wrapper
        </h4>
        <Section
          data-evidence="direct-with-wrapper"
          variant="section"
          width={260}>
          <Section variant="muted">
            <p {...stylex.props(styles.text)}>Direct first child.</p>
          </Section>
          <div>
            <p {...stylex.props(styles.text)}>A wrapper with no Section.</p>
          </div>
        </Section>
      </div>
    </div>
  ),
};

export const AsymmetricPadding: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>padding=6 (all edges 24px)</h4>
        <Section variant="muted" width={350} padding={6}>
          <p {...stylex.props(styles.text)}>
            The baseline: every edge takes the same spacing step.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=6 + paddingBlockStart=2 (tight above)
        </h4>
        <Section variant="muted" width={350} padding={6} paddingBlockStart={2}>
          <p {...stylex.props(styles.text)}>
            Only the top edge moves to 8px. Both inline edges and the bottom
            edge stay at 24px — the shape you want under a sticky header.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=6 + paddingBlockEnd=0 (flush bottom)
        </h4>
        <Section variant="muted" width={350} padding={6} paddingBlockEnd={0}>
          <p {...stylex.props(styles.text)}>
            The bottom edge goes to 0 so content can sit flush against a
            following section, with the inline inset preserved.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          paddingBlock=6 + paddingBlockEnd=1 (edge beats axis)
        </h4>
        <Section
          variant="muted"
          width={350}
          paddingBlock={6}
          paddingBlockEnd={1}>
          <p {...stylex.props(styles.text)}>
            paddingBlockEnd wins over paddingBlock on its own edge: 24px top,
            4px bottom, inline padding from the theme default.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=6 + paddingInlineStart=2 (tight leading edge)
        </h4>
        <Section variant="muted" width={350} padding={6} paddingInlineStart={2}>
          <p {...stylex.props(styles.text)}>
            Only the inline-start edge moves to 8px — the left edge in LTR, the
            right edge in RTL. The other three stay at 24px.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          one prop per edge (1 / 2 / 3 / 4)
        </h4>
        <Section
          data-evidence="padding-per-edge"
          variant="muted"
          width={350}
          paddingInlineStart={1}
          paddingInlineEnd={2}
          paddingBlockStart={3}
          paddingBlockEnd={4}>
          <p {...stylex.props(styles.text)}>
            All four edges resolved independently: 4px leading, 8px trailing,
            12px top, 16px bottom.
          </p>
        </Section>
      </div>
    </div>
  ),
};

export const Dividers: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>dividers top + bottom</h4>
        <Section
          data-evidence="dividers-block"
          variant="muted"
          width={220}
          dividers={['top', 'bottom']}>
          <p {...stylex.props(styles.text)}>A border above and below.</p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>dividers start</h4>
        <Section
          data-evidence="dividers-start"
          variant="section"
          width={220}
          dividers={['start']}>
          <p {...stylex.props(styles.text)}>
            A border on the leading edge: left in LTR, right in RTL.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>dividers end</h4>
        <Section
          data-evidence="dividers-end"
          variant="transparent"
          width={220}
          dividers={['end']}>
          <p {...stylex.props(styles.text)}>
            A border on the trailing edge: right in LTR, left in RTL.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>stacked nested sections</h4>
        <Section data-evidence="stack" variant="section" width={220}>
          <Section variant="muted" dividers={['bottom']}>
            <p {...stylex.props(styles.text)}>First</p>
          </Section>
          <Section variant="muted" dividers={['bottom']}>
            <p {...stylex.props(styles.text)}>Middle</p>
          </Section>
          <Section variant="muted">
            <p {...stylex.props(styles.text)}>Last</p>
          </Section>
        </Section>
      </div>
    </div>
  ),
};

export const MinHeight: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>minHeight=240</h4>
        <Section
          data-evidence="min-height-fixed"
          variant="muted"
          width={220}
          minHeight={240}
          dividers={['bottom']}>
          <p {...stylex.props(styles.text)}>
            The muted paint and the bottom divider reach 240px.
          </p>
        </Section>
      </div>
      <div {...stylex.props(styles.fixedColumn)}>
        <h4 {...stylex.props(styles.heading)}>minHeight=50% of 400px</h4>
        <Section
          data-evidence="min-height-percent"
          variant="muted"
          width={220}
          minHeight="50%"
          dividers={['bottom']}>
          <p {...stylex.props(styles.text)}>
            The muted paint and the bottom divider reach 200px.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=0, no minHeight: the margins collapse out
        </h4>
        <Section
          data-evidence="margin-collapse"
          variant="muted"
          width={220}
          padding={0}>
          <p {...stylex.props(styles.spacedText)}>
            A 16px block margin falls outside the paint.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=0, minHeight=120: the margins stay inside
        </h4>
        <Section
          data-evidence="margin-contained"
          variant="muted"
          width={220}
          padding={0}
          minHeight={120}>
          <p {...stylex.props(styles.spacedText)}>
            A 16px block margin stays inside the paint.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=0, minHeight=40: a 100px float stays inside
        </h4>
        <Section
          data-evidence="float-contained"
          variant="muted"
          width={220}
          padding={0}
          minHeight={40}>
          <div {...stylex.props(styles.floated)} />
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>height=160</h4>
        <Section
          data-evidence="height-fixed"
          variant="muted"
          width={220}
          height={160}
          dividers={['bottom']}>
          <p {...stylex.props(styles.text)}>
            The muted paint and the bottom divider reach 160px.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>height=80, 200px content</h4>
        <Section
          data-evidence="height-overflow-plain"
          variant="muted"
          width={220}
          height={80}>
          <div {...stylex.props(styles.tallBlock)} />
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          height=80 + minHeight=40, 200px content
        </h4>
        <Section
          data-evidence="height-overflow"
          variant="muted"
          width={220}
          height={80}
          minHeight={40}>
          <div {...stylex.props(styles.tallBlock)} />
        </Section>
      </div>
    </div>
  ),
};

export const PaddingPrecedence: Story = {
  render: () => (
    <div {...stylex.props(styles.storyWrapper)}>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          padding=6 + paddingBlock=2 + paddingInline=1
        </h4>
        <Section
          data-evidence="axis-over-uniform"
          variant="muted"
          width={220}
          padding={6}
          paddingBlock={2}
          paddingInline={1}>
          <p {...stylex.props(styles.text)}>
            Each axis takes its own step over the uniform 24px.
          </p>
        </Section>
      </div>
      <div>
        <h4 {...stylex.props(styles.heading)}>
          paddingBlock=6 + paddingBlockStart=2, paddingInline=6 +
          paddingInlineStart=2
        </h4>
        <Section
          data-evidence="edge-over-axis-start"
          variant="muted"
          width={220}
          paddingBlock={6}
          paddingBlockStart={2}
          paddingInline={6}
          paddingInlineStart={2}>
          <p {...stylex.props(styles.text)}>
            Each start edge takes 8px; each end edge keeps its axis 24px.
          </p>
        </Section>
      </div>
    </div>
  ),
};
