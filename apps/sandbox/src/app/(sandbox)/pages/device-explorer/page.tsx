// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @input The generated pairing table (`./__generated__/device-explorer.json`)
 *   and real Core components in the sandbox theme.
 * @output A sandbox page: pick or compose a device from its input and output
 *   facets and see how a few components resolve on it, with the reason, plus
 *   coverage over every device in the table.
 * @position Sandbox page — device explorer for the proposed contracts
 *   resolver. It shows proposed behavior, not Core's current behavior.
 */

import {useMemo, useState} from 'react';

import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Divider} from '@astryxdesign/core/Divider';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Item} from '@astryxdesign/core/Item';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Selector} from '@astryxdesign/core/Selector';
import {Slider} from '@astryxdesign/core/Slider';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/VStack';

import {
  CORE_TODAY,
  FACET_LABELS,
  FACET_ORDER,
  PRESETS,
  coverage,
  decodeTable,
  describeReach,
  splitWords,
  type ComponentResult,
  type FacetName,
  type Facets,
  type RawTable,
} from './deviceData';

const generated = import.meta.glob<RawTable>(
  './__generated__/device-explorer.json',
  {eager: true, import: 'default'},
);
const RAW: RawTable | null = Object.values(generated)[0] ?? null;

const SEGMENTED: FacetName[] = ['pointer', 'keys', 'buttons'];
const CUSTOM = 'custom';
const TOGGLES: FacetName[] = ['rotary', 'voice', 'scanning'];

export default function DeviceExplorerPage() {
  return (
    <VStack gap={6} padding={6} maxWidth={1120}>
      <VStack gap={2}>
        <Heading level={1}>Device explorer</Heading>
        <Text color="secondary">
          Pick a device, or describe one by what it can sense and show. Each
          component then resolves for it: what it pairs to, which inputs operate
          it, whether the floor holds, and why.
        </Text>
      </VStack>
      <Banner
        status="info"
        title="Proposed behavior, not Core today"
        description="Results come from the proposed contracts resolver. Core components do not adapt this way yet; each card says what Core does now."
      />
      {RAW ? (
        <Explorer raw={RAW} />
      ) : (
        <Banner
          status="warning"
          title="Device data is not generated"
          description="Install Rust and run pnpm -F @astryxdesign/sandbox generate."
        />
      )}
    </VStack>
  );
}

