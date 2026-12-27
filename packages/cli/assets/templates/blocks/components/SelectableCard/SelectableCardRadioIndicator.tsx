// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Three plans
 * @output A single-choice SelectableCardGroup whose cards draw Core's
 *   RadioIndicator from renderIndicator's first argument
 * @position SelectableCard's docsite example and copyable CLI block
 */

import {useState} from 'react';
import {RadioIndicator} from '@astryxdesign/core/Indicator';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';

const PLANS = [
  {value: 'basic', name: 'Basic', price: '$9 a month'},
  {value: 'pro', name: 'Pro', price: '$29 a month'},
  {value: 'team', name: 'Team', price: '$79 a month'},
];

export default function SelectableCardRadioIndicator() {
  const [plan, setPlan] = useState<string | null>('pro');

  return (
    <SelectableCardGroup label="Plan" value={plan} onChange={setPlan}>
      {PLANS.map(item => (
        <SelectableCard
          key={item.value}
          value={item.value}
          label={item.name}
          width={180}
          renderIndicator={props => <RadioIndicator {...props} />}>
          <VStack gap={1}>
            <Text type="body" weight="bold">
              {item.name}
            </Text>
            <Text type="supporting" color="secondary">
              {item.price}
            </Text>
          </VStack>
        </SelectableCard>
      ))}
    </SelectableCardGroup>
  );
}
