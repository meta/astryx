// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The strings catalog (rn-library.md section 3.6). Components compose accessibility words from these
 * (`composeLabel`, A §4.3) instead of literals, so an app can localize them through
 * InternationalizationProvider. en-US is the only catalog shipped in v1.
 *
 * Members are flat strings (the provider merges them key by key). A message with a count is a template with a
 * `{count}` placeholder, filled by `formatCountMessage` (or `formatMessage` with `formatNumber`'s text: src/i18n/numbers.ts). Members added at the wave-3
 * merge: previous/next (Lightbox), remove (Token, Thumbnail), moreCount (AvatarGroupOverflow), charactersRemaining /
 * charactersOverLimit (TextArea), and the key* names Kbd speaks. Members added at the wave-4 merge, from the words
 * batches had parked in `<Folder>/internal/words.ts` (now forbidden by check:source): choice/file (FileInput, Tokenizer),
 * containers (Carousel, ResizeHandle, Pagination, Stepper/Step, Outline), menus (DropdownMenu `backTo`), the selector
 * family, lists and tables (MetadataList, TableSelectionToolbar) and dates (Calendar and the date/time inputs, with the
 * English fallbacks used when the engine's `Intl` lacks a form).
 *
 * Adding words (worker brief, wave-4 rules): reuse a member whose meaning matches; otherwise append the new members at
 * the end of `Strings` and of `EN_US_STRINGS`, each inside a block headed `// --- <BATCH_ID> ---`, without editing or
 * reordering existing members (the file merges as a union across batches).
 */
import {useContext} from 'react';
import {InternationalizationContext} from './context';
import {formatNumber, pluralCategory} from './numbers';

export interface Strings {
  readonly locale: string;
  /** Joins label parts, `', '` in en-US. */
  readonly listSeparator: string;
  readonly selected: string;
  readonly currentPage: string;
  readonly invalid: string;
  readonly loading: string;
  readonly clear: string;
  readonly close: string;
  readonly required: string;
  readonly optional: string;
  readonly expanded: string;
  readonly collapsed: string;
  readonly more: string;
  readonly dismiss: string;
  readonly breadcrumb: string;
  readonly menu: string;
  readonly indeterminate: string;
  readonly busy: string;
  /** Gallery and pager buttons. */
  readonly previous: string;
  readonly next: string;
  /** Removes an item (a token, an attachment); followed by the item's name. */
  readonly remove: string;
  /** Template: hidden items beyond the visible ones, `{count}` already localized. */
  readonly moreCount: string;
  /** Templates: a text area's character budget, `{count}` already localized. */
  readonly charactersRemaining: string;
  readonly charactersOverLimit: string;
  /** The same for a count the locale's plural rules call `one`. */
  readonly characterRemaining: string;
  readonly characterOverLimit: string;
  /** Spoken key names (Kbd). Apple and other keyboards name some keys differently. */
  readonly keyCommand: string;
  readonly keyControl: string;
  readonly keyOption: string;
  readonly keyAlt: string;
  readonly keyShift: string;
  readonly keyReturn: string;
  readonly keyEnter: string;
  readonly keyDelete: string;
  readonly keyBackspace: string;
  readonly keyEscape: string;
  readonly keyTab: string;
  readonly keyUpArrow: string;
  readonly keyDownArrow: string;
  readonly keyLeftArrow: string;
  readonly keyRightArrow: string;
  readonly keyPlus: string;
  // --- wave-4 merge ---
  /** Template: a search's match count, `{count}` already localized; `resultCountOne` for the plural category `one`. */
  readonly resultCount: string;
  readonly resultCountOne: string;
  /** Template: how many items are selected (MultiSelector count display, TableSelectionToolbar). */
  readonly selectedCount: string;
  /** Template: the row that creates a new item from the typed query (MultiSelector, Tokenizer). */
  readonly createQuery: string;
  /** Names a doc-site drawing of an open surface (a static preview, not live controls): `{name}` is the surface's name. */
  readonly previewOf: string;
  /** The same drawing when the surface has no name of its own. */
  readonly previewUnnamed: string;
  /** Templates announced when a token is added or removed (Tokenizer); `{label}` is the token's words. */
  readonly tokenAdded: string;
  readonly tokenRemoved: string;
  /** Dismisses an editor without saving (PowerSearch filter editor). */
  readonly cancel: string;
  /** PowerSearch: the operator heading and the field list's name. */
  readonly operator: string;
  readonly fields: string;
  /** FileInput: core's placeholder defaults, the note that no file picker is bound, and rule messages. */
  readonly chooseFile: string;
  readonly chooseFiles: string;
  readonly filePickerUnavailable: string;
  /** Templates: `{name}` a file name, `{size}` a localized size, `{count}` a localized limit. */
  readonly fileTooLarge: string;
  readonly tooManyFiles: string;
  readonly fileTypeNotAccepted: string;
  /** Carousel's region name (core's default `aria-label`). */
  readonly carousel: string;
  /** ResizeHandle: core's default name, its collapsed value and the touch hint. */
  readonly resizeHandle: string;
  readonly resizeCollapsed: string;
  readonly resizeHint: string;
  /** Pagination: region name, page noun, readouts (templates), first/last, strides and the page-size name. */
  readonly pagination: string;
  readonly page: string;
  readonly pageNumber: string;
  readonly pageOf: string;
  readonly itemRange: string;
  readonly itemRangeOf: string;
  readonly pageTotal: string;
  readonly firstPage: string;
  readonly lastPage: string;
  readonly backPages: string;
  readonly forwardPages: string;
  readonly itemsPerPage: string;
  /** Stepper's default name, a step's progress words and its position template (iOS has no ordered list). */
  readonly progress: string;
  readonly stepCompleted: string;
  readonly stepCurrent: string;
  readonly stepNotStarted: string;
  readonly stepPosition: string;
  /** Outline's default name and the word an active entry ends with. */
  readonly tableOfContents: string;
  readonly currentSection: string;
  /** DropdownMenu's drill-in Back row, `{label}` the parent menu's title. */
  readonly backTo: string;
  /** MetadataList's show more/less control. */
  readonly showMore: string;
  readonly showLess: string;
  /** Table: a sortable heading's spoken value, its hint ('Sorts by <column>'), the funnel's name and state, the stacked
   *  form's sort menu, the select-all checkbox, a row's selection checkbox, and the empty and loading rows. */
  readonly sortedAscending: string;
  readonly sortedDescending: string;
  readonly sortsBy: string;
  readonly sortBy: string;
  readonly sortNone: string;
  readonly filterColumn: string;
  readonly filterActive: string;
  readonly selectAllRows: string;
  readonly selectRow: string;
  /** The accessibility action of a pressable, checked row in a selection. */
  readonly deselectRow: string;
  readonly noRows: string;
  readonly loadingRows: string;
  /** TableSelectionToolbar: core's default `label` and `clearLabel`. */
  readonly bulkActions: string;
  readonly unselectAll: string;
  /** Dates (Calendar, DateInput, DateRangeInput, DateTimeInput, TimeInput). */
  readonly chooseDate: string;
  /** Template: a week-number cell's name; `weekColumn` heads that column. */
  readonly weekNumber: string;
  readonly weekColumn: string;
  readonly rangeStart: string;
  readonly rangeEnd: string;
  /** The iOS native range sheet's row titles (the Calendar app's event editor words). */
  readonly rangeStartTitle: string;
  readonly rangeEndTitle: string;
  /** Template: the time segment's default name (core: "{label} time"). */
  readonly timeOf: string;
  /** Joins two dates when the engine has no `Intl.DateTimeFormat#formatRange`. */
  readonly dateRangeSeparator: string;
  /** Fallbacks used only when the engine's `Intl` cannot produce these forms for the locale. */
  readonly today: string;
  readonly nextMonth: string;
  readonly previousMonth: string;
  readonly nextDay: string;
  readonly previousDay: string;
  readonly dayPeriodAM: string;
  readonly dayPeriodPM: string;
  /** Seven weekday names, Sunday first, separated by `|` (members stay flat strings so the provider merges them). */
  readonly weekdaysShort: string;
  readonly weekdaysLong: string;
  // --- B20 ---
  /** CommandPaletteInput: the query field's default name (core: the translated "Search commands"; never the placeholder). */
  readonly searchCommands: string;
  /** CommandPaletteFooter: the words after each default key hint (shown only with a hardware keyboard). */
  readonly commandPaletteNavigate: string;
  readonly commandPaletteSelect: string;
  readonly commandPaletteClose: string;
  // --- B18 ---
  /** MobileNav's drawer name when its header is not words (core names the navigation overlay). */
  readonly navigation: string;
  /** TabBar: the tab list's name when the app gives no `label` (lab TabBar's "Tabs"). */
  readonly tabs: string;
  // --- B17 ---
  /** SideNavCollapseButton: the icon-only toggle's name while the side nav is expanded. */
  readonly collapseNavigation: string;
  /** SideNavCollapseButton: the icon-only toggle's name while the side nav is collapsed to a rail. */
  readonly expandNavigation: string;
  // --- B19 ---
  /** Chat: the sender word a message is labelled by when it shows no name (core's translated sender fallback). */
  readonly chatSenderUser: string;
  readonly chatSenderAssistant: string;
  readonly chatSenderSystem: string;
  /** Chat: the scroll-to-latest button without a label, and the label it expands to when new messages arrive. */
  readonly chatScrollToLatest: string;
  readonly chatNewMessages: string;
  /** Chat: delivery status words beside the status icon (ChatMessageMetadata). */
  readonly chatStatusSending: string;
  readonly chatStatusSent: string;
  readonly chatStatusDelivered: string;
  readonly chatStatusRead: string;
  readonly chatStatusError: string;
  /** Chat: the send/stop button's names. */
  readonly chatSend: string;
  readonly chatStop: string;
  /** Chat: the dictation button's name and why it is unavailable (no speech runtime is bound). */
  readonly chatStartDictation: string;
  readonly chatDictationUnavailable: string;
  /** Chat: a tool-call group's summary, '{count} tool calls' (plural category 'one': chatToolCallCountOne). */
  readonly chatToolCallCount: string;
  readonly chatToolCallCountOne: string;
  /** Chat: tool-call states. */
  readonly chatToolPending: string;
  readonly chatToolRunning: string;
  readonly chatToolComplete: string;
  readonly chatToolError: string;
  /** Chat: a tool call's line counts, '{count} lines added' / '{count} lines removed' (+ plural 'one' forms). */
  readonly chatLinesAdded: string;
  readonly chatLinesAddedOne: string;
  readonly chatLinesRemoved: string;
  readonly chatLinesRemovedOne: string;
  /** Chat: the disclosure that shows a tool call's result detail. */
  readonly chatToolDetails: string;
  // --- A11Y-LIB ---
  /** Template: a part's place in its group, '{index} of {count}' (numbers already localized); Android tab position. */
  readonly positionOf: string;
  /** A two-state control's unpressed state where the reader says nothing for it (Android toggle buttons). */
  readonly notSelected: string;
  /** Status words a message leads with where its colour and icon carry the status (Banner, Toast). */
  readonly statusInfo: string;
  readonly statusSuccess: string;
  readonly statusWarning: string;
  readonly statusError: string;
  /** Template: a table cell's words with its column name, '{column}: {value}' (a row read as one element). */
  readonly cellWithColumn: string;
  // --- PGAP1 ---
  /** BottomSheet with snap points: the adjustable height control's name and its two adjust actions. */
  readonly sheetHeight: string;
  readonly sheetExpand: string;
  readonly sheetCollapse: string;
  /** A detent sheet's stop names, its height control's value (the platforms' sheet states: Material's Expanded / Half expanded / Collapsed, UIKit's grabber). */
  readonly sheetStopExpanded: string;
  readonly sheetStopHalf: string;
  readonly sheetStopCollapsed: string;
  // --- GAPS-W1 ---
  /** Image: the hint on an image whose source failed to load (its alt stays the name). */
  readonly imageUnavailable: string;
  /** Pager: the default name of the paged region and its page control. */
  readonly pager: string;
  /** Template: PageDots' numeric readout, '{page} / {count}' (numbers already localized). */
  readonly pageFraction: string;
  /** IconBadge: spoken count templates, '{count} new' (the exact count, also above the display cap). */
  readonly badgeCount: string;
  readonly badgeCountOne: string;
  /** IconBadge: the displayed count above its cap, '{count}+' (a display convention; the spoken words keep the count). */
  readonly badgeOverflow: string;
  /** IconBadge: a dot badge's default words. */
  readonly badgeNew: string;
  /** ExpandableText: the inline controls after cut or expanded text (lower case: they follow the sentence). */
  readonly expandInline: string;
  readonly collapseInline: string;
  /** ExpandableText: the mark that ends cut text before its expand control. */
  readonly truncationEllipsis: string;
  // --- SEARCH-SHEET ---
  /** Touch sheets of Tokenizer and PowerSearch: the toolbar's confirm and step-back actions (HIG sheets: Cancel, Done, Back). */
  readonly done: string;
  readonly back: string;
  /** Template: the sheet's search field name, 'Search {label}'. */
  readonly searchIn: string;
  /** The stack header's drawn search field: its name and placeholder when the screen gives none (UISearchBar's "Search"). */
  readonly search: string;
  /** Tokenizer sheet sections: the items selected when it opened, bootstrap entries, query matches. */
  readonly selectedSection: string;
  readonly suggestions: string;
  readonly results: string;
  /** Discarding a changed draft: core main's sentence-case words (`@astryx.tokenizer.discardChanges*`), one confirmation on both platforms. */
  readonly discardChangesTitle: string;
  readonly discardChangesDescription: string;
  readonly discardChangesAction: string;
  readonly keepEditingAction: string;
  readonly discardAction: string;
  readonly keepEditing: string;
  /** PowerSearch sheet: the filter chips' heading, the add step's title, the value step's heading and confirm. */
  readonly filters: string;
  readonly addFilter: string;
  readonly value: string;
  readonly apply: string;
  readonly clearAll: string;
  /** PowerSearch sheet: no field label matches the query (core's words). */
  readonly noMatchingFilters: string;
  // --- PLATFORM-CAPS ---
  /** Copy buttons (CodeBlock, Timestamp card rows; shown only with a clipboard engine) and their confirmation. */
  readonly copy: string;
  readonly copyCode: string;
  readonly copied: string;
  /** PasteButton's words where the system's paste control is not used (Android, iOS before 16, a namespaced runtime). */
  readonly paste: string;
  /** ChatMessageActions (library addition): the row's name and its preset actions (Good/Bad are feedback toggles). */
  readonly messageActions: string;
  readonly regenerate: string;
  readonly share: string;
  readonly goodResponse: string;
  readonly badResponse: string;
  /** ChatMessageList (library addition): announced when a streamed reply ends and its words are not readable. */
  readonly responseComplete: string;
  // --- TOKENIZER-MAIN ---
  /** Tokenizer sheet (core's `@astryx.tokenizer.*` strings): the toolbar's commit action and the search placeholder. */
  readonly save: string;
  readonly searchPlaceholder: string;
  /** Tokenizer's create row, in the inline menu and the sheet (core `@astryx.tokenizer.create`, straight quotes). */
  readonly createValue: string;
  /** The create row's trailing action, and its spoken name ('Add {value}'). */
  readonly add: string;
  readonly addValue: string;
  /** Save's reason while the draft holds more than maxEntries (one/other). */
  readonly selectionLimit: string;
  readonly selectionLimitOne: string;
  /** Clear all in the Tokenizer sheet: its confirmation, the disabled reason, and the announcement after a clear. */
  readonly clearAllItemsTitle: string;
  readonly clearAllItemsDescription: string;
  readonly clearSelection: string;
  readonly nothingSelected: string;
  readonly allItemsRemoved: string;
  /** The sheet's no-results empty state's supporting line (Tokenizer and PowerSearch's Add filter). */
  readonly tryDifferentSearch: string;
  /** The discard confirmations' descriptions: Tokenizer's names the field, PowerSearch's the filters. */
  readonly unsavedChangesTo: string;
  readonly unappliedFilterChanges: string;
  /** PowerSearch sheet (`@astryx.powersearch.sheet.*`). */
  readonly noFiltersApplied: string;
  readonly noFiltersInDraft: string;
  readonly noFiltersDescription: string;
  readonly clearAllFiltersTitle: string;
  readonly clearAllFiltersDescription: string;
  readonly clearFilters: string;
  readonly keepFilters: string;
  readonly searchFilters: string;
  readonly searchFiltersPlaceholder: string;
  readonly ungroupedFields: string;
  /** Template: a Filters row's trailing remove action, 'Remove {field} filter'. */
  readonly removeFieldFilter: string;
  /** Template: '{field} {operator}' (one message, so a locale can reorder it). */
  readonly fieldOperator: string;
  /** PowerSearch Clear all announcements (`@astryx.powersearch.allFiltersRemoved` / `editableFiltersRemoved`). */
  readonly allFiltersRemoved: string;
  readonly editableFiltersRemoved: string;
  /** The touch sheet's busy-start announcement (core `@astryx.typeahead.loading`). */
  readonly searchLoading: string;
  /** Template: a PowerSearch Filters row, its name and its removal words, '{label} {value}' (core `@astryx.powersearch.sheet.labelValue`). */
  readonly labelValue: string;
  /** PowerSearch's text value field placeholder (core `@astryx.powersearch.valueEditor.enterValuePlaceholder`). */
  readonly enterValuePlaceholder: string;
  // --- FILE-INPUT-NATIVE ---
  /**
   * FileInput's source menu (iOS: Photo Library, Take Photo, Choose File; Android:
   * Photos, Files), the trigger's words once files are held (single: replace; multiple: add more), the announcements
   * after a pick or a removal (`{name}` a file name, `{count}` a localized count) and the pick failures.
   */
  readonly photoLibrary: string;
  readonly takePhoto: string;
  readonly chooseFileSource: string;
  readonly photosSource: string;
  readonly filesSource: string;
  readonly replaceFile: string;
  readonly addMoreFiles: string;
  readonly fileAdded: string;
  readonly filesAdded: string;
  readonly fileRemoved: string;
  readonly cameraAccessDenied: string;
  readonly filePickerFailed: string;
  /** FileInput sizes (core's fileSize.bytes / kilobytes / megabytes): `{size}` a localized number. */
  readonly fileSizeBytes: string;
  readonly fileSizeKilobytes: string;
  readonly fileSizeMegabytes: string;
  // --- APP-CALENDAR ---
  /** Calendar `dayMarks`: a marked day's count, spoken after its date ('{count} events'; plural 'one': calendarDayMarksOne). */
  readonly calendarDayMarks: string;
  readonly calendarDayMarksOne: string;
  // --- PLATFORM-WEBVIEW ---
  /** WebContent: the page did not load (offline, a timeout, an untrusted certificate, any failure). */
  readonly webContentFailed: string;
  /** WebContent: load the page again. */
  readonly webContentRetry: string;
  /** WebContent's fallback for a URL where no web view exists: opens it in the system browser. */
  readonly webContentOpenInBrowser: string;
  // --- MEDIA ---
  /**
   * Media controls: the play/pause button, the skip buttons (`{seconds}` a localized count), MediaScrubber's name and
   * spoken value (`{elapsed}`, `{duration}` playback times), PlaybackRateMenu's name and value (`{rate}` a localized
   * number), and the line a player shows when nothing can play here or the source failed.
   */
  readonly mediaPlay: string;
  readonly mediaPause: string;
  readonly mediaSkipBack: string;
  readonly mediaSkipForward: string;
  readonly mediaPosition: string;
  readonly mediaPositionValue: string;
  readonly mediaRate: string;
  readonly mediaRateValue: string;
  readonly mediaUnavailable: string;
  readonly mediaFailed: string;
  /**
   * VideoView and its pattern: the picture's name (`{title}` the source's title, or videoUntitled), picture in picture,
   * entering and leaving fullscreen.
   */
  readonly videoNamed: string;
  readonly videoUntitled: string;
  readonly videoPictureInPicture: string;
  readonly videoEnterFullscreen: string;
  readonly videoExitFullscreen: string;
  // --- DRAG-DROP ---
  /** Draggable/ReorderableList accessibility actions: move one place up or down, to the top or bottom, or to another list (`{list}` its name). */
  readonly dragMoveUp: string;
  readonly dragMoveDown: string;
  readonly dragMoveToTop: string;
  readonly dragMoveToBottom: string;
  readonly dragMoveToList: string;
  /** Announced after a move: `{item}` the item's name, `{position}` its new position (1-based), `{list}` the list's name. */
  readonly dragMoved: string;
  readonly dragMovedInList: string;
  /**
   * The charts (LineChart, AreaChart, BarChart, Sparkline, DonutChart): the summary a screen reader hears with the
   * chart's name (`{count}` points, `{series}` series), one series' range, the point under the selection, a share,
   * and the hint for moving through the points.
   */
  readonly chartSummary: string;
  readonly chartSeriesRange: string;
  readonly chartPoint: string;
  readonly chartShare: string;
  readonly chartAdjustHint: string;
  readonly chartNoData: string;
  readonly chartLegendHint: string;
  // --- GESTURE-A11Y ---
  /** The spoken name of the `longpress` action a held control offers (TabBar's tabs and accessory, Item, ClickableCard):
   *  iOS speaks a custom action by its label, so the bare name "longpress" is never read. */
  readonly holdAction: string;
  /** A ContextMenu trigger's named accessibility action (VoiceOver's Actions rotor, TalkBack's actions). */
  readonly showMenuAction: string;
  // --- CODEBLOCK-LONG ---
  /** CodeBlock: the code body's spoken size, '{count} lines' (plural category 'one': codeLineCountOne). */
  readonly codeLineCount: string;
  readonly codeLineCountOne: string;
  /** CodeBlock's reading window for a screen reader: '{first}', '{last}' line numbers, '{count}' lines (localized). */
  readonly codeLinesRange: string;
  /** CodeBlock's reading page of one whole line ('{line}', '{count}' lines) and of a long line's character window
   *  ('{line}', characters '{first}'–'{last}' of the line's '{total}'). Numbers already localized. */
  readonly codeLineOne: string;
  readonly codeLineChars: string;
  /** CodeBlock: the hint naming the adjustable swipe, and the two custom actions' names. */
  readonly codeReadHint: string;
  readonly codeFirstLines: string;
  readonly codeLastLines: string;
  // --- FILE-INPUT-PHOTOS ---
  /**
   * FileInput's photo grid: the album title (Recents), Add with its count, a cell's name (`{kind}` Photo or Video,
   * `{date}` a localized date; a video adds `{duration}`), a selected cell's place (`{count}`), the selection count, the
   * limited, off and restricted access notices and their actions, a video over `maxDuration`, and the export's progress
   * and per-item failure.
   */
  readonly photoRecents: string;
  readonly photoAddCount: string;
  readonly photoKind: string;
  readonly videoKind: string;
  readonly photoCell: string;
  readonly videoCell: string;
  readonly photoOrder: string;
  readonly photosSelected: string;
  readonly photosSelectedOne: string;
  readonly photoLimitedNotice: string;
  readonly photoManage: string;
  readonly photoSelectMore: string;
  readonly openSettings: string;
  readonly photoAccessOff: string;
  readonly photoAccessRestricted: string;
  readonly choosePhotos: string;
  readonly photoNone: string;
  readonly videoTooLong: string;
  readonly fileTooLong: string;
  readonly photosAdding: string;
  readonly photoNotDownloaded: string;
  // --- SLIDER_RANGE ---
  /** A range slider's thumbs (core `@astryx.slider.minimumThumb` / `maximumThumb`). */
  readonly minimumThumb: string;
  readonly maximumThumb: string;
  /** Template: a range slider's value as text (core `@astryx.slider.rangeValue`). */
  readonly sliderRangeValue: string;
}

/** Overridable members: everything except `locale`, which the provider sets. */
export type StringMessages = Partial<Omit<Strings, 'locale'>>;

/** BCP 47 tag → strings for that locale (any subset of the catalog). */
export type StringMessagesByLocale = Readonly<Record<string, StringMessages>>;

export const EN_US_STRINGS: Strings = {
  locale: 'en-US',
  listSeparator: ', ',
  selected: 'selected',
  currentPage: 'current page',
  invalid: 'invalid',
  loading: 'loading',
  sortedAscending: 'sorted ascending',
  sortedDescending: 'sorted descending',
  sortsBy: 'Sorts by',
  sortBy: 'Sort by',
  sortNone: 'None',
  filterColumn: 'Filter',
  filterActive: 'Filtered',
  selectAllRows: 'Select all rows',
  selectRow: 'Select row',
  deselectRow: 'Deselect row',
  noRows: 'No rows',
  loadingRows: 'Loading rows',
  clear: 'Clear',
  close: 'Close',
  required: 'required',
  optional: 'optional',
  expanded: 'expanded',
  collapsed: 'collapsed',
  more: 'More',
  dismiss: 'Dismiss',
  breadcrumb: 'Breadcrumb',
  menu: 'Menu',
  indeterminate: 'mixed',
  busy: 'busy',
  previous: 'Previous',
  next: 'Next',
  remove: 'Remove',
  moreCount: '{count} more',
  charactersRemaining: '{count} characters remaining',
  charactersOverLimit: '{count} characters over the limit',
  characterRemaining: '{count} character remaining',
  characterOverLimit: '{count} character over the limit',
  keyCommand: 'Command',
  keyControl: 'Control',
  keyOption: 'Option',
  keyAlt: 'Alt',
  keyShift: 'Shift',
  keyReturn: 'Return',
  keyEnter: 'Enter',
  keyDelete: 'Delete',
  keyBackspace: 'Backspace',
  keyEscape: 'Escape',
  keyTab: 'Tab',
  keyUpArrow: 'Up Arrow',
  keyDownArrow: 'Down Arrow',
  keyLeftArrow: 'Left Arrow',
  keyRightArrow: 'Right Arrow',
  keyPlus: 'Plus',
  resultCount: '{count} results',
  resultCountOne: '{count} result',
  selectedCount: '{count} selected',
  createQuery: 'Create “{query}”',
  previewOf: 'Preview of {name}, open',
  previewUnnamed: 'Preview of an open surface',
  tokenAdded: 'Added {label}',
  tokenRemoved: 'Removed {label}',
  cancel: 'Cancel',
  operator: 'Operator',
  fields: 'Fields',
  chooseFile: 'Choose file',
  chooseFiles: 'Choose files',
  filePickerUnavailable: 'Choosing files is not available in this app',
  fileTooLarge: '{name} is larger than {size}',
  tooManyFiles: 'Too many files: the limit is {count}',
  fileTypeNotAccepted: '{name} is not an accepted file type',
  carousel: 'Carousel',
  resizeHandle: 'Resize handle',
  resizeCollapsed: 'Collapsed',
  resizeHint: 'Drag along the divider to resize; swipe up or down to adjust',
  pagination: 'Pagination',
  page: 'Page',
  pageNumber: 'Page {page}',
  pageOf: 'Page {page} of {count}',
  itemRange: '{start}–{end}',
  itemRangeOf: '{start}–{end} of {total}',
  pageTotal: '/ {count}',
  firstPage: 'First page',
  lastPage: 'Last page',
  backPages: 'Back {count} pages',
  forwardPages: 'Forward {count} pages',
  itemsPerPage: 'Items per page',
  progress: 'Progress',
  stepCompleted: 'completed',
  stepCurrent: 'current step',
  stepNotStarted: 'not started',
  stepPosition: 'step {index} of {count}',
  tableOfContents: 'Table of contents',
  currentSection: 'current section',
  backTo: 'Back to {label}',
  showMore: 'Show more',
  showLess: 'Show less',
  bulkActions: 'Bulk actions',
  unselectAll: 'Unselect All',
  chooseDate: 'Choose date',
  weekNumber: 'Week {count}',
  weekColumn: 'Wk',
  rangeStart: 'start date',
  rangeEnd: 'end date',
  rangeStartTitle: 'Starts',
  rangeEndTitle: 'Ends',
  timeOf: '{label} time',
  dateRangeSeparator: ' – ',
  today: 'today',
  nextMonth: 'next month',
  previousMonth: 'last month',
  nextDay: 'tomorrow',
  previousDay: 'yesterday',
  dayPeriodAM: 'AM',
  dayPeriodPM: 'PM',
  weekdaysShort: 'Sun|Mon|Tue|Wed|Thu|Fri|Sat',
  weekdaysLong: 'Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday',
  // --- B20 ---
  searchCommands: 'Search commands',
  commandPaletteNavigate: 'to navigate',
  commandPaletteSelect: 'to select',
  commandPaletteClose: 'to close',
  // --- B18 ---
  navigation: 'Navigation',
  tabs: 'Tabs',
  // --- B17 ---
  collapseNavigation: 'Collapse navigation',
  expandNavigation: 'Expand navigation',
  // --- B19 ---
  chatSenderUser: 'You',
  chatSenderAssistant: 'Assistant',
  chatSenderSystem: 'System',
  chatScrollToLatest: 'Scroll to latest messages',
  chatNewMessages: 'New messages',
  chatStatusSending: 'Sending',
  chatStatusSent: 'Sent',
  chatStatusDelivered: 'Delivered',
  chatStatusRead: 'Read',
  chatStatusError: 'Not delivered',
  chatSend: 'Send',
  chatStop: 'Stop',
  chatStartDictation: 'Start dictation',
  chatDictationUnavailable: 'Dictation is not available',
  chatToolCallCount: '{count} tool calls',
  chatToolCallCountOne: '{count} tool call',
  chatToolPending: 'Pending',
  chatToolRunning: 'Running',
  chatToolComplete: 'Complete',
  chatToolError: 'Failed',
  chatLinesAdded: '{count} lines added',
  chatLinesAddedOne: '{count} line added',
  chatLinesRemoved: '{count} lines removed',
  chatLinesRemovedOne: '{count} line removed',
  chatToolDetails: 'Details',
  // --- A11Y-LIB ---
  positionOf: '{index} of {count}',
  notSelected: 'not selected',
  statusInfo: 'Information',
  statusSuccess: 'Success',
  statusWarning: 'Warning',
  statusError: 'Error',
  cellWithColumn: '{column}: {value}',
  // --- PGAP1 ---
  sheetHeight: 'Sheet height',
  sheetExpand: 'Expand',
  sheetCollapse: 'Collapse',
  sheetStopExpanded: 'Expanded',
  sheetStopHalf: 'Half expanded',
  sheetStopCollapsed: 'Collapsed',
  // --- GAPS-W1 ---
  imageUnavailable: 'Image not available',
  pager: 'Pages',
  pageFraction: '{page} / {count}',
  badgeCount: '{count} new',
  badgeCountOne: '{count} new',
  badgeOverflow: '{count}+',
  badgeNew: 'New',
  expandInline: 'more',
  collapseInline: 'less',
  truncationEllipsis: '…',
  // --- SEARCH-SHEET ---
  done: 'Done',
  back: 'Back',
  searchIn: 'Search {label}',
  search: 'Search',
  selectedSection: 'Selected',
  suggestions: 'Suggestions',
  results: 'Results',
  discardChangesTitle: 'Discard changes?',
  discardChangesDescription: 'The changes you made here will not be saved.',
  discardChangesAction: 'Discard changes',
  keepEditingAction: 'Keep editing',
  discardAction: 'Discard',
  keepEditing: 'Keep editing',
  filters: 'Filters',
  addFilter: 'Add filter',
  value: 'Value',
  apply: 'Apply',
  clearAll: 'Clear all',
  noMatchingFilters: 'No filters match your search',
  // --- PLATFORM-CAPS ---
  copy: 'Copy',
  copyCode: 'Copy code',
  copied: 'Copied',
  paste: 'Paste',
  messageActions: 'Message actions',
  regenerate: 'Regenerate',
  share: 'Share',
  goodResponse: 'Good response',
  badResponse: 'Bad response',
  responseComplete: 'Response complete',
  // --- TOKENIZER-MAIN ---
  save: 'Save',
  searchPlaceholder: 'Search…',
  createValue: 'Create "{value}"',
  add: 'Add',
  addValue: 'Add {value}',
  selectionLimit: 'Select up to {count} items',
  selectionLimitOne: 'Select up to {count} item',
  clearAllItemsTitle: 'Clear all selected items?',
  clearAllItemsDescription: 'This removes all selected items from {label}.',
  clearSelection: 'Clear selection',
  nothingSelected: 'Nothing selected',
  allItemsRemoved: 'All items removed',
  tryDifferentSearch: 'Try a different search.',
  unsavedChangesTo: "Your changes to {label} haven't been saved.",
  unappliedFilterChanges: "Your changes to the filters haven't been applied.",
  noFiltersApplied: 'No filters applied',
  noFiltersInDraft: 'No filters',
  noFiltersDescription:
    'Add a filter to narrow your results and find what you need faster.',
  clearAllFiltersTitle: 'Clear all filters?',
  clearAllFiltersDescription:
    'This removes all editable filters from this search.',
  clearFilters: 'Clear filters',
  keepFilters: 'Keep filters',
  searchFilters: 'Search filters',
  searchFiltersPlaceholder: 'Search filters…',
  ungroupedFields: 'General',
  removeFieldFilter: 'Remove {field} filter',
  fieldOperator: '{field} {operator}',
  allFiltersRemoved: 'All filters removed',
  editableFiltersRemoved: 'Editable filters removed',
  searchLoading: 'Loading',
  labelValue: '{label} {value}',
  enterValuePlaceholder: 'Enter value…',
  // --- FILE-INPUT-NATIVE ---
  photoLibrary: 'Photo Library',
  takePhoto: 'Take Photo',
  chooseFileSource: 'Choose File',
  photosSource: 'Photos',
  filesSource: 'Files',
  replaceFile: 'Replace file',
  addMoreFiles: 'Add more files',
  fileAdded: '{name} added',
  filesAdded: '{count} files added',
  fileRemoved: '{name} removed',
  cameraAccessDenied:
    'Camera access is off for this app. You can turn it on in Settings.',
  filePickerFailed: 'The file could not be added',
  fileSizeBytes: '{size} bytes',
  fileSizeKilobytes: '{size} KB',
  fileSizeMegabytes: '{size} MB',
  // --- APP-CALENDAR ---
  calendarDayMarks: '{count} events',
  calendarDayMarksOne: '{count} event',
  // --- PLATFORM-WEBVIEW ---
  webContentFailed: 'This page didn’t load',
  webContentRetry: 'Try again',
  webContentOpenInBrowser: 'Open in browser',
  mediaPlay: 'Play',
  mediaPause: 'Pause',
  mediaSkipBack: 'Back {seconds} seconds',
  mediaSkipForward: 'Forward {seconds} seconds',
  mediaPosition: 'Position',
  mediaPositionValue: '{elapsed} of {duration}',
  mediaRate: 'Playback speed',
  mediaRateValue: '{rate}×',
  mediaUnavailable: 'Playback isn’t available here',
  mediaFailed: 'This couldn’t be played',
  videoNamed: 'Video, {title}',
  videoUntitled: 'Video',
  videoPictureInPicture: 'Picture in Picture',
  videoEnterFullscreen: 'Full screen',
  videoExitFullscreen: 'Exit full screen',
  // --- DRAG-DROP ---
  dragMoveUp: 'Move up',
  dragMoveDown: 'Move down',
  dragMoveToTop: 'Move to top',
  dragMoveToBottom: 'Move to bottom',
  dragMoveToList: 'Move to {list}',
  dragMoved: '{item}, position {position}',
  dragMovedInList: '{item}, {list}, position {position}',
  chartSummary: '{count} points, {series} series',
  chartSeriesRange: '{label}: from {first} to {last}, low {low}, high {high}',
  chartPoint: '{label}: {value}',
  chartShare: '{label}: {value}, {percent}',
  chartAdjustHint: 'Swipe up or down to move through the points',
  chartNoData: 'No data',
  chartLegendHint: 'Selects this share',
  // --- GESTURE-A11Y ---
  holdAction: 'Hold',
  showMenuAction: 'Show menu',
  // --- CODEBLOCK-LONG ---
  codeLineCount: '{count} lines',
  codeLineCountOne: '{count} line',
  codeLinesRange: 'Lines {first}–{last} of {count}',
  codeLineOne: 'Line {line} of {count}',
  codeLineChars: 'Line {line}, characters {first}–{last} of {total}',
  codeReadHint: 'Swipe up or down to read the next or previous lines',
  codeFirstLines: 'First lines',
  codeLastLines: 'Last lines',
  // --- FILE-INPUT-PHOTOS ---
  photoRecents: 'Recents',
  photoAddCount: 'Add ({count})',
  photoKind: 'Photo',
  videoKind: 'Video',
  photoCell: '{kind}, {date}',
  videoCell: '{kind}, {date}, {duration}',
  photoOrder: 'Number {count}',
  photosSelected: '{count} selected',
  photosSelectedOne: '{count} selected',
  photoLimitedNotice: 'This app can see only the photos you selected.',
  photoManage: 'Manage',
  photoSelectMore: 'Select More Photos',
  openSettings: 'Open Settings',
  photoAccessOff: 'Photo access is off',
  photoAccessRestricted: 'Photo access is restricted on this device',
  choosePhotos: 'Choose Photos',
  photoNone: 'No photos or videos',
  videoTooLong: 'Longer than {duration}',
  fileTooLong: '{name} is longer than {duration}',
  photosAdding: 'Adding photos',
  photoNotDownloaded: '{name} could not be downloaded',
  // --- SLIDER_RANGE ---
  minimumThumb: 'Minimum value',
  maximumThumb: 'Maximum value',
  sliderRangeValue: '{start} – {end}',
};

/** Fills `{name}` placeholders in a catalog template; an unknown placeholder is left as written. */
export function formatMessage(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in values ? String(values[name]) : whole,
  );
}

/**
 * Fills a `{count}` template with `count` formatted for the catalog's locale (grouped: "1,000 results"); `oneTemplate`,
 * when given, is used for counts whose plural category is `one` (`pluralCategory`: the engine's Intl.PluralRules or
 * the polyfill an app installed as the global, else one for exactly 1). Other placeholders come from `values`.
 */
export function formatCountMessage(
  strings: Pick<Strings, 'locale'>,
  template: string,
  count: number,
  oneTemplate?: string,
  values: Readonly<Record<string, string | number>> = {},
): string {
  const chosen =
    oneTemplate !== undefined && pluralCategory(strings, count) === 'one'
      ? oneTemplate
      : template;
  return formatMessage(chosen, {
    ...values,
    count: formatNumber(strings, count),
  });
}

/** A `|`-separated catalog list (weekday names) as its items. */
export function catalogList(value: string): string[] {
  return value.split('|');
}

/** The nearest InternationalizationProvider's strings, or en-US without one. */
export function useStrings(): Strings {
  return useContext(InternationalizationContext)?.strings ?? EN_US_STRINGS;
}
