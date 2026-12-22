// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useCallback, useRef, useState, type ComponentType} from 'react';
import * as stylex from '@stylexjs/stylex';
import {useAnnounce} from '../hooks/useAnnounce';
import {useDevWarning} from '../hooks/useDevWarning';
import {useIsHydrating} from '../hooks/useIsHydrating';
import {useCalendarSystem} from '../i18n/useCalendarSystem';
import {useLocale} from '../i18n/useLocale';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/PowerSearch/WidthAdaptivePowerSearch.generated';
import {usePresentationHold} from '../Layer/presentationHold';
import {useSize} from '../SizeContext/SizeContext';
import {DEFAULT_WIDTH_BREAKPOINTS} from '../theme/breakpoints';
import {useThemeDefinition} from '../theme/useTheme';
import {colorVars, typeScaleVars} from '../theme/tokens.stylex';
import {isRenderable} from '../utils/isRenderable';
import {observeResize} from '../utils/sharedResizeObserver';
import {pickDataAttributes} from '../utils/themeProps';
import {useFocusAcrossSwap} from '../utils/useFocusAcrossSwap';
import {
  formatTokenLabel,
  formatTokenText,
  formatTokenValueText,
} from './formatTokenValue';
import type {PowerSearchProps} from './PowerSearch';
import {PowerSearchCompact} from './PowerSearchCompact';
import {PowerSearchEditPopover} from './PowerSearchEditPopover';
import {resolveOperatorLabel} from './resolveOperatorLabel';
import type {PartialFilter, PowerSearchFilter} from './types';
import {useInternalConfig} from './useInternalConfig';

registerEnglishFallback(english);

const styles = stylex.create({
  allocation: {inlineSize: '100%', minInlineSize: 0},
  results: {
    whiteSpace: 'nowrap',
    color: colorVars['--color-text-secondary'],
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
  },
});

type Props = Omit<PowerSearchProps, 'presentation'> & {
  InlineField: ComponentType<PowerSearchProps & {presentation: 'popover'}>;
};
type Editor = {index?: number; filter: PartialFilter};

function findPrimary(root: HTMLDivElement) {
  return root.querySelector<HTMLElement>(
    'input[role="combobox"], [data-compact-trigger]',
  );
}

export function WidthAdaptivePowerSearch({InlineField, ...props}: Props) {
  const threshold =
    useThemeDefinition()?.__adaptations?.widthBreakpoints?.md ??
    DEFAULT_WIDTH_BREAKPOINTS.md;
  const [isNarrow, setIsNarrow] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [editor, setEditor] = useState<Editor>();
  const hold = usePresentationHold({isOpen, presentation: 'compact'});
  const isCompact = isNarrow || hold.isHeld;
  const registerAllocation = useCallback(
    (node: HTMLDivElement | null) => {
      if (node == null) {
        return;
      }
      return observeResize(node, entry => {
        const width =
          entry.contentBoxSize?.[0]?.inlineSize ??
          entry.contentRect?.width ??
          node.clientWidth;
        setIsNarrow(width > 0 && width < threshold);
      });
    },
    [threshold],
  );
  const rootRef = useFocusAcrossSwap(props.ref, {getFocusTarget: findPrimary});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const t = useComponentTranslator();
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
    handleRef,
  } = props;
  const label = props.label ?? t('@astryx.powersearch.label');
  const canEdit = !props.isDisabled && !props.isReadOnly;
  const resultText =
    typeof resultCount === 'number'
      ? t('@astryx.powersearch.resultCount', {count: resultCount})
      : resultCount;

  useDevWarning(
    'PowerSearch',
    '`menuWidth` sizes the inline suggestions only, not the compact filter panel.',
    isCompact && props.menuWidth != null,
  );
  useDevWarning(
    'PowerSearch',
    '`tokenOverflowBehavior` applies to inline filter chips only, not the compact filter button.',
    isCompact && props.tokenOverflowBehavior != null,
  );
  useDevWarning(
    'PowerSearch',
    '`maxSearchResults` limits inline typeahead suggestions only, not the compact field list.',
    isCompact && props.maxSearchResults != null,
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
    <div ref={registerAllocation} {...stylex.props(styles.allocation)}>
      {isCompact ? (
        <PowerSearchCompact
          {...props}
          rootRef={rootRef}
          triggerRef={triggerRef}
          handleRef={handleRef}
          label={label}
          isLabelHidden={props.isLabelHidden ?? true}
          placeholder={
            props.placeholder ?? t('@astryx.powersearch.placeholder')
          }
          statusVariant={props.statusVariant ?? 'attached'}
          dataAttributes={pickDataAttributes(props)}
          testId={props['data-testid']}
          size={size}
          isEditable={canEdit}
          hasClear={props.hasClear ?? true}
          config={config}
          tokenText={tokenText}
          onEdit={index => choose(filters[index].field, index)}
          onChooseField={choose}
          onOpen={() => setIsOpen(true)}
          onClose={() => {
            cancel();
            setIsOpen(false);
            hold.release();
          }}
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
          endContent={
            <>
              {isRenderable(resultText) && (
                <span {...stylex.props(styles.results)}>{resultText}</span>
              )}
              {endContent}
            </>
          }
          clearAllMessage={t(
            filters.some(filter => filter.isReadOnly)
              ? '@astryx.powersearch.editableFiltersRemoved'
              : '@astryx.powersearch.allFiltersRemoved',
          )}
        />
      ) : (
        <InlineField {...props} ref={rootRef} presentation="popover" />
      )}
    </div>
  );
}
