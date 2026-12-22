// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: the field family (shared control box of every text-entry field and selector trigger, label block,
 * FieldStatus, InputGroup). Core: Field/inputStyles.stylex.ts (`inputWrapperStyles`, status border styles) and each
 * field's own styles; React Native: Field/Field.styles.ts `useFieldStyles` and the family's tables.
 */
import type {ParityEntry} from '../compare';

const W = 'Field/inputStyles.stylex.ts#inputWrapperStyles';
const STATUS = 'Field/inputStyles.stylex.ts#inputStatusBorderStyles';
const F = 'Field/Field.styles.ts#useFieldStyles';
const LABEL = 'Field/FieldLabel.tsx#styles';
const FS = 'FieldStatus/FieldStatus.tsx#styles';
const RFS = 'FieldStatus/FieldStatus.styles.ts#useFieldStatusStyles';
const IG = 'InputGroup/InputGroup.styles.ts#useInputGroupStyles';
const SIZES = ['sm', 'md', 'lg'] as const;
const STATUSES = ['error', 'warning', 'success'] as const;

const boxFixed = {
  backgroundColor: '$color.backgroundBody',
  borderColor: '$color.border',
  gap: '$space.s1_5',
};

export const FIELD_ENTRIES: readonly ParityEntry[] = [
  // SearchField (library addition, gap wave 3) against core's search input, TextInput type="search" in the field box.
  {
    component: 'SearchField (library addition; core: TextInput type="search")',
    part: 'search capsule',
    variant: 'rest',
    core: [`${W}.base`, 'Field/inputStyles.stylex.ts#inputRowSizeStyles.md'],
    rn: ['SearchField/SearchField.styles.ts#useSearchFieldStyles.field'],
    only: ['backgroundColor', 'borderRadius', 'borderWidth', 'borderColor'],
    deliberate: {
      backgroundColor: 'systemSearchField',
      borderRadius: 'systemSearchField',
      borderWidth: 'systemSearchField',
      borderColor: 'systemSearchField',
    },
  },
  ...SIZES.map((size): ParityEntry => ({
    component:
      'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
    part: 'control box',
    variant: `rest, size=${size}`,
    core: [
      `${W}.base`,
      `Field/inputStyles.stylex.ts#inputRowSizeStyles.${size}`,
    ],
    rn: [`${F}.box`, `${F}.boxSize.${size}`],
    deliberate: {paddingBlock: 'touchHeight'},
    fixed: size === 'lg' ? {...boxFixed, paddingInline: '$space.s3'} : boxFixed,
  })),
  {
    component:
      'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
    part: 'control box',
    variant: 'focus (any focus, touch included)',
    core: [`${W}.base`],
    state: ':focus-within',
    rn: [`${F}.box`, `${F}.boxFocused`, `${F}.boxFocusInset`],
    only: ['borderColor', 'boxShadow', 'outline'],
    fixed: {boxShadow: '—'},
  },
  {
    component:
      'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
    part: 'control box',
    variant: 'focus from a keyboard, screen reader or autofocus',
    core: [`${W}.base`],
    state: ':focus-within',
    rn: [
      `${F}.box`,
      `${F}.boxFocused`,
      `${F}.boxFocusInset`,
      `${F}.boxFocusRing`,
    ],
    only: ['borderColor', 'boxShadow', 'outline'],
    deliberate: {outline: 'focusRingKeyboard'},
  },
  {
    component:
      'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
    part: 'control box',
    variant: 'disabled',
    core: [`${W}.base`, `${W}.disabled`],
    rn: [`${F}.box`, `${F}.boxDisabled`],
    only: [
      'backgroundColor',
      'borderColor',
      'borderWidth',
      'opacity',
      'boxShadow',
    ],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
    fixed: {borderColor: '$color.border'},
  },
  ...STATUSES.flatMap((status): ParityEntry[] => [
    {
      component:
        'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
      part: 'control box',
      variant: `status=${status}`,
      core: [`${W}.base`, `${STATUS}.${status}`],
      rn: [`${F}.box`, `${F}.boxStatus.${status}`],
      only: ['borderColor', 'boxShadow'],
    },
    {
      component:
        'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
      part: 'control box',
      variant: `status=${status}, focus`,
      core: [`${W}.base`, `${STATUS}.${status}`],
      state: ':focus-within',
      rn: [`${F}.box`, `${F}.boxStatus.${status}`, `${F}.boxFocusInset`],
      only: ['borderColor', 'boxShadow'],
      fixed: {borderColor: '$color.accent', boxShadow: '—'},
    },
  ]),
  {
    component:
      'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
    part: 'input text',
    variant: 'rest',
    core: ['TextInput/TextInput.tsx#styles.input'],
    rn: [`${F}.input`],
    only: ['font', 'color', 'backgroundColor'],
    // iOS single-line inputs take no lineHeight (input controls audit D1): UITextField puts the extra leading above the glyphs.
    deliberate: {lineHeight: 'nativeText'},
  },
  {
    component:
      'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
    part: 'input text',
    variant: 'placeholder',
    core: [
      {ref: 'TextInput/TextInput.tsx#styles.input', pseudo: '::placeholder'},
    ],
    rn: [`${F}.placeholder`],
    only: ['color'],
  },
  {
    component:
      'Field box (TextInput, TextArea, NumberInput, DateInput, TimeInput, Typeahead, Tokenizer, selector triggers)',
    part: 'input text',
    variant: 'disabled',
    core: ['TextInput/TextInput.tsx#styles.input'],
    rn: [`${F}.input`, `${F}.inputDisabled`],
    only: ['color'],
    deliberate: {color: 'noOpacityDisabled'},
  },
  {
    component: 'Typeahead',
    part: 'control box lanes',
    variant: 'rest',
    core: [`${W}.base`, 'Typeahead/Typeahead.tsx#styles.wrapper'],
    rn: [`${F}.box`, `${F}.boxCompactGap`],
    only: ['gap'],
    fixed: {gap: '$space.s2'},
  },
  {
    component: 'TextArea',
    part: 'control box',
    variant: 'multiline, size=md',
    core: [
      `${W}.base`,
      'TextArea/TextArea.tsx#styles.wrapper',
      'TextArea/TextArea.tsx#styles.textarea',
    ],
    rn: [`${F}.box`, `${F}.boxMultiline`],
    only: ['paddingBlock'],
    fixed: {paddingBlock: '$space.s1_5'},
  },
  {
    component: 'TextArea',
    part: 'control box',
    variant: 'multiline, size=lg',
    core: [
      `${W}.base`,
      'TextArea/TextArea.tsx#styles.wrapper',
      'TextArea/TextArea.tsx#styles.textarea',
      'TextArea/TextArea.tsx#textareaSizeStyles.lg',
    ],
    rn: [`${F}.box`, `${F}.boxMultiline`, `${F}.boxMultilineLg`],
    only: ['paddingBlock'],
    fixed: {paddingBlock: '$space.s1_5'},
  },
  {
    component: 'TextArea',
    part: 'counter',
    variant: 'rest',
    core: ['TextArea/TextArea.tsx#styles.counter'],
    rn: ['TextArea/TextArea.styles.ts#useTextAreaStyles.counterWords'],
    only: ['font', 'color'],
  },
  {
    component: 'TextArea',
    part: 'counter',
    variant: 'over the limit',
    core: [
      'TextArea/TextArea.tsx#styles.counter',
      'TextArea/TextArea.tsx#styles.counterError',
    ],
    rn: [
      'TextArea/TextArea.styles.ts#useTextAreaStyles.counterWords',
      'TextArea/TextArea.styles.ts#useTextAreaStyles.counterOver',
    ],
    only: ['color'],
  },
  {
    component: 'NumberInput',
    part: 'units',
    variant: 'rest',
    core: ['NumberInput/NumberInput.tsx#styles.units'],
    rn: [`${F}.adornment`],
    only: ['font', 'color'],
  },
  {
    component: 'Field (label block)',
    part: 'label',
    variant: 'rest',
    core: [`${LABEL}.label`],
    rn: [`${F}.label`],
    only: ['font', 'color'],
    fixed: {color: '$color.textPrimary', fontWeight: '$font.label.weight'},
  },
  {
    component: 'Field (label block)',
    part: 'label',
    variant: 'disabled',
    core: [`${LABEL}.label`, `${LABEL}.labelDisabled`],
    rn: [`${F}.label`, `${F}.labelDisabled`],
    only: ['color'],
  },
  {
    component: 'Field (label block)',
    part: 'optional / required words',
    variant: 'rest',
    core: [`${LABEL}.optionalRequired`],
    rn: [`${F}.indicator`],
    only: ['font', 'color'],
    fixed: {fontWeight: '$font.supporting.weight'},
  },
  {
    component: 'Field (label block)',
    part: 'description',
    variant: 'rest',
    core: [`${LABEL}.description`],
    rn: [`${F}.description`],
    only: ['font', 'color'],
    fixed: {fontWeight: '$font.supporting.weight'},
  },
  {
    component: 'Field (label block)',
    part: 'label to control',
    variant: 'rest',
    core: ['Field/Field.tsx#styles.containerGap'],
    rn: [`${F}.labelBlock`],
    only: ['gap'],
    deliberate: {gap: 'structural'},
  },
  ...STATUSES.map((status): ParityEntry => ({
    component: 'FieldStatus',
    part: 'message',
    variant: `detached, type=${status}`,
    core: [
      `${FS}.base`,
      `${FS}.detached`,
      `FieldStatus/FieldStatus.tsx#colorStyles.${status}`,
    ],
    rn: [`${RFS}.root`, `${RFS}.detached`, `${RFS}.fill.${status}`],
    skip: ['font', 'color', 'gap'],
    fixed: {paddingBlock: '$space.s1'},
  })),
  ...STATUSES.map((status): ParityEntry => ({
    component: 'FieldStatus',
    part: 'message words',
    variant: `type=${status}`,
    core: [`${FS}.base`, `FieldStatus/FieldStatus.tsx#colorStyles.${status}`],
    rn: [`${RFS}.message`, `${RFS}.words.${status}`],
    only: ['font', 'color'],
  })),
  {
    component: 'FieldStatus',
    part: 'message',
    variant: 'attached (under the control box)',
    core: [`${FS}.base`, `${FS}.attached`],
    rn: [`${RFS}.root`, `${RFS}.attached`],
    only: ['paddingInline', 'paddingBottom', 'borderRadius'],
    fixed: {paddingBottom: '$space.s1'},
  },
  ...SIZES.map((size): ParityEntry => ({
    component: 'InputGroup',
    part: 'group frame (one border around the row; core draws it per member)',
    variant: `rest, size=${size}`,
    core: [
      `${W}.base`,
      `Field/inputStyles.stylex.ts#inputRowSizeStyles.${size}`,
    ],
    rn: [`${IG}.row`, `${IG}.size.${size}`],
    skip: ['padding', 'gap'],
    fixed: {
      backgroundColor: '$color.backgroundBody',
      borderColor: '$color.border',
    },
  })),
  {
    component: 'InputGroup',
    part: 'group frame (one border around the row; core draws it per member)',
    variant: 'focus',
    core: [`${W}.base`],
    state: ':focus-within',
    rn: [`${IG}.row`, `${IG}.focused`, `${IG}.focusInset`],
    only: ['borderColor', 'boxShadow'],
    fixed: {boxShadow: '—'},
  },
  {
    component: 'InputGroup',
    part: 'group frame (one border around the row; core draws it per member)',
    variant: 'disabled',
    core: [
      `${W}.base`,
      `${W}.disabled`,
      'InputGroup/InputGroup.tsx#styles.disabled',
    ],
    rn: [`${IG}.row`, `${IG}.disabled`],
    only: ['backgroundColor', 'borderColor', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
    fixed: {borderColor: '$color.border'},
  },
  ...STATUSES.map((status): ParityEntry => ({
    component: 'InputGroup',
    part: 'group frame (one border around the row; core draws it per member)',
    variant: `status=${status}`,
    core: [`${W}.base`, `${STATUS}.${status}`],
    rn: [`${IG}.row`, `${IG}.status.${status}`],
    only: ['borderColor'],
  })),
  {
    component: 'InputGroup',
    part: 'InputGroupText addon',
    variant: 'leading',
    core: ['InputGroup/InputGroupText.tsx#styles.text'],
    rn: [
      'InputGroup/InputGroupText.styles.ts#useInputGroupTextStyles.root',
      'InputGroup/InputGroupText.styles.ts#useInputGroupTextStyles.leading',
      'InputGroup/InputGroupText.styles.ts#useInputGroupTextStyles.words',
    ],
    skip: ['borderRadius', 'gap'],
    deliberate: {
      borderTopWidth: 'structural',
      borderBottomWidth: 'structural',
      borderStartWidth: 'structural',
      borderTopColor: 'structural',
      borderBottomColor: 'structural',
      borderStartColor: 'structural',
    },
    fixed: {borderEndColor: '$color.border'},
  },
];
