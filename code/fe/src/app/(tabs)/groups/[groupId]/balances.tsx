import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { ArrowLeftRight, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import {
  Card,
  ErrorMessage,
  IconTile,
  ListRow,
  Loading,
  Screen,
  SectionLabel
} from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { ledgerBalancesQuery } from '@/features/balances/api';
import { LedgerBalanceCards } from '@/features/balances/components/ledger-balance-cards';
import { groupMembersQuery, groupQuery } from '@/features/groups/api';
import { LedgerActions } from '@/features/ledger/components/ledger-actions';

export default function GroupBalancesScreen() {
  const { t } = useTranslation(['groups', 'common', 'balances', 'settlements']);
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const balances = useQuery(ledgerBalancesQuery(groupId));
  const group = useQuery(groupQuery(groupId));
  const profile = useQuery(profileQuery);
  const canRecord =
    group.data?.status === 'ACTIVE' && group.data.membershipStatus === 'ACTIVE';
  const members = useQuery({
    ...groupMembersQuery(groupId),
    enabled: canRecord
  });
  const active =
    members.data?.filter((member) => member.status === 'ACTIVE') ?? [];

  if (balances.isLoading || group.isLoading || profile.isLoading)
    return <Loading />;
  if (
    balances.error ||
    group.error ||
    profile.error ||
    !balances.data ||
    !group.data ||
    !profile.data
  )
    return (
      <Screen>
        <ErrorMessage
          error={
            balances.error ??
            group.error ??
            profile.error ??
            new Error(t('groupBalancesAreUnavailable'))
          }
        />
      </Screen>
    );

  return (
    <Screen
      footer={
        canRecord &&
        members.isSuccess &&
        active.length >= 2 &&
        balances.data.members.some((member) => member.netMinor !== '0') ? (
          <LedgerActions
            draft={{
              ledgerId: groupId,
              ledgerName: group.data.name,
              currentUserId: profile.data.id,
              displayCurrency: profile.data.displayCurrency,
              members: active.map(({ userId, displayName }) => ({
                userId,
                displayName
              }))
            }}
            balances={balances.data}
            paymentLabel={t('settlements:recordPayment')}
          />
        ) : undefined
      }
    >
      {members.error ? <ErrorMessage error={members.error} /> : null}
      <Text accessibilityRole="header" className="text-2xl font-semibold">
        {group.data.name}
      </Text>
      <Stack.Screen
        options={{ title: t('balances'), headerTitleAlign: 'center' }}
      />
      <SectionLabel>{t('balances:byPerson')}</SectionLabel>
      <Card className="px-4">
        <LedgerBalanceCards
          balances={balances.data}
          canRemind={canRecord}
          currentUserId={profile.data.id}
          displayCurrency={profile.data.displayCurrency}
          ledgerName={group.data.name}
        />
      </Card>
      <Card className="px-4">
        <ListRow
          href={{
            pathname: '/groups/[groupId]/simplified-debts',
            params: { groupId }
          }}
          accessibilityLabel={t('balances:suggestedPayments')}
          title={t('balances:suggestedPayments')}
          subtitle={t('whoPaysWhom')}
          leading={<IconTile icon={ArrowLeftRight} />}
          trailing={
            <Icon as={ChevronRight} size={20} className="text-primary" />
          }
        />
      </Card>
      <Text className="text-[15px] leading-[22px] text-muted-foreground">
        {t('balances:howCalculated')}
      </Text>
    </Screen>
  );
}
