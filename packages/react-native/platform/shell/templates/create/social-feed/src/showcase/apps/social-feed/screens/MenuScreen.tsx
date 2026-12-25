// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Menu (the fifth tab, holding what the five-tab bar cannot): your profile row, the shortcuts — a two-column library
 * Grid of library ClickableCards (Friends with the library's Badge counting requests, Saved, Groups and
 * Marketplace, which switch tabs, Memories, Events; one column at a large text size, so a label such as "Marketplace" keeps
 * its word whole instead of breaking inside it in a half-width card) — then Settings & Privacy and Help & Support. Friends and Saved are
 * pushed pages: friend requests (Confirm / Delete in place) and your friends; your saved posts and listings.
 */
import React from 'react';
import {ScrollView, View} from 'react-native';
import {
  Avatar,
  Button,
  ClickableCard,
  Grid,
  Icon,
  Badge,
  Item,
  ItemGlyph,
  Text,
  useStackAtLargeText,
} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {createStyles} from '@astryxdesign/react-native/styles';
import {useNotify} from '../chrome';
import {FRIEND_REQUESTS, LISTINGS, ME, PEOPLE, person} from '../data';
import {useSocialNav} from '../routes';
import {useSocialStore} from '../store';
import {STRINGS} from '../strings';
import {formatPrice, shortAgo, useScreenStyles} from '../styles';
import {FeedItem} from '../components/PostCard';
import {FeedSeparator} from './FeedScreen';
import {useScreenScrollProps} from '../../../../nav';
import {FULL_WIDTH_ROW} from '../../../shared/rows';

const useMenuStyles = createStyles(a => {
  const {space, color} = a.tokens;
  return {
    surface: {backgroundColor: color.backgroundSurface},
    /** The Settings and Help rows: the section's vertical room, no inline padding (the rows bring the 16 gutter themselves). */
    rowsSection: {paddingTop: space.s5, paddingBottom: space.s2},
    grid: {paddingHorizontal: space.s4},
    shortcut: {
      gap: space.s2,
      minHeight: a.tokens.size.elementLg * 2,
      justifyContent: 'space-between',
    },
    request: {
      flexDirection: 'row',
      gap: space.s3,
      paddingHorizontal: space.s4,
      paddingVertical: space.s3,
      backgroundColor: color.backgroundSurface,
    },
    requestWords: {flex: 1, gap: space.s1},
    requestActions: {flexDirection: 'row', gap: space.s2, paddingTop: space.s1},
    requestAction: {flex: 1},
  };
});

/** Pending friend requests (not yet confirmed or deleted). */
export function usePendingRequests(): typeof FRIEND_REQUESTS {
  const {state} = useSocialStore();
  return FRIEND_REQUESTS.filter(item => !state.requests[item.id]);
}

function Shortcut({
  label,
  icon,
  onPress,
  count,
  id,
}: {
  label: string;
  icon: IconName;
  onPress: () => void;
  count?: number;
  id: string;
}): React.JSX.Element {
  const m = useMenuStyles();
  const glyph = <Icon icon={icon} size="lg" color="accent" />;
  return (
    <ClickableCard
      label={
        count
          ? `${label}, ${formatMessage(STRINGS.menuRequests, {count})}`
          : label
      }
      onClick={onPress}
      padding={3}
      id={id}>
      <View style={m.shortcut}>
        {count ? (
          // The card's label already says the count ("Friends, 3 requests"): the badge is drawn only, not a stop of its own.
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants">
            <Badge count={count} variant="error" placement="top-end">
              {glyph}
            </Badge>
          </View>
        ) : (
          glyph
        )}
        <Text weight="semibold">{label}</Text>
      </View>
    </ClickableCard>
  );
}

export function MenuScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const m = useMenuStyles();
  const nav = useSocialNav();
  const notify = useNotify();
  const scroll = useScreenScrollProps();
  const pending = usePendingRequests().length;
  // A half-width card at a large text size is narrower than one long label ("Marketpl / ace"): one card per row there.
  const isLargeText = useStackAtLargeText();
  return (
    <View style={s.screen} testID="social-menu" collapsable={false}>
      <ScrollView {...scroll}>
        <View style={m.surface}>
          <Item
            {...FULL_WIDTH_ROW}
            label={ME.name}
            description={STRINGS.menuYourProfile}
            startContent={
              <Avatar name={ME.name} alt="" size={48} tooltip={false} />
            }
            onClick={() => nav.openProfile(ME.id)}
            id="social-menu-profile"
          />
        </View>
        <View style={s.section}>
          <Text type="label" weight="semibold">
            {STRINGS.menuShortcuts}
          </Text>
        </View>
        <View style={m.grid}>
          <Grid columns={isLargeText ? 1 : 2} gap={3}>
            <Shortcut
              label={STRINGS.menuFriends}
              icon="person"
              onPress={nav.openFriends}
              count={pending}
              id="social-menu-friends"
            />
            <Shortcut
              label={STRINGS.menuSaved}
              icon="bookmarkFill"
              onPress={nav.openSaved}
              id="social-menu-saved"
            />
            <Shortcut
              label={STRINGS.menuGroups}
              icon="social:groups"
              onPress={() => nav.openTab('GroupsTab')}
              id="social-menu-groups"
            />
            <Shortcut
              label={STRINGS.menuMarketplace}
              icon="social:store"
              onPress={() => nav.openTab('MarketplaceTab')}
              id="social-menu-marketplace"
            />
            <Shortcut
              label={STRINGS.menuMemories}
              icon="social:memories"
              onPress={() => notify(STRINGS.notInDemo)}
              id="social-menu-memories"
            />
            <Shortcut
              label={STRINGS.menuEvents}
              icon="calendar"
              onPress={() => notify(STRINGS.notInDemo)}
              id="social-menu-events"
            />
          </Grid>
        </View>
        <View style={[m.rowsSection, m.surface]}>
          <Item
            {...FULL_WIDTH_ROW}
            label={STRINGS.menuSettings}
            startContent={<ItemGlyph icon="social:settings" tone="gray" />}
            onClick={() => notify(STRINGS.notInDemo)}
            id="social-menu-settings"
          />
          <Item
            {...FULL_WIDTH_ROW}
            label={STRINGS.menuHelp}
            startContent={<ItemGlyph icon="social:help" tone="gray" />}
            onClick={() => notify(STRINGS.notInDemo)}
            id="social-menu-help"
          />
        </View>
      </ScrollView>
    </View>
  );
}

