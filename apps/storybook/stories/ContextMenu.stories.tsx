// Copyright (c) Meta Platforms, Inc. and affiliates.
import type {Meta, StoryObj} from '@storybook/react';
import {useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuCheckboxItem,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
} from '@astryxdesign/core/ContextMenu';
import {Divider} from '@astryxdesign/core/Divider';
import {
  PencilIcon,
  TrashIcon,
  DocumentDuplicateIcon,
  ArrowDownTrayIcon,
  ShareIcon,
  ScissorsIcon,
  ClipboardIcon,
  ClipboardDocumentIcon,
} from '@heroicons/react/24/outline';
import * as stylex from '@stylexjs/stylex';

const triggerStyles = stylex.create({
  area: {
    padding: '48px',
    borderWidth: '2px',
    borderStyle: 'dashed',
    borderColor: '#d1d5db',
    borderRadius: '8px',
    textAlign: 'center',
    color: '#6b7280',
    userSelect: 'none',
  },
});

const meta: Meta<typeof ContextMenu> = {
  title: 'Core/ContextMenu',
  component: ContextMenu,
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
  },
  argTypes: {
    items: {
      description: 'Menu items (items, dividers, or sections)',
    },
    menuWidth: {
      control: 'text',
      description: 'Custom menu width (number for px or CSS string)',
    },
    size: {
      control: 'select',
      options: ['sm', 'md', 'lg'],
      description: 'Menu item size',
    },
    isDisabled: {
      control: 'boolean',
      description: 'Disable custom context menu',
    },
    presentation: {
      control: 'select',
      options: ['popover', 'bottom-sheet', 'adaptive'],
      description:
        'Cursor popover, BottomSheet, or adaptive compact-touch presentation',
    },
    'data-testid': {
      control: 'text',
      description: 'Test ID for testing frameworks',
    },
  },
};

export default meta;
type Story = StoryObj<typeof ContextMenu>;

export const Default: Story = {
  render: () => (
    <ContextMenu
      items={[
        {label: 'Cut', onClick: () => console.log('Cut')},
        {label: 'Copy', onClick: () => console.log('Copy')},
        {label: 'Paste', onClick: () => console.log('Paste')},
      ]}>
      <div {...stylex.props(triggerStyles.area)}>Right-click this area</div>
    </ContextMenu>
  ),
};

export const PointerPresentation: Story = {
  name: 'Presentation / pointer menu',
  tags: ['visual-theme-matrix'],
  render: () => (
    <ContextMenu
      data-testid="pointer-context-menu"
      label="Document actions"
      items={[
        {label: 'Edit', icon: PencilIcon, onClick: () => {}},
        {
          label: 'Duplicate',
          icon: DocumentDuplicateIcon,
          onClick: () => {},
        },
        {type: 'divider'},
        {
          label: 'Delete',
          icon: TrashIcon,
          variant: 'destructive',
          onClick: () => {},
        },
      ]}>
      <div {...stylex.props(triggerStyles.area)}>
        Right-click for document actions
      </div>
    </ContextMenu>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector(
      '[data-testid="pointer-context-menu"]',
    );
    const box = trigger?.getBoundingClientRect();
    trigger?.dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        clientX: (box?.left ?? 0) + 40,
        clientY: (box?.top ?? 0) + 40,
      }),
    );
  },
};

export const WithIcons: Story = {
  render: () => (
    <ContextMenu
      items={[
        {
          label: 'Cut',
          icon: ScissorsIcon,
          onClick: () => console.log('Cut'),
        },
        {
          label: 'Copy',
          icon: ClipboardDocumentIcon,
          onClick: () => console.log('Copy'),
        },
        {
          label: 'Paste',
          icon: ClipboardIcon,
          onClick: () => console.log('Paste'),
        },
        {type: 'divider'},
        {
          label: 'Delete',
          icon: TrashIcon,
          onClick: () => console.log('Delete'),
        },
      ]}>
      <div {...stylex.props(triggerStyles.area)}>Right-click for actions</div>
    </ContextMenu>
  ),
};

export const DestructiveItem: Story = {
  name: 'Destructive item',
  render: () => (
    <ContextMenu
      items={[
        {label: 'Rename', onClick: () => console.log('Rename')},
        {
          label: 'Duplicate',
          icon: ClipboardDocumentIcon,
          onClick: () => console.log('Duplicate'),
        },
        {type: 'divider'},
        {
          label: 'Delete',
          icon: TrashIcon,
          variant: 'destructive',
          onClick: () => console.log('Delete'),
        },
      ]}>
      <div {...stylex.props(triggerStyles.area)}>Right-click for actions</div>
    </ContextMenu>
  ),
};

