// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file TransferList.tsx
 * @input Option data, Core List's reorder entry, the translator, and the
 *   selector's busy state
 * @output Exports TransferList with immediate transfers, vertical reordering, and responsive scroll ownership
 * @position Core collection input; consumed by index.ts, TransferListSelector, docs, and tests
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/TransferList/TransferList.doc.mjs
 * - /packages/core/src/TransferList/TransferList.test.tsx
 * - /packages/core/src/TransferList/index.ts
 * - /docs/specs/components/TransferList/TransferList.spec.md
 */

import {
  Fragment,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  use,
  type ReactNode,
  type RefObject,
  type SVGProps,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {useAnnounce} from '../hooks/useAnnounce';
import {useAnnounceRenderedText} from '../hooks/useAnnounceRenderedText';
import {useCommittedRefInto} from '../hooks/useCommittedRef';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/TransferList/TransferList.generated';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {adaptReorderable, reorderableOptions} from '../internal/reorder';
import {reorderHandle} from '../internal/reorderHandle.stylex';
import {Item} from '../Item/Item';
import {Link} from '../Link/Link';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {
  transferActionProps,
  transferActionsIn,
} from '../privateAttributes/transferAction.stylex';
import {reorderHandlesIn} from '../privateAttributes/listReorder.stylex';
import {
  transferRowIn,
  transferRowProps,
} from '../privateAttributes/transferRow.stylex';
import type {Reorderable, ReorderMove} from '../reorderable/createReorderable';
import {Text} from '../Text/Text';
import {TextInput} from '../TextInput/TextInput';
import {
  borderVars,
  colorVars,
  focusVars,
  sizeVars,
  spacingVars,
} from '../theme/tokens.stylex';
import {Tooltip} from '../Tooltip/Tooltip';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {
  focusForLastInputTemporarily,
  isFocusUnclaimed,
} from '../utils/focusReturn';
import {LayoutChangeSnapshot} from '../motion/LayoutChangeSnapshot';
import {groupItems} from '../utils/groupItems';
import {joinAriaIDs} from '../utils/inputAria';
import {useFocusLeavingChange} from '../utils/useFocusLeavingChange';
import {useInteractionModalityTracking} from '../utils/interactionModality';
import {mergeProps} from '../utils/mergeProps';
import {isHTMLElement} from '../utils/nodeType';
import {isRenderable} from '../utils/isRenderable';
import {themeProps} from '../utils/themeProps';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {areOrderedValuesEqual, moveValue} from './moveValue';
import {transferListVars} from './tokens.stylex';
import {TransferListBusyContext} from './transferListBusy';

registerEnglishFallback(english);

// The registry has no shared add icon, so Add draws this plus glyph through
// `Icon`, which still gives it the icon pipeline's size and colour.
function PlusIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}>
      <path d="M5 12h14" />
      <path d="M12 5v14" />
    </svg>
  );
}

/** A transfer the list asked for, announced when the owner's value shows it. */
interface PendingTransfer<T> {
  /** The values the transfer adds or removes. */
  readonly values: ReadonlyArray<T>;
  readonly isAdd: boolean;
  /** The announcement, by the committed selected count. */
  readonly message: (count: number) => string;
  /** The value when the list asked for the transfer. */
  readonly from: ReadonlyArray<T>;
}

/** The focused transfer action, by its index among its panel's enabled actions. */
interface FocusedAction {
  readonly element: Element;
  readonly side: 'selected' | 'available';
  readonly index: number;
}

/** What a `value` change noted before the DOM changed. */
interface NotedValueChange<T> {
  readonly announcement: PendingTransfer<T> | null;
  readonly focus: FocusedAction | null;
}

/** A panel's Add or Remove actions that can take focus after a transfer. */
function enabledActionsIn(
  panel: HTMLElement,
  side: 'selected' | 'available',
): HTMLElement[] {
  return transferActionsIn(panel, side).filter(
    action =>
      action.getAttribute('aria-disabled') !== 'true' ||
      action.getAttribute('aria-busy') === 'true',
  );
}

function focusedActionIn(
  root: HTMLElement | null,
  selectedPanel: HTMLElement | null,
  availablePanel: HTMLElement | null,
): FocusedAction | null {
  const active =
    root == null
      ? null
      : (root.getRootNode() as Document | ShadowRoot).activeElement;
  if (active == null) {
    return null;
  }
  for (const [side, panel] of [
    ['selected', selectedPanel],
    ['available', availablePanel],
  ] as const) {
    const index =
      panel == null
        ? -1
        : enabledActionsIn(panel, side).indexOf(active as HTMLElement);
    if (index >= 0) {
      return {element: active, side, index};
    }
  }
  return null;
}

// The phone layout: one column, and the page, not each panel, scrolls.
const NARROW = '@container (max-width: 40rem)';

