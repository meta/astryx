// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file valueOnlyMatches.ts
 * @input InternalConfig, a typed query, the translator
 * @output withValueOnlyMatches: a typed query's rows with the value-only
 *   matches of opted-in operators, the per-field bound, the "More" row, and
 *   the held source calls; hasValueOnlyOptIn, findDisallowedOptIns
 * @position Internal to PowerSearch: usePowerSearchSource imports it
 *
 * A value-only query is typed text that starts with no field label. An
 * operator that sets `isValueOnlyMatchAllowed` answers it with complete
 * filters: a free-text row, the enum values whose label has a word that starts
 * with the text, or the items its search source returns.
 */

import type {TranslatorFn} from '../i18n/useTranslator';
import {registerEnglishFallback} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/PowerSearch/valueOnlyMatches.generated';
import type {
  SearchContext,
  SearchSource,
  SearchableItem,
} from '../Typeahead/types';
import {
  entityListValueOf,
  stringListValueOf,
  stringValueOf,
} from './searchItemValues';
import {characterCount} from '../utils/characters';
import {foldForTypeahead} from '../utils/typeaheadMatch';
import {resolveOperatorLabel} from './resolveOperatorLabel';
import type {InternalConfig} from './useInternalConfig';
import type {
  EnumItem,
  FilterValue,
  PowerSearchField,
  PowerSearchItem,
  PowerSearchOperator,
} from './types';

registerEnglishFallback(english);

/** A query still waiting on its sources. */
export interface ValueOnlyPending {
  query: {cancel(): void} | null;
}

/** Whether a field that allows value matches has an operator that opts in. */
export function hasValueOnlyOptIn(config: InternalConfig): boolean {
  return config
    .getVisibleFields()
    .some(
      field =>
        field.isValueMatchAllowed !== false &&
        field.operators.some(operator => operator.isValueOnlyMatchAllowed),
    );
}

/** The opted-in operators a field may not use: its value matches are off. */
export function findDisallowedOptIns(
  config: InternalConfig,
): ReadonlyArray<{field: string; operator: string}> {
  return config
    .getVisibleFields()
    .flatMap(field =>
      field.isValueMatchAllowed === false
        ? field.operators
            .filter(operator => operator.isValueOnlyMatchAllowed === true)
            .map(operator => ({field: field.key, operator: operator.key}))
        : [],
    );
}

/** The shortest trimmed query a field without `typeaheadMinQueryLength` answers. */
const VALUE_ONLY_MIN_QUERY_LENGTH = 2;
/** The value-only matches a field shows before its "More" row. */
const VALUE_ONLY_ROWS_PER_FIELD = 3;
/**
 * How long the typed text stays unchanged before a source is asked, the delay
 * a value editor's typeahead waits before it searches the same source.
 */
const VALUE_ONLY_SOURCE_DELAY_MS = 150;

const ID_PREFIX = '__value_only__';

/** One opted-in operator's part of a field's value-only matches. */
interface OperatorPlan {
  readonly operator: PowerSearchOperator;
  readonly operatorLabel: string;
  /** Adds one row whose value is the typed text. */
  readonly hasFreeTextRow: boolean;
  readonly enumRows: ReadonlyArray<PowerSearchItem>;
  /** Asked with the typed text; its items become this operator's rows. */
  readonly source: SearchSource | null;
}

/** A field that answers the query, with its opted-in operators in order. */
interface ValueOnlyFieldPlan {
  readonly field: PowerSearchField;
  readonly operators: ReadonlyArray<OperatorPlan>;
  /** A field with an opted-in source operator: all its rows wait for it. */
  readonly isSearchSourceField: boolean;
}

interface ValueOnlyPlan {
  /** Fields in the order their rows list: no source first, then source. */
  readonly fields: ReadonlyArray<ValueOnlyFieldPlan>;
  /** Each distinct source the query asks, in the order fields list them. */
  readonly sources: ReadonlyArray<SearchSource>;
  /** The trimmed typed text: the sources' query and the "More" row's text. */
  readonly text: string;
}

/**
 * Whether the query starts with no visible field's label: it neither equals a
 * label nor starts with one followed by a space, case-insensitively, as the
 * field-prefixed value match compares them.
 */
