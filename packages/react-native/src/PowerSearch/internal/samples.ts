// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/PowerSearch/internal/samples.ts
 * @input None
 * @output Doc-site sample data (never exported): an issue-search config (core's playground config plus a priority field
 *   with two operators), a wider config of eight fields (Add filter's search field) and a few filters, one read-only
 * @position Used by the PowerSearch, PowerSearchToken and PowerSearchFilterEditor examples and tests only.
 */
import type {
  PowerSearchConfig,
  PowerSearchFilter,
} from '../PowerSearch.contract';

export const ISSUE_CONFIG: PowerSearchConfig = {
  name: 'IssueSearch',
  fields: [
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
    {
      key: 'title',
      label: 'Title',
      defaultOperator: 'contains',
      operators: [
        {key: 'contains', label: 'contains', value: {type: 'string'}},
      ],
    },
    {
      key: 'priority',
      label: 'Priority',
      defaultOperator: 'is',
      operators: [
        {
          key: 'is',
          label: 'is',
          value: {
            type: 'enum',
            values: [
              {value: 'high', label: 'High'},
              {value: 'medium', label: 'Medium'},
              {value: 'low', label: 'Low'},
            ],
          },
        },
        {
          key: 'is_not',
          label: 'is not',
          value: {
            type: 'enum',
            values: [
              {value: 'high', label: 'High'},
              {value: 'medium', label: 'Medium'},
              {value: 'low', label: 'Low'},
            ],
          },
        },
      ],
    },
  ],
};

export const STATUS_OPEN: PowerSearchFilter = {
  field: 'status',
  operator: 'is',
  value: {type: 'enum', value: 'open'},
};
export const TITLE_CRASH: PowerSearchFilter = {
  field: 'title',
  operator: 'contains',
  value: {type: 'string', value: 'crash on launch after the latest update'},
};
export const PRIORITY_NOT_LOW: PowerSearchFilter = {
  field: 'priority',
  operator: 'is_not',
  value: {type: 'enum', value: 'low'},
};

const TEXT_IS = [
  {key: 'contains', label: 'contains', value: {type: 'string' as const}},
];

/** Eight fields: core gives Add filter its "Search filters" field from eight. */
export const WIDE_CONFIG: PowerSearchConfig = {
  name: 'IssueSearchWide',
  fields: [
    ...ISSUE_CONFIG.fields,
    {
      key: 'team',
      label: 'Team',
      defaultOperator: 'contains',
      operators: TEXT_IS,
    },
    {
      key: 'assignee',
      label: 'Assignee',
      defaultOperator: 'contains',
      operators: TEXT_IS,
    },
    {
      key: 'label',
      label: 'Label',
      defaultOperator: 'contains',
      operators: TEXT_IS,
    },
    {
      key: 'milestone',
      label: 'Milestone',
      defaultOperator: 'contains',
      operators: TEXT_IS,
    },
    {
      key: 'reporter',
      label: 'Reporter',
      defaultOperator: 'contains',
      operators: TEXT_IS,
    },
  ],
};

/** A filter the page set and the person cannot remove: no remove control, a plain sheet row, kept by Clear all. */
export const LOCKED_TEAM: PowerSearchFilter = {
  field: 'team',
  operator: 'contains',
  value: {type: 'string', value: 'Platform'},
  isReadOnly: true,
};
