// Copyright (c) Meta Platforms, Inc. and affiliates.

// HAND-WRITTEN CONTRACT: no core .doc.mjs; reduced from packages/core/src/PowerSearch/PowerSearchFilterEditor.tsx by A §1.2
// Core exports `PowerSearchFilterEditor({config, filter, mode, onSave, onCancel, saveButtonLabel, isReadOnly,
// timezoneID}:
// PowerSearchEditorProps)` (vendored at main d34fe915),
// which passes every member to its internal PowerSearchEditPopover. core's types file and the popover are not vendored, so the
// member types are reduced from the names and from PowerSearch's documented contract: `config`/`filter` are the
// PowerSearch records (imported from the generated PowerSearch contract, not redeclared); `mode` is whether the editor
// adds a new filter or edits an existing one (PowerSearch's `onChange` change types `add` | `edit`); `onSave` receives
// the edited filter; `onCancel` takes no arguments; `saveButtonLabel` defaults to PowerSearch's `popoverSaveButtonLabel`
// default ('Apply'); `isReadOnly` shows the filter without editing. `timezoneID` (added at main d34fe915) is the zone a date value is read and written in; the
// portable value types (string, enum) carry no date, so it is accepted and has nothing to act on. Nothing in the source is
// web-only.
// web-only, not offered here: none
// diverges from upstream: none
// type overrides: none
// checkContract warnings: none (not run: hand-written)
// forwarded handle: none
// Base props attach to the container.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {
  PowerSearchConfig,
  PowerSearchFilter,
} from './PowerSearch.contract';

/** PowerSearchFilterEditor core contract: shared by iOS and Android. */
export interface PowerSearchFilterEditorCoreProps extends AstryxSharedBaseProps {
  /** The PowerSearch configuration: the filter's field, its operators and their value types. */
  config: PowerSearchConfig;
  /** The filter being edited (in `add` mode, a draft for the chosen field). */
  filter: PowerSearchFilter;
  /** Whether the editor adds a new filter or edits an existing one. */
  mode: 'add' | 'edit';
  /** Called with the edited filter when the save button is pressed. */
  onSave: (filter: PowerSearchFilter) => void;
  /** Called when editing is cancelled. */
  onCancel: () => void;
  /** Label for the save button. */
  saveButtonLabel?: string;
  /** Shows the filter without editing: no save button. */
  isReadOnly?: boolean;
  /** The zone a date value is read and written in (core); the portable value types carry no date, so it changes nothing here. */
  timezoneID?: string;
}

export const POWER_SEARCH_FILTER_EDITOR_CONTRACT: ContractData = {
  name: 'PowerSearchFilterEditor',
  baseTarget: 'container',
  core: {
    config: {kind: 'named', required: true},
    filter: {kind: 'named', required: true},
    mode: {kind: 'enum', required: true, values: ['add', 'edit']},
    onSave: {kind: 'fn', required: true},
    onCancel: {kind: 'fn', required: true},
    saveButtonLabel: {kind: 'string', required: false, default: 'Apply'},
    isReadOnly: {kind: 'boolean', required: false, default: false},
    timezoneID: {kind: 'string', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [],
  divergesFromUpstream: [],
  typeOverrides: [],
};
