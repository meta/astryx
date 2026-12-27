// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'SelectableCard',
  displayName: 'Selectable Card',
  group: 'Card',
  category: 'Container',
  keywords: ['card', 'selectable', 'toggle', 'checkbox', 'radio', 'selection'],
  usage: {
    description:
      'A card that toggles between selected and unselected states with an accent border. For navigation use ClickableCard.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for multi-select choices: filter chips, feature add-ons, or option grids where several can be on.',
      },
      {
        guidance: true,
        description:
          'Use for multi-select groups; track the selected IDs in a Set.',
      },
      {
        guidance: true,
        description: 'When focused, toggle selection with Space or Enter.',
      },
      {
        guidance: false,
        description: 'Use for navigation; use ClickableCard for that.',
      },
      {
        guidance: false,
        description:
          'Build a single-select group from standalone cards: each one is a checkbox, so assistive technology announces a multi-select group with one tab stop per card. Give each card a `value` inside a single-choice card group instead.',
      },
    ],
    anatomy: [
      {
        name: 'Container',
        required: true,
        description:
          'Card that shows the selection ring. Inside it, a visually hidden native checkbox (a radio in a single-choice SelectableCardGroup), named by label, takes focus, carries the checked state and handles the keyboard; the card forwards presses to it. A selected, enabled radio card also renders a hidden input that submits its value with the form.',
      },
      {
        name: 'Indicator',
        required: false,
        description:
          "The theme's radio or checkbox at the card's start, before the content, hidden from assistive technology. `renderIndicator` draws another one, or none.",
      },
      {
        name: 'Label field',
        required: false,
        description:
          "With `labelField`, its TextInput or TextArea in the label's place, after the indicator and before the content.",
      },
      {
        name: 'Content',
        required: true,
        description: 'Children rendered inside the card.',
      },
    ],
  },
  props: [
    {
      name: 'label',
      type: 'string',
      description:
        "Accessible name of the card's checkbox, or of its radio in a single-choice card group. Name the option the card stands for: a screen reader announces it with the checked state.",
      required: true,
    },
    {
      name: 'isSelected',
      type: 'boolean',
      description:
        'Controlled selection state. Required for a standalone card; a card with a `value` takes it from its group instead.',
    },
    {
      name: 'onChange',
      type: '(isSelected: boolean) => void',
      description:
        'Called when toggled. Required for a standalone card; a card with a `value` asks its group instead.',
    },
    {
      name: 'value',
      type: 'string',
      description:
        "The value this card stands for in its card group's `value`. It makes the card a member of the group around it, in place of `isSelected` and `onChange`: the group gives the card its selection, a radio or checkbox input, and its disabled default. Outside a group, a member card is unselected and disabled.",
    },
    {
      name: 'isDisabled',
      type: 'boolean',
      description:
        'Disables the card. In a card group, a disabled group disables every member card, and an enabled group does not enable a card that disables itself.',
      default: 'false',
    },
    {name: 'children', type: 'ReactNode', description: 'Card content.'},
    {
      name: 'labelField',
      type: 'ReactElement',
      description:
        "A TextInput or TextArea that takes the label's place, as in a \"Something else\" option. The card's `label` names it and is its placeholder, and the field shows no status of its own: show the choice's status beside the group. Focusing it or typing in it picks the card; it is reachable by Tab only while the card is picked, and the card's radio or checkbox is described by what was typed, except in a password field. A printable key on the card's control moves into it, and ↑ at its start moves back; ↑ leaves an email field only when it's empty, since an email field reports no caret. Both the card's value and the field's text submit.",
    },
    {
      name: 'renderIndicator',
      type: '(props: SelectableCardIndicatorProps, details: SelectableCardIndicatorDetails) => ReactNode',
      description:
        "Draws the card's indicator at its start, before the content. Its first argument, `props`, is `state` (`'checked'` or `'unchecked'`) and `isDisabled`, the props Core's `RadioIndicator` and `CheckboxIndicator` take, so `props => <RadioIndicator {...props} />` draws one with no mapping. Its second argument, `details`, is `inputType` (`'radio'` or `'checkbox'`) and `defaultIndicator`, the theme's indicator for the input type. To draw from the card's hover, focus or position, render `SelectableCardIndicatorState` inside it: its child function receives `isHovered` (the last mouse or pen that entered the card has not left it, counting any layer the card's content opens as part of the card; touch and an unknown pointer never set it), `isFocused` (the card's input has focus) and `index` (the 0-based position among the group's members; `undefined` on a standalone card and before the card mounts, as in server-rendered HTML). It starts from rest each time it mounts, reads the focus the input already has, and learns hover at the pointer's next enter. A page that does not import it pays nothing for this tracking. Without it the card draws `defaultIndicator`; `() => null` draws none. The indicator is decorative: the card's hidden input keeps the role, name and state.",
    },
    {
      name: 'padding',
      type: '0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10',
      description: 'Inner padding.',
      default: '4',
    },
    {
      name: 'variant',
      type: "'default' | 'transparent' | 'muted' | 'blue' | 'cyan' | 'gray' | 'green' | 'orange' | 'pink' | 'purple' | 'red' | 'teal' | 'yellow'",
      description: 'Background color variant.',
      default: "'default'",
    },
    {
      name: 'elevation',
      type: "'none' | 'low' | 'med' | 'high'",
      description:
        'Resting shadow depth. The selection ring composes on top, so a selected card keeps its shadow.',
      default: "'none'",
    },
    {name: 'width', type: 'SizeValue', description: 'Card width.'},
    {name: 'height', type: 'SizeValue', description: 'Card height.'},
    {name: 'maxWidth', type: 'SizeValue', description: 'Maximum card width.'},
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
    },
  ],
  theming: {
    container: true,
    targets: [
      {
        className: 'astryx-selectable-card',
        visualProps: ['selected', 'variant'],
        states: ['disabled'],
      },
    ],
    vars: [
      {
        name: '--selectable-card-ring-color',
        description:
          "Colour of the selection ring drawn for a variant a theme added. The built-in variants each ring in their own border token and ignore this; a theme that adds a variant sets it in the same rule as that variant's `backgroundColor`, because no token the component could pick is guaranteed to contrast with a fill it cannot know.",
        default: 'var(--color-accent)',
      },
      {
        name: '--_press-overlay',
        description:
          "Colour of the ::after interaction overlay for the hover and mouse states: transparent at rest, the hover overlay token on hover (hover-capable pointers), the pressed overlay token while a mouse holds `:active`. A press the touch press controller paints (`data-astryx-press`) is the overlay's image instead, at the press's strength, and the colour yields to it. Set on the card element by its own interaction arms.",
        default: 'transparent',
        private: true,
      },
      {
        name: '--_label-field-trim-end',
        description:
          'Whether a one-line labelField gives back the lower half of its extra height: `1` when the card has no content under the field, so the card is as tall as one with a label. Set on the label field part by the card.',
        default: '0',
        private: true,
      },
    ],
  },
  examples: [
    {
      label: 'Radio indicator through renderIndicator',
      code: `
// The first argument of renderIndicator is the props RadioIndicator takes.
<SelectableCardGroup label="Plan" value={plan} onChange={setPlan}>
  <SelectableCard
    value="pro"
    label="Pro"
    renderIndicator={props => <RadioIndicator {...props} />}>
    $29/month
  </SelectableCard>
</SelectableCardGroup>
`,
    },
    {
      label: 'Checkbox indicator through renderIndicator',
      code: `
// The first argument of renderIndicator is the props CheckboxIndicator takes.
<SelectableCardGroup
  label="Add-ons"
  type="multiple"
  value={addOns}
  onChange={setAddOns}>
  <SelectableCard
    value="backups"
    label="Backups"
    renderIndicator={props => <CheckboxIndicator {...props} />}>
    Daily backups
  </SelectableCard>
</SelectableCardGroup>
`,
    },
  ],
  playground: {
    defaults: {
      label: 'Pro plan',
      isSelected: true,
      padding: 4,
      children: {
        __element: 'XDSVStack',
        props: {gap: 1},
        children: [
          {__element: 'XDSHeading', props: {level: 3}, children: 'Pro plan'},
          {
            __element: 'XDSText',
            props: {type: 'body'},
            children: '$29/month, unlimited projects and priority support.',
          },
        ],
      },
    },
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Card toggling between selected/unselected states w/ accent border. For navigation use ClickableCard instead.',
  usage: {
    description:
      'Card toggling between selected/unselected states w/ accent border. For navigation use ClickableCard instead.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for multi-select choices: filter chips, add-ons, option grids.',
      },
      {
        guidance: true,
        description:
          'Use for multi-select groups; track selected IDs in a Set.',
      },
      {
        guidance: true,
        description: 'When focused, toggle selection with Space or Enter.',
      },
      {
        guidance: false,
        description: 'Use for navigation; use ClickableCard instead.',
      },
      {
        guidance: false,
        description:
          'Build single-select from standalone cards: each is a checkbox, so screen readers announce multi-select. Use a single-choice card group of cards w/ `value` instead.',
      },
    ],
  },
  propDescriptions: {
    label: "checkbox or radio's accessible name; name the option",
    isSelected:
      'controlled selection state; required standalone, from the group w/ value',
    onChange: 'called when toggled; required standalone',
    value:
      'joins the card group around it: the group owns selection, input type, disabled default',
    isDisabled: 'disables card; a disabled group disables every member card',
    labelField:
      'TextInput|TextArea in the label place; named by label; focus/typing picks the card; Tab only while picked; no own status',
    renderIndicator:
      'draws the start indicator from (props {state, isDisabled}, details {inputType, defaultIndicator}); props spread into RadioIndicator/CheckboxIndicator; default the theme radio/checkbox; () => null for none; wrap in SelectableCardIndicatorState for {isHovered, isFocused, index}',
    children: 'card content',
    padding: 'inner padding',
    variant: 'background color variant',
    elevation:
      'resting shadow depth: none|low|med|high; selection ring composes on top',
    width: 'card width',
    height: 'card height',
    maxWidth: 'max card width',
  },
};