export interface TransferListOption<T extends string = string> {
  /** Stable value written to the controlled value array. */
  value: T;
  /** Visible option name and the basis of action labels. */
  label: string;
  /** Optional searchable metadata. Not rendered in the default row. */
  description?: ReactNode;
  /** Optional group heading on the available side. */
  group?: string;
  /** Prevents moving the option between the selected and available lists. */
  isTransferDisabled?: boolean;
  /** Explains why a transfer is unavailable. */
  disabledMessage?: string;
}

export interface TransferListProps<T extends string = string> extends Omit<
  BaseProps<HTMLDivElement>,
  'onChange'
> {
  /** Ref forwarded to the root group. */
  ref?: React.Ref<HTMLDivElement>;
  /** Accessible name for the complete control. */
  label: string;
  /** Visually hides the label while retaining its accessible name. */
  isLabelHidden?: boolean;
  /** Supporting guidance shown below the label. */
  description?: string;
  /** Complete option catalog. Option values must be unique. */
  options: ReadonlyArray<TransferListOption<T>>;
  /**
   * Disables every transfer, reorder, Clear, Add all and search control. The
   * row controls and the search field stay focusable. @default false
   */
  isDisabled?: boolean;
  /** Ordered selected values. This array is the single source of truth. */
  value: ReadonlyArray<T>;
  /**
   * Called with the next ordered selection after a committed change. It is a
   * new array, so a `useState` setter can take it.
   */
  onChange: (value: T[]) => void;
  /** Heading for the selected panel. @default 'Selected' */
  selectedLabel?: string;
  /** Heading for the available panel. @default 'Available' */
  availableLabel?: string;
  /** Shows one search field that filters both panels. @default false */
  hasSearch?: boolean;
  /** Accessible label for search. Defaults to `Search ${label}`. */
  searchLabel?: string;
  /** Search input placeholder. @default 'Search…' */
  searchPlaceholder?: string;
  /**
   * Makes the selected options reorderable through core List's reorder
   * handle (touch hold, mouse drag, keys, reorder mode): pass the object
   * `createReorderable` makes. Its `isReorderable(value)` decides which
   * options move. One it rejects at either end of the list also keeps the
   * others from moving past it. Each move goes to its `onReorder({key, to})`,
   * `to` being the value's index in `value` after the move. Paused while a
   * search filters the panel. Without it, the selected options keep their
   * order.
   */
  reorderable?: Reorderable<T>;
  /** Shows an Add all action. @default false */
  hasSelectAll?: boolean;
  /** Shows a Clear action. Transfer-disabled selected options are retained. */
  hasClear?: boolean;
  /** Customizes primary row content without changing built-in behavior. */
  renderOption?: (option: TransferListOption<T>) => ReactNode;
  /** Empty copy for the selected panel. */
  selectedEmptyText?: string;
  /** Empty copy for the available panel. */
  availableEmptyText?: string;
  /**
   * Shown in a panel while a search matches none of its options. An element
   * can carry a link or an action. @default 'No results'
   */
  emptySearchText?: ReactNode;
}

// Core List's handle is its grip alone. It stays clear of its row's edge by
// its target's reach, less the row's inset: the compact rows keep Item's
// inset, `--spacing-2`. Under a coarse pointer a finger's target reaches
// further.
const GRIP = reorderHandle.grip;
const TARGET_REACH = reorderHandle.targetReach;
// The panel's heading is not a row, so it reads the compact rows' inset.
const INSET = `var(--_item-inset-inline, ${spacingVars['--spacing-2']})`;
const GUARD = `max(0px, calc(${TARGET_REACH} - ${INSET}))`;
const TOUCH_GUARD = `max(0px, calc(${reorderHandle.touchReach} - ${INSET}))`;
// A hanging handle sits its grip and its target's reach outside its row's
// content, and its target reaches past that. The row's own inset holds part
// of that room.
const HANG_ROOM = `calc(${GRIP} + 2 * ${TARGET_REACH} - ${spacingVars['--spacing-2']})`;
// A handle in its row at the start takes its grip and the row's gap.
const START_ROOM = `calc(${GUARD} + ${GRIP} + ${spacingVars['--spacing-2']})`;
const TOUCH_START_ROOM = `calc(${TOUCH_GUARD} + ${GRIP} + ${spacingVars['--spacing-2']})`;

