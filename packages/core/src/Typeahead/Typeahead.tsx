// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Typeahead.tsx
 * @input Uses React, BaseTypeahead, Field, Token, InputGroupContext
 * @output Exports Typeahead styled typeahead component
 * @position Styled wrapper; composes BaseTypeahead with Field or InputGroup
 *
 * Owns the input wrapper (border, padding, status styles), selected value
 * token with spacing compensation, edit mode behavior, and the input-field
 * family's value-busy state (`isLoading`, `changeAction`). Delegates search,
 * keyboard navigation, and dropdown to BaseTypeahead, which owns search-busy.
 *
 * SYNC: When modified, update:
 * - /packages/core/src/Typeahead/index.ts
 * - /apps/storybook/stories/Typeahead.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/Typeahead/ (showcase blocks)
 */

import React, {
  use,
  useCallback,
  useId,
  useRef,
  useMemo,
  useState,
  useOptimistic,
  useTransition,
  type ReactNode,
  type RefObject,
} from 'react';
import {flushSync} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import {BaseTypeaheadFocusContext} from './BaseTypeaheadFocusContext';
import {
  BusyIndicatorLaneProvider,
  createBusyIndicatorLane,
  useIsBusy,
  InputBusyContext,
  type BusyIndicatorLane,
} from './busyIndicatorLane';
import {
  BaseTypeahead,
  type BaseTypeaheadHandle,
  type BaseTypeaheadMenu,
} from './BaseTypeahead';
import {useSize} from '../SizeContext/SizeContext';
import {
  fieldBoxProps,
  fieldEditorProps,
} from '../privateAttributes/focusOwner.stylex';
import {
  Field,
  InputClearButton,
  type InputStatus,
  inputWrapperStyles,
  inputStatusBorderStyles,
  inputStatusHoverShadowStyles,
  inputStatusFocusWithinStyles,
} from '../Field';
import {Token} from '../Token';
import {useTooltip} from '../Tooltip';
import {renderIconSlot, type IconType} from '../Icon';
import {VisuallyHidden} from '../VisuallyHidden';
import {Spinner} from '../Spinner';
import {SpinnerOwnerContext} from '../Spinner/SpinnerOwnerContext';
import {spacingVars, sizeVars} from '../theme/tokens.stylex';
import {groupStyles, inputGroupItemProps} from '../InputGroup/groupStyles';
import {useInputGroup} from '../InputGroup/InputGroupContext';
import {InputGroupInternalContext} from '../InputGroup/InputGroupInternalContext';
import {getInputARIA, joinAriaIDs} from '../utils/inputAria';
import {isImeKeyEvent} from '../utils/ime';
import {mergeProps} from '../utils/mergeProps';
import {useFocusAcrossSwap} from '../utils/useFocusAcrossSwap';
import {TrailingKeyDownContext} from './trailingKeyDown';
import {
  type FieldInputBaseProps,
  useFieldInputStyling,
} from '../Field/fieldParts';
import {inputDisabledFocusStyles} from '../Field/inputDisabledFocus';
import type {SizeValue} from '../utils/types';
import type {SearchableItem, SearchSource} from './types';
import {themeProps} from '../utils/themeProps';
import {withFieldBox} from '../Field/fieldBox';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {useInputStatusIcon} from '../hooks/useInputStatusIcon';
import {isStatusButtonPress} from '../hooks/statusButtonPress';
import {isRenderable} from '../utils/isRenderable';
import {useBusyAnnouncement} from '../hooks/useBusyAnnouncement';
import {useResolvedRequired} from '../hooks/useResolvedRequired';
import type {FieldStatusPlacement} from '../Field/fieldStatusPlacement';
import {setInputValue} from '../utils/setInputValue';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Typeahead/Typeahead.generated';
import {useAnnounce} from '../hooks/useAnnounce';

registerEnglishFallback(english);
export type {
  InputStatus as TypeaheadStatus,
  InputStatusType as TypeaheadStatusType,
} from '../Field';
import {fieldFrameProps} from '../privateAttributes/fieldFrame.stylex';

export type TypeaheadSize = 'sm' | 'md' | 'lg';

export interface TypeaheadProps<T extends SearchableItem> extends Omit<
  FieldInputBaseProps<HTMLInputElement>,
  'onChange' | 'onKeyDown'