export const WithSections: Story = {
  render: () => (
    <ContextMenu
      items={[
        {
          type: 'section',
          title: 'Edit',
          items: [
            {
              label: 'Cut',
              icon: ScissorsIcon,
              onClick: () => console.log('Cut'),
            },
            {
              label: 'Copy',
              icon: ClipboardDocumentIcon,
              onClick: () => console.log('Copy'),
            },
            {
              label: 'Paste',
              icon: ClipboardIcon,
              onClick: () => console.log('Paste'),
            },
          ],
        },
        {
          type: 'section',
          title: 'Share',
          items: [
            {
              label: 'Share',
              icon: ShareIcon,
              onClick: () => console.log('Share'),
            },
            {
              label: 'Download',
              icon: ArrowDownTrayIcon,
              onClick: () => console.log('Download'),
            },
          ],
        },
      ]}>
      <div {...stylex.props(triggerStyles.area)}>
        Right-click for grouped actions
      </div>
    </ContextMenu>
  ),
};

export const WithDividers: Story = {
  render: () => (
    <ContextMenu
      items={[
        {label: 'Edit', onClick: () => console.log('Edit')},
        {label: 'Duplicate', onClick: () => console.log('Duplicate')},
        {type: 'divider'},
        {label: 'Delete', onClick: () => console.log('Delete')},
      ]}>
      <div {...stylex.props(triggerStyles.area)}>Right-click this area</div>
    </ContextMenu>
  ),
};

export const WithDisabledItems: Story = {
  render: () => (
    <ContextMenu
      items={[
        {
          label: 'Edit',
          icon: PencilIcon,
          onClick: () => console.log('Edit'),
        },
        {
          label: 'Duplicate',
          icon: DocumentDuplicateIcon,
          onClick: () => console.log('Duplicate'),
        },
        {label: 'Delete (no permission)', icon: TrashIcon, isDisabled: true},
      ]}>
      <div {...stylex.props(triggerStyles.area)}>Right-click this area</div>
    </ContextMenu>
  ),
};

export const CustomWidth: Story = {
  render: () => (
    <ContextMenu
      menuWidth={280}
      items={[
        {
          label: 'This is a longer option that needs more space',
          onClick: () => console.log('Option 1'),
        },
        {
          label: 'Another long option',
          onClick: () => console.log('Option 2'),
        },
        {label: 'Short', onClick: () => console.log('Option 3')},
      ]}>
      <div {...stylex.props(triggerStyles.area)}>Right-click for wide menu</div>
    </ContextMenu>
  ),
};

export const SmallSize: Story = {
  render: () => (
    <ContextMenu
      size="sm"
      items={[
        {label: 'Cut', onClick: () => console.log('Cut')},
        {label: 'Copy', onClick: () => console.log('Copy')},
        {label: 'Paste', onClick: () => console.log('Paste')},
      ]}>
      <div {...stylex.props(triggerStyles.area)}>
        Right-click for compact menu
      </div>
    </ContextMenu>
  ),
};

export const Disabled: Story = {
  render: () => (
    <ContextMenu
      isDisabled
      items={[
        {label: 'Cut', onClick: () => console.log('Cut')},
        {label: 'Copy', onClick: () => console.log('Copy')},
      ]}>
      <div {...stylex.props(triggerStyles.area)}>
        Right-click shows native menu (disabled)
      </div>
    </ContextMenu>
  ),
};

export const CompoundBasic: Story = {
  render: () => (
    <ContextMenu
      menuContent={
        <>
          <ContextMenuItem
            icon={PencilIcon}
            label="Edit"
            onClick={() => console.log('Edit')}
          />
          <ContextMenuItem
            icon={DocumentDuplicateIcon}
            label="Duplicate"
            onClick={() => console.log('Duplicate')}
          />
          <Divider />
          <ContextMenuItem
            icon={TrashIcon}
            label="Delete"
            onClick={() => console.log('Delete')}
          />
        </>
      }>
      <div {...stylex.props(triggerStyles.area)}>
        Right-click for compound menu
      </div>
    </ContextMenu>
  ),
};

