import type { SharedExpense, SharedExpenseCategoryCode } from '@/api/contracts';
import type { CreateExpenseDto } from '@/api/generated/types.gen';
import { i18n, isolate } from '@/i18n';
import { dateToIso } from '@/lib/dates';
import { formatMinorAmount, minorToInput, parseMinorAmount } from '@/lib/money';

export type AmountInputs = Record<string, string>;

export function buildExpenseBody(input: {
  amount: string;
  categoryCode: SharedExpenseCategoryCode | null;
  description: string;
  exactAmounts: AmountInputs;
  occurredDate: string;
  payerAmounts: AmountInputs;
  payerUserIds: string[];
  participantUserIds: string[];
  splitMethod: 'EQUAL' | 'EXACT';
}):
  | { body: CreateExpenseDto }
  | {
      error:
        | 'enterAnAmountGreaterThanZero'
        | 'enterADescription'
        | 'chooseACategory'
        | 'enterAValidDateAsYyyyMm'
        | 'payerAmountsMustAddUpToThe'
        | 'chooseAtLeastOneParticipant'
        | 'exactSplitAmountsMustAddUpTo'
        | 'eachSelectedPersonNeedsAnAmountGreater';
      field:
        'amount' | 'description' | 'category' | 'date' | 'payers' | 'split';
    } {
  const totalMinor = parseMinorAmount(input.amount);
  if (!totalMinor || BigInt(totalMinor) <= 0n)
    return { error: 'enterAnAmountGreaterThanZero', field: 'amount' };
  if (!input.description.trim())
    return { error: 'enterADescription', field: 'description' };
  if (!input.categoryCode)
    return { error: 'chooseACategory', field: 'category' };
  const occurredAt = dateToIso(input.occurredDate);
  if (!occurredAt) return { error: 'enterAValidDateAsYyyyMm', field: 'date' };
  const payers = allocationsFor(input.payerUserIds, input.payerAmounts);
  if ('error' in payers) return { ...payers, field: 'payers' };
  if (sum(payers.map((payer) => payer.amountMinor)) !== BigInt(totalMinor))
    return {
      error: 'payerAmountsMustAddUpToThe',
      field: 'payers'
    };
  if (!input.participantUserIds.length)
    return { error: 'chooseAtLeastOneParticipant', field: 'split' };
  if (input.splitMethod === 'EQUAL') {
    return {
      body: {
        categoryCode: input.categoryCode,
        description: input.description.trim(),
        occurredAt,
        payers,
        split: {
          method: 'EQUAL',
          participantUserIds: input.participantUserIds
        },
        totalMinor
      }
    };
  }
  const allocations = allocationsFor(
    input.participantUserIds,
    input.exactAmounts
  );
  if ('error' in allocations) return { ...allocations, field: 'split' };
  if (
    sum(allocations.map((allocation) => allocation.amountMinor)) !==
    BigInt(totalMinor)
  )
    return {
      error: 'exactSplitAmountsMustAddUpTo',
      field: 'split'
    };
  return {
    body: {
      categoryCode: input.categoryCode,
      description: input.description.trim(),
      occurredAt,
      payers,
      split: { method: 'EXACT', allocations },
      totalMinor
    }
  };
}

export function expenseInitialValues(expense: SharedExpense) {
  return {
    amount: minorToInput(expense.totalMinor),
    categoryCode: expense.category.code,
    description: expense.description,
    exactAmounts: Object.fromEntries(
      expense.participants.map((item) => [
        item.userId,
        minorToInput(item.owedMinor)
      ])
    ),
    occurredDate: expense.occurredAt.slice(0, 10),
    payerAmounts: Object.fromEntries(
      expense.payers.map((item) => [
        item.userId,
        minorToInput(item.amountMinor)
      ])
    ),
    payerUserIds: expense.payers.map((item) => item.userId),
    participantUserIds: expense.participants.map((item) => item.userId),
    splitMethod: expense.participants[0]?.splitMethod ?? 'EQUAL'
  } as const;
}

export function allocationsFor(userIds: string[], values: AmountInputs) {
  const allocations = userIds.map((userId) => ({
    userId,
    amountMinor: parseMinorAmount(values[userId] ?? '')
  }));
  if (
    allocations.some(
      (allocation) =>
        !allocation.amountMinor || BigInt(allocation.amountMinor) <= 0n
    )
  )
    return { error: 'eachSelectedPersonNeedsAnAmountGreater' as const };
  return allocations as { userId: string; amountMinor: string }[];
}

function sum(amounts: string[]) {
  return amounts.reduce((total, amount) => total + BigInt(amount), 0n);
}

export function equalAllocations(totalMinor: string, userIds: string[]) {
  const ids = [...new Set(userIds)].sort();
  if (!ids.length) return {} as Record<string, string>;
  const total = BigInt(totalMinor);
  const base = total / BigInt(ids.length);
  const remainder = Number(total % BigInt(ids.length));
  return Object.fromEntries(
    ids.map((id, index) => [
      id,
      (base + (index < remainder ? 1n : 0n)).toString()
    ])
  );
}

export function viewerEffect(
  payers: { userId: string; amountMinor: string }[],
  participants: { userId: string; owedMinor: string }[],
  viewerId: string,
  displayCurrency: Parameters<typeof formatMinorAmount>[1]
) {
  const paid = BigInt(
    payers.find((payer) => payer.userId === viewerId)?.amountMinor ?? '0'
  );
  const owed = BigInt(
    participants.find((item) => item.userId === viewerId)?.owedMinor ?? '0'
  );
  const net = paid - owed;
  const amount = formatMinorAmount(
    (net < 0n ? -net : net).toString(),
    displayCurrency
  );
  if (paid === 0n && owed === 0n)
    return i18n.t('expenses:youreNotPartOfThisExpense');
  if (net > 0n) return i18n.t('expenses:youLent', { amount: isolate(amount) });
  if (net < 0n)
    return i18n.t('expenses:youBorrowed', { amount: isolate(amount) });
  return i18n.t('expenses:youPaidYourShare');
}