> {
  /**
   * Key handler. Runs after the built-in key handling, so it observes every key
   * and cannot cancel navigation, selection, or token editing. It receives keys
   * on the combobox input and on the field's other controls (the clear button
   * and tokens).
   */
  onKeyDown?: React.KeyboardEventHandler<HTMLElement>;
  /** Ref forwarded to the combobox input. */
  ref?: React.Ref<HTMLInputElement>;
  /** Accessible label (required). */
  label: string;
  /** Visually hide the label. @default false */
  isLabelHidden?: boolean;
  /** Helper text. */
  description?: string;
  /** Required field. @default false */
  isRequired?: boolean;
  /** Optional field. @default false */
  isOptional?: boolean;
  /** Validation status. */
  status?: InputStatus;
  /**
   * How the status message is placed relative to the input.
   * - 'attached': message overlaps directly below the input (bordered treatment)
   * - 'detached': message floats below as a separate element with spacing
   * - 'tooltip': no message box; the status icon becomes a focusable info-tip button that reveals the message on hover, keyboard focus, or tap
   * @default 'attached'
   */
  statusVariant?: FieldStatusPlacement;
  /**
   * Icon to display at the start of the input.
   * Accepts a ReactNode (e.g. `<Icon icon={SearchIcon} />`) or an SVG icon component directly.
   */
  startIcon?: ReactNode | IconType;
  /**
   * Width of the field. Numbers are treated as pixels, strings are used as-is
   * (e.g. `'100%'`). Sizes the whole field (label, control, and status) so they
   * stay aligned, unlike setting width via `xstyle`/`className`/`style`.
   */
  width?: SizeValue;
  /** Label tooltip. */
  labelTooltip?: string;
  /** Search source providing items. */
  searchSource: SearchSource<T>;
  /** Currently selected item (null = nothing selected). */
  value: T | null;
  /** Callback when selection changes. */
  onChange: (item: T | null) => void;
  /**
   * Async action on change. Fires after `onChange` with the same proposed
   * item and runs in a React transition: the item shows optimistically and
   * the field is busy (Spinner and `aria-busy`) until `value` accepts or
   * replaces it, or until the Action settles. Accept the item in `onChange`
   * or inside the Action; otherwise the field returns to `value` when the
   * Action settles. Selection and the clear button both go through it. See
   * the input-field family contract in `docs/families/input-fields.md`.
   */
  changeAction?: (item: T | null) => void | Promise<void>;
  /** Render function for dropdown items. Default: TypeaheadItem. */
  renderItem?: (item: T) => ReactNode;
  /** Placeholder text. */
  placeholder?: string;
  /** Show results on focus before typing. @default false */
  hasEntriesOnFocus?: boolean;
  /** Max dropdown items. @default 10 */
  maxMenuItems?: number;
  /**
   * Minimum query length before the search source is queried. Below it no
   * search runs and the menu stays closed — useful for remote sources where
   * one or two characters match too much to be worth fetching.
   * @default 1
   */
  minQueryLength?: number;
  /**
   * Content shown when the query matched nothing.
   * Takes a `ReactNode`, so a dead end can carry a link or a create row.
   *
   * The message is announced in a polite live region as the text it renders,
   * read from the DOM. So an element is announced as written, and anything
   * marked `aria-hidden` is left out of both. Content that renders no text
   * announces nothing, matching the screen.
   *
   * `null` means "not given", exactly as `undefined` does, so it falls
   * through to the default. Pass an empty string to render nothing.
   *
   * @default 'No results found'
   */
  emptySearchText?: ReactNode;
  /**
   * Whether the input is disabled. A disabled field keeps its tab stop: it is
   * announced as disabled (`aria-disabled`), is read-only, and opens and
   * picks nothing.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Explains why the input is disabled. When set together with `isDisabled`,
   * the input shows a tooltip with this text on hover and keyboard focus, and
   * the reason describes the field for assistive technology. Editing and
   * selection stay blocked.
   *
   * Use this instead of wrapping a disabled input in `Tooltip`, so the reason
   * is attached to the field itself.
   *
   * @example
   * ```
   * <Typeahead
   *   label="Assignee"
   *   searchSource={userSource}
   *   value={assignee}
   *   onChange={setAssignee}
   *   isDisabled
   *   disabledMessage="You need the Editor role to change this"
   * />
   * ```
   */
  disabledMessage?: string;
  /**
   * Whether the field value is resolving or being saved. Shows the busy
   * Spinner in the end lane and sets `aria-busy` on the combobox. The search
   * source and its results are unaffected: a search in flight has its own,
   * BaseTypeahead-owned busy state that shares the same indicator.
   * @default false
   */
  isLoading?: boolean;
  /** Show clear button. @default true */
  hasClear?: boolean;
  /** Auto-focus on mount. @default false */
  hasAutoFocus?: boolean;
  /** Input size. @default 'md' */
  size?: TypeaheadSize;
  /**
   * Debounce delay in ms before triggering search after typing.
   * Set to 0 for synchronous/local search sources that don't need debouncing.
   * @default 150
   */
  debounceMs?: number;
  /**
   * The typed text the input starts with when no value is selected. Read
   * once, when the input mounts; the first focus searches it. Change the text
   * later with `handleRef.setQuery`.
   */
  defaultQuery?: string;
  /**
   * Query change callback. Reports each change to the typed text: typing, a
   * pick that empties it, entering edit mode, a clear that empties it, and
   * `handleRef.setQuery`.
   */
  onChangeQuery?: (query: string) => void;
  /** Callback when dropdown opens/closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /**
   * What the menu shows: the result list, optionally with information around
   * it, or content that takes focus. Forwarded to BaseTypeahead; see
   * `BaseTypeaheadMenu`.
   */
  menu?: BaseTypeaheadMenu;
  /** Imperative handle to open and close the menu and set the typed text. */
  handleRef?: React.Ref<BaseTypeaheadHandle>;
}

