// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useLightbox',
  displayName: 'useLightbox',
  group: 'Lightbox',
  keywords: [
    'lightbox',
    'gallery',
    'viewer',
    'image',
    'video',
    'media',
    'modal',
    'overlay',
    'trigger',
  ],
  params: [
    {
      name: 'options',
      type: 'UseLightboxOptions',
      description: 'Configuration options for the lightbox.',
      required: true,
    },
    {
      name: 'options.media',
      type: 'LightboxMedia | LightboxMedia[]',
      description:
        'Media to display in the lightbox. Pass a single object for one item, or an array for gallery mode.',
      required: true,
    },
    {
      name: 'options.hasZoom',
      type: 'boolean',
      description:
        'Enable zoom (images only): pinch (or ctrl-wheel), or double-tap or double-click to zoom in at that point and back; Enter/Space/+/- zoom 2× about the centre and back, and 0 returns to the fitted size. When zoomed, drag or scroll a trackpad to pan, or use arrow keys; on a phone or a tablet, the pan has momentum.',
      default: 'false',
      required: false,
    },
    {
      name: 'options.hasAutoPlay',
      type: 'boolean',
      description:
        'Automatically start video playback when a video media item is shown, on open or when the gallery pages to it.',
      default: 'false',
      required: false,
    },
    {
      name: 'options.*',
      type: 'LightboxProps',
      description:
        'Any other Lightbox prop (for example xstyle, className, style, ref, aria-*) is forwarded to the Lightbox element. The hook owns isOpen, onOpenChange, index, defaultIndex and onIndexChange.',
      required: false,
    },
  ],
  returns: [
    {
      name: 'open',
      type: '(index?: number) => void',
      description:
        'Open the lightbox, optionally at a specific gallery index (defaults to 0).',
    },
    {
      name: 'close',
      type: '() => void',
      description: 'Close the lightbox.',
    },
    {
      name: 'isOpen',
      type: 'boolean',
      description: 'Whether the lightbox is currently open.',
    },
    {
      name: 'index',
      type: 'number',
      description: 'Current gallery index.',
    },
    {
      name: 'element',
      type: 'ReactNode',
      description:
        'Pre-wired Lightbox component element to render in your JSX tree.',
    },
    {
      name: 'triggerProps',
      type: "{role: 'button', tabIndex: 0, 'aria-haspopup': 'dialog', onClick: () => void, onKeyDown: (e: React.KeyboardEvent) => void}",
      description:
        'Props to spread onto a single trigger element to open the lightbox at index 0 on click, Enter, or Space.',
    },
    {
      name: 'getTriggerProps',
      type: "(index: number) => {role: 'button', tabIndex: 0, 'aria-haspopup': 'dialog', onClick: () => void, onKeyDown: (e: React.KeyboardEvent) => void}",
      description:
        'Returns trigger props to spread onto an element to open the lightbox at a specific gallery index on click, Enter, or Space.',
    },
  ],
  usage: {
    description:
      'State management and accessible trigger wiring for Lightbox. Eliminates boilerplate for managing open state and current index. Returns trigger props with button role, tabIndex={0}, aria-haspopup="dialog", and keyboard activation handlers, along with a pre-wired Lightbox element that handles dismissal, next/previous navigation, and focus restoration.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Spread getTriggerProps(index) onto image or thumbnail elements to give them accessible button semantics and keyboard activation.',
      },
      {
        guidance: true,
        description:
          'Render lightbox.element once in your component JSX tree alongside the triggers.',
      },
      {
        guidance: false,
        description:
          'Manage separate isOpen or index state alongside useLightbox; the hook already tracks both.',
      },
      {
        guidance: false,
        description:
          'Add custom click or keydown handlers to open the lightbox when using triggerProps or getTriggerProps.',
      },
    ],
  },
  relatedComponents: ['Lightbox', 'Grid', 'Thumbnail'],
  relatedHooks: [],
  importPath: '@astryxdesign/core/Lightbox',
  category: 'interaction',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'State management and accessible trigger wiring for Lightbox. Eliminates boilerplate for open state and index. Returns trigger props and pre-wired Lightbox element.',
  paramDescriptions: {
    options: 'configuration options for the lightbox.',
    'options.media':
      'media to display (single item or array for gallery mode).',
    'options.hasZoom':
      'enable zoom (pinch or ctrl-wheel, double-tap or double-click, Enter/Space, or +/-; 0 resets) and pan (drag, trackpad scroll, or arrow keys) for images.',
    'options.hasAutoPlay': 'autoplay a video item when shown (on open or when paged to).',
    'options.*': 'other Lightbox props (xstyle, className, style, ref, aria-*) forwarded to the element.',
  },
  returnDescriptions: {
    open: 'open the lightbox, optionally at a specific gallery index.',
    close: 'close the lightbox.',
    isOpen: 'whether the lightbox is currently open.',
    index: 'current gallery index.',
    element: 'pre-wired Lightbox element to render in JSX tree.',
    triggerProps:
      'trigger attributes to spread onto a single trigger element.',
    getTriggerProps:
      '(index) => props: returns trigger attributes for opening at index on click, Enter, or Space.',
  },
  usage: {
    description:
      'State management and trigger wiring for Lightbox. Returns trigger props and pre-wired element.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Spread getTriggerProps(index) onto image elements for accessible button semantics.',
      },
      {
        guidance: true,
        description:
          'Render lightbox.element once in JSX alongside the triggers.',
      },
      {
        guidance: false,
        description:
          'Manage separate isOpen or index state alongside useLightbox.',
      },
    ],
  },
};

