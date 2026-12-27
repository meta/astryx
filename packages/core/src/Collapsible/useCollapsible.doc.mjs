// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useCollapsible',
  displayName: 'useCollapsible',
  group: 'Collapsible',
  keywords: [
    'collapsible',
    'collapse',
    'expand',
    'toggle',
    'accordion',
    'disclosure',
    'fold',
    'aria-expanded',
    'aria-controls',
    'side panel',
    'drawer trigger',
  ],
  params: [
    {
      name: 'options',
      type: 'UseCollapsibleOptions',
      description:
        'One options object: useCollapsible({isCollapsible, value}). The hook takes no positional arguments.',
      required: true,
    },
    {
      name: 'options.isCollapsible',
      type: 'boolean | CollapsibleConfig',
      description:
        'Enable collapsible behavior. true = self-managed (starts open). Pass config object for controlled mode or custom defaults. Omitted or false leaves the hook disabled.',
      required: false,
    },
    {
      name: 'options.value',
      type: 'string',
      description:
        'Unique identifier within a CollapsibleGroup. When present and inside a group, state is managed by the group.',
      required: false,
    },
  ],
  returns: [
    {
      name: 'isEnabled',
      type: 'boolean',
      description: 'Whether collapsible behavior is active.',
    },
    {
      name: 'isOpen',
      type: 'boolean',
      description: 'Whether the content is currently expanded.',
    },
    {
      name: 'toggle',
      type: '() => void',
      description:
        'Toggle open/closed state. Dispatches to group, controlled callback, or internal state.',
    },
    {
      name: 'setIsOpen',
      type: '(next: boolean) => void',
      description:
        'Set the open state, for a region whose own close control reports false, such as a Drawer’s onOpenChange. Dispatches like toggle; when the caller controls the state, it only calls onOpenChange.',
    },
    {
      name: 'triggerProps',
      type: "{onClick?: () => void; 'aria-expanded'?: boolean; 'aria-controls': string}",
      description:
        'Spread on a separate button that opens the region. The button then says whether the region is open and points at it, with no aria-* of your own. While the hook is not collapsible, they carry only aria-controls, with no open state and no click.',
    },
    {
      name: 'regionProps',
      type: '{id: string}',
      description:
        'Spread on the element the trigger opens: an inline area or a Drawer. The id stays the same for the hook’s life, so the pointer names the region whether or not it is rendered. The hook writes no hiding; that element decides how it hides.',
    },
  ],
  usage: {
    description:
      'Reusable hook that encapsulates the collapsible state machine. Supports three modes: group-controlled (inside CollapsibleGroup), controlled (isOpen + onOpenChange), and uncontrolled (self-managed with defaultIsOpen). Used internally by Collapsible and Banner.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass one options object: useCollapsible({isCollapsible: true}), or useCollapsible({isCollapsible: {defaultIsOpen: false}, value}) inside a CollapsibleGroup. Positional arguments such as useCollapsible(true) leave the hook disabled.',
      },
      {
        guidance: true,
        description:
          'Use the hook directly when building custom collapsible components that need Astryx collapsible behavior without Collapsible wrapper.',
      },
      {
        guidance: true,
        description:
          'For accordion behavior, wrap items in CollapsibleGroup and pass unique value props.',
      },
      {
        guidance: true,
        description:
          'When a button elsewhere on the page opens an inline area or a side panel, spread triggerProps on the button and regionProps on the area, so a screen reader hears whether the area is open.',
      },
      {
        guidance: false,
        description:
          'Write aria-expanded or aria-controls by hand on a button that useCollapsible drives; triggerProps already carries both.',
      },
      {
        guidance: false,
        description:
          'Pass local isOpen, defaultIsOpen, or onOpenChange expecting them to run for a value-bound group item; the group owns that state and notification path.',
      },
      {
        guidance: false,
        description:
          'Implement your own open/close state when useCollapsible already provides it; the hook handles group coordination automatically.',
      },
    ],
  },
  relatedComponents: ['Collapsible', 'CollapsibleGroup', 'Banner'],
  relatedHooks: [],
  importPath: '@astryxdesign/core/Collapsible',
  category: 'interaction',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'Encapsulates collapsible state machine. 3 modes: group-controlled (inside CollapsibleGroup), controlled (isOpen + onOpenChange), uncontrolled (self-managed w/ defaultIsOpen). Used internally by Collapsible + Banner.',
  paramDescriptions: {
    options: 'one object: useCollapsible({isCollapsible, value}); no positional args.',
    'options.isCollapsible':
      'enable collapsible behavior. true = self-managed (starts open). Pass config object for controlled mode / custom defaults.',
    'options.value':
      'unique id within CollapsibleGroup. When present + inside group, state managed by group.',
  },
  returnDescriptions: {
    isEnabled: 'whether collapsible behavior active.',
    isOpen: 'whether content currently expanded.',
    toggle:
      'toggle open/closed. Dispatches to group, controlled callback / internal state.',
    setIsOpen:
      'set open state, e.g. Drawer onOpenChange. Controlled: only calls onOpenChange.',
    triggerProps:
      'spread on a separate button: onClick, aria-expanded, aria-controls.',
    regionProps:
      'spread on the area it opens ({id}); stable id; hook writes no hiding.',
  },
  usage: {
    description:
      'Encapsulates collapsible state machine. 3 modes: group-controlled (inside CollapsibleGroup), controlled (isOpen + onOpenChange), uncontrolled (self-managed w/ defaultIsOpen). Used internally by Collapsible + Banner.',
    bestPractices: [
      {
        guidance: true,
        description:
          'One options object: useCollapsible({isCollapsible: true}); positional args leave the hook disabled.',
      },
      {
        guidance: true,
        description:
          'Use directly when building custom collapsible components needing Astryx collapsible behavior w/o Collapsible wrapper.',
      },
      {
        guidance: true,
        description:
          'For accordion behavior, wrap items in CollapsibleGroup + pass unique value props.',
      },
      {
        guidance: false,
        description:
          'Pass local open state or callbacks expecting them to run for a value-bound group item; the group owns state + notifications.',
      },
      {
        guidance: false,
        description:
          'Implement your own open/close state when useCollapsible already provides it; hook handles group coordination automatically.',
      },
    ],
  },
};
