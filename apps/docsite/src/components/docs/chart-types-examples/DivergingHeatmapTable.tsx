// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useId} from 'react';
import * as stylex from '@stylexjs/stylex';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';
import {colorVars, spacingVars} from '@astryxdesign/core/theme/tokens.stylex';

const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
const teams = [
  {team: 'Design', change: [1, 0, -2, 3]},
  {team: 'Engineering', change: [5, 3, -1, 6]},
  {team: 'Research', change: [null, 2, 4, 1]},
  {team: 'Sales', change: [-3, -6, -2, 1]},
  {team: 'Support', change: [-1, -4, 0, 2]},
];

// Cold / Warm stops: blue for fewer people, neutral for no change, red for more.
// Each stop sets its own text color, so the value stays readable in both modes.
const styles = stylex.create({
  largeDrop: {
    backgroundColor: dataVars['--color-data-blue-4'],
    color: colorVars['--color-on-dark'],
  },
  drop: {
    backgroundColor: dataVars['--color-data-blue-2'],
    color: colorVars['--color-on-light'],
  },
  noChange: {
    backgroundColor: dataVars['--color-data-gray-1'],
    color: colorVars['--color-on-light'],
  },
  gain: {
    backgroundColor: dataVars['--color-data-red-2'],
    color: colorVars['--color-on-light'],
  },
  largeGain: {
    backgroundColor: dataVars['--color-data-red-4'],
    color: colorVars['--color-on-dark'],
  },
  quarter: {inlineSize: '18%', textAlign: 'center'},
  value: {textAlign: 'center'},
  legend: {alignSelf: 'start'},
  step: {inlineSize: '5rem'},
  swatch: {blockSize: spacingVars['--spacing-3'], alignSelf: 'stretch'},
});

type Step = 'largeDrop' | 'drop' | 'noChange' | 'gain' | 'largeGain';

const legend: Array<{step: Step; range: string}> = [
  {step: 'largeDrop', range: '−4 or less'},
  {step: 'drop', range: '−3 to −1'},
  {step: 'noChange', range: '0'},
  {step: 'gain', range: '+1 to +3'},
  {step: 'largeGain', range: '+4 or more'},
];

function stepOf(change: number): Step {
  if (change <= -4) {
    return 'largeDrop';
  }
  if (change < 0) {
    return 'drop';
  }
  if (change === 0) {
    return 'noChange';
  }
  return change < 4 ? 'gain' : 'largeGain';
}

// Each signed value keeps its sign before the number in right-to-left layouts too.
function formatChange(change: number) {
  if (change === 0) {
    return '0';
  }
  return change > 0 ? `+${change}` : `−${-change}`;
}

export default function DivergingHeatmapTable() {
  const titleId = useId();
  const subtitleId = useId();
  return (
    <VStack gap={3}>
      <div>
        <Text id={titleId} type="body" weight="semibold" display="block">
          Headcount change by team
        </Text>
        <Text id={subtitleId} type="supporting" display="block">
          People who joined minus people who left, each quarter
        </Text>
      </div>
      <Table aria-labelledby={titleId} aria-describedby={subtitleId}>
        <TableHeader>
          <TableRow>
            <TableHeaderCell scope="col">Team</TableHeaderCell>
            {quarters.map(quarter => (
              <TableHeaderCell
                key={quarter}
                scope="col"
                xstyle={styles.quarter}>
                {quarter}
              </TableHeaderCell>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {teams.map(({team, change}) => (
            <TableRow key={team}>
              <TableHeaderCell scope="row">{team}</TableHeaderCell>
              {change.map((value, index) =>
                value == null ? (
                  <TableCell key={quarters[index]} xstyle={styles.value}>
                    <Text type="supporting">No data</Text>
                  </TableCell>
                ) : (
                  <TableCell
                    key={quarters[index]}
                    xstyle={[styles.value, styles[stepOf(value)]]}>
                    <bdi dir="ltr">{formatChange(value)}</bdi>
                  </TableCell>
                ),
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <VStack gap={1} xstyle={styles.legend}>
        <Text type="supporting" weight="semibold">
          Change in people
        </Text>
        <HStack justify="between" gap={4}>
          <Text type="supporting">Large drop</Text>
          <Text type="supporting">Large gain</Text>
        </HStack>
        <HStack gap={0.5}>
          {legend.map(({step, range}) => (
            <VStack key={step} gap={1} align="center" xstyle={styles.step}>
              <div
                aria-hidden="true"
                {...stylex.props(styles.swatch, styles[step])}
              />
              <Text type="supporting">
                <bdi>{range}</bdi>
              </Text>
            </VStack>
          ))}
        </HStack>
      </VStack>
    </VStack>
  );
}
