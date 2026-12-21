// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The top of Home: the composer prompt and the stories row.
 *
 * - Composer prompt: your avatar (opens your profile), a capsule "What's on your mind?" that opens the Create post
 *   sheet, and a photo button that opens it with a photo attached. At accessibility text sizes the avatar and photo
 *   button share the top row and the prompt, a rounded box, wraps whole words across the full width under them.
 * - Stories: the library's Carousel (no previous/next buttons on a phone rail; it offers them to screen readers) of
 *   library ClickableCards. "Create story" first, exactly as tall as a story card (Facebook's layout): your photo
 *   edge to edge over the top two thirds, a large blue circle with a white plus centred on the photo's bottom edge, and
 *   "Create story" centred (up to two lines) in the card-surface footer under it. Then each story as procedural art 9:16 with
 *   the person's avatar in the library's AvatarRing (gradient when unseen, a hairline when seen; unseen first) and the
 *   first name under it. The card says the seen state in words.
 */
import React, {useMemo} from 'react';
import {View} from 'react-native';
import {
  Avatar,
  Carousel,
  ClickableCard,
  HStack,
  Icon,
  IconButton,
  STACK_AT_TEXT_SCALE,
  SurroundingText,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import {AvatarRing} from '../../../../local-components/AvatarRing';
import {PlaceholderArt} from '../../../../local-components/PlaceholderArt';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {ME, person, STORIES} from '../data';
import {useNotify} from '../chrome';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {PressRegion} from '../_standins/PressRegion';

/**
 * The composer avatar's touch padding: 4 pt a side around its 40 pt face (a 48 pt target), the same 4 pt the 36 pt feed
 * avatars get from the 44 pt floor, so a tap just off its edge still opens your profile. Inside the row's 12 pt start and
 * 8 pt vertical padding, and short of the prompt 8 pt away.
 */
export const COMPOSER_AVATAR_SLOP = {
  top: 4,
  bottom: 4,
  left: 4,
  right: 4,
} as const;

/** The story card's width: core's Avatar size 96 plus the card's own inset, so the art and the avatar line up. */
export const STORY_AVATAR = 96 as const;

/**
 * Create story's photo share of the 9:16 art box. A story card is its 9:16 art plus the name line; Create story is the
 * same 9:16 box (the photo over its top 78%, the footer below) plus the same name line (hidden), so the two cards are
 * equally tall by construction and the photo covers two thirds of the whole card, as on Facebook.
 */
export const CREATE_PHOTO_SHARE = 0.78;

/**
 * At accessibility text sizes (the library's STACK_AT_TEXT_SCALE) the composer prompt wraps instead of cutting to
 * "Wha…" (pure; exported for tests): one line at the regular sizes, every line it needs at the large ones.
 */
export function composerPromptLines(textScale: number): number | undefined {
  return textScale >= STACK_AT_TEXT_SCALE ? undefined : 1;
}

/**
 * Whether the composer row stacks (pure; exported for tests): at accessibility text sizes the avatar and the photo
 * button take a row of their own and the prompt gets the full width under them, so its words wrap whole ("What's on" /
 * "your mind?"). Beside them the pill was a few characters wide and broke inside words ("What'" / "s on").
 */
export function isComposerStacked(textScale: number): boolean {
  return textScale >= STACK_AT_TEXT_SCALE;
}

/** The smallest share of its requested size a label may shrink to (at accessibility sizes: 75%, never smaller). */
export const SHRINK_FLOOR = 0.75;

/**
 * A one-word label that must stay whole (a story's first name) at accessibility text sizes: one line that shrinks to
 * fit, never below 75% of the requested size (SHRINK_FLOOR), and only then cuts (pure; exported for tests). One word
 * has no place to wrap, so a second line would break it mid-word. Unset at the regular sizes, where the plain one-line
 * label fits.
 */
export function wholeWordFit(
  textScale: number,
): {hasShrinkToFit: true; minimumScale: number} | null {
  if (textScale < STACK_AT_TEXT_SCALE) {
    return null;
  }
  return {hasShrinkToFit: true, minimumScale: SHRINK_FLOOR};
}

const useHeaderStyles = createStyles(a => {
  const {space, color, size, radius} = a.tokens;
  const card = STORY_AVATAR + space.s2 * 2;
  return {
    // The avatar starts on the 16 pt/dp page gutter (the titles' edge); the photo button's glyph ink ends 16 from the
    // trailing edge (an 8 pt end padding plus its 36 pt square's own), optically on the same gutter.
    composer: {
      paddingStart: space.s4,
      paddingEnd: space.s2,
      paddingVertical: space.s2,
      backgroundColor: color.backgroundSurface,
    },
    prompt: {
      flex: 1,
      minHeight: size.elementLg,
      justifyContent: 'center',
      paddingHorizontal: space.s4,
      borderRadius: radius.full,
      borderWidth: size.borderWidth,
      borderColor: color.borderEmphasized,
    },
    // Stacked (accessibility sizes): the avatar and the photo button on one row, the prompt the full width under them; a
    // rounded box, not a capsule, so a wrapped prompt's first and last lines stay clear of the round ends.
    stackedGap: {flex: 1},
    stackedPrompt: {
      alignSelf: 'stretch',
      minHeight: size.elementLg,
      justifyContent: 'center',
      marginTop: space.s2,
      paddingHorizontal: space.s4,
      paddingVertical: space.s2,
      borderRadius: radius.element,
      borderWidth: size.borderWidth,
      borderColor: color.borderEmphasized,
    },
    rail: {paddingVertical: space.s3, backgroundColor: color.backgroundSurface},
    card: {width: card},
    art: {position: 'relative'},
    ring: {position: 'absolute', top: space.s2, start: space.s2},
    name: {paddingHorizontal: space.s2, paddingVertical: space.s1_5},
    // Create story: the card's own surface is the footer (as the stories' name lines); the 9:16 box holds the photo and
    // the plus on its edge; a hidden copy of a story's name line keeps the card exactly as tall as the stories.
    createBody: {},
    createArt: {aspectRatio: 9 / 16},
    createPhoto: {flex: CREATE_PHOTO_SHARE},
    createBand: {flex: 1 - CREATE_PHOTO_SHARE},
    hiddenLine: {opacity: 0},
    // The label, centred in the footer below the plus (the card's content is inset by its border on each side).
    createLabel: {
      position: 'absolute',
      top:
        (card - 2 * size.borderWidth) * (16 / 9) * CREATE_PHOTO_SHARE +
        size.elementLg / 2,
      bottom: 0,
      start: 0,
      end: 0,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: space.s2,
    },
    // The plus: Facebook's blue circle with a white plus in both modes (the categorical blue; `info` turns pale in
    // dark), ringed in the card's surface, centred on the photo's bottom edge ('78%' = CREATE_PHOTO_SHARE).
    createPlusRow: {
      position: 'absolute',
      top: '78%',
      marginTop: -size.elementLg / 2,
      start: 0,
      end: 0,
      alignItems: 'center',
    },
    createPlus: {
      width: size.elementLg,
      height: size.elementLg,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: color.dataCategoricalBlue,
      borderWidth: space.s1,
      borderColor: color.backgroundCard,
    },
  };
});

export function ComposerPrompt(): React.JSX.Element {
  const a = useAstryx();
  const s = useHeaderStyles();
  const nav = useSocialNav();
  // The press region is the one stop and names you; the face inside is decorative (`alt=""`), else Android takes the
  // named image as a second Tab and TalkBack stop.
  const avatar = (
    <PressRegion
      onPress={() => nav.openProfile(ME.id)}
      accessibilityLabel={ME.name}
      radius={a.tokens.radius.full}
      hitSlop={COMPOSER_AVATAR_SLOP}
      testID="social-composer-avatar">
      <Avatar name={ME.name} alt="" size={40} tooltip={false} />
    </PressRegion>
  );
  const photo = (
    <IconButton
      label={STRINGS.composerPhoto}
      icon="photo"
      variant="ghost"
      size="lg"
      onClick={() => nav.openComposer(true)}
      id="social-composer-photo"
    />
  );
  if (isComposerStacked(a.textScale)) {
    return (
      <View style={s.composer} testID="social-composer-row">
        {/* The same library stack as the one-row layout, so the photo button still centres on the avatar. */}
        <HStack vAlign="center" gap={2}>
          {avatar}
          <View style={s.stackedGap} />
          {photo}
        </HStack>
        <PressRegion
          style={s.stackedPrompt}
          onPress={() => nav.openComposer()}
          accessibilityLabel={STRINGS.composerPrompt}
          radius={a.tokens.radius.element}
          testID="social-composer-prompt">
          <Text color="secondary" maxLines={composerPromptLines(a.textScale)}>
            {STRINGS.composerPrompt}
          </Text>
        </PressRegion>
      </View>
    );
  }
  return (
    <View style={s.composer} testID="social-composer-row">
      {/* A library stack centres the photo button on the avatar: outside one, a content-width button sits at the top. */}
      <HStack vAlign="center" gap={2}>
        {avatar}
        <PressRegion
          style={s.prompt}
          onPress={() => nav.openComposer()}
          accessibilityLabel={STRINGS.composerPrompt}
          testID="social-composer-prompt">
          <Text color="secondary" maxLines={composerPromptLines(a.textScale)}>
            {STRINGS.composerPrompt}
          </Text>
        </PressRegion>
        {photo}
      </HStack>
    </View>
  );
}

/** The stories in row order: unseen first, then seen, each group in data order (pure; exported for tests). */
export function storyOrder(seen: Readonly<Record<string, boolean>>): number[] {
  const indexes = STORIES.map((_, index) => index);
  return [
    ...indexes.filter(index => !seen[STORIES[index]!.id]),
    ...indexes.filter(index => seen[STORIES[index]!.id]),
  ];
}

export function StoriesRow(): React.JSX.Element {
  const a = useAstryx();
  const s = useHeaderStyles();
  const nav = useSocialNav();
  const notify = useNotify();
  const {state} = useSocialStore();
  const order = useMemo(
    () => storyOrder(state.seenStories),
    [state.seenStories],
  );
  return (
    <View style={s.rail} testID="social-stories">
      <Carousel hasButtons={false} hasEdgeFade={false} gap={2} padding={4}>
        <View key="create" style={s.card}>
          <ClickableCard
            label={STRINGS.createStoryCard}
            onClick={() => notify(STRINGS.notInDemo)}
            padding={0}
            id="social-story-create">
            <View style={s.createBody}>
              <View style={s.createArt}>
                <View style={s.createPhoto}>
                  <PlaceholderArt
                    seed={`profile-${ME.id}`}
                    tone={ME.tone}
                    id="social-story-create-photo"
                  />
                </View>
                <View style={s.createBand} />
                <View style={s.createPlusRow} pointerEvents="none">
                  <View style={s.createPlus} testID="social-story-create-plus">
                    <SurroundingText color={a.tokens.color.onDark}>
                      <Icon icon="plus" size="md" color="inherit" />
                    </SurroundingText>
                  </View>
                </View>
              </View>
              <View
                style={[s.name, s.hiddenLine]}
                importantForAccessibility="no-hide-descendants"
                accessibilityElementsHidden>
                <Text type="supporting" weight="semibold" maxLines={1}>
                  {STRINGS.createStoryCard}
                </Text>
              </View>
              <View style={s.createLabel} pointerEvents="none">
                {/* Two words, two lines at most; a word still wider than the card shrinks, never below 75% (SHRINK_FLOOR), not cut to "Cre…". */}
                <Text
                  type="supporting"
                  weight="semibold"
                  color="primary"
                  maxLines={2}
                  hasShrinkToFit
                  minimumScale={SHRINK_FLOOR}
                  justify="center">
                  {STRINGS.createStoryCard}
                </Text>
              </View>
            </View>
          </ClickableCard>
        </View>
        {order.map(index => {
          const story = STORIES[index]!;
          const who = person(story.personId);
          const seen = state.seenStories[story.id] === true;
          return (
            <View key={story.id} style={s.card}>
              <ClickableCard
                label={formatMessage(
                  seen ? STRINGS.storyLabelSeen : STRINGS.storyLabel,
                  {name: who.name},
                )}
                onClick={() => nav.openStory(index)}
                padding={0}
                id={`social-story-${index}`}>
                <View style={s.art}>
                  <PlaceholderArt
                    seed={String(story.frames[0])}
                    ratio={9 / 16}
                  />
                  <View
                    style={s.ring}
                    testID={`social-story-ring-${index}-${seen ? 'seen' : 'unseen'}`}>
                    <AvatarRing variant={seen ? 'seen' : 'unseen'}>
                      <Avatar
                        name={who.name}
                        alt=""
                        size={32}
                        tooltip={false}
                      />
                    </AvatarRing>
                  </View>
                </View>
                <View style={s.name}>
                  <Text
                    type="supporting"
                    weight="semibold"
                    maxLines={1}
                    {...wholeWordFit(a.textScale)}
                    color={seen ? 'secondary' : 'primary'}
                    id={`social-story-${index}-name`}>
                    {who.first}
                  </Text>
                </View>
              </ClickableCard>
            </View>
          );
        })}
      </Carousel>
    </View>
  );
}
