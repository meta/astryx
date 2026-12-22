// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {useCollapsible} from '@astryxdesign/core/Collapsible';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Layout, LayoutContent, VStack} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';

export default function CollapsibleSidePanelTrigger() {
  const filters = useCollapsible({isCollapsible: {defaultIsOpen: false}});
  const [isLateOnly, setIsLateOnly] = useState(false);
  const [isMineOnly, setIsMineOnly] = useState(true);

  return (
    <Card width={360} padding={4}>
      <VStack gap={3}>
        <Text type="body" weight="bold">
          Open orders
        </Text>
        {/* triggerProps carries the click, aria-expanded and aria-controls. */}
        <Button label="Filters" variant="secondary" {...filters.triggerProps} />
        {/* regionProps gives the drawer the id the button points at. */}
        <Drawer
          {...filters.regionProps}
          label="Filters"
          isOpen={filters.isOpen}
          onOpenChange={filters.setIsOpen}>
          <Layout
            header={
              <DrawerHeader title="Filters" onOpenChange={filters.setIsOpen} />
            }
            content={
              <LayoutContent>
                <VStack gap={3}>
                  <Switch
                    label="Only late orders"
                    value={isLateOnly}
                    onChange={setIsLateOnly}
                  />
                  <Switch
                    label="Only my orders"
                    value={isMineOnly}
                    onChange={setIsMineOnly}
                  />
                </VStack>
              </LayoutContent>
            }
          />
        </Drawer>
      </VStack>
    </Card>
  );
}
