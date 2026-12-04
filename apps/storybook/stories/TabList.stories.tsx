// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useRef, useState, type CSSProperties} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import * as stylex from '@stylexjs/stylex';
import {TabList, Tab, TabMenu} from '@astryxdesign/core/TabList';
import type {TabListEdge} from '@astryxdesign/core/TabList';
import {Toolbar} from '@astryxdesign/core/Toolbar';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {
  LayoutHeader,
  VStack,
  HStack,
  StackItem,
} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Tooltip} from '@astryxdesign/core/Tooltip';
import {Theme, defineTheme, useTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';
import {
  PlusIcon,
  FunnelIcon,
  ViewColumnsIcon,
} from '@heroicons/react/24/outline';

const meta: Meta<typeof TabList> = {
  title: 'Core/TabList',
  component: TabList,
  tags: ['autodocs'],
  argTypes: {
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
      description: 'Size of the tab hover targets',
    },
  },
};

export default meta;
type Story = StoryObj<typeof TabList>;

export const Default: Story = {
  args: {
    size: 'md',
  },
  render: args => {
    const [value, setValue] = useState('home');
    return (
      <TabList value={value} onChange={setValue} size={args.size}>
        <Tab value="home" label="Home" />
        <Tab value="projects" label="Projects" />
        <Tab value="settings" label="Settings" />
      </TabList>
    );
  },
};

const FULL_BLEED_FIXTURE_PADDING = 16;
// The clamp's far side: container padding below a stop's own 12px inline
// padding, where the strip's pad-back clamps to zero and the stop's own inset
// is preserved instead of shrunk.
const CLAMP_FIXTURE_PADDING = 8;

function fullBleedFixtureStyle(padding: number): CSSProperties & {
  '--container-padding-inline-start': string;
  '--container-padding-inline-end': string;
} {
  return {
    boxSizing: 'border-box',
    width: 480,
    paddingInline: padding,
    '--container-padding-inline-start': `${padding}px`,
    '--container-padding-inline-end': `${padding}px`,
  };
}

/**
 * The header seam the `detail-page` template ships. `padding` publishes the
 * inline inset through the container-padding protocol and `paddingBlockEnd={0}`
 * docks the header's last child on its bottom edge, so these two fixtures
 * exercise the real `LayoutHeader` -> `TabList edge="bleed"` wiring rather than
 * hand-written custom properties. Every expected number below is read back
 * from the rendered DOM, never restated here.
 */
const HEADER_DOCK_PADDING_STEP = 4;
/**
 * A step away from `HEADER_DOCK_PADDING_STEP` on purpose. LayoutHeader's inner
 * wrapper falls back to `--spacing-4` when no padding is published, so a
 * fixture at step 4 alone could pass on a stale fallback. At step 6 the
 * published inset and that fallback disagree, and every number below is only
 * reachable through the variables `padding` actually publishes.
 */
const HEADER_FILL_PADDING_STEP = 6;
const HEADER_FIXTURE_WIDTH = 640;

function assertGeometry(label: string, actual: number, expected: number) {
  if (Math.abs(actual - expected) > 0.5) {
    throw new Error(
      `${label}: expected ${expected.toFixed(2)}px, received ${actual.toFixed(2)}px`,
    );
  }
}

const px = (value: string) => Number.parseFloat(value);

/**
 * A length-valued custom property as the px length it resolves to. The
 * computed value of a custom property is the token as written (`1rem`), so it
 * is measured on a probe that inherits it rather than parsed.
 */
const resolvedPx = (element: HTMLElement, name: string) => {
  const probe = document.createElement('div');
  probe.style.position = 'absolute';
  probe.style.width = `var(${name})`;
  element.append(probe);
  const width = px(getComputedStyle(probe).width);
  probe.remove();
  return width;
};

/**
 * Browser geometry guard for `edge="bleed"`. The strip must escape the
 * wrapper's padding while the first label returns to the content inset. The
 * strip-pad assertion also pins TabList's restated stop-padding token to the
 * padding the real Tab paints; changing either side breaks this story. The
 * clamp and no-op fixtures cover the accepted far side: container padding
 * below a stop's own inset preserves that inset, and outside a padded
 * container the prop changes nothing.
 *
 * The first four fixtures hand-write the `--container-padding-inline-*`
 * values on a plain wrapper, which pins TabList's half of the contract but
 * proves nothing about who publishes those values. The two `header-*`
 * fixtures close that: they compose a real
 * `LayoutHeader hasDivider padding paddingBlockEnd={0}` around a real
 * `TabList edge="bleed"` — the shape the `detail-page` template ships — so the
 * whole seam is measured, publisher included.
 *
 * The `alias` fixture keeps the deprecated `isFullBleed` and must match the
 * `hug` fixture exactly.
 *
 * Enforced by `.github/scripts/story-play-guard.js` in the `pr-a11y` job —
 * the play assertions below fail required CI, not just a local canvas.
 */