export function FriendsScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const m = useMenuStyles();
  const nav = useSocialNav();
  const notify = useNotify();
  const scroll = useScreenScrollProps();
  const {state, dispatch} = useSocialStore();
  const friends = PEOPLE.slice(1, 14);
  return (
    <View style={s.screen} testID="social-friends" collapsable={false}>
      <ScrollView {...scroll}>
        <View style={s.section}>
          <Text type="label" weight="semibold">
            {STRINGS.friendRequests}
          </Text>
        </View>
        {FRIEND_REQUESTS.map(item => {
          const who = person(item.personId);
          const answer = state.requests[item.id];
          return (
            <View
              key={item.id}
              style={m.request}
              testID={`social-request-${item.id}`}>
              <Avatar name={who.name} size={72} tooltip={false} />
              <View style={m.requestWords}>
                <Text weight="semibold">{who.name}</Text>
                <Text type="supporting" color="secondary">
                  {answer
                    ? answer === 'confirmed'
                      ? STRINGS.friendConfirmed
                      : STRINGS.friendDeleted
                    : `${formatMessage(STRINGS.friendMutual, {count: item.mutual})} · ${shortAgo(item.minutesAgo)}`}
                </Text>
                {answer ? null : (
                  <View style={m.requestActions}>
                    <View style={m.requestAction}>
                      <Button
                        label={STRINGS.friendConfirm}
                        variant="primary"
                        size="sm"
                        width="fill"
                        onClick={() => {
                          dispatch({
                            type: 'answerRequest',
                            id: item.id,
                            answer: 'confirmed',
                          });
                          notify(STRINGS.friendConfirmed);
                        }}
                        id={`social-request-${item.id}-confirm`}
                      />
                    </View>
                    <View style={m.requestAction}>
                      <Button
                        label={STRINGS.friendDelete}
                        variant="secondary"
                        size="sm"
                        width="fill"
                        onClick={() =>
                          dispatch({
                            type: 'answerRequest',
                            id: item.id,
                            answer: 'deleted',
                          })
                        }
                        id={`social-request-${item.id}-delete`}
                      />
                    </View>
                  </View>
                )}
              </View>
            </View>
          );
        })}
        <View style={s.section}>
          <Text type="label" weight="semibold">
            {STRINGS.friendAll}
          </Text>
        </View>
        <View style={m.surface}>
          {friends.map(who => (
            <Item
              {...FULL_WIDTH_ROW}
              key={who.id}
              label={who.name}
              description={who.city}
              startContent={
                <Avatar name={who.name} size={40} tooltip={false} />
              }
              onClick={() => nav.openProfile(who.id)}
              id={`social-friend-${who.id}`}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

export function SavedScreen(): React.JSX.Element {
  const s = useScreenStyles();
  const m = useMenuStyles();
  const nav = useSocialNav();
  const scroll = useScreenScrollProps();
  const {state, findPost} = useSocialStore();
  const posts = Object.keys(state.saved)
    .filter(id => state.saved[id])
    .map(id => findPost(id))
    .filter(post => post !== undefined);
  const listings = LISTINGS.filter(item => state.savedListings[item.id]);
  return (
    <View style={s.screen} testID="social-saved" collapsable={false}>
      <ScrollView {...scroll}>
        {posts.length === 0 && listings.length === 0 ? (
          <View style={s.section} testID="social-saved-empty">
            <Text weight="semibold">{STRINGS.savedEmpty}</Text>
            <Text color="secondary">{STRINGS.savedEmptyBody}</Text>
          </View>
        ) : null}
        {posts.length ? (
          <View style={s.section}>
            <Text type="label" weight="semibold">
              {STRINGS.savedPosts}
            </Text>
          </View>
        ) : null}
        {posts.map(post => (
          <View key={post.id}>
            <FeedItem post={post} />
            <FeedSeparator />
          </View>
        ))}
        {listings.length ? (
          <View style={s.section}>
            <Text type="label" weight="semibold">
              {STRINGS.savedListings}
            </Text>
          </View>
        ) : null}
        <View style={m.surface}>
          {listings.map(item => (
            <Item
              {...FULL_WIDTH_ROW}
              key={item.id}
              label={item.title}
              description={`${formatPrice(item.price)} · ${item.city}`}
              startContent={<ItemGlyph icon="social:store" tone="teal" />}
              onClick={() => nav.openListing(item.id)}
              id={`social-saved-listing-${item.id}`}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
