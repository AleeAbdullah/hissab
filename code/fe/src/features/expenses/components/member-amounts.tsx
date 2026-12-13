import { Check, CircleCheck, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import type { DisplayCurrency } from '@/api/contracts';
import { currencySymbol, DONE_BAR_ID } from '@/components/amount-field';
import { Card, Screen, SegmentedControl } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { surfaceVariants } from '@/components/ui/surface';
import { Text } from '@/components/ui/text';
import { allocationsFor, equalAllocations } from '@/features/expenses/form';
import type { LedgerDraftMember } from '@/features/ledger/draft';
import { isolate } from '@/i18n';
import { logicalTextAlign } from '@/i18n/locale';
import { formatMinorAmount, minorToInput, parseMinorAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

// Keep edits inside the sheet until the full allocation is confirmed.
export function MemberAmounts({
  amounts,
  displayCurrency,
  members,
  selectedUserIds,
  splitMethod,
  totalMinor,
  onAmountRef,
  onClose,
  onApply
}: {
  amounts: Record<string, string>;
  displayCurrency: DisplayCurrency;
  members: LedgerDraftMember[];
  selectedUserIds: string[];
  splitMethod?: 'EQUAL' | 'EXACT';
  totalMinor: string;
  onAmountRef: (userId: string, node: TextInput | null) => void;
  onClose: () => void;
  onApply: (
    ids: string[],
    amounts: Record<string, string>,
    method?: 'EQUAL' | 'EXACT'
  ) => void;
}) {
  const { t, i18n } = useTranslation(['expenses', 'common']);
  const [ids, setIds] = useState(selectedUserIds);
  const [values, setValues] = useState(amounts);
  const [method, setMethod] = useState(splitMethod);
  const paid = method === undefined;
  const editingAmounts = paid ? ids.length > 1 : method === 'EXACT';
  const equal = equalAllocations(totalMinor, ids);
  const assigned = editingAmounts
    ? ids.reduce(
        (sum, id) => sum + BigInt(parseMinorAmount(values[id] ?? '') ?? '0'),
        0n
      )
    : ids.length
      ? BigInt(totalMinor)
      : 0n;
  const left = BigInt(totalMinor) - assigned;
  const invalid = editingAmounts && 'error' in allocationsFor(ids, values);
  const missingAmount = editingAmounts && ids.some((id) => !values[id]?.trim());
  const valid =
    BigInt(totalMinor) > 0n && ids.length > 0 && left === 0n && !invalid;
  const status =
    BigInt(totalMinor) <= 0n
      ? t('enterAnAmountGreaterThanZero')
      : !ids.length
        ? t(paid ? 'choosePayers' : 'chooseAtLeastOneParticipant')
        : left !== 0n
          ? t(
              left < 0n
                ? 'overassigned'
                : paid
                  ? 'payerRemaining'
                  : 'splitRemaining',
              {
                amount: isolate(
                  formatMinorAmount(
                    (left < 0n ? -left : left).toString(),
                    displayCurrency
                  )
                )
              }
            )
          : missingAmount
            ? t(paid ? 'adjustPayments' : 'enterEachShare')
            : invalid
              ? t('eachSelectedPersonNeedsAnAmountGreater')
              : t('billComplete');
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView
          className="flex-1 bg-background"
          edges={['top']}
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
        >
          <View className="flex-row items-center justify-between gap-3 pe-2 ps-5">
            <Text
              accessibilityRole="header"
              className="min-w-0 flex-1 text-2xl font-semibold"
            >
              {t(paid ? 'whoPaid' : 'whoShares')}
            </Text>
            <Button
              variant="ghost"
              accessibilityLabel={t('common:cancel')}
              onPress={onClose}
              className="w-12 px-0"
            >
              <Icon as={X} size={22} />
            </Button>
          </View>
          <Screen
            footer={
              <View className="gap-2">
                <View
                  className="flex-row flex-wrap items-center justify-between gap-1"
                  accessibilityLiveRegion="polite"
                >
                  <Text className="text-[15px] tabular-nums text-muted-foreground">
                    {t('assigned', {
                      amount: isolate(
                        formatMinorAmount(assigned.toString(), displayCurrency)
                      ),
                      total: isolate(
                        formatMinorAmount(totalMinor, displayCurrency)
                      )
                    })}
                  </Text>
                  <View className="flex-row items-center gap-1">
                    {valid ? (
                      <Icon
                        as={CircleCheck}
                        size={16}
                        className="text-positive"
                      />
                    ) : null}
                    <Text
                      className={cn(
                        'shrink text-[15px] font-semibold',
                        valid
                          ? 'text-positive'
                          : (invalid && !left && !missingAmount) || left < 0n
                            ? 'text-destructive'
                            : 'text-foreground'
                      )}
                    >
                      {status}
                    </Text>
                  </View>
                </View>
                <Button
                  disabled={!valid}
                  onPress={() => {
                    if (valid)
                      onApply(
                        ids,
                        paid && ids.length === 1
                          ? { ...values, [ids[0]]: minorToInput(totalMinor) }
                          : values,
                        method
                      );
                  }}
                >
                  <Text>{t(paid ? 'usePayments' : 'useShares')}</Text>
                </Button>
              </View>
            }
          >
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {t(
                paid
                  ? 'choosePaid'
                  : method === 'EXACT'
                    ? 'exactHint'
                    : 'equalHint'
              )}
            </Text>
            {!paid ? (
              <SegmentedControl
                options={
                  [
                    { value: 'EQUAL', label: t('equal') },
                    { value: 'EXACT', label: t('exact') }
                  ] as const
                }
                value={method}
                onChange={(next) => {
                  setMethod(next);
                  if (next === 'EXACT' && !Object.values(values).some(Boolean))
                    setValues(
                      Object.fromEntries(
                        Object.entries(equal).map(([id, minor]) => [
                          id,
                          minorToInput(minor)
                        ])
                      )
                    );
                }}
              />
            ) : null}
            <Card className="px-4">
              {members.map((member) => {
                const selected = ids.includes(member.userId);
                return (
                  <View
                    key={member.userId}
                    className="min-h-14 flex-row items-center gap-3 border-b border-border"
                  >
                    <Button
                      variant="ghost"
                      role="checkbox"
                      accessibilityLabel={member.displayName}
                      accessibilityState={{ checked: selected }}
                      className="flex-1 justify-start gap-3 rounded-none px-0"
                      onPress={() =>
                        setIds(
                          selected
                            ? ids.filter((id) => id !== member.userId)
                            : [...ids, member.userId]
                        )
                      }
                    >
                      <View
                        className={cn(
                          'size-6 items-center justify-center rounded-md border-2 border-primary',
                          selected && 'bg-primary'
                        )}
                      >
                        {selected ? (
                          <Icon
                            as={Check}
                            size={16}
                            strokeWidth={3}
                            className="text-primary-foreground"
                          />
                        ) : null}
                      </View>
                      <Text className="min-w-0 flex-1 text-base font-normal">
                        {member.displayName}
                      </Text>
                    </Button>
                    {selected && editingAmounts ? (
                      <View
                        className={cn(
                          surfaceVariants({ variant: 'control' }),
                          'min-h-11 w-32 flex-row items-center gap-1 px-3'
                        )}
                      >
                        <Text className="text-base text-muted-foreground">
                          {currencySymbol(displayCurrency)}
                        </Text>
                        <TextInput
                          ref={(node) => onAmountRef(member.userId, node)}
                          inputAccessoryViewID={DONE_BAR_ID}
                          accessibilityLabel={t('memberAmount', {
                            name: isolate(member.displayName)
                          })}
                          keyboardType="decimal-pad"
                          placeholder={t('amountPlaceholder')}
                          value={values[member.userId] ?? ''}
                          onChangeText={(value) =>
                            setValues({ ...values, [member.userId]: value })
                          }
                          className="flex-1 py-0 text-base leading-5 text-foreground placeholder:text-muted-foreground"
                          style={{
                            textAlign: logicalTextAlign('end', i18n.language)
                          }}
                        />
                      </View>
                    ) : selected ? (
                      <Text className="shrink text-base font-semibold tabular-nums">
                        {formatMinorAmount(
                          paid ? totalMinor : (equal[member.userId] ?? '0'),
                          displayCurrency
                        )}
                      </Text>
                    ) : null}
                  </View>
                );
              })}
            </Card>
            {method === 'EXACT' ? (
              <Button
                variant="link"
                size="compact"
                className="self-start px-0"
                onPress={() => setMethod('EQUAL')}
              >
                <Text>{t('resetToEqualSplit')}</Text>
              </Button>
            ) : null}
            <Text
              selectable
              className="text-[15px] leading-[22px] text-muted-foreground"
            >
              {t(paid ? 'paidHint' : 'sharesHint')}
            </Text>
          </Screen>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
