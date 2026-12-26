// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  type FocusEvent,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useAnnounce} from '../hooks/useAnnounce';
import {useDevWarning} from '../hooks/useDevWarning';
import {useCommittedRefInto} from '../hooks/useCommittedRef';
import {observeResize} from '../utils/sharedResizeObserver';
import {useFocusAcrossSwap} from '../utils/useFocusAcrossSwap';
import {useIsHydrating} from '../hooks/useIsHydrating';
import {useCalendarSystem} from '../i18n/useCalendarSystem';
import {useLocale} from '../i18n/useLocale';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/PowerSearch/WidthAdaptive.generated';
import {usePopoverInternal} from '../Popover/usePopover';
import {usePresentationHold} from '../Layer/presentationHold';
import {useSize} from '../SizeContext/SizeContext';
import {colorVars, spacingVars, typeScaleVars} from '../theme/tokens.stylex';
import {isRenderable} from '../utils/isRenderable';
import {pickDataAttributes} from '../utils/themeProps';
import {isFocusDetached} from '../utils/isFocusDetached';
import {
  commitEmptyFilter,
  commitFilterEdit,
  commitsWithoutEditor,
  describeFilterToken,
  usePowerSearchResultCount,
} from './powerSearchPresentation';
import {PowerSearch, type PowerSearchProps} from './PowerSearch';
import {PowerSearchCompact} from './PowerSearchCompact';
import {PowerSearchEditPopover} from './PowerSearchEditPopover';
import type {
  PartialFilter,
  PowerSearchFilter,
  PowerSearchHandle,
} from './types';
import {useInternalConfig} from './useInternalConfig';

registerEnglishFallback(english);

// CSS only gates the initial inline markup at narrow widths; the shared
// resize observer mounts one control and keeps it current after hydration.
const compact = '@container (inline-size < 768px)';
const styles = stylex.create({
  allocation: {
    inlineSize: '100%',
    minInlineSize: 0,
    containerType: 'inline-size',
  },
  controls: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
  },
  grow: {flex: '1 1 0', minInlineSize: 0},
  awaitingMeasure: {
    visibility: {
      default: 'visible',
      '@media (scripting: enabled)': {default: 'visible', [compact]: 'hidden'},
    },
  },
  end: {display: 'flex', alignItems: 'center', gap: spacingVars['--spacing-2']},
  results: {
    whiteSpace: 'nowrap',
    color: colorVars['--color-text-secondary'],
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
});

type Props = Omit<PowerSearchProps, 'presentation'>;
type Editor = {index?: number; filter: PartialFilter};

