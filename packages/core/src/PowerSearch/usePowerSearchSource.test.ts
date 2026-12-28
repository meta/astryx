// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file usePowerSearchSource.test.ts
 * @input usePowerSearchSource, useInternalConfig
 * @output Tests for field typeahead search source, including contentSearchFieldKey
 * @position Testing; validates usePowerSearchSource.ts
 */

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {renderHook} from '@testing-library/react';
import {usePowerSearchSource} from './usePowerSearchSource';
import {useInternalConfig} from './useInternalConfig';
import type {
  PowerSearchConfig,
  PowerSearchAuxData,
  PowerSearchItem,
} from './types';
import type {SearchSource, SearchableItem} from '../Typeahead/types';
import {loadValueOnlyMatches} from './valueOnlyMatchLoader';

// =============================================================================
// Helpers
// =============================================================================

function createSource(
  config: PowerSearchConfig,
  // Uncapped by default so these tests exercise matching and ranking rather
  // than the typed-result cap, which has its own test below.
  maxTypedResults: number = Number.POSITIVE_INFINITY,
) {
  const {result} = renderHook(() => {
    const internal = useInternalConfig(config);
    return usePowerSearchSource(internal, maxTypedResults);
  });
  return result.current;
}

function syncBootstrap(
  source: ReturnType<typeof createSource>,
): PowerSearchItem[] {
  const result = source.bootstrap();
  if (result instanceof Promise) {
    throw new Error('Expected synchronous bootstrap');
  }
  return result;
}

function syncSearch(
  source: ReturnType<typeof createSource>,
  query: string,
): PowerSearchItem[] {
  const result = source.search(query);
  if (result instanceof Promise) {
    throw new Error('Expected synchronous search');
  }
  return result;
}

// =============================================================================
// Fixtures
// =============================================================================

const baseConfig: PowerSearchConfig = {
  name: 'TestSearch',
  fields: [
    {
      key: 'title',
      label: 'Title',
      defaultOperator: 'contains',
      operators: [
        {key: 'contains', label: 'contains', value: {type: 'string'}},
        {key: 'is', label: 'is', value: {type: 'string'}},
      ],
    },
    {
      key: 'status',
      label: 'Status',
      defaultOperator: 'is',
      operators: [
        {
          key: 'is',
          label: 'is',
          value: {
            type: 'enum',
            values: [
              {value: 'open', label: 'Open'},
              {value: 'closed', label: 'Closed'},
            ],
          },
        },
      ],
    },
  ],
};

const configWithContentSearch: PowerSearchConfig = {
  ...baseConfig,
  contentSearchFieldKey: 'title',
};

const groupedConfig: PowerSearchConfig = {
  name: 'GroupedSearch',
  fields: [
    field('team_a', 'Field Team A', 'Team'),
    field('plain_a', 'Field Plain A'),
    field('time_a', 'Field Time A', 'Time'),
    field('team_b', 'Field Team B', 'Team'),
    field('plain_b', 'Field Plain B'),
    field('time_b', 'Field Time B', 'Time'),
  ],
};

function field(key: string, label: string, group?: string) {
  return {
    key,
    label,
    group,
    operators: [{key: 'is', label: 'is', value: {type: 'string'} as const}],
  };
}

// =============================================================================
// Tests
// =============================================================================