function isValueOnlyQuery(
  config: InternalConfig,
  normalizedQuery: string,
): boolean {
  return !config.getVisibleFields().some(field => {
    const label = field.label.toLowerCase();
    return normalizedQuery === label || normalizedQuery.startsWith(`${label} `);
  });
}

// Built at runtime: a property escape in a literal breaks source builds that
// cannot rewrite it.
const WORD_BOUNDARY = new RegExp('[\\s\\p{P}]', 'u');

/**
 * The enum values whose label has a word that starts with the text, both
 * folded: a whole-label match first, then a label that starts with the text,
 * then the rest, each tier in the config's order.
 */
function matchEnumValues(
  values: ReadonlyArray<EnumItem>,
  text: string,
): EnumItem[] {
  const folded = foldForTypeahead(text);
  if (folded === '') {
    return [];
  }
  const tiers: [EnumItem[], EnumItem[], EnumItem[]] = [[], [], []];
  for (const item of values) {
    const label = foldForTypeahead(item.label.trim());
    if (label === folded) {
      tiers[0].push(item);
      continue;
    }
    if (label.startsWith(folded)) {
      tiers[1].push(item);
      continue;
    }
    let index = label.indexOf(folded, 1);
    while (index > 0) {
      if (WORD_BOUNDARY.test(label[index - 1])) {
        tiers[2].push(item);
        break;
      }
      index = label.indexOf(folded, index + 1);
    }
  }
  return tiers.flat();
}

function rowId(fieldKey: string, ...parts: string[]): string {
  return [ID_PREFIX, fieldKey, ...parts].join(':');
}

/**
 * One value row. A "text" row holds the typed text. A "value" row holds an
 * enum value, and an "item" row a source item; `key` names which one.
 */
function valueRow(
  t: TranslatorFn,
  field: PowerSearchField,
  operator: PowerSearchOperator,
  operatorLabel: string,
  kind: 'text' | 'value' | 'item',
  key: string,
  value: string,
  filterValue: FilterValue,
): PowerSearchItem {
  const args = {field: field.label, operator: operatorLabel, value};
  const isText = kind === 'text';
  return {
    id: isText
      ? rowId(field.key, operator.key, kind)
      : rowId(field.key, operator.key, kind, key),
    label: isText
      ? t('@astryx.powersearch.valueOnlyMatch.text', args)
      : t('@astryx.powersearch.valueOnlyMatch.value', args),
    auxiliaryData: {
      fieldKey: field.key,
      operatorKey: operator.key,
      filterValue,
    },
  };
}

/**
 * Plans the value-only matches of a query, or returns null when the query is
 * not value-only. The content-search row commits the same filter as the
 * content field's default operator, so that operator adds no row while the
 * content-search row shows.
 */
