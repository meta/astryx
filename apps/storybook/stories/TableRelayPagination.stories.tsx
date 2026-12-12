// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useCallback, useMemo, useRef, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Table, type TableColumn} from '@astryxdesign/core/Table';
import {Text} from '@astryxdesign/core/Text';
import {useTableRelayPagination} from '@astryxdesign/lab';

const meta: Meta = {
  title: 'Lab/Hooks/useTableRelayPagination',
};

export default meta;

interface Person extends Record<string, unknown> {
  id: string;
  name: string;
  team: string;
}

type Edge = {node: Person | null};

const TEAMS = ['All', 'Design', 'Engineering', 'Research'];
const PAGE_SIZE = 10;

// Every seventh edge has a null node, as a connection may when an item is
// deleted or hidden from the viewer.
const allEdges: Edge[] = Array.from({length: 64}, (_, index) => ({
  node:
    index % 7 === 6
      ? null
      : {
          id: `person-${index + 1}`,
          name: `Person ${String(index + 1).padStart(2, '0')}`,
          team: TEAMS[1 + (index % 3)],
        },
}));

function edgesFor(team: string): Edge[] {
  return team === 'All'
    ? allEdges
    : allEdges.filter(edge => edge.node == null || edge.node.team === team);
}

const columns: TableColumn<Person>[] = [
  {key: 'name', header: 'Name'},
  {key: 'team', header: 'Team'},
];

/**
 * A mock client that behaves like Relay's usePaginationFragment: loadNext
 * appends edges after 700 ms and sets isLoadingNext meanwhile, and a refetch
 * replaces the connection and drops the loadNext call in flight, which then
 * never settles. With failNext on, the next loadNext rejects.
 */
function useMockPaginationFragment() {
  const [state, setState] = useState({team: 'All', count: PAGE_SIZE});
  const [isLoadingNext, setIsLoadingNext] = useState(false);
  const [isRefetching, setIsRefetching] = useState(false);
  const [failNext, setFailNextState] = useState(false);
  const failNextRef = useRef(false);
  const generationRef = useRef(0);

  const setFailNext = useCallback((value: boolean) => {
    failNextRef.current = value;
    setFailNextState(value);
  }, []);

  const connection = useMemo(() => {
    const edges = edgesFor(state.team);
    return {
      edges: edges.slice(0, state.count),
      pageInfo: {hasNextPage: state.count < edges.length},
    };
  }, [state]);

  const loadNext = useCallback(
    (count: number) =>
      new Promise<void>((resolve, reject) => {
        const generation = generationRef.current;
        setIsLoadingNext(true);
        setTimeout(() => {
          if (generation !== generationRef.current) {
            return;
          }
          setIsLoadingNext(false);
          if (failNextRef.current) {
            setFailNext(false);
            reject(new Error('The request failed'));
            return;
          }
          setState(previous => ({...previous, count: previous.count + count}));
          resolve();
        }, 700);
      }),
    [setFailNext],
  );

  const refetch = (team: string) => {
    generationRef.current += 1;
    setIsLoadingNext(false);
    setIsRefetching(true);
    setTimeout(() => {
      setState({team, count: PAGE_SIZE});
      setIsRefetching(false);
    }, 600);
  };

  return {
    connection,
    team: state.team,
    loadNext,
    isLoadingNext,
    isRefetching,
    refetch,
    failNext,
    setFailNext,
  };
}

/**
 * Go to a later page to call loadNext; while isLoadingNext is true, the shown
 * page stays in place, dimmed, and the controls show a spinner. Refetch with
 * another team while a page loads to see the hook ask again after the client
 * drops the call. Null nodes are skipped.
 */
export const Default: StoryObj = {
  render: function RelayPaginationStory() {
    const client = useMockPaginationFragment();
    const people = useTableRelayPagination<Person>({
      connection: client.connection,
      loadNext: client.loadNext,
      isLoadingNext: client.isLoadingNext,
      resetKey: client.team,
      pageSize: PAGE_SIZE,
      formatLoadingLabel: page => `Loading page ${page}`,
    });
    const nextTeam = TEAMS[(TEAMS.indexOf(client.team) + 1) % TEAMS.length];
    const nullNodes = client.connection.edges.filter(
      edge => edge.node == null,
    ).length;

    return (
      <VStack gap={3} width={560}>
        <HStack gap={4} vAlign="center">
          <Button
            label={`Refetch with team: ${nextTeam}`}
            isLoading={client.isRefetching}
            onClick={() => client.refetch(nextTeam)}
          />
          <Switch
            label="Fail the next loadNext"
            value={client.failNext}
            onChange={client.setFailNext}
          />
        </HStack>
        {people.error != null && (
          <Banner
            role="alert"
            status="error"
            title="More people did not load"
            endContent={
              <Button label="Try again" size="sm" onClick={people.retry} />
            }
          />
        )}
        <Table
          data={people.data}
          columns={columns}
          idKey="id"
          plugins={{pagination: people.plugin}}
        />
        <Text type="supporting">
          {`Team: ${client.team}. ${client.connection.edges.length} edges loaded, ${nullNodes} with a null node. Page ${people.page}${client.isLoadingNext ? ', loading' : ''}.`}
        </Text>
      </VStack>
    );
  },
};
