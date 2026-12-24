import { Link, router } from 'expo-router';
import { ChevronRight, CircleCheck } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { LedgerBalances } from '@/api/contracts';
import { AmountText, Card, ErrorMessage } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { BalanceReminder } from '@/features/balances/components/balance-reminder';
import { simplifyLedgerBalances } from '@/features/balances/simplify';
import { useLedgerDraft, type LedgerDraft } from '@/features/ledger/draft';
import { settleUpDraft } from '@/features/ledger/settle';
import { isolate } from '@/i18n';
import { formatMinorAmount, minorToInput } from '@/lib/money';

export function LedgerBalancePanel({
  balances,
  draft,
  canRecord,
  direct = false
}: {
  balances: LedgerBalances;
  draft: LedgerDraft;
  canRecord: boolean;
  direct?: boolean;
}) {
  const { t } = useTranslation(['ledger', 'common', 'settlements', 'balances']);
  const { startDraft } = useLedgerDraft();
  const own = BigInt(
    balances.members.find((member) => member.userId === draft.currentUserId)
      ?.netMinor ?? '0'
  );
  const others = balances.members.filter(
    (member) => member.userId !== draft.currentUserId
  );
  const candidates = others.filter(
    (member) =>
      draft.members.some((active) => active.userId === member.userId) &&
      (own < 0n ? BigInt(member.netMinor) > 0n : BigInt(member.netMinor) < 0n)
  );
  const openCount = others.filter(
    (member) => BigInt(member.netMinor) !== 0n
  ).length;
  const suggestions = direct ? [] : simplifyLedgerBalances(balances.members);
  const viewerSuggestions = suggestions?.filter(
    (payment) =>
      (payment.fromUserId === draft.currentUserId ||
        payment.toUserId === draft.currentUserId) &&
      draft.members.some((member) => member.userId === payment.fromUserId) &&
      draft.members.some((member) => member.userId === payment.toUserId)
  );
  const direction =
    direct && own !== 0n
      ? own > 0n
        ? t('owesYou', {
            name: isolate(others[0]?.displayName ?? t('yourFriend'))
          })
        : t('youOwe', {
            name: isolate(others[0]?.displayName ?? t('yourFriend'))
          })
      : own > 0n
        ? t('youReOwed')
        : own < 0n
          ? t('youOwe2')
          : t(openCount ? 'yourBalanceSettled' : 'allSettled');
  const canSettle = canRecord && own !== 0n;
  const settle = () => {
    const suggestion =
      viewerSuggestions?.length === 1 ? viewerSuggestions[0] : undefined;
    startDraft({
      ...draft,
      settlement: suggestion
        ? {
            amount: minorToInput(suggestion.amountMinor),
            fromUserId: suggestion.fromUserId,
            toUserId: suggestion.toUserId
          }
        : settleUpDraft(balances, draft, direct)
    });
    router.push({
      pathname: '/settlement',
      params: {
        groupId: direct ? undefined : draft.ledgerId,
        friendId: direct ? others[0]?.userId : undefined
      }
    });
  };
  return (
    <Card>
      <View className="gap-3 p-4">
        <View className="flex-row items-center gap-2">
          {own === 0n ? (
            <Icon as={CircleCheck} size={20} className="text-positive" />
          ) : null}
          <View className="min-w-0 flex-1 gap-1">
            <Text selectable className="text-base font-semibold">
              {direction}
            </Text>
            {own !== 0n ? (
              <AmountText
                className={`text-[32px] font-semibold leading-[38px] ${own > 0n ? 'text-positive' : 'text-destructive'}`}
              >
                {formatMinorAmount(
                  (own < 0n ? -own : own).toString(),
                  draft.displayCurrency
                )}
              </AmountText>
            ) : null}
          </View>
          {!direct ? (
            <Link
              href={{
                pathname: '/groups/[groupId]/balances',
                params: { groupId: draft.ledgerId }
              }}
              asChild
            >
              <Button
                variant="link"
                size="compact"
                role="link"
                className="justify-start px-0"
              >
                <Text>{t('balanceDetails')}</Text>
                <Icon as={ChevronRight} size={20} className="text-primary" />
              </Button>
            </Link>
          ) : null}
        </View>
        {!direct && viewerSuggestions?.length ? (
          <View className="gap-2 border-t border-border pt-3">
            <Text className="text-[13px] font-medium text-muted-foreground">
              {t('balances:suggestedPayments')}
            </Text>
            {viewerSuggestions.map((payment) => (
              <Text
                key={payment.fromUserId + payment.toUserId}
                className="text-base font-medium leading-6"
              >
                {t(
                  payment.fromUserId === draft.currentUserId
                    ? 'settlements:youPay'
                    : 'settlements:paysYou',
                  {
                    name: isolate(
                      payment.fromUserId === draft.currentUserId
                        ? payment.toDisplayName
                        : payment.fromDisplayName
                    ),
                    amount: isolate(
                      formatMinorAmount(
                        payment.amountMinor,
                        draft.displayCurrency
                      )
                    )
                  }
                )}
              </Text>
            ))}
          </View>
        ) : !direct && openCount ? (
          <Text className="text-[15px] leading-[22px] text-muted-foreground">
            {t('openMembers', { count: openCount })}
          </Text>
        ) : null}
        {suggestions === null ? (
          <ErrorMessage error={new Error(t('groupBalancesDoNotAddUpToZero'))} />
        ) : null}
        {canSettle ? (
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Button variant="outline" size="compact" onPress={settle}>
              <Text>{t('recordPayment')}</Text>
            </Button>
            {own > 0n && candidates.length === 1 ? (
              <BalanceReminder
                ledgerId={draft.ledgerId}
                ledgerName={
                  direct ? t('balances:directBalance') : draft.ledgerName
                }
                member={candidates[0]}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </Card>
  );
}
