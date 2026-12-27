// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {withoutProps} from '../examples/stories';
import type {ExampleState} from '../examples/types';
import {Icon} from '../Icon/Icon';
import {TopNavItem} from '../TopNav/TopNavItem';
import {TopNavMegaMenu} from '../TopNav/TopNavMegaMenu';
import {TopNavMegaMenuItem} from '../TopNav/TopNavMegaMenuItem';
import {DrawerPreview} from './internal/DrawerPreview';
import {MobileNav, type MobileNavProps} from './MobileNav';
import {useMobileNavStyles} from './MobileNav.styles';

/** The live trigger and drawer, with the open drawer drawn under them (internal/DrawerPreview). */
function Column({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useMobileNavStyles();
  return <View style={s.sample.column}>{children}</View>;
}

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const s = useMobileNavStyles();
  return <View style={s.sample.row}>{children}</View>;
}

const ITEMS = (
  <>
    <TopNavItem
      label="Dashboard"
      href="https://example.com/dashboard"
      isSelected
    />
    <TopNavItem label="Projects" href="https://example.com/projects" />
    <TopNavItem label="Settings" href="https://example.com/settings" />
  </>
);

const MANY_ITEMS = (
  <>
    {Array.from({length: 24}, (_, index) => (
      <TopNavItem
        key={index}
        label={`Workspace ${index + 1}`}
        href={`https://example.com/workspaces/${index + 1}`}
        isSelected={index === 0}
      />
    ))}
  </>
);
const LONG_ITEMS = (
  <>
    <TopNavItem
      label="Quarterly planning and regional budget reviews for every office"
      href="https://example.com/planning"
      isSelected
    />
    <TopNavItem
      label="https://example.com/a/very/long/unbroken/address/for/the/shared/archive"
      href="https://example.com/archive"
    />
    <TopNavItem label="Settings" href="https://example.com/settings" />
  </>
);
const NON_LATIN_ITEMS = (
  <>
    <TopNavItem label="李小龍" href="https://example.com/zh" isSelected />
    <TopNavItem label="مرحبا بالعالم" href="https://example.com/ar" />
    <TopNavItem label="Mixed 李小龍 · مرحبا" href="https://example.com/mixed" />
  </>
);

/** The default example's live trigger, drawer and still drawing (also the stories' base). */
function renderDrawer(
  props: Partial<MobileNavProps>,
  state: ExampleState<MobileNavProps>,
): React.ReactElement {
  const [isOpen, setOpen] = state.useValue('isOpen', false);
  return (
    <Column>
      <Row>
        <Button
          label="Open navigation"
          icon="menu"
          variant="secondary"
          onClick={() => setOpen(true)}
        />
        <MobileNav {...props} isOpen={isOpen ?? false} onOpenChange={setOpen}>
          {props.children ?? ITEMS}
        </MobileNav>
      </Row>
      <DrawerPreview
        header={props.header}
        side={props.side === 'end' ? 'end' : 'start'}>
        {props.children ?? ITEMS}
      </DrawerPreview>
    </Column>
  );
}