export const CompoundWithDescriptions: Story = {
  render: () => (
    <ContextMenu
      menuWidth={280}
      menuContent={
        <>
          <ContextMenuItem
            icon={PencilIcon}
            label="Edit"
            description="Modify this item"
            onClick={() => console.log('Edit')}
          />
          <ContextMenuItem
            icon={ShareIcon}
            label="Share"
            description="Share with others"
            onClick={() => console.log('Share')}
          />
          <Divider />
          <ContextMenuItem
            icon={TrashIcon}
            label="Delete"
            description="Permanently remove"
            onClick={() => console.log('Delete')}
          />
        </>
      }>
      <div {...stylex.props(triggerStyles.area)}>
        Right-click for detailed menu
      </div>
    </ContextMenu>
  ),
};

export const WithSelectableItems: Story = {
  render: function WithSelectableItemsStory() {
    const [sort, setSort] = useState('name');
    const [showHidden, setShowHidden] = useState(false);
    const [showPreview, setShowPreview] = useState(true);
    return (
      <ContextMenu
        menuWidth={220}
        menuContent={
          <>
            <ContextMenuItem
              icon={PencilIcon}
              label="Rename"
              onClick={() => console.log('Rename')}
            />
            <Divider />
            <ContextMenuRadioGroup
              value={sort}
              onChange={setSort}
              label="Sort by">
              <ContextMenuRadioItem value="name" label="Sort by name" />
              <ContextMenuRadioItem value="date" label="Sort by date" />
              <ContextMenuRadioItem value="size" label="Sort by size" />
            </ContextMenuRadioGroup>
            <Divider />
            <ContextMenuCheckboxItem
              label="Show hidden files"
              value={showHidden}
              onChange={setShowHidden}
            />
            <ContextMenuCheckboxItem
              label="Show preview pane"
              value={showPreview}
              onChange={setShowPreview}
            />
          </>
        }>
        <div {...stylex.props(triggerStyles.area)}>
          Right-click for selectable items
        </div>
      </ContextMenu>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Checkbox and radio menu items compose inside a ContextMenu just like in a DropdownMenu. The radio group is a single-select set (menuitemradio) that closes the menu on selection; the checkbox items are independent toggles (menuitemcheckbox) that keep the menu open so several can be flipped. Arrow keys, typeahead, and Enter/Space traverse and activate all three row types alongside plain items.',
      },
    },
  },
};

export const BottomSheetPresentation: Story = {
  name: 'Presentation / BottomSheet',
  parameters: {
    layout: 'fullscreen',
    viewport: {defaultViewport: 'mobile1'},
    docs: {
      story: {inline: false, height: '560px'},
      description: {
        story:
          'The real ContextMenu component forced to BottomSheet presentation. Long-press opens this surface on touch; this story opens it with a contextmenu event so the sheet is directly reviewable.',
      },
    },
  },
  render: () => (
    <div style={{padding: 16}}>
      <ContextMenu
        data-testid="bottom-sheet-context-menu"
        presentation="bottom-sheet"
        label="Document actions"
        items={[
          {label: 'Edit', icon: PencilIcon, onClick: () => {}},
          {
            label: 'Duplicate',
            icon: DocumentDuplicateIcon,
            onClick: () => {},
          },
          {label: 'Share', icon: ShareIcon, onClick: () => {}},
          {
            label: 'Delete',
            icon: TrashIcon,
            variant: 'destructive',
            onClick: () => {},
          },
        ]}>
        <div {...stylex.props(triggerStyles.area)}>
          Long-press or right-click for document actions
        </div>
      </ContextMenu>
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector(
      '[data-testid="bottom-sheet-context-menu"]',
    );
    trigger?.dispatchEvent(
      new MouseEvent('contextmenu', {bubbles: true, clientX: 40, clientY: 40}),
    );
  },
};

export const AdaptivePresentation: Story = {
  name: 'Presentation / adaptive',
  parameters: {
    layout: 'fullscreen',
    viewport: {defaultViewport: 'mobile1'},
    docs: {
      description: {
        story:
          'Uses the built-in adaptive policy: BottomSheet on a compact touch screen (a coarse primary pointer, and a viewport narrower than the theme `md` breakpoint (768px by default) or shorter than 500px), cursor-positioned popover otherwise. Important actions still need a visible MoreMenu or equivalent entry point.',
      },
    },
  },
  render: () => (
    <div style={{padding: 16}}>
      <ContextMenu
        presentation="adaptive"
        label="Document actions"
        items={[
          {label: 'Edit', icon: PencilIcon, onClick: () => {}},
          {label: 'Share', icon: ShareIcon, onClick: () => {}},
          {
            label: 'Delete',
            icon: TrashIcon,
            variant: 'destructive',
            onClick: () => {},
          },
        ]}>
        <div {...stylex.props(triggerStyles.area)}>
          Long-press or right-click for document actions
        </div>
      </ContextMenu>
    </div>
  ),
};