const styles = stylex.create({
  // Core List's reorder handle sits at its row's end, or its start (the
  // owner's `handle.placement`). Where the handles hang outside their rows
  // (`revealBehavior: 'adaptive'`), core List keeps their room while it
  // reorders. The panel's heading moves in by the same room, and so does
  // every row while a search pauses reordering, so nothing moves as the query
  // changes. Under a coarse pointer the handles sit in their rows. A row
  // without a handle keeps its label, or its Remove, clear of where the
  // handles sit in their rows, so every label and every Remove keeps its
  // column.
  hangRoomAtStart: {
    paddingInlineStart: {
      default: `calc(${spacingVars['--spacing-3']} + ${HANG_ROOM})`,
      '@media (pointer: coarse)': `calc(${spacingVars['--spacing-3']} + ${TOUCH_START_ROOM})`,
    },
  },
  hangRoomAtEnd: {
    paddingInlineEnd: {
      default: `calc(${spacingVars['--spacing-3']} + ${HANG_ROOM})`,
      '@media (pointer: coarse)': spacingVars['--spacing-3'],
    },
  },
  // While core List keeps the hanging handles' room, a row without a handle
  // needs none of its own, except under a coarse pointer.
  clearsHandleAtStart: {
    paddingInlineStart: {
      default: spacingVars['--spacing-3'],
      '@media (pointer: coarse)': `calc(${spacingVars['--spacing-3']} + ${TOUCH_START_ROOM})`,
    },
  },
  clearsShownHandleAtStart: {
    paddingInlineStart: {
      default: `calc(${spacingVars['--spacing-3']} + ${START_ROOM})`,
      '@media (pointer: coarse)': `calc(${spacingVars['--spacing-3']} + ${TOUCH_START_ROOM})`,
    },
  },
  // At the end, a handle that always shows sits against Remove, in its end
  // slot. One that shows on hover sits after the end slot, past the row's
  // gap, where it takes a place only under a coarse pointer.
  clearsShownHandleAtEnd: {
    marginInlineEnd: {
      default: `calc(${GRIP} + ${GUARD})`,
      '@media (pointer: coarse)': `calc(${GRIP} + ${TOUCH_GUARD})`,
    },
  },
  clearsHandleAtEnd: {
    marginInlineEnd: {
      default: 0,
      '@media (pointer: coarse)': `calc(${spacingVars['--spacing-2']} + ${GRIP} + ${TOUCH_GUARD})`,
    },
  },
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: 0,
    minWidth: 0,
    containerType: 'inline-size',
    [transferListVars['--transfer-list-panel-min-block-size']]: '12rem',
    [transferListVars['--transfer-list-panel-max-block-size']]: '20rem',
  },
  heading: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-3'],
  },
  controls: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: spacingVars['--spacing-2'],
    minWidth: 0,
    padding: spacingVars['--spacing-3'],
  },
  search: {flex: 1, minWidth: 0},
  panels: {
    display: 'grid',
    gridTemplateColumns: {
      default: 'minmax(0, 1fr) minmax(0, 1fr)',
      [NARROW]: 'minmax(0, 1fr)',
    },
    gap: 0,
    minWidth: 0,
  },
  panel: {
    display: 'flex',
    flexDirection: 'column',
    minWidth: 0,
    // In the phone layout the body does not scroll, so the panel does not
    // clip. On iOS, that clip around the list's own clip draws the row at its
    // edge one point off while rows glide.
    overflow: {
      default: 'hidden',
      [NARROW]: 'visible',
    },
    // Inset, not the shared offset: the panel's own edge is the container
    // boundary, so an outset ring would fall outside the component.
    outlineOffset: {
      default: '0',
      ':focus-visible': `calc(-1 * ${focusVars['--focus-outline-width']})`,
    },
  },
  panelDivider: {
    borderInlineStartWidth: {
      default: borderVars['--border-width'],
      [NARROW]: 0,
    },
    borderInlineStartStyle: 'solid',
    borderInlineStartColor: colorVars['--color-border'],
    borderBlockStartWidth: {
      default: 0,
      [NARROW]: borderVars['--border-width'],
    },
    borderBlockStartStyle: 'solid',
    borderBlockStartColor: colorVars['--color-border'],
  },
  panelHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingVars['--spacing-2'],
    backgroundColor: {
      default: 'transparent',
      [NARROW]: colorVars['--color-background-body'],
    },
    paddingBlock: spacingVars['--spacing-2'],
    paddingInline: spacingVars['--spacing-3'],
    borderBlockEndWidth: borderVars['--border-width'],
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: colorVars['--color-border'],
  },
  // Clear and Add all stand alone in the header. Each keeps a target of at
  // least 24 px (WCAG 2.5.8), and its text stays on the heading's line.
  headerAction: {
    minBlockSize: sizeVars['--size-element-sm'],
  },
  panelBody: {
    minBlockSize: {
      default: transferListVars['--transfer-list-panel-min-block-size'],
      [NARROW]: 0,
    },
    maxBlockSize: {
      default: transferListVars['--transfer-list-panel-max-block-size'],
      [NARROW]: 'none',
    },
    overflowY: {
      default: 'auto',
      [NARROW]: 'visible',
    },
    overscrollBehavior: {
      default: 'contain',
      [NARROW]: 'auto',
    },
    scrollbarGutter: {
      default: 'stable',
      [NARROW]: 'auto',
    },
    padding: 0,
  },
  groupHeading: {
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-3'],
    marginBlockStart: {
      default: spacingVars['--spacing-1'],
      ':first-child': 0,
    },
  },
  // A disabled row still takes the pointer, so its disabled controls show
  // their tooltips on hover.
  disabledItem: {
    pointerEvents: 'auto',
  },
  // A disabled row already dims its end content, Remove included. Remove's
  // own disabled dim would make it fainter than the list's other controls.
  removeInDisabledRow: {
    opacity: 1,
  },
  item: {
    minWidth: 0,
    paddingInline: spacingVars['--spacing-3'],
  },
  empty: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minBlockSize: {
      default: transferListVars['--transfer-list-panel-min-block-size'],
      [NARROW]: 0,
    },
    padding: spacingVars['--spacing-4'],
    textAlign: 'center',
  },
});

