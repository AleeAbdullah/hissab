import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { ChevronRight, Plus, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useColorScheme, View } from 'react-native';

import {
  Avatar,
  ErrorMessage,
  IconTile,
  ListRow,
  Loading,
  Screen,
  SectionLabel
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { userBalancesQuery } from '@/features/balances/api';
import {
  NetBalance,
  netBalanceLabel
} from '@/features/balances/components/net-balance';
import {
  connectionsQuery,
  pendingRequestsQuery
} from '@/features/connections/api';
import { isolate } from '@/i18n';

export default function FriendsScreen() {
  const { t } = useTranslation(['connections', 'common']);
  const dark = useColorScheme() === 'dark';
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const connections = useQuery(connectionsQuery);
  const requests = useQuery(pendingRequestsQuery);
  const balances = useQuery(userBalancesQuery);
  const profile = useQuery(profileQuery);
  const currency = profile.data?.displayCurrency;
  const filtered = (connections.data ?? []).filter((friend) =>
    `${friend.displayName} ${friend.email ?? ''}`.toLowerCase().includes(query)
  );
  const pending = (requests.data ?? []).filter(
    (request) => request.status === 'PENDING'
  );
  const incoming = pending.filter(
    (request) => request.direction === 'incoming'
  ).length;
  const sent = pending.length - incoming;
  const requestSummary =
    incoming && sent
      ? t('requestSummary', { incoming, sent })
      : incoming
        ? t('waitingForYou', { count: incoming })
        : sent
          ? t('sent', { count: sent })
          : '';

  return (
    <>
      <Stack.Screen
        options={{
          headerSearchBarOptions:
            connections.data?.length || search
              ? {
                  placeholder: t('search'),
                  placement: 'stacked',
                  hideWhenScrolling: false,
                  autoCapitalize: 'none',
                  onChangeText: (event) => setSearch(event.nativeEvent.text)
                }
              : undefined,
          headerRight:
            connections.data?.length || connections.error || pending.length
              ? () => (
                  <Link href="/connection-new" asChild>
                    <Button size="compact" variant="ghost" role="link">
                      <Icon as={Plus} size={18} className="text-primary" />
                      <Text className="text-primary">{t('addFriend')}</Text>
                    </Button>
                  </Link>
                )
              : undefined
        }}
      />
      {connections.isLoading || profile.isLoading ? (
        <Loading />
      ) : (
        <Screen>
          {connections.error ||
          requests.error ||
          balances.error ||
          profile.error ? (
            <ErrorMessage
              error={
                connections.error ??
                requests.error ??
                balances.error ??
                profile.error
              }
            />
          ) : null}
          {pending.length && !query ? (
            <ListRow
              href="/groups/friends/requests"
              title={t('requests')}
              subtitle={requestSummary}
              accessibilityLabel={t('friendRequests', {
                summary: isolate(requestSummary)
              })}
              leading={<IconTile icon={UserPlus} />}
              trailing={
                incoming ? (
                  <View className="min-w-6 items-center rounded-full bg-primary px-2 py-0.5">
                    <Text className="text-xs font-semibold leading-4 text-primary-foreground">
                      {incoming > 99 ? t('overCount', { count: 99 }) : incoming}
                    </Text>
                  </View>
                ) : null
              }
            />
          ) : null}
          {filtered.length ? (
            <View className="gap-1">
              <SectionLabel>{t('directBalances')}</SectionLabel>
              <View>
                {filtered.map((friend, index) => {
                  // A ledger with no records is absent from balances, so it is settled.
                  const netMinor = balances.data
                    ? (balances.data.ledgers.find(
                        (ledger) => ledger.ledgerId === friend.ledgerId
                      )?.netMinor ?? '0')
                    : undefined;
                  return (
                    <ListRow
                      key={friend.userId}
                      title={friend.displayName}
                      subtitle={friend.email ?? undefined}
                      divided={index > 0}
                      accessibilityLabel={t('rowLabel', {
                        name: isolate(friend.displayName),
                        email: isolate(friend.email ?? ''),
                        balance: isolate(
                          netBalanceLabel(netMinor, currency) ?? ''
                        )
                      })}
                      href={{
                        pathname: '/groups/friends/[friendId]',
                        params: {
                          friendId: friend.userId,
                          ledgerId: friend.ledgerId
                        }
                      }}
                      leading={<Avatar name={friend.displayName} />}
                      trailing={
                        <View className="flex-row items-center gap-2">
                          <NetBalance netMinor={netMinor} currency={currency} />
                          <Icon
                            as={ChevronRight}
                            size={18}
                            className="text-muted-foreground"
                          />
                        </View>
                      }
                    />
                  );
                })}
              </View>
              <Text
                selectable
                className="pt-2 text-[13px] leading-[18px] text-muted-foreground"
              >
                {t('groupBalancesArenTIncluded')}
              </Text>
            </View>
          ) : connections.isSuccess ? (
            <View className="items-center gap-3 py-6">
              {!query ? (
                <>
                  <Image
                    source={
                      dark
                        ? require('@/assets/images/welcome/mail-dark.png')
                        : require('@/assets/images/welcome/mail.png')
                    }
                    accessible={false}
                    contentFit="contain"
                    style={{ width: 164, height: 116 }}
                  />
                  <Text
                    accessibilityRole="header"
                    className="text-center text-xl font-semibold leading-[26px]"
                  >
                    {t('addFirstFriend')}
                  </Text>
                </>
              ) : null}
              <Text
                selectable
                className="text-center text-[17px] leading-[23px] text-muted-foreground"
              >
                {query
                  ? t('noFriendsMatchYourSearch')
                  : t('noFriendsYetAddSomeoneByTheExactEmailAddress')}
              </Text>
              {!query ? (
                <Link href="/connection-new" asChild>
                  <Button role="link" className="mt-2 w-full">
                    <Icon
                      as={UserPlus}
                      size={20}
                      className="text-primary-foreground"
                    />
                    <Text>{t('addFriend')}</Text>
                  </Button>
                </Link>
              ) : null}
            </View>
          ) : null}
        </Screen>
      )}
    </>
  );
}