export const FullBleedGeometry: Story = {
  render: () => {
    const [value, setValue] = useState('home');
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
        <div
          data-full-bleed-fixture="hug"
          style={fullBleedFixtureStyle(FULL_BLEED_FIXTURE_PADDING)}>
          <TabList
            value={value}
            onChange={setValue}
            aria-label="Hug full-bleed geometry"
            edge="bleed">
            <Tab value="home" label="Home" />
            <Tab value="projects" label="Projects" />
          </TabList>
        </div>
        <div
          data-full-bleed-fixture="alias"
          style={fullBleedFixtureStyle(FULL_BLEED_FIXTURE_PADDING)}>
          <TabList
            isFullBleed
            value={value}
            onChange={setValue}
            aria-label="Deprecated alias full-bleed geometry">
            <Tab value="home" label="Home" />
            <Tab value="projects" label="Projects" />
          </TabList>
        </div>
        <div
          data-full-bleed-fixture="fill"
          style={fullBleedFixtureStyle(FULL_BLEED_FIXTURE_PADDING)}>
          <TabList
            value={value}
            onChange={setValue}
            aria-label="Fill full-bleed geometry"
            layout="fill"
            edge="bleed">
            <Tab value="home" label="Home" />
            <Tab value="projects" label="Projects" />
            <TabMenu
              label="More"
              options={[
                {value: 'settings', label: 'Settings'},
                {value: 'billing', label: 'Billing'},
              ]}
            />
          </TabList>
        </div>
        <div
          data-full-bleed-fixture="clamp"
          style={fullBleedFixtureStyle(CLAMP_FIXTURE_PADDING)}>
          <TabList
            value={value}
            onChange={setValue}
            aria-label="Clamp full-bleed geometry"
            edge="bleed">
            <Tab value="home" label="Home" />
            <Tab value="projects" label="Projects" />
          </TabList>
        </div>
        <div
          data-full-bleed-fixture="noop"
          style={{boxSizing: 'border-box', width: 480}}>
          <TabList
            value={value}
            onChange={setValue}
            aria-label="No-op full-bleed geometry"
            edge="bleed">
            <Tab value="home" label="Home" />
            <Tab value="projects" label="Projects" />
          </TabList>
        </div>
        <div
          data-full-bleed-fixture="noop-control"
          style={{boxSizing: 'border-box', width: 480}}>
          <TabList
            value={value}
            onChange={setValue}
            aria-label="No-op control geometry">
            <Tab value="home" label="Home" />
            <Tab value="projects" label="Projects" />
          </TabList>
        </div>
        {/* The shipped seam, composed exactly as `detail-page` composes it:
            a padded LayoutHeader with its divider, its block-end padding
            docked to 0, and the tab row as the last thing in the header. */}
        <div
          data-full-bleed-fixture="header-dock"
          style={{boxSizing: 'border-box', width: HEADER_FIXTURE_WIDTH}}>
          <LayoutHeader
            hasDivider
            padding={HEADER_DOCK_PADDING_STEP}
            paddingBlockEnd={0}>
            <VStack gap={3}>
              <Heading level={2} maxLines={1}>
                Order #1001
              </Heading>
              <HStack vAlign="center">
                <StackItem size="fill">
                  <TabList
                    value={value}
                    onChange={setValue}
                    size="lg"
                    aria-label="Header dock full-bleed geometry"
                    edge="bleed">
                    <Tab value="home" label="Details" />
                    <Tab value="projects" label="Invoices" />
                    <Tab value="timeline" label="Timeline" />
                    <TabMenu
                      label="More"
                      options={[
                        {value: 'customer', label: 'Customer'},
                        {value: 'analysis', label: 'Analysis'},
                      ]}
                    />
                  </TabList>
                </StackItem>
                <Button
                  label="Show panel"
                  variant="ghost"
                  size="md"
                  icon={<ViewColumnsIcon />}
                  isIconOnly
                />
              </HStack>
            </VStack>
          </LayoutHeader>
        </div>
        {/* Same header wiring with the strip as the header's only child, so
            both inline edges are free to reach the header's box and the last
            stop's far label can be measured against the end inset. */}
        <div
          data-full-bleed-fixture="header-fill"
          style={{boxSizing: 'border-box', width: HEADER_FIXTURE_WIDTH}}>
          <LayoutHeader
            hasDivider
            padding={HEADER_FILL_PADDING_STEP}
            paddingBlockEnd={0}>
            <TabList
              value={value}
              onChange={setValue}
              size="lg"
              layout="fill"
              aria-label="Header fill full-bleed geometry"
              edge="bleed">
              <Tab value="home" label="Details" />
              <Tab value="projects" label="Invoices" />
              <TabMenu
                label="More"
                options={[
                  {value: 'customer', label: 'Customer'},
                  {value: 'analysis', label: 'Analysis'},
                ]}
              />
            </TabList>
          </LayoutHeader>
        </div>
      </div>
    );
  },
  play: async ({canvasElement}) => {
    await document.fonts.ready;
    await new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );

    const wrapper = canvasElement.querySelector<HTMLElement>(
      '[data-full-bleed-fixture="hug"]',
    );
    const strip = wrapper?.querySelector<HTMLElement>('.astryx-tab-strip');
    const firstStop = strip?.querySelector<HTMLElement>(
      '[data-tab-value="home"]',
    );
    const firstLabel = firstStop?.querySelector<HTMLElement>('span span');
    const fillWrapper = canvasElement.querySelector<HTMLElement>(
      '[data-full-bleed-fixture="fill"]',
    );
    const fillStrip =
      fillWrapper?.querySelector<HTMLElement>('.astryx-tab-strip');
    const lastStop = fillStrip?.querySelector<HTMLElement>('[data-tab-menu]');
    const clampWrapper = canvasElement.querySelector<HTMLElement>(
      '[data-full-bleed-fixture="clamp"]',
    );
    const clampStrip =
      clampWrapper?.querySelector<HTMLElement>('.astryx-tab-strip');
    const clampFirstStop = clampStrip?.querySelector<HTMLElement>(
      '[data-tab-value="home"]',
    );
    const clampFirstLabel =
      clampFirstStop?.querySelector<HTMLElement>('span span');
    const noopStrip = canvasElement.querySelector<HTMLElement>(
      '[data-full-bleed-fixture="noop"] .astryx-tab-strip',
    );
    const noopControlStrip = canvasElement.querySelector<HTMLElement>(
      '[data-full-bleed-fixture="noop-control"] .astryx-tab-strip',
    );

    if (
      !wrapper ||
      !strip ||
      !firstStop ||
      !firstLabel ||
      !fillWrapper ||
      !fillStrip ||
      !lastStop ||
      !clampWrapper ||
      !clampStrip ||
      !clampFirstStop ||
      !clampFirstLabel ||
      !noopStrip ||
      !noopControlStrip
    ) {
      throw new Error('Full-bleed geometry fixture did not render as expected');
    }

    const wrapperRect = wrapper.getBoundingClientRect();
    const stripRect = strip.getBoundingClientRect();
    const firstStopRect = firstStop.getBoundingClientRect();
    const lastStopRect = lastStop.getBoundingClientRect();
    const fillWrapperRect = fillWrapper.getBoundingClientRect();
    const firstLabelRect = firstLabel.getBoundingClientRect();
    const stopPadding = Number.parseFloat(
      getComputedStyle(firstStop).paddingInlineStart,
    );
    const lastStopPadding = Number.parseFloat(
      getComputedStyle(lastStop).paddingInlineEnd,
    );
    const stripPadding = Number.parseFloat(
      getComputedStyle(strip).paddingInlineStart,
    );
    const stripPaddingEnd = Number.parseFloat(
      getComputedStyle(fillStrip).paddingInlineEnd,
    );
    const contentInset = wrapperRect.left + FULL_BLEED_FIXTURE_PADDING;
    const contentEnd = fillWrapperRect.right - FULL_BLEED_FIXTURE_PADDING;

    assertGeometry('strip box start', stripRect.left, wrapperRect.left);
    assertGeometry('first label start', firstLabelRect.left, contentInset);
    assertGeometry(
      'stop padding coupling',
      stripPadding,
      FULL_BLEED_FIXTURE_PADDING - stopPadding,
    );
    assertGeometry(
      'first stop content start',
      firstStopRect.left + stopPadding,
      contentInset,
    );
    assertGeometry(
      'TabMenu padding coupling',
      stripPaddingEnd,
      FULL_BLEED_FIXTURE_PADDING - lastStopPadding,
    );
    assertGeometry(
      'last stop content end',
      lastStopRect.right - lastStopPadding,
      contentEnd,
    );

    // The deprecated alias takes the same geometry as `edge="bleed"`.
    const aliasStrip = canvasElement.querySelector<HTMLElement>(
      '[data-full-bleed-fixture="alias"] .astryx-tab-strip',
    );
    const aliasLabel = aliasStrip?.querySelector<HTMLElement>(
      '[data-tab-value="home"] span span',
    );
    if (!aliasStrip || !aliasLabel) {
      throw new Error('alias fixture did not render as expected');
    }
    const aliasStripRect = aliasStrip.getBoundingClientRect();
    assertGeometry('alias strip start', aliasStripRect.left, stripRect.left);
    assertGeometry('alias strip end', aliasStripRect.right, stripRect.right);
    assertGeometry(
      'alias strip padding',
      Number.parseFloat(getComputedStyle(aliasStrip).paddingInlineStart),
      stripPadding,
    );
    assertGeometry(
      'alias first label start',
      aliasLabel.getBoundingClientRect().left,
      firstLabelRect.left,
    );

    // Far side of the clamp: at 8px container padding the strip still bleeds
    // to the wrapper edge, but the pad-back clamps to zero — the stop's own
    // 12px inset is preserved, never shrunk, so the label sits 4px inside the
    // content inset (matching main's behaviour with hand-written margins).
    const clampWrapperRect = clampWrapper.getBoundingClientRect();
    const clampStripRect = clampStrip.getBoundingClientRect();
    const clampLabelRect = clampFirstLabel.getBoundingClientRect();
    const clampStopPadding = Number.parseFloat(
      getComputedStyle(clampFirstStop).paddingInlineStart,
    );
    const clampStripPadding = Number.parseFloat(
      getComputedStyle(clampStrip).paddingInlineStart,
    );

    assertGeometry(
      'clamp strip box start',
      clampStripRect.left,
      clampWrapperRect.left,
    );
    assertGeometry('clamp strip pad-back', clampStripPadding, 0);
    assertGeometry(
      'clamp preserves stop inset',
      clampLabelRect.left,
      clampWrapperRect.left + clampStopPadding,
    );
    if (clampStopPadding <= CLAMP_FIXTURE_PADDING) {
      throw new Error(
        `clamp fixture is not on the far side: stop padding ${clampStopPadding}px must exceed the ${CLAMP_FIXTURE_PADDING}px container padding`,
      );
    }

    // Outside a padded container the custom properties are unset and the prop
    // is a no-op: the strip's box and padding match a plain TabList exactly.
    const noopStripRect = noopStrip.getBoundingClientRect();
    const noopControlRect = noopControlStrip.getBoundingClientRect();
    assertGeometry(
      'no-op strip start',
      noopStripRect.left,
      noopControlRect.left,
    );
    assertGeometry(
      'no-op strip end',
      noopStripRect.right,
      noopControlRect.right,
    );
    assertGeometry(
      'no-op strip padding',
      Number.parseFloat(getComputedStyle(noopStrip).paddingInlineStart),
      Number.parseFloat(getComputedStyle(noopControlStrip).paddingInlineStart),
    );

    // ── The real seam ──────────────────────────────────────────────────────
    // Everything above runs against hand-written custom properties. What
    // ships is a LayoutHeader publishing them, so measure that instead.

    /** Resolves one `header-*` fixture's parts, or throws naming the gap. */
    const headerParts = (name: string) => {
      const fixture = canvasElement.querySelector<HTMLElement>(
        `[data-full-bleed-fixture="${name}"]`,
      );
      const header = fixture?.querySelector<HTMLElement>(
        '.astryx-layout-header',
      );
      // LayoutHeader's padded inner wrapper: the element that both applies the
      // padding and publishes the container-padding variables.
      const inner = header?.firstElementChild as HTMLElement | null;
      const nav = fixture?.querySelector<HTMLElement>('.astryx-tab-list');
      const strip = fixture?.querySelector<HTMLElement>('.astryx-tab-strip');
      const firstStop = fixture?.querySelector<HTMLElement>(
        '[data-tab-value="home"]',
      );
      const indicator = firstStop?.querySelector<HTMLElement>(
        '.astryx-tab-indicator',
      );
      if (!fixture || !header || !inner || !nav || !strip || !firstStop) {
        throw new Error(`${name} header fixture did not render as expected`);
      }
      if (!indicator) {
        throw new Error(`${name}: selected tab has no indicator to dock`);
      }
      const headerStyle = getComputedStyle(header);
      const innerStyle = getComputedStyle(inner);
      return {
        header,
        headerRect: header.getBoundingClientRect(),
        dividerWidth: px(headerStyle.borderBlockEndWidth),
        inner,
        innerRect: inner.getBoundingClientRect(),
        padStart: px(innerStyle.paddingInlineStart),
        padEnd: px(innerStyle.paddingInlineEnd),
        padBlockEnd: px(innerStyle.paddingBlockEnd),
        varStart: resolvedPx(inner, '--container-padding-inline-start'),
        varEnd: resolvedPx(inner, '--container-padding-inline-end'),
        varBlockEnd: resolvedPx(inner, '--container-padding-block-end'),
        nav,
        navRect: nav.getBoundingClientRect(),
        strip,
        stripRect: strip.getBoundingClientRect(),
        stripPadStart: px(getComputedStyle(strip).paddingInlineStart),
        stripPadEnd: px(getComputedStyle(strip).paddingInlineEnd),
        firstStop,
        firstStopRect: firstStop.getBoundingClientRect(),
        firstStopPad: px(getComputedStyle(firstStop).paddingInlineStart),
        indicatorRect: indicator.getBoundingClientRect(),
      };
    };

    /**
     * What both header fixtures owe regardless of their contents: the header
     * publishes the padding it actually applies (the coupling the whole bleed
     * rests on), the tab row is docked on the header's content bottom edge,
     * and the selected underline lands on the divider rather than floating
     * above it. Round 3 measured that underline 7.00px above the divider with
     * the template's hand-written margins; docked it reads -1.00px — the 2px
     * indicator's top edge one pixel above the 1px divider's top edge, its
     * bottom flush with the divider's outer edge.
     */
    const assertHeaderSeam = (
      name: string,
      p: ReturnType<typeof headerParts>,
    ) => {
      assertGeometry(
        `${name}: published inline-start inset`,
        p.varStart,
        p.padStart,
      );
      assertGeometry(`${name}: published inline-end inset`, p.varEnd, p.padEnd);
      assertGeometry(`${name}: block-end padding docked`, p.padBlockEnd, 0);
      assertGeometry(
        `${name}: published block-end inset`,
        p.varBlockEnd,
        p.padBlockEnd,
      );

      // paddingBlockEnd={0} is the whole reason the tab row can reach the
      // rail: its bottom edge is the header's content bottom edge.
      assertGeometry(
        `${name}: tab row on the header content edge`,
        p.navRect.bottom,
        p.innerRect.bottom,
      );

      const dividerTop = p.headerRect.bottom - p.dividerWidth;
      const overhang = p.indicatorRect.height - p.dividerWidth;
      assertGeometry(
        `${name}: underline docks on the divider`,
        p.indicatorRect.bottom,
        p.headerRect.bottom,
      );
      assertGeometry(
        `${name}: underline top relative to the divider rail`,
        p.indicatorRect.top - dividerTop,
        -overhang,
      );

      // The inline bleed itself, through the published variables: the strip's
      // box clears the header's inline-start padding, and it pads back by the
      // part of that inset a stop's own padding does not already supply.
      assertGeometry(
        `${name}: strip box start on the header edge`,
        p.stripRect.left,
        p.headerRect.left,
      );
      assertGeometry(
        `${name}: strip pad-back start`,
        p.stripPadStart,
        Math.max(p.padStart - p.firstStopPad, 0),
      );
      assertGeometry(
        `${name}: first stop content on the start inset`,
        p.firstStopRect.left + p.firstStopPad,
        p.headerRect.left + p.padStart,
      );
    };

    // Template mirror: tabs share the row with a trailing ghost toggle, so the
    // strip's end edge stops at that toggle. Its bleed is still measurable —
    // the box hangs the published end inset past its own StackItem.
    const dock = headerParts('header-dock');
    assertHeaderSeam('header-dock', dock);

    const dockLabel = dock.firstStop.querySelector<HTMLElement>('span span');
    const dockSlot = dock.nav.parentElement;
    if (!dockLabel || !dockSlot) {
      throw new Error('header-dock: tab label or stack slot did not render');
    }
    assertGeometry(
      'header-dock: first label on the start inset',
      dockLabel.getBoundingClientRect().left,
      dock.headerRect.left + dock.padStart,
    );
    assertGeometry(
      'header-dock: strip end bleeds past its stack slot',
      dock.navRect.right,
      dockSlot.getBoundingClientRect().right + dock.padEnd,
    );

    // Strip alone in the header, and at a different padding step: both inline
    // edges are free to reach the header's box, and the last stop's content
    // returns to the end inset.
    const fill = headerParts('header-fill');
    assertHeaderSeam('header-fill', fill);

    const fillMenu = fill.strip.querySelector<HTMLElement>('[data-tab-menu]');
    if (!fillMenu) {
      throw new Error('header-fill: TabMenu did not render');
    }
    if (Math.abs(fill.padStart - dock.padStart) < 0.5) {
      throw new Error(
        `header-fill must use a different padding step than header-dock, so a stale fallback cannot satisfy both; both measured ${fill.padStart.toFixed(2)}px`,
      );
    }
    assertGeometry(
      'header-fill: strip box end on the header edge',
      fill.stripRect.right,
      fill.headerRect.right,
    );
    const fillMenuPadEnd = px(getComputedStyle(fillMenu).paddingInlineEnd);
    assertGeometry(
      'header-fill: strip pad-back end',
      fill.stripPadEnd,
      Math.max(fill.padEnd - fillMenuPadEnd, 0),
    );
    assertGeometry(
      'header-fill: last stop content on the end inset',
      fillMenu.getBoundingClientRect().right - fillMenuPadEnd,
      fill.headerRect.right - fill.padEnd,
    );

    // `bleed` keeps the default focus ring in a padded host: only `outset`
    // keeps an edge tab's ring inside the host's padding edge. The no-op
    // fixture has no host inset, so its ring is the default.
    const focusedRingOffset = async (name: string) => {
      const tab = canvasElement.querySelector<HTMLElement>(
        `[data-full-bleed-fixture="${name}"] [data-tab-value="home"]`,
      );
      if (!tab) {
        throw new Error(`${name}: first tab did not render`);
      }
      tab.focus();
      await new Promise<void>(resolve =>
        requestAnimationFrame(() => resolve()),
      );
      if (!tab.matches(':focus-visible')) {
        throw new Error(`${name}: the first tab did not take visible focus`);
      }
      const offset = px(getComputedStyle(tab).outlineOffset);
      tab.blur();
      return offset;
    };
    assertGeometry(
      'header-dock: the focus ring keeps its default offset',
      await focusedRingOffset('header-dock'),
      await focusedRingOffset('noop'),
    );
  },
};

