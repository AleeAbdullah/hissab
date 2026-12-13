import { useQuery } from '@tanstack/react-query';
import { useNavigation } from 'expo-router/react-navigation';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Icons } from '@/components/icons';
import {
  Avatar,
  Card,
  ErrorMessage,
  ListRow,
  Loading,
  Screen,
  SectionLabel
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { connectionsQuery } from '@/features/connections/api';
import { groupMembersQuery, groupsQuery } from '@/features/groups/api';
import type { LedgerDraft } from '@/features/ledger/draft';

export function ExpenseLedgerPicker({
  onChange
}: {
  onChange: (draft: LedgerDraft) => void;
}) {
  const { t } = useTranslation(['expenses', 'groups', 'common']);
  const navigation = useNavigation();
  const [groupId, setGroupId] = useState('');
  const profile = useQuery(profileQuery);
  const groups = useQuery({ ...groupsQuery, staleTime: 0 });
  const connections = useQuery({ ...connectionsQuery, staleTime: 0 });
  const eligible = (groups.isSuccess ? groups.data : []).filter(
    (group) =>
      group.status === 'ACTIVE' &&
      group.membershipStatus === 'ACTIVE' &&
      group.memberCount >= 2
  );
  const friends = connections.isSuccess ? connections.data : [];
  const group = eligible.find((item) => item.id === groupId);
  const members = useQuery({
    ...groupMembersQuery(groupId),
    enabled: Boolean(group),
    staleTime: 0
  });
  const user = profile.isSuccess ? profile.data : null;
  const loading =
    profile.isLoading ||
    groups.isFetching ||
    connections.isFetching ||
    (group && members.isFetching);
  const error =
    profile.error ?? groups.error ?? connections.error ?? members.error;

  // Fetch just the selected group's current members. Balances can include former members.
  const active = members.data?.filter((member) => member.status === 'ACTIVE');
  const ready =
    group &&
    user &&
    !loading &&
    members.isSuccess &&
    members.isFetchedAfterMount &&
    active &&
    active.length >= 2 &&
    active.some((member) => member.userId === user.id);
  useEffect(() => {
    if (!ready) return;
    onChange({
      ledgerId: group.id,
      ledgerName: group.name,
      currentUserId: user.id,
      displayCurrency: user.displayCurrency,
      members: active.map(({ userId, displayName }) => ({
        userId,
        displayName
      }))
    });
  }, [ready, group, user, active, onChange]);

  if (loading || ready) return <Loading />;
  const chevron = (
    <Icon as={Icons.chevronRight} size={18} className="text-muted-foreground" />
  );
  return (
    <Screen>
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-2xl font-semibold">
          {t('whoIsSharing')}
        </Text>
        <Text className="text-[15px] leading-[22px] text-muted-foreground">
          {t(
            !error && !eligible.length && !friends.length
              ? 'addPeopleFirst'
              : 'chooseGroupOrFriend'
          )}
        </Text>
      </View>
      {error || groupId ? (
        <View className="gap-3">
          <ErrorMessage
            error={error ?? new Error(t('groups:groupUnavailable'))}
          />
          <Button
            variant="outline"
            onPress={() => {
              if (group) void members.refetch();
              else setGroupId('');
              if (profile.error) void profile.refetch();
              void groups.refetch();
              void connections.refetch();
            }}
          >
            <Text>{t('common:tryAgain')}</Text>
          </Button>
        </View>
      ) : null}
      {user && eligible.length ? (
        <View className="gap-1">
          <SectionLabel>{t('groups:groups')}</SectionLabel>
          <Card className="px-4">
            {eligible.map((item, index) => (
              <ListRow
                key={item.id}
                title={item.name}
                subtitle={t('groups:memberCount', {
                  count: item.memberCount
                })}
                leading={<Avatar name={item.name} />}
                trailing={chevron}
                divided={index > 0}
                onPress={() => {
                  if (item.id === groupId) void members.refetch();
                  else setGroupId(item.id);
                }}
              />
            ))}
          </Card>
        </View>
      ) : null}
      {user && friends.length ? (
        <View className="gap-1">
          <SectionLabel>{t('groups:friends')}</SectionLabel>
          <Card className="px-4">
            {friends.map((friend, index) => (
              <ListRow
                key={friend.ledgerId}
                title={friend.displayName}
                leading={<Avatar name={friend.displayName} />}
                trailing={chevron}
                divided={index > 0}
                onPress={() =>
                  onChange({
                    ledgerId: friend.ledgerId,
                    ledgerName: friend.displayName,
                    currentUserId: user.id,
                    displayCurrency: user.displayCurrency,
                    members: [
                      { userId: user.id, displayName: user.displayName },
                      {
                        userId: friend.userId,
                        displayName: friend.displayName
                      }
                    ]
                  })
                }
              />
            ))}
          </Card>
        </View>
      ) : null}
      <Button
        variant="link"
        role="link"
        onPress={() =>
          navigation
            .getParent()
            ?.navigate(
              '(tabs)',
              { screen: 'groups', params: { screen: 'index', pop: true } },
              { pop: true }
            )
        }
      >
        <Text className="shrink text-center">
          {t('manageGroupsAndFriends')}
        </Text>
      </Button>
    </Screen>
  );
}
