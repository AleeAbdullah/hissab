import { useMutation } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { X } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { queryClient } from '@/api/query-client';
import { Loading, Notice, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { userBalancesQuery } from '@/features/balances/api';
import { createExpense } from '@/features/expenses/api';
import {
  ExpenseEditor,
  type ExpenseFormDraft
} from '@/features/expenses/components/expense-editor';
import { ExpenseLedgerPicker } from '@/features/expenses/components/expense-ledger-picker';
import { homeQuery } from '@/features/home/api';
import { type LedgerDraft, useLedgerDraft } from '@/features/ledger/draft';
import { usePersistentDraft } from '@/features/local-data/draft';

export default function SharedExpenseScreen() {
  const { t } = useTranslation(['expenses', 'common', 'groups']);
  const { choose, friendId, groupId } = useLocalSearchParams<{
    choose?: string;
    friendId?: string;
    groupId?: string;
  }>();
  const dialog = useDialog();
  const navigation = useNavigation();
  const allowExit = useRef(false);
  const submitting = useRef(false);
  const { clearDraft, draft: ledger, ready: ledgerReady } = useLedgerDraft();
  const [selection, setSelection] = useState<LedgerDraft | null>(null);
  const draft = choose === '1' ? selection : ledger;
  const persistedDraft = usePersistentDraft<ExpenseFormDraft>(
    draft ? `shared-expense:${draft.ledgerId}` : null
  );
  const create = useMutation({
    mutationFn: (body: Parameters<typeof createExpense>[1]) =>
      createExpense(draft!.ledgerId, body),
    onSuccess: async (expense) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['ledgers', draft!.ledgerId]
        }),
        queryClient.invalidateQueries({ queryKey: userBalancesQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ['personal'] }),
        queryClient.invalidateQueries({ queryKey: ['activity'] }),
        queryClient.invalidateQueries({ queryKey: homeQuery.queryKey })
      ]);
      allowExit.current = true;
      persistedDraft.clear();
      if (choose === '1') {
        router.back();
        return;
      }
      clearDraft();
      if (!draft || draft.ledgerId !== expense.ledgerId) {
        router.back();
        return;
      }
      const params = { records: 'expenses' };
      if (
        friendId &&
        draft.members.some(
          (member) =>
            member.userId === friendId && member.userId !== draft.currentUserId
        )
      ) {
        router.dismissTo({
          pathname: '/groups/friends/[friendId]',
          params: { ...params, friendId, ledgerId: draft.ledgerId }
        });
      } else if (groupId === draft.ledgerId) {
        router.dismissTo({
          pathname: '/groups/[groupId]',
          params: { ...params, groupId }
        });
      } else router.back();
    },
    onSettled: () => {
      submitting.current = false;
    }
  });
  usePreventRemove(create.isPending, ({ data }) => {
    if (allowExit.current)
      (navigation.getParent() ?? navigation).dispatch(data.action);
  });
  const busy = create.isPending || create.isSuccess;
  if (!ledgerReady || !persistedDraft.ready) return <Loading />;
  if (!draft && choose !== '1')
    return (
      <Screen>
        <Notice title={t('chooseALedger')}>
          {t('openAddExpenseFromAnActiveGroup')}
        </Notice>
      </Screen>
    );
  if (draft && draft.members.length < 2)
    return (
      <Screen>
        <Notice title={t('inviteMembersFirst')}>
          {t('sharedRecordsNeedAtLeastTwoActive')}
        </Notice>
      </Screen>
    );
  const close = () => {
    if (choose === '1') {
      create.reset();
      setSelection(null);
      return;
    }
    allowExit.current = true;
    clearDraft();
    router.back();
  };
  const discard = () => {
    if (submitting.current || busy) return;
    if (!persistedDraft.hasContent()) {
      close();
      return;
    }
    dialog(
      t('confirmDiscardDraft'),
      t('thisRemovesTheSavedExpenseDetailsFrom'),
      [
        { text: t('keepEditing'), style: 'cancel' },
        {
          text: t('discardDraft'),
          style: 'destructive',
          onPress: () => {
            persistedDraft.clear();
            close();
          }
        }
      ]
    );
  };
  return (
    <>
      <Stack.Screen
        options={{
          title: choose === '1' ? t('common:addExpense') : t('sharedExpense'),
          gestureEnabled: !busy,
          headerRight: () => (
            <Button
              className="w-12 px-0"
              variant="ghost"
              disabled={busy}
              accessibilityLabel={draft ? t('closeEditor') : t('groups:close')}
              onPress={draft ? discard : () => router.back()}
            >
              <Icon as={X} size={22} />
            </Button>
          )
        }}
      />
      {draft ? (
        <ExpenseEditor
          ledgerName={draft.ledgerName}
          error={create.error}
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
      ) : (
        <ExpenseLedgerPicker onChange={setSelection} />
      )}
    </>
  );
}