/**
 * A theme that gives every tab a wider inline inset than the default. Its
 * `paddingInline` also sets the inset that an edge tab corrects by.
 */
const wideTabTheme = defineTheme({
  name: 'wide-tab-inset',
  extends: neutralTheme,
  components: {
    tab: {base: {paddingInline: '16px'}},
  },
});

// A theme where an edge stop's own inset differs from the base tab padding:
// a selected tab and a TabMenu trigger set their own.
const stopInsetTheme = defineTheme({
  name: 'stop-own-inset',
  extends: neutralTheme,
  components: {
    tab: {selected: {paddingInline: '20px'}},
    'tab-menu': {base: {paddingInline: '16px'}},
  },
});

// A theme whose tabs take another inset on each side.
const sidedTabTheme = defineTheme({
  name: 'sided-tab-inset',
  extends: neutralTheme,
  components: {
    tab: {base: {paddingInline: '8px 16px'}},
  },
});

const OUTSET_FIXTURE_PADDING = 16;
// Below a tab's own 12px inset, so the tab keeps its inset.
const OUTSET_CLAMP_PADDING = 8;
// Above the wide theme's 16px inset, so the label reaches the line.
const OUTSET_THEME_PADDING = 24;
const OUTSET_OVERFLOW_WIDTH = 320;
// The room `outset` asks for beside other content: the container's padding.
const OUTSET_ROW_GAP = OUTSET_FIXTURE_PADDING;
// A host with less padding at the start than at the end, for a lone tab.
const OUTSET_LONE_START = 12;
const OUTSET_LONE_END = 24;
const OUTSET_LONE_HOST_STYLE: CSSProperties & {
  '--container-padding-inline-start': string;
  '--container-padding-inline-end': string;
} = {
  boxSizing: 'border-box',
  width: 480,
  overflow: 'clip',
  paddingInlineStart: OUTSET_LONE_START,
  paddingInlineEnd: OUTSET_LONE_END,
  '--container-padding-inline-start': `${OUTSET_LONE_START}px`,
  '--container-padding-inline-end': `${OUTSET_LONE_END}px`,
};
const OUTSET_OVERFLOW_TABS = [
  'Activity',
  'Members',
  'Billing',
  'Integrations',
  'Security',
  'Audit log',
];

