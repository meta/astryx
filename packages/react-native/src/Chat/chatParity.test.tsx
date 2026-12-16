// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web parity pins for the Chat family (docs/parity/web-parity.md; core Chat/*.tsx): the composer body, its flat focus
 * look and density spacing; the drawer's items and words; the message list's density padding; metadata, system notices
 * and tool calls; the circle buttons' ink.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {
  CHAT_COMPOSER_FOCUS_RING_WIDTH,
  useChatComposerStyles,
} from './ChatComposer.styles';
import {useChatComposerDrawerStyles} from './ChatComposerDrawer.styles';
import {useChatLayoutScrollButtonStyles} from './ChatLayoutScrollButton.styles';
import {
  CHAT_LAYOUT_SPACIOUS_MAX_WIDTH,
  useChatLayoutStyles,
} from './ChatLayout.styles';
import {useChatMessageStyles} from './ChatMessage.styles';
import {useChatMessageListStyles} from './ChatMessageList.styles';
import {useChatMessageMetadataStyles} from './ChatMessageMetadata.styles';
import {useChatSystemMessageStyles} from './ChatSystemMessage.styles';
import {useChatToolCallsStyles} from './ChatToolCalls.styles';
import {useCircleButtonStyles} from './internal/CircleButton.styles';
import {useDisclosureStyles} from './internal/Disclosure.styles';
import {useAstryx, type Astryx} from '../theme/useAstryx';

/** One style table and the theme it was built from (neutral light). */
function tableOf<T>(hook: () => T): {s: T; a: Astryx} {
  let s: T | undefined;
  let a: Astryx | undefined;
  function Probe(): null {
    s = hook();
    a = useAstryx();
    return null;
  }
  const tree = renderWithTheme(<Probe />);
  act(() => tree.unmount());
  return {s: s as T, a: a as Astryx};
}

describe('Chat web parity', () => {
  it('composer: popover body in radius.chat; padding s2/s3/s3 and gap s1/s2/s2; flat focus accent + inset accentMuted', () => {
    const {s, a} = tableOf(useChatComposerStyles);
    const {space, color, radius} = a.tokens;
    expect(s.body).toMatchObject({
      backgroundColor: color.backgroundPopover,
      borderRadius: radius.chat,
    });
    expect(s.pad).toEqual({
      compact: {padding: space.s2, gap: space.s1},
      balanced: {padding: space.s3, gap: space.s2},
      spacious: {padding: space.s3, gap: space.s2},
    });
    expect(s.flat.borderColor).toBe(color.borderEmphasized);
    expect(s.flatFocused).toMatchObject({borderColor: color.accent});
    expect(s.flatPad.balanced.padding).toBe(
      space.s3 - a.tokens.size.borderWidth,
    );
    expect(s.flatFocused.boxShadow).toEqual([
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 0,
        spreadDistance: CHAT_COMPOSER_FOCUS_RING_WIDTH,
        color: color.accentMuted,
        inset: true,
      },
    ]);
  });

  it('scroll button: core popover pill, shadow.med, elementMd tall', () => {
    const {s, a} = tableOf(useChatLayoutScrollButtonStyles);
    expect(s.pill).toMatchObject({
      borderRadius: a.tokens.radius.full,
      backgroundColor: a.tokens.color.backgroundPopover,
      minHeight: a.tokens.size.elementMd,
      overflow: 'hidden',
    });
    expect(s.pill.boxShadow).toBeDefined();
  });

  it('drawer: items s1 apart, body-size secondary words', () => {
    const {s, a} = tableOf(useChatComposerDrawerStyles);
    expect(s.items.gap).toBe(a.tokens.space.s1);
    expect(s.label).toMatchObject({
      fontSize: a.tokens.font.body.size,
      color: a.tokens.color.textSecondary,
    });
  });

  it('layout and list: no root fill, s6 above the dock, core dock padding; list rows padded by density', () => {
    const layout = tableOf(useChatLayoutStyles);
    const {space} = layout.a.tokens;
    expect(layout.s.root).toEqual({flex: 1, alignSelf: 'stretch'});
    expect(layout.s.messages.paddingBottom).toBe(space.s6);
    expect(layout.s.width.spacious).toEqual({
      maxWidth: CHAT_LAYOUT_SPACIOUS_MAX_WIDTH,
      paddingHorizontal: space.s4,
    });
    expect(layout.s.dockPad.balanced).toEqual({
      paddingHorizontal: space.s3,
      paddingBottom: space.s3,
    });
    const list = tableOf(useChatMessageListStyles);
    expect(list.s.pad.compact).toEqual({
      paddingVertical: space.s2,
      paddingHorizontal: space.s3,
    });
    expect(list.s.pad.spacious).toEqual({
      paddingVertical: space.s6,
      paddingHorizontal: space.s6,
    });
  });

  it('metadata and system notices: normal weight; status gap s1; notice padding s1 and line gap s2', () => {
    const message = tableOf(useChatMessageStyles);
    const {font, space} = message.a.tokens;
    expect(message.s.meta.fontWeight).toBe(String(font.weight.normal));
    expect(message.s.children).toEqual({
      compact: {alignSelf: 'stretch', gap: space.s0_5},
      balanced: {alignSelf: 'stretch', gap: space.s1},
      spacious: {alignSelf: 'stretch', gap: space.s1_5},
    });
    expect(message.s.body.gap).toBe(space.s1);
    const meta = tableOf(useChatMessageMetadataStyles);
    expect(meta.s.words.fontWeight).toBe(String(font.weight.normal));
    expect(meta.s.statusRow.gap).toBe(space.s1);
    const system = tableOf(useChatSystemMessageStyles);
    expect(system.s.root.paddingVertical).toBe(space.s1);
    expect(system.s.dividerRow.gap).toBe(space.s2);
    expect(system.s.words.fontWeight).toBe(String(font.weight.normal));
  });

  it('tool calls: medium secondary name and summary, supporting target, textDisabled pending, textSecondary chevron', () => {
    const {s, a} = tableOf(useChatToolCallsStyles);
    const {color, font, space} = a.tokens;
    expect(s.name).toMatchObject({
      fontWeight: String(font.weight.medium),
      color: color.textSecondary,
    });
    expect(s.summary.color).toBe(color.textSecondary);
    expect(s.target.fontSize).toBe(font.supporting.size);
    expect(s.status.pending.color).toBe(color.textDisabled);
    expect(s.row.paddingVertical).toBe(space.s0_5);
    const disclosure = tableOf(useDisclosureStyles);
    expect(disclosure.s.chevron.color).toBe(color.textSecondary);
    expect(disclosure.s.row.paddingVertical).toBe(space.s0_5);
  });

  it('circle buttons: secondary and ghost glyphs are core Button’s textPrimary', () => {
    const {s, a} = tableOf(useCircleButtonStyles);
    expect(s.glyph.secondary.color).toBe(a.tokens.color.textPrimary);
    expect(s.glyph.ghost.color).toBe(a.tokens.color.textPrimary);
  });
});
