// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's theme data (scripts/theme/themes.config.mjs names the themes).
// Source: @astryxdesign/core 0.7.25, @astryxdesign/theme-neutral 0.7.25, @astryxdesign/theme-stone 0.7.25, @astryxdesign/theme-matcha 0.7.25, @astryxdesign/theme-gothic 0.7.25, @astryxdesign/theme-chocolate 0.7.25, @astryxdesign/theme-butter 0.7.25, @astryxdesign/theme-y2k 0.7.25 (build-time devDependencies).
// Theme: butter from @astryxdesign/theme-butter.
import type {ThemeDefinition} from './Tokens';

// Strings the theme's component report repeats, each written once (repeatedStrings in the generator).
const S0 = 'base';
const S1 = 'badge';
const S2 = 'fontFamily';
const S3 = 'level:1';
const S4 = 'heading';
const S5 = 'var(--font-family-heading)';
const S6 = 'fontSize';
const S7 = 'fontWeight';
const S8 = 'lineHeight';
const S9 = 'level:2';
const S10 = 'level:3';
const S11 = 'level:4';
const S12 = 'level:5';
const S13 = 'level:6';
const S14 = 'type:display-1';
const S15 = 'var(--text-display-1-size)';
const S16 = 'var(--text-display-1-leading)';
const S17 = 'type:display-2';
const S18 = 'var(--text-display-2-size)';
const S19 = 'var(--text-display-2-leading)';
const S20 = 'type:display-3';
const S21 = 'var(--text-display-3-size)';
const S22 = 'var(--text-display-3-leading)';
const S23 = 'type:body';
const S24 = 'text';
const S25 = 'var(--font-family-body)';
const S26 = 'type:large';
const S27 = 'type:label';
const S28 = 'type:code';
const S29 = 'type:supporting';
const S30 = 'color';
const S31 = 'top-nav-heading';
const S32 = '#fdee8cff';
const S33 = '#225bffff';
const S34 = '--color-text-primary';
const S35 = 'top-nav-item';
const S36 = 'selected';
const S37 = '#194ce8ff';
const S38 = 'borderColor';
const S39 = 'variant:secondary';
const S40 = 'button';
const S41 = 'backgroundColor';
const S42 = 'variant:destructive';
const S43 = 'variant:info';
const S44 = '#4d82ffff';
const S45 = '#1d1c11ff';
const S46 = 'variant:neutral';
const S47 = 'variant:success';
const S48 = '#7bbf7aff';
const S49 = 'variant:warning';
const S50 = '#dfcf5bff';
const S51 = 'variant:error';
const S52 = '#e56241ff';
const S53 = 'status:info';
const S54 = 'banner';
const S55 = 'status:success';
const S56 = 'status:warning';
const S57 = 'status:error';
const S58 = 'card';
const S59 = '--color-text-secondary';
const S60 = '#605f52ff';
const S61 = 'variant:blue';
const S62 = 'variant:cyan';
const S63 = 'variant:gray';
const S64 = 'variant:green';
const S65 = 'variant:orange';
const S66 = 'variant:pink';
const S67 = 'variant:purple';
const S68 = 'variant:red';
const S69 = 'variant:teal';
const S70 = 'variant:yellow';
const S71 = 'variant:muted';
const S72 = '#f3f2e2ff';
const S73 = '#adac9eff';
const S74 = 'variant:default';
const S75 = 'type:success';
const S76 = 'field-status';
const S77 = 'type:warning';
const S78 = 'type:error';
const S79 = '--color-border-success';
const S80 = 'text-input';
const S81 = '#4a984aff';
const S82 = '--color-icon-success';
const S83 = '--color-border-warning';
const S84 = '#958500ff';
const S85 = '--color-icon-warning';
const S86 = '--color-border-error';
const S87 = '--color-icon-error';
const S88 = 'text-area';
const S89 = 'number-input';
const S90 = 'date-input';
const S91 = 'time-input';
const S92 = 'selector';
const S93 = 'variant:secondary :not(.astryx-input-group *)';
const S94 = 'multi-selector';
const S95 = 'complex-selector';
const S96 = 'typeahead';
const S97 = 'tokenizer';
const S98 = 'unmapped';
const S99 =
  ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary';
const S100 =
  'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state';
const S101 = 'item';
const S102 = 'light-dark(#4a4732, #605f52)';
const S103 =
  ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary';
const S104 =
  'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state';
const S105 = 'no React Native component draws this target';
const S106 = 'light-dark(#725538, #f0edd4)';
const S107 = 'tree-list-item';
const S108 = 'variant:number';
const S109 = 'citation';
const S110 = 'file-input';
const S111 = 'light-dark(#1d1c11, #f3f2e2)';
const S112 = 'light-dark(#605f52, #adac9e)';
const S113 = '--color-text-accent';
const S114 = 'light-dark(#225bff, #fdee8c)';
const S115 = 'hover';
const S116 = ':hover backgroundColor';
const S117 =
  "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)";
const S118 = 'light-dark(#225bff14, #fdee8c14)';
const S119 =
  'no React Native part of this component reads this custom property';
const S120 = '#194ce8';
const S121 = 'variant:section';
const S122 = 'section';
const S123 = 'computed';
const S124 = 'a computed colour React Native cannot express';
const S125 = 'progress-bar-fill';
const S126 = 'light-dark(var(--color-text-secondary), #d6d3b8)';
const S127 =
  ':hover:not([data-disabled], [data-readonly], .astryx-input-group *) backgroundColor';
const S128 = 'variant:input';
const S129 = 'clickable-card';
const S130 = 'selectable-card';
const S131 = 'variant:surface';
const S132 = 'app-shell';
const S133 = 'app-shell-header';
const S134 = 'app-shell-sidenav';
const S135 = 'layout-panel';
const S136 = 'layout-content';
const S137 = 'code';
const S138 = 'avatar';
const S139 = 'avatar-group-overflow';
const S140 = 'segmented-control-item';
const S141 = 'progress:not-started';
const S142 = 'step-indicator';
const S143 =
  'selector :nth-child(even of :not([data-expansion-panel])) has no React Native state';
const S144 = 'striped';
const S145 = 'table-row';
const S146 = 'banner-content';
const S147 = 'input-group-text';
const S148 = 'date-range-input';
const S149 = 'date-time-input-date-segment';
const S150 = 'date-time-input-time-segment';
const S151 = 'selector-popup';
const S152 = 'multi-selector-popup';
const S153 = 'dropdown-menu';
const S154 = 'dropdown-menu-radio';
const S155 = 'context-menu';
const S156 = 'popover';
const S157 = 'hover-card';
const S158 = 'dialog';
const S159 = 'drawer';
const S160 = 'bottom-sheet';
const S161 = 'chat-composer-drawer';