export const InlineTrigger: Story = {
  name: 'Inline trigger in prose (triggerAs)',
  parameters: {
    docs: {
      description: {
        story:
          'A reference inside running text owns a context menu without breaking the flow: `triggerAs="span"` wraps it inline. Right-click, a held press or Shift+F10 on the reference opens the menu at the pointer.',
      },
    },
  },
  render: () => (
    <p style={{maxWidth: 480, lineHeight: 1.6}}>
      The regression was tracked in{' '}
      <ContextMenu
        triggerAs="span"
        label="Task actions"
        items={[
          {label: 'Open', onClick: () => {}},
          {label: 'Copy link', onClick: () => {}},
        ]}>
        <a href="/tasks/123">T123</a>
      </ContextMenu>{' '}
      and fixed by{' '}
      <ContextMenu
        triggerAs="span"
        label="Diff actions"
        items={[
          {label: 'Open', onClick: () => {}},
          {label: 'Copy link', onClick: () => {}},
        ]}>
        <a href="/diff/456">D456</a>
      </ContextMenu>{' '}
      the same afternoon.
    </p>
  ),
};

export const InScrollContainer: Story = {
  name: 'Inside a scroll container',
  parameters: {
    docs: {
      description: {
        story:
          'The trigger scrolls inside a box. The menu opens at the pointer, and the browser hides it while the box scrolls the pointer position out of view.',
      },
    },
  },
  render: () => (
    <div
      data-testid="context-menu-scroller"
      // The box scrolls but holds nothing focusable, so it needs a tab stop
      // and a name for keyboard scrolling (axe: scrollable-region-focusable).
      tabIndex={0}
      role="region"
      aria-label="Scrolling content"
      style={{width: 320, height: 160, overflowY: 'auto'}}>
      <p style={{height: 240, margin: 0}}>Scroll down to the area.</p>
      <ContextMenu
        items={[
          {label: 'Cut', onClick: () => {}},
          {label: 'Copy', onClick: () => {}},
          {label: 'Paste', onClick: () => {}},
        ]}>
        <div {...stylex.props(triggerStyles.area)}>Right-click this area</div>
      </ContextMenu>
    </div>
  ),
};

/**
 * The BottomSheet presentation opened into a submenu. The sheet's back button
 * points toward the previous view, so its chevron mirrors in right-to-left
 * layouts; this story keeps that view on screen for the RTL audit.
 */
export const BottomSheetSubmenu: Story = {
  name: 'Presentation / BottomSheet submenu',
  parameters: {
    layout: 'fullscreen',
    viewport: {defaultViewport: 'mobile1'},
    docs: {story: {inline: false, height: '560px'}},
  },
  render: () => (
    <div style={{padding: 16}}>
      <ContextMenu
        data-testid="bottom-sheet-submenu-context-menu"
        presentation="bottom-sheet"
        label="Document actions"
        items={[
          {label: 'Edit', icon: PencilIcon, onClick: () => {}},
          {
            label: 'Share',
            icon: ShareIcon,
            items: [
              {label: 'Copy link', onClick: () => {}},
              {label: 'Email', onClick: () => {}},
            ],
          },
        ]}>
        <div {...stylex.props(triggerStyles.area)}>
          Long-press or right-click for document actions
        </div>
      </ContextMenu>
    </div>
  ),
  play: async ({canvasElement}) => {
    const trigger = canvasElement.querySelector(
      '[data-testid="bottom-sheet-submenu-context-menu"]',
    );
    trigger?.dispatchEvent(
      new MouseEvent('contextmenu', {bubbles: true, clientX: 40, clientY: 40}),
    );
    // The sheet renders in the top layer, outside the canvas.
    for (let attempt = 0; attempt < 40; attempt++) {
      const share = Array.from(
        document.body.querySelectorAll<HTMLElement>(
          '[role="menuitem"], button',
        ),
      ).find(element => element.textContent?.trim() === 'Share');
      if (share != null) {
        share.click();
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    }
  },
};

const touchStyles = stylex.create({
  demo: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: '12px',
  },
  card: {
    width: '200px',
    height: '120px',
    display: 'grid',
    placeItems: 'center',
    borderRadius: '12px',
    backgroundColor: '#e5e7eb',
    color: '#374151',
    userSelect: 'none',
  },
});