function EdgeTabs({
  label,
  edge,
  layout,
  hasDivider,
  hasOverflow,
}: {
  label: string;
  edge?: TabListEdge;
  layout?: 'hug' | 'fill';
  hasDivider?: boolean;
  hasOverflow?: boolean;
}) {
  const [value, setValue] = useState('home');
  return (
    <TabList
      value={value}
      onChange={setValue}
      aria-label={label}
      edge={edge}
      layout={layout}
      hasDivider={hasDivider}>
      <Tab value="home" label="Home" />
      <Tab value="projects" label="Projects" />
      {hasOverflow === true &&
        OUTSET_OVERFLOW_TABS.map(name => (
          <Tab key={name} value={name} label={name} />
        ))}
    </TabList>
  );
}

/**
 * Browser geometry guard for `edge="outset"`. In a padded wrapper the first
 * label and the selected indicator land on the content line. The strip's box
 * reaches the padding edge. The TabList box and its divider stay on the
 * content line. Where the padding is smaller than the tab's inset, the tab
 * keeps its inset. Outside a padded container, in a fill strip, and in a
 * toolbar, the tabs sit where a plain TabList puts them. A dialog that a
 * toolbar holds is a container of its own, so its tabs move again. A theme
 * that widens the tab inset keeps the label, and the selected line, on the
 * line, with one inset or another on each side, and so does an edge stop
 * whose own inset differs from the base tab padding. An overflowing strip
 * scrolled to its end puts the last label on the end line, with either inset.
 * Right to left mirrors the start edge. Beside an action in a row, the
 * TabList box ends at the last label, and a gap of the container's padding
 * keeps an action on either side reachable. In a Card, which clips at its
 * padding edge, a focused first tab keeps its whole ring visible. So does a
 * lone tab in a host that clips with less padding at the start than the end,
 * and a last tab mid-row, in a Card the tabs just fit, and at the end of a
 * scrolled strip.
 *
 * Enforced by `.github/scripts/story-play-guard.js` in the `pr-a11y` job.
 */