function Explorer({raw}: {raw: RawTable}) {
  const table = useMemo(() => decodeTable(raw), [raw]);
  const totals = useMemo(() => coverage(raw), [raw]);
  const [presetIndex, setPresetIndex] = useState(0);
  const [facets, setFacets] = useState<Facets>(PRESETS[0].facets);
  const result = table.resolve(facets);
  const matching = PRESETS.findIndex(p =>
    FACET_ORDER.every(name => p.facets[name] === facets[name]),
  );

  const choosePreset = (index: number) => {
    const next = (index + PRESETS.length) % PRESETS.length;
    setPresetIndex(next);
    setFacets(PRESETS[next].facets);
  };
  const setFacet = (name: FacetName, value: string) =>
    setFacets(current => ({...current, [name]: value}));

  return (
    <VStack gap={6}>
      <Card padding={4}>
        <VStack gap={4}>
          <HStack gap={2}>
            <Selector
              label="Device"
              value={matching >= 0 ? PRESETS[matching].id : CUSTOM}
              options={[
                ...PRESETS.map(p => ({value: p.id, label: p.name})),
                {value: CUSTOM, label: 'Custom: set the facets below'},
              ]}
              onChange={(id: string) => {
                const index = PRESETS.findIndex(p => p.id === id);
                if (index >= 0) {
                  choosePreset(index);
                }
              }}
            />
            <Button
              label="Previous device"
              isIconOnly
              icon={<Text>‹</Text>}
              onClick={() => choosePreset(presetIndex - 1)}
            />
            <Button
              label="Next device"
              isIconOnly
              icon={<Text>›</Text>}
              onClick={() => choosePreset(presetIndex + 1)}
            />
          </HStack>
          <Grid columns={{minWidth: 260, max: 3}} gap={4}>
            {SEGMENTED.map(name => (
              <VStack key={name} gap={1}>
                <Text type="label">{FACET_LABELS[name].label}</Text>
                <SegmentedControl
                  label={FACET_LABELS[name].label}
                  value={facets[name]}
                  onChange={(value: string) => setFacet(name, value)}
                  layout="fill"
                  size="sm">
                  {table.facets[name].map(value => (
                    <SegmentedControlItem
                      key={value}
                      value={value}
                      label={FACET_LABELS[name].values[value] ?? value}
                    />
                  ))}
                </SegmentedControl>
              </VStack>
            ))}
            {TOGGLES.map(name => (
              <VStack key={name} gap={1}>
                <Text type="label">{FACET_LABELS[name].label}</Text>
                <SegmentedControl
                  label={FACET_LABELS[name].label}
                  value={facets[name]}
                  onChange={(value: string) => setFacet(name, value)}
                  layout="fill"
                  size="sm">
                  {table.facets[name].map(value => (
                    <SegmentedControlItem
                      key={value}
                      value={value}
                      label={FACET_LABELS[name].values[value] ?? value}
                    />
                  ))}
                </SegmentedControl>
              </VStack>
            ))}
            <Selector
              label={FACET_LABELS.screen.label}
              value={facets.screen}
              options={table.facets.screen.map(value => ({
                value,
                label: FACET_LABELS.screen.values[value] ?? value,
              }))}
              onChange={value => value && setFacet('screen', value)}
            />
          </Grid>
        </VStack>
      </Card>

      {result ? (
        <>
          <DeviceSummary
            floorOk={result.floorOk}
            screenReach={result.screenReach}
            needs={result.needs}
            notes={result.notes}
          />
          <Grid columns={{minWidth: 300, max: 3}} gap={4}>
            {result.components.map(c => (
              <ComponentCard
                key={c.component}
                result={c}
                screenless={facets.screen === 'none'}
              />
            ))}
          </Grid>
        </>
      ) : (
        <Text color="secondary">This combination is not in the table.</Text>
      )}

      <CoverageSection totals={totals} />
      <Text type="supporting" color="secondary">
        {`Data: ${totals.devices} devices, generated by ${table.source.op} (${table.source.contracts}).`}
      </Text>
    </VStack>
  );
}

function DeviceSummary({
  floorOk,
  screenReach,
  needs,
  notes,
}: {
  floorOk: boolean;
  screenReach: string;
  needs: {need: string; met: boolean; by: string[]; remedy: string | null}[];
  notes: string[];
}) {
  const NEED: Record<string, string> = {
    reach: 'Reach an element',
    commit: 'Commit (activate)',
    back: 'Go back (dismiss)',
  };
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <HStack gap={2}>
          <Heading level={2}>This device</Heading>
          <Badge
            variant={floorOk ? 'success' : 'warning'}
            label={floorOk ? 'Floor met' : 'Floor not met'}
          />
        </HStack>
        {screenReach && (
          <Text color="secondary">{`The whole screen: ${screenReach}.`}</Text>
        )}
        <VStack gap={1}>
          {needs.map(n => (
            <Item
              key={n.need}
              label={NEED[n.need] ?? n.need}
              description={
                n.met
                  ? `By ${n.by.join(', ')}`
                  : (n.remedy ?? 'Nothing provides it.')
              }
              descriptionLines={3}
              endContent={
                <Badge
                  variant={n.met ? 'success' : 'warning'}
                  label={n.met ? 'Met' : 'Missing'}
                />
              }
            />
          ))}
        </VStack>
        {notes.map(note => (
          <Text key={note} type="supporting" color="secondary">
            {note}
          </Text>
        ))}
      </VStack>
    </Card>
  );
}

