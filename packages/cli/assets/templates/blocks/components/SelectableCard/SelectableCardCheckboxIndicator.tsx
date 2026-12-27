// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input Three add-ons
 * @output A multiple-choice SelectableCardGroup whose cards draw Core's
 *   CheckboxIndicator from renderIndicator's first argument
 * @position SelectableCard's docsite example and copyable CLI block
 */

import {useState} from 'react';
import {CheckboxIndicator} from '@astryxdesign/core/Indicator';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';

const ADD_ONS = [
  {value: 'backups', name: 'Backups', detail: 'Daily, kept 30 days'},
  {value: 'domains', name: 'Domains', detail: 'Up to five'},
  {value: 'support', name: 'Support', detail: 'Reply within a day'},
];

export default function SelectableCardCheckboxIndicator() {
  const [addOns, setAddOns] = useState<string[]>(['backups']);

  return (
    <SelectableCardGroup
      label="Add-ons"
      type="multiple"
      value={addOns}
      onChange={setAddOns}>
      {ADD_ONS.map(item => (
        <SelectableCard
          key={item.value}
          value={item.value}
          label={item.name}
          width={180}
          renderIndicator={props => <CheckboxIndicator {...props} />}>
          <VStack gap={1}>
            <Text type="body" weight="bold">
              {item.name}
            </Text>
            <Text type="supporting" color="secondary">
              {item.detail}
            </Text>
          </VStack>
        </SelectableCard>
      ))}
    </SelectableCardGroup>
  );
}
