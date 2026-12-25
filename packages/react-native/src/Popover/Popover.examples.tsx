// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {defineExamples} from '../examples/defineExamples';
import type {ExampleState} from '../examples/types';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {Popover, type PopoverProps} from './Popover';
import {POPOVER_CONTRACT} from './Popover.contract';
import {usePopoverStyles} from './Popover.styles';
import {PopoverPreview} from './internal/PopoverPreview';

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = usePopoverStyles();
  return <View style={styles.sample.row}>{children}</View>;
}

function Open({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = usePopoverStyles();
  return <View style={styles.sample.open}>{children}</View>;
}

/**
 * Controlled: a tap on the trigger (or the screen-reader activate action) calls onOpenChange. With `drawn`, the open
 * surface is also drawn in flow under the trigger (internal/PopoverPreview), so the page shows it without a tap.
 */
function controlled(
  trigger: React.ReactElement,
  content: React.ReactNode,
  drawn: boolean,
) {
  return (props: Partial<PopoverProps>, state: ExampleState<PopoverProps>) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    const popover = (
      <Popover
        {...props}
        content={props.content ?? content}
        isOpen={isOpen ?? false}
        onOpenChange={setOpen}>
        {trigger}
      </Popover>
    );
    if (!drawn) {
      return <Row>{popover}</Row>;
    }
    return (
      <Open>
        {popover}
        <PopoverPreview label={props.label} padding={props.padding}>
          {props.content ?? content}
        </PopoverPreview>
      </Open>
    );
  };
}

function Rows({labels}: {labels: readonly string[]}): React.JSX.Element {
  const styles = usePopoverStyles();
  return (
    <View style={styles.sample.column}>
      {labels.map(label => (
        <Button key={label} label={label} variant="ghost" width="fill" />
      ))}
    </View>
  );
}

const NOTHING = () => undefined;

function FileRows(): React.JSX.Element {
  return (
    <List>
      <ListItem label="Quarterly report.pdf" onClick={NOTHING} />
      <ListItem label="Roadmap.key" onClick={NOTHING} />
    </List>
  );
}

function SaveSearchForm(): React.JSX.Element {
  const styles = usePopoverStyles();
  return (
    <View style={styles.sample.form}>
      <Text>Name this search to find it again later.</Text>
      <Button label="Save" variant="primary" />
    </View>
  );
}