// =============================================================================
// Styles
// =============================================================================

const styles = stylex.create({
  wrapper: {
    position: 'relative',
    // No `flexWrap`. The shared field base does not wrap and neither does
    // TextInput; this field only ever holds one token, so there is no second
    // row to wrap to. It also cannot wrap and keep its end controls in flow:
    // flex moves an item to a new line rather than shrinking it, so a long
    // value put the clear button and spinner on a row of their own (a 280px
    // field grew to 46px tall). Unwrapped, the token ellipsizes instead.
    gap: spacingVars['--spacing-1'],
    // Standard padding minus border width to prevent height jump
    // when a token (28px) is added inside the input
    paddingBlock: `calc(${spacingVars['--spacing-1']} - 1px)`,
    cursor: {
      default: 'text',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  // The busy indicator and the clear button, at the field's inline end.
  //
  // In flow, as a flex child — an in-flow box takes up room, so the input
  // cannot run underneath it and nothing has to be measured. That is
  // TextInput's arrangement for the same two controls.
  //
  // The `auto` margin keeps them in the corner in the states where the
  // content lane is not the only flexible item in the row (a start icon, a
  // grouped row): `auto` gives free space to the margin rather than to a
  // sibling, so it needs no sibling to exist.
  endLane: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    marginInlineStart: 'auto',
  },
  // The field's content lane: the input, and the token painted over it.
  //
  // This is the box the value is allowed to occupy, and it is what makes the
  // end lane's space its own — the lane is an ordinary flex item that ends
  // exactly where `endLane` begins, so a value bounded by it can never reach
  // the clear button or the spinner. Before it existed the token was
  // positioned against the whole field, so a value longer than the input ran
  // under the end controls and past the field's border (measured 33px of
  // overlap and 4px outside the border at a 180px field).
  //
  // `flex: 1` with `min-width: 0` is TextInput's own arrangement for its
  // input: the lane takes the free space so the end controls sit in the
  // corner, and yields all of it when the field is narrow, so a narrow field
  // never overflows. Stretched, so its padding box matches the field's
  // content box in the block direction and the token keeps the vertical
  // placement it has always had.
  contentLane: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    alignSelf: 'stretch',
    flex: 1,
    minWidth: 0,
  },
  // While a token shows, the input keeps its place in the row and its own
  // intrinsic width — it is only made invisible and inert. That width is what
  // sizes the field, exactly as it does for TextInput, so a Typeahead is as
  // wide with a value as without one. Collapsing it to nothing left the field
  // measuring the token. In a shrink-to-fit parent, the field snapped to the
  // value's length (measured 199px to 57px). Block-level parents hid this,
  // because they fill their container whatever their content is, so no story
  // caught it.
  inputHidden: {
    opacity: 0,
    // The token is painted over this space and owns the pointer; the input
    // must not swallow clicks meant for it, or for the wrapper's own
    // click-to-edit.
    pointerEvents: 'none',
  },
  // Painted over the input rather than beside it. In flow the token would add
  // its own width to the row, which is the same value-dependent sizing from
  // the other direction — a long value would grow the field.
  //
  // Bounded by the content lane at both ends. `fit-content` shrink-wraps the
  // label but resolves against the space left between the two insets, so a
  // long value ellipsizes at the lane's edge instead of running under the end
  // controls; the `auto` end margin is what keeps that pair of insets from
  // being over-constrained, which would drop the end one and let the token
  // overflow again. The negative inline start and the zero block start put it
  // where it has always sat: the lane's padding box is the field's content
  // box, 3px inside the field's own padding on both axes.
  tokenOverlay: {
    position: 'absolute' as const,
    insetBlockStart: 0,
    insetInlineStart: `calc(-1 * (${spacingVars['--spacing-1']} - 1px))`,
    insetInlineEnd: 0,
    width: 'fit-content',
    marginBlock: 0,
    marginInlineStart: 0,
    marginInlineEnd: 'auto',
  },
});

