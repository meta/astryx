// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'CopyToClipboard',
  displayName: 'Copy To Clipboard',
  group: 'Button',
  category: 'Action',
  keywords: [
    'copy',
    'clipboard',
    'copytoclipboard',
    'copy button',
    'icon button',
    'duplicate',
    'install command',
    'check',
  ],
  description:
    'An icon-only button that writes text to the clipboard and flips its icon from copy to check while the copied confirmation is active, or to a cross while a failed write is shown. Thin wrapper over IconButton; the clipboard write, transient flags with their reset timers, and the polite copied and assertive failure announcements live in the internal clipboard copy hook shared with CodeBlock and Timestamp.',
  usage: {
    description:
      'CopyToClipboard copies a fixed string to the clipboard when activated. Use it wherever people need the exact text — an install command, an invitation code, a share link — without selecting it manually. The copy behavior itself lives in the internal clipboard copy hook shared with CodeBlock and Timestamp; this control is a thin shell over it.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Give the control a specific label when several copy controls share a page (for example, "Copy install command"), so assistive technology can tell them apart.',
      },
      {
        guidance: true,
        description:
          'Render the copied confirmation through the icon flip and the built-in announcement; leave the tooltip text at rest after a copy.',
      },
      {
        guidance: true,
        description:
          'Keep the button enabled for ordinary clicks; a failed write shows a cross and announces the failure, so no extra error UI is needed.',
      },
      {
        guidance: false,
        description:
          'Use CopyToClipboard for long dynamic content people may want to edit before copying. Render the content in an editable field and let people copy from there.',
      },
    ],
    anatomy: [
      {
        name: 'IconButton',
        required: true,
        description:
          'The icon-only button root. Renders the copy icon in the default state, the check icon while the copied confirmation is active, and the close icon while a failed write is shown.',
      },
    ],
  },
  props: [
    {
      name: 'text',
      type: 'string',
      description:
        'The text written to the clipboard when the control is activated.',
      required: true,
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Accessible label. Used as aria-label and names only the button; it is not shown as visible text.',
      required: true,
    },
    {
      name: 'tooltip',
      type: 'string',
      description:
        'Tooltip text shown on hover and keyboard focus in the resting state. Defaults to the localized "Copy to clipboard".',
    },
    {
      name: 'onCopy',
      type: 'function',
      description:
        'Called after the clipboard write succeeds. A rejected write calls nothing and shows the failed state instead.',
    },
    {
      name: 'variant',
      type: "'primary' | 'secondary' | 'ghost' | 'destructive'",
      description: 'Visual style variant of the underlying button.',
      default: "'secondary'",
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'Size of the underlying button.',
      default: "'md'",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description: 'Whether the button is disabled.',
      default: 'false',
    },
  ],
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Icon-only button that copies text to the clipboard. Icon flips copy to check while the copied confirmation is active, or to a cross while a failed write is shown.',
  usage: {
    description:
      'Copies a fixed string on activation. Behavior lives in the internal clipboard copy hook shared with CodeBlock and Timestamp; this control is a thin shell over it.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use a specific label when several copy controls share a page.',
      },
      {
        guidance: true,
        description:
          'Show confirmation through the icon flip and built-in announcement, not a tooltip change.',
      },
      {
        guidance: false,
        description:
          'Not for long dynamic content people may edit before copying.',
      },
    ],
  },
  propDescriptions: {
    text: 'text written to the clipboard on activation.',
    label: 'accessible label; names only the button.',
    tooltip:
      'tooltip text in the resting state; defaults to the localized "Copy to clipboard".',
    onCopy: 'called after the clipboard write succeeds.',
    variant: 'visual style variant of the underlying button.',
    size: 'size of the underlying button.',
    isDisabled: 'whether the button is disabled.',
  },
};