export const examples = defineExamples<PopoverProps>({
  name: 'Popover',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'The trigger is read from raw touches on its wrapper; a screen reader’s activation sends none, so while a screen reader runs the trigger box replaces the child as the element (a button named by the child’s label prop, else Popover’s label). A child whose words are not a label prop is then named only by Popover’s label. Without a screen reader the child control does not expose the expanded state (Popover does not clone it).',
    },
    {
      kind: 'missing',
      text: 'With hasAutoFocus, focus moves to the surface’s name (else its close button) once the surface is drawn, and returns to the trigger on close: the trigger box while assistive technology runs, else the child’s press control when it reports its view (Button, IconButton; another child gets no focus return). Without a label the surface has no name element. On Android the focus event is sent once the placed surface has laid out (its onLayout at its position, else the next frame) and once more on the following frame (JavaScript cannot see where TalkBack’s focus went, so the retry is unconditional); under assistive technology a modal popover moves focus in even with hasAutoFocus={false}, standing in for the modal flag Android lacks. Whether VoiceOver/TalkBack land there is not measured.',
    },
    {
      kind: 'platform',
      text: 'Assistive technology on Android means a screen reader or any enabled accessibility service (React Native’s Android screen-reader flag is touch exploration only, so TalkBack without explore-by-touch or Switch Access would otherwise read as none); an unrelated service such as autofill also draws the close button and moves focus.',
    },
    {
      kind: 'platform',
      text: 'The close button is always an element of the open surface but is drawn only while assistive technology runs; otherwise it is a 1 × 1 clipped element (core shows it on keyboard focus; React Native reports no assistive-technology focus on a view to show it then). On Android it is then a button element at least 48 dp square in the surface’s flow.',
    },
    {
      kind: 'platform',
      text: 'isModal sets accessibilityViewIsModal on the surface (iOS: the page behind is hidden while it is open; the close button, the escape gesture and Android back dismiss it). Android has no modal flag for a view, so TalkBack can still reach the page behind the surface after focus moves in.',
    },
    {
      kind: 'platform',
      text: 'Light dismiss needs a LayerProvider (it listens for touches under it); without one the in-place surface closes only through its trigger, Android back or the escape gesture.',
    },
    {
      kind: 'missing',
      text: 'In a sheet, the sheet is named by label only (core falls back to the trigger’s text), and hasEscapeDismiss={false} does not stop Android back from closing it.',
    },
  ],
  nativeAdditions: ['sheet presentation'],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Trigger and open surface',
      description:
        'A tap outside, Android back or the escape gesture closes it.',
      props: {...seed<PopoverProps>('Popover', POPOVER_CONTRACT)},
      source: [
        '// PopoverPreview is the doc site’s static drawing of the open surface; in an app it floats under the trigger while open.',
        '<>',
        '  <Popover',
        '    content={<Text type="body">Popover content goes here.</Text>}',
        '  >',
        '    <Button label="Open popover" variant="secondary" />',
        '  </Popover>',
        '  <PopoverPreview>',
        '    <Text type="body">Popover content goes here.</Text>',
        '  </PopoverPreview>',
        '</>',
      ].join('\n'),
      render: props => {
        const content = props.content ?? (
          <Text>Popover content goes here.</Text>
        );
        return (
          <Open>
            <Popover {...props} content={content}>
              {props.children ?? (
                <Button label="Open popover" variant="secondary" />
              )}
            </Popover>
            {props.isEnabled === false ? null : (
              <PopoverPreview label={props.label} padding={props.padding}>
                {content}
              </PopoverPreview>
            )}
          </Open>
        );
      },
    },
    {
      id: 'flush-list',
      title: 'Flush surface for a list of rows',
      description: 'padding={0}: the list rows own their edges.',
      props: {label: 'Recent files', padding: 0},
      source: [
        '// PopoverPreview is the doc site’s static drawing of the open surface; in an app it floats under the trigger while open.',
        '<>',
        '  <Popover',
        '    label="Recent files"',
        '    padding={0}',
        '    content={',
        '      <List>',
        '        <ListItem',
        '          label="Quarterly report.pdf"',
        '          onClick={() => …}',
        '        />',
        '        <ListItem label="Roadmap.key" onClick={() => …} />',
        '      </List>',
        '    }',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <Button label="Recent" variant="secondary" />',
        '  </Popover>',
        '  <PopoverPreview',
        '    label="Recent files"',
        '    padding={0}',
        '  >',
        '    <List>',
        '      <ListItem label="Quarterly report.pdf" onClick={() => …} />',
        '      <ListItem label="Roadmap.key" onClick={() => …} />',
        '    </List>',
        '  </PopoverPreview>',
        '</>',
      ].join('\n'),
      render: controlled(
        <Button label="Recent" variant="secondary" />,
        <FileRows />,
        true,
      ),
    },
    {
      id: 'roomy-form',
      title: 'Roomier surface for a form',
      props: {label: 'Save search', padding: 4},
      source: [
        '// PopoverPreview is the doc site’s static drawing of the open surface; in an app it floats under the trigger while open.',
        '<>',
        '  <Popover',
        '    label="Save search"',
        '    padding={4}',
        '    content={',
        '      <>',
        '        <Text>Name this search to find it again later.</Text>',
        '        <Button label="Save" variant="primary" />',
        '      </>',
        '    }',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <Button label="Save search" variant="secondary" />',
        '  </Popover>',
        '  <PopoverPreview',
        '    label="Save search"',
        '    padding={4}',
        '  >',
        '    <Text>Name this search to find it again later.</Text>',
        '    <Button label="Save" variant="primary" />',
        '  </PopoverPreview>',
        '</>',
      ].join('\n'),
      render: controlled(
        <Button label="Save search" variant="secondary" />,
        <SaveSearchForm />,
        true,
      ),
    },
    {
      id: 'bottom-sheet',
      title: 'Presented as a bottom sheet',
      description: 'The same content opens in a bottom sheet.',
      props: {label: 'Sort by', presentation: 'bottom-sheet'},
      source: [
        '<Popover',
        '  label="Sort by"',
        '  presentation="bottom-sheet"',
        '  content={',
        '    <>',
        '      <Button label="Newest" variant="ghost" width="fill" />',
        '      <Button label="Oldest" variant="ghost" width="fill" />',
        '      <Button label="Name" variant="ghost" width="fill" />',
        '    </>',
        '  }',
        '  isOpen={false}',
        '  onOpenChange={setIsOpen}',
        '>',
        '  <Button',
        '    label="Sort"',
        '    icon="arrowsUpDown"',
        '    variant="secondary"',
        '  />',
        '</Popover>',
      ].join('\n'),
      render: controlled(
        <Button label="Sort" icon="arrowsUpDown" variant="secondary" />,
        <Rows labels={['Newest', 'Oldest', 'Name']} />,
        false,
      ),
    },
  ],
  stories: [
    {
      id: 'fill-trigger',
      label: 'Trigger stretched across its row',
      props: {triggerWidth: 'fill'},
    },
    {
      id: 'sheet-title',
      label: 'Sheet form with a title and Done',
      props: {presentation: 'bottom-sheet', sheetTitle: 'Filter'},
    },
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'above-end',
      label: 'Open above, end-aligned',
      props: {isOpen: true, placement: 'above', alignment: 'end'},
    },
    {id: 'disabled', label: 'Disabled', props: {isEnabled: false}},
    {
      id: 'flush-list-open',
      label: 'Flush list, open',
      example: 'flush-list',
      props: {isOpen: true},
    },
    {
      id: 'flush-list-stays-open',
      label: 'Flush list, stays open with no dismissals',
      example: 'flush-list',
      props: {
        isOpen: true,
        hasLightDismiss: false,
        hasEscapeDismiss: false,
        hasCloseButton: false,
        isModal: false,
        hasAutoFocus: false,
      },
    },
    {
      id: 'roomy-form-open',
      label: 'Form, open',
      example: 'roomy-form',
      props: {isOpen: true},
    },
    {
      id: 'bottom-sheet-open',
      label: 'Bottom sheet, open',
      example: 'bottom-sheet',
      props: {isOpen: true},
    },
    {
      id: 'bottom-sheet-adaptive',
      label: 'Adaptive presentation, open',
      example: 'bottom-sheet',
      props: {isOpen: true, presentation: 'adaptive'},
    },
    {
      id: 'long-content',
      label: 'Long content, several lines',
      props: {
        content: (
          <Text>
            Your changes are saved on this device and sync to every signed-in
            device the next time it connects, including tablets and the web app;
            shared folders follow their owner’s sync settings instead.
          </Text>
        ),
      },
    },
    {
      id: 'unbroken-content',
      label: 'One long unbroken word',
      props: {
        content: (
          <Text>
            https://files.example.com/shared/quarterly-planning/regional-offsite/final-notes-v12.pdf
          </Text>
        ),
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic content',
      props: {label: '李小龍', content: <Text>مرحبا بالعالم · 截拳道</Text>},
    },
    {
      id: 'long-label',
      label: 'Long surface name',
      props: {
        label:
          'Sync settings for the regional planning workspace and every shared folder',
      },
    },
    {id: 'empty-content', label: 'Empty content', props: {content: <></>}},
    {id: 'no-padding', label: 'No padding', props: {padding: 0}},
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'long-trigger',
      label: 'Long trigger label',
      props: {
        children: (
          <Button
            label="Show the sync settings for every shared folder"
            variant="secondary"
          />
        ),
      },
    },
    {
      id: 'open-start',
      label: 'Open to the start',
      props: {isOpen: true, placement: 'start'},
    },
    {
      id: 'open-end',
      label: 'Open to the end',
      props: {isOpen: true, placement: 'end'},
    },
    {
      id: 'open-centred',
      label: 'Open below, centred',
      props: {isOpen: true, alignment: 'center'},
    },
    {
      id: 'long-content-open',
      label: 'Long content, open',
      props: {
        isOpen: true,
        content: (
          <Text>
            Your changes are saved on this device and sync to every signed-in
            device the next time it connects, including tablets and the web app;
            shared folders follow their owner’s sync settings instead.
          </Text>
        ),
      },
    },
    {
      id: 'many-rows-open',
      label: '30 rows, open',
      example: 'flush-list',
      props: {isOpen: true},
      render: controlled(
        <Button label="All files" variant="secondary" />,
        <Rows
          labels={Array.from({length: 30}, (_, index) => `Report ${index + 1}`)}
        />,
        true,
      ),
    },
    {
      id: 'custom-close-label',
      label: 'Custom close label, open',
      props: {isOpen: true, closeButtonLabel: 'Dismiss the sync settings'},
    },
    {
      id: 'not-modal-open',
      label: 'Not modal, open',
      props: {isOpen: true, isModal: false},
    },
    {
      id: 'disabled-long-trigger',
      label: 'Disabled, long trigger label',
      props: {
        isEnabled: false,
        children: (
          <Button
            label="Show the sync settings for every shared folder"
            variant="secondary"
          />
        ),
      },
    },
    {
      id: 'bottom-sheet-many-rows',
      label: 'Bottom sheet, 30 rows, open',
      example: 'bottom-sheet',
      props: {isOpen: true},
      render: controlled(
        <Button label="Sort" variant="secondary" />,
        <Rows
          labels={Array.from(
            {length: 30},
            (_, index) => `Sort option ${index + 1}`,
          )}
        />,
        false,
      ),
    },
  ],
});