/** Opt-in width-adaptive field; loaded by the caller's dedicated import. */
export function WidthAdaptivePowerSearch({ref, ...props}: Props) {
  const [allocation, setAllocation] = useState<'compact' | 'inline' | null>(
    null,
  );
  const [editor, setEditor] = useState<Editor>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inlineRef = useRef<PowerSearchHandle>(null);
  const allocationNodeRef = useRef<HTMLDivElement | null>(null);
  const cancelCloseFrameRef = useRef<(() => void) | null>(null);
  const cancelCloseFrame = useCallback(() => {
    cancelCloseFrameRef.current?.();
    cancelCloseFrameRef.current = null;
  }, []);
  const releaseHoldRef = useRef(() => {});
  const t = useComponentTranslator();
  const panelLabel = t('@astryx.powersearch.sheet.filtersTitle');
  const popover = usePopoverInternal({
    dialogLabel: panelLabel,
    isModal: false,
    tabBehavior: 'pageOrder',
    hasEscapeDismiss: true,
    hasLightDismiss: true,
    hasCloseButton: false,
    hasAutoFocus: true,
    surfaceTarget: 'popover',
    padding: 0,
    onShow: cancelCloseFrame,
    onHide: () => {
      const view = allocationNodeRef.current?.ownerDocument.defaultView;
      if (view == null) {
        return;
      }
      // The layer has hidden; keep the trigger through its focus-return commit.
      cancelCloseFrame();
      const frame = view.requestAnimationFrame(() => {
        cancelCloseFrameRef.current = null;
        setEditor(undefined);
        releaseHoldRef.current();
      });
      cancelCloseFrameRef.current = () => view.cancelAnimationFrame(frame);
    },
  });
  const hold = usePresentationHold({
    isOpen: popover.isOpen,
    presentation: 'compact',
  });
  useCommittedRefInto(releaseHoldRef, hold.release);
  const isCompact = hold.isHeld || allocation === 'compact';
  const registerAllocation = useCallback(
    (node: HTMLDivElement | null) => {
      if (node == null) {
        return;
      }
      allocationNodeRef.current = node;
      const stopObserving = observeResize(node, entry => {
        const initial = () => {
          const style = node.ownerDocument.defaultView?.getComputedStyle(node);
          return Number.parseFloat(style?.inlineSize ?? '') || node.clientWidth;
        };
        const inlineSize = entry.contentBoxSize?.[0]?.inlineSize ?? initial();
        if (inlineSize > 0) {
          setAllocation(inlineSize < 768 ? 'compact' : 'inline');
        }
      });
      return () => {
        allocationNodeRef.current = null;
        cancelCloseFrame();
        stopObserving();
      };
    },
    [cancelCloseFrame],
  );
  useImperativeHandle(props.handleRef, () => ({
    focusTypeahead: () =>
      isCompact
        ? triggerRef.current?.focus()
        : inlineRef.current?.focusTypeahead(),
    blurTypeahead: () =>
      isCompact
        ? triggerRef.current?.blur()
        : inlineRef.current?.blurTypeahead(),
  }));
  const primaryTarget = useCallback((root: HTMLDivElement) => {
    const trigger = triggerRef.current;
    return trigger != null && root.contains(trigger)
      ? trigger
      : root.querySelector<HTMLInputElement>('input[role="combobox"]');
  }, []);
  const controlRef = useFocusAcrossSwap<HTMLDivElement>(undefined, {
    getFocusTarget: primaryTarget,
    includesOwnedFocus: true,
  });
  const isSwapFocusRef = useRef(false);
  const didAutoFocusRef = useRef(false);
  const attachControlsRef = useCallback(
    (node: HTMLDivElement | null) => {
      // Focus moved by the swap continues the same visit to the field. Keep
      // initial autofocus below outside this guard so it still reports entry.
      isSwapFocusRef.current = true;
      let cleanup;
      try {
        cleanup = controlRef(node);
      } finally {
        isSwapFocusRef.current = false;
      }
      if (
        node == null ||
        allocation == null ||
        !props.hasAutoFocus ||
        didAutoFocusRef.current
      ) {
        return cleanup;
      }
      didAutoFocusRef.current = true;
      if (isFocusDetached(node.ownerDocument)) {
        primaryTarget(node)?.focus({preventScroll: true});
      }
      return cleanup;
    },
    [allocation, controlRef, primaryTarget, props.hasAutoFocus],
  );
  const announce = useAnnounce();
  const locale = useLocale();
  const calendar = useCalendarSystem(undefined, 'PowerSearch');
  const config = useInternalConfig(props.config);
  const isHydrating = useIsHydrating();
  const size = useSize(props.size, 'md');
  const {
    filters,
    onChange,
    components,
    timezoneID,
    resultCount,
    endContent,
    onFocus,
    'data-testid': testId,
    ...remaining
  } = props;
  const handleFieldFocus = useCallback(
    (event: FocusEvent) => {
      if (!isSwapFocusRef.current) {
        onFocus?.(event);
      }
    },
    [onFocus],
  );
  const dataAttributes = pickDataAttributes(remaining);
  const label = props.label ?? t('@astryx.powersearch.label');
  const canEdit = !props.isDisabled && !props.isReadOnly;
  const resultText = usePowerSearchResultCount(resultCount, t);

  useDevWarning(
    'PowerSearch',
    '`menuWidth` sizes the inline suggestions only, not the compact filter panel.',
    popover.isOpen && props.menuWidth != null,
  );
  useDevWarning(
    'PowerSearch',
    '`tokenOverflowBehavior` applies to inline filter chips only, not the compact filter button.',
    popover.isOpen && props.tokenOverflowBehavior != null,
  );
  useDevWarning(
    'PowerSearch',
    '`maxSearchResults` limits inline typeahead suggestions only, not the compact field list.',
    popover.isOpen && props.maxSearchResults != null,
  );

  const tokenText = (filter: PowerSearchFilter) =>
    describeFilterToken(
      filter,
      config,
      props.maxTokenLength ?? 40,
      locale,
      calendar,
      t,
      timezoneID,
      isHydrating,
    );
  const choose = (field: string, index?: number) => {
    const selected = index === undefined ? undefined : filters[index];
    const operator = selected
      ? config.getOperator(selected.field, selected.operator)
      : config.getDefaultOperator(field);
    if (!operator || !canEdit || selected?.isReadOnly) {
      return;
    }
    const key = operator.key;
    if (commitsWithoutEditor(operator, components)) {
      commitEmptyFilter(filters, onChange, field, key, index);
    } else {
      setEditor({index, filter: selected ?? {field, operator: key}});
    }
  };
  const operator =
    editor?.filter.operator == null
      ? undefined
      : config.getOperator(editor.filter.field, editor.filter.operator);
  const Override =
    operator == null ? undefined : components?.[operator.value.type]?.Editor;
  const cancel = () => setEditor(undefined);
  const save = (filter: PowerSearchFilter | null) => {
    const index = editor?.index;
    if (index === undefined || (filters[index] && !filters[index].isReadOnly)) {
      const removed = commitFilterEdit(filters, onChange, index, filter);
      if (removed != null) {
        announce(
          t('@astryx.tokenizer.tokenRemoved', {label: tokenText(removed).full}),
        );
      }
    }
    cancel();
  };
  const saveButtonLabel =
    props.popoverSaveButtonLabel ?? t('@astryx.powersearch.editor.apply');
  const mode = editor?.index === undefined ? 'create' : 'edit';
  return (
    <div
      {...dataAttributes}
      data-testid={testId}
      ref={ref}
      {...stylex.props(styles.allocation)}>
      <div ref={registerAllocation} {...stylex.props(styles.controls)}>
        {isCompact ? (
          <div key="compact" ref={attachControlsRef}>
            <PowerSearchCompact
              {...props}
              onFocus={handleFieldFocus}
              triggerRef={triggerRef}
              label={label}
              isLabelHidden={props.isLabelHidden ?? true}
              placeholder={
                props.placeholder ?? t('@astryx.powersearch.placeholder')
              }
              statusVariant={props.statusVariant ?? 'attached'}
              size={size}
              isEditable={canEdit}
              hasClear={props.hasClear ?? true}
              config={config}
              tokenText={tokenText}
              onEdit={index => choose(filters[index].field, index)}
              onChooseField={choose}
              popover={popover}
              panelLabel={panelLabel}
              editor={
                editor == null ? null : Override ? (
                  <Override
                    config={props.config}
                    filter={editor.filter}
                    mode={mode}
                    onSave={save}
                    onCancel={cancel}
                    saveButtonLabel={saveButtonLabel}
                    timezoneID={timezoneID}
                  />
                ) : (
                  <PowerSearchEditPopover
                    config={config}
                    filter={editor.filter}
                    mode={mode}
                    onSave={save}
                    onCancel={cancel}
                    saveButtonLabel={saveButtonLabel}
                    maxMenuItems={props.maxOperatorMenuItems}
                    timezoneID={timezoneID}
                  />
                )
              }
            />
          </div>
        ) : (
          <div
            key="inline"
            ref={attachControlsRef}
            {...stylex.props(
              styles.grow,
              allocation == null && styles.awaitingMeasure,
            )}>
            <PowerSearch
              config={props.config}
              filters={filters}
              onChange={onChange}
              components={components}
              timezoneID={timezoneID}
              {...Object.fromEntries(
                Object.entries(remaining).filter(
                  ([key]) => !key.startsWith('data-'),
                ),
              )}
              onFocus={handleFieldFocus}
              handleRef={inlineRef}
              hasAutoFocus={false}
              endContent={undefined}
              resultCount={undefined}
              presentation="popover"
            />
          </div>
        )}
        <div {...stylex.props(styles.end)}>
          {isRenderable(resultText) && (
            <span {...stylex.props(styles.results)}>{resultText}</span>
          )}
          {endContent}
        </div>
      </div>
    </div>
  );
}
