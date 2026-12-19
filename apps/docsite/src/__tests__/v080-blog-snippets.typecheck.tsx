// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useRef, useState, type ReactNode} from 'react';
import {GripVertical} from 'lucide-react';
import {createReorderable} from '@astryxdesign/core';
import {Button} from '@astryxdesign/core/Button';
import type {ISODateString} from '@astryxdesign/core/Calendar';
import {
  CodeBlock,
  createCodeLanguage,
  type CodeLanguageTokenize,
} from '@astryxdesign/core/CodeBlock';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {DateInput} from '@astryxdesign/core/DateInput';
import {FormLayout} from '@astryxdesign/core/FormLayout';
import {
  useAnimatedLayout,
  hasInteractiveAncestor,
} from '@astryxdesign/core/hooks';
import {HoverCard} from '@astryxdesign/core/HoverCard';
import type {IconRegistry} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {Markdown} from '@astryxdesign/core/Markdown';
import {Popover} from '@astryxdesign/core/Popover';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {
  Table,
  useTableInfiniteScroll,
  useTableRowsVirtualization,
  type TableColumn,
} from '@astryxdesign/core/Table';
import {Tab, TabList} from '@astryxdesign/core/TabList';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {defineTheme} from '@astryxdesign/core/theme';

function archive(itemKey: string | number | undefined) {
  void itemKey;
}

const mail = createSwipe({
  trailing: [
    {
      id: 'archive',
      label: 'Archive',
      onActivate: ({itemKey}) => archive(itemKey),
    },
  ],
});

export function SwipeRow({message}: {message: {id: string}}) {
  return <ListItem label="Inbox" itemKey={message.id} swipe={mail} />;
}

function ShippingDetails() {
  return null;
}
function OrderTotals() {
  return null;
}

export function AnimatedLayout() {
  const containerRef = useRef<HTMLDivElement>(null);
  const animatedLayout = useAnimatedLayout({containerRef});

  return (
    <div ref={containerRef}>
      <Collapsible trigger="Shipping details" animatedLayout={animatedLayout}>
        <ShippingDetails />
      </Collapsible>
      <OrderTotals />
    </div>
  );
}

function moveTask(key: string | number, to: number) {
  void key;
  void to;
}

export function ReorderableTasks({
  tasks,
}: {
  tasks: ReadonlyArray<{id: string; title: string}>;
}) {
  const reorderable = createReorderable({
    onReorder: ({key, to}) => moveTask(key, to),
  });

  return (
    <List reorderable={reorderable}>
      {tasks.map(task => (
        <ListItem key={task.id} itemKey={task.id} label={task.title} />
      ))}
    </List>
  );
}

function FilterForm() {
  return null;
}

export function AdaptivePopover() {
  return (
    <Popover label="Filters" presentation="adaptive" content={<FilterForm />}>
      <Button label="Filters" variant="secondary" />
    </Popover>
  );
}

export function PersianStartDate() {
  const [start, setStart] = useState<ISODateString | undefined>();
  return (
    <DateInput
      label="Start date"
      calendar="persian"
      value={start}
      onChange={setStart}
    />
  );
}

export function EntryErrors() {
  const [checkIn, setCheckIn] = useState<ISODateString | undefined>();
  const [arrival, setArrival] = useState<ISOTimeString | undefined>();
  return (
    <FormLayout defaultEntryErrorBehavior="blur-or-enter">
      <DateInput label="Check-in" value={checkIn} onChange={setCheckIn} />
      <TimeInput label="Arrival time" value={arrival} onChange={setArrival} />
    </FormLayout>
  );
}

type Order = {id: string; customer: string; total: string};
const columns: Array<TableColumn<Order>> = [
  {key: 'customer', header: 'Customer'},
  {key: 'total', header: 'Total'},
];

export function WindowedOrders({
  orders,
  hasMore,
  isLoading,
  loadMoreOrders,
}: {
  orders: Order[];
  hasMore: boolean;
  isLoading: boolean;
  loadMoreOrders: () => Promise<void>;
}) {
  const virtualization = useTableRowsVirtualization({
    rowHeight: 56,
    initialViewportHeight: 480,
  });
  const infiniteScroll = useTableInfiniteScroll<Order>({
    hasMore,
    isLoading,
    onLoadMore: loadMoreOrders,
  });

  return (
    <Table
      data={orders}
      columns={columns}
      idKey="id"
      virtualization={virtualization}
      plugins={{infiniteScroll}}
    />
  );
}

export const copyIconTheme = defineTheme({
  name: 'brand',
  componentIcons: {
    'code-block-copy': ({copied}) => ({icon: copied ? 'checkDouble' : 'copy'}),
  },
});

export const brandTheme = defineTheme({
  name: 'brand',
  components: {
    card: {
      base: {
        '@dark': {boxShadow: 'none'},
      },
    },
  },
});

declare const zigTokens: CodeLanguageTokenize;

const zig = createCodeLanguage({
  name: 'zig',
  identifiers: ['zig'],
  fileExtensions: ['zig'],
  tokenize: zigTokens,
});

export function CodeLanguages({
  source,
  patch,
  readme,
}: {
  source: string;
  patch: string;
  readme: string;
}) {
  return (
    <>
      <CodeBlock language={zig} code={source} />
      <CodeBlock language="tsx" isDiff code={patch} />
      <Markdown codeLanguages={[zig]}>{readme}</Markdown>
    </>
  );
}

// The "after" side of each breaking-change migration in the post.

export function DueDate() {
  const [due, setDue] = useState<ISODateString | undefined>();
  return (
    <DateInput
      label="Due date"
      value={due}
      onChange={setDue}
      presentation="adaptive-bottom-sheet"
    />
  );
}

export function ProjectTabs() {
  const [tab, setTab] = useState('overview');
  return (
    <TabList
      value={tab}
      onChange={setTab}
      aria-label="Project"
      edge="bleed"
      hasDivider>
      <Tab value="overview" label="Overview" />
      <Tab value="activity" label="Activity" />
    </TabList>
  );
}

declare const brandIcons: Omit<IconRegistry, 'drag'>;

export const icons: IconRegistry = {
  ...brandIcons,
  drag: <GripVertical />,
};

export function EmailField() {
  const [email, setEmail] = useState('');
  return (
    <TextInput
      label="Email"
      value={email}
      onChange={setEmail}
      status={{type: 'error', message: 'Enter an email address'}}
      statusVariant="tooltip"
    />
  );
}

function OwnerCard(): ReactNode {
  return null;
}
function openRow() {}

export function RowWithHoverCard() {
  const cardRef = useRef<HTMLDivElement>(null);

  return (
    <div
      onClickCapture={event => {
        const target = event.target as Element;
        if (
          hasInteractiveAncestor(target, event.currentTarget) ||
          cardRef.current?.contains(target)
        ) {
          return;
        }
        openRow();
      }}>
      <HoverCard
        content={
          <div ref={cardRef}>
            <OwnerCard />
          </div>
        }>
        <Button label="Ada" variant="ghost" />
      </HoverCard>
    </div>
  );
}