const wrapperSizeStyles = stylex.create({
  sm: {minHeight: sizeVars['--size-element-sm']},
  md: {minHeight: sizeVars['--size-element-md']},
  lg: {minHeight: sizeVars['--size-element-lg']},
});

// =============================================================================
// Component
// =============================================================================

/**
 * A search-as-you-type component for selecting an item from a search source.
 *
 * Wraps BaseTypeahead with Field for label, description, and status.
 * Owns the input wrapper styling, selected value token, and edit mode.
 *
 * Edit mode: clicking the token or input area removes the token, populates
 * the input with the value's label, and selects all text. Blurring without
 * selecting restores the original token. Escape also restores.
 *
 * @example
 * ```
 * <Typeahead
 *   label="Assignee"
 *   searchSource={userSource}
 *   value={assignee}
 *   onChange={setAssignee}
 *   placeholder="Search users..."
 * />
 * ```
 */

/**
 * The field's inline-end lane: the busy Spinner, then the clear button.
 *
 * A separate component so that subscribing to the search-busy state re-renders THIS
 * and nothing else. Subscribing from `Typeahead` itself would re-render the
 * whole field — and, in the Tokenizer that shares this design, every selected
 * token — twice per search for one glyph.
 *
 * Renders nothing when there is neither a spinner nor a clear button, which is
 * what keeps an empty flex item from taking a gap in the row.
 */
function EndLane({
  lane,
  isInputBusy,
  loadingLabel,
  anchorRef,
  clear,
  statusIcon,
}: {
  lane: BusyIndicatorLane;
  /** The field's own value-busy state; the lane carries the base's search-busy. */
  isInputBusy: boolean;
  loadingLabel: string;
  anchorRef: RefObject<Element | null>;
  clear: ReactNode;
  statusIcon: ReactNode;
}) {
  // One indicator for both meanings: a search in flight and a value being
  // resolved or saved share the Spinner rather than each painting one.
  const isBusy = useIsBusy(lane) || isInputBusy;
  // The search Spinner stays named but is not a live region; the field
  // announces each search's busy start instead.
  useBusyAnnouncement(isBusy, loadingLabel, anchorRef);
  if (!isBusy && clear == null && !isRenderable(statusIcon)) {
    return null;
  }
  return (
    <div {...stylex.props(styles.endLane)}>
      {isBusy && (
        // Named, never live: the typeahead announces its search.
        <SpinnerOwnerContext value={true}>
          <Spinner size="sm" aria-label={loadingLabel} role="img" />
        </SpinnerOwnerContext>
      )}
      {clear}
      {statusIcon}
    </div>
  );
}

/**
 * A pending `changeAction` proposal: the item shown optimistically and the
 * controlled `value` it was proposed against. The proposal stands only while
 * `value` is still that base. A parent that accepts or replaces the value
 * during the Action ends the proposal at once.
 */
type ValueProposal<T> = {item: T | null; base: T | null};

/**
 * Item identity is its `id`, as for the listbox's selected option: a parent
 * re-rendering the same item as a fresh object has not replaced it.
 */
function isSameItem<T extends SearchableItem>(a: T | null, b: T | null) {
  return a === b || (!!a && !!b && a.id === b.id);
}

/** The token's internal button, the part keyboard users operate. */
function tokenButton(tokenEl: HTMLElement): HTMLElement {
  return tokenEl.querySelector('button') ?? tokenEl;
}

