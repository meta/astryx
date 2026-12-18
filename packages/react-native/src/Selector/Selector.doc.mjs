// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Selector",
  displayName: "Selector",
  import: "@astryxdesign/react-native",
  group: "Selector",
  category: "Form Controls",
  keywords: [
    "selector",
    "select",
    "dropdown",
    "combobox",
    "picker",
    "listbox",
    "chooser",
    "autocomplete",
    "option",
    "selectmenu",
  ],
  usage: {
    description: "With hasSearch, the open list has a search field that filters the options (core’s keyboard typeahead on the closed trigger is web-only).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- options take option objects only: core’s plain strings, dividers ({type: \"divider\"}) and sections ({type: \"section\"}) have no portable form, and an option’s description, icon and secondary control are web-only.\n- renderOption and renderValue are web-only (render functions returning web UI); rows always show the option label.\n- Clearing reports \"\" through onChange; core reports null (the portable callback takes a string).\n- No keyboard typeahead on the closed trigger and no arrow-key highlight in the panel (core’s hardware-keyboard model).\n- iOS menuStyle=\"popUp\" opens the drawn panel over the control but does not move the selected row over the trigger as UIKit does.\n- iOS system menu (SystemMenuProvider with the platform package): only a pullDown or popUp list of at most 8 options with no search, no clear button and not loading opens as UIKit’s menu (both styles anchor UIKit’s menu at the control; UIKit’s pop-up title-changing button is not used, since the control is Astryx’s); longer, searchable or clearable lists keep the drawn panel.\n- Read-only is not conveyed to screen readers (React Native has no read-only state); the trigger only stops opening.\n- disabledMessage shows on a long press and is the accessibility hint; core shows it on hover/keyboard focus.\n- Without a LayerProvider the panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.\n- The open anchored list is an accessibility modal on iOS (the layer host takes accessibilityViewIsModal; focus moves to the selected row, escape closes it). TalkBack has no sibling-modal equivalent here, so on Android the page beside the list stays reachable; whether VoiceOver stays inside was checked in the simulator’s accessibility tree, not heard on a device.\n- Not offered here: `presentation` (web only).\n\nNative additions: iOS system menu.",
    bestPractices: [
      {
        guidance: true,
        description: "Pass options as data. Do not pass SelectorOption directly as JSX children (core’s renderOption, for custom rows, is web-only).",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "options",
      type: "ReadonlyArray<SelectorOptionData>",
      description: "Array of options: objects with value, label? and disabled?.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "value.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "onChange.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "When true, clearing calls onChange with ''.",
      default: "false",
    },
    {
      name: "hasSearch",
      type: "boolean",
      description: "hasSearch.",
      default: "false",
    },
    {
      name: "searchPlaceholder",
      type: "string",
      description: "searchPlaceholder.",
      default: "'Search...'",
    },
    {
      name: "emptyText",
      type: "string",
      description: "Text shown in the dropdown panel when there are no options to show, and announced when the panel opens.",
      default: "'No options'",
    },
    {
      name: "emptySearchText",
      type: "string",
      description: "Text shown in the dropdown panel when a search query matches no options, and announced at the same time.",
      default: "'No results found'",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Select...'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "variant",
      type: "'input' | 'secondary' | 'ghost'",
      description: "variant.",
      default: "'input'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "isReadOnly.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows the reason as a tooltip, which stays focusable like every disabled selector; activation stays blocked.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "isRequired.",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
    },
    {
      name: "indicatorPosition",
      type: "'start' | 'end'",
      description: "indicatorPosition.",
      default: "'end'",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "startIcon.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
      default: "false",
    },
    {
      name: "menuStyle",
      type: "'popUp' | 'pullDown' | 'dropdown' | 'bottomSheet'",
      description: "iOS ('popUp' | 'pullDown'): How the options open: `pullDown` under the control, `popUp` over it, as UIKit pop-up and pull-down buttons do; a short plain list opens as the system menu. Unset: under the control. Android ('dropdown' | 'bottomSheet'): How the options open: `dropdown` under the control, as a Material exposed dropdown menu; `bottomSheet` in a bottom sheet. Unset: under the control.",
    },
  ],
  examples: [
    {
      label: "Searchable list",
      code: `
import {Selector} from '@astryxdesign/react-native';

// SelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the Selector.
<>
  <Selector
    label="Country"
    options={[
      {value: "ar", label: "Argentina"},
      {value: "au", label: "Australia"},
      {value: "br", label: "Brazil"},
      {value: "ca", label: "Canada"},
      {value: "de", label: "Germany"},
      {value: "in", label: "India"},
      {value: "jp", label: "Japan"},
      {value: "mx", label: "Mexico"},
      {value: "nz", label: "New Zealand"},
      {value: "us", label: "United States"},
    ]}
    hasSearch
    placeholder="Choose a country"
    searchPlaceholder="Search countries"
    onChange={setValue}
  />
  <SelectorListPreview
    label="Country"
    options={[
      {value: "ar", label: "Argentina"},
      {value: "au", label: "Australia"},
      {value: "br", label: "Brazil"},
      {value: "ca", label: "Canada"},
      {value: "de", label: "Germany"},
      {value: "in", label: "India"},
      {value: "jp", label: "Japan"},
      {value: "mx", label: "Mexico"},
      {value: "nz", label: "New Zealand"},
      {value: "us", label: "United States"},
    ]}
    onChange={setValue}
    hasSearch
    searchPlaceholder="Search countries"
    query="an"
  />
</>
`,
    },
    {
      label: "Disabled options",
      code: `
import {Selector} from '@astryxdesign/react-native';

// SelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the Selector.
<>
  <Selector
    label="Shipping"
    options={[
      {value: "standard", label: "Standard"},
      {value: "express", label: "Express", disabled: true},
      {value: "pickup", label: "Store pickup"},
    ]}
    value="standard"
    onChange={setValue}
  />
  <SelectorListPreview
    label="Shipping"
    options={[
      {value: "standard", label: "Standard"},
      {value: "express", label: "Express", disabled: true},
      {value: "pickup", label: "Store pickup"},
    ]}
    value="standard"
    onChange={setValue}
  />
</>
`,
    },
    {
      label: "Toolbar selectors",
      code: `
import {ScrollView} from 'react-native';
import {HStack, IconButton, Selector} from '@astryxdesign/react-native';

<ScrollView
  horizontal
  showsHorizontalScrollIndicator={false}
>
  <HStack gap={2}>
    <IconButton
      label="Filter"
      icon="funnel"
      variant="secondary"
    />
    <Selector
      label="Sort"
      isLabelHidden
      variant="secondary"
      options={[
        {value: "recent", label: "Newest"},
        {value: "name", label: "Name"},
      ]}
      value="recent"
      onChange={setValue}
    />
    <Selector
      label="View"
      isLabelHidden
      variant="ghost"
      options={[
        {value: "list", label: "List"},
        {value: "grid", label: "Grid"},
      ]}
      value="list"
      onChange={setValue}
    />
    <IconButton label="Search" icon="search" variant="ghost" />
  </HStack>
</ScrollView>
`,
    },
    {
      label: "iOS pop-up menu",
      code: `
// iOS only.
import {Selector} from '@astryxdesign/react-native';

// SelectorListPreview is the doc site’s static drawing of the open list; in an app it opens from the Selector.
<>
  <Selector
    label="Fruit"
    options={[
      {value: "apple", label: "Apple"},
      {value: "orange", label: "Orange"},
      {value: "banana", label: "Banana"},
    ]}
    value="orange"
    isLabelHidden
    onChange={setValue}
    menuStyle="popUp"
  />
  <SelectorListPreview
    label="Fruit"
    options={[
      {value: "apple", label: "Apple"},
      {value: "orange", label: "Orange"},
      {value: "banana", label: "Banana"},
    ]}
    value="orange"
    onChange={setValue}
    isOver
  />
</>
`,
    },
    {
      label: "Android bottom sheet",
      code: `
// Android only.
import {Selector} from '@astryxdesign/react-native';

<Selector
  label="Fruit"
  options={[
    {value: "apple", label: "Apple"},
    {value: "orange", label: "Orange"},
    {value: "banana", label: "Banana"},
  ]}
  value="orange"
  onChange={setValue}
  menuStyle="bottomSheet"
/>
`,
    },
  ],
};