// Case folding is locale-independent here, matching Selector, MultiSelector,
// and CommandPalette. Locale-sensitive folding would mean raw Intl access,
// which the shipped packages route through the provider instead.
function matchesQuery<T extends string>(
  option: TransferListOption<T>,
  query: string,
): boolean {
  if (query === '') {
    return true;
  }
  const description =
    typeof option.description === 'string' ? option.description : '';
  return [option.label, description, option.group ?? ''].some(part =>
    part.toLowerCase().includes(query),
  );
}

interface DisabledHandleTooltipProps {
  rootRef: RefObject<HTMLElement | null>;
  value: string;
  content: string;
}

/**
 * The tooltip and description of a disabled list's reorder handle, which say
 * why the row does not move. Core List renders the handle, so the tooltip
 * finds it in its row, through List's handle marker, when it attaches.
 */
function DisabledHandleTooltip({
  rootRef,
  value,
  content,
}: DisabledHandleTooltipProps) {
  const anchorRef = useMemo(
    () => ({
      get current() {
        const root = rootRef.current;
        const row = root == null ? null : transferRowIn(root, value);
        const handle = row == null ? undefined : reorderHandlesIn(row)[0];
        return handle != null && isHTMLElement(handle) ? handle : null;
      },
    }),
    [rootRef, value],
  );
  return <Tooltip anchorRef={anchorRef} content={content} />;
}

/**
 * A controlled dual-panel collection input for choosing and ordering values.
 * Selection, ordering, drafts, persistence, and saved views stay explicit in
 * the consumer; this component owns only search and active gesture state.
 *
 * @example
 * ```
 * const [columns, setColumns] = useState(['name', 'status']);
 * <TransferList
 *   label="Table columns"
 *   options={columnOptions}
 *   value={columns}
 *   onChange={setColumns}
 * />
 * ```
 */
