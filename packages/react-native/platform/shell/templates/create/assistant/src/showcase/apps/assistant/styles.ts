// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The AI assistant demo's styles and geometry, all from tokens (`createStyles`). Named factors with no token behind
 * them say why here; the gap file records the ones a library component should own.
 */
import {MIN_TOUCH_TARGET} from '@astryxdesign/react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

/** The voice orb's diameter, in touch targets (a large, calm shape; no token for a hero size). */
export const ORB_TARGETS = 4;

export const useAssistantStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space, radius, size} = a.tokens;
  return {
    fill: {flex: 1},
    screen: {flex: 1, backgroundColor: c.backgroundBody},
    // New chat
    // M4: the greeting centred in the free space, the suggestions on the page gutter just above the composer.
    greeting: {
      flex: 1,
      alignSelf: 'stretch',
      justifyContent: 'flex-end',
      paddingBottom: space.s3,
    },
    // Clipped to its frame: a greeting taller than its space scrolls, never draws on under the suggestions below it.
    greetingScroll: {flex: 1, alignSelf: 'stretch', overflow: 'hidden'},
    // flexGrow, not flex: 1: centred in the free space while it fits, scrolled from its top when it does not (AX5).
    greetingWords: {
      flexGrow: 1,
      justifyContent: 'center',
      alignItems: 'center',
      gap: space.s2,
      paddingHorizontal: space.s6,
    },
    // Accessibility text sizes: the greeting from the top, then the suggestions after its last line (one scroll).
    greetingWordsStacked: {
      alignItems: 'center',
      gap: space.s2,
      paddingHorizontal: space.s6,
      paddingTop: space.s4,
    },
    suggestions: {paddingStart: space.s2},
    // In the stacked greeting: the full width of the scroll view's content (the greeting's gutter), chips wrapping.
    suggestionsInline: {alignSelf: 'stretch', marginTop: space.s4},
    // Messages
    userLane: {alignSelf: 'stretch', alignItems: 'flex-end', gap: space.s1},
    userAttachments: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'flex-end',
      gap: space.s1,
      maxWidth: '80%',
    },
    userPhoto: {
      width: size.elementLg * 2,
      borderRadius: radius.inner,
      overflow: 'hidden',
    },
    reply: {gap: space.s3},
    // M4: an answer reads as a document on the page gutter (the ghost bubble's own inline padding is taken back), so its
    // words line up with the action bar's glyphs and the user's bubble keeps the same margin on the other side.
    replyBubble: {marginHorizontal: -space.s4},
    replyParts: {gap: space.s3},
    imageCard: {gap: space.s2},
    imageArt: {borderRadius: radius.inner, overflow: 'hidden'},
    thinking: {gap: space.s2},
    thinkingRow: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    stoppedNote: {paddingStart: space.s2},
    pager: {flexDirection: 'row', alignItems: 'center'},
    // Composer
    drawerRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space.s2,
    },
    drawerThumb: {
      width: size.elementLg + space.s6,
      borderRadius: radius.inner,
      overflow: 'hidden',
    },
    drawerThumbFrame: {position: 'relative'},
    drawerRemove: {position: 'absolute', top: -space.s2, end: -space.s2},
    editBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s2,
    },
    editWords: {flex: 1},
    // Wraps within the composer's action slot: at large text sizes the mode picker drops under Attach instead of running
    // under the mic and the voice button (AX5).
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space.s1,
      flexShrink: 1,
      minWidth: 0,
    },
    // At accessibility sizes the empty field draws its prompt as wrapping words (composerInput): the words lie in the
    // field's own insets (the grouped compact field: spacing-2 inline, spacing-1 block) and set its height; the field
    // lies over them, on their first line, until there is a draft.
    composerInput: {flex: 1, alignSelf: 'stretch'},
    composerInputOverPrompt: {position: 'absolute', top: 0, start: 0, end: 0},
    composerInputInFlow: {alignSelf: 'stretch'},
    composerPrompt: {paddingHorizontal: space.s2, paddingVertical: space.s1},
    sendSlot: {
      minWidth: MIN_TOUCH_TARGET,
      minHeight: MIN_TOUCH_TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // History
    historyHeader: {gap: space.s2},
    historyTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s2,
    },
    historyBody: {paddingBottom: space.s6},
    sectionLabel: {
      paddingHorizontal: space.s2,
      paddingTop: space.s4,
      paddingBottom: space.s1,
    },
    undoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: space.s2,
      paddingVertical: space.s1,
      paddingHorizontal: space.s3,
      borderRadius: radius.element,
      backgroundColor: c.backgroundMuted,
    },
    emptyWrap: {paddingTop: space.s6},
    // Sheets (settings) and voice
    sheetFrame: {flex: 1, backgroundColor: c.backgroundSurface},
    sheetTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: space.s3,
      paddingTop: space.s4,
      paddingBottom: space.s2,
      gap: space.s2,
    },
    sheetSide: {minWidth: MIN_TOUCH_TARGET * 2},
    sheetTitle: {flex: 1, alignItems: 'center'},
    settingsContent: {
      paddingHorizontal: space.s4,
      paddingBottom: space.s10,
      gap: space.s6,
    },
    group: {gap: space.s2},
    groupCard: {
      backgroundColor: c.backgroundCard,
      borderRadius: radius.container,
      overflow: 'hidden',
      borderWidth: size.borderWidth,
      borderColor: a.border(),
      paddingHorizontal: space.s4,
      paddingVertical: space.s2,
      gap: space.s3,
    },
    groupLabel: {paddingHorizontal: space.s1},
    confirmBody: {gap: space.s3, paddingBottom: space.s4},
    voice: {flex: 1, backgroundColor: c.backgroundBody},
    voiceTop: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      paddingHorizontal: space.s3,
      paddingTop: space.s2,
    },
    voiceCenter: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s6,
      paddingHorizontal: space.s6,
    },
    voiceWords: {alignItems: 'center', gap: space.s2},
    voiceControls: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: space.s10,
      paddingBottom: space.s10,
    },
  };
});
