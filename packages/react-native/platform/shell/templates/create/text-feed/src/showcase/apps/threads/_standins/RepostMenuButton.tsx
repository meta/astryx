// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {useCallback, useRef, useState} from 'react';
import {View} from 'react-native';
import {
  BottomSheet,
  Icon,
  IconButton,
  Item,
  useSystemMenuHost,
} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import type {
  SystemMenuDescription,
  SystemMenuHandle,
} from '@astryxdesign/react-native';

export interface RepostChoice {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  readonly isDestructive?: boolean;
  readonly onSelect: () => void;
}

export interface RepostMenuButtonProps {
  /** The button's name ("Repost", or "Reposted" while on). */
  label: string;
  /** The menu's name for screen readers and the fallback sheet. */
  menuLabel: string;
  isReposted: boolean;
  choices: readonly RepostChoice[];
  testID: string;
}

/** The system menu's rows (pure; exported for tests). */
export function describeRepostMenu(
  title: string,
  choices: readonly RepostChoice[],
): SystemMenuDescription {
  return {
    title,
    children: choices.map(choice => ({
      type: 'action' as const,
      id: choice.id,
      title: choice.label,
      icon: choice.icon,
      ...(choice.isDestructive ? {destructive: true} : null),
    })),
  };
}

export function RepostMenuButton({
  label,
  menuLabel,
  isReposted,
  choices,
  testID,
}: RepostMenuButtonProps): React.JSX.Element {
  const Host = useSystemMenuHost();
  const handle = useRef<SystemMenuHandle | null>(null);
  const shown = useRef(false);
  const [isUnavailable, setUnavailable] = useState(false);
  const [isSheetOpen, setSheetOpen] = useState(false);
  const isSystem = Host !== null && !isUnavailable;

  const choose = useCallback(
    ({id}: {id: string}) => {
      setSheetOpen(false);
      choices.find(choice => choice.id === id)?.onSelect();
    },
    [choices],
  );
  const open = () => {
    if (isSystem) {
      if (!shown.current) {
        handle.current?.present();
      }
    } else {
      setSheetOpen(true);
    }
  };

  const button = (
    <IconButton
      label={label}
      icon={isReposted ? <Icon icon="repeat" color="accent" /> : 'repeat'}
      variant="ghost"
      size="sm"
      onClick={open}
      id={testID}
    />
  );
  return (
    <View>
      {isSystem && Host ? (
        <Host
          ref={handle}
          menu={describeRepostMenu(menuLabel, choices)}
          trigger="tap"
          onSelect={choose}
          onOpenChange={({isOpen}) => {
            shown.current = isOpen;
          }}
          onUnavailable={() => {
            setUnavailable(true);
            setSheetOpen(true);
          }}
          testID={`${testID}-system-menu`}>
          {button}
        </Host>
      ) : (
        button
      )}
      {isSystem ? null : (
        <BottomSheet
          isOpen={isSheetOpen}
          onOpenChange={setSheetOpen}
          label={menuLabel}
          height="hug"
          id={`${testID}-sheet`}>
          {choices.map(choice => (
            <Item
              key={choice.id}
              label={choice.label}
              startContent={
                <Icon
                  icon={choice.icon}
                  color={choice.isDestructive ? 'error' : 'primary'}
                />
              }
              onClick={() => choose({id: choice.id})}
              id={`${testID}-choice-${choice.id}`}
            />
          ))}
        </BottomSheet>
      )}
    </View>
  );
}
