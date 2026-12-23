// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  useCallback,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '../Button/Button';
import {Field} from '../Field/Field';
import {inputStatusBorderStyles} from '../Field/inputStyles.stylex';
import {useInputStatusIcon} from '../hooks/useInputStatusIcon';
import {useAnnounce} from '../hooks/useAnnounce';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/PowerSearch/PowerSearchCompact.generated';
import {Icon, renderIconSlot} from '../Icon/Icon';
import type {UsePopoverReturn} from '../Popover/usePopover';
import {spacingVars, fontWeightVars} from '../theme/tokens.stylex';
import {
  prepareFocusRepairOnRemoval,
  returnFocusForLastInput,
} from '../utils/focusReturn';
import {isRenderable} from '../utils/isRenderable';
import {themeProps} from '../utils/themeProps';
import type {PowerSearchProps} from './PowerSearch';
import type {PowerSearchFilter} from './types';
import type {InternalConfig} from './useInternalConfig';

registerEnglishFallback(english);

const styles = stylex.create({
  triggerRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacingVars['--spacing-2'],
  },
  statusRim: {borderWidth: 1, borderStyle: 'solid'},
  surface: {width: 'min(24rem, calc(100vw - 2rem))'},
  panel: {
    display: 'flex',
    flexDirection: 'column',
    maxBlockSize: 'min(60dvh, 28rem)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingVars['--spacing-2'],
    padding: spacingVars['--spacing-3'],
  },
  heading: {fontWeight: fontWeightVars['--font-weight-semibold']},
  actions: {display: 'flex', flexShrink: 0, gap: spacingVars['--spacing-1']},
  rows: {
    overflowY: 'auto',
    minBlockSize: 0,
    margin: 0,
    padding: spacingVars['--spacing-2'],
    listStyle: 'none',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacingVars['--spacing-2'],
    padding: spacingVars['--spacing-2'],
    overflowWrap: 'anywhere',
  },
  values: {display: 'flex', flexDirection: 'column', flex: 1, minInlineSize: 0},
  value: {fontWeight: fontWeightVars['--font-weight-semibold']},
});

type Props = Pick<
  PowerSearchProps,
  | 'isLabelHidden'
  | 'startIcon'
  | 'status'
  | 'statusVariant'
  | 'className'
  | 'style'
  | 'xstyle'
  | 'isDisabled'
  | 'disabledMessage'
  | 'onChange'
  | 'hasClear'
  | 'filters'
  | 'onFocus'
  | 'onBlur'
> & {
  triggerRef: RefObject<HTMLButtonElement | null>;
  label: string;
  placeholder: string;
  size: ComponentProps<typeof Button>['size'];
  isEditable: boolean;
  config: InternalConfig;
  tokenText: (filter: PowerSearchFilter) => {
    label: string;
    full: string;
    value: string | null;
  };
  onEdit: (index: number) => void;
  onChooseField: (field: string) => void;
  popover: UsePopoverReturn;
  panelLabel: string;
  editor: ReactNode;
  clearAllMessage: string;
};

