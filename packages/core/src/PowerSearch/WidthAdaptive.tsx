// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
  type FocusEvent,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useAnnounce} from '../hooks/useAnnounce';
import {useDevWarning} from '../hooks/useDevWarning';
import {useCommittedRefInto} from '../hooks/useCommittedRef';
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
import {useMergedRefs} from '../hooks/useMergedRefs';
import {
  formatTokenLabel,
  formatTokenText,
  formatTokenValueText,
} from './formatTokenValue';
import {PowerSearch, type PowerSearchProps} from './PowerSearch';
import {PowerSearchCompact} from './PowerSearchCompact';
import {PowerSearchEditPopover} from './PowerSearchEditPopover';
import {resolveOperatorLabel} from './resolveOperatorLabel';
import type {
  PartialFilter,
  PowerSearchFilter,
  PowerSearchHandle,
} from './types';
import {useInternalConfig} from './useInternalConfig';

registerEnglishFallback(english);

// CSS owns the allocation decision at first paint. This draft threshold is
// independent of the viewport breakpoint and awaits the API decision.
const compact = '@container (width < 768px)';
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
  inline: {display: {default: 'block', [compact]: 'none'}},
  compact: {display: {default: 'none', [compact]: 'block'}},
  inactive: {display: {default: 'none', [compact]: 'none'}},
  active: {display: {default: 'block', [compact]: 'block'}},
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
  const [editor, setEditor] = useState<Editor>();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inlineRef = useRef<PowerSearchHandle>(null);
  const closeFrameRef = useRef<number | null>(null);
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
    onShow: () => {
      if (closeFrameRef.current != null) {
        cancelAnimationFrame(closeFrameRef.current);
        closeFrameRef.current = null;
      }
    },
    onHide: () => {
      // The layer has hidden; keep the trigger through its focus-return commit.
      closeFrameRef.current = requestAnimationFrame(() => {
        closeFrameRef.current = null;
        setEditor(undefined);
        releaseHoldRef.current();
      });
    },
  });
  const hold = usePresentationHold({
    isOpen: popover.isOpen,
    presentation: 'compact',
  });
  useCommittedRefInto(releaseHoldRef, hold.release);
  const isCompactVisible = () =>
    (triggerRef.current?.getClientRects().length ?? 0) > 0;
  useImperativeHandle(props.handleRef, () => ({
    focusTypeahead: () =>
      isCompactVisible()
        ? triggerRef.current?.focus()
        : inlineRef.current?.focusTypeahead(),
    blurTypeahead: () =>
      isCompactVisible()
        ? triggerRef.current?.blur()
        : inlineRef.current?.blurTypeahead(),
  }));
  const moveFocusAfterResize = (event: FocusEvent<HTMLDivElement>) => {
    if (
      event.relatedTarget != null ||
      event.target.getClientRects().length > 0
    ) {
      return;
    }
    const doc = event.currentTarget.ownerDocument;
    queueMicrotask(() => {
      if (!isFocusDetached(doc)) {
        return;
      }
      if (isCompactVisible()) {
        triggerRef.current?.focus({preventScroll: true});
      } else {
        inlineRef.current?.focusTypeahead();
      }
    });
  };
  const autoFocusRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (!props.hasAutoFocus || node == null) {
        return;
      }
      const frame = requestAnimationFrame(() => {
        if (!isFocusDetached(node.ownerDocument)) {
          return;
        }
        if (isCompactVisible()) {
          triggerRef.current?.focus({preventScroll: true});
        } else {
          inlineRef.current?.focusTypeahead();
        }
      });
      return () => cancelAnimationFrame(frame);
    },
    [props.hasAutoFocus],
  );
  const allocationRef = useMergedRefs(ref, autoFocusRef);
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
    'data-testid': testId,
    ...remaining
  } = props;
  const dataAttributes = pickDataAttributes(remaining);
  const label = props.label ?? t('@astryx.powersearch.label');
  const canEdit = !props.isDisabled && !props.isReadOnly;
  const resultText =
    typeof resultCount === 'number'
      ? t('@astryx.powersearch.resultCount', {count: resultCount})
      : resultCount;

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

  const tokenText = (filter: PowerSearchFilter) => {
    const field = config.getField(filter.field)?.label ?? filter.field;
    const operator = config.getOperator(filter.field, filter.operator);
    const operatorLabel = operator ? resolveOperatorLabel(operator, t) : '';
    const label = formatTokenLabel(t, field, operatorLabel);
    const value = operator
      ? formatTokenValueText(
          operator.value,
          filter.value,
          Math.max(
            (props.maxTokenLength ?? 40) - field.length - operatorLabel.length,
            10,
          ),
          locale,
          calendar,
          t,
          timezoneID,
          !isHydrating,
        )
      : null;
    return {
      label,
      value,
      full: value == null ? label : formatTokenText(t, label, value),
    };
  };
  const choose = (field: string, index?: number) => {
    const selected = index === undefined ? undefined : filters[index];
    const operator = selected
      ? config.getOperator(selected.field, selected.operator)
      : config.getDefaultOperator(field);
    if (!operator || !canEdit || selected?.isReadOnly) {
      return;
    }
    const key = operator.key;
    if (operator.value.type === 'empty' && components?.empty?.Editor == null) {
      const next: PowerSearchFilter = {
        field,
        operator: key,
        value: {type: 'empty'},
      };
      if (index === undefined) {
        onChange([...filters, next], 'add', filters.length);
      } else {
        onChange(
          filters.map((filter, i) => (i === index ? next : filter)),
          'edit',
          index,
        );
      }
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
    if (index === undefined) {
      if (filter != null) {
        onChange([...filters, filter], 'add', filters.length);
      }
    } else if (filter != null) {
      onChange(
        filters.map((old, i) => (i === index ? filter : old)),
        'edit',
        index,
      );
    } else {
      const removed = filters[index];
      if (removed && !removed.isReadOnly) {
        onChange(
          filters.filter((_, i) => i !== index),
          'remove',
          index,
        );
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
      ref={allocationRef}
      {...stylex.props(styles.allocation)}>
      <div {...stylex.props(styles.controls)}>
        <div
          onBlur={moveFocusAfterResize}
          {...stylex.props(hold.isHeld ? styles.active : styles.compact)}>
          <PowerSearchCompact
            {...props}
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
            clearAllMessage={t(
              filters.some(filter => filter.isReadOnly)
                ? '@astryx.powersearch.editableFiltersRemoved'
                : '@astryx.powersearch.allFiltersRemoved',
            )}
          />
        </div>
        <div
          onBlur={moveFocusAfterResize}
          {...stylex.props(
            styles.grow,
            hold.isHeld ? styles.inactive : styles.inline,
          )}>
          <PowerSearch
            config={props.config}
            filters={filters}
            onChange={onChange}
            {...Object.fromEntries(
              Object.entries(remaining).filter(
                ([key]) => !key.startsWith('data-'),
              ),
            )}
            handleRef={inlineRef}
            hasAutoFocus={false}
            endContent={undefined}
            resultCount={undefined}
            presentation="popover"
          />
        </div>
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