export const TouchLongPress: Story = {
  name: 'Touch / long press',
  parameters: {
    docs: {
      description: {
        story:
          'Where the primary pointer is coarse (a touch screen), hold a finger on the card. As on iOS, it starts to grow after 150 ms, a haptic plays at 400 ms where the device can play one, and the menu opens at 735 ms, or as soon as the finger lifts after 400 ms. Once the menu is up, the same finger may slide onto an action without lifting: lifting over an action picks it, and lifting over no action leaves the menu open. The last action picked shows below the card. A finger that lifts before 400 ms, or drifts more than 11.5 px on either axis before the menu opens, gets no menu, and the card springs back to its size. While the menu is up, the page still scrolls: a touch outside the menu closes it as it begins to pan. The card returns to its size when the menu closes.',
      },
    },
  },
  render: () => <TouchLongPressDemo />,
};

/** The touch story's menu, and the last action it picked. */
function TouchLongPressDemo() {
  const [lastAction, setLastAction] = useState<string | null>(null);
  const pick = (label: string) => () => setLastAction(label);
  return (
    <div {...stylex.props(touchStyles.demo)}>
      <ContextMenu
        data-testid="touch-context-menu"
        label="Photo actions"
        items={[
          {label: 'Copy', icon: ClipboardIcon, onClick: pick('Copy')},
          {label: 'Share', icon: ShareIcon, onClick: pick('Share')},
          {
            label: 'Save to Files',
            icon: ArrowDownTrayIcon,
            onClick: pick('Save to Files'),
          },
          {type: 'divider'},
          {
            label: 'Delete',
            icon: TrashIcon,
            variant: 'destructive',
            onClick: pick('Delete'),
          },
        ]}>
        <div {...stylex.props(touchStyles.card)}>Hold for actions</div>
      </ContextMenu>
      <p data-testid="touch-context-menu-last">
        {lastAction == null ? 'No action yet' : `Last action: ${lastAction}`}
      </p>
    </div>
  );
}

/**
 * A label that renders inside an open shadow root, as a web component's does.
 * The shadow content fills the host, so a finger on the host lands inside it.
 */
function ShadowLabel() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (host == null) {
      return;
    }
    const shadow = host.shadowRoot ?? host.attachShadow({mode: 'open'});
    const label = host.ownerDocument.createElement('div');
    label.style.cssText =
      'display: grid; place-items: center; width: 100%; height: 100%;';
    label.textContent = 'Hold for actions';
    shadow.replaceChildren(label);
  }, []);
  return (
    <div
      ref={hostRef}
      data-testid="shadow-label"
      {...stylex.props(touchStyles.card)}
    />
  );
}

export const TouchShadowChild: Story = {
  name: 'Touch / child in a shadow root',
  parameters: {
    docs: {
      description: {
        story:
          'The card’s label renders inside an open shadow root, as a web component’s does. Where the primary pointer is coarse, a finger held on the label grows the card, as on any other child.',
      },
    },
  },
  render: () => (
    <ContextMenu
      data-testid="touch-context-menu"
      label="Photo actions"
      items={[
        {label: 'Copy', icon: ClipboardIcon, onClick: () => {}},
        {label: 'Share', icon: ShareIcon, onClick: () => {}},
      ]}>
      <ShadowLabel />
    </ContextMenu>
  ),
};

/**
 * A web component whose open shadow root renders a ContextMenu card around a
 * `<slot>`: the card's label is the component's own child, slotted into the
 * trigger. The page's StyleX sheet does not reach into the shadow root, so the
 * card's size is inline.
 */