export const examples = defineExamples<MobileNavProps>({
  name: 'MobileNav',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'width is not offered: the presenting Drawer sizes the panel by its own rule (400 dp budget, the window less 56 dp below 640 dp) and takes no width; core’s 320 px default and 85vw cap are not applied.',
    },
    {
      kind: 'missing',
      text: 'side="auto" opens from the window half where MobileNavToggle was last pressed (start when no press is known); another trigger’s position is not read.',
    },
    {
      kind: 'missing',
      text: 'Children are any navigation content; SideNav parts are not shown here.',
    },
    {
      kind: 'missing',
      text: 'Drawer’s gaps apply: the library moves no screen-reader focus into the panel (the system Modal does; not measured).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Navigation drawer',
      description:
        'The close button, the scrim, Android back or a destination closes it.',
      props: {header: 'Navigation', side: 'start', children: ITEMS},
      source: [
        '// DrawerPreview is the doc site’s static drawing of the open drawer; in an app the MobileNav slides it in from its edge.',
        '<>',
        '  <Button',
        '    label="Open navigation"',
        '    icon="menu"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <MobileNav',
        '    header="Navigation"',
        '    side="start"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <TopNavItem',
        '      label="Dashboard"',
        '      href="https://example.com/dashboard"',
        '      isSelected',
        '    />',
        '    <TopNavItem',
        '      label="Projects"',
        '      href="https://example.com/projects"',
        '    />',
        '    <TopNavItem',
        '      label="Settings"',
        '      href="https://example.com/settings"',
        '    />',
        '  </MobileNav>',
        '  <DrawerPreview',
        '    header="Navigation"',
        '    side="start"',
        '  >',
        '    <TopNavItem',
        '      label="Dashboard"',
        '      href="https://example.com/dashboard"',
        '      isSelected',
        '    />',
        '    <TopNavItem',
        '      label="Projects"',
        '      href="https://example.com/projects"',
        '    />',
        '    <TopNavItem',
        '      label="Settings"',
        '      href="https://example.com/settings"',
        '    />',
        '  </DrawerPreview>',
        '</>',
      ].join('\n'),
      render: (props, state) => renderDrawer(props, state),
    },
    {
      id: 'custom-header',
      title: 'Custom header and a mega menu section, from the end edge',
      props: {
        side: 'end',
        header: <Icon icon="check" label="Acme" />,
        children: (
          <>
            {ITEMS}
            <TopNavMegaMenu
              label="Products"
              items={
                <>
                  <TopNavMegaMenuItem
                    title="Analytics"
                    description="Usage metrics"
                    href="https://example.com/analytics"
                  />
                  <TopNavMegaMenuItem
                    title="Automation"
                    description="Workflows"
                    href="https://example.com/automation"
                  />
                </>
              }
            />
          </>
        ),
      },
      source: [
        '// DrawerPreview is the doc site’s static drawing of the open drawer; in an app the MobileNav slides it in from its edge.',
        '<>',
        '  <Button',
        '    label="Menu"',
        '    icon="menu"',
        '    variant="ghost"',
        '    onClick={() => …}',
        '  />',
        '  <MobileNav',
        '    side="end"',
        '    header={<Icon icon="check" label="Acme" />}',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <TopNavItem',
        '      label="Dashboard"',
        '      href="https://example.com/dashboard"',
        '      isSelected',
        '    />',
        '    <TopNavItem',
        '      label="Projects"',
        '      href="https://example.com/projects"',
        '    />',
        '    <TopNavItem',
        '      label="Settings"',
        '      href="https://example.com/settings"',
        '    />',
        '    <TopNavMegaMenu',
        '      label="Products"',
        '      items={',
        '        <>',
        '          <TopNavMegaMenuItem',
        '            title="Analytics"',
        '            description="Usage metrics"',
        '            href="https://example.com/analytics"',
        '          />',
        '          <TopNavMegaMenuItem',
        '            title="Automation"',
        '            description="Workflows"',
        '            href="https://example.com/automation"',
        '          />',
        '        </>',
        '      }',
        '    />',
        '  </MobileNav>',
        '  <DrawerPreview',
        '    header={<Icon icon="check" label="Acme" />}',
        '    side="end"',
        '  >',
        '    <TopNavItem',
        '      label="Dashboard"',
        '      href="https://example.com/dashboard"',
        '      isSelected',
        '    />',
        '    <TopNavItem',
        '      label="Projects"',
        '      href="https://example.com/projects"',
        '    />',
        '    <TopNavItem',
        '      label="Settings"',
        '      href="https://example.com/settings"',
        '    />',
        '    <TopNavMegaMenu',
        '      label="Products"',
        '      items={',
        '        <>',
        '          <TopNavMegaMenuItem',
        '            title="Analytics"',
        '            description="Usage metrics"',
        '            href="https://example.com/analytics"',
        '          />',
        '          <TopNavMegaMenuItem',
        '            title="Automation"',
        '            description="Workflows"',
        '            href="https://example.com/automation"',
        '          />',
        '        </>',
        '      }',
        '    />',
        '  </DrawerPreview>',
        '</>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <Column>
            <Row>
              <Button
                label="Menu"
                icon="menu"
                variant="ghost"
                onClick={() => setOpen(true)}
              />
              <MobileNav
                {...props}
                isOpen={isOpen ?? false}
                onOpenChange={setOpen}>
                {props.children ?? ITEMS}
              </MobileNav>
            </Row>
            <DrawerPreview
              header={props.header}
              side={props.side === 'end' ? 'end' : 'start'}>
              {props.children ?? ITEMS}
            </DrawerPreview>
          </Column>
        );
      },
    },
  ],
  stories: [
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'custom-header-open',
      label: 'Custom header from the end edge, open',
      example: 'custom-header',
      props: {isOpen: true},
    },
    {id: 'from-end', label: 'From the end edge', props: {side: 'end'}},
    {
      id: 'side-auto',
      label: 'Side chosen from the last press',
      props: {side: 'auto'},
    },
    {
      id: 'no-header',
      label: 'No header',
      render: (props, state) =>
        renderDrawer(withoutProps(props, 'header'), state),
    },
    {
      id: 'long-header',
      label: 'Long header',
      props: {
        header: 'Navigation for the regional design and engineering workspace',
      },
    },
    {id: 'many-items', label: '24 destinations', props: {children: MANY_ITEMS}},
    {
      id: 'many-items-open',
      label: '24 destinations, open',
      props: {children: MANY_ITEMS, isOpen: true},
    },
    {
      id: 'long-items',
      label: 'Long destination labels',
      props: {children: LONG_ITEMS},
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic destinations',
      props: {header: '導航 · التنقل', children: NON_LATIN_ITEMS},
    },
    {id: 'empty', label: 'No destinations', props: {children: null}},
    {
      id: 'long-items-end-open',
      label: 'Long labels from the end edge, open',
      props: {children: LONG_ITEMS, side: 'end', isOpen: true},
    },
  ],
});