export const butterTheme: ThemeDefinition = {
  adaptations: [
    {
      dark: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2727,
            size: 44,
          },
          display3: {
            leading: 1.2222,
            size: 36,
          },
          heading1: {
            leading: 1.3793,
            size: 29,
          },
          heading2: {
            leading: 1.3333,
            size: 24,
          },
          heading3: {
            leading: 1.4,
            size: 20,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.5385,
            size: 13,
          },
          heading6: {
            leading: 1.4545,
            size: 11,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4,
            size: 20,
          },
          size: {
            base: 16,
            lg: 20,
            s2xl: 29,
            s2xs: 9,
            s3xl: 36,
            s3xs: 7,
            s4xl: 44,
            s4xs: 6,
            sm: 13,
            xl: 24,
            xs: 11,
          },
          supporting: {
            leading: 1.5385,
            size: 13,
          },
        },
      },
      light: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2727,
            size: 44,
          },
          display3: {
            leading: 1.2222,
            size: 36,
          },
          heading1: {
            leading: 1.3793,
            size: 29,
          },
          heading2: {
            leading: 1.3333,
            size: 24,
          },
          heading3: {
            leading: 1.4,
            size: 20,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.5385,
            size: 13,
          },
          heading6: {
            leading: 1.4545,
            size: 11,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4,
            size: 20,
          },
          size: {
            base: 16,
            lg: 20,
            s2xl: 29,
            s2xs: 9,
            s3xl: 36,
            s3xs: 7,
            s4xl: 44,
            s4xs: 6,
            sm: 13,
            xl: 24,
            xs: 11,
          },
          supporting: {
            leading: 1.5385,
            size: 13,
          },
        },
      },
      when: {
        pointer: 'coarse',
        widthBelow: 1024,
      },
    },
  ],
  componentReport: {
    approximations: [
      {
        note: 'height → minHeight: a fixed height would clip words grown with the text-size setting (no caps)',
        property: 'height',
        rule: S0,
        target: S1,
        value: '30px',
      },
    ],
    equivalent: [
      {
        property: S2,
        rule: S3,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S3,
        target: S4,
        value: 'var(--text-heading-1-size)',
      },
      {
        property: S7,
        rule: S3,
        target: S4,
        value: 'var(--text-heading-1-weight)',
      },
      {
        property: S8,
        rule: S3,
        target: S4,
        value: 'var(--text-heading-1-leading)',
      },
      {
        property: S2,
        rule: S9,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S9,
        target: S4,
        value: 'var(--text-heading-2-size)',
      },
      {
        property: S7,
        rule: S9,
        target: S4,
        value: 'var(--text-heading-2-weight)',
      },
      {
        property: S8,
        rule: S9,
        target: S4,
        value: 'var(--text-heading-2-leading)',
      },
      {
        property: S2,
        rule: S10,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S10,
        target: S4,
        value: 'var(--text-heading-3-size)',
      },
      {
        property: S7,
        rule: S10,
        target: S4,
        value: 'var(--text-heading-3-weight)',
      },
      {
        property: S8,
        rule: S10,
        target: S4,
        value: 'var(--text-heading-3-leading)',
      },
      {
        property: S2,
        rule: S11,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S11,
        target: S4,
        value: 'var(--text-heading-4-size)',
      },
      {
        property: S7,
        rule: S11,
        target: S4,
        value: 'var(--text-heading-4-weight)',
      },
      {
        property: S8,
        rule: S11,
        target: S4,
        value: 'var(--text-heading-4-leading)',
      },
      {
        property: S2,
        rule: S12,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S12,
        target: S4,
        value: 'var(--text-heading-5-size)',
      },
      {
        property: S7,
        rule: S12,
        target: S4,
        value: 'var(--text-heading-5-weight)',
      },
      {
        property: S8,
        rule: S12,
        target: S4,
        value: 'var(--text-heading-5-leading)',
      },
      {
        property: S2,
        rule: S13,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S13,
        target: S4,
        value: 'var(--text-heading-6-size)',
      },
      {
        property: S7,
        rule: S13,
        target: S4,
        value: 'var(--text-heading-6-weight)',
      },
      {
        property: S8,
        rule: S13,
        target: S4,
        value: 'var(--text-heading-6-leading)',
      },
      {
        property: S2,
        rule: S14,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S14,
        target: S4,
        value: S15,
      },
      {
        property: S8,
        rule: S14,
        target: S4,
        value: S16,
      },
      {
        property: S2,
        rule: S17,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S17,
        target: S4,
        value: S18,
      },
      {
        property: S8,
        rule: S17,
        target: S4,
        value: S19,
      },
      {
        property: S2,
        rule: S20,
        target: S4,
        value: S5,
      },
      {
        property: S6,
        rule: S20,
        target: S4,
        value: S21,
      },
      {
        property: S8,
        rule: S20,
        target: S4,
        value: S22,
      },
      {
        property: S2,
        rule: S23,
        target: S24,
        value: S25,
      },
      {
        property: S6,
        rule: S23,
        target: S24,
        value: 'var(--text-body-size)',
      },
      {
        property: S8,
        rule: S23,
        target: S24,
        value: 'var(--text-body-leading)',
      },
      {
        property: S2,
        rule: S26,
        target: S24,
        value: S25,
      },
      {
        property: S6,
        rule: S26,
        target: S24,
        value: 'var(--text-large-size)',
      },
      {
        property: S8,
        rule: S26,
        target: S24,
        value: 'var(--text-large-leading)',
      },
      {
        property: S2,
        rule: S27,
        target: S24,
        value: S25,
      },
      {
        property: S6,
        rule: S27,
        target: S24,
        value: 'var(--text-label-size)',
      },
      {
        property: S8,
        rule: S27,
        target: S24,
        value: 'var(--text-label-leading)',
      },
      {
        property: S2,
        rule: S28,
        target: S24,
        value: 'var(--font-family-code)',
      },
      {
        property: S6,
        rule: S28,
        target: S24,
        value: 'var(--text-code-size)',
      },
      {
        property: S8,
        rule: S28,
        target: S24,
        value: 'var(--text-code-leading)',
      },
      {
        property: S2,
        rule: S29,
        target: S24,
        value: S25,
      },
      {
        property: S6,
        rule: S29,
        target: S24,
        value: 'var(--text-supporting-size)',
      },
      {
        property: S8,
        rule: S29,
        target: S24,
        value: 'var(--text-supporting-leading)',
      },
      {
        property: S6,
        rule: S14,
        target: S24,
        value: S15,
      },
      {
        property: S8,
        rule: S14,
        target: S24,
        value: S16,
      },
      {
        property: S6,
        rule: S17,
        target: S24,
        value: S18,
      },
      {
        property: S8,
        rule: S17,
        target: S24,
        value: S19,
      },
      {
        property: S6,
        rule: S20,
        target: S24,
        value: S21,
      },
      {
        property: S8,
        rule: S20,
        target: S24,
        value: S22,
      },
    ],
    literals: [
      {
        property: S30,
        rule: S0,
        target: S31,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S34,
        rule: S0,
        target: S31,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S30,
        rule: S0,
        target: S35,
        value: {
          dark: '#fdee8ccc',
          light: S33,
        },
      },
      {
        property: S30,
        rule: S36,
        target: S35,
        value: {
          dark: S32,
          light: S37,
        },
      },
      {
        property: S38,
        rule: S39,
        target: S40,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S30,
        rule: S39,
        target: S40,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S30,
        rule: 'variant:ghost',
        target: S40,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S41,
        rule: S42,
        target: S40,
        value: {
          dark: '#ffb09bff',
          light: '#ffd9cfff',
        },
      },
      {
        property: S30,
        rule: S42,
        target: S40,
        value: {
          dark: '#6f1400ff',
          light: '#3b0200ff',
        },
      },
      {
        property: S41,
        rule: S43,
        target: S1,
        value: S44,
      },
      {
        property: S30,
        rule: S43,
        target: S1,
        value: S45,
      },
      {
        property: S41,
        rule: S46,
        target: S1,
        value: S32,
      },
      {
        property: S30,
        rule: S46,
        target: S1,
        value: S37,
      },
      {
        property: S41,
        rule: S47,
        target: S1,
        value: S48,
      },
      {
        property: S30,
        rule: S47,
        target: S1,
        value: S45,
      },
      {
        property: S41,
        rule: S49,
        target: S1,
        value: S50,
      },
      {
        property: S30,
        rule: S49,
        target: S1,
        value: S45,
      },
      {
        property: S41,
        rule: S51,
        target: S1,
        value: S52,
      },
      {
        property: S30,
        rule: S51,
        target: S1,
        value: S45,
      },
      {
        property: '--color-info-muted',
        rule: S53,
        target: S54,
        value: S44,
      },
      {
        property: '--color-on-info-muted',
        rule: S53,
        target: S54,
        value: S45,
      },
      {
        property: '--color-success-muted',
        rule: S55,
        target: S54,
        value: S48,
      },
      {
        property: '--color-on-success-muted',
        rule: S55,
        target: S54,
        value: S45,
      },
      {
        property: '--color-warning-muted',
        rule: S56,
        target: S54,
        value: S50,
      },
      {
        property: '--color-on-warning-muted',
        rule: S56,
        target: S54,
        value: S45,
      },
      {
        property: '--color-error-muted',
        rule: S57,
        target: S54,
        value: S52,
      },
      {
        property: '--color-on-error-muted',
        rule: S57,
        target: S54,
        value: S45,
      },
      {
        property: S34,
        rule: S43,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S43,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S47,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S47,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S49,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S49,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S51,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S51,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S61,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S61,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S62,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S62,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S63,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S63,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S64,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S64,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S65,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S65,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S66,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S66,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S67,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S67,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S68,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S68,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S69,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S69,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S70,
        target: S58,
        value: S45,
      },
      {
        property: S59,
        rule: S70,
        target: S58,
        value: S60,
      },
      {
        property: S34,
        rule: S71,
        target: S58,
        value: {
          dark: S72,
          light: S45,
        },
      },
      {
        property: S59,
        rule: S71,
        target: S58,
        value: {
          dark: S73,
          light: S60,
        },
      },
      {
        property: S34,
        rule: S74,
        target: S58,
        value: {
          dark: S72,
          light: S45,
        },
      },
      {
        property: S59,
        rule: S74,
        target: S58,
        value: {
          dark: S73,
          light: S60,
        },
      },
      {
        property: S41,
        rule: S0,
        target: 'progress-bar-track',
        value: {
          dark: '#725538ff',
          light: '#e5e3d4ff',
        },
      },
      {
        property: S41,
        rule: S75,
        target: S76,
        value: S48,
      },
      {
        property: S30,
        rule: S75,
        target: S76,
        value: S45,
      },
      {
        property: S41,
        rule: S77,
        target: S76,
        value: S50,
      },
      {
        property: S30,
        rule: S77,
        target: S76,
        value: S45,
      },
      {
        property: S41,
        rule: S78,
        target: S76,
        value: S52,
      },
      {
        property: S30,
        rule: S78,
        target: S76,
        value: S45,
      },
      {
        property: S79,
        rule: S55,
        target: S80,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S80,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S80,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S80,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S80,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S80,
        value: S52,
      },
      {
        property: S79,
        rule: S55,
        target: S88,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S88,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S88,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S88,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S88,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S88,
        value: S52,
      },
      {
        property: S79,
        rule: S55,
        target: S89,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S89,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S89,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S89,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S89,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S89,
        value: S52,
      },
      {
        property: S79,
        rule: S55,
        target: S90,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S90,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S90,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S90,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S90,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S90,
        value: S52,
      },
      {
        property: S79,
        rule: S55,
        target: S91,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S91,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S91,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S91,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S91,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S91,
        value: S52,
      },
      {
        property: S79,
        rule: S55,
        target: S92,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S92,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S92,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S92,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S92,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S92,
        value: S52,
      },
      {
        property: S38,
        rule: S93,
        target: S92,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S30,
        rule: S93,
        target: S92,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S79,
        rule: S55,
        target: S94,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S94,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S94,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S94,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S94,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S94,
        value: S52,
      },
      {
        property: S38,
        rule: S93,
        target: S94,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S30,
        rule: S93,
        target: S94,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S38,
        rule: S39,
        target: S95,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S30,
        rule: S39,
        target: S95,
        value: {
          dark: S32,
          light: S33,
        },
      },
      {
        property: S79,
        rule: S55,
        target: S96,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S96,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S96,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S96,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S96,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S96,
        value: S52,
      },
      {
        property: S79,
        rule: S55,
        target: S97,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S82,
        rule: S55,
        target: S97,
        value: {
          dark: S48,
          light: S81,
        },
      },
      {
        property: S83,
        rule: S56,
        target: S97,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S85,
        rule: S56,
        target: S97,
        value: {
          dark: S50,
          light: S84,
        },
      },
      {
        property: S86,
        rule: S57,
        target: S97,
        value: S52,
      },
      {
        property: S87,
        rule: S57,
        target: S97,
        value: S52,
      },
    ],
    unsupported: [
      {
        kind: S98,
        property: ':where(.astryx-chat-composer *) borderRadius',
        reason:
          'selector :where(.astryx-chat-composer *) has no React Native state',
        rule: S0,
        target: 'chat-send-button',
        value: '16px',
      },
      {
        kind: S98,
        property: S99,
        reason: S100,
        rule: S36,
        target: S101,
        value: S102,
      },
      {
        kind: S98,
        property: S103,
        reason: S104,
        rule: S36,
        target: S101,
        value: S102,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S36,
        target: S101,
        value: S106,
      },
      {
        kind: S98,
        property: S99,
        reason: S100,
        rule: S36,
        target: S107,
        value: S102,
      },
      {
        kind: S98,
        property: S103,
        reason: S104,
        rule: S36,
        target: S107,
        value: S102,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S36,
        target: S107,
        value: S106,
      },
      {
        kind: S98,
        property: S99,
        reason: S100,
        rule: S108,
        target: S109,
        value: S102,
      },
      {
        kind: S98,
        property: S103,
        reason: S104,
        rule: S108,
        target: S109,
        value: S102,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S108,
        target: S109,
        value: S106,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: 'mode:dropzone',
        target: S110,
        value: S106,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S110,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S110,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S110,
        value: S114,
      },
      {
        kind: S115,
        property: S116,
        reason: S117,
        rule: S36,
        target: S35,
        value: 'var(--color-overlay-hover)',
      },
      {
        kind: S115,
        property: S116,
        reason: S117,
        rule: S39,
        target: S40,
        value: S118,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S61,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S62,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S63,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S64,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S65,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S66,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S67,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S68,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S69,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S70,
        target: S58,
        value: S120,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S71,
        target: S58,
        value: S114,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S74,
        target: S58,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S121,
        target: S122,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S121,
        target: S122,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S121,
        target: S122,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S71,
        target: S122,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S71,
        target: S122,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S71,
        target: S122,
        value: S114,
      },
      {
        kind: S123,
        property: S41,
        reason: S124,
        rule: S46,
        target: S125,
        value: S126,
      },
      {
        kind: S123,
        property: S41,
        reason: S124,
        rule: 'variant:disabled',
        target: S125,
        value: S126,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S80,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S80,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S80,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S88,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S88,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S88,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S89,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S89,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S89,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S90,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S90,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S90,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S91,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S91,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S91,
        value: S114,
      },
      {
        kind: S115,
        property: S127,
        reason: S117,
        rule: S39,
        target: S92,
        value: S118,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S128,
        target: S92,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S128,
        target: S92,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S128,
        target: S92,
        value: S114,
      },
      {
        kind: S115,
        property: S127,
        reason: S117,
        rule: S39,
        target: S94,
        value: S118,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S128,
        target: S94,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S128,
        target: S94,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S128,
        target: S94,
        value: S114,
      },
      {
        kind: S115,
        property:
          ':hover:not(:has(> :is(:disabled, [aria-disabled="true"]))) backgroundColor',
        reason: S117,
        rule: S39,
        target: S95,
        value: S118,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S96,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S96,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S96,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S97,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S97,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S97,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S74,
        target: S129,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S74,
        target: S129,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S74,
        target: S129,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S71,
        target: S129,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S71,
        target: S129,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S71,
        target: S129,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S74,
        target: S130,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S74,
        target: S130,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S74,
        target: S130,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S71,
        target: S130,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S71,
        target: S130,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S71,
        target: S130,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S131,
        target: S132,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S131,
        target: S132,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S131,
        target: S132,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S121,
        target: S132,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S121,
        target: S132,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S121,
        target: S132,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S131,
        target: S133,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S131,
        target: S133,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S131,
        target: S133,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S131,
        target: S134,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S131,
        target: S134,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S131,
        target: S134,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S135,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S135,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S135,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S136,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S136,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S136,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S137,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S137,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S137,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S138,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S138,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S138,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S139,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S139,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S139,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S36,
        target: S140,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S36,
        target: S140,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S36,
        target: S140,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S141,
        target: S142,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S141,
        target: S142,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S141,
        target: S142,
        value: S114,
      },
      {
        kind: S98,
        property:
          ':nth-child(even of :not([data-expansion-panel])) --color-text-primary',
        reason: S143,
        rule: S144,
        target: S145,
        value: S111,
      },
      {
        kind: S98,
        property:
          ':nth-child(even of :not([data-expansion-panel])) --color-text-secondary',
        reason: S143,
        rule: S144,
        target: S145,
        value: S112,
      },
      {
        kind: S98,
        property:
          ':nth-child(even of :not([data-expansion-panel])) --color-text-accent',
        reason: S143,
        rule: S144,
        target: S145,
        value: S114,
      },
      {
        kind: S98,
        property: ':nth-child(even of :not([data-expansion-panel])) color',
        reason: S143,
        rule: S144,
        target: S145,
        value: 'var(--color-text-primary)',
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S146,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S146,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S146,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S119,
        rule: S0,
        target: S147,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S119,
        rule: S0,
        target: S147,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S119,
        rule: S0,
        target: S147,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S148,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S148,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S148,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S149,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S149,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S149,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S150,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S150,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S150,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S151,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S151,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S151,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S152,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S152,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S152,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S153,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S153,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S153,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S154,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S154,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S154,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S155,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S155,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S155,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S156,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S156,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S156,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S157,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S157,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S157,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S158,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S158,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S158,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S159,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S159,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S159,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S160,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S160,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S160,
        value: S114,
      },
      {
        kind: S98,
        property: S34,
        reason: S105,
        rule: S0,
        target: S161,
        value: S111,
      },
      {
        kind: S98,
        property: S59,
        reason: S105,
        rule: S0,
        target: S161,
        value: S112,
      },
      {
        kind: S98,
        property: S113,
        reason: S105,
        rule: S0,
        target: S161,
        value: S114,
      },
    ],
  },
  components: {
    Badge: [
      {
        root: {
          minHeight: 30,
          paddingHorizontal: '$space.s3',
          paddingVertical: 0,
        },
        when: {},
      },
      {
        root: {
          backgroundColor: '#4d82ffff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'info',
        },
      },
      {
        root: {
          backgroundColor: '#fdee8cff',
        },
        text: {
          color: '#194ce8ff',
        },
        when: {
          variant: 'neutral',
        },
      },
      {
        root: {
          backgroundColor: '#7bbf7aff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'success',
        },
      },
      {
        root: {
          backgroundColor: '#dfcf5bff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '#e56241ff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'error',
        },
      },
    ],
    Banner: [
      {
        root: {
          backgroundColor: '#4d82ffff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'info',
        },
      },
      {
        root: {
          backgroundColor: '#7bbf7aff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'success',
        },
      },
      {
        root: {
          backgroundColor: '#dfcf5bff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '#e56241ff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    Button: [
      {
        root: {
          paddingHorizontal: '$space.s4',
        },
        when: {},
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          variant: 'secondary',
        },
      },
      {
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          variant: 'ghost',
        },
      },
      {
        root: {
          backgroundColor: {
            dark: '#ffb09bff',
            light: '#ffd9cfff',
          },
        },
        text: {
          color: {
            dark: '#6f1400ff',
            light: '#3b0200ff',
          },
        },
        when: {
          variant: 'destructive',
        },
      },
    ],
    Card: [
      {
        root: {
          borderRadius: '$radius.container',
          padding: '$space.s4',
        },
        when: {},
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'info',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'success',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'warning',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'error',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'blue',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'cyan',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'gray',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'green',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'orange',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'pink',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'purple',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'red',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'teal',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'yellow',
        },
      },
      {
        scope: {
          'color.textPrimary': {
            dark: '#f3f2e2ff',
            light: '#1d1c11ff',
          },
          'color.textSecondary': {
            dark: '#adac9eff',
            light: '#605f52ff',
          },
        },
        when: {
          variant: 'muted',
        },
      },
      {
        scope: {
          'color.textPrimary': {
            dark: '#f3f2e2ff',
            light: '#1d1c11ff',
          },
          'color.textSecondary': {
            dark: '#adac9eff',
            light: '#605f52ff',
          },
        },
        when: {
          variant: 'default',
        },
      },
    ],
    ComplexSelector: [
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          variant: 'secondary',
        },
      },
    ],
    DateInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    FieldStatus: [
      {
        root: {
          backgroundColor: '#7bbf7aff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          type: 'success',
        },
      },
      {
        root: {
          backgroundColor: '#dfcf5bff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          type: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '#e56241ff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          type: 'error',
        },
      },
    ],
    MultiSelector: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          inputGroup: 'false',
          variant: 'secondary',
        },
      },
    ],
    NumberInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    ProgressBarFill: [
      {
        root: {
          backgroundColor: '$color.success',
        },
        when: {
          variant: 'success',
        },
      },
      {
        root: {
          backgroundColor: '$color.warning',
        },
        when: {
          variant: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '$color.error',
        },
        when: {
          variant: 'error',
        },
      },
    ],
    ProgressBarMark: [
      {
        root: {
          backgroundColor: '$color.onSuccess',
        },
        when: {
          placement: 'fill',
          variant: 'success',
        },
      },
      {
        root: {
          backgroundColor: '$color.onWarning',
        },
        when: {
          placement: 'fill',
          variant: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '$color.onError',
        },
        when: {
          placement: 'fill',
          variant: 'error',
        },
      },
    ],
    ProgressBarTrack: [
      {
        root: {
          backgroundColor: {
            dark: '#725538ff',
            light: '#e5e3d4ff',
          },
        },
        when: {},
      },
    ],
    Section: [
      {
        root: {
          padding: '$space.s4',
        },
        when: {},
      },
    ],
    Selector: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          inputGroup: 'false',
          variant: 'secondary',
        },
      },
    ],
    Text: [
      {
        text: {
          fontFamily: [
            'Sarina',
            'Brush Script MT',
            'Snell Roundhand',
            'cursive',
          ],
        },
        when: {
          type: 'display-1',
        },
      },
      {
        text: {
          fontFamily: [
            'Sarina',
            'Brush Script MT',
            'Snell Roundhand',
            'cursive',
          ],
        },
        when: {
          type: 'display-2',
        },
      },
      {
        text: {
          fontFamily: [
            'Sarina',
            'Brush Script MT',
            'Snell Roundhand',
            'cursive',
          ],
        },
        when: {
          type: 'display-3',
        },
      },
    ],
    TextArea: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    TextInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    TimeInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    Tokenizer: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    TopNavHeading: [
      {
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {},
      },
    ],
    TopNavItem: [
      {
        text: {
          color: {
            dark: '#fdee8ccc',
            light: '#225bffff',
          },
        },
        when: {},
      },
      {
        root: {
          backgroundColor: 'transparent',
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#194ce8ff',
          },
        },
        when: {
          selected: 'true',
        },
      },
      {
        root: {
          backgroundColor: '$color.overlayPressed',
        },
        when: {
          pressed: 'true',
          selected: 'true',
        },
      },
    ],
    Typeahead: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
  },
  dark: {
    color: {
      accent: '#fdee8cff',
      accentMuted: '#fdee8c40',
      backgroundBlue: '#dbe1ffff',
      backgroundBody: '#261a13ff',
      backgroundCard: '#3a2a1fff',
      backgroundCyan: '#a9eff0ff',
      backgroundErrorInverted: '#e3193bff',
      backgroundGray: '#f0edd4ff',
      backgroundGreen: '#cdedccff',
      backgroundInverted: '#fdfbe4ff',
      backgroundMuted: '#3a2a1fff',
      backgroundOrange: '#ffdcb6ff',
      backgroundPink: '#ffd5fbff',
      backgroundPopover: '#3a2a1fff',
      backgroundPurple: '#f2daffff',
      backgroundRed: '#ffd9cfff',
      backgroundSurface: '#2e2117ff',
      backgroundTeal: '#b0f0d7ff',
      backgroundYellow: '#eedf75ff',
      border: '#f3f2e21a',
      borderBlue: '#bdc5ebff',
      borderControl: '#79786aff',
      borderCyan: '#8dd2d3ff',
      borderEmphasized: '#939184ff',
      borderError: '#ffb09bff',
      borderGray: '#d6d3b8ff',
      borderGreen: '#a8d4a6ff',
      borderInfo: '#81a9ffff',
      borderOrange: '#f2bd81ff',
      borderPink: '#f0b3e8ff',
      borderPurple: '#ddb9f6ff',
      borderRed: '#ffb09bff',
      borderSuccess: '#a8d4a6ff',
      borderTeal: '#94d3bbff',
      borderWarning: '#eedf75ff',
      borderYellow: '#bcae4eff',
      dataBlue1: '#dbecffff',
      dataBlue2: '#78beffff',
      dataBlue3: '#2694feff',
      dataBlue4: '#004cbcff',
      dataBlue5: '#02165eff',
      dataCategoricalBlue: '#0171e3ff',
      dataCategoricalBrown: '#965e03ff',
      dataCategoricalCyan: '#0171a4ff',
      dataCategoricalGreen: '#0b991fff',
      dataCategoricalIndigo: '#6f8affff',
      dataCategoricalOrange: '#eb6e00ff',
      dataCategoricalPink: '#f351c0ff',
      dataCategoricalPurple: '#6b1efdff',
      dataCategoricalRed: '#f5394fff',
      dataCategoricalTeal: '#08a3a3ff',
      dataGray1: '#f2f4f6ff',
      dataGray2: '#d0d3d6ff',
      dataGray3: '#b2b8beff',
      dataGray4: '#666a72ff',
      dataGray5: '#333338ff',
      dataNeutral: '#8c939bff',
      dataOrange1: '#ffe6cfff',
      dataOrange2: '#fdb876ff',
      dataOrange3: '#fd9537ff',
      dataOrange4: '#d66100ff',
      dataOrange5: '#a13f04ff',
      dataPink1: '#fce3f4ff',
      dataPink2: '#feade3ff',
      dataPink3: '#f989d3ff',
      dataPink4: '#d123a1ff',
      dataPink5: '#8e1073ff',
      dataPurple1: '#e8e8fbff',
      dataPurple2: '#b3b0feff',
      dataPurple3: '#9081ffff',
      dataPurple4: '#6b1efdff',
      dataPurple5: '#3e0697ff',
      dataRed1: '#fee4e6ff',
      dataRed2: '#ffb2b8ff',
      dataRed3: '#fb7d87ff',
      dataRed4: '#d31130ff',
      dataRed5: '#9d0519ff',
      dataShamrock1: '#d6fee4ff',
      dataShamrock2: '#8ef7aaff',
      dataShamrock3: '#24bb5eff',
      dataShamrock4: '#138546ff',
      dataShamrock5: '#0b603dff',
      dataTeal1: '#d7fcf8ff',
      dataTeal2: '#6ce6d8ff',
      dataTeal3: '#0db7afff',
      dataTeal4: '#0c9293ff',
      dataTeal5: '#08767dff',
      dataYellow1: '#fdf6baff',
      dataYellow2: '#fcec85ff',
      dataYellow3: '#fbce03ff',
      dataYellow4: '#d69804ff',
      dataYellow5: '#8a5001ff',
      error: '#ffc5b5ff',
      errorMuted: '#ffc5b540',
      iconAccent: '#fdee8cff',
      iconBlue: '#203a6cff',
      iconCyan: '#004649ff',
      iconDisabled: '#605f52ff',
      iconError: '#ffb09bff',
      iconGray: '#4a4732ff',
      iconGreen: '#063c0aff',
      iconInfo: '#81a9ffff',
      iconOrange: '#622e00ff',
      iconPink: '#6c0a68ff',
      iconPrimary: '#f3f2e2ff',
      iconPurple: '#52237bff',
      iconRed: '#6f1400ff',
      iconSecondary: '#adac9eff',
      iconSuccess: '#a8d4a6ff',
      iconTeal: '#00482dff',
      iconWarning: '#eedf75ff',
      iconYellow: '#443c00ff',
      info: '#81a9ffff',
      infoMuted: '#dbe1ffff',
      neutral: '#f3f2e21a',
      onAccent: '#1d1c11ff',
      onDark: '#ffffffff',
      onError: '#4c0700ff',
      onErrorMuted: '#ffd9cfff',
      onInfo: '#1d1c11ff',
      onInfoMuted: '#203a6cff',
      onLight: '#1d1c11ff',
      onSuccess: '#013004ff',
      onSuccessMuted: '#a8d4a6ff',
      onWarning: '#2c2600ff',
      onWarningMuted: '#eedf75ff',
      overlay: '#261a13cc',
      overlayHover: '#f3f2e20d',
      overlayPressed: '#f3f2e21a',
      shadow: '#0000004d',
      skeleton: '#49473bff',
      success: '#83bc82ff',
      successMuted: '#83bc8240',
      syntaxAdded: '#83bc8210',
      syntaxAddedMarker: '#adac9eff',
      syntaxAttribute: '#bcae4eff',
      syntaxBackground: '#131107ff',
      syntaxComment: '#adac9eff',
      syntaxConstant: '#f2bd81ff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#bdc5ebff',
      syntaxKeyword: '#ddb9f6ff',
      syntaxNumber: '#f2bd81ff',
      syntaxOperator: '#adac9eff',
      syntaxProperty: '#94d3bbff',
      syntaxPunctuation: '#adac9eff',
      syntaxRemoved: '#ffc5b510',
      syntaxRemovedMarker: '#adac9eff',
      syntaxString: '#a8d4a6ff',
      syntaxTag: '#ffb09bff',
      syntaxType: '#ddb9f6ff',
      syntaxVariable: '#adac9eff',
      textAccent: '#fdee8cff',
      textBlue: '#203a6cff',
      textCyan: '#004649ff',
      textDisabled: '#605f52ff',
      textError: '#ffb09bff',
      textGray: '#4a4732ff',
      textGreen: '#063c0aff',
      textInfo: '#81a9ffff',
      textOrange: '#622e00ff',
      textPink: '#6c0a68ff',
      textPrimary: '#f3f2e2ff',
      textPurple: '#52237bff',
      textRed: '#6f1400ff',
      textSecondary: '#adac9eff',
      textSuccess: '#a8d4a6ff',
      textTeal: '#00482dff',
      textWarning: '#eedf75ff',
      textYellow: '#443c00ff',
      tintHover: '#ffffffff',
      track: '#5a5e66ff',
      warning: '#cdbe59ff',
      warningMuted: '#cdbe5940',
    },
    focus: {
      outlineColor: '#fdee8cff',
      outlineOffset: 3,
      outlineWidth: 2,
    },
    font: {
      body: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      code: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      display1: {
        leading: 1.283,
        size: 53,
        weight: 400,
      },
      display2: {
        leading: 1.2093,
        size: 43,
        weight: 400,
      },
      display3: {
        leading: 1.2941,
        size: 34,
        weight: 400,
      },
      family: {
        body: [
          'Outfit',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        code: ['JetBrains Mono', 'SF Mono', 'Monaco', 'Consolas', 'monospace'],
        heading: [
          'Outfit',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      heading1: {
        leading: 1.3333,
        size: 27,
        weight: 600,
      },
      heading2: {
        leading: 1.4545,
        size: 22,
        weight: 600,
      },
      heading3: {
        leading: 1.5556,
        size: 18,
        weight: 700,
      },
      heading4: {
        leading: 1.4286,
        size: 14,
        weight: 700,
      },
      heading5: {
        leading: 1.4545,
        size: 11,
        weight: 600,
      },
      heading6: {
        leading: 1.7778,
        size: 9,
        weight: 600,
      },
      label: {
        leading: 1.4286,
        size: 14,
        weight: 500,
      },
      large: {
        leading: 1.5556,
        size: 18,
        weight: 600,
      },
      size: {
        base: 14,
        lg: 18,
        s2xl: 27,
        s2xs: 7,
        s3xl: 34,
        s3xs: 6,
        s4xl: 43,
        s4xs: 5,
        s5xl: 53,
        sm: 11,
        xl: 22,
        xs: 9,
      },
      supporting: {
        leading: 1.4545,
        size: 12,
        weight: 400,
      },
      weight: {
        bold: 700,
        medium: 500,
        normal: 400,
        semibold: 600,
      },
    },
    motion: {
      easeStandard: [0.24, 1, 0.4, 1],
      exit: 125,
      fast: 125,
      fastMax: 165,
      fastMin: 95,
      medium: 300,
      mediumMax: 400,
      mediumMin: 225,
      slow: 700,
      slowMax: 935,
      slowMin: 525,
    },
    radius: {
      chat: 28,
      container: 12,
      element: 8,
      full: 9999,
      inner: 6,
      none: 0,
      page: 24,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#1d1c1126',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#821b0030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#79786a30',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#79786a50',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#004a0530',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#51470030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
    },
    size: {
      borderWidth: 1,
      elementLg: 48,
      elementMd: 40,
      elementSm: 32,
    },
    space: {
      s0: 0,
      s0_5: 2,
      s1: 4,
      s10: 40,
      s11: 44,
      s12: 48,
      s1_5: 6,
      s2: 8,
      s3: 12,
      s4: 16,
      s5: 20,
      s6: 24,
      s7: 28,
      s8: 32,
      s9: 36,
    },
  },
  light: {
    color: {
      accent: '#225bffff',
      accentMuted: '#225bff33',
      backgroundBlue: '#dbe1ffff',
      backgroundBody: '#fdfbe4ff',
      backgroundCard: '#ffffffff',
      backgroundCyan: '#a9eff0ff',
      backgroundErrorInverted: '#aa071eff',
      backgroundGray: '#f0edd4ff',
      backgroundGreen: '#caeec8ff',
      backgroundInverted: '#1d1c11ff',
      backgroundMuted: '#f3f2e2ff',
      backgroundOrange: '#ffdcb6ff',
      backgroundPink: '#ffd5fbff',
      backgroundPopover: '#ffffffff',
      backgroundPurple: '#f2daffff',
      backgroundRed: '#ffd9cfff',
      backgroundSurface: '#ffffffff',
      backgroundTeal: '#b0f0d7ff',
      backgroundYellow: '#f0df72ff',
      border: '#e5e3d4ff',
      borderBlue: '#bdc5ebff',
      borderControl: '#89877aff',
      borderCyan: '#8dd2d3ff',
      borderEmphasized: '#c7c4b2ff',
      borderError: '#6f1400ff',
      borderGray: '#d6d3b8ff',
      borderGreen: '#a2d7a0ff',
      borderInfo: '#225bffff',
      borderOrange: '#f2bd81ff',
      borderPink: '#f0b3e8ff',
      borderPurple: '#ddb9f6ff',
      borderRed: '#ffb09bff',
      borderSuccess: '#004a05ff',
      borderTeal: '#94d3bbff',
      borderWarning: '#443c00ff',
      borderYellow: '#bfae35ff',
      dataBlue1: '#dbecffff',
      dataBlue2: '#78beffff',
      dataBlue3: '#2694feff',
      dataBlue4: '#004cbcff',
      dataBlue5: '#02165eff',
      dataCategoricalBlue: '#0171e3ff',
      dataCategoricalBrown: '#965e03ff',
      dataCategoricalCyan: '#0171a4ff',
      dataCategoricalGreen: '#0b991fff',
      dataCategoricalIndigo: '#6f8affff',
      dataCategoricalOrange: '#eb6e00ff',
      dataCategoricalPink: '#f351c0ff',
      dataCategoricalPurple: '#6b1efdff',
      dataCategoricalRed: '#f5394fff',
      dataCategoricalTeal: '#08a3a3ff',
      dataGray1: '#f1f4f7ff',
      dataGray2: '#ccd3dbff',
      dataGray3: '#afb9c4ff',
      dataGray4: '#5d6c7bff',
      dataGray5: '#25363fff',
      dataNeutral: '#8494a3ff',
      dataOrange1: '#ffe6cfff',
      dataOrange2: '#fdb876ff',
      dataOrange3: '#fd9537ff',
      dataOrange4: '#d66100ff',
      dataOrange5: '#a13f04ff',
      dataPink1: '#fce3f4ff',
      dataPink2: '#feade3ff',
      dataPink3: '#f989d3ff',
      dataPink4: '#d123a1ff',
      dataPink5: '#8e1073ff',
      dataPurple1: '#e8e8fbff',
      dataPurple2: '#b3b0feff',
      dataPurple3: '#9081ffff',
      dataPurple4: '#6b1efdff',
      dataPurple5: '#3e0697ff',
      dataRed1: '#fee4e6ff',
      dataRed2: '#ffb2b8ff',
      dataRed3: '#fb7d87ff',
      dataRed4: '#d31130ff',
      dataRed5: '#9d0519ff',
      dataShamrock1: '#d6fee4ff',
      dataShamrock2: '#8ef7aaff',
      dataShamrock3: '#24bb5eff',
      dataShamrock4: '#138546ff',
      dataShamrock5: '#0b603dff',
      dataTeal1: '#d7fcf8ff',
      dataTeal2: '#6ce6d8ff',
      dataTeal3: '#0db7afff',
      dataTeal4: '#0c9293ff',
      dataTeal5: '#08767dff',
      dataYellow1: '#fdf6baff',
      dataYellow2: '#fcec85ff',
      dataYellow3: '#fbce03ff',
      dataYellow4: '#d69804ff',
      dataYellow5: '#8a5001ff',
      error: '#821b00ff',
      errorMuted: '#821b0033',
      iconAccent: '#225bffff',
      iconBlue: '#203a6cff',
      iconCyan: '#004649ff',
      iconDisabled: '#adac9eff',
      iconError: '#6f1400ff',
      iconGray: '#4a4732ff',
      iconGreen: '#004a05ff',
      iconInfo: '#225bffff',
      iconOrange: '#622e00ff',
      iconPink: '#6c0a68ff',
      iconPrimary: '#1d1c11ff',
      iconPurple: '#52237bff',
      iconRed: '#6f1400ff',
      iconSecondary: '#605f52ff',
      iconSuccess: '#004a05ff',
      iconTeal: '#00482dff',
      iconWarning: '#443c00ff',
      iconYellow: '#443c00ff',
      info: '#225bffff',
      infoMuted: '#dbe1ffff',
      neutral: '#1d1c110f',
      onAccent: '#ffffffff',
      onDark: '#ffffffff',
      onError: '#ffece7ff',
      onErrorMuted: '#6f1400ff',
      onInfo: '#ffffffff',
      onInfoMuted: '#203a6cff',
      onLight: '#1d1c11ff',
      onSuccess: '#b6e3b4ff',
      onSuccessMuted: '#004a05ff',
      onWarning: '#fff7c0ff',
      onWarningMuted: '#443c00ff',
      overlay: '#1d1c1180',
      overlayHover: '#1d1c110d',
      overlayPressed: '#1d1c111a',
      shadow: '#1d1c111a',
      skeleton: '#e5e3d4ff',
      success: '#004a05ff',
      successMuted: '#004a0533',
      syntaxAdded: '#004a050d',
      syntaxAddedMarker: '#605f52ff',
      syntaxAttribute: '#443c00ff',
      syntaxBackground: '#fdfbe4ff',
      syntaxComment: '#605f52ff',
      syntaxConstant: '#622e00ff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#203a6cff',
      syntaxKeyword: '#52237bff',
      syntaxNumber: '#622e00ff',
      syntaxOperator: '#605f52ff',
      syntaxProperty: '#00482dff',
      syntaxPunctuation: '#605f52ff',
      syntaxRemoved: '#821b000d',
      syntaxRemovedMarker: '#605f52ff',
      syntaxString: '#004a05ff',
      syntaxTag: '#6f1400ff',
      syntaxType: '#52237bff',
      syntaxVariable: '#605f52ff',
      textAccent: '#225bffff',
      textBlue: '#203a6cff',
      textCyan: '#004649ff',
      textDisabled: '#adac9eff',
      textError: '#6f1400ff',
      textGray: '#4a4732ff',
      textGreen: '#004a05ff',
      textInfo: '#225bffff',
      textOrange: '#622e00ff',
      textPink: '#6c0a68ff',
      textPrimary: '#1d1c11ff',
      textPurple: '#52237bff',
      textRed: '#6f1400ff',
      textSecondary: '#605f52ff',
      textSuccess: '#004a05ff',
      textTeal: '#00482dff',
      textWarning: '#443c00ff',
      textYellow: '#443c00ff',
      tintHover: '#000000ff',
      track: '#ccd3dbff',
      warning: '#514700ff',
      warningMuted: '#51470033',
    },
    focus: {
      outlineColor: '#225bffff',
      outlineOffset: 3,
      outlineWidth: 2,
    },
    font: {
      body: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      code: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      display1: {
        leading: 1.283,
        size: 53,
        weight: 400,
      },
      display2: {
        leading: 1.2093,
        size: 43,
        weight: 400,
      },
      display3: {
        leading: 1.2941,
        size: 34,
        weight: 400,
      },
      family: {
        body: [
          'Outfit',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        code: ['JetBrains Mono', 'SF Mono', 'Monaco', 'Consolas', 'monospace'],
        heading: [
          'Outfit',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      heading1: {
        leading: 1.3333,
        size: 27,
        weight: 600,
      },
      heading2: {
        leading: 1.4545,
        size: 22,
        weight: 600,
      },
      heading3: {
        leading: 1.5556,
        size: 18,
        weight: 700,
      },
      heading4: {
        leading: 1.4286,
        size: 14,
        weight: 700,
      },
      heading5: {
        leading: 1.4545,
        size: 11,
        weight: 600,
      },
      heading6: {
        leading: 1.7778,
        size: 9,
        weight: 600,
      },
      label: {
        leading: 1.4286,
        size: 14,
        weight: 500,
      },
      large: {
        leading: 1.5556,
        size: 18,
        weight: 600,
      },
      size: {
        base: 14,
        lg: 18,
        s2xl: 27,
        s2xs: 7,
        s3xl: 34,
        s3xs: 6,
        s4xl: 43,
        s4xs: 5,
        s5xl: 53,
        sm: 11,
        xl: 22,
        xs: 9,
      },
      supporting: {
        leading: 1.4545,
        size: 12,
        weight: 400,
      },
      weight: {
        bold: 700,
        medium: 500,
        normal: 400,
        semibold: 600,
      },
    },
    motion: {
      easeStandard: [0.24, 1, 0.4, 1],
      exit: 125,
      fast: 125,
      fastMax: 165,
      fastMin: 95,
      medium: 300,
      mediumMax: 400,
      mediumMin: 225,
      slow: 700,
      slowMax: 935,
      slowMin: 525,
    },
    radius: {
      chat: 28,
      container: 12,
      element: 8,
      full: 9999,
      inner: 6,
      none: 0,
      page: 24,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#1d1c1126',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#821b0030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#79786a30',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#79786a50',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#004a0530',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#51470030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
    },
    size: {
      borderWidth: 1,
      elementLg: 48,
      elementMd: 40,
      elementSm: 32,
    },
    space: {
      s0: 0,
      s0_5: 2,
      s1: 4,
      s10: 40,
      s11: 44,
      s12: 48,
      s1_5: 6,
      s2: 8,
      s3: 12,
      s4: 16,
      s5: 20,
      s6: 24,
      s7: 28,
      s8: 32,
      s9: 36,
    },
  },
  local: {
    dark: {},
    light: {},
  },
  name: 'butter',
  onDark: {
    color: {
      accent: '#ffffffff',
      iconPrimary: '#ffffffff',
      textPrimary: '#ffffffff',
    },
  },
  onLight: {
    color: {
      accent: '#1d1c11ff',
      iconPrimary: '#1d1c11ff',
      textPrimary: '#1d1c11ff',
    },
  },
};
