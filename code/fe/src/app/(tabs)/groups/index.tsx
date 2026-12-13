import { useMutation, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { UsersRound } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useColorScheme, View } from 'react-native';

import type { DisplayCurrency, Group, UserBalances } from '@/api/contracts';
import { queryClient } from '@/api/query-client';
import { Icons } from '@/components/icons';
import {
  Avatar,
  Card,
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
import {
  notificationInboxQueryKey,
  profileQuery
} from '@/features/account/api';
import { userBalancesQuery } from '@/features/balances/api';
import {
  NetBalance,
  netBalanceLabel
} from '@/features/balances/components/net-balance';
import { connectionsQuery } from '@/features/connections/api';
import {
  acceptGroupInvitation,
  declineGroupInvitation,
  groupsQuery,
  incomingGroupInvitationsQuery
} from '@/features/groups/api';
import { GroupInvitationCard } from '@/features/groups/components/group-invitation-card';
import { homeQuery } from '@/features/home/api';
import { isolate } from '@/i18n';

export default function GroupsScreen() {
  const { t } = useTranslation(['groups', 'common']);
  const dark = useColorScheme() === 'dark';
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const groups = useQuery(groupsQuery);
  const invitations = useQuery(incomingGroupInvitationsQuery);
  const balances = useQuery(userBalancesQuery);
  const profile = useQuery(profileQuery);
  const connections = useQuery(connectionsQuery);
  const resolving = useRef(false);
  const resolveInvitation = useMutation({
    mutationFn: ({
      groupId,
      response
    }: {
      groupId: string;
      response: 'accept' | 'decline';
    }) =>
      response === 'accept'
        ? acceptGroupInvitation(groupId)
        : declineGroupInvitation(groupId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: groupsQuery.queryKey }),
        queryClient.invalidateQueries({
          queryKey: incomingGroupInvitationsQuery.queryKey
        }),
        queryClient.invalidateQueries({ queryKey: homeQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: userBalancesQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ['activity'] }),
        queryClient.invalidateQueries({ queryKey: notificationInboxQueryKey })
      ]);
    },
    onSettled: () => {
      resolving.current = false;
    }
  });
  const respond = (groupId: string, response: 'accept' | 'decline') => {
    if (resolving.current) return;
    resolving.current = true;
    resolveInvitation.mutate({ groupId, response });
  };
  const filtered = (groups.data ?? []).filter((group) =>
    group.name.toLowerCase().includes(query)
  );
  const past = filtered.filter(
    (group) => group.status === 'ARCHIVED' || group.membershipStatus === 'LEFT'
  );
  const active = filtered.filter((group) => !past.includes(group));
  const friendCount = connections.data?.length;
  const direct = (balances.data?.ledgers ?? [])
    .filter(
      (row) => row.ledgerType === 'DIRECT' && row.ledgerStatus === 'ACTIVE'
    )
    .map((row) => BigInt(row.netMinor));
  const directTotals = [
    direct.filter((net) => net < 0n),
    direct.filter((net) => net > 0n)
  ]
    .map((side) => side.reduce((sum, net) => sum + net, 0n))
    .filter((net) => net !== 0n);
  const friendSummary =
    friendCount === undefined
      ? undefined
      : friendCount
        ? t('friendCount', { count: friendCount })
        : t('splitWithOne');
  const groupRows = (list: Group[]) =>
    list.map((group, index) => (
      <GroupRow
        key={group.id}
        group={group}
        balances={balances.data}
        currency={profile.data?.displayCurrency}
        divided={index > 0}
      />
    ));

  return (
    <>
      <Stack.Screen
        options={{
          headerSearchBarOptions:
            groups.data?.length || search
              ? {
                  placeholder: t('searchGroups'),
                  placement: 'stacked',
                  hideWhenScrolling: false,
                  autoCapitalize: 'none',
                  onChangeText: (event) => setSearch(event.nativeEvent.text)
                }
              : undefined,
          headerRight:
            groups.data?.length || groups.error
              ? () => (
                  <Link href="/group-new" asChild>
                    <Button size="compact" variant="ghost" role="link">
                      <Icon as={Icons.add} size={18} className="text-primary" />
                      <Text className="text-primary">{t('createGroup')}</Text>
                    </Button>
                  </Link>
                )
              : undefined
        }}
      />
      {groups.isLoading || invitations.isLoading ? (
        <Loading />
      ) : (
        <Screen>
          {groups.error ||
          invitations.error ||
          balances.error ||
          profile.error ||
          connections.error ||
          resolveInvitation.error ? (
            <ErrorMessage
              error={
                groups.error ??
                invitations.error ??
                balances.error ??
                profile.error ??
                connections.error ??
                resolveInvitation.error
              }
            />
          ) : null}
          {!query && (active.length > 0 || Boolean(friendCount)) ? (
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {t('openToAdd')}
            </Text>
          ) : null}
          {/* Stays visible while searching, so people are still one tap away. */}
          <Card className="px-4">
            <ListRow
              href="/groups/friends"
              title={t('friends')}
              subtitle={friendSummary}
              accessibilityLabel={t('rowLabel', {
                name: t('friends'),
                summary: isolate(friendSummary ?? ''),
                balance: isolate(
                  directTotals
                    .map((net) =>
                      netBalanceLabel(
                        net.toString(),
                        profile.data?.displayCurrency
                      )
                    )
                    .filter(Boolean)
                    .join(' · ')
                )
              })}
              leading={<IconTile icon={UsersRound} />}
              trailing={
                <View className="flex-row items-center gap-2">
                  {directTotals.length ? (
                    <View className="gap-2">
                      {directTotals.map((net) => (
                        <NetBalance
                          key={net.toString()}
                          netMinor={net.toString()}
                          currency={profile.data?.displayCurrency}
                        />
                      ))}
                    </View>
                  ) : null}
                  <Icon
                    as={Icons.chevronRight}
                    size={20}
                    className="text-primary"
                  />
                </View>
              }
            />
          </Card>
          {invitations.data?.length ? (
            <View className="gap-3">
              <SectionLabel>{t('invitations')}</SectionLabel>
              {invitations.data.map((invitation) => (
                <GroupInvitationCard
                  key={invitation.groupId}
                  invitation={invitation}
                  disabled={resolveInvitation.isPending}
                  loading={
                    resolveInvitation.isPending &&
                    resolveInvitation.variables?.groupId === invitation.groupId
                  }
                  onAccept={() => respond(invitation.groupId, 'accept')}
                  onDecline={() => respond(invitation.groupId, 'decline')}
                />
              ))}
            </View>
          ) : null}
          {filtered.length ? (
            <>
              {active.length ? (
                <View className="gap-1">
                  <SectionLabel>{t('groups2')}</SectionLabel>
                  <Card className="px-4">{groupRows(active)}</Card>
                </View>
              ) : null}
              {past.length ? (
                <View className="gap-1">
                  <SectionLabel>{t('pastGroups')}</SectionLabel>
                  <Card className="px-4">{groupRows(past)}</Card>
                </View>
              ) : null}
            </>
          ) : groups.isSuccess ? (
            query ? (
              <Text
                selectable
                className="py-6 text-center text-muted-foreground"
              >
                {t('noGroupsMatchYourSearch')}
              </Text>
            ) : (
              <View className="gap-2">
                <SectionLabel>{t('groups2')}</SectionLabel>
                <Card className="items-center gap-3 p-4">
                  <Image
                    source={
                      dark
                        ? require('@/assets/images/welcome/shared-dark.png')
                        : require('@/assets/images/welcome/shared.png')
                    }
                    accessible={false}
                    contentFit="contain"
                    style={{ width: 174, height: 122 }}
                  />
                  <Text
                    className="text-center text-xl font-semibold leading-[26px]"
                    accessibilityRole="header"
                  >
                    {t('firstGroup')}
                  </Text>
                  <Text
                    selectable
                    className="text-center text-[15px] leading-[22px] text-muted-foreground"
                  >
                    {t('noGroupsYetCreateOneToStartASharedLedger')}
                  </Text>
                  <Link href="/group-new" asChild>
                    <Button role="link" className="mt-1 w-full">
                      <Icon
                        as={Icons.add}
                        size={20}
                        className="text-primary-foreground"
                      />
                      <Text>{t('createGroup')}</Text>
                    </Button>
                  </Link>
                </Card>
              </View>
            )
          ) : null}
        </Screen>
      )}
    </>
  );
}