function ComponentCard({
  result,
  screenless,
}: {
  result: ComponentResult;
  screenless: boolean;
}) {
  return (
    <Card padding={4}>
      <VStack gap={3}>
        <HStack gap={2}>
          <Heading level={3}>{result.component}</Heading>
          <Badge
            variant={result.floor ? 'success' : 'warning'}
            label={result.floor ? 'Resolves' : 'Floor not met'}
          />
        </HStack>
        {screenless ? (
          <Text type="supporting" color="secondary">
            No screen: presented by speech.
          </Text>
        ) : (
          <Preview component={result.component} />
        )}
        <Text>{describeReach(result.reach)}</Text>
        <VStack gap={1}>
          {result.picks.map(p => (
            <Item
              key={p.slot}
              density="compact"
              label={splitWords(p.slot)}
              endContent={
                p.pick ? (
                  <Text type="supporting">{splitWords(p.pick)}</Text>
                ) : (
                  <Badge variant="warning" label="Unsupported" />
                )
              }
            />
          ))}
        </VStack>
        {result.missing.length > 0 && (
          <VStack gap={1}>
            {result.missing.map(m => (
              <Text key={m.slot} type="supporting">
                {`${splitWords(m.slot)} has no way here: ${m.why.join('; ')}`}
              </Text>
            ))}
          </VStack>
        )}
        <Text type="supporting" color="secondary">
          {CORE_TODAY[result.component] ?? ''}
        </Text>
        <Collapsible
          defaultIsOpen={false}
          trigger={<Text type="label">Why (resolver trace)</Text>}>
          <VStack gap={2}>
            {result.picks.map(p => (
              <VStack key={p.slot} gap={0.5}>
                <Text type="label">{splitWords(p.slot)}</Text>
                {p.trace.map((line, i) => (
                  <Text key={i} type="code" size="xsm">
                    {line}
                  </Text>
                ))}
              </VStack>
            ))}
          </VStack>
        </Collapsible>
      </VStack>
    </Card>
  );
}

function Preview({component}: {component: string}) {
  const [value, setValue] = useState(40);
  const [text, setText] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  switch (component) {
    case 'Button':
      return <Button label="Save changes" variant="primary" />;
    case 'SearchInput':
    case 'TextInput':
      return (
        <TextInput
          type="search"
          label="Search"
          isLabelHidden
          placeholder="Search"
          value={text}
          onChange={setText}
        />
      );
    case 'Slider':
      return (
        <Slider
          label="Volume"
          isLabelHidden
          value={value}
          onChange={setValue}
        />
      );
    case 'Dialog':
      return (
        <>
          <Button label="Open dialog" onClick={() => setIsOpen(true)} />
          <Dialog isOpen={isOpen} onOpenChange={setIsOpen} purpose="info">
            <DialogHeader title="Dialog" onOpenChange={setIsOpen} />
            <Text>Core draws this dialog the same way on every device.</Text>
          </Dialog>
        </>
      );
    case 'BottomSheet':
      return (
        <>
          <Button label="Open sheet" onClick={() => setIsOpen(true)} />
          <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label="Sheet">
            <Text>Core draws this sheet the same way on every device.</Text>
          </BottomSheet>
        </>
      );
    default:
      return null;
  }
}

function CoverageSection({totals}: {totals: ReturnType<typeof coverage>}) {
  const resolvedCells = totals.perComponent.reduce((n, c) => n + c.resolves, 0);
  const cells = totals.devices * totals.perComponent.length;
  return (
    <Card padding={4}>
      <VStack gap={4}>
        <Heading level={2}>Coverage over every device</Heading>
        <Text color="secondary">
          {`${totals.devices} devices: every combination of the facets above. A component resolves when the floor holds: the person can reach it, commit and go back.`}
        </Text>
        <VStack gap={3}>
          {totals.perComponent.map(c => (
            <ProgressBar
              key={c.component}
              label={`${c.component}: resolves on ${c.resolves}, floor not met on ${c.unsupported}`}
              value={c.resolves}
              max={totals.devices}
              hasValueLabel
              formatValueLabel={(v, max) => `${Math.round((100 * v) / max)}%`}
            />
          ))}
        </VStack>
        <Divider />
        <VStack gap={2}>
          <Item
            label="All components"
            description={`${resolvedCells} of ${cells} component-device pairs resolve`}
            endContent={
              <Text>{`${Math.round((100 * resolvedCells) / cells)}%`}</Text>
            }
          />
          <Item
            label="Whole screen"
            description={`${totals.wholeDevices} of ${totals.devices} devices meet the floor for a screen of these components`}
            endContent={
              <Text>{`${Math.round((100 * totals.wholeDevices) / totals.devices)}%`}</Text>
            }
          />
          <Item
            label="Devices by components that resolve"
            description={totals.byCount
              .map(
                (count, n) => `${n} of ${totals.perComponent.length}: ${count}`,
              )
              .join(' · ')}
            descriptionLines={2}
          />
        </VStack>
      </VStack>
    </Card>
  );
}