describe('usePowerSearchSource', () => {
  describe('bootstrap (no query)', () => {
    it('returns only field names without operator labels', () => {
      const source = createSource(baseConfig);
      const items = syncBootstrap(source);

      expect(items.map((i: PowerSearchItem) => i.label)).toEqual([
        'Title',
        'Status',
      ]);
    });

    it('sets defaultOperator on bootstrap items', () => {
      const source = createSource(baseConfig);
      const items = syncBootstrap(source);

      const titleAux = items[0].auxiliaryData as PowerSearchAuxData;
      expect(titleAux.fieldKey).toBe('title');
      expect(titleAux.operatorKey).toBe('contains');

      const statusAux = items[1].auxiliaryData as PowerSearchAuxData;
      expect(statusAux.fieldKey).toBe('status');
      expect(statusAux.operatorKey).toBe('is');
    });

    it('empty search returns same as bootstrap', () => {
      const source = createSource(baseConfig);
      expect(syncSearch(source, '')).toEqual(syncBootstrap(source));
    });

    it('orders ungrouped fields before named groups', () => {
      const items = syncBootstrap(createSource(groupedConfig));
      expect(items.map(item => item.label)).toEqual([
        'Field Plain A',
        'Field Plain B',
        'Field Team A',
        'Field Team B',
        'Field Time A',
        'Field Time B',
      ]);
      expect(
        items.map(item => (item.auxiliaryData as PowerSearchAuxData).group),
      ).toEqual([undefined, undefined, 'Team', 'Team', 'Time', 'Time']);
    });
  });

  describe('search (with query)', () => {
    it('shows field name for partial match', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'tit');

      expect(results.some(r => r.label === 'Title')).toBe(true);
    });

    it('shows all field+operator combos for partial match', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'tit');
      const labels = results.map(r => r.label);

      expect(labels).toContain('Title');
      expect(labels).toContain('Title contains');
      expect(labels).toContain('Title is');
    });

    it('matches query against combined field and operator label', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title contains');

      expect(results.some(r => r.label === 'Title contains')).toBe(true);
    });

    it('matches partial field + operator query', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title con');

      expect(results.some(r => r.label === 'Title contains')).toBe(true);
    });

    it('field name item uses defaultOperator', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'tit');

      const titleItem = results.find(r => r.label === 'Title');
      const aux = titleItem?.auxiliaryData as PowerSearchAuxData;
      expect(aux.operatorKey).toBe('contains');
    });

    it('field+operator items use specific operator', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'tit');

      const isItem = results.find(r => r.label === 'Title is');
      const aux = isItem?.auxiliaryData as PowerSearchAuxData;
      expect(aux.operatorKey).toBe('is');
    });

    it('leaves ranked results flat and in relevance order', () => {
      const results = syncSearch(createSource(groupedConfig), 'field');
      expect(results.slice(0, 6).map(item => item.label)).toEqual([
        'Field Team A',
        'Field Team A is',
        'Field Plain A',
        'Field Plain A is',
        'Field Time A',
        'Field Time A is',
      ]);
      expect(
        results.every(
          item => (item.auxiliaryData as PowerSearchAuxData).group == null,
        ),
      ).toBe(true);
    });
  });

  describe('contentSearchFieldKey', () => {
    it('shows content search item for non-matching query', () => {
      const source = createSource(configWithContentSearch);
      const results = syncSearch(source, 'foobar');

      expect(results[0].label).toBe('"foobar"');
      const aux = results[0].auxiliaryData as PowerSearchAuxData;
      expect(aux.fieldKey).toBe('title');
      expect(aux.operatorKey).toBe('contains');
      expect(aux.filterValue).toEqual({type: 'string', value: 'foobar'});
    });

    it('does not show content search item when query exactly matches a field name', () => {
      const source = createSource(configWithContentSearch);
      const results = syncSearch(source, 'title');

      const contentItem = results.find(r => r.label.startsWith('"'));
      expect(contentItem).toBeUndefined();
    });

    it('does not show content search item when query exactly matches field + operator', () => {
      const source = createSource(configWithContentSearch);
      const results = syncSearch(source, 'Title contains');

      const contentItem = results.find(r => r.label.startsWith('"'));
      expect(contentItem).toBeUndefined();
    });

    it('exact match check is case-insensitive', () => {
      const source = createSource(configWithContentSearch);
      const results = syncSearch(source, 'TITLE');

      const contentItem = results.find(r => r.label.startsWith('"'));
      expect(contentItem).toBeUndefined();
    });

    it('shows content search item for partial field match', () => {
      const source = createSource(configWithContentSearch);
      const results = syncSearch(source, 'tit');

      expect(results[0].label).toBe('"tit"');
      // Field and field+operator results should still appear after
      expect(results.some(r => r.label === 'Title')).toBe(true);
      expect(results.some(r => r.label === 'Title contains')).toBe(true);
    });

    it('does not show content search item when contentSearchFieldKey is not set', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'foobar');

      const contentItem = results.find(r => r.label.startsWith('"'));
      expect(contentItem).toBeUndefined();
    });

    it('content search item is first in results', () => {
      const source = createSource(configWithContentSearch);
      const results = syncSearch(source, 'sta');

      expect(results[0].label).toBe('"sta"');
      expect(results.length).toBeGreaterThan(1);
    });
  });

  describe('field+operator+value suggestions', () => {
    it('suggests all string-valued operators for "title foobar"', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title foobar');

      const valueItems = results.filter(r => r.label.includes('"foobar"'));
      expect(valueItems.map(r => r.label)).toEqual([
        'Title contains "foobar"',
        'Title is "foobar"',
      ]);

      const containsAux = valueItems[0].auxiliaryData as PowerSearchAuxData;
      expect(containsAux.fieldKey).toBe('title');
      expect(containsAux.operatorKey).toBe('contains');
      expect(containsAux.filterValue).toEqual({
        type: 'string',
        value: 'foobar',
      });

      const isAux = valueItems[1].auxiliaryData as PowerSearchAuxData;
      expect(isAux.operatorKey).toBe('is');
    });

    it('suggests only the matching operator for "title contains foobar"', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title contains foobar');

      const valueItems = results.filter(r => r.label.includes('"foobar"'));
      expect(valueItems).toHaveLength(1);
      expect(valueItems[0].label).toBe('Title contains "foobar"');
      const aux = valueItems[0].auxiliaryData as PowerSearchAuxData;
      expect(aux.operatorKey).toBe('contains');
      expect(aux.filterValue).toEqual({type: 'string', value: 'foobar'});
    });

    it('does not suggest "<field> <value>" matches when explicit operator matched', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title contains foobar');

      // Should NOT have 'Title is "contains foobar"' or similar
      const spurious = results.filter(r =>
        r.label.includes('"contains foobar"'),
      );
      expect(spurious).toHaveLength(0);
    });

    it('suggests only the matching operator for "title is foobar"', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title is foobar');

      const valueItems = results.filter(r => r.label.includes('"foobar"'));
      expect(valueItems).toHaveLength(1);
      expect(valueItems[0].label).toBe('Title is "foobar"');
      const aux = valueItems[0].auxiliaryData as PowerSearchAuxData;
      expect(aux.operatorKey).toBe('is');
    });

    it('is case-insensitive for field and operator matching', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'TITLE CONTAINS hello');

      const valueItem = results.find(r => r.label === 'Title contains "hello"');
      expect(valueItem).toBeDefined();
    });

    it('preserves original case of the value', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title FooBar');

      const valueItem = results.find(
        r => r.label === 'Title contains "FooBar"',
      );
      expect(valueItem).toBeDefined();
      const aux = valueItem!.auxiliaryData as PowerSearchAuxData;
      expect(aux.filterValue).toEqual({type: 'string', value: 'FooBar'});
    });

    it('does not suggest value match for non-string operators', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'status foobar');

      const valueItem = results.find(r => r.label.includes('"foobar"'));
      expect(valueItem).toBeUndefined();
    });

    it('does not suggest value match when remainder matches an operator prefix', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'title con');

      // "con" is a prefix of "contains", so should not suggest a value match
      const valueItem = results.find(r => r.label.includes('"con"'));
      expect(valueItem).toBeUndefined();
    });

    it('does not suggest value match when field has isValueMatchAllowed=false', () => {
      const config: PowerSearchConfig = {
        name: 'Test',
        fields: [
          {
            key: 'title',
            label: 'Title',
            isValueMatchAllowed: false,
            operators: [
              {key: 'contains', label: 'contains', value: {type: 'string'}},
            ],
          },
        ],
      };
      const source = createSource(config);
      const results = syncSearch(source, 'title foobar');

      const valueItem = results.find(r => r.label.includes('"foobar"'));
      expect(valueItem).toBeUndefined();
    });

    it('uses string_list filter value for string_list operators', () => {
      const config: PowerSearchConfig = {
        name: 'Test',
        fields: [
          {
            key: 'tags',
            label: 'Tags',
            operators: [
              {
                key: 'contains',
                label: 'contains',
                value: {type: 'string_list'},
              },
            ],
          },
        ],
      };
      const source = createSource(config);
      const results = syncSearch(source, 'tags hello');

      const valueItem = results.find(r => r.label === 'Tags contains "hello"');
      expect(valueItem).toBeDefined();
      const aux = valueItem!.auxiliaryData as PowerSearchAuxData;
      expect(aux.filterValue).toEqual({type: 'string_list', value: ['hello']});
    });

    it('suggests matching enum values for "<field> <value>"', () => {
      const config: PowerSearchConfig = {
        name: 'Test',
        fields: [
          {
            key: 'genre',
            label: 'Genre',
            operators: [
              {
                key: 'is',
                label: 'is',
                value: {
                  type: 'enum',
                  values: [
                    {value: 'fiction', label: 'Fiction'},
                    {value: 'nonfiction', label: 'Non-Fiction'},
                    {value: 'science', label: 'Science'},
                  ],
                },
              },
              {
                key: 'is_not',
                label: 'is not',
                value: {
                  type: 'enum',
                  values: [
                    {value: 'fiction', label: 'Fiction'},
                    {value: 'nonfiction', label: 'Non-Fiction'},
                    {value: 'science', label: 'Science'},
                  ],
                },
              },
            ],
          },
        ],
      };
      const source = createSource(config);
      const results = syncSearch(source, 'genre fiction');

      const valueItems = results.filter(
        r => r.label.startsWith('Genre ') && r.label.includes('Fiction'),
      );
      // "fiction" matches both "Fiction" and "Non-Fiction"
      expect(valueItems.map(r => r.label)).toEqual([
        'Genre is Fiction',
        'Genre is Non-Fiction',
        'Genre is not Fiction',
        'Genre is not Non-Fiction',
      ]);

      const isAux = valueItems[0].auxiliaryData as PowerSearchAuxData;
      expect(isAux.filterValue).toEqual({type: 'enum', value: 'fiction'});
    });

    it('suggests only matching operator for "<field> <operator> <value>" with enum', () => {
      const config: PowerSearchConfig = {
        name: 'Test',
        fields: [
          {
            key: 'genre',
            label: 'Genre',
            operators: [
              {
                key: 'is',
                label: 'is',
                value: {
                  type: 'enum',
                  values: [
                    {value: 'fiction', label: 'Fiction'},
                    {value: 'nonfiction', label: 'Non-Fiction'},
                  ],
                },
              },
              {
                key: 'is_not',
                label: 'is not',
                value: {
                  type: 'enum',
                  values: [
                    {value: 'fiction', label: 'Fiction'},
                    {value: 'nonfiction', label: 'Non-Fiction'},
                  ],
                },
              },
            ],
          },
        ],
      };
      const source = createSource(config);
      const results = syncSearch(source, 'genre is fiction');

      const valueItems = results.filter(r => r.label === 'Genre is Fiction');
      expect(valueItems).toHaveLength(1);
      // Should NOT include "is not" operator results
      const isNotItems = results.filter(r =>
        r.label.startsWith('Genre is not'),
      );
      expect(isNotItems).toHaveLength(0);
    });

    it('suggests multiple matching enum values for partial match', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'status o');

      // "o" matches "Open" and "Closed"
      const valueItems = results.filter(
        r => r.label.startsWith('Status is ') && r.label !== 'Status is',
      );
      expect(valueItems.map(r => r.label)).toEqual([
        'Status is Open',
        'Status is Closed',
      ]);
    });

    it('does not suggest enum values when no labels match', () => {
      const source = createSource(baseConfig);
      const results = syncSearch(source, 'status xyz');

      const valueItems = results.filter(
        r => r.label.startsWith('Status is ') && r.label !== 'Status is',
      );
      expect(valueItems).toHaveLength(0);
    });

    it('uses enum_list filter value for enum_list operators', () => {
      const config: PowerSearchConfig = {
        name: 'Test',
        fields: [
          {
            key: 'tags',
            label: 'Tags',
            operators: [
              {
                key: 'includes',
                label: 'includes',
                value: {
                  type: 'enum_list',
                  values: [
                    {value: 'bug', label: 'Bug'},
                    {value: 'feature', label: 'Feature'},
                  ],
                },
              },
            ],
          },
        ],
      };
      const source = createSource(config);
      const results = syncSearch(source, 'tags bug');

      const valueItem = results.find(r => r.label === 'Tags includes Bug');
      expect(valueItem).toBeDefined();
      const aux = valueItem!.auxiliaryData as PowerSearchAuxData;
      expect(aux.filterValue).toEqual({type: 'enum_list', value: ['bug']});
    });

    it('extracts the value after leading whitespace for operator and shorthand queries', () => {
      const source = createSource(baseConfig);

      for (const query of [
        '  Title contains hello world',
        '\tTitle contains hello world',
        '\nTitle contains hello world',
      ]) {
        const result = syncSearch(source, query).find(
          item => item.id === 'title:contains:value:hello world',
        );
        expect(result).toBeDefined();
        expect(
          (result!.auxiliaryData as PowerSearchAuxData).filterValue,
        ).toEqual({
          type: 'string',
          value: 'hello world',
        });
      }

      const shorthand = syncSearch(source, '  Title hello').find(
        item => item.id === 'title:contains:value:hello',
      );
      expect(shorthand).toBeDefined();
      expect(
        (shorthand!.auxiliaryData as PowerSearchAuxData).filterValue,
      ).toEqual({type: 'string', value: 'hello'});

      const enumMatch = syncSearch(source, '  Status Open').find(
        item => item.id === 'status:is:value:Open',
      );
      expect(enumMatch).toBeDefined();
      expect(
        (enumMatch!.auxiliaryData as PowerSearchAuxData).filterValue,
      ).toEqual({type: 'enum', value: 'open'});
    });

    it('preserves trailing whitespace in extracted string values', () => {
      const source = createSource(baseConfig);
      const result = syncSearch(source, '  Title contains hello   ').find(
        item => item.id === 'title:contains:value:hello   ',
      );
      expect(result).toBeDefined();
      expect((result!.auxiliaryData as PowerSearchAuxData).filterValue).toEqual(
        {type: 'string', value: 'hello   '},
      );
    });

    it('handles labels whose lowercase form changes length', () => {
      const unicodeConfig: PowerSearchConfig = {
        name: 'UnicodeSearch',
        fields: [
          {
            key: 'tr_item',
            label: '\u0130tem',
            defaultOperator: 'is',
            operators: [{key: 'is', label: 'is', value: {type: 'string'}}],
          },
        ],
      };
      const source = createSource(unicodeConfig);

      const withOp = syncSearch(source, '\u0130tem is foo').find(
        item => item.id === 'tr_item:is:value:foo',
      );
      expect(withOp).toBeDefined();
      expect((withOp!.auxiliaryData as PowerSearchAuxData).filterValue).toEqual(
        {type: 'string', value: 'foo'},
      );

      const withoutOp = syncSearch(source, '\u0130tem foo').find(
        item => item.id === 'tr_item:is:value:foo',
      );
      expect(withoutOp).toBeDefined();
      expect(
        (withoutOp!.auxiliaryData as PowerSearchAuxData).filterValue,
      ).toEqual({type: 'string', value: 'foo'});
    });

    it('matches Greek labels ending in capital sigma like full-string lowercasing', () => {
      const greekConfig: PowerSearchConfig = {
        name: 'GreekSearch',
        fields: [
          {
            key: 'greek_type',
            label: '\u03a4\u03a5\u03a0\u039f\u03a3',
            defaultOperator: 'contains',
            operators: [
              {key: 'contains', label: 'contains', value: {type: 'string'}},
            ],
          },
        ],
      };
      const source = createSource(greekConfig);

      for (const query of [
        '\u03a4\u03a5\u03a0\u039f\u03a3 contains foo',
        '\u03a4\u03a5\u03a0\u039f\u03a3 foo',
        '\u03c4\u03c5\u03c0\u03bf\u03c2 contains foo',
      ]) {
        const result = syncSearch(source, query).find(
          item => item.id === 'greek_type:contains:value:foo',
        );
        expect(result).toBeDefined();
        expect(
          (result!.auxiliaryData as PowerSearchAuxData).filterValue,
        ).toEqual({type: 'string', value: 'foo'});
      }
    });
  });
});