/** Trigger and panel used by the width-adaptive entry. */
export function PowerSearchCompact({
  triggerRef,
  label,
  isLabelHidden,
  placeholder,
  startIcon,
  status,
  statusVariant,
  className,
  style,
  xstyle,
  size,
  isDisabled,
  disabledMessage,
  isEditable,
  hasClear,
  config,
  filters,
  tokenText,
  onChange,
  onEdit,
  onChooseField,
  popover,
  panelLabel,
  onFocus,
  onBlur,
  editor,
  clearAllMessage,
}: Props) {
  const t = useComponentTranslator();
  const announce = useAnnounce();
  const triggerId = useId();
  const statusId = useId();
  const [isPickingField, setIsPickingField] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLElement | null>(null);
  const fieldsRef = useRef<HTMLUListElement>(null);
  const editorRef = useRef<HTMLElement | null>(null);
  const removersRef = useRef(new Map<number, HTMLElement>());
  const showPicker = isPickingField && popover.isOpen;
  if (isPickingField && !popover.isOpen) {
    setIsPickingField(false);
  }
  const mergedTriggerRef = useMergedRefs(triggerRef, popover.triggerRef);
  const {statusIcon, describedBy} = useInputStatusIcon({status, statusVariant});

  const repairFocusRef = useCallback(
    (node: HTMLElement | null, index?: number) => {
      if (node == null) {
        return;
      }
      const repair = prepareFocusRepairOnRemoval(node);
      return () => {
        if (!node.contains(node.ownerDocument.activeElement)) {
          return;
        }
        repair(() => {
          const panel = panelRef.current;
          if (panel == null || !panel.isConnected) {
            return;
          }
          const editor = editorRef.current;
          const editorControl =
            editor?.querySelector<HTMLElement>('[data-autofocus]') ??
            editor?.querySelector<HTMLElement>(
              'input:not([type="hidden"]):not([disabled]), button:not([disabled]):not([aria-disabled="true"])',
            );
          const firstField =
            fieldsRef.current?.querySelector<HTMLElement>('button');
          const row = index == null ? null : removersRef.current.get(index);
          returnFocusForLastInput(
            editorControl ?? firstField ?? row ?? addRef.current ?? panel,
          );
        });
      };
    },
    [],
  );

  const attachAddRef = useCallback(
    (node: HTMLElement | null) => {
      addRef.current = node;
      const repair = repairFocusRef(node);
      return () => {
        addRef.current = null;
        repair?.();
      };
    },
    [repairFocusRef],
  );
  const attachEditorRef = useCallback(
    (node: HTMLElement | null) => {
      editorRef.current = node;
      const repair = repairFocusRef(node);
      return () => {
        editorRef.current = null;
        repair?.();
      };
    },
    [repairFocusRef],
  );
  const editRef = (index: number) => (node: HTMLElement | null) =>
    repairFocusRef(node, index);
  const removeRef = (index: number) => (node: HTMLElement | null) => {
    if (node == null) {
      return;
    }
    removersRef.current.set(index, node);
    const repair = repairFocusRef(node, index);
    return () => {
      if (removersRef.current.get(index) === node) {
        removersRef.current.delete(index);
      }
      repair?.();
    };
  };

  const triggerText =
    filters.length === 0
      ? panelLabel
      : t('@astryx.powersearch.compact.countedFilters', {
          count: filters.length,
        });
  const clear = () => {
    const index = filters.findIndex(filter => !filter.isReadOnly);
    if (index >= 0) {
      onChange(
        filters.filter(filter => filter.isReadOnly),
        'remove',
        index,
      );
      announce(clearAllMessage);
    }
  };
  const remove = (index: number) => {
    const filter = filters[index];
    onChange(
      filters.filter((_, position) => position !== index),
      'remove',
      index,
    );
    announce(
      t('@astryx.tokenizer.tokenRemoved', {label: tokenText(filter).full}),
    );
  };
  const accessibleDescription =
    [
      status?.message && statusVariant !== 'tooltip' ? statusId : null,
      describedBy,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div {...themeProps('power-search')}>
      <Field
        label={label}
        isLabelHidden={isLabelHidden}
        inputID={triggerId}
        isDisabled={isDisabled}
        status={status && {...status, messageID: statusId}}
        statusVariant={statusVariant}
        className={className}
        style={style}
        xstyle={xstyle}>
        <div {...stylex.props(styles.triggerRow)}>
          <Button
            id={triggerId}
            ref={mergedTriggerRef}
            label={triggerText}
            icon={
              startIcon != null ? (
                renderIconSlot(startIcon, {size: 'sm'})
              ) : (
                <Icon icon="funnel" size="sm" />
              )
            }
            aria-label={t('@astryx.powersearch.compact.triggerName', {
              label,
              trigger: triggerText,
            })}
            aria-describedby={accessibleDescription}
            aria-invalid={status?.type === 'error' || undefined}
            {...popover.triggerProps}
            size={size}
            isDisabled={isDisabled}
            tooltip={isDisabled ? disabledMessage : undefined}
            onClick={popover.toggle}
            onFocus={onFocus}
            onBlur={onBlur}
            xstyle={
              status && [styles.statusRim, inputStatusBorderStyles[status.type]]
            }
          />
          {filters.length === 0 && <span>{placeholder}</span>}
          {statusIcon}
        </div>
      </Field>
      {popover.render(
        <div ref={panelRef} tabIndex={-1} {...stylex.props(styles.panel)}>
          {isEditable && isRenderable(editor) ? (
            <div key="editor" ref={attachEditorRef}>
              {editor}
            </div>
          ) : (
            <>
              <div {...stylex.props(styles.header)}>
                <span {...stylex.props(styles.heading)}>
                  {showPicker
                    ? t('@astryx.powersearch.sheet.addFilter')
                    : panelLabel}
                </span>
                <div
                  key={showPicker ? 'picker-actions' : 'filter-actions'}
                  {...stylex.props(styles.actions)}>
                  {showPicker ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      label={t('@astryx.powersearch.editor.cancel')}
                      ref={repairFocusRef}
                      onClick={() => setIsPickingField(false)}
                    />
                  ) : (
                    <>
                      {hasClear &&
                        isEditable &&
                        filters.some(filter => !filter.isReadOnly) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            label={t('@astryx.powersearch.sheet.clearAll')}
                            ref={repairFocusRef}
                            onClick={clear}
                          />
                        )}
                      {isEditable && (
                        <Button
                          ref={attachAddRef}
                          variant="ghost"
                          size="sm"
                          label={t('@astryx.powersearch.sheet.addFilter')}
                          onClick={() => setIsPickingField(true)}
                        />
                      )}
                    </>
                  )}
                </div>
              </div>
              <ul
                key={showPicker ? 'fields' : 'filters'}
                ref={showPicker ? fieldsRef : undefined}
                {...stylex.props(styles.rows)}>
                {showPicker ? (
                  config.getVisibleFields().map(field => (
                    <li key={field.key}>
                      <Button
                        variant="ghost"
                        label={field.label}
                        ref={repairFocusRef}
                        onClick={() => {
                          setIsPickingField(false);
                          onChooseField(field.key);
                        }}
                      />
                    </li>
                  ))
                ) : filters.length === 0 ? (
                  <li {...stylex.props(styles.row)}>
                    {t('@astryx.powersearch.sheet.noFilters')}
                  </li>
                ) : (
                  filters.map((filter, index) => {
                    const {label: filterLabel, value, full} = tokenText(filter);
                    return (
                      <li
                        // eslint-disable-next-line @eslint-react/no-array-index-key -- Identical filters are valid and the list has no IDs.
                        key={`${filter.field}-${filter.operator}-${index}`}
                        {...stylex.props(styles.row)}>
                        <span {...stylex.props(styles.values)}>
                          <span>{filterLabel}</span>
                          {isRenderable(value) && (
                            <span {...stylex.props(styles.value)}>{value}</span>
                          )}
                        </span>
                        {isEditable && !filter.isReadOnly && (
                          <span {...stylex.props(styles.actions)}>
                            <Button
                              variant="ghost"
                              size="sm"
                              ref={editRef(index)}
                              label={t(
                                '@astryx.powersearch.compact.editFilter',
                                {filter: full},
                              )}
                              icon={<Icon icon="wrench" size="sm" />}
                              isIconOnly
                              onClick={() => onEdit(index)}
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              ref={removeRef(index)}
                              label={t(
                                '@astryx.powersearch.sheet.removeFilter',
                                {
                                  field:
                                    config.getField(filter.field)?.label ??
                                    filter.field,
                                },
                              )}
                              icon={<Icon icon="close" size="sm" />}
                              isIconOnly
                              onClick={() => remove(index)}
                            />
                          </span>
                        )}
                      </li>
                    );
                  })
                )}
              </ul>
            </>
          )}
        </div>,
        {
          placement: 'below',
          alignment: 'start',
          offset: spacingVars['--spacing-1'],
          xstyle: styles.surface,
        },
      )}
    </div>
  );
}
