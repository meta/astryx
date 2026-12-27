// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useImperativeDialog',
  displayName: 'useImperativeDialog',
  group: 'Dialog',
  keywords: ['dialog', 'modal', 'imperative', 'show', 'hide'],
  params: [
    {
      name: 'defaultOptions',
      type: "Omit<DialogProps, 'isOpen' | 'onOpenChange' | 'children'>",
      description:
        'Dialog props minus isOpen/onOpenChange/children (width, maxHeight, position, variant, purpose, padding, isInline, xstyle and the rest). A key given on the first render keeps its first-render value, even undefined, until a show() call sets it; a key the first render omits applies once a later render gives it. Options passed to show() merge over them.',
    },
  ],
  returns: [
    {
      name: 'show',
      type: "(content: ReactNode, options?: Omit<DialogProps, 'isOpen' | 'onOpenChange' | 'children'>) => void",
      description:
        'Show the dialog with the given content. Options are the same as Dialog props minus isOpen/onOpenChange/children. They merge into the options of earlier show() calls and the default options, and they persist: an option passed once (for example purpose="required") stays in effect for later show() calls that omit it.',
    },
    {
      name: 'hide',
      type: '() => void',
      description: 'Hide the dialog.',
    },
    {
      name: 'isOpen',
      type: 'boolean',
      description: 'Whether the dialog is currently open.',
    },
    {
      name: 'element',
      type: 'ReactNode',
      description: 'The dialog element: render this in your JSX tree.',
    },
  ],
  usage: {
    description:
      'Hook for showing a dialog without managing open state. Call dialog.show(content, options) to open and dialog.hide() to close. Render dialog.element in your JSX tree.',
  },
  relatedComponents: ['Dialog'],
  importPath: '@astryxdesign/core/Dialog',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  name: 'useImperativeDialog',
  description:
    'hook to show a dialog w/o managing open state; call dialog.show(content, options) to open + dialog.hide() to close; render dialog.element in your JSX tree',
  paramDescriptions: {
    defaultOptions:
      'Dialog props minus isOpen/onOpenChange/children; a key on the first render (even undefined) keeps that value until show() sets it; a key the first render omits applies once given; show() options merge over them',
  },
  returnDescriptions: {
    show: 'show the dialog with given content; options = Dialog props minus isOpen/onOpenChange/children; merge into earlier show() options and persist',
    hide: 'hide the dialog',
    isOpen: 'whether the dialog is currently open',
    element: 'the dialog element: render this in your JSX tree',
  },
};
