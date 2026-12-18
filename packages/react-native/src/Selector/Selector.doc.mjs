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
    description: "A dropdown selector for choosing a single value from a list of options. Supports labels, validation, descriptions, and required/optional states. Use it in forms and settings when presenting a moderate number of options. With hasSearch, the open list has a search field that filters the options (core’s keyboard typeahead on the closed trigger is web-only).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- options take option objects only: core’s plain strings, dividers ({type: \"divider\"}) and sections ({type: \"section\"}) have no portable form, and an option’s description, icon and secondary control are web-only (upstream additions).\n- renderOption and renderValue are web-only (render functions returning web UI); rows always show the option label.\n- Clearing reports \"\" through onChange; core reports null (the portable callback takes a string).\n- No keyboard typeahead on the closed trigger and no arrow-key highlight in the panel (core’s hardware-keyboard model).\n- iOS menuStyle=\"popUp\" opens the drawn panel over the control but does not move the selected row over the trigger as UIKit does.\n- iOS system menu (SystemMenuProvider with the platform package): only a pullDown or popUp list of at most 8 options with no search, no clear button and not loading opens as UIKit’s menu (both styles anchor UIKit’s menu at the control; UIKit’s pop-up title-changing button is not used, since the control is Astryx’s); longer, searchable or clearable lists keep the drawn panel.\n- Read-only is not conveyed to screen readers (React Native has no read-only state); the trigger only stops opening.\n- disabledMessage shows on a long press and is the accessibility hint; core shows it on hover/keyboard focus.\n- Without a LayerProvider the panel is drawn in place under the control: no flip, no clamp, no outside-tap dismissal.\n- The open anchored list is an accessibility modal on iOS (the layer host takes accessibilityViewIsModal; focus moves to the selected row, escape closes it). TalkBack has no sibling-modal equivalent here, so on Android the page beside the list stays reachable; whether VoiceOver stays inside was checked in the simulator’s accessibility tree, not heard on a device.\n\nNative additions: iOS system menu.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide a visible label so users understand what they are selecting.",
      },
      {
        guidance: true,
        description: "Use sections and dividers to organize options when the list exceeds ~8 items.",
      },
      {
        guidance: true,
        description: "Pass options as data. Do not pass SelectorOption directly as JSX children (core’s renderOption, for custom rows, is web-only).",
      },
      {
        guidance: true,
        description: "Set a meaningful placeholder that hints at the expected selection (e.g. \"Choose a country\" not \"Select...\").",
      },
      {
        guidance: true,
        description: "Use inside InputGroup only when the selector needs a short prefix or suffix addon as part of one decorated input surface.",
      },
      {
        guidance: true,
        description: "Use variant=\"secondary\" when a selector sits in a nav or toolbar beside secondary buttons or a segmented control, so it shares their treatment instead of reading as a form field. Use variant=\"ghost\" when a selector sits in a toolbar with ghost buttons. If validation status is needed there, prefer statusVariant=\"tooltip\" so the toolbar height stays compact.",
      },
      {
        guidance: true,
        description: "Use presentation=\"adaptive\" when the selector should become a bottom sheet on compact touch screens.",
      },
      {
        guidance: false,
        description: "Use for action menus; use Dropdown Menu for triggering commands or navigation.",
      },
      {
        guidance: false,
        description: "Use when there are only two options; use a SegmentedControl or radio buttons instead.",
      },
      {
        guidance: false,
        description: "Use Selector for navigation; links should be links, not dropdown options.",
      },
      {
        guidance: false,
        description: "Use for yes/no or on/off choices; use Switch or CheckboxInput instead.",
      },
      {
        guidance: false,
        description: "Put more than ~20 options without sections; consider Typeahead for large lists.",
      },
      {
        guidance: false,
        description: "Wrap a disabled Selector in Tooltip to explain why it is disabled. Use the disabledMessage prop, which attaches the reason to the trigger itself.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for accessibility.",
      required: true,
    },
    {
      name: "options",
      type: "ReadonlyArray<SelectorOptionData>",
      description: "Array of items: strings, objects with value/label/description/icon/disabled, dividers ({type: \"divider\"}), or sections ({type: \"section\", title, options}).",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "Currently selected value.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when the selection changes.",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Shows a clear (×) button when a value is selected. When true, onChange also accepts null to signal the user cleared the selection.",
      default: "false",
    },
    {
      name: "hasSearch",
      type: "boolean",
      description: "Whether to show a search input for filtering options. As the user types, the match count (or \"No results found\") is announced to screen readers via a polite live region. The search field has built-in affordances: a leading magnifier icon and, once a query is typed, a trailing clear (✕) button that resets the query and returns focus to the input.",
      default: "false",
    },
    {
      name: "searchPlaceholder",
      type: "string",
      description: "Placeholder text for the search input.",
      default: "'Search...'",
    },
    {
      name: "emptyText",
      type: "string",
      description: "Content shown in the dropdown panel when there are no options to show, and announced when the panel opens. Not shown while isLoading.",
      default: "'No options'",
    },
    {
      name: "emptySearchText",
      type: "string",
      description: "Content shown in the dropdown panel when a search query matches no options, and announced at the same time.",
      default: "'No results found'",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when no value is selected.",
      default: "'Select...'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size variant for the selector.",
      default: "'md'",
    },
    {
      name: "variant",
      type: "'input' | 'secondary' | 'ghost'",
      description: "Visual trigger style. input is the bordered input treatment for forms; secondary matches the secondary buttons of the active theme (borderless and neutral-filled by default) for navs and toolbars; ghost is borderless and transparent, matching ghost buttons for toolbar usage.",
      default: "'input'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the selector.",
      default: "false",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Makes the selector read-only: the selected value stays visible, focusable, and included in form submission. The selection surface, clear action, and disclosure indicator are removed. Unlike isDisabled, the control is not dimmed. isDisabled takes precedence when both are set.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the selector is disabled. With isDisabled, shows the reason as a tooltip, which stays focusable like every disabled selector; activation stays blocked. Use this instead of wrapping a disabled Selector in Tooltip.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Helper text displayed below the label.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Marks the field as optional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Marks the field as required.",
      default: "false",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "Validation status with an optional message.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the bordered input and is only valid for the input variant; secondary and ghost selectors detach attached status messages by default. Use tooltip for compact toolbar controls.",
    },
    {
      name: "indicatorPosition",
      type: "'start' | 'end'",
      description: "Which logical edge of the option row carries a rendered selection mark. An empty mark consumes no space, so selected and unselected labels may shift or have different available width. end is the house convention shared with Typeahead and CommandPalette.",
      default: "'end'",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon displayed at the start of the selector trigger.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Shows a loading spinner in the trigger.",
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
