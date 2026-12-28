// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useEffect, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {AppShell} from '@astryxdesign/core/AppShell';
import {
  SideNav,
  SideNavCollapseButton,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {NavIcon} from '@astryxdesign/core/NavIcon';
import {NavHeadingMenu, NavHeadingMenuItem} from '@astryxdesign/core/NavMenu';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Stack';
import {
  HomeIcon,
  FolderIcon,
  Cog6ToothIcon,
  ChartBarIcon,
  UserGroupIcon,
  BellIcon,
  QuestionMarkCircleIcon,
  DocumentTextIcon,
  CubeIcon,
  PlusIcon,
} from '@heroicons/react/24/outline';
import {
  HomeIcon as HomeIconSolid,
  FolderIcon as FolderIconSolid,
} from '@heroicons/react/24/solid';

const meta: Meta<typeof SideNav> = {
  title: 'Core/SideNav',
  component: SideNav,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  decorators: [
    Story => (
      <div style={{height: 480}}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof SideNav>;

// =============================================================================
// Basic
// =============================================================================

export const Default: Story = {
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
          headingHref="/"
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
          href="/dashboard"
        />
        <SideNavItem
          label="Projects"
          icon={FolderIcon}
          selectedIcon={FolderIconSolid}
          href="/projects"
          endContent={<Badge label="3" />}
        />
        <SideNavItem label="Analytics" icon={ChartBarIcon} href="/analytics" />
        <SideNavItem label="Team" icon={UserGroupIcon} href="/team" />
      </SideNavSection>
      <SideNavSection title="Documents">
        <SideNavItem
          label="All Documents"
          icon={DocumentTextIcon}
          href="/documents"
        />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Title Without Icon
// =============================================================================

export const TitleWithoutIcon: Story = {
  name: 'Title Without Icon',
  render: () => (
    <SideNav header={<SideNavHeading heading="My App" headingHref="/" />}>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
          href="/dashboard"
        />
        <SideNavItem
          label="Projects"
          icon={FolderIcon}
          selectedIcon={FolderIconSolid}
          href="/projects"
        />
        <SideNavItem label="Analytics" icon={ChartBarIcon} href="/analytics" />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// With Header Menu
// =============================================================================

/**
 * A header whose menu holds NavHeadingMenu items. A press that slides across
 * them acts on the item it lifts on, as every menu does.
 */
export const WithHeaderMenuItems: Story = {
  name: 'Header with Menu Items',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="Product Name"
          subheading="Business Account"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="Personal Account" onClick={() => {}} />
              <NavHeadingMenuItem label="Acme Corp" onClick={() => {}} />
              <NavHeadingMenuItem label="Sign out" onClick={() => {}} />
            </NavHeadingMenu>
          }
        />
      }>
      <SideNavSection title="Navigation">
        <SideNavItem label="Dashboard" icon={HomeIcon} isSelected />
      </SideNavSection>
    </SideNav>
  ),
};

export const WithHeaderMenu: Story = {
  name: 'Header with Menu',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="Product Name"
          subheading="Business Account"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="Personal Account" href="#" />
              <NavHeadingMenuItem label="Acme Corp" href="#" />
              <NavHeadingMenuItem label="Add account" href="#" />
              <NavHeadingMenuItem label="Sign out" href="#" />
            </NavHeadingMenu>
          }
        />
      }>
      <SideNavSection title="Navigation">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
        <SideNavItem label="Settings" icon={Cog6ToothIcon} />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Suite Header
// =============================================================================

function SuiteHeaderNav() {
  return (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          superheading="Suite Name"
          superheadingHref="/suite"
          heading="Product Name"
          headingHref="/product"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="Analytics" href="#" />
              <NavHeadingMenuItem label="Commerce" href="#" />
              <NavHeadingMenuItem label="Team Hub" href="#" />
            </NavHeadingMenu>
          }
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
        <SideNavItem label="Projects" icon={FolderIcon} />
      </SideNavSection>
    </SideNav>
  );
}

export const SuiteHeader: Story = {
  name: 'Suite with Independent Links',
  render: () => <SuiteHeaderNav />,
};

/**
 * The same heading as AppShell's side navigation. On a phone, AppShell shows
 * it in the top bar and in the navigation drawer.
 */
export const SuiteHeaderInAppShell: Story = {
  name: 'Suite with Independent Links in AppShell',
  parameters: {layout: 'fullscreen'},
  render: () => (
    <AppShell sideNav={<SuiteHeaderNav />}>
      <Text>Content</Text>
    </AppShell>
  ),
};

// =============================================================================
// Nested Items
// =============================================================================

export const NestedItems: Story = {
  name: 'Nested Items',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
        <SideNavItem label="Settings" icon={Cog6ToothIcon}>
          <SideNavItem label="General" href="/settings/general" />
          <SideNavItem label="Security" href="/settings/security" />
          <SideNavItem label="Notifications" href="/settings/notifications" />
        </SideNavItem>
      </SideNavSection>
    </SideNav>
  ),
};

/**
 * Long nested labels with end content, in an AppShell. On a phone the
 * SideNav opens as a drawer; on a wider screen it is an expanded rail that
 * collapses to icons with flyouts. Each nested row spans the nav's width,
 * truncates its label and keeps its end content inside the nav.
 */
export const NestedLongLabels: Story = {
  name: 'Nested Long Labels',
  render: () => (
    <AppShell
      sideNav={
        <SideNav
          collapsible
          header={
            <SideNavHeading
              icon={
                <NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />
              }
              heading="My App"
            />
          }>
          <SideNavSection title="Main">
            <SideNavItem label="Dashboard" icon={HomeIcon} href="/dashboard" />
            <SideNavItem label="Projects" icon={FolderIcon}>
              <SideNavItem
                label="Quarterly planning for the platform reliability program"
                href="/projects/planning"
                endContent={<Badge label={12} />}
              />
              <SideNavItem label="Infrastructure migrations and rollouts">
                <SideNavItem
                  label="Regional database failover rehearsal schedule"
                  href="/projects/migrations/failover"
                  endContent={<Badge label="New" />}
                />
              </SideNavItem>
            </SideNavItem>
          </SideNavSection>
        </SideNav>
      }>
      <Text>Content</Text>
    </AppShell>
  ),
};

// =============================================================================
// With Footer
// =============================================================================

export const WithFooter: Story = {
  name: 'With Footer Icons',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
        />
      }
      footerIcons={
        <>
          <Button
            label="Help"
            icon={<Icon icon={QuestionMarkCircleIcon} size="md" />}
            variant="ghost"
            size="sm"
            isIconOnly
          />
          <Button
            label="Notifications"
            icon={<Icon icon={BellIcon} size="md" />}
            variant="ghost"
            size="sm"
            isIconOnly
          />
        </>
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
        <SideNavItem label="Projects" icon={FolderIcon} />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Disabled Item
// =============================================================================

export const DisabledItem: Story = {
  name: 'Disabled Items',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
        <SideNavItem label="Projects" icon={FolderIcon} />
        <SideNavItem
          label="Analytics (Coming Soon)"
          icon={ChartBarIcon}
          isDisabled
        />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Disabled Parents
// =============================================================================

/**
 * A disabled item disables only its own link or action. Its children stay
 * reachable: the expand control still takes a click, Enter and Space.
 */
export const DisabledParents: Story = {
  name: 'Disabled Parents',
  render: () => (
    <SideNav aria-label="Main">
      <SideNavSection title="Main">
        <SideNavItem
          label="Reports"
          icon={ChartBarIcon}
          href="#reports"
          collapsible
          isDisabled>
          <SideNavItem label="Weekly" href="#weekly" />
          <SideNavItem label="Archived" href="#archived" isDisabled />
        </SideNavItem>
        <SideNavItem label="Projects" icon={FolderIcon} collapsible isDisabled>
          <SideNavItem label="Website" href="#website" />
          <SideNavItem label="Mobile app" href="#mobile" />
        </SideNavItem>
      </SideNavSection>
    </SideNav>
  ),
};

/** The same disabled parents in a collapsed rail: each opens its flyout. */
export const DisabledParentsCollapsed: Story = {
  name: 'Disabled Parents (Collapsed Rail)',
  render: () => (
    <SideNav
      aria-label="Main"
      collapsible={{isCollapsed: true, hasButton: false}}>
      <SideNavSection title="Main">
        <SideNavItem
          label="Reports"
          icon={ChartBarIcon}
          href="#reports"
          isDisabled>
          <SideNavItem label="Weekly" href="#weekly" />
        </SideNavItem>
        <SideNavItem label="Projects" icon={FolderIcon} isDisabled>
          <SideNavItem label="Website" href="#website" />
        </SideNavItem>
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Hidden Section Header
// =============================================================================

export const HiddenSectionHeader: Story = {
  name: 'Hidden Section Header',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
        />
      }>
      <SideNavSection title="Main navigation" isHeaderHidden>
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
        <SideNavItem label="Projects" icon={FolderIcon} />
        <SideNavItem label="Analytics" icon={ChartBarIcon} />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// End Content
// =============================================================================

export const EndContent: Story = {
  name: 'End Content (Badges)',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
          headingHref="/"
        />
      }>
      <SideNavSection title="Navigation" isHeaderHidden>
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
          href="/dashboard"
        />
        <SideNavItem
          label="Projects"
          icon={FolderIcon}
          href="/projects"
          endContent={<Badge label={12} />}
        />
        <SideNavItem
          label="Analytics"
          icon={ChartBarIcon}
          href="/analytics"
          endContent={<Badge label="New" />}
        />
        <SideNavItem
          label="Team"
          icon={UserGroupIcon}
          href="/team"
          endContent={
            <Text type="supporting" color="secondary">
              8 members
            </Text>
          }
        />
        <SideNavItem
          label="Notifications"
          icon={BellIcon}
          href="/notifications"
          endContent={<Badge label={5} />}
        />
        <SideNavItem
          label="Documents"
          icon={DocumentTextIcon}
          href="/documents"
          endContent={
            <Text type="supporting" color="secondary">
              ⌘D
            </Text>
          }
        />
        <SideNavItem
          label="Settings"
          icon={Cog6ToothIcon}
          href="/settings"
          endContent={
            <Text type="supporting" color="secondary">
              3 pending
            </Text>
          }
        />
        <SideNavItem
          label="A very long navigation label that should truncate with ellipsis"
          icon={DocumentTextIcon}
          href="/long"
          endContent={<Badge label={99} />}
        />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Row Actions
// =============================================================================

export const RowActions: Story = {
  name: 'Row Actions (Sibling Controls)',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
          headingHref="/"
        />
      }>
      <SideNavSection title="Projects" isHeaderHidden>
        <SideNavItem
          label="Project Alpha"
          icon={FolderIcon}
          selectedIcon={FolderIconSolid}
          isSelected
          href="/projects/alpha"
          collapsible
          actions={
            <MoreMenu
              label="Project Alpha actions"
              items={[
                {label: 'New session', onClick: () => {}},
                {label: 'Rename project', onClick: () => {}},
                {label: 'Archive project', onClick: () => {}},
              ]}
            />
          }>
          <SideNavItem label="Session 1" href="/projects/alpha/sessions/1" />
          <SideNavItem label="Session 2" href="/projects/alpha/sessions/2" />
        </SideNavItem>
        <SideNavItem
          label="Project Beta"
          icon={FolderIcon}
          href="/projects/beta"
          collapsible={{defaultIsCollapsed: true}}
          actions={
            <MoreMenu
              label="Project Beta actions"
              items={[
                {label: 'New session', onClick: () => {}},
                {label: 'Rename project', onClick: () => {}},
              ]}
            />
          }>
          <SideNavItem label="Session 1" href="/projects/beta/sessions/1" />
        </SideNavItem>
        <SideNavItem
          label="Notes"
          icon={DocumentTextIcon}
          href="/notes"
          endContent={<Badge label={4} />}
          actions={
            <Button
              label="New note"
              icon={<Icon icon={PlusIcon} size="sm" color="secondary" />}
              variant="ghost"
              isIconOnly
            />
          }
        />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Header End Content
// =============================================================================

export const HeaderEndContent: Story = {
  name: 'Header End Content',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
          headingHref="/"
          headerEndContent={<Badge label="3" variant="error" />}
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
        <SideNavItem label="Projects" icon={FolderIcon} />
      </SideNavSection>
    </SideNav>
  ),
};

export const HeaderEndContentAction: Story = {
  name: 'Header End Content: Action Beside A Heading Link',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
          headingHref="/"
          headerEndContent={<Button label="Create" variant="ghost" size="sm" />}
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem label="Dashboard" icon={HomeIcon} isSelected />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Header End Content + Menu
// =============================================================================

export const HeaderEndContentWithMenu: Story = {
  name: 'Header End Content + Menu',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="Product Name"
          subheading="Business Account"
          headerEndContent={<Badge label="New" variant="info" />}
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="Switch Account" href="#" />
              <NavHeadingMenuItem label="Sign Out" href="#" />
            </NavHeadingMenu>
          }
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
        />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Collapsible Items
// =============================================================================

export const CollapsibleItems: Story = {
  name: 'Collapsible Items',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
        />
      }>
      <SideNavSection title="Collapsible (no href)">
        <SideNavItem label="Settings" icon={Cog6ToothIcon} collapsible>
          <SideNavItem label="General" href="/settings/general" />
          <SideNavItem label="Security" href="/settings/security" />
          <SideNavItem label="Notifications" href="/settings/notifications" />
        </SideNavItem>
        <SideNavItem
          label="Documents"
          icon={DocumentTextIcon}
          collapsible={{defaultIsCollapsed: true}}>
          <SideNavItem label="Drafts" href="/documents/drafts" />
          <SideNavItem label="Published" href="/documents/published" />
        </SideNavItem>
      </SideNavSection>
      <SideNavSection title="Collapsible + href">
        <SideNavItem
          label="Settings"
          icon={Cog6ToothIcon}
          href="/settings"
          collapsible>
          <SideNavItem label="General" href="/settings/general" />
          <SideNavItem label="Security" href="/settings/security" />
          <SideNavItem label="Notifications" href="/settings/notifications" />
        </SideNavItem>
        <SideNavItem
          label="Documents"
          icon={DocumentTextIcon}
          href="/documents"
          collapsible={{defaultIsCollapsed: true}}>
          <SideNavItem label="Drafts" href="/documents/drafts" />
          <SideNavItem label="Published" href="/documents/published" />
        </SideNavItem>
      </SideNavSection>
      <SideNavSection title="Collapsible + onClick">
        <SideNavItem
          label="Settings"
          icon={Cog6ToothIcon}
          onClick={() => alert('Settings clicked')}
          collapsible>
          <SideNavItem label="General" href="/settings/general" />
          <SideNavItem label="Security" href="/settings/security" />
          <SideNavItem label="Notifications" href="/settings/notifications" />
        </SideNavItem>
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Collapsible turned off
// =============================================================================

/**
 * An app turns `collapsible` off for a group that was collapsed. The group then
 * shows its children: `collapsible={false}` always shows them.
 */
function CollapsibleTurnedOffDemo() {
  const [isCollapsible, setIsCollapsible] = useState(true);
  return (
    <VStack gap={3}>
      <Button
        label={isCollapsible ? 'Turn collapsible off' : 'Turn collapsible on'}
        onClick={() => setIsCollapsible(current => !current)}
      />
      <SideNav
        header={
          <SideNavHeading
            icon={
              <NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />
            }
            heading="My App"
          />
        }>
        <SideNavSection title="Projects">
          <SideNavItem
            label="Documents"
            icon={DocumentTextIcon}
            collapsible={isCollapsible ? {defaultIsCollapsed: true} : false}>
            <SideNavItem label="Drafts" href="/documents/drafts" />
            <SideNavItem label="Published" href="/documents/published" />
          </SideNavItem>
        </SideNavSection>
      </SideNav>
    </VStack>
  );
}

export const CollapsibleTurnedOff: Story = {
  name: 'Collapsible Turned Off',
  render: () => <CollapsibleTurnedOffDemo />,
};

// =============================================================================
// Collapsible Sidebar
// =============================================================================

export const CollapsibleSidebar: Story = {
  name: 'Collapsible Sidebar',
  render: () => (
    <SideNav
      collapsible
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
          headingHref="/"
        />
      }
      footerIcons={
        <>
          <Button
            label="Help"
            icon={<Icon icon={QuestionMarkCircleIcon} size="md" />}
            variant="ghost"
            size="sm"
            isIconOnly
          />
          <Button
            label="Notifications"
            icon={<Icon icon={BellIcon} size="md" />}
            variant="ghost"
            size="sm"
            isIconOnly
          />
        </>
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
          href="/dashboard"
        />
        <SideNavItem
          label="Projects"
          icon={FolderIcon}
          selectedIcon={FolderIconSolid}
          href="/projects"
          endContent={<Badge label="3" />}
        />
        <SideNavItem label="Analytics" icon={ChartBarIcon} href="/analytics" />
        <SideNavItem label="Team" icon={UserGroupIcon} href="/team" />
      </SideNavSection>
      <SideNavSection title="Settings">
        <SideNavItem label="Settings" icon={Cog6ToothIcon} collapsible>
          <SideNavItem label="General" href="/settings/general" />
          <SideNavItem label="Security" href="/settings/security" />
          <SideNavItem label="Notifications" href="/settings/notifications" />
        </SideNavItem>
        <SideNavItem
          label="Documents"
          icon={DocumentTextIcon}
          href="/documents"
        />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Resizable in AppShell
// =============================================================================

export const ResizableInAppShell: Story = {
  name: 'Resizable in AppShell',
  parameters: {
    layout: 'fullscreen',
  },
  render: () => (
    <AppShell
      contentPadding={6}
      sideNav={
        <SideNav
          resizable
          header={
            <SideNavHeading
              icon={
                <NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />
              }
              heading="My App"
            />
          }>
          <SideNavSection title="Main">
            <SideNavItem
              label="Dashboard"
              icon={HomeIcon}
              selectedIcon={HomeIconSolid}
              isSelected
            />
            <SideNavItem label="Projects" icon={FolderIcon} />
            <SideNavItem label="Analytics" icon={ChartBarIcon} />
          </SideNavSection>
        </SideNav>
      }>
      <Text type="body">Drag the sidebar edge to resize the navigation.</Text>
    </AppShell>
  ),
  play: async ({canvasElement}) => {
    await document.fonts.ready;
    await new Promise<void>(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );

    const nav = canvasElement.querySelector<HTMLElement>('nav');
    const panel = nav?.closest<HTMLElement>('.astryx-app-shell-sidenav');
    const handle = canvasElement.querySelector<HTMLElement>(
      '[data-testid="astryx-sidenav-resize-handle"]',
    );

    if (!panel || !handle) {
      throw new Error('Resizable AppShell fixture did not render as expected');
    }

    if (panel.scrollWidth !== panel.clientWidth) {
      throw new Error(
        `Resizable SideNav overflowed its AppShell panel: clientWidth ${panel.clientWidth}px, scrollWidth ${panel.scrollWidth}px`,
      );
    }

    handle.focus();
    await new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

    const focusStyle = getComputedStyle(handle);
    const outlineWidth = Number.parseFloat(focusStyle.outlineWidth);
    const outlineOffset = Number.parseFloat(focusStyle.outlineOffset);
    if (
      canvasElement.ownerDocument.activeElement !== handle ||
      !handle.matches(':focus-visible') ||
      focusStyle.outlineStyle === 'none' ||
      !Number.isFinite(outlineWidth) ||
      outlineWidth <= 0 ||
      !Number.isFinite(outlineOffset) ||
      outlineOffset > -outlineWidth
    ) {
      throw new Error(
        `Resize handle focus ring was not visibly inset: ${outlineWidth}px ${focusStyle.outlineStyle}, offset ${outlineOffset}px`,
      );
    }
  },
};

// =============================================================================
// Iconless Items with Nested Children
// =============================================================================

export const IconlessNestedItems: Story = {
  name: 'Iconless Nested Items',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
        />
      }>
      <SideNavSection title="Main">
        <SideNavItem
          label="Dashboard"
          icon={HomeIcon}
          selectedIcon={HomeIconSolid}
          isSelected
          href="/dashboard"
        />
        <SideNavItem label="Settings" icon={Cog6ToothIcon} collapsible>
          <SideNavItem label="General" href="/settings/general" />
          <SideNavItem label="Security" href="/settings/security" />
          <SideNavItem label="Notifications" href="/settings/notifications" />
        </SideNavItem>
        <SideNavItem label="Reports" collapsible>
          <SideNavItem label="Monthly" href="/reports/monthly" />
          <SideNavItem label="Quarterly" href="/reports/quarterly" />
          <SideNavItem label="Annual" href="/reports/annual" />
        </SideNavItem>
        <SideNavItem label="Analytics" icon={ChartBarIcon} href="/analytics" />
      </SideNavSection>
    </SideNav>
  ),
};

// =============================================================================
// Collapse with focus on a row the rail does not render (AR3)
// =============================================================================

/**
 * The app collapses the rail from a keyboard shortcut (`[`), which leaves
 * focus where it was. Focus on "Reports", which has no icon and so is not in
 * the collapsed rail, moves to the collapse toggle, or, with none, to the
 * nearest row still in the rail; focus elsewhere stays put.
 */
function CollapseFocusDemo({hasButton}: {hasButton: boolean}) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === '[') {
        setIsCollapsed(collapsed => !collapsed);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
  return (
    <div style={{display: 'flex', gap: 16, height: 360}}>
      <SideNav
        collapsible={{
          isCollapsed,
          onCollapsedChange: setIsCollapsed,
          hasButton,
        }}>
        <SideNavSection title="Main">
          <SideNavItem label="Dashboard" icon={HomeIcon} href="/dashboard" />
          <SideNavItem label="Reports" href="/reports" />
          <SideNavItem label="Team" icon={UserGroupIcon} href="/team" />
        </SideNavSection>
      </SideNav>
      <Button label="Elsewhere" variant="secondary" />
    </div>
  );
}

export const CollapseFocus: Story = {
  name: 'Collapse Focus',
  render: () => <CollapseFocusDemo hasButton />,
};

export const CollapseFocusWithoutToggle: Story = {
  name: 'Collapse Focus Without Toggle',
  render: () => <CollapseFocusDemo hasButton={false} />,
};

/**
 * Fixture for the RTL audit: a section header with end content, so the
 * title-then-end-content order can be measured in both directions.
 */
export const SectionEndContent: Story = {
  name: 'Section / End content',
  render: () => (
    <SideNav>
      <SideNavSection title="Projects" endContent={<Badge label="12" />}>
        <SideNavItem label="Atlas" icon={FolderIcon} href="/atlas" />
        <SideNavItem label="Beacon" icon={FolderIcon} href="/beacon" />
      </SideNavSection>
    </SideNav>
  ),
};

/**
 * A section header with every part: the title, a subtitle below it, and end
 * content at the inline end.
 */
export const SectionSubtitle: Story = {
  name: 'Section / Subtitle',
  render: () => (
    <SideNav>
      <SideNavSection
        title="Recent"
        subtitle="Last 7 days"
        endContent={<Badge label="3" />}>
        <SideNavItem label="Atlas" icon={FolderIcon} href="/atlas" />
        <SideNavItem label="Beacon" icon={FolderIcon} href="/beacon" />
      </SideNavSection>
    </SideNav>
  ),
};

/**
 * A collapse button outside the nav, at the start of the page content. It
 * holds the same controlled `collapsible` config as the SideNav and takes its
 * own `label`. With no footer row to cascade a size, it is `md`.
 */
function CollapseButtonOutsideDemo() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const collapsible = {isCollapsed, onCollapsedChange: setIsCollapsed};
  return (
    <div style={{display: 'flex', gap: 16, height: 360}}>
      <SideNav collapsible={{...collapsible, hasButton: false}}>
        <SideNavSection title="Main">
          <SideNavItem label="Dashboard" icon={HomeIcon} href="/dashboard" />
          <SideNavItem label="Projects" icon={FolderIcon} href="/projects" />
        </SideNavSection>
      </SideNav>
      <SideNavCollapseButton collapsible={collapsible} label="Toggle sidebar" />
    </div>
  );
}

export const CollapseButtonOutside: Story = {
  name: 'Collapse Button Outside',
  render: () => <CollapseButtonOutsideDemo />,
};

/**
 * A collapsed rail whose heading has a menu: the heading is an icon-only
 * button named by its heading. It opens the menu below the button and shows
 * the heading in a tooltip at the inline end.
 */
export const CollapsedHeaderMenu: Story = {
  name: 'Collapsed Header with Menu',
  render: () => (
    <SideNav
      collapsible={{defaultIsCollapsed: true}}
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="Product Name"
          subheading="Business Account"
          menu={
            <NavHeadingMenu>
              <NavHeadingMenuItem label="Personal Account" onClick={() => {}} />
              <NavHeadingMenuItem label="Acme Corp" onClick={() => {}} />
              <NavHeadingMenuItem label="Sign out" onClick={() => {}} />
            </NavHeadingMenu>
          }
        />
      }>
      <SideNavSection title="Navigation">
        <SideNavItem label="Dashboard" icon={HomeIcon} isSelected />
        <SideNavItem label="Settings" icon={Cog6ToothIcon} />
      </SideNavSection>
    </SideNav>
  ),
};

/**
 * The three row sizes side by side: `sm`, `md` and `lg` change a row's
 * minimum height and its padding.
 */
export const ItemSizes: Story = {
  name: 'Item Sizes',
  render: () => (
    <SideNav
      header={
        <SideNavHeading
          icon={<NavIcon icon={<CubeIcon style={{width: 16, height: 16}} />} />}
          heading="My App"
        />
      }>
      <SideNavSection title="Sizes">
        <SideNavItem
          label="Small row"
          icon={HomeIcon}
          href="/small"
          size="sm"
        />
        <SideNavItem
          label="Medium row"
          icon={FolderIcon}
          href="/medium"
          size="md"
        />
        <SideNavItem
          label="Large row"
          icon={ChartBarIcon}
          href="/large"
          size="lg"
        />
      </SideNavSection>
    </SideNav>
  ),
};

/**
 * Fixture for the hidden-header end content check: a section whose header is
 * hidden holds a button in `endContent`, between two rows. Tab must move from
 * Alpha to Beacon without stopping on the clipped button.
 */
export const HiddenHeaderEndContentAction: Story = {
  name: 'Section / Hidden header with an end content action',
  render: () => (
    <SideNav>
      <SideNavSection title="Main">
        <SideNavItem label="Alpha" icon={FolderIcon} href="/alpha" />
      </SideNavSection>
      <SideNavSection
        title="Projects"
        isHeaderHidden
        endContent={<Button label="Add project" variant="ghost" size="sm" />}>
        <SideNavItem label="Beacon" icon={FolderIcon} href="/beacon" />
      </SideNavSection>
    </SideNav>
  ),
};

/**
 * The same section in a collapsed rail, where every section header is hidden.
 */
export const CollapsedRailEndContentAction: Story = {
  name: 'Section / Collapsed rail with an end content action',
  render: () => (
    <SideNav collapsible={{defaultIsCollapsed: true, hasButton: false}}>
      <SideNavSection title="Main">
        <SideNavItem label="Alpha" icon={FolderIcon} href="/alpha" />
      </SideNavSection>
      <SideNavSection
        title="Projects"
        endContent={<Button label="Add project" variant="ghost" size="sm" />}>
        <SideNavItem label="Beacon" icon={FolderIcon} href="/beacon" />
      </SideNavSection>
    </SideNav>
  ),
};

/**
 * Selected rows: one with an icon and an `endContent` Badge, one whose long
 * label truncates, one that is also disabled, and one in a collapsed rail.
 * Under forced colors each selected row paints `Highlight` and its label
 * `HighlightText`. Each rail has its own name, so the page's navigation
 * landmarks differ.
 */
export const SelectedRows: Story = {
  render: () => (
    <div style={{display: 'flex', gap: 24, alignItems: 'flex-start'}}>
      <div data-testid="selected-end-content" style={{width: 240}}>
        <SideNav aria-label="With a Badge">
          <SideNavSection title="Main">
            <SideNavItem
              label="Reports"
              icon={ChartBarIcon}
              href="/reports"
              isSelected
              endContent={<Badge label={12} variant="info" />}
            />
            <SideNavItem
              label="Settings"
              icon={Cog6ToothIcon}
              href="/settings"
            />
          </SideNavSection>
        </SideNav>
      </div>
      <div data-testid="selected-truncated">
        <SideNav aria-label="Truncated">
          <SideNavSection title="Main">
            <SideNavItem
              label="Quarterly revenue reports by region and product line"
              href="/quarterly"
              isSelected
            />
          </SideNavSection>
        </SideNav>
      </div>
      <div data-testid="selected-disabled" style={{width: 240}}>
        <SideNav aria-label="Disabled">
          <SideNavSection title="Main">
            <SideNavItem
              label="Archive"
              href="/archive"
              isSelected
              isDisabled
            />
          </SideNavSection>
        </SideNav>
      </div>
      <div data-testid="selected-collapsed">
        <SideNav
          aria-label="Collapsed"
          collapsible={{isCollapsed: true, hasButton: false}}>
          <SideNavSection title="Main">
            <SideNavItem
              label="Reports"
              icon={ChartBarIcon}
              href="/reports"
              isSelected
            />
            <SideNavItem
              label="Settings"
              icon={Cog6ToothIcon}
              href="/settings"
            />
          </SideNavSection>
        </SideNav>
      </div>
    </div>
  ),
};