export function Typeahead<T extends SearchableItem>({
  ref,
  label,
  isLabelHidden = false,
  description,
  isRequired = false,
  isOptional = false,
  status,
  statusVariant = 'attached',
  startIcon,
  labelTooltip,
  searchSource,
  value,
  onChange,
  changeAction,
  renderItem,
  placeholder,
  hasEntriesOnFocus,
  maxMenuItems,
  minQueryLength,
  emptySearchText,
  isDisabled: isDisabledProp = false,
  disabledMessage,
  isLoading = false,
  hasClear = true,
  hasAutoFocus,
  size: sizeProp,
  debounceMs,
  defaultQuery,
  onChangeQuery,
  onOpenChange,
  menu,
  handleRef,
  onKeyDown,
  width,
  containerXstyle,
  containerClassName,
  containerStyle,
  controlXstyle,
  controlClassName,
  controlStyle,
  id: idProp,
  'aria-describedby': ariaDescribedByProp,
  'aria-labelledby': ariaLabelledByProp,
  ...restProps
}: TypeaheadProps<T>) {
  const isEffectivelyRequired = useResolvedRequired({isRequired, isOptional});
  const {rest, container} = useFieldInputStyling('Typeahead', restProps, {
    containerXstyle,
    containerClassName,
    containerStyle,
  });
  const t = useComponentTranslator();
  const size = useSize(sizeProp, 'md');
  const generatedInputId = useId();
  const inputId = idProp ?? generatedInputId;
  const inputLabelId = useId();
  const fieldLabelId = useId();
  const tokenValueId = useId();
  const descriptionId = useId();
  const statusMessageId = useId();
  const inputGroup = useInputGroup();
  const inputGroupState = use(InputGroupInternalContext);
  const isDisabled = isDisabledProp || inputGroupState.isDisabled;

  const wrapperRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const tokenRef = useRef<HTMLElement>(null);

  // Disabled-reason tooltip. The tooltip listeners attach to the input wrapper
  // (which already exists); a disabled input stays perceivable via
  // aria-disabled + readOnly instead of the disabled attribute. Editing and selection stay blocked by the isDisabled
  // guards (handleWrapperClick, handleEnterEditMode, and BaseTypeahead's own
  // focus/change guards).
  const showsDisabledMessage = isDisabled && !!disabledMessage;
  const disabledMessageTooltip = useTooltip({
    placement: 'above',
    // The wrapper div is not naturally focusable; focusin bubbles up from the
    // input, so always attach focus listeners.
    focusTrigger: 'always',
    isEnabled: showsDisabledMessage,
  });

  // Edit mode: when the user clicks the token to edit the selected value
  // Reported by BaseTypeahead so the indicator can live in this field's own
  // end lane, beside the clear button, rather than in the engine's row.
  // The base owns the busy state; this field only paints it. Held in a store
  // rather than this component's state so a search transition re-renders the
  // one leaf that shows the Spinner, not the whole field. See
  // busyIndicatorLane.tsx.
  const busyLane = useMemo(() => createBusyIndicatorLane(), []);
  const [isEditing, setIsEditing] = useState(false);
  const [editingValue, setEditingValue] = useState<T | null>(null);

  // React reverts the proposal when its Action settles.
  const [, startTransition] = useTransition();
  const [proposal, proposeValue] = useOptimistic<ValueProposal<T> | null>(null);
  const optimisticValue =
    proposal && isSameItem(proposal.base, value) ? proposal.item : value;
  // Value busy is separate from search busy. The base owns search busy and
  // reports it through the lane. Both show the one Spinner in the end lane
  // and set the combobox's aria-busy.
  const isInputBusy = isLoading || !isSameItem(optimisticValue, value);

  const commitValue = useCallback(
    (item: T | null) => {
      onChange(item);
      if (changeAction) {
        startTransition(async () => {
          proposeValue({item, base: value});
          await changeAction(item);
        });
      }
    },
    [onChange, changeAction, proposeValue, value],
  );

  // Show token when value is selected and not in edit mode
  const showToken = optimisticValue != null && !isEditing;

  // A focused token that shows a pending proposal hands focus to the input,
  // not to the page, when the proposal leaves because its Action is not
  // accepted. A token for the accepted `value` has no fallback, so a parent
  // that clears `value` leaves focus as React leaves it.
  const isShowingProposal = !isSameItem(optimisticValue, value);
  const inputFallbackTarget = useCallback(() => inputRef.current, []);
  const setTokenRef = useFocusAcrossSwap(tokenRef, {
    getFocusTarget: tokenButton,
    getFallbackTarget:
      changeAction && isShowingProposal ? inputFallbackTarget : undefined,
  });

  // Enter edit mode: remove token visually, populate input with value label.
  //
  // Everything happens inside the tap or click that asked for it, never a
  // frame later: iOS raises the software keyboard only for a focus made while
  // the browser is still dispatching the person's own tap (or when the
  // keyboard is already up). Deferred to an animation frame, the focus landed
  // with no keyboard, so a tap on the selected value showed a caret and
  // nothing to type with until a second tap.
  const handleEnterEditMode = useCallback(() => {
    if (isDisabled || !optimisticValue) {
      return;
    }
    setEditingValue(optimisticValue);
    setIsEditing(true);
    // The base will receive onChangeQuery with the value's label
    onChangeQuery?.(optimisticValue.label);
    const input = inputRef.current;
    if (input) {
      // Set the input value directly since the base manages its own query
      // state, and trigger a synthetic change to sync the base's internal
      // state. flushSync commits that query before the focus, so the base's
      // focus handler sees the label rather than an empty query: an empty one
      // would open the hasEntriesOnFocus bootstrap entries, and Enter would
      // commit the first of them instead of the edited value.
      // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the base must hold the label as its query before the in-tap focus
      flushSync(() => {
        setInputValue(input, optimisticValue.label);
      });
      input.focus();
      input.setSelectionRange(0, input.value.length);
    }
  }, [isDisabled, optimisticValue, onChangeQuery]);

  // Handle blur: restore token if editing and no selection was made
  const handleBlur = useCallback(
    (e: React.FocusEvent) => {
      // Don't restore if focus is moving within the wrapper (e.g. to dropdown)
      if (wrapperRef.current?.contains(e.relatedTarget)) {
        return;
      }

      if (editingValue && isEditing) {
        setIsEditing(false);
        setEditingValue(null);
        // Value was never cleared from parent, so no onChange needed
      }
    },
    [editingValue, isEditing],
  );

  // Focus the token's button once it renders (the next cycle), so keyboard
  // users stay in the component after edit mode ends.
  const focusTokenNextFrame = useCallback(() => {
    requestAnimationFrame(() => {
      const tokenEl = tokenRef.current;
      if (tokenEl) {
        tokenButton(tokenEl).focus();
      }
    });
  }, []);

  // While the token shows, the input is hidden and out of the tab order, so a
  // dialog-role menu returns focus to the token's button instead of the input.
  const baseTypeaheadFocus = useMemo(
    () => ({
      inputReturnTarget: () => {
        const tokenEl = tokenRef.current;
        return tokenEl == null ? null : tokenButton(tokenEl);
      },
    }),
    [],
  );

  // Handle selection from dropdown — clears edit mode
  const handleChange = useCallback(
    (item: T | null) => {
      setIsEditing(false);
      setEditingValue(null);
      commitValue(item);
      if (item) {
        focusTokenNextFrame();
      }
    },
    [commitValue, focusTokenNextFrame],
  );

  // Whether the base's list is shown: Escape then hides the list first, and
  // edit mode stays.
  const isListOpenRef = useRef(false);
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      isListOpenRef.current = isOpen;
      onOpenChange?.(isOpen);
    },
    [onOpenChange],
  );

  // Handle clear (explicit X button on token). Edit mode copied the label into
  // the base's query, and the base resets that query only on a selection. So
  // clearing the value empties the query the way edit mode filled it. A native
  // set plus a synthetic input event reaches the base's own change handler and
  // its onChangeQuery.
  const handleClear = useCallback(() => {
    const input = inputRef.current;
    if (input && input.value !== '') {
      setInputValue(input, '');
    }
    setIsEditing(false);
    setEditingValue(null);
    commitValue(null);
    input?.focus();
  }, [commitValue]);

  // Backspace or Delete on the selected token. With a clear button, it clears
  // the value as that button does and says so in the shared live region.
  // Without one, it starts editing, as a click does.
  const announce = useAnnounce();
  const handleTokenKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'Backspace' && e.key !== 'Delete') {
        return;
      }
      if (isDisabled || !optimisticValue) {
        return;
      }
      e.preventDefault();
      if (hasClear) {
        const label = optimisticValue.label;
        handleClear();
        announce(t('@astryx.typeahead.selectionCleared', {label}));
      } else {
        handleEnterEditMode();
      }
    },
    [
      announce,
      handleClear,
      handleEnterEditMode,
      hasClear,
      isDisabled,
      optimisticValue,
      t,
    ],
  );

  // Handle Escape during edit mode — restore token
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      // BaseTypeahead invokes this external handler *before* its own IME
      // guard, so we must guard here too: an IME candidate window uses Escape
      // to cancel the pending composition, and that composing Escape fires
      // before compositionend. Without this, a Korean/Japanese/Chinese user
      // cancelling a candidate would instead exit edit mode and blur the
      // field. See utils/ime.ts.
      if (isImeKeyEvent(e.nativeEvent)) {
        return;
      }
      if (e.key === 'Escape' && editingValue && !isListOpenRef.current) {
        e.preventDefault();
        setIsEditing(false);
        setEditingValue(null);
        focusTokenNextFrame();
      }
    },
    [editingValue, focusTokenNextFrame],
  );

  const {statusIcon, describedBy: statusTooltipDescribedBy} =
    useInputStatusIcon({
      status,
      statusVariant,
      isInGroup: !!inputGroup,
    });

  // A click on the status info-tip leaves focus on it, so its tip can open.
  const handleWrapperClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (
        isDisabled ||
        isStatusButtonPress(event.target, statusTooltipDescribedBy)
      ) {
        return;
      }
      if (showToken) {
        handleEnterEditMode();
      } else {
        inputRef.current?.focus();
      }
    },
    [isDisabled, showToken, handleEnterEditMode, statusTooltipDescribedBy],
  );

  const {ariaLabelledBy, ariaDescribedBy} = getInputARIA(
    inputLabelId,
    [
      description ? descriptionId : null,
      // Field draws no message box inside an InputGroup or for `tooltip`.
      !inputGroup && statusVariant !== 'tooltip' && status?.message
        ? statusMessageId
        : null,
      statusTooltipDescribedBy,
      showsDisabledMessage ? disabledMessageTooltip.describedBy : null,
    ],
    inputGroup,
  );

  // A caller aria-labelledby names the input together with the field's own
  // label (the Field label standalone, the group and input labels in a group).
  const inputLabelledBy =
    ariaLabelledByProp != null
      ? joinAriaIDs(ariaLabelledBy ?? fieldLabelId, ariaLabelledByProp)
      : ariaLabelledBy;

  const sizeStyle = wrapperSizeStyles[size];

  const typeaheadContent = (
    <>
      <div
        {...fieldBoxProps}
        {...fieldFrameProps}
        ref={useMergedRefs(wrapperRef, disabledMessageTooltip.ref)}
        onClick={handleWrapperClick}
        onBlur={handleBlur}
        // Keys on the field's other controls (clear button, tokens) reach a
        // consumer onKeyDown here; keys on the input reach it through
        // TrailingKeyDownContext after the built-in handling.
        onKeyDown={event => {
          if (event.target !== inputRef.current) {
            onKeyDown?.(event);
          }
        }}
        {...(inputGroup ? inputGroupItemProps : undefined)}
        {...mergeProps(
          withFieldBox(themeProps('typeahead', {size, status: status?.type})),
          stylex.props(
            inputWrapperStyles.base,
            inputWrapperStyles.textField,
            styles.wrapper,
            sizeStyle,
            status && inputStatusBorderStyles[status.type],
            status && !isDisabled && inputStatusHoverShadowStyles[status.type],
            status && inputStatusFocusWithinStyles[status.type],
            isDisabled && inputWrapperStyles.disabled,
            isDisabled && inputDisabledFocusStyles.nestedRing,
            inputGroup && groupStyles.inGroup,
            controlXstyle,
          ),
          controlClassName,
          controlStyle,
        )}>
        {startIcon &&
          renderIconSlot(startIcon, {size: 'sm', color: 'secondary'})}
        {inputGroup && (
          <VisuallyHidden id={inputLabelId}>{label}</VisuallyHidden>
        )}
        {/* The base reports its busy state through this lane, so the
            indicator lands in the end controls below beside the clear button
            rather than as a second one inside the base. */}
        <BusyIndicatorLaneProvider value={busyLane}>
          <div {...stylex.props(styles.contentLane)}>
            {showToken && (
              <>
                {/* The token's button is the field's Tab stop while a value
                    shows, so it is the field's editor then. Its name is the
                    input's name (the field label, with a caller
                    aria-labelledby) plus the value. Its description is the
                    input's (WCAG 2.4.6, 4.1.2). */}
                <span id={tokenValueId} hidden>
                  {optimisticValue.label}
                </span>
                <Token
                  {...fieldEditorProps}
                  ref={setTokenRef}
                  label={optimisticValue.label}
                  size={size}
                  onClick={handleEnterEditMode}
                  onKeyDown={handleTokenKeyDown}
                  isDisabled={isDisabled}
                  aria-labelledby={joinAriaIDs(
                    inputLabelledBy ?? fieldLabelId,
                    tokenValueId,
                  )}
                  aria-describedby={
                    [ariaDescribedByProp, ariaDescribedBy]
                      .filter(Boolean)
                      .join(' ') || undefined
                  }
                  xstyle={styles.tokenOverlay}
                />
              </>
            )}
            {/* The field's half of busy travels the other way, so the
                combobox's aria-busy covers a value being saved as well as a
                search in flight. */}
            <InputBusyContext value={isInputBusy}>
              <TrailingKeyDownContext value={onKeyDown}>
                <BaseTypeaheadFocusContext value={baseTypeaheadFocus}>
                  <BaseTypeahead
                    {...rest}
                    ref={useMergedRefs(inputRef, ref)}
                    searchSource={searchSource}
                    value={optimisticValue}
                    onChange={handleChange}
                    renderItem={renderItem}
                    placeholder={showToken ? undefined : placeholder}
                    hasEntriesOnFocus={hasEntriesOnFocus}
                    maxMenuItems={maxMenuItems}
                    minQueryLength={minQueryLength}
                    emptySearchText={emptySearchText}
                    isDisabled={isDisabled}
                    hasAutoFocus={hasAutoFocus}
                    // A disabled field keeps its tab stop.
                    isFocusableDisabled={isDisabled}
                    inputId={inputId}
                    ariaDescribedBy={
                      [ariaDescribedByProp, ariaDescribedBy]
                        .filter(Boolean)
                        .join(' ') || undefined
                    }
                    ariaLabelledBy={inputLabelledBy}
                    // The resolved required state reaches the combobox, also when a
                    // FormLayout default hides the visible marker (component:FormLayout
                    // FR5, AR2).
                    aria-required={
                      isEffectivelyRequired || rest['aria-required']
                    }
                    // An error status is exposed on the combobox as on every
                    // other field (WCAG 4.1.2). Without one, a caller's own
                    // aria-required / aria-invalid still applies.
                    aria-invalid={
                      status?.type === 'error' || rest['aria-invalid']
                    }
                    defaultQuery={defaultQuery}
                    onChangeQuery={onChangeQuery}
                    onOpenChange={handleOpenChange}
                    menu={menu}
                    handleRef={handleRef}
                    debounceMs={debounceMs}
                    anchorRef={wrapperRef}
                    onKeyDown={handleKeyDown}
                    inputXStyle={showToken ? styles.inputHidden : undefined}
                    // While the token is shown the input is invisible and inert behind
                    // it — take it out of the Tab order so keyboard users don't hit a
                    // stop they cannot see (WCAG 2.4.3 / 2.4.7). It stays
                    // programmatically focusable: entering edit mode and clearing both
                    // refocus it once the token goes away.
                    inputTabIndex={showToken ? -1 : undefined}
                    size={size}
                  />
                </BaseTypeaheadFocusContext>
              </TrailingKeyDownContext>
            </InputBusyContext>
          </div>
        </BusyIndicatorLaneProvider>
        <EndLane
          lane={busyLane}
          isInputBusy={isInputBusy}
          loadingLabel={t('@astryx.typeahead.loading')}
          anchorRef={wrapperRef}
          clear={
            hasClear && optimisticValue && !isDisabled ? (
              <InputClearButton
                label={t('@astryx.typeahead.clearSelection')}
                onClick={e => {
                  e.stopPropagation();
                  handleClear();
                }}
              />
            ) : null
          }
          statusIcon={statusIcon}
        />
      </div>
      {showsDisabledMessage &&
        disabledMessageTooltip.renderTooltip(disabledMessage)}
    </>
  );

  if (inputGroup) {
    return typeaheadContent;
  }

  return (
    <Field
      {...container}
      label={label}
      isLabelHidden={isLabelHidden}
      description={description}
      inputID={inputId}
      // Always set: the value token's name references the field label.
      labelID={fieldLabelId}
      descriptionID={description ? descriptionId : undefined}
      isOptional={isOptional}
      isRequired={isRequired}
      isDisabled={isDisabled}
      status={
        status
          ? {
              type: status.type,
              message: status.message,
              messageID: status.message ? statusMessageId : undefined,
            }
          : undefined
      }
      statusVariant={statusVariant}
      labelTooltip={labelTooltip}
      width={width}>
      {typeaheadContent}
    </Field>
  );
}

Typeahead.displayName = 'Typeahead';
