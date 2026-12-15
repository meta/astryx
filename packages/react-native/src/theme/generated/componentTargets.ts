// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's theme data (scripts/theme/themes.config.mjs names the themes).
// Source: @astryxdesign/core 0.7.25, @astryxdesign/theme-neutral 0.7.25, @astryxdesign/theme-stone 0.7.25, @astryxdesign/theme-matcha 0.7.25, @astryxdesign/theme-gothic 0.7.25, @astryxdesign/theme-chocolate 0.7.25, @astryxdesign/theme-butter 0.7.25, @astryxdesign/theme-y2k 0.7.25 (build-time devDependencies of the repository's doc app).
// Component-override targets the runtime accepts: scripts/theme/component-overrides.mjs RN_TARGETS (upstream kebab target → PascalCase).
export const COMPONENT_OVERRIDE_TARGETS = [
  'Badge', // Badge
  'Banner', // Banner
  'Button', // Button, IconButton, ToggleButton (core renders both through Button)
  'Card', // Card, ClickableCard, SelectableCard (core renders both through Card)
  'ComplexSelector', // ComplexSelector (selector trigger)
  'DateInput', // DateInput (field box)
  'Field', // Field (root)
  'FieldStatus', // FieldStatus
  'Heading', // Heading
  'InputGroup', // InputGroup (group frame: the border and fill its members share)
  'InputGroupText', // InputGroupText (addon box and its divider)
  'MultiSelector', // MultiSelector (selector trigger)
  'NumberInput', // NumberInput (field box)
  'ProgressBar', // ProgressBar
  'ProgressBarFill', // ProgressBar (fill)
  'ProgressBarMark', // ProgressBar (marks)
  'ProgressBarTrack', // ProgressBar (track)
  'Section', // Section
  'SegmentedControl', // SegmentedControl
  'SegmentedControlItem', // SegmentedControlItem
  'Selector', // Selector (selector trigger)
  'Switch', // Switch
  'Text', // Text
  'TextArea', // TextArea (field box)
  'TextInput', // TextInput (field box)
  'TimeInput', // TimeInput (field box)
  'Tokenizer', // Tokenizer (field box)
  'TopNavHeading', // TopNavHeading
  'TopNavItem', // TopNavItem
  'Typeahead', // Typeahead (field box)
] as const;

export type ComponentOverrideTarget =
  (typeof COMPONENT_OVERRIDE_TARGETS)[number];
