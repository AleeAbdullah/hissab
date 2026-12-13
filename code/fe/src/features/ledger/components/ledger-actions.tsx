import { router, useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { LedgerBalances } from '@/api/contracts';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { LedgerDraft } from '@/features/ledger/draft';
import { useLedgerDraft } from '@/features/ledger/draft';
import { settleUpDraft } from '@/features/ledger/settle';

export function LedgerActions({
  draft,
  balances,
  paymentLabel,
  direct = false
}: {
  draft: LedgerDraft;
  balances?: LedgerBalances;
  paymentLabel?: string;
  direct?: boolean;
}) {
  const { t } = useTranslation(['ledger', 'common']);
  const { startDraft } = useLedgerDraft();
  const { records } = useLocalSearchParams<{ records?: string }>();
  const destination = {
    groupId: direct ? undefined : draft.ledgerId,
    friendId: direct
      ? draft.members.find((m) => m.userId !== draft.currentUserId)?.userId
      : undefined
  };
  const disabled = draft.members.length < 2;
  const own = balances?.members.find(
    (member) => member.userId === draft.currentUserId
  );
  return (
    <View className="flex-row gap-3">
      {!paymentLabel ? (
        <Button
          className="flex-1 px-2"
          disabled={disabled}
          onPress={() => {
            startDraft({ ...draft, settlement: undefined });
            router.push({
              pathname: '/shared-expense',
              params: records === 'payments' ? destination : undefined
            });
          }}
        >
          <Icon as={Plus} size={20} className="text-primary-foreground" />
          <Text className="shrink text-center">{t('addExpense')}</Text>
        </Button>
      ) : null}
      {paymentLabel || !own || own.netMinor === '0' ? (
        <Button
          variant={paymentLabel ? 'default' : 'link'}
          className="flex-1 px-2"
          disabled={disabled || !balances}
          onPress={() => {
            if (!balances) return;
            startDraft({
              ...draft,
              settlement: settleUpDraft(balances, draft, direct)
            });
            router.push({
              pathname: '/settlement',
              params: paymentLabel ? undefined : destination
            });
          }}
        >
          <Text className="shrink text-center">
            {paymentLabel ?? t('recordPayment')}
          </Text>
        </Button>
      ) : null}
    </View>
  );
}