export const EdgeOutsetGeometry: Story = {
  render: () => {
    const {mode} = useTheme();
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
        <div
          data-edge-fixture="outset"
          style={fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING)}>
          <EdgeTabs label="Outset geometry" edge="outset" hasDivider />
        </div>
        <div
          data-edge-fixture="clamp"
          style={fullBleedFixtureStyle(OUTSET_CLAMP_PADDING)}>
          <EdgeTabs label="Outset clamp geometry" edge="outset" />
        </div>
        <div
          data-edge-fixture="noop"
          style={{boxSizing: 'border-box', width: 480}}>
          <EdgeTabs label="Outset without a container" edge="outset" />
        </div>
        <div
          data-edge-fixture="noop-control"
          style={{boxSizing: 'border-box', width: 480}}>
          <EdgeTabs label="Padded without a container" />
        </div>
        <div
          data-edge-fixture="fill"
          style={fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING)}>
          <EdgeTabs label="Outset fill geometry" edge="outset" layout="fill" />
        </div>
        <div
          data-edge-fixture="fill-control"
          style={fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING)}>
          <EdgeTabs label="Padded fill geometry" layout="fill" />
        </div>
        <div
          data-edge-fixture="toolbar"
          style={{boxSizing: 'border-box', width: 480}}>
          <Toolbar
            label="Outset toolbar"
            startContent={
              <EdgeTabs label="Outset in a toolbar" edge="outset" />
            }
          />
        </div>
        <div
          data-edge-fixture="toolbar-control"
          style={{boxSizing: 'border-box', width: 480}}>
          <Toolbar
            label="Padded toolbar"
            startContent={<EdgeTabs label="Padded in a toolbar" />}
          />
        </div>
        <div style={{boxSizing: 'border-box', width: 560}}>
          <Toolbar
            label="Toolbar that holds a dialog"
            startContent={
              <dialog
                open
                aria-label="Dialog inside a toolbar"
                style={{position: 'static', margin: 0, padding: 0, border: 0}}>
                <div
                  data-edge-fixture="toolbar-dialog"
                  style={fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING)}>
                  <EdgeTabs label="Outset in a dialog" edge="outset" />
                </div>
              </dialog>
            }
          />
        </div>
        <div
          data-edge-fixture="rtl"
          dir="rtl"
          style={fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING)}>
          <EdgeTabs label="Outset right to left" edge="outset" />
        </div>
        <Theme theme={wideTabTheme} mode={mode}>
          <div
            data-edge-fixture="theme"
            style={fullBleedFixtureStyle(OUTSET_THEME_PADDING)}>
            <EdgeTabs label="Outset with a wide tab inset" edge="outset" />
          </div>
          <div
            data-edge-fixture="theme-overflow"
            style={{
              ...fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING),
              width: OUTSET_OVERFLOW_WIDTH,
            }}>
            <EdgeTabs
              label="Outset overflow with a wide tab inset"
              edge="outset"
              hasOverflow
            />
          </div>
        </Theme>
        <Theme theme={stopInsetTheme} mode={mode}>
          <div
            data-edge-fixture="stop-insets"
            style={{
              ...fullBleedFixtureStyle(OUTSET_THEME_PADDING),
              width: OUTSET_OVERFLOW_WIDTH,
            }}>
            <TabList
              value="home"
              onChange={() => {}}
              aria-label="Outset with edge stops of their own inset"
              edge="outset">
              <Tab value="home" label="Home" />
              {OUTSET_OVERFLOW_TABS.map(name => (
                <Tab key={name} value={name} label={name} />
              ))}
              <TabMenu
                label="More"
                options={[{value: 'archive', label: 'Archive'}]}
              />
            </TabList>
          </div>
        </Theme>
        <Theme theme={sidedTabTheme} mode={mode}>
          <div
            data-edge-fixture="theme-sides"
            style={fullBleedFixtureStyle(OUTSET_THEME_PADDING)}>
            <EdgeTabs
              label="Outset with another inset on each side"
              edge="outset"
            />
          </div>
        </Theme>
        <div
          data-edge-fixture="overflow"
          style={{
            ...fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING),
            width: OUTSET_OVERFLOW_WIDTH,
          }}>
          <EdgeTabs
            label="Outset overflow geometry"
            edge="outset"
            hasOverflow
          />
        </div>
        <div
          data-edge-fixture="row"
          style={{
            ...fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING),
            display: 'flex',
            alignItems: 'center',
            gap: OUTSET_ROW_GAP,
          }}>
          <EdgeTabs label="Outset beside an action" edge="outset" />
          <Button label="New" size="sm" />
        </div>
        <div
          data-edge-fixture="row-before"
          style={{
            ...fullBleedFixtureStyle(OUTSET_FIXTURE_PADDING),
            display: 'flex',
            alignItems: 'center',
            gap: OUTSET_ROW_GAP,
          }}>
          <Button label="Back" size="sm" />
          <EdgeTabs label="Outset after an action" edge="outset" />
        </div>
        <div data-edge-fixture="card" style={{width: 480}}>
          <Card>
            <EdgeTabs label="Outset in a card" edge="outset" />
          </Card>
        </div>
        <div data-edge-fixture="card-fit" style={{width: 'fit-content'}}>
          <Card>
            <EdgeTabs
              label="Outset in a card the tabs just fit"
              edge="outset"
            />
          </Card>
        </div>
        <div data-edge-fixture="lone" style={OUTSET_LONE_HOST_STYLE}>
          <TabList
            value="home"
            onChange={() => {}}
            aria-label="Outset with one tab"
            edge="outset">
            <Tab value="home" label="Home" />
          </TabList>
        </div>
      </div>
    );
  },
  play: async ({canvasElement}) => {
    await document.fonts.ready;
    const nextFrame = () =>
      new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    await nextFrame();

    const fixture = (name: string) => {
      const root = canvasElement.querySelector<HTMLElement>(
        `[data-edge-fixture="${name}"]`,
      );
      const nav = root?.querySelector<HTMLElement>('.astryx-tab-list');
      const strip = root?.querySelector<HTMLElement>('.astryx-tab-strip');
      const stops = strip
        ? [...strip.querySelectorAll<HTMLElement>('[data-tab-value]')]
        : [];
      const first = stops[0];
      const last = stops[stops.length - 1];
      const firstLabel = first?.querySelector<HTMLElement>('span span');
      const lastLabel = last?.querySelector<HTMLElement>('span span');
      const indicator = first?.querySelector<HTMLElement>(
        '.astryx-tab-indicator',
      );
      if (
        !root ||
        !nav ||
        !strip ||
        !first ||
        !last ||
        !firstLabel ||
        !lastLabel ||
        !indicator
      ) {
        throw new Error(`${name} fixture did not render as expected`);
      }
      return {
        root,
        rect: root.getBoundingClientRect(),
        nav,
        strip,
        first,
        firstPad: px(getComputedStyle(first).paddingInlineStart),
        firstLabel,
        last,
        lastPad: px(getComputedStyle(last).paddingInlineEnd),
        lastLabel,
        indicator,
      };
    };
    const left = (element: HTMLElement) => element.getBoundingClientRect().left;
    const right = (element: HTMLElement) =>
      element.getBoundingClientRect().right;

    const outset = fixture('outset');
    const contentStart = outset.rect.left + OUTSET_FIXTURE_PADDING;
    const contentEnd = outset.rect.right - OUTSET_FIXTURE_PADDING;
    assertGeometry(
      'outset: first label on the content line',
      left(outset.firstLabel),
      contentStart,
    );
    assertGeometry(
      'outset: indicator on the content line',
      left(outset.indicator),
      contentStart,
    );
    assertGeometry(
      'outset: first tab keeps its inset into the padding',
      left(outset.first),
      contentStart - outset.firstPad,
    );
    assertGeometry(
      'outset: strip box start on the padding edge',
      left(outset.strip),
      outset.rect.left,
    );
    assertGeometry(
      'outset: strip box end on the padding edge',
      right(outset.strip),
      outset.rect.right,
    );
    assertGeometry(
      'outset: TabList box and divider start on the content line',
      left(outset.nav),
      contentStart,
    );
    assertGeometry(
      'outset: TabList box and divider end on the content line',
      right(outset.nav),
      contentEnd,
    );

    const clamp = fixture('clamp');
    if (clamp.firstPad <= OUTSET_CLAMP_PADDING) {
      throw new Error(
        `clamp fixture is not on the far side: tab inset ${clamp.firstPad}px must exceed the ${OUTSET_CLAMP_PADDING}px padding`,
      );
    }
    assertGeometry(
      'clamp: first tab stops on the padding edge',
      left(clamp.first),
      clamp.rect.left,
    );
    assertGeometry(
      'clamp: first label keeps the tab inset',
      left(clamp.firstLabel),
      clamp.rect.left + clamp.firstPad,
    );

    // Each pair must render alike: `outset` has nothing to move there.
    for (const [name, control] of [
      ['noop', 'noop-control'],
      ['fill', 'fill-control'],
      ['toolbar', 'toolbar-control'],
    ] as const) {
      const a = fixture(name);
      const b = fixture(control);
      assertGeometry(
        `${name}: strip start matches ${control}`,
        left(a.strip) - a.rect.left,
        left(b.strip) - b.rect.left,
      );
      assertGeometry(
        `${name}: strip end matches ${control}`,
        right(a.strip) - a.rect.left,
        right(b.strip) - b.rect.left,
      );
      assertGeometry(
        `${name}: first label matches ${control}`,
        left(a.firstLabel) - a.rect.left,
        left(b.firstLabel) - b.rect.left,
      );
    }

    // A dialog that a toolbar holds publishes its own padding, so the tabs in
    // it take that inset, as in any other container.
    const inDialog = fixture('toolbar-dialog');
    assertGeometry(
      'toolbar-dialog: first label on the content line',
      left(inDialog.firstLabel),
      inDialog.rect.left + OUTSET_FIXTURE_PADDING,
    );

    const rtl = fixture('rtl');
    assertGeometry(
      'rtl: first label on the content line',
      right(rtl.firstLabel),
      rtl.rect.right - OUTSET_FIXTURE_PADDING,
    );
    assertGeometry(
      'rtl: strip box start on the padding edge',
      right(rtl.strip),
      rtl.rect.right,
    );

    const themed = fixture('theme');
    if (Math.abs(themed.firstPad - 16) > 0.5) {
      throw new Error(
        `theme fixture did not widen the tab inset: measured ${themed.firstPad}px`,
      );
    }
    assertGeometry(
      'theme: first label on the content line',
      left(themed.firstLabel),
      themed.rect.left + OUTSET_THEME_PADDING,
    );
    assertGeometry(
      'theme: first tab keeps its wider inset into the padding',
      left(themed.first),
      themed.rect.left + OUTSET_THEME_PADDING - themed.firstPad,
    );
    assertGeometry(
      'theme: the selected line starts with the label, at the wider inset',
      left(themed.indicator),
      left(themed.firstLabel),
    );

    // A selected first tab and a TabMenu last stop set their own insets,
    // which differ from the base tab padding. Each lands its content on the
    // content line by its own inset.
    {
      const root = canvasElement.querySelector<HTMLElement>(
        '[data-edge-fixture="stop-insets"]',
      );
      const strip = root?.querySelector<HTMLElement>('.astryx-tab-strip');
      const first = strip?.querySelector<HTMLElement>('[data-tab-value]');
      const firstLabel = first?.querySelector<HTMLElement>('span span');
      const indicator = first?.querySelector<HTMLElement>(
        '.astryx-tab-indicator',
      );
      const trigger = strip?.querySelector<HTMLElement>('[data-tab-menu]');
      if (!root || !strip || !first || !firstLabel || !indicator || !trigger) {
        throw new Error('stop-insets fixture did not render as expected');
      }
      const box = root.getBoundingClientRect();
      if (Math.abs(px(getComputedStyle(first).paddingInlineStart) - 20) > 0.5) {
        throw new Error(
          'stop-insets: the selected tab did not take its own 20px inset',
        );
      }
      assertGeometry(
        'stop-insets: selected first label on the content line',
        left(firstLabel),
        box.left + OUTSET_THEME_PADDING,
      );
      assertGeometry(
        'stop-insets: selected line starts with the label',
        left(indicator),
        left(firstLabel),
      );
      strip.scrollTo({left: strip.scrollWidth, behavior: 'instant'});
      await nextFrame();
      const triggerPad = px(getComputedStyle(trigger).paddingInlineEnd);
      if (Math.abs(triggerPad - 16) > 0.5) {
        throw new Error(
          `stop-insets: the TabMenu trigger did not take its own 16px inset: ${triggerPad}px`,
        );
      }
      assertGeometry(
        'stop-insets: TabMenu content end on the end line',
        right(trigger) - triggerPad,
        box.right - OUTSET_THEME_PADDING,
      );
    }

    // A theme that sets each inline side: the label lands on the content line
    // by its start inset, and the selected line spans the label.
    const sided = fixture('theme-sides');
    if (Math.abs(sided.firstPad - 8) > 0.5) {
      throw new Error(
        `theme-sides fixture did not set the start inset: measured ${sided.firstPad}px`,
      );
    }
    assertGeometry(
      'theme-sides: first label on the content line',
      left(sided.firstLabel),
      sided.rect.left + OUTSET_THEME_PADDING,
    );
    assertGeometry(
      'theme-sides: the selected line starts with the label',
      left(sided.indicator),
      left(sided.firstLabel),
    );
    assertGeometry(
      'theme-sides: the selected line ends with the label',
      right(sided.indicator),
      right(sided.firstLabel),
    );

    // Beside other content, the TabList box ends at the last label, and the
    // last tab's paint reaches past it by the tab's inset. The strip reaches
    // past it by the container's padding, so a gap of that padding keeps the
    // action reachable on either side.
    // Whether a press `inset` px inside the action's edge reaches it. Hit
    // testing reads only what is in view, so the action scrolls there first.
    const hits = (element: HTMLElement, edge: 'start' | 'end', inset = 1) => {
      element.scrollIntoView({block: 'center', behavior: 'instant'});
      const rect = element.getBoundingClientRect();
      const x = edge === 'start' ? rect.left + inset : rect.right - inset;
      const target = document.elementFromPoint(x, rect.top + rect.height / 2);
      return target != null && element.contains(target);
    };
    const row = fixture('row');
    const rowAction = row.root.lastElementChild;
    if (!(rowAction instanceof HTMLElement) || rowAction === row.nav) {
      throw new Error('row fixture did not render its action');
    }
    assertGeometry(
      'row: first label on the content line',
      left(row.firstLabel),
      row.rect.left + OUTSET_FIXTURE_PADDING,
    );
    assertGeometry(
      'row: TabList box ends at the last label',
      right(row.nav),
      right(row.lastLabel),
    );
    assertGeometry(
      'row: last tab reaches past the TabList box by its inset',
      right(row.last),
      right(row.nav) + row.lastPad,
    );
    if (!hits(rowAction, 'start')) {
      throw new Error('row: the strip covers the start of the action after it');
    }
    const before = fixture('row-before');
    const beforeAction = before.root.firstElementChild;
    if (!(beforeAction instanceof HTMLElement) || beforeAction === before.nav) {
      throw new Error('row-before fixture did not render its action');
    }
    if (!hits(beforeAction, 'end')) {
      throw new Error(
        'row-before: the strip covers the end of the action before it',
      );
    }

    // A Card clips at its padding edge, and its default padding leaves the
    // first tab no room for an outset ring, so the ring is drawn inside.
    const card = fixture('card');
    const cardBox = card.root.querySelector<HTMLElement>('.astryx-card');
    if (!cardBox) {
      throw new Error('card fixture did not render its Card');
    }
    card.first.focus();
    await nextFrame();
    if (!card.first.matches(':focus-visible')) {
      throw new Error('card: the first tab did not take visible focus');
    }
    const ring = getComputedStyle(card.first);
    const ringStart =
      left(card.first) - px(ring.outlineOffset) - px(ring.outlineWidth);
    const clipStart =
      cardBox.getBoundingClientRect().left +
      px(getComputedStyle(cardBox).borderInlineStartWidth);
    if (ringStart < clipStart - 0.5) {
      throw new Error(
        `card: the focus ring starts ${clipStart - ringStart}px outside the Card's clip`,
      );
    }
    card.first.blur();

    // The last tab keeps its whole ring inside the Card's clip, both when the
    // tabs end before the row and when they just fit a strip that does not
    // scroll.
    for (const name of ['card', 'card-fit']) {
      const host = fixture(name);
      const hostBox = host.root.querySelector<HTMLElement>('.astryx-card');
      if (!hostBox) {
        throw new Error(`${name} fixture did not render its Card`);
      }
      host.last.focus();
      await nextFrame();
      if (!host.last.matches(':focus-visible')) {
        throw new Error(`${name}: the last tab did not take visible focus`);
      }
      const lastRing = getComputedStyle(host.last);
      const ringEnd =
        right(host.last) +
        px(lastRing.outlineOffset) +
        px(lastRing.outlineWidth);
      const clipEnd =
        hostBox.getBoundingClientRect().right -
        px(getComputedStyle(hostBox).borderInlineEndWidth);
      if (ringEnd > clipEnd + 0.5) {
        throw new Error(
          `${name}: the last tab's focus ring ends ${ringEnd - clipEnd}px past the Card's clip`,
        );
      }
      host.last.blur();
    }
    const fit = fixture('card-fit');
    if (Math.abs(right(fit.last) - right(fit.strip)) > 1) {
      throw new Error(
        `card-fit: the tabs do not reach the strip's end (${right(fit.strip) - right(fit.last)}px short)`,
      );
    }

    // A lone tab is both first and last. In a host that clips with less
    // padding at the start, its ring takes the start's smaller offset.
    const lone = fixture('lone');
    lone.first.focus();
    await nextFrame();
    if (!lone.first.matches(':focus-visible')) {
      throw new Error('lone: the tab did not take visible focus');
    }
    const loneRing = getComputedStyle(lone.first);
    const loneReach = px(loneRing.outlineOffset) + px(loneRing.outlineWidth);
    if (left(lone.first) - loneReach < lone.rect.left - 0.5) {
      throw new Error(
        `lone: the focus ring starts ${lone.rect.left - (left(lone.first) - loneReach)}px outside the host's clip`,
      );
    }
    if (right(lone.first) + loneReach > lone.rect.right + 0.5) {
      throw new Error("lone: the focus ring ends outside the host's clip");
    }
    lone.first.blur();

    // Scrolled to its end, the last label lands on the end line, with the
    // default tab inset and with a wider one.
    for (const name of ['overflow', 'theme-overflow']) {
      const scrolled = fixture(name);
      scrolled.strip.scrollTo({
        left: scrolled.strip.scrollWidth,
        behavior: 'instant',
      });
      await nextFrame();
      assertGeometry(
        `${name}: last label on the end line`,
        right(scrolled.lastLabel),
        scrolled.rect.right - OUTSET_FIXTURE_PADDING,
      );
      assertGeometry(
        `${name}: strip box end on the padding edge`,
        right(scrolled.strip),
        scrolled.rect.right,
      );
      // At the end of a scrolled strip, the last tab's ring stays inside the
      // strip's clip.
      scrolled.last.focus();
      await nextFrame();
      const lastRing = getComputedStyle(scrolled.last);
      const ringEnd =
        right(scrolled.last) +
        px(lastRing.outlineOffset) +
        px(lastRing.outlineWidth);
      if (ringEnd > right(scrolled.strip) + 0.5) {
        throw new Error(
          `${name}: the last tab's focus ring ends ${ringEnd - right(scrolled.strip)}px past the strip's clip`,
        );
      }
      scrolled.last.blur();
    }
  },
};