function SlottedCard() {
  const hostRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = hostRef.current;
    if (host == null) {
      return;
    }
    const shadow = host.shadowRoot ?? host.attachShadow({mode: 'open'});
    const container = host.ownerDocument.createElement('div');
    shadow.replaceChildren(container);
    const root = createRoot(container);
    root.render(
      <ContextMenu
        data-testid="touch-context-menu"
        label="Photo actions"
        items={[
          {label: 'Copy', icon: ClipboardIcon, onClick: () => {}},
          {label: 'Share', icon: ShareIcon, onClick: () => {}},
        ]}>
        <div style={{display: 'grid', width: 200, height: 120}}>
          <slot />
        </div>
      </ContextMenu>,
    );
    return () => {
      root.unmount();
    };
  }, []);
  return (
    <div ref={hostRef}>
      <div
        data-testid="slotted-label"
        style={{display: 'grid', placeItems: 'center', height: '100%'}}>
        Hold for actions
      </div>
    </div>
  );
}

export const TouchSlottedChild: Story = {
  name: 'Touch / child slotted into a shadow root',
  parameters: {
    docs: {
      description: {
        story:
          'A web component renders the card inside its open shadow root, around a slot. Its own child, the label, is slotted into the card. Where the primary pointer is coarse, a finger held on the label grows the card, as on any other child.',
      },
    },
  },
  render: () => <SlottedCard />,
};

const layoutStyles = stylex.create({
  page: {
    display: 'grid',
    gap: '24px',
  },
  pair: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '24px',
  },
  block: {
    padding: '12px',
    borderRadius: '12px',
    backgroundColor: '#f3f4f6',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '8px 16px',
    backgroundColor: '#f3f4f6',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '40px 1fr',
    gridTemplateRows: 'auto auto',
    columnGap: '12px',
    rowGap: '4px',
    padding: '8px',
    backgroundColor: '#f3f4f6',
  },
  swatch: {
    width: '40px',
    height: '40px',
    borderRadius: '8px',
    backgroundColor: '#9ca3af',
    gridRow: '1 / 3',
  },
  tall: {
    height: '160px',
    padding: '8px',
    backgroundColor: '#f3f4f6',
  },
  fill: {
    height: '100%',
    borderRadius: '8px',
    backgroundColor: '#d1d5db',
  },
  cutPair: {
    display: 'grid',
    gridTemplateColumns: '160px 160px',
    gap: '24px',
  },
  truncate: {
    padding: '8px',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    backgroundColor: '#f3f4f6',
  },
  clip: {
    padding: '12px',
    overflow: 'hidden',
    borderRadius: '12px',
    backgroundColor: '#f3f4f6',
  },
  bleed: {
    height: '24px',
    margin: '-12px -12px 8px',
    backgroundColor: '#6b7280',
  },
  nowrap: {
    display: 'block',
    whiteSpace: 'nowrap',
  },
  ring: {
    padding: '12px',
    overflow: 'hidden',
    backgroundColor: '#f3f4f6',
  },
  ringed: {
    width: '64px',
    height: '24px',
    borderRadius: '6px',
    backgroundColor: '#d1d5db',
    boxShadow: '0 0 0 8px #6366f1',
  },
  lines: {
    height: '52px',
    padding: '8px',
    overflow: 'hidden',
    backgroundColor: '#f3f4f6',
  },
  badge: {
    position: 'relative',
    padding: '12px',
    backgroundColor: '#f3f4f6',
  },
  badgeDot: {
    position: 'absolute',
    top: '-6px',
    insetInlineEnd: '-6px',
    width: '16px',
    height: '16px',
    borderRadius: '8px',
    backgroundColor: '#ef4444',
  },
  scroll: {
    height: '48px',
    padding: '8px',
    overflow: 'auto',
    scrollbarWidth: 'none',
    backgroundColor: '#f3f4f6',
  },
  scrollContent: {
    height: '120px',
    backgroundImage: 'linear-gradient(#d1d5db, #374151)',
  },
  narrowCut: {
    padding: '8px',
    overflow: 'hidden',
    textOverflow: {
      default: 'clip',
      '@media (max-width: 480px)': 'ellipsis',
    },
    whiteSpace: 'nowrap',
    backgroundColor: '#f3f4f6',
  },
});

/** Triggers that clip, cut, scroll or overflow their content, by name. */
const CUT_CASES = {
  truncate: () => <>Quarterly report for the whole design team</>,
  clip: () => (
    <>
      <div {...stylex.props(layoutStyles.bleed)} />
      <span {...stylex.props(layoutStyles.nowrap)}>
        Quarterly report for the team
      </span>
    </>
  ),
  ring: () => <div {...stylex.props(layoutStyles.ringed)} />,
  lines: () => (
    <>
      Quarterly report for the whole design team, edited today by three people
    </>
  ),
  badge: () => (
    <>
      Inbox
      <span {...stylex.props(layoutStyles.badgeDot)} />
    </>
  ),
  scroll: () => <div {...stylex.props(layoutStyles.scrollContent)} />,
  narrowCut: () => <>Quarterly report for the whole design team</>,
} as const;

