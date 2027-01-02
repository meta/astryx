// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {Button} from '@astryxdesign/core/Button';
import {IconButton} from '@astryxdesign/core/IconButton';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {List, ListItem} from '@astryxdesign/core/List';
import {ScrollableArea} from '@astryxdesign/core/ScrollableArea';
import {Switch} from '@astryxdesign/core/Switch';

const meta: Meta = {
  title: 'a11y/Touch band scroll overflow',
  // Measured by touchHitAreaScrollOverflow.interaction.browser.spec.ts, not
  // photographed: the states under test are scroll extents, which no frame
  // shows.
  tags: ['no-visual'],
};
export default meta;

const noop = () => {};

function SettingsIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <circle cx="8" cy="8" r="5" fill="currentColor" />
    </svg>
  );
}

function Area({
  id,
  height = 200,
  padded = false,
  children,
}: {
  id: string;
  height?: number;
  padded?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div data-case={id} style={{width: 300, marginBottom: 16}}>
      <ScrollableArea label={id} height={height}>
        <div style={padded ? {paddingBlockEnd: 24} : undefined}>{children}</div>
      </ScrollableArea>
    </div>
  );
}

/** Fills the area so the control at the end meets its end edge. */
function Fill({height}: {height: number}) {
  return <div style={{height}} />;
}

export const Cases: StoryObj = {
  render: () => (
    <div style={{padding: 16}}>
      <Area id="fit-button">
        <Fill height={168} />
        <Button label="Save" />
      </Area>
      <Area id="fit-checkbox">
        <Fill height={176} />
        <CheckboxInput label="Agree" value={false} onChange={noop} />
      </Area>
      <Area id="fit-switch">
        <Fill height={176} />
        <Switch label="Wi-Fi" value={false} onChange={noop} />
      </Area>
      {/* The last child is 32 px tall and its content overflows it by 120 px:
          the area still scrolls to that content. */}
      <Area id="overflow-last">
        <Fill height={168} />
        <div style={{height: 32}}>
          <Button label="Save" />
          <div data-overflow="1" style={{height: 120}}>
            Content past its box
          </div>
        </div>
      </Area>
      <Area id="padded-button">
        <Fill height={144} />
        <Button label="Save" />
      </Area>
      <Area id="scrolling-button" height={120}>
        <Fill height={300} />
        <Button label="Save" />
      </Area>
      {/* A list row at the end whose own content sits 42 px past the row.
          No height: the area is as tall as its content, so the row ends at
          the area's end. Rows hold a caller's content, so that content stays
          reachable. */}
      <div data-case="row-offset" style={{width: 300, marginBottom: 16}}>
        <ScrollableArea label="row-offset">
          <Fill height={120} />
          <List>
            <ListItem
              label="Row"
              onClick={noop}
              endContent={
                <span
                  data-overflow="1"
                  style={{
                    position: 'relative',
                    top: 42,
                    display: 'inline-block',
                  }}>
                  Past the row
                </span>
              }
            />
          </List>
        </ScrollableArea>
      </div>
      <div data-case="row-ltr" style={{width: 300, marginBottom: 16}}>
        <ScrollableArea label="row-ltr" axis="inline">
          <div style={{display: 'flex'}}>
            <div style={{flex: 1}} />
            <IconButton label="Settings" icon={<SettingsIcon />} size="sm" />
          </div>
        </ScrollableArea>
      </div>
      <div data-case="row-rtl" dir="rtl" style={{width: 300, marginBottom: 16}}>
        <ScrollableArea label="row-rtl" axis="inline">
          <div style={{display: 'flex'}}>
            <div style={{flex: 1}} />
            <IconButton label="Settings" icon={<SettingsIcon />} size="sm" />
          </div>
        </ScrollableArea>
      </div>
    </div>
  ),
};