export const WithMenu: Story = {
  args: {
    size: 'md',
  },
  render: args => {
    const [value, setValue] = useState('home');
    return (
      <TabList value={value} onChange={setValue} size={args.size}>
        <Tab value="home" label="Home" />
        <Tab value="projects" label="Projects" />
        <TabMenu
          label="More"
          options={[
            {value: 'analytics', label: 'Analytics'},
            {value: 'reports', label: 'Reports'},
            {value: 'billing', label: 'Billing'},
          ]}
        />
      </TabList>
    );
  },
};

export const MenuWithSelectedChild: Story = {
  args: {
    size: 'md',
  },
  render: args => {
    const [value, setValue] = useState('analytics');
    return (
      <TabList value={value} onChange={setValue} size={args.size}>
        <Tab value="home" label="Home" />
        <Tab value="projects" label="Projects" />
        <TabMenu
          label="More"
          options={[
            {value: 'analytics', label: 'Analytics'},
            {value: 'reports', label: 'Reports'},
          ]}
        />
      </TabList>
    );
  },
};

export const SizeVariants: Story = {
  render: () => {
    const [value, setValue] = useState('home');
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: '24px'}}>
        {(['sm', 'md', 'lg'] as const).map(size => (
          <div key={size}>
            <div
              style={{
                marginBottom: '8px',
                fontSize: '12px',
                color: 'var(--color-text-secondary)',
                fontFamily: 'monospace',
              }}>
              size=\"{size}\"
            </div>
            <div style={{border: '1px dashed #ccc', display: 'inline-flex'}}>
              <TabList
                value={value}
                onChange={setValue}
                size={size}
                aria-label={`Tabs (${size})`}>
                <Tab value="home" label="Home" />
                <Tab value="projects" label="Projects" />
                <Tab value="settings" label="Settings" />
              </TabList>
            </div>
          </div>
        ))}
      </div>
    );
  },
};