function planValueOnlyMatches(
  config: InternalConfig,
  query: string,
  t: TranslatorFn,
  options: {readonly hasContentSearchRow: boolean},
): ValueOnlyPlan | null {
  const text = query.trim();
  if (text === '' || !isValueOnlyQuery(config, text.toLowerCase())) {
    return null;
  }
  const contentFieldKey = config.config.contentSearchFieldKey;
  const contentOperatorKey =
    options.hasContentSearchRow && contentFieldKey != null
      ? config.getDefaultOperator(contentFieldKey)?.key
      : undefined;
  const textLength = characterCount(text);
  const fields: ValueOnlyFieldPlan[] = [];
  for (const field of config.getVisibleFields()) {
    if (
      field.isValueMatchAllowed === false ||
      textLength <
        (field.typeaheadMinQueryLength ?? VALUE_ONLY_MIN_QUERY_LENGTH)
    ) {
      continue;
    }
    const operators: OperatorPlan[] = [];
    for (const operator of field.operators) {
      if (operator.isValueOnlyMatchAllowed !== true) {
        continue;
      }
      if (
        field.key === contentFieldKey &&
        operator.key === contentOperatorKey
      ) {
        continue;
      }
      const value = operator.value;
      const operatorLabel = resolveOperatorLabel(operator, t);
      let hasFreeTextRow = false;
      let enumRows: PowerSearchItem[] = [];
      let source: SearchSource | null = null;
      if (value.type === 'string') {
        if (value.searchSource != null) {
          source = value.searchSource;
        } else {
          hasFreeTextRow = true;
        }
      } else if (value.type === 'string_list') {
        source = value.searchSource ?? null;
        hasFreeTextRow =
          value.searchSource == null || value.isArbitraryStringAllowed === true;
      } else if (value.type === 'entity_list') {
        source = value.searchSource ?? null;
      } else if (value.type === 'enum' || value.type === 'enum_list') {
        const isList = value.type === 'enum_list';
        enumRows = matchEnumValues(value.values, text).map(item =>
          valueRow(
            t,
            field,
            operator,
            operatorLabel,
            'value',
            item.value,
            item.label,
            isList
              ? {type: 'enum_list', value: [item.value]}
              : {type: 'enum', value: item.value},
          ),
        );
      }
      if (hasFreeTextRow || enumRows.length > 0 || source != null) {
        operators.push({
          operator,
          operatorLabel,
          hasFreeTextRow,
          enumRows,
          source,
        });
      }
    }
    if (operators.length > 0) {
      fields.push({
        field,
        operators,
        isSearchSourceField: operators.some(plan => plan.source != null),
      });
    }
  }
  const ordered = [
    ...fields.filter(plan => !plan.isSearchSourceField),
    ...fields.filter(plan => plan.isSearchSourceField),
  ];
  const sources: SearchSource[] = [];
  for (const plan of ordered) {
    for (const {source} of plan.operators) {
      if (source != null && !sources.includes(source)) {
        sources.push(source);
      }
    }
  }
  return {fields: ordered, sources, text};
}

/**
 * The value a source item commits for an operator, as that operator's value
 * editor stores the item.
 */
function sourceItemValue(
  operator: PowerSearchOperator,
  item: SearchableItem,
): FilterValue | null {
  const {type} = operator.value;
  if (type === 'string') {
    return stringValueOf(item);
  }
  if (type === 'string_list') {
    return stringListValueOf([item]);
  }
  if (type === 'entity_list') {
    return entityListValueOf([item]);
  }
  return null;
}

/**
 * A field's rows, in operator order. With more than three, a "More" row
 * follows for the operator of the first hidden row. `answers` holds the items
 * of each settled source.
 */
function buildFieldRows(
  plan: ValueOnlyFieldPlan,
  query: string,
  text: string,
  answers: ReadonlyMap<SearchSource, ReadonlyArray<SearchableItem>>,
  maxSourceItems: number,
  t: TranslatorFn,
): PowerSearchItem[] {
  const {field} = plan;
  const rows: PowerSearchItem[] = [];
  for (const {
    operator,
    operatorLabel,
    hasFreeTextRow,
    enumRows,
    source,
  } of plan.operators) {
    if (hasFreeTextRow) {
      rows.push(
        valueRow(
          t,
          field,
          operator,
          operatorLabel,
          'text',
          '',
          query,
          operator.value.type === 'string_list'
            ? {type: 'string_list', value: [query]}
            : {type: 'string', value: query},
        ),
      );
    }
    rows.push(...enumRows);
    const items = source != null ? (answers.get(source) ?? []) : [];
    for (const item of items.slice(0, maxSourceItems)) {
      const filterValue = sourceItemValue(operator, item);
      if (filterValue == null) {
        continue;
      }
      rows.push(
        valueRow(
          t,
          field,
          operator,
          operatorLabel,
          'item',
          item.id,
          item.label,
          filterValue,
        ),
      );
    }
  }
  if (rows.length <= VALUE_ONLY_ROWS_PER_FIELD) {
    return rows;
  }
  return [
    ...rows.slice(0, VALUE_ONLY_ROWS_PER_FIELD),
    {
      id: rowId(field.key, 'more'),
      label: t('@astryx.powersearch.valueOnlyMatch.more', {
        field: field.label,
        text,
      }),
      auxiliaryData: {
        fieldKey: field.key,
        operatorKey: rows[VALUE_ONLY_ROWS_PER_FIELD].auxiliaryData?.operatorKey,
        openingQuery: text,
      },
    },
  ];
}

