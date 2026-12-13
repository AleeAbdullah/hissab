import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Stack } from 'expo-router/stack';
import { ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  Avatar,
  Card,
  ErrorMessage,
  ListRow,
  Loading,
  Notice,
  Screen
} from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { ledgerBalancesQuery } from '@/features/balances/api';
import { simplifyLedgerBalances } from '@/features/balances/simplify';
import { groupMembersQuery, groupQuery } from '@/features/groups/api';
import { LedgerActions } from '@/features/ledger/components/ledger-actions';
import { useLedgerDraft } from '@/features/ledger/draft';
import { isolate } from '@/i18n';
import { formatMinorAmount, minorToInput } from '@/lib/money';

export default function SimplifiedDebtsScreen() {
  const { t } = useTranslation(['groups', 'common', 'balances', 'settlements']);
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { startDraft } = useLedgerDraft();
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

  if (balances.isLoading || profile.isLoading || group.isLoading)
    return <Loading />;
  if (
    balances.error ||
    profile.error ||
    group.error ||
    !group.data ||
    !balances.data ||
    !profile.data
  )
    return (
      <Screen>
        <ErrorMessage
          error={
            balances.error ??
            group.error ??
            profile.error ??
            new Error(t('simplifiedDebtsAreUnavailable'))
          }
        />
      </Screen>
    );

  const payments = simplifyLedgerBalances(balances.data.members);
  if (!payments)
    return (
      <Screen>
        <ErrorMessage error={new Error(t('groupBalancesDoNotAddUpToZero'))} />
      </Screen>
    );

  const draft =
    canRecord && members.isSuccess && active.length >= 2 && payments.length > 0
      ? {
          ledgerId: groupId,
          ledgerName: group.data.name,
          currentUserId: profile.data.id,
          displayCurrency: profile.data.displayCurrency,
          members: active.map(({ userId, displayName }) => ({
            userId,
            displayName
          }))
        }
      : null;
  return (
    <Screen
      footer={
        draft ? (
          <LedgerActions
            draft={draft}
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
      <Stack.Screen options={{ title: t('balances:suggestedPayments') }} />
      {payments.length ? (
        <Card className="px-4">
          {payments.map((payment, index) => {
            const available =
              draft &&
              draft.members.some((m) => m.userId === payment.fromUserId) &&
              draft.members.some((m) => m.userId === payment.toUserId);
            const payer =
              payment.fromUserId === profile.data.id
                ? t('you')
                : payment.fromDisplayName;
            const recipient =
              payment.toUserId === profile.data.id
                ? t('you2')
                : payment.toDisplayName;
            return (
              <ListRow
                key={`${payment.fromUserId}:${payment.toUserId}`}
                divided={index > 0}
                role="link"
                onPress={
                  available
                    ? () => {
                        startDraft({
                          ...draft,
                          settlement: {
                            amount: minorToInput(payment.amountMinor),
                            fromUserId: payment.fromUserId,
                            toUserId: payment.toUserId
                          }
                        });
                        router.push('/settlement');
                      }
                    : undefined
                }
                leading={<Avatar name={payment.fromDisplayName} />}
                title={t(
                  payment.fromUserId === profile.data.id
                    ? 'youPay'
                    : payment.toUserId === profile.data.id
                      ? 'paysYou'
                      : 'personPays',
                  { name: isolate(payer), recipient: isolate(recipient) }
                )}
                trailing={
                  <View className="shrink flex-row items-center gap-2">
                    <Text
                      selectable
                      className="text-base font-semibold tabular-nums leading-[22px]"
                    >
                      {formatMinorAmount(
                        payment.amountMinor,
                        profile.data.displayCurrency
                      )}
                    </Text>
                    {available ? (
                      <Icon
                        as={ChevronRight}
                        size={18}
                        className="text-primary"
                      />
                    ) : null}
                  </View>
                }
              />
            );
          })}
        </Card>
      ) : (
        <Notice title={t('everyoneIsSettled')}>
          {t('noSuggestedPaymentsAreNeededForThisGroup')}
        </Notice>
      )}
      {payments.length ? (
        <Text
          selectable
          className="text-[13px] leading-[18px] text-muted-foreground"
        >
          {t('balances:readOnly')}
        </Text>
      ) : null}
    </Screen>
  );
}