export const WithIcons: Story = {
  args: {
    size: 'md',
  },
  render: args => {
    const [value, setValue] = useState('home');

    const HomeIcon = (
      <svg viewBox="0 0 16 16" fill="currentColor" width="100%" height="100%">
        <path d="M8.543 2.232a.75.75 0 0 0-1.085 0l-5.25 5.5A.75.75 0 0 0 2.75 9H4v4a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-2h1v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1V9h1.25a.75.75 0 0 0 .543-1.268l-5.25-5.5Z" />
      </svg>
    );

    const CogIcon = (
      <svg viewBox="0 0 16 16" fill="currentColor" width="100%" height="100%">
        <path
          fillRule="evenodd"
          d="M6.955 1.45A.5.5 0 0 1 7.452 1h1.096a.5.5 0 0 1 .497.45l.17 1.699c.484.12.94.312 1.356.562l1.321-.816a.5.5 0 0 1 .67.087l.774.774a.5.5 0 0 1 .087.67l-.816 1.321c.25.416.442.872.562 1.356l1.699.17a.5.5 0 0 1 .45.497v1.096a.5.5 0 0 1-.45.497l-1.699.17c-.12.484-.312.94-.562 1.356l.816 1.321a.5.5 0 0 1-.087.67l-.774.774a.5.5 0 0 1-.67.087l-1.321-.816c-.416.25-.872.442-1.356.562l-.17 1.699a.5.5 0 0 1-.497.45H7.452a.5.5 0 0 1-.497-.45l-.17-1.699a4.973 4.973 0 0 1-1.356-.562l-1.321.816a.5.5 0 0 1-.67-.087l-.774-.774a.5.5 0 0 1-.087-.67l.816-1.321a4.972 4.972 0 0 1-.562-1.356l-1.699-.17A.5.5 0 0 1 1 8.548V7.452a.5.5 0 0 1 .45-.497l1.699-.17c.12-.484.312-.94.562-1.356l-.816-1.321a.5.5 0 0 1 .087-.67l.774-.774a.5.5 0 0 1 .67-.087l1.321.816c.416-.25.872-.442 1.356-.562l.17-1.699ZM8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"
          clipRule="evenodd"
        />
      </svg>
    );

    return (
      <TabList value={value} onChange={setValue} size={args.size}>
        <Tab value="home" label="Home" icon={HomeIcon} />
        <Tab value="settings" label="Settings" icon={CogIcon} />
      </TabList>
    );
  },
};

export const IconOnly: Story = {
  args: {
    size: 'md',
  },
  render: args => {
    const [value, setValue] = useState('desktop');

    const DesktopIcon = (
      <svg viewBox="0 0 16 16" fill="currentColor" width="100%" height="100%">
        <path d="M2.5 3A1.5 1.5 0 0 0 1 4.5v5A1.5 1.5 0 0 0 2.5 11h4.75v1.5H5a.75.75 0 0 0 0 1.5h6a.75.75 0 0 0 0-1.5H8.75V11h4.75A1.5 1.5 0 0 0 15 9.5v-5A1.5 1.5 0 0 0 13.5 3h-11Zm0 1.5h11v5h-11v-5Z" />
      </svg>
    );

    const PhoneIcon = (
      <svg viewBox="0 0 16 16" fill="currentColor" width="100%" height="100%">
        <path d="M5 1.5A1.5 1.5 0 0 0 3.5 3v10A1.5 1.5 0 0 0 5 14.5h6a1.5 1.5 0 0 0 1.5-1.5V3A1.5 1.5 0 0 0 11 1.5H5Zm0 1.5h6v10H5V3Zm2.25 8.5a.75.75 0 0 1 .75-.75h.01a.75.75 0 0 1 0 1.5H8a.75.75 0 0 1-.75-.75Z" />
      </svg>
    );

    const ThemeIcon = (
      <svg viewBox="0 0 16 16" fill="currentColor" width="100%" height="100%">
        <path d="M8 1.5a6.5 6.5 0 0 0 0 13h.25a1.75 1.75 0 0 0 1.2-3.02.35.35 0 0 1 .23-.6h.97A3.85 3.85 0 0 0 14.5 7.03 5.53 5.53 0 0 0 8.97 1.5H8Zm-3 5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm2-1.75a1 1 0 1 1 2 0 1 1 0 0 1-2 0ZM4.5 9a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm6-1.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
      </svg>
    );

    return (
      <TabList value={value} onChange={setValue} size={args.size}>
        <Tab
          value="desktop"
          label="Desktop preview"
          icon={DesktopIcon}
          isLabelHidden
        />
        <Tab
          value="phone"
          label="Phone preview"
          icon={PhoneIcon}
          isLabelHidden
        />
        <Tab value="theme" label="Theme" icon={ThemeIcon} isLabelHidden />
      </TabList>
    );
  },
};

/**
 * Demonstrates a common page header pattern: large tab list items on the left
 * with action buttons on the right, separated by a full-width divider underneath.
 */
export const WithActions: Story = {
  render: () => {
    const [value, setValue] = useState('all');
    return (
      <TabList value={value} onChange={setValue} size="lg" hasDivider>
        <Tab value="all" label="All items" />
        <Tab value="active" label="Active" />
        <Tab value="archived" label="Archived" />
        <div
          style={{
            marginInlineStart: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
          }}>
          <Button
            label="Filter"
            variant="ghost"
            size="lg"
            icon={<FunnelIcon />}
            isIconOnly
          />
          <Button
            label="New item"
            variant="primary"
            size="lg"
            icon={<PlusIcon />}
          />
        </div>
      </TabList>
    );
  },
};

export const DividerGap: Story = {
  name: 'Divider Gap (sm / md / lg)',
  render: () => {
    const [value, setValue] = useState('overview');
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: '32px'}}>
        {(['sm', 'md', 'lg'] as const).map(size => (
          <div
            key={size}
            style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
            <span
              style={{
                font: '600 12px system-ui',
                color: 'var(--color-text-secondary)',
              }}>
              size=&quot;{size}&quot; · hasDivider · matched Button size
            </span>
            <TabList
              value={value}
              onChange={setValue}
              size={size}
              hasDivider
              aria-label={`Tabs (${size})`}>
              <Tab value="overview" label="Overview" />
              <Tab value="activity" label="Activity" />
              <Tab value="settings" label="Settings" />
              <div
                style={{
                  marginInlineStart: 'auto',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                }}>
                <Button
                  label="Filter"
                  variant="ghost"
                  size={size}
                  icon={<FunnelIcon />}
                  isIconOnly
                />
                <Button
                  label="New item"
                  variant="primary"
                  size={size}
                  icon={<PlusIcon />}
                />
              </div>
            </TabList>
          </div>
        ))}
      </div>
    );
  },
};

export const FillLayout: Story = {
  render: () => {
    const [value, setValue] = useState('home');
    return (
      <div style={{width: '500px'}}>
        <TabList value={value} onChange={setValue} layout="fill" hasDivider>
          <Tab value="home" label="Home" />
          <Tab value="projects" label="Projects" />
          <Tab value="settings" label="Settings" />
        </TabList>
      </div>
    );
  },
};

/**
 * A strip narrower than its tabs scrolls. Every tab stays a tab — nothing is
 * hidden behind a menu — and the edges fade to show there is more. Pointers
 * that can hover also get arrow affordances; keyboard users reach every tab
 * with the arrow keys, which scrolls the focused tab into view.
 */
export const Overflow: Story = {
  render: () => {
    const [value, setValue] = useState('overview');
    return (
      <div style={{maxWidth: '400px', border: '1px dashed #ccc'}}>
        <TabList value={value} onChange={setValue}>
          <Tab value="overview" label="Overview" />
          <Tab value="activity" label="Activity" />
          <Tab value="members" label="Members" />
          <Tab value="settings" label="Settings" />
          <Tab value="integrations" label="Integrations" />
          <Tab value="billing" label="Billing & Plans" />
          <Tab value="security" label="Security" />
          <Tab value="notifications" label="Notifications" />
          <Tab value="api" label="API Keys" />
        </TabList>
      </div>
    );
  },
};

/**
 * Overflow with divider — typical page header in a narrow viewport. The
 * selected indicator still sits on the rail while the strip scrolls.
 */
export const OverflowWithDivider: Story = {
  render: () => {
    const [value, setValue] = useState('dashboard');
    return (
      <div style={{maxWidth: '350px'}}>
        <TabList value={value} onChange={setValue} hasDivider size="lg">
          <Tab value="dashboard" label="Dashboard" />
          <Tab value="analytics" label="Analytics" />
          <Tab value="reports" label="Reports" />
          <Tab value="customers" label="Customers" />
          <Tab value="products" label="Products" />
          <Tab value="orders" label="Orders" />
        </TabList>
      </div>
    );
  },
};

/**
 * A tab selected while it is out of view is scrolled back in — on mount and
 * whenever the host changes `value` itself.
 */
export const OverflowSelectedOffscreen: Story = {
  render: () => {
    const [value, setValue] = useState('api');
    return (
      <div
        style={{display: 'grid', gap: '8px', maxWidth: '400px', minWidth: 0}}>
        <div style={{border: '1px dashed #ccc', minWidth: 0}}>
          <TabList value={value} onChange={setValue}>
            <Tab value="overview" label="Overview" />
            <Tab value="activity" label="Activity" />
            <Tab value="members" label="Members" />
            <Tab value="settings" label="Settings" />
            <Tab value="integrations" label="Integrations" />
            <Tab value="billing" label="Billing & Plans" />
            <Tab value="security" label="Security" />
            <Tab value="notifications" label="Notifications" />
            <Tab value="api" label="API Keys" />
          </TabList>
        </div>
        <div style={{display: 'flex', gap: '4px'}}>
          <Button
            label="Select first"
            variant="secondary"
            size="sm"
            onClick={() => setValue('overview')}
          />
          <Button
            label="Select last"
            variant="secondary"
            size="sm"
            onClick={() => setValue('api')}
          />
        </div>
      </div>
    );
  },
};