export function TransferList<T extends string = string>({
  label,
  isLabelHidden = false,
  description,
  options: optionsFromProps,
  isDisabled = false,
  value,
  onChange,
  selectedLabel: selectedLabelFromProps,
  availableLabel: availableLabelFromProps,
  hasSearch = false,
  searchLabel,
  searchPlaceholder: searchPlaceholderFromProps,
  reorderable: reorderableProp,
  hasSelectAll = false,
  hasClear = false,
  renderOption,
  selectedEmptyText: selectedEmptyTextFromProps,
  availableEmptyText: availableEmptyTextFromProps,
  emptySearchText: emptySearchTextFromProps,
  xstyle,
  className,
  style,
  ref,
  role,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
  ...restProps
}: TransferListProps<T>): ReactNode {
  const t = useComponentTranslator();
  const selectedLabel =
    selectedLabelFromProps ?? t('@astryx.transferList.selectedLabel');
  const availableLabel =
    availableLabelFromProps ?? t('@astryx.transferList.availableLabel');
  const searchPlaceholder =
    searchPlaceholderFromProps ?? t('@astryx.transferList.searchPlaceholder');
  const selectedEmptyText =
    selectedEmptyTextFromProps ?? t('@astryx.transferList.selectedEmpty');
  const availableEmptyText =
    availableEmptyTextFromProps ?? t('@astryx.transferList.availableEmpty');
  const emptySearchText =
    emptySearchTextFromProps ?? t('@astryx.transferList.noResults');
  const labelId = useId();
  const descriptionId = useId();
  const selectedHeadingId = useId();
  const availableHeadingId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const emptySearchRef = useRef<HTMLDivElement | null>(null);
  const {ref: modalityRef} = useInteractionModalityTracking();
  const mergedRef = useMergedRefs(ref, rootRef, modalityRef);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const selectedPanelRef = useRef<HTMLDivElement | null>(null);
  const availablePanelRef = useRef<HTMLDivElement | null>(null);
  const currentValueRef = useRef<ReadonlyArray<T>>(value);
  const [query, setQuery] = useState('');
  const announce = useAnnounce();
  const isBusy = use(TransferListBusyContext);

  // A render React discards, as a suspended transition does, must not leave
  // its value for the handlers.
  useCommittedRefInto(currentValueRef, value);

  // An option's own message names its own constraint.
  // It does not apply to a disabled list.
  const options = useMemo(
    () =>
      isDisabled
        ? optionsFromProps.map(option => ({
            ...option,
            isTransferDisabled: true,
            disabledMessage: undefined,
          }))
        : optionsFromProps,
    [isDisabled, optionsFromProps],
  );

  const optionByValue = useMemo(() => {
    const map = new Map<T, TransferListOption<T>>();
    options.forEach(option => map.set(option.value, option));
    return map;
  }, [options]);
  const selectedValues = useMemo(() => new Set(value), [value]);
  const normalizedQuery = query.trim().toLowerCase();
  const selectedOptions = useMemo(
    () =>
      value
        .map(optionValue => optionByValue.get(optionValue))
        .filter(
          (option): option is TransferListOption<T> =>
            option != null && matchesQuery(option, normalizedQuery),
        ),
    [normalizedQuery, optionByValue, value],
  );
  const availableOptions = useMemo(
    () =>
      options.filter(
        option =>
          !selectedValues.has(option.value) &&
          matchesQuery(option, normalizedQuery),
      ),
    [normalizedQuery, options, selectedValues],
  );
  // Ungrouped options come first, as in Typeahead and PowerSearch.
  const groupedAvailable = useMemo(
    () =>
      groupItems(
        availableOptions.map(option => ({
          id: option.value,
          label: option.label,
          auxiliaryData: {group: option.group || undefined},
          option,
        })),
        {ungroupedFirst: true},
      ),
    [availableOptions],
  );

  const commit = useCallback(
    (nextValue: T[]) => {
      currentValueRef.current = nextValue;
      onChange(nextValue);
    },
    [onChange],
  );

  // Announce a transfer once the owner's value shows it. When a value change
  // removes the focused action, keep focus in the list.
  const announcementRef = useRef<PendingTransfer<T> | null>(null);
  const noteValueChange = useFocusLeavingChange(
    value,
    (): NotedValueChange<T> | null => {
      const announcement = announcementRef.current;
      announcementRef.current = null;
      const focus = focusedActionIn(
        rootRef.current,
        selectedPanelRef.current,
        availablePanelRef.current,
      );
      return announcement == null && focus == null
        ? null
        : {announcement, focus};
    },
    (
      {announcement, focus}: NotedValueChange<T>,
      committed: ReadonlyArray<T>,
    ) => {
      if (
        announcement != null &&
        announcement.values.every(
          item => committed.includes(item) === announcement.isAdd,
        )
      ) {
        announce(announcement.message(committed.length));
      } else if (
        announcement != null &&
        announcementRef.current == null &&
        areOrderedValuesEqual(committed, announcement.from)
      ) {
        // An owner that rebuilds an equal value, say for a saving state, has
        // not answered yet.
        announcementRef.current = announcement;
      }
      if (focus == null || focus.element.isConnected) {
        return;
      }
      const panel =
        focus.side === 'selected'
          ? selectedPanelRef.current
          : availablePanelRef.current;
      const actions = panel == null ? [] : enabledActionsIn(panel, focus.side);
      const target =
        actions[Math.min(focus.index, actions.length - 1)] ??
        (hasSearch ? searchRef.current : panel);
      if (target != null) {
        focusForLastInputTemporarily(target);
      }
    },
  );
  const requestTransfer = useCallback(
    (nextValue: T[], announcement: Omit<PendingTransfer<T>, 'from'>) => {
      announcementRef.current = {...announcement, from: value};
      commit(nextValue);
    },
    [commit, value],
  );

  // A press that leaves focus on nothing, or elsewhere in the list, focuses
  // the pressed action first, as a native button press does in Chromium.
  // Focus elsewhere on the page stays.
  const focusPressedAction = useCallback((action: HTMLElement) => {
    const root = rootRef.current;
    if (root == null) {
      return;
    }
    const active = (root.getRootNode() as Document | ShadowRoot).activeElement;
    if (
      active !== action &&
      ((active != null && root.contains(active)) || isFocusUnclaimed(root))
    ) {
      action.focus({preventScroll: true});
    }
  }, []);

  const addOption = useCallback(
    (option: TransferListOption<T>) => {
      if (
        isBusy ||
        option.isTransferDisabled ||
        currentValueRef.current.includes(option.value)
      ) {
        return;
      }
      requestTransfer([...currentValueRef.current, option.value], {
        values: [option.value],
        isAdd: true,
        message: count =>
          t('@astryx.transferList.announceAdded', {label: option.label, count}),
      });
    },
    [isBusy, requestTransfer, t],
  );

  const removeOption = useCallback(
    (option: TransferListOption<T>) => {
      if (isBusy || option.isTransferDisabled) {
        return;
      }
      requestTransfer(
        currentValueRef.current.filter(item => item !== option.value),
        {
          values: [option.value],
          isAdd: false,
          message: count =>
            t('@astryx.transferList.announceRemoved', {
              label: option.label,
              count,
            }),
        },
      );
    },
    [isBusy, requestTransfer, t],
  );

  const addAll = useCallback(() => {
    if (isBusy) {
      return;
    }
    const additions = options
      .filter(
        option =>
          !option.isTransferDisabled &&
          !currentValueRef.current.includes(option.value),
      )
      .map(option => option.value);
    if (additions.length > 0) {
      requestTransfer([...currentValueRef.current, ...additions], {
        values: additions,
        isAdd: true,
        message: () =>
          t('@astryx.transferList.announceBulkAdded', {
            count: additions.length,
          }),
      });
    }
  }, [isBusy, options, requestTransfer, t]);

  const clearSelected = useCallback(() => {
    if (isBusy) {
      return;
    }
    const removals = currentValueRef.current.filter(optionValue => {
      const option = optionByValue.get(optionValue);
      return option != null && !option.isTransferDisabled;
    });
    if (removals.length > 0) {
      requestTransfer(
        currentValueRef.current.filter(item => !removals.includes(item)),
        {
          values: removals,
          isAdd: false,
          message: () =>
            t('@astryx.transferList.announceBulkRemoved', {
              count: removals.length,
            }),
        },
      );
    }
  }, [isBusy, optionByValue, requestTransfer, t]);

  // Reordering is off while a search filters the panel. A hidden row could
  // otherwise move past the shown rows.
  const isOrdering = reorderableProp != null && normalizedQuery === '';
  const keepsHandleRoom = reorderableProp != null;
  // The owner's object decides which values move and takes each move.
  const owner =
    reorderableProp == null ? undefined : reorderableOptions(reorderableProp);
  const canMove = useCallback(
    (optionValue: T) => owner?.isReorderable?.(optionValue) ?? true,
    [owner],
  );
  const isHandleAtStart = owner?.handle?.placement === 'start';
  // An ordering list is read for its order, so its handles show by default.
  const isHandleAlwaysVisible =
    (owner?.handle?.revealBehavior ?? 'always') === 'always';
  const hangRoom =
    keepsHandleRoom && !isHandleAlwaysVisible
      ? isHandleAtStart
        ? styles.hangRoomAtStart
        : styles.hangRoomAtEnd
      : null;
  // The selected panel's heading starts in its labels' column.
  const headingRoom =
    keepsHandleRoom && isHandleAtStart && isHandleAlwaysVisible
      ? styles.clearsShownHandleAtStart
      : hangRoom;
  // At the start, where a row without a handle keeps its label: in the
  // movable rows' column while the list reorders, and in the hanging
  // handles' room while a search pauses it.
  const startRoomWithoutHandle =
    keepsHandleRoom && isHandleAtStart
      ? isHandleAlwaysVisible
        ? styles.clearsShownHandleAtStart
        : isOrdering
          ? styles.clearsHandleAtStart
          : styles.hangRoomAtStart
      : null;
  const reorderSelected = useCallback(
    ({key, to: toIndex}: ReorderMove) => {
      if (isBusy) {
        return;
      }
      const shown = selectedOptions.map(option => option.value);
      const fromIndex = shown.indexOf(key as T);
      if (fromIndex < 0 || fromIndex === toIndex || shown[toIndex] == null) {
        return;
      }
      const order = moveValue(shown, key as T, toIndex);
      // The shown rows' new order goes back into the places the shown values
      // held. So a value without an option keeps its place in this order.
      const isShown = new Set(shown);
      let next = 0;
      const nextValue = currentValueRef.current.map(item =>
        isShown.has(item) ? order[next++] : item,
      );
      if (owner == null) {
        return;
      }
      // In the value's terms: where the moved value lands. The owner moving
      // it there keeps the shown rows in this order.
      owner.onReorder({key: key as T, to: nextValue.indexOf(key as T)});
    },
    [isBusy, owner, selectedOptions],
  );
  // The owner's object, adapted so List's moves among the shown rows reach
  // the owner in the value's terms. Its engine is the owner's, so nothing
  // here loads the reorder, and the owner's `start(key)` finds this list.
  const reorderable = useMemo(
    () =>
      isOrdering && reorderableProp != null
        ? adaptReorderable<string, number>(reorderableProp, {
            onReorder: reorderSelected,
            isReorderable: key => canMove(key as T),
          })
        : undefined,
    [canMove, isOrdering, reorderSelected, reorderableProp],
  );

  const handleSearch = useCallback(
    (nextQuery: string) => {
      setQuery(nextQuery);
      const normalized = nextQuery.trim().toLowerCase();
      if (normalized === '') {
        announce('');
      } else {
        const count = options.filter(option =>
          matchesQuery(option, normalized),
        ).length;
        if (count > 0) {
          announce(t('@astryx.transferList.announceSearchResults', {count}));
        }
      }
    },
    [announce, options, t],
  );

  const isSearchEmpty =
    normalizedQuery !== '' &&
    selectedOptions.length === 0 &&
    availableOptions.length === 0;
  useAnnounceRenderedText(emptySearchRef, isSearchEmpty, normalizedQuery);

  // A busy selector keeps each action focusable and announces it as busy.
  const busyProps = (canAct: boolean) => ({
    'aria-disabled': isBusy || undefined,
    'aria-busy': (isBusy && canAct) || undefined,
  });

  const optionActions = (
    option: TransferListOption<T>,
    side: 'selected' | 'available',
  ) => {
    const isTransferDisabled = option.isTransferDisabled === true;
    const isAdd = side === 'available';
    const action = (
      <IconButton
        label={t(
          isAdd
            ? '@astryx.transferList.addOption'
            : '@astryx.transferList.removeOption',
          {label: option.label},
        )}
        icon={<Icon icon={isAdd ? PlusIcon : 'close'} size="sm" />}
        size="sm"
        variant="ghost"
        isDisabled={isTransferDisabled}
        {...busyProps(!isTransferDisabled)}
        tooltip={
          isTransferDisabled
            ? (option.disabledMessage ??
              t('@astryx.transferList.transferDisabled', {label: option.label}))
            : undefined
        }
        {...transferActionProps(side)}
        onClick={event => {
          focusPressedAction(event.currentTarget);
          if (isAdd) {
            addOption(option);
          } else {
            removeOption(option);
          }
        }}
        // A row that keeps its place has no handle: its Remove keeps the
        // movable rows' column, clear of where their handles sit. While a
        // search pauses reordering, no row has a handle, so every Remove
        // keeps the row's end, as without the option.
        xstyle={
          isAdd
            ? undefined
            : [
                keepsHandleRoom &&
                  !isHandleAtStart &&
                  isOrdering &&
                  !canMove(option.value) &&
                  (isHandleAlwaysVisible
                    ? styles.clearsShownHandleAtEnd
                    : styles.clearsHandleAtEnd),
                isDisabled && styles.removeInDisabledRow,
              ]
        }
      />
    );
    if (isAdd) {
      return action;
    }
    if (!isDisabled || !isOrdering || !canMove(option.value)) {
      return action;
    }
    return (
      <>
        {action}
        <DisabledHandleTooltip
          rootRef={rootRef}
          value={option.value}
          content={t('@astryx.transferList.reorderDisabled', {
            label: option.label,
          })}
        />
      </>
    );
  };

  const transferItem = (
    option: TransferListOption<T>,
    side: 'selected' | 'available',
  ) => {
    // Transfer and reorder are separate states of the row's own target. A
    // row the owner keeps in place is `fixed`.
    const theme = themeProps('transfer-list-item', {
      side,
      state: option.isTransferDisabled ? 'disabled' : 'enabled',
      reorder:
        side === 'selected' && isOrdering
          ? canMove(option.value)
            ? 'movable'
            : 'fixed'
          : undefined,
    });
    if (side === 'selected') {
      return (
        <ListItem
          key={option.value}
          itemKey={option.value}
          label={renderOption?.(option) ?? option.label}
          endContent={optionActions(option, side)}
          // A disabled list keeps each handle as a focusable disabled
          // control. Core List ends its reorder mode and sends a drag home.
          isDisabled={isDisabled}
          xstyle={[
            styles.item,
            // While a search pauses reordering, core List keeps no room for
            // hanging handles, so each row keeps it.
            !isOrdering && hangRoom,
            // A row without a handle keeps its label clear of where the
            // handles sit. While a search pauses reordering, no row has a
            // handle, and every row keeps that place, so nothing moves as the
            // query changes.
            (!isOrdering || !canMove(option.value)) && startRoomWithoutHandle,
            isDisabled && styles.disabledItem,
          ]}
          {...transferRowProps(option.value)}
          {...theme}
        />
      );
    }
    return (
      <Item
        key={option.value}
        as="li"
        density="compact"
        label={renderOption?.(option) ?? option.label}
        endContent={optionActions(option, side)}
        xstyle={styles.item}
        {...theme}
      />
    );
  };

  // As clearSelected: a value with no option keeps its place, so it does not
  // make Clear able to act.
  const canClear = value.some(optionValue => {
    const option = optionByValue.get(optionValue);
    return option != null && !option.isTransferDisabled;
  });
  const canAddAll = options.some(
    option => !option.isTransferDisabled && !value.includes(option.value),
  );

  const describedBy =
    [ariaDescribedBy, isRenderable(description) ? descriptionId : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div
      ref={mergedRef}
      {...restProps}
      {...mergeProps(
        themeProps('transfer-list'),
        stylex.props(styles.root, xstyle),
        className,
        style,
      )}
      role={role ?? 'group'}
      aria-labelledby={joinAriaIDs(labelId, ariaLabelledBy)}
      aria-describedby={describedBy}>
      <LayoutChangeSnapshot value={value} onBeforeChange={noteValueChange} />
      <div {...stylex.props(styles.heading)}>
        {isLabelHidden ? (
          <VisuallyHidden id={labelId}>{label}</VisuallyHidden>
        ) : (
          <Text id={labelId} type="label" display="block">
            {label}
          </Text>
        )}
        {isRenderable(description) && (
          <Text id={descriptionId} type="supporting" display="block">
            {description}
          </Text>
        )}
      </div>

      {hasSearch && (
        <div {...stylex.props(styles.controls)}>
          <TextInput
            ref={searchRef}
            role="searchbox"
            label={
              searchLabel ?? t('@astryx.transferList.searchLabel', {label})
            }
            isLabelHidden
            value={query}
            placeholder={searchPlaceholder}
            startIcon={<Icon icon="search" size="sm" color="secondary" />}
            hasClear
            width="100%"
            controlXstyle={styles.search}
            isDisabled={isDisabled}
            onChange={handleSearch}
          />
        </div>
      )}

      <div {...stylex.props(styles.panels)}>
        <div
          ref={selectedPanelRef}
          role="group"
          aria-labelledby={selectedHeadingId}
          tabIndex={-1}
          {...mergeProps(
            themeProps('transfer-list-panel', {side: 'selected'}),
            stylex.props(focusOutlineStyles.focusVisible, styles.panel),
          )}>
          <div {...stylex.props(styles.panelHeader, headingRoom)}>
            <Text id={selectedHeadingId} type="label" color="secondary">
              {selectedLabel}
            </Text>
            {hasClear && (
              <Link
                xstyle={styles.headerAction}
                isDisabled={!canClear}
                {...busyProps(canClear)}
                onClick={clearSelected}>
                {t('@astryx.transferList.clear')}
              </Link>
            )}
          </div>
          <div {...stylex.props(styles.panelBody)}>
            {selectedOptions.length > 0 ? (
              <List
                density="compact"
                header={<VisuallyHidden>{selectedLabel}</VisuallyHidden>}
                reorderable={reorderable}>
                {selectedOptions.map(option =>
                  transferItem(option, 'selected'),
                )}
              </List>
            ) : (
              <div ref={emptySearchRef} {...stylex.props(styles.empty)}>
                <Text type="supporting" color="secondary">
                  {normalizedQuery === '' ? selectedEmptyText : emptySearchText}
                </Text>
              </div>
            )}
          </div>
        </div>

        <div
          ref={availablePanelRef}
          role="group"
          aria-labelledby={availableHeadingId}
          tabIndex={-1}
          {...mergeProps(
            themeProps('transfer-list-panel', {side: 'available'}),
            stylex.props(
              focusOutlineStyles.focusVisible,
              styles.panel,
              styles.panelDivider,
            ),
          )}>
          <div {...stylex.props(styles.panelHeader)}>
            <Text id={availableHeadingId} type="label" color="secondary">
              {availableLabel}
            </Text>
            {hasSelectAll && (
              <Link
                xstyle={styles.headerAction}
                isDisabled={!canAddAll}
                {...busyProps(canAddAll)}
                onClick={addAll}>
                {t('@astryx.transferList.addAll')}
              </Link>
            )}
          </div>
          <div {...stylex.props(styles.panelBody)}>
            {availableOptions.length > 0 ? (
              <List
                density="compact"
                header={<VisuallyHidden>{availableLabel}</VisuallyHidden>}>
                {groupedAvailable.map(({heading, items}) => (
                  <Fragment key={heading ?? 'ungrouped'}>
                    {(heading != null || groupedAvailable.length > 1) && (
                      <li
                        role="presentation"
                        {...stylex.props(styles.groupHeading)}>
                        <Text type="body" weight="bold" color="primary">
                          {heading ?? t('@astryx.transferList.ungroupedLabel')}
                        </Text>
                      </li>
                    )}
                    {items.map(({option}) => transferItem(option, 'available'))}
                  </Fragment>
                ))}
              </List>
            ) : (
              <div {...stylex.props(styles.empty)}>
                <Text type="supporting" color="secondary">
                  {normalizedQuery === ''
                    ? availableEmptyText
                    : emptySearchText}
                </Text>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

TransferList.displayName = 'TransferList';