function GroupRow({
  group,
  balances,
  currency,
  divided
}: {
  group: Group;
  balances?: UserBalances;
  currency?: DisplayCurrency;
  divided: boolean;
}) {
  const { t } = useTranslation(['groups', 'common']);
  const netMinor = balances?.ledgers.find(
    (ledger) => ledger.ledgerId === group.id
  )?.netMinor;
  const subtitle = t(
    group.status === 'ARCHIVED'
      ? 'archivedMembers'
      : group.membershipStatus === 'LEFT'
        ? 'leftMembers'
        : 'memberCount',
    { count: group.memberCount }
  );
  return (
    <ListRow
      href={{ pathname: '/groups/[groupId]', params: { groupId: group.id } }}
      title={group.name}
      subtitle={subtitle}
      divided={divided}
      accessibilityLabel={t('rowLabel', {
        name: isolate(group.name),
        summary: isolate(subtitle),
        balance: isolate(netBalanceLabel(netMinor, currency) ?? '')
      })}
      leading={<Avatar name={group.name} />}
      trailing={
        <View className="flex-row items-center gap-2">
          <NetBalance netMinor={netMinor} currency={currency} />
          <Icon
            as={Icons.chevronRight}
            size={18}
            className="text-muted-foreground"
          />
        </View>
      }
    />
  );
}