/**
 * `overflow="visible"` opts out: the tabs keep their intrinsic widths and spill
 * out of the strip, for a host that handles overflow itself.
 */
export const OverflowVisible: Story = {
  render: () => {
    const [value, setValue] = useState('overview');
    return (
      <div style={{maxWidth: '400px', border: '1px dashed #ccc'}}>
        <TabList value={value} onChange={setValue} overflow="visible">
          <Tab value="overview" label="Overview" />
          <Tab value="activity" label="Activity" />
          <Tab value="members" label="Members" />
          <Tab value="settings" label="Settings" />
          <Tab value="integrations" label="Integrations" />
          <Tab value="billing" label="Billing & Plans" />
          <Tab value="security" label="Security" />
          <Tab value="notifications" label="Notifications" />
          <Tab value="api" label="API Keys" />
        </TabList>
      </div>
    );
  },
};

/**
 * `role="tablist"` asks for the WAI-ARIA tabs pattern: `role="tablist"` /
 * `role="tab"`, `aria-selected`, and each tab pointing at the panel it
 * controls. A screen reader announces "tab 2 of 3, selected" and can move to
 * the panel it opens. Without it the strip stays a `<nav>` landmark marking
 * the current tab with `aria-current`.
 */
export const TabsPattern: Story = {
  render: () => {
    const [value, setValue] = useState('overview');
    const panels = {
      overview: 'Everything at a glance.',
      activity: 'What happened recently.',
      members: 'Who has access.',
    };
    return (
      <div style={{display: 'grid', gap: '12px', maxWidth: '400px'}}>
        <TabList
          value={value}
          onChange={setValue}
          role="tablist"
          aria-label="Project views"
          hasDivider>
          <Tab
            value="overview"
            label="Overview"
            id="tab-overview"
            panelId="panel-overview"
          />
          <Tab
            value="activity"
            label="Activity"
            id="tab-activity"
            panelId="panel-activity"
          />
          <Tab
            value="members"
            label="Members"
            id="tab-members"
            panelId="panel-members"
          />
        </TabList>
        {Object.entries(panels).map(([key, text]) => (
          <div
            key={key}
            id={`panel-${key}`}
            role="tabpanel"
            aria-labelledby={`tab-${key}`}
            tabIndex={0}
            hidden={key !== value}>
            {text}
          </div>
        ))}
      </div>
    );
  },
};

/**
 * A tab's help text: a Tooltip anchored on the Tab through its ref, so it
 * describes the tab itself. Each Tooltip renders after the TabList, because the
 * strip holds only tabs. The tab stays one button; the info glyph is decorative.
 */
export const DescribedTabs: Story = {
  name: 'Tab With Help Text',
  render: () => {
    const [value, setValue] = useState('general');
    const generalRef = useRef<HTMLButtonElement>(null);
    const membersRef = useRef<HTMLButtonElement>(null);
    const panels = {
      general: 'Workspace name, language, and time zone.',
      members: 'People with access to this workspace.',
      advanced: 'Export, archive, and delete.',
    };
    return (
      <div style={{display: 'grid', gap: '12px', maxWidth: '420px'}}>
        <TabList
          value={value}
          onChange={setValue}
          role="tablist"
          aria-label="Settings">
          <Tab
            ref={generalRef}
            value="general"
            label="General"
            panelId="panel-help-general"
            endContent={<Icon icon="info" size="sm" />}
          />
          <Tab
            ref={membersRef}
            value="members"
            label="Members"
            panelId="panel-help-members"
            endContent={<Icon icon="info" size="sm" />}
          />
          <Tab
            value="advanced"
            label="Advanced"
            panelId="panel-help-advanced"
          />
        </TabList>
        <Tooltip
          content="Name, language, and time zone for this workspace."
          anchorRef={generalRef}
        />
        <Tooltip
          content="Who can open this workspace, and what they can change."
          anchorRef={membersRef}
        />
        {Object.entries(panels).map(([key, text]) => (
          <div
            key={key}
            id={`panel-help-${key}`}
            role="tabpanel"
            tabIndex={0}
            hidden={key !== value}>
            {text}
          </div>
        ))}
      </div>
    );
  },
};

/**
 * An editor-style strip that runs the selected indicator edge to edge. A
 * nested Theme restyles the `tab-indicator` target, so only this strip
 * changes; it takes the outer color mode. `insetInline` is not a guaranteed
 * property of that target, so the override is best effort across releases.
 */
const fullWidthIndicatorTheme = defineTheme({
  name: 'full-width-tab-indicator',
  extends: neutralTheme,
  components: {
    'tab-indicator': {
      base: {insetInline: '0'},
    },
  },
});

export const FullWidthIndicator: Story = {
  name: 'Full-Width Indicator (Nested Theme)',
  render: () => {
    const [value, setValue] = useState('app');
    const {mode} = useTheme();
    return (
      <VStack gap={4}>
        <Theme theme={fullWidthIndicatorTheme} mode={mode}>
          <TabList
            value={value}
            onChange={setValue}
            aria-label="Open files"
            size="sm"
            hasDivider>
            <Tab value="app" label="App.tsx" />
            <Tab value="styles" label="styles.css" />
            <Tab value="readme" label="README.md" />
          </TabList>
        </Theme>
        <TabList
          value={value}
          onChange={setValue}
          aria-label="Default indicator, for comparison"
          size="sm"
          hasDivider>
          <Tab value="app" label="App.tsx" />
          <Tab value="styles" label="styles.css" />
          <Tab value="readme" label="README.md" />
        </TabList>
      </VStack>
    );
  },
};

export const PressedState: Story = {
  name: 'Pressed state',
  parameters: {
    docs: {
      description: {
        story:
          "Press and hold an enabled tab to paint the system's `--color-overlay-pressed` layer on its surface. The disabled tab remains visually unchanged and cannot change selection.",
      },
    },
  },
  render: () => {
    const [value, setValue] = useState('home');
    return (
      <TabList value={value} onChange={setValue}>
        <Tab value="home" label="Home" />
        <Tab value="projects" label="Projects — press and hold" />
        <Tab value="settings" label="Settings" />
        <Tab
          value="unavailable"
          label="Unavailable — no pressed state"
          aria-disabled="true"
        />
      </TabList>
    );
  },
};

const wrappedLabelStyles = stylex.create({
  tab: {
    whiteSpace: 'normal',
    flexShrink: 1,
    height: 'auto',
  },
});

export const WrappedLabel: Story = {
  name: 'Wrapped label',
  parameters: {
    docs: {
      description: {
        story:
          'A Tab whose `xstyle` lets its label wrap. On a phone the long labels take two or three lines. The label stays centered in its tab, selected or not, so selection does not move it.',
      },
    },
  },
  render: () => {
    const [value, setValue] = useState('overview');
    return (
      <TabList value={value} onChange={setValue}>
        <Tab
          value="overview"
          label="Overview"
          xstyle={wrappedLabelStyles.tab}
        />
        <Tab
          value="eligibility"
          label="Eligibility and registration requirements"
          xstyle={wrappedLabelStyles.tab}
        />
        <Tab
          value="documents"
          label="Supporting documents to upload"
          xstyle={wrappedLabelStyles.tab}
        />
        <Tab
          value="contacts"
          label="Emergency contact information"
          xstyle={wrappedLabelStyles.tab}
        />
        <Tab
          value="review"
          label="Review and submit your application"
          xstyle={wrappedLabelStyles.tab}
        />
      </TabList>
    );
  },
};

export const LinkTabs: Story = {
  name: 'Link tabs',
  parameters: {
    docs: {
      description: {
        story:
          'Tabs that navigate render as links when given `href`. The label sits centered in the width its selected (semibold) weight reserves, as in a button tab.',
      },
    },
  },
  render: () => {
    const [value, setValue] = useState('overview');
    return (
      <TabList value={value} onChange={setValue}>
        <Tab value="overview" label="Overview" href="#overview" />
        <Tab value="activity" label="Activity" href="#activity" />
        <Tab value="settings" label="Settings" href="#settings" />
      </TabList>
    );
  },
};
