// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Stack} from '@astryxdesign/core/Layout';
import {Text, Heading} from '@astryxdesign/core/Text';

const addOns = [
  {
    id: 'storage',
    name: 'Extra storage',
    price: '+$5/mo',
    desc: '100 GB more space',
  },
  {
    id: 'support',
    name: 'Priority support',
    price: '+$15/mo',
    desc: 'Replies within an hour',
  },
  {
    id: 'backups',
    name: 'Daily backups',
    price: '+$10/mo',
    desc: 'Kept for 30 days',
  },
];

export default function SelectableCardShowcase() {
  const [selected, setSelected] = useState(new Set(['backups']));

  return (
    <Stack direction="horizontal" gap={3}>
      {addOns.map(addOn => (
        <SelectableCard
          key={addOn.id}
          label={addOn.name}
          isSelected={selected.has(addOn.id)}
          onChange={isNow => {
            setSelected(prev => {
              const next = new Set(prev);
              if (isNow) {
                next.add(addOn.id);
              } else {
                next.delete(addOn.id);
              }
              return next;
            });
          }}
          width={180}>
          <Stack direction="vertical" gap={1}>
            <Heading level={4}>{addOn.name}</Heading>
            <Text type="large" weight="bold">
              {addOn.price}
            </Text>
            <Text type="supporting" color="secondary">
              {addOn.desc}
            </Text>
          </Stack>
        </SelectableCard>
      ))}
    </Stack>
  );
}
