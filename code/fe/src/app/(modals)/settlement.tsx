import { useMutation, useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { X } from 'lucide-react-native';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { queryClient } from '@/api/query-client';
import { Loading, Notice, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import {
  ledgerBalancesQuery,
  userBalancesQuery
} from '@/features/balances/api';
import { homeQuery } from '@/features/home/api';
import { useLedgerDraft } from '@/features/ledger/draft';
import { usePersistentDraft } from '@/features/local-data/draft';
import { createSettlement } from '@/features/settlements/api';
import {
  SettlementEditor,
  type SettlementFormDraft
} from '@/features/settlements/components/settlement-editor';
import { isolate } from '@/i18n';
import { formatDate } from '@/lib/dates';
import { formatMinorAmount } from '@/lib/money';

export default function SettlementScreen() {
  const { t } = useTranslation(['settlements', 'common']);
  const { friendId, groupId } = useLocalSearchParams<{
    friendId?: string;
    groupId?: string;
  }>();
  const dialog = useDialog();
  const navigation = useNavigation();
  const allowExit = useRef(false);
  const submitting = useRef(false);
  const { clearDraft, draft, ready: ledgerReady } = useLedgerDraft();
  const persistedDraft = usePersistentDraft<SettlementFormDraft>(
    draft ? `settlement:${draft.ledgerId}` : null
  );
  const balances = useQuery({
    ...ledgerBalancesQuery(draft?.ledgerId ?? ''),
    enabled: Boolean(draft)
  });
  const create = useMutation({
    mutationFn: (body: Parameters<typeof createSettlement>[1]) =>
      createSettlement(draft!.ledgerId, body),
    onSuccess: async (payment) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['ledgers', draft!.ledgerId]
        }),
        queryClient.invalidateQueries({ queryKey: userBalancesQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: homeQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ['activity'] })
      ]);
      allowExit.current = true;
      persistedDraft.clear();
      clearDraft();
      if (!draft || draft.ledgerId !== payment.ledgerId) {
        router.back();
        return;
      }
      if (
        friendId &&
        draft.members.some(
          (member) =>
            member.userId === friendId && member.userId !== draft.currentUserId
        )
      ) {
        router.dismissTo({
          pathname: '/groups/friends/[friendId]',
          params: { records: 'payments', friendId, ledgerId: draft.ledgerId }
        });
      } else if (groupId === draft.ledgerId) {
        router.dismissTo({
          pathname: '/groups/[groupId]',
          params: { records: 'payments', groupId }
        });
      } else router.back();
      dialog(
        t('recorded'),
        t('recordedDetails', {
          amount: isolate(
            formatMinorAmount(payment.amountMinor, draft.displayCurrency)
          ),
          date: isolate(formatDate(payment.occurredAt))
        }),
        [{ text: t('common:done') }],
        { tone: 'success' }
      );
    },
    onSettled: () => {
      submitting.current = false;
    }
  });
  usePreventRemove(create.isPending, ({ data }) => {
    // The root stack owns (modals). A dismissTo replayed from its child
    // carries the child's route key, which the root can't pop.
    if (allowExit.current)
      (navigation.getParent() ?? navigation).dispatch(data.action);
  });
  const busy = create.isPending || create.isSuccess;
  if (!ledgerReady || !persistedDraft.ready) return <Loading />;
  if (!draft)
    return (
      <Screen>
        <Notice title={t('chooseLedger')}>{t('openLedger')}</Notice>
      </Screen>
    );
  const discard = () => {
    if (submitting.current || busy) return;
    if (!persistedDraft.hasContent()) {
      allowExit.current = true;
      clearDraft();
      router.back();
      return;
    }
    dialog(t('discardDraftQuestion'), t('discardDraftBody'), [
      { text: t('keepEditing'), style: 'cancel' },
      {
        text: t('keepDraft'),
        onPress: () => {
          allowExit.current = true;
          clearDraft();
          router.back();
        }
      },
      {
        text: t('discardDraft'),
        style: 'destructive',
        onPress: () => {
          allowExit.current = true;
          persistedDraft.clear();
          clearDraft();
          router.back();
        }
      }
    ]);
  };
  return (
    <>
      <Stack.Screen
        options={{
          title: t('recordPayment'),
          gestureEnabled: !busy,
          headerRight: () => (
            <Button
              className="w-12 px-0"
              variant="ghost"
              disabled={busy}
              accessibilityLabel={t('closeEditor')}
              onPress={discard}
            >
              <Icon as={X} size={22} />
            </Button>
          )
        }}
      />
      <SettlementEditor
        ledgerName={draft.ledgerName}
        error={create.error ?? balances.error}
        initialPayment={persistedDraft.draft ? undefined : draft.settlement}
        balances={balances.data}
        currentUserId={draft.currentUserId}
        displayCurrency={draft.displayCurrency}
        members={draft.members}
        saving={busy}
        onSave={(body) => {
          if (submitting.current || busy) return;
          submitting.current = true;
          create.mutate(body);
        }}
        savedDraft={persistedDraft.draft}
        onDraftChange={persistedDraft.save}
        onDiscard={discard}
      />
    </>
  );
}
