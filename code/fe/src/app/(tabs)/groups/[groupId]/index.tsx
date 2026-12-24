import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { ChevronRight, Settings } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View, useColorScheme, useWindowDimensions } from 'react-native';

import { Avatar, Card, ErrorMessage, Loading, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { ledgerBalancesQuery } from '@/features/balances/api';
import {
  groupInvitationsQuery,
  groupMembersQuery,
  groupQuery
} from '@/features/groups/api';
import { LedgerActions } from '@/features/ledger/components/ledger-actions';
import { LedgerActivity } from '@/features/ledger/components/ledger-activity';
import { LedgerBalancePanel } from '@/features/ledger/components/ledger-balance-panel';
import { isolate } from '@/i18n';

export default function GroupDetailScreen() {
  const { t } = useTranslation(['groups', 'common']);
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { fontScale } = useWindowDimensions();
  const group = useQuery(groupQuery(groupId));
  const balances = useQuery(ledgerBalancesQuery(groupId));
  const profile = useQuery(profileQuery);
  const members = useQuery(groupMembersQuery(groupId));
  const dark = useColorScheme() === 'dark';
  const canManage =
    group.data?.status === 'ACTIVE' && group.data.membershipStatus === 'ACTIVE';
  const active = (members.data ?? []).filter(
    (member) => member.status === 'ACTIVE'
  );
  const invitations = useQuery({
    ...groupInvitationsQuery(groupId),
    enabled: canManage && members.isSuccess && active.length === 1
  });
  const waiting =
    active.length === 1 &&
    invitations.isSuccess &&
    Boolean(invitations.data?.length);
  if (
    group.isLoading ||
    profile.isLoading ||
    members.isLoading ||
    balances.isLoading
  )
    return <Loading />;
  if (
    group.error ||
    profile.error ||
    members.error ||
    balances.error ||
    !group.data ||
    !profile.data ||
    !members.data ||
    !balances.data
  )
    return (
      <Screen>
        <ErrorMessage
          error={
            group.error ??
            profile.error ??
            members.error ??
            balances.error ??
            new Error(t('groupUnavailable'))
          }
        />
        <Button
          variant="outline"
          onPress={() => {
            void group.refetch();
            void profile.refetch();
            void members.refetch();
            void balances.refetch();
          }}
        >
          <Text>{t('retry')}</Text>
        </Button>
      </Screen>
    );
  const draft = {
    ledgerId: groupId,
    ledgerName: group.data.name,
    currentUserId: profile.data.id,
    displayCurrency: profile.data.displayCurrency,
    members: active.map((member) => ({
      userId: member.userId,
      displayName: member.displayName
    }))
  };
  return (
    <Screen
      footer={
        canManage ? (
          active.length < 2 ? (
            <View className="gap-1">
              {waiting ? (
                <Link
                  href={{
                    pathname: '/groups/[groupId]/members',
                    params: { groupId }
                  }}
                  asChild
                >
                  <Button variant="outline" role="link">
                    <Text>{t('viewInvites')}</Text>
                  </Button>
                </Link>
              ) : null}
              <Link
                href={{
                  pathname: '/groups/[groupId]/invite',
                  params: { groupId }
                }}
                asChild
              >
                <Button variant={waiting ? 'link' : 'default'} role="link">
                  <Text>{t(waiting ? 'inviteMore' : 'inviteMembers')}</Text>
                </Button>
              </Link>
            </View>
          ) : (
            <LedgerActions draft={draft} balances={balances.data} />
          )
        ) : undefined
      }
    >
      <Stack.Screen
        options={{
          title: group.data.name,
          headerTitle: () => <View />,
          headerBackVisible: true,
          headerRight: canManage
            ? () => (
                <Link
                  href={{
                    pathname: '/groups/[groupId]/settings',
                    params: { groupId }
                  }}
                  asChild
                >
                  <Button
                    className="w-12 px-0"
                    variant="ghost"
                    role="link"
                    accessibilityLabel={t('groupSettings')}
                  >
                    <Icon as={Settings} size={22} className="text-primary" />
                  </Button>
                </Link>
              )
            : undefined
        }}
      />
      <View
        className={
          fontScale >= 1.3
            ? 'items-start gap-3 py-2'
            : 'flex-row items-center gap-4 py-2'
        }
      >
        <Avatar name={group.data.name} large />
        <View
          className={fontScale >= 1.3 ? 'w-full gap-1' : 'min-w-0 flex-1 gap-1'}
        >
          <Text
            selectable
            accessibilityRole="header"
            className="text-[32px] font-semibold leading-[38px]"
          >
            {group.data.name}
          </Text>
          <View className="flex-row flex-wrap items-center gap-x-3">
            <Link
              href={{
                pathname: '/groups/[groupId]/members',
                params: { groupId }
              }}
              asChild
            >
              <Button
                variant="link"
                size="compact"
                role="link"
                className="justify-start self-start px-0"
              >
                <Text>
                  {t(
                    group.data.status === 'ARCHIVED'
                      ? 'archivedMembers'
                      : group.data.membershipStatus === 'LEFT'
                        ? 'leftMembers'
                        : 'memberCount',
                    { count: active.length }
                  )}
                </Text>
                <Icon as={ChevronRight} size={18} className="text-primary" />
              </Button>
            </Link>
            {canManage && active.length >= 2 ? (
              <Link
                href={{
                  pathname: '/groups/[groupId]/invite',
                  params: { groupId }
                }}
                asChild
              >
                <Button
                  variant="outline"
                  size="compact"
                  role="link"
                  accessibilityLabel={t('inviteMembers')}
                >
                  <Text>{t('invite2')}</Text>
                </Button>
              </Link>
            ) : null}
          </View>
        </View>
      </View>
      {canManage && active.length === 1 && invitations.error ? (
        <ErrorMessage error={invitations.error} />
      ) : null}
      <LedgerActivity
        displayCurrency={profile.data.displayCurrency}
        ledgerId={groupId}
        ledgerName={group.data.name}
        members={members.data}
        currentUserId={profile.data.id}
        emptyState={
          canManage &&
          !balances.data.members.some(
            (member) => BigInt(member.netMinor) !== 0n
          ) &&
          (active.length >= 2 || invitations.isSuccess) ? (
            <Card className="items-center gap-3 p-4">
              <Image
                accessible={false}
                contentFit="contain"
                style={{ width: 148, height: 104 }}
                source={
                  waiting
                    ? dark
                      ? require('@/assets/images/welcome/mail-dark.png')
                      : require('@/assets/images/welcome/mail.png')
                    : active.length === 1
                      ? dark
                        ? require('@/assets/images/welcome/shared-dark.png')
                        : require('@/assets/images/welcome/shared.png')
                      : dark
                        ? require('@/assets/images/welcome/receipt-dark.png')
                        : require('@/assets/images/welcome/receipt.png')
                }
              />
              <Text
                className="text-center text-xl font-semibold leading-[26px]"
                accessibilityRole="header"
              >
                {waiting
                  ? invitations.data?.length === 1
                    ? t('waitingFor', {
                        name: isolate(invitations.data[0].userDisplayName)
                      })
                    : t('waitingForInvites')
                  : active.length === 1
                    ? t('whoJoins')
                    : t('firstExpense')}
              </Text>
              <Text className="text-center text-[15px] leading-[22px] text-muted-foreground">
                {t(
                  waiting
                    ? 'afterInvite'
                    : active.length === 1
                      ? 'sharedRecordsNeedAtLeastTwoActiveMembersInvitedPeople'
                      : 'firstExpenseHint'
                )}
              </Text>
            </Card>
          ) : null
        }
      >
        <LedgerBalancePanel
          balances={balances.data}
          draft={draft}
          canRecord={canManage && active.length >= 2}
        />
      </LedgerActivity>
    </Screen>
  );
}