/** The sources a field's rows wait for. */
function fieldSources(plan: ValueOnlyFieldPlan): SearchSource[] {
  return plan.operators.flatMap(({source}) => (source != null ? [source] : []));
}

const NO_ANSWERS: ReadonlyMap<
  SearchSource,
  ReadonlyArray<SearchableItem>
> = new Map();

/**
 * A typed query's rows followed by its value-only matches. The rows that need
 * no source list at once; with a search-source field the promise settles
 * after its sources, which `pending` lets a newer query cancel.
 */
export function withValueOnlyMatches({
  config,
  query,
  t,
  typedRows,
  hasContentSearchRow,
  maxSourceItems,
  context,
  pending,
}: {
  config: InternalConfig;
  query: string;
  t: TranslatorFn;
  typedRows: PowerSearchItem[];
  hasContentSearchRow: boolean;
  maxSourceItems: number;
  context: SearchContext<PowerSearchItem> | undefined;
  pending: ValueOnlyPending;
}): PowerSearchItem[] | Promise<PowerSearchItem[]> {
  const plan = planValueOnlyMatches(config, query, t, {hasContentSearchRow});
  if (plan == null) {
    return typedRows;
  }
  const noSourceRows = plan.fields
    .filter(field => !field.isSearchSourceField)
    .flatMap(field =>
      buildFieldRows(field, query, plan.text, NO_ANSWERS, maxSourceItems, t),
    );
  const shown = [...typedRows, ...noSourceRows];
  if (plan.sources.length === 0) {
    return shown;
  }
  const request = askSources(plan, query, shown, maxSourceItems, t, context);
  pending.query = request;
  return request.promise.finally(() => {
    if (pending.query === request) {
      pending.query = null;
    }
  });
}

/**
 * Asks each distinct source once, after the hold. A search-source field's
 * rows append only after the sources of the fields before it settle, so a
 * later list only appends.
 */
function askSources(
  plan: ValueOnlyPlan,
  query: string,
  shown: ReadonlyArray<PowerSearchItem>,
  maxSourceItems: number,
  t: TranslatorFn,
  context: SearchContext<PowerSearchItem> | undefined,
): {promise: Promise<PowerSearchItem[]>; cancel(): void} {
  const sourceFields = plan.fields.filter(field => field.isSearchSourceField);
  const answers = new Map<SearchSource, ReadonlyArray<SearchableItem>>();
  const working = new Set<SearchSource>();
  let isCancelled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let list = [...shown];
  let joinedFields = 0;
  let reject: (reason: Error) => void = () => {};
  const promise = new Promise<PowerSearchItem[]>((resolve, rejectPromise) => {
    reject = rejectPromise;
    const settle = (
      source: SearchSource,
      items: ReadonlyArray<SearchableItem>,
    ) => {
      if (isCancelled) {
        return;
      }
      working.delete(source);
      answers.set(source, items);
      const joinedBefore = joinedFields;
      while (
        joinedFields < sourceFields.length &&
        fieldSources(sourceFields[joinedFields]).every(answers.has, answers)
      ) {
        list = [
          ...list,
          ...buildFieldRows(
            sourceFields[joinedFields],
            query,
            plan.text,
            answers,
            maxSourceItems,
            t,
          ),
        ];
        joinedFields++;
      }
      if (joinedFields === sourceFields.length) {
        resolve(list);
      } else if (joinedFields > joinedBefore) {
        context?.update(list);
      }
    };
    timer = setTimeout(() => {
      timer = null;
      for (const source of plan.sources) {
        working.add(source);
        let answer: SearchableItem[] | PromiseLike<SearchableItem[]>;
        try {
          answer = source.search(plan.text);
        } catch {
          answer = [];
        }
        Promise.resolve(answer).then(
          items => settle(source, items),
          () => settle(source, []),
        );
      }
    }, VALUE_ONLY_SOURCE_DELAY_MS);
  });
  context?.update(list);
  return {
    promise,
    cancel() {
      if (isCancelled) {
        return;
      }
      isCancelled = true;
      if (timer != null) {
        clearTimeout(timer);
      }
      for (const source of working) {
        source.cancel?.();
      }
      working.clear();
      reject(new Error('The value-only query was superseded.'));
    },
  };
}