const LAYOUTS = ['block', 'row', 'grid'] as const;

function TallContent() {
  return <div {...stylex.props(layoutStyles.fill)}>Fills the trigger</div>;
}

function LayoutContent() {
  return (
    <>
      <div {...stylex.props(layoutStyles.swatch)} />
      <span>Quarterly report</span>
      <span>Edited today</span>
    </>
  );
}

export const TouchTriggerLayouts: Story = {
  name: 'Touch / trigger layouts',
  parameters: {
    docs: {
      description: {
        story:
          'The press grows only the trigger’s own visual, an inner box that lays the children out as the trigger would. Each trigger here sits beside a plain box with the same style, and both lay out the same, a set-height trigger with a full-height child too. Below them, triggers that cut their text, clip a header pulled into their padding, clip a child’s ring, cut a multi-line label, let a badge overflow, or scroll draw their content as the plain box does. The last one cuts its text only in a narrow viewport.',
      },
    },
  },
  render: () => (
    <div {...stylex.props(layoutStyles.page)}>
      {LAYOUTS.map(layout => (
        <div key={layout} {...stylex.props(layoutStyles.pair)}>
          <ContextMenu
            data-testid={`layout-${layout}`}
            label="Report actions"
            triggerXstyle={layoutStyles[layout]}
            items={[
              {label: 'Copy', icon: ClipboardIcon, onClick: () => {}},
              {label: 'Share', icon: ShareIcon, onClick: () => {}},
            ]}>
            <LayoutContent />
          </ContextMenu>
          <div
            data-testid={`layout-${layout}-reference`}
            {...stylex.props(layoutStyles[layout])}>
            <LayoutContent />
          </div>
        </div>
      ))}
      <div {...stylex.props(layoutStyles.pair)}>
        <ContextMenu
          data-testid="layout-tall"
          label="Report actions"
          triggerXstyle={layoutStyles.tall}
          items={[
            {label: 'Copy', icon: ClipboardIcon, onClick: () => {}},
            {label: 'Share', icon: ShareIcon, onClick: () => {}},
          ]}>
          <TallContent />
        </ContextMenu>
        <div
          data-testid="layout-tall-reference"
          {...stylex.props(layoutStyles.tall)}>
          <TallContent />
        </div>
      </div>
      {(Object.keys(CUT_CASES) as (keyof typeof CUT_CASES)[]).map(name => {
        const Content = CUT_CASES[name];
        return (
          <div key={name} {...stylex.props(layoutStyles.cutPair)}>
            <ContextMenu
              data-testid={`layout-${name}`}
              label="Report actions"
              triggerXstyle={layoutStyles[name]}
              items={[
                {label: 'Copy', icon: ClipboardIcon, onClick: () => {}},
                {label: 'Share', icon: ShareIcon, onClick: () => {}},
              ]}>
              <Content />
            </ContextMenu>
            <div
              data-testid={`layout-${name}-reference`}
              {...stylex.props(layoutStyles[name])}>
              <Content />
            </div>
          </div>
        );
      })}
    </div>
  ),
};

export const TouchLongPressPopover: Story = {
  name: 'Touch / long press, presentation="popover"',
  parameters: {
    docs: {
      description: {
        story:
          'With `presentation="popover"`, ContextMenu keeps today’s menu on every device: a finger held for 500 ms opens it at the finger, with no growth and no iOS timeline. A finger on a device whose primary pointer is fine (a mouse or a trackpad) gets the same long press.',
      },
    },
  },
  render: () => (
    <ContextMenu
      data-testid="touch-context-menu"
      label="Photo actions"
      presentation="popover"
      items={[
        {label: 'Copy', icon: ClipboardIcon, onClick: () => {}},
        {label: 'Share', icon: ShareIcon, onClick: () => {}},
        {label: 'Save to Files', icon: ArrowDownTrayIcon, onClick: () => {}},
      ]}>
      <div {...stylex.props(touchStyles.card)}>Hold for actions</div>
    </ContextMenu>
  ),
};