describe('typed-result cap', () => {
  const manyFields: PowerSearchConfig = {
    name: 'many',
    fields: Array.from({length: 25}, (_, i) => ({
      key: `field_${i}`,
      label: `Zebra ${String(i).padStart(2, '0')}`,
      operators: [{key: 'is', label: 'is', value: {type: 'string'} as const}],
    })),
  };

  it('caps results for a typed query', () => {
    const source = createSource(manyFields, 10);
    expect(source.search('zebra')).toHaveLength(10);
  });

  it('never caps the field list for an empty query', () => {
    const source = createSource(manyFields, 10);
    expect(syncBootstrap(source)).toHaveLength(25);
    expect(source.search('')).toHaveLength(25);
  });
});

// =============================================================================
// Value-only matches (component:PowerSearch FR27–FR29)
// =============================================================================

describe('value-only matches', () => {
  // The module loads on first intent; most cases start after that.
  beforeAll(async () => {
    await loadValueOnlyMatches();
  });

  function createValueOnlySource(
    config: PowerSearchConfig,
    maxTypedResults: number = Number.POSITIVE_INFINITY,
    maxSourceItems = 10,
  ) {
    const {result} = renderHook(() => {
      const internal = useInternalConfig(config);
      return usePowerSearchSource(internal, maxTypedResults, {maxSourceItems});
    });
    return result.current;
  }
  const labels = (items: ReadonlyArray<PowerSearchItem>) =>
    items.map(item => item.label);
  const aux = (item: PowerSearchItem | undefined) =>
    item?.auxiliaryData as PowerSearchAuxData;
  // The value-only rows of a list, by the id prefix the source gives them.
  const valueOnly = (items: ReadonlyArray<PowerSearchItem>) =>
    labels(items.filter(item => item.id.startsWith('__value_only__')));

  /** A source whose answers the test releases, query by query. */
  function deferredSource(name: string) {
    const calls: {
      query: string;
      resolve: (items: SearchableItem[]) => void;
      reject: () => void;
    }[] = [];
    const cancel = vi.fn();
    const search = vi.fn(
      async (query: string) =>
        new Promise<SearchableItem[]>((resolve, reject) => {
          calls.push({query, resolve, reject: () => reject(new Error(name))});
        }),
    );
    const source: SearchSource = {search, bootstrap: () => [], cancel};
    return {source, search, cancel, calls};
  }

  const genreValues = [
    {value: 'scifi', label: 'Science Fiction'},
    {value: 'fiction', label: 'Fiction'},
    {value: 'nonfiction', label: 'Nonfiction'},
    {value: 'fictional', label: 'Fictional Worlds'},
    {value: 'poetry', label: 'Poetry'},
  ];

  const booksConfig: PowerSearchConfig = {
    name: 'books',
    fields: [
      {
        key: 'title',
        label: 'Title',
        operators: [
          {
            key: 'contains',
            label: 'contains',
            value: {type: 'string'},
            isValueOnlyMatchAllowed: true,
          },
        ],
      },
      {
        key: 'genre',
        label: 'Genre',
        operators: [
          {
            key: 'is',
            label: 'is',
            value: {type: 'enum', values: genreValues},
            isValueOnlyMatchAllowed: true,
          },
          {
            key: 'is_not',
            label: 'is not',
            value: {type: 'enum', values: genreValues},
          },
        ],
      },
      {
        key: 'tags',
        label: 'Tags',
        operators: [
          {
            key: 'any',
            label: 'has any of',
            value: {
              type: 'enum_list',
              values: [
                {value: 'cafe', label: 'Café'},
                {value: 'lodz', label: 'Łódź trip'},
                {value: 'istanbul', label: 'İstanbul'},
              ],
            },
            isValueOnlyMatchAllowed: true,
          },
        ],
      },
    ],
  };

  describe('before the module loads', () => {
    // A fresh module registry gives each case a value-only module that has
    // not loaded yet.
    let fresh: {
      usePowerSearchSource: typeof usePowerSearchSource;
      getLoadedValueOnlyMatches: () => object | null;
    };
    beforeEach(async () => {
      vi.resetModules();
      const [hook, loader] = await Promise.all([
        import('./usePowerSearchSource'),
        import('./valueOnlyMatchLoader'),
      ]);
      fresh = {
        usePowerSearchSource: hook.usePowerSearchSource,
        getLoadedValueOnlyMatches: loader.getLoadedValueOnlyMatches,
      };
    });
    function createValueOnlySource(config: PowerSearchConfig) {
      const {result} = renderHook(() =>
        fresh.usePowerSearchSource(
          useInternalConfig(config),
          Number.POSITIVE_INFINITY,
          {maxSourceItems: 10},
        ),
      );
      return result.current;
    }
    const getLoadedValueOnlyMatches = () => fresh.getLoadedValueOnlyMatches();

    it('loads nothing for a config that opts no operator in', () => {
      const source = createValueOnlySource(baseConfig);
      void source.bootstrap();
      expect(labels(syncSearch(source, 'title'))).toContain('Title');
      expect(getLoadedValueOnlyMatches()).toBeNull();
    });

    it("starts no load from the sheet's bootstrap, which the sheet reads during render", () => {
      const {result} = renderHook(() =>
        fresh.usePowerSearchSource(
          useInternalConfig(booksConfig),
          Number.POSITIVE_INFINITY,
          {maxSourceItems: 10, presentation: 'sheet'},
        ),
      );
      void result.current.bootstrap();
      expect(getLoadedValueOnlyMatches()).toBeNull();
    });

    it('starts the load on focus, the bootstrap', async () => {
      const source = createValueOnlySource(booksConfig);
      void source.bootstrap();
      await vi.waitFor(() =>
        expect(getLoadedValueOnlyMatches()).not.toBeNull(),
      );
    });

    it('lists the other rows at once and the value-only matches once the module lands', async () => {
      const source = createValueOnlySource({
        ...booksConfig,
        contentSearchFieldKey: 'title',
      });
      const update = vi.fn();
      const pending = source.search('fiction', {update});
      expect(pending).toBeInstanceOf(Promise);
      expect(labels(update.mock.lastCall![0])).toEqual(['"fiction"']);
      expect(labels(await pending)).toEqual([
        '"fiction"',
        'Genre is Fiction',
        'Genre is Fictional Worlds',
        'Genre is Science Fiction',
      ]);
    });

    it('drops a query superseded while the module loads', async () => {
      const source = createValueOnlySource(booksConfig);
      const first = source.search('fic', {update: vi.fn()});
      source.cancel?.();
      await expect(first).rejects.toThrow();
    });
  });

  it('lists nothing more for an operator that does not opt in', () => {
    const source = createValueOnlySource(baseConfig);
    expect(valueOnly(syncSearch(source, 'open'))).toEqual([]);
  });

  it('lists a free-text row and enum rows by word start, whole label first, after the other rows', () => {
    const source = createValueOnlySource(booksConfig);
    const items = syncSearch(source, 'fiction');
    expect(labels(items)).toEqual([
      'Title contains "fiction"',
      'Genre is Fiction',
      'Genre is Fictional Worlds',
      'Genre is Science Fiction',
    ]);
    expect(aux(items[0])).toMatchObject({
      fieldKey: 'title',
      operatorKey: 'contains',
      filterValue: {type: 'string', value: 'fiction'},
    });
    expect(aux(items[1]).filterValue).toEqual({type: 'enum', value: 'fiction'});
    // "Nonfiction" matches mid-word only, and "is not" does not opt in.
    expect(labels(items).join()).not.toMatch(/Nonfiction|is not/);
  });

  it('keeps the field and field-and-operator rows first', () => {
    const source = createValueOnlySource(booksConfig);
    expect(labels(syncSearch(source, 'ge')).slice(0, 2)).toEqual([
      'Genre',
      'Genre is',
    ]);
  });

  it('folds case, accents, stroked letters and Turkish İ when matching', () => {
    const source = createValueOnlySource(booksConfig);
    expect(labels(syncSearch(source, 'CAFE'))).toContain(
      'Tags has any of Café',
    );
    expect(labels(syncSearch(source, 'lodz'))).toContain(
      'Tags has any of Łódź trip',
    );
    expect(labels(syncSearch(source, 'istan'))).toContain(
      'Tags has any of İstanbul',
    );
    const trip = syncSearch(source, 'trip').find(item =>
      item.label.endsWith('trip'),
    );
    expect(aux(trip).filterValue).toEqual({type: 'enum_list', value: ['lodz']});
  });

  it('answers no label-led query, in any case', () => {
    const source = createValueOnlySource(booksConfig);
    for (const query of ['genre', 'Genre fic', 'GENRE fiction', 'title x']) {
      expect(valueOnly(syncSearch(source, query))).toEqual([]);
    }
  });

  it('needs two characters, or the field typeaheadMinQueryLength', () => {
    const source = createValueOnlySource(booksConfig);
    expect(valueOnly(syncSearch(source, 'f'))).toEqual([]);
    const strict = createValueOnlySource({
      ...booksConfig,
      fields: booksConfig.fields.map(f =>
        f.key === 'genre' ? {...f, typeaheadMinQueryLength: 4} : f,
      ),
    });
    expect(valueOnly(syncSearch(strict, 'fic'))).toEqual([
      'Title contains "fic"',
    ]);
    expect(labels(syncSearch(strict, 'fict'))).toContain('Genre is Fiction');
    const loose = createValueOnlySource({
      ...booksConfig,
      fields: booksConfig.fields.map(f =>
        f.key === 'genre' ? {...f, typeaheadMinQueryLength: 1} : f,
      ),
    });
    expect(valueOnly(syncSearch(loose, 'p'))).toEqual(['Genre is Poetry']);
  });

  it('adds nothing, and asks no source, under a field with isValueMatchAllowed false', async () => {
    const people = deferredSource('people');
    const source = createValueOnlySource({
      name: 'off',
      fields: [
        {
          key: 'owner',
          label: 'Owner',
          isValueMatchAllowed: false,
          operators: [
            {
              key: 'is',
              label: 'is',
              value: {type: 'entity_list', searchSource: people.source},
              isValueOnlyMatchAllowed: true,
            },
          ],
        },
      ],
    });
    expect(syncSearch(source, 'jane')).toEqual([]);
    await new Promise(resolve => setTimeout(resolve, 200));
    expect(people.search).not.toHaveBeenCalled();
  });

  it("shows at most three rows per field, then a More row that opens the first hidden row's operator on the text", () => {
    const source = createValueOnlySource({
      name: 'many',
      fields: [
        {
          key: 'genre',
          label: 'Genre',
          operators: [
            {
              key: 'is',
              label: 'is',
              value: {
                type: 'enum',
                values: ['Alpha', 'Alps', 'Altai', 'Alto'].map(label => ({
                  value: label.toLowerCase(),
                  label,
                })),
              },
              isValueOnlyMatchAllowed: true,
            },
          ],
        },
      ],
    });
    const items = syncSearch(source, ' al ');
    expect(labels(items)).toEqual([
      'Genre is Alpha',
      'Genre is Alps',
      'Genre is Altai',
      "More Genre matching 'al'",
    ]);
    expect(aux(items[3])).toEqual({
      fieldKey: 'genre',
      operatorKey: 'is',
      openingQuery: 'al',
    });
    expect(aux(items[3]).filterValue).toBeUndefined();
  });

  it('does not count value-only rows toward maxSearchResults', () => {
    const source = createValueOnlySource(
      {
        ...booksConfig,
        fields: [
          ...booksConfig.fields,
          {
            key: 'format',
            label: 'Format',
            operators: [
              {
                key: 'is',
                label: 'is',
                value: {type: 'enum', values: [{value: 'film', label: 'Film'}]},
                isValueOnlyMatchAllowed: true,
              },
            ],
          },
        ],
      },
      2,
    );
    // Three fields contribute; the cap of two bounds none of their rows.
    expect(valueOnly(syncSearch(source, 'fi'))).toEqual([
      'Title contains "fi"',
      'Genre is Fiction',
      'Genre is Fictional Worlds',
      'Genre is Science Fiction',
      'Format is Film',
    ]);
  });

  it('gives a string search-source operator only source rows, even with isArbitraryStringAllowed', async () => {
    const source = createValueOnlySource({
      name: 'reviewer',
      fields: [
        {
          key: 'reviewer',
          label: 'Reviewer',
          operators: [
            {
              key: 'is',
              label: 'is',
              value: {
                type: 'string',
                searchSource: {search: () => [], bootstrap: () => []},
                isArbitraryStringAllowed: true,
              },
              isValueOnlyMatchAllowed: true,
            },
          ],
        },
      ],
    });
    const update = vi.fn();
    const pending = source.search('al', {update});
    expect(pending).toBeInstanceOf(Promise);
    expect(update.mock.lastCall![0]).toEqual([]);
    source.cancel?.();
    await expect(pending).rejects.toThrow();
  });

  it('keeps the content-search row first and drops the content field default operator', () => {
    const source = createValueOnlySource({
      ...booksConfig,
      contentSearchFieldKey: 'title',
    });
    const items = syncSearch(source, 'fiction');
    expect(labels(items)[0]).toBe('"fiction"');
    expect(labels(items)).not.toContain('Title contains "fiction"');
    expect(labels(items)).toContain('Genre is Fiction');
  });

  describe('search sources', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    function peopleConfig(
      people: SearchSource,
      reviewers: SearchSource = people,
    ): PowerSearchConfig {
      return {
        name: 'people',
        fields: [
          {
            key: 'genre',
            label: 'Genre',
            operators: [
              {
                key: 'is',
                label: 'is',
                value: {type: 'enum', values: genreValues},
                isValueOnlyMatchAllowed: true,
              },
            ],
          },
          {
            key: 'owner',
            label: 'Owner',
            operators: [
              {
                key: 'is',
                label: 'is',
                value: {type: 'entity_list', searchSource: people},
                isValueOnlyMatchAllowed: true,
              },
            ],
          },
          {
            key: 'reviewer',
            label: 'Reviewer',
            operators: [
              {
                key: 'is',
                label: 'is',
                value: {type: 'string', searchSource: reviewers},
                isValueOnlyMatchAllowed: true,
              },
              {
                key: 'any',
                label: 'is any of',
                value: {
                  type: 'string_list',
                  searchSource: reviewers,
                  isArbitraryStringAllowed: true,
                },
                isValueOnlyMatchAllowed: true,
              },
            ],
          },
        ],
      };
    }

    it('shows the rows that need no source at once and asks each source once after 150 ms', async () => {
      const people = deferredSource('people');
      const source = createValueOnlySource(peopleConfig(people.source));
      const update = vi.fn();
      const pending = source.search('fic', {update});
      expect(pending).toBeInstanceOf(Promise);
      expect(labels(update.mock.lastCall![0])).toEqual([
        'Genre is Fiction',
        'Genre is Fictional Worlds',
        'Genre is Science Fiction',
      ]);
      vi.advanceTimersByTime(149);
      expect(people.search).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      // One source shared by three operators is asked once.
      expect(people.search).toHaveBeenCalledTimes(1);
      expect(people.search).toHaveBeenCalledWith('fic');
      people.calls[0].resolve([
        {id: 'u1', label: 'Fico Diaz', auxiliaryData: {photo: 'f.png'}},
      ]);
      const items = await pending;
      expect(labels(items)).toEqual([
        'Genre is Fiction',
        'Genre is Fictional Worlds',
        'Genre is Science Fiction',
        'Owner is Fico Diaz',
        'Reviewer is Fico Diaz',
        'Reviewer is any of "fic"',
        'Reviewer is any of Fico Diaz',
      ]);
      expect(aux(items[3]).filterValue).toEqual({
        type: 'entity_list',
        value: [{id: 'u1', label: 'Fico Diaz', photo: 'f.png'}],
      });
      expect(aux(items[4]).filterValue).toEqual({
        type: 'string',
        value: 'Fico Diaz',
      });
      expect(aux(items[6]).filterValue).toEqual({
        type: 'string_list',
        value: ['Fico Diaz'],
      });
      expect(people.cancel).not.toHaveBeenCalled();
    });

    it('appends source fields in config order whatever order they answer in', async () => {
      const people = deferredSource('people');
      const reviewers = deferredSource('reviewers');
      const source = createValueOnlySource(
        peopleConfig(people.source, reviewers.source),
      );
      const update = vi.fn();
      const pending = source.search('al', {update});
      vi.advanceTimersByTime(150);
      reviewers.calls[0].resolve([{id: 'r1', label: 'Al Reviewer'}]);
      await vi.advanceTimersByTimeAsync(0);
      // Owner's source has not answered, so Reviewer waits behind it.
      expect(update).toHaveBeenCalledTimes(1);
      people.calls[0].resolve([{id: 'u1', label: 'Alma Owner'}]);
      expect(labels(await pending)).toEqual([
        'Owner is Alma Owner',
        'Reviewer is Al Reviewer',
        'Reviewer is any of "al"',
        'Reviewer is any of Al Reviewer',
      ]);
    });

    it("lists a rejecting source field's other rows alone", async () => {
      const people = deferredSource('people');
      const source = createValueOnlySource(peopleConfig(people.source));
      const pending = source.search('al', {update: vi.fn()});
      vi.advanceTimersByTime(150);
      people.calls[0].reject();
      expect(labels(await pending)).toEqual(['Reviewer is any of "al"']);
    });

    it('drops a superseded query: no source call before the hold, a working source cancelled', async () => {
      const people = deferredSource('people');
      const source = createValueOnlySource(peopleConfig(people.source));
      const first = source.search('ja', {update: vi.fn()});
      vi.advanceTimersByTime(100);
      source.cancel?.();
      await expect(first).rejects.toThrow();
      vi.advanceTimersByTime(200);
      expect(people.search).not.toHaveBeenCalled();

      const second = source.search('jan', {update: vi.fn()});
      vi.advanceTimersByTime(150);
      expect(people.search).toHaveBeenCalledTimes(1);
      source.cancel?.();
      expect(people.cancel).toHaveBeenCalledTimes(1);
      await expect(second).rejects.toThrow();
      people.calls[0].resolve([{id: 'u1', label: 'Jane'}]);
    });

    it("bounds each operator's source rows by maxOperatorMenuItems", async () => {
      const people = deferredSource('people');
      const source = createValueOnlySource(
        {
          name: 'bound',
          fields: [
            {
              key: 'owner',
              label: 'Owner',
              operators: [
                {
                  key: 'is',
                  label: 'is',
                  value: {type: 'entity_list', searchSource: people.source},
                  isValueOnlyMatchAllowed: true,
                },
              ],
            },
          ],
        },
        Number.POSITIVE_INFINITY,
        2,
      );
      const pending = source.search('a', {update: vi.fn()});
      expect(Array.isArray(pending)).toBe(true);
      const typed = source.search('an', {update: vi.fn()});
      vi.advanceTimersByTime(150);
      people.calls[0].resolve([
        {id: '1', label: 'Ann'},
        {id: '2', label: 'Andy'},
        {id: '3', label: 'Anya'},
      ]);
      expect(labels(await typed)).toEqual(['Owner is Ann', 'Owner is Andy']);
    });
  });
});
