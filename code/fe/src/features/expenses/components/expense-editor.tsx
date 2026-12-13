import { useQuery } from '@tanstack/react-query';
import { ChevronRight, HandCoins, Split } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, TextInput, View } from 'react-native';

import type {
  DisplayCurrency,
  SharedExpense,
  SharedExpenseCategoryCode
} from '@/api/contracts';
import type { CreateExpenseDto } from '@/api/generated/types.gen';
import { AmountField } from '@/components/amount-field';
import { DateField } from '@/components/date-field';
import {
  Card,
  ErrorMessage,
  Field,
  Row,
  Screen,
  SectionLabel
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { expenseCategoriesQuery } from '@/features/expenses/api';
import { MemberAmounts } from '@/features/expenses/components/member-amounts';
import {
  buildExpenseBody,
  expenseInitialValues,
  equalAllocations
} from '@/features/expenses/form';
import type { LedgerDraftMember } from '@/features/ledger/draft';
import { CategoryPicker } from '@/features/personal/components/category-picker';
import { isolate } from '@/i18n';
import { todayDate } from '@/lib/dates';
import { formatMinorAmount, parseMinorAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

export type ExpenseFormDraft = {
  amount: string;
  categoryCode: SharedExpenseCategoryCode | null;
  description: string;
  occurredDate: string;
  payerAmounts: Record<string, string>;
  payerUserIds: string[];
  participantUserIds: string[];
  splitMethod: 'EQUAL' | 'EXACT';
  exactAmounts: Record<string, string>;
};

export function ExpenseEditor({
  currentUserId,
  ledgerName,
  error,
  displayCurrency,
  expense,
  members,
  onSave,
  onDraftChange,
  onDiscard,
  savedDraft,
  saving
}: {
  currentUserId: string;
  ledgerName?: string;
  error?: unknown;
  displayCurrency: DisplayCurrency;
  expense?: SharedExpense;
  members: LedgerDraftMember[];
  onSave: (body: CreateExpenseDto) => void;
  onDraftChange?: (draft: ExpenseFormDraft | null) => void;
  onDiscard?: () => void;
  savedDraft?: ExpenseFormDraft | null;
  saving: boolean;
}) {
  const { t } = useTranslation(['expenses', 'common']);
  const initial = expense
    ? expenseInitialValues(expense)
    : (savedDraft ?? null);
  const categories = useQuery(expenseCategoriesQuery);
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const [categoryCode, setCategoryCode] =
    useState<SharedExpenseCategoryCode | null>(initial?.categoryCode ?? null);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [occurredDate, setOccurredDate] = useState(
    initial?.occurredDate ?? todayDate()
  );
  const [payerAmounts, setPayerAmounts] = useState(
    initial?.payerAmounts ?? { [currentUserId]: '' }
  );
  const [payerUserIds, setPayerUserIds] = useState<string[]>(
    initial?.payerUserIds ?? [currentUserId]
  );
  const [participantUserIds, setParticipantUserIds] = useState<string[]>(
    initial?.participantUserIds ?? members.map((member) => member.userId)
  );
  const [splitMethod, setSplitMethod] = useState<'EQUAL' | 'EXACT'>(
    initial?.splitMethod ?? 'EQUAL'
  );
  const [exactAmounts, setExactAmounts] = useState(initial?.exactAmounts ?? {});
  const [validation, setValidation] = useState<{
    error: Exclude<
      ReturnType<typeof buildExpenseBody>,
      { body: unknown }
    >['error'];
    field: string;
    focusUserId?: string;
  } | null>(null);
  const [expanded, setExpanded] = useState<'payers' | 'split' | null>(null);
  const scroll = useRef<ScrollView>(null);
  const amountInput = useRef<TextInput>(null);
  const descriptionInput = useRef<TextInput>(null);
  const payerInputs = useRef<Record<string, TextInput | null>>({});
  const splitInputs = useRef<Record<string, TextInput | null>>({});
  const positions = useRef<Record<string, number>>({});
  const submitting = useRef(false);
  useEffect(() => {
    if (!saving) submitting.current = false;
  }, [saving, error]);
  useEffect(() => {
    if (!validation) return;
    const frame = requestAnimationFrame(() => {
      scroll.current?.scrollTo({
        y: Math.max(0, (positions.current[validation.field] ?? 0) - 20),
        animated: false
      });
      if (validation.field === 'amount') amountInput.current?.focus();
      if (validation.field === 'description') descriptionInput.current?.focus();
      if (validation.field === 'payers')
        payerInputs.current[validation.focusUserId ?? '']?.focus();
      if (validation.field === 'split')
        splitInputs.current[validation.focusUserId ?? '']?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [validation, expanded]);
  useEffect(() => {
    const value: ExpenseFormDraft = {
      amount,
      categoryCode,
      description,
      occurredDate,
      payerAmounts,
      payerUserIds,
      participantUserIds,
      splitMethod,
      exactAmounts
    };
    const defaultParticipants = members.map((member) => member.userId);
    const changedPayers =
      payerUserIds.length !== 1 || payerUserIds[0] !== currentUserId;
    const changedParticipants =
      participantUserIds.length !== defaultParticipants.length ||
      participantUserIds.some(
        (userId, index) => userId !== defaultParticipants[index]
      );
    const hasContent =
      Boolean(amount || categoryCode || description) ||
      occurredDate !== todayDate() ||
      changedPayers ||
      changedParticipants ||
      splitMethod === 'EXACT' ||
      Object.values(exactAmounts).some(Boolean);
    onDraftChange?.(hasContent ? value : null);
  }, [
    amount,
    categoryCode,
    currentUserId,
    description,
    exactAmounts,
    members,
    occurredDate,
    onDraftChange,
    participantUserIds,
    payerAmounts,
    payerUserIds,
    splitMethod
  ]);

  const updateAmount = (value: string) => {
    setAmount(value);
    if (validation?.field === 'amount') setValidation(null);
    if (payerUserIds.length === 1)
      setPayerAmounts((values) => ({ ...values, [payerUserIds[0]]: value }));
  };
  const built = buildExpenseBody({
    amount,
    categoryCode,
    description,
    exactAmounts,
    occurredDate,
    payerAmounts:
      payerUserIds.length === 1
        ? { ...payerAmounts, [payerUserIds[0]]: amount }
        : payerAmounts,
    payerUserIds,
    participantUserIds,
    splitMethod
  });
  const save = () => {
    if (
      saving ||
      submitting.current ||
      categories.isLoading ||
      categories.error
    )
      return;
    if ('error' in built) {
      const ids = built.field === 'payers' ? payerUserIds : participantUserIds;
      const values = built.field === 'payers' ? payerAmounts : exactAmounts;
      setValidation({
        ...built,
        focusUserId:
          ids.find(
            (id) => BigInt(parseMinorAmount(values[id] ?? '') ?? '0') <= 0n
          ) ?? ids[0]
      });
      if (built.field === 'payers' || built.field === 'split')
        setExpanded(built.field);
      return;
    }
    setValidation(null);
    submitting.current = true;
    onSave(built.body);
  };
  const total = parseMinorAmount(amount) ?? '0';
  const equal = equalAllocations(total, participantUserIds);
  const disabled =
    saving ||
    BigInt(total) <= 0n ||
    !description.trim() ||
    !categoryCode ||
    categories.isLoading ||
    Boolean(categories.error);
  const payers = payerUserIds.map((id) => {
    const name =
      id === currentUserId
        ? t('you')
        : (members.find((member) => member.userId === id)?.displayName ??
          t('member'));
    if (total === '0') return isolate(name);
    const paid =
      payerUserIds.length === 1
        ? total
        : parseMinorAmount(payerAmounts[id] ?? '');
    if (!paid) return isolate(name);
    return t('memberShare', {
      name: isolate(name),
      amount: isolate(formatMinorAmount(paid, displayCurrency))
    });
  });
  const [participant] = participantUserIds;
  const people =
    participantUserIds.length === 1
      ? isolate(
          participant === currentUserId
            ? t('you')
            : (members.find((member) => member.userId === participant)
                ?.displayName ?? t('member'))
        )
      : t(splitMethod === 'EQUAL' ? 'equalPeople' : 'exactPeople', {
          count: participantUserIds.length
        });
  const evenShare =
    splitMethod === 'EQUAL' &&
    total !== '0' &&
    participantUserIds.length > 0 &&
    new Set(Object.values(equal)).size === 1;
  const paidByUser =
    'body' in built
      ? built.body.payers.find((payer) => payer.userId === currentUserId)
          ?.amountMinor
      : undefined;
  const userShare =
    splitMethod === 'EQUAL'
      ? equal[currentUserId]
      : participantUserIds.includes(currentUserId)
        ? parseMinorAmount(exactAmounts[currentUserId] ?? '')
        : undefined;
  const net = BigInt(paidByUser ?? '0') - BigInt(userShare ?? '0');
  const block = (field: string, content: ReactNode) => (
    <View
      onLayout={(event) => {
        positions.current[field] = event.nativeEvent.layout.y;
      }}
      className="gap-2"
    >
      {'error' in built &&
      built.field === field &&
      (field === 'payers' ||
        field === 'split' ||
        validation?.field === field) ? (
        <Text
          accessibilityLiveRegion="polite"
          className={cn(
            'text-[15px] text-destructive',
            field !== 'amount' && field !== 'description' && 'px-4 pt-3'
          )}
        >
          {t(built.error)}
        </Text>
      ) : null}
      {content}
    </View>
  );
  return (
    <Screen
      scrollRef={scroll}
      footer={
        <View className="gap-2">
          {error ? <ErrorMessage error={error} /> : null}
          {!amount.trim() ? (
            <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">
              {t('enterTotalFirst')}
            </Text>
          ) : 'error' in built &&
            (built.field === 'description' || built.field === 'category') ? (
            <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">
              {t(
                built.field === 'description' && !categoryCode
                  ? 'addDetails'
                  : built.error
              )}
            </Text>
          ) : null}
          <Button
            disabled={disabled}
            accessibilityState={{ disabled, busy: saving }}
            onPress={save}
          >
            {saving ? (
              <ActivityIndicator className="text-primary-foreground" />
            ) : (
              <Text>{expense ? t('saveChanges') : t('saveExpense')}</Text>
            )}
          </Button>
        </View>
      }
    >
      {expense ? (
        <Text selectable className="text-muted-foreground">
          {t('savingCreatesANewRevisionHistoryIs')}
        </Text>
      ) : null}
      {block(
        'amount',
        <AmountField
          label={
            ledgerName
              ? t('billTotalFor', { name: isolate(ledgerName) })
              : t('billTotal')
          }
          inputRef={amountInput}
          autoFocus={!expense}
          displayCurrency={displayCurrency}
          value={amount}
          error={
            amount.trim() && 'error' in built && built.field === 'amount'
              ? t(built.error)
              : undefined
          }
          onChangeText={updateAmount}
          editable={!saving}
        />
      )}
      <Card>
        {block(
          'payers',
          <Row
            title={t('whoPaid')}
            className="py-2"
            subtitle={payers.length ? payers.join(' · ') : t('choosePayers')}
            leading={<Icon as={HandCoins} size={22} className="text-primary" />}
            trailing={
              total !== '0' ? (
                <Icon as={ChevronRight} size={20} className="text-primary" />
              ) : null
            }
            disabled={saving || total === '0'}
            onPress={() => setExpanded('payers')}
          />
        )}
        {block(
          'split',
          <Row
            title={t('whoShares')}
            className="py-2"
            subtitle={
              evenShare
                ? participantUserIds.length === 1
                  ? t('memberShare', {
                      name: people,
                      amount: isolate(formatMinorAmount(total, displayCurrency))
                    })
                  : t('equalSummary', {
                      people,
                      amount: isolate(
                        formatMinorAmount(equal[participant], displayCurrency)
                      )
                    })
                : people
            }
            leading={<Icon as={Split} size={22} className="text-primary" />}
            trailing={
              total !== '0' ? (
                <Icon as={ChevronRight} size={20} className="text-primary" />
              ) : null
            }
            disabled={saving || total === '0'}
            onPress={() => setExpanded('split')}
          />
        )}
      </Card>
      {block(
        'description',
        <Field
          inputRef={descriptionInput}
          label={t('whatWasItFor')}
          placeholder={t('eGDinnerAtKolachi')}
          value={description}
          onChangeText={(value) => {
            setDescription(value);
            if (validation?.field === 'description') setValidation(null);
          }}
          editable={!saving}
        />
      )}
      <Card>
        {block(
          'category',
          <>
            <CategoryPicker
              categories={categories.data ?? []}
              loading={categories.isLoading}
              disabled={saving}
              value={categoryCode}
              onChange={(code) => {
                setCategoryCode(code);
                if (validation?.field === 'category') setValidation(null);
              }}
            />
            {categories.error ? (
              <>
                <ErrorMessage error={categories.error} />
                <Button variant="outline" onPress={() => categories.refetch()}>
                  <Text>{t('retryCategories')}</Text>
                </Button>
              </>
            ) : null}
          </>
        )}
        {block(
          'date',
          <DateField
            allowFuture
            disabled={saving}
            value={occurredDate}
            onChange={(value) => {
              if (!saving) setOccurredDate(value);
            }}
          />
        )}
      </Card>
      {expanded ? (
        <MemberAmounts
          displayCurrency={displayCurrency}
          members={members.map((member) =>
            member.userId === currentUserId
              ? { ...member, displayName: t('you') }
              : member
          )}
          amounts={expanded === 'payers' ? payerAmounts : exactAmounts}
          selectedUserIds={
            expanded === 'payers' ? payerUserIds : participantUserIds
          }
          splitMethod={expanded === 'payers' ? undefined : splitMethod}
          totalMinor={total}
          onAmountRef={(id, node) => {
            const inputs = expanded === 'payers' ? payerInputs : splitInputs;
            inputs.current[id] = node;
          }}
          onClose={() => setExpanded(null)}
          onApply={(ids, values, method) => {
            if (method) {
              setParticipantUserIds(ids);
              setExactAmounts(values);
              setSplitMethod(method);
            } else {
              setPayerUserIds(ids);
              setPayerAmounts(values);
            }
            setValidation(null);
            setExpanded(null);
          }}
        />
      ) : null}
      {'body' in built ? (
        <View className="gap-2">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <SectionLabel>{t('breakdown')}</SectionLabel>
            <Text className="text-[15px] font-semibold">
              {net === 0n
                ? paidByUser || BigInt(userShare ?? 0) > 0n
                  ? t('youPaidYourShare')
                  : t('youreNotPartOfThisExpense')
                : t(net > 0n ? 'youLent' : 'youBorrowed', {
                    amount: isolate(
                      formatMinorAmount(
                        (net < 0n ? -net : net).toString(),
                        displayCurrency
                      )
                    )
                  })}
            </Text>
          </View>
          <Card>
            {members.map((member) => {
              const id = member.userId;
              const paid = built.body.payers.find(
                (payer) => payer.userId === id
              )?.amountMinor;
              const share =
                built.body.split.method === 'EQUAL'
                  ? equal[id]
                  : built.body.split.allocations.find(
                      (allocation) => allocation.userId === id
                    )?.amountMinor;
              if (!paid && BigInt(share ?? 0) === 0n) return null;
              return (
                <Row
                  key={id}
                  title={id === currentUserId ? t('you') : member.displayName}
                  subtitle={t('paidAndShare', {
                    paid: isolate(
                      formatMinorAmount(paid ?? '0', displayCurrency)
                    ),
                    share: isolate(
                      formatMinorAmount(share ?? '0', displayCurrency)
                    )
                  })}
                />
              );
            })}
          </Card>
        </View>
      ) : null}
      <Text
        selectable
        className="text-[13px] leading-[18px] text-muted-foreground"
      >
        {t('aNetworkConnectionIsRequiredToSave')}
      </Text>
      {/* New records close with the X; only edits need an explicit discard here. */}
      {onDiscard && expense ? (
        <Button
          variant="destructiveOutline"
          disabled={saving}
          onPress={onDiscard}
        >
          <Text>{t('discardChanges')}</Text>
        </Button>
      ) : null}
    </Screen>
  );
}
