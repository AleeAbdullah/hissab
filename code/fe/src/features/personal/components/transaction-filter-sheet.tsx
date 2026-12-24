import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { Check, ChevronDown, ChevronUp, Shapes, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import type {
  DisplayCurrency,
  PersonalCategory,
  PersonalCategoryCode,
  PersonalTransactionType
} from '@/api/contracts';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { AmountRangeSlider } from '@/features/personal/components/amount-range-slider';
import { CATEGORY_ICONS } from '@/features/personal/components/category-picker';
import { i18n, intlLocale, isolate } from '@/i18n';
import { categoryName } from '@/i18n/categories';
import {
  currentPeriodDates,
  formatDate,
  localDateKey,
  localPickerDate,
  todayDate
} from '@/lib/dates';
import { formatMinorAmount } from '@/lib/money';
import { THEME_VARIABLES, useThemeVariable } from '@/lib/theme';

export type TransactionFilters = {
  type?: PersonalTransactionType;
  categoryCode?: PersonalCategoryCode;
  fromDate?: string;
  toDate?: string;
  minAmountMinor?: string;
  maxAmountMinor?: string;
};

type FilterSection = 'AMOUNT' | 'CATEGORY' | 'DATE';

function dateLabel(value?: string) {
  if (!value) return i18n.t('personal:anyDate');
  return formatDate(value);
}

export function TransactionFilterSheet({
  amountLimitMinor,
  categories,
  displayCurrency,
  filters,
  onApply,
  onClose,
  visible
}: {
  amountLimitMinor?: string | null;
  categories: PersonalCategory[];
  displayCurrency: DisplayCurrency;
  filters: TransactionFilters;
  onApply: (filters: TransactionFilters) => void;
  onClose: () => void;
  visible: boolean;
}) {
  const { t } = useTranslation(['personal', 'common']);
  const primaryColor = useThemeVariable(THEME_VARIABLES.primary);
  const amountMaximum = [
    amountLimitMinor,
    filters.minAmountMinor,
    filters.maxAmountMinor
  ].reduce((maximum, value) => {
    const amount = BigInt(value ?? '0');
    return amount > maximum ? amount : maximum;
  }, 0n);
  const sliderMaximum =
    amountMaximum > 0n ? amountMaximum.toString() : undefined;
  const [draftCategoryCode, setDraftCategoryCode] = useState(
    filters.categoryCode
  );
  const [draftFromDate, setDraftFromDate] = useState(filters.fromDate);
  const [draftToDate, setDraftToDate] = useState(filters.toDate);
  const [draftMinimum, setDraftMinimum] = useState(
    filters.minAmountMinor ?? '0'
  );
  const [draftMaximum, setDraftMaximum] = useState(
    filters.maxAmountMinor ?? sliderMaximum ?? '0'
  );
  const [draftUpperLimited, setDraftUpperLimited] = useState(
    filters.maxAmountMinor !== undefined
  );
  const [expanded, setExpanded] = useState<FilterSection | null>(null);
  const [pickingDate, setPickingDate] = useState<'from' | 'to' | null>(null);

  const today = todayDate();
  const pickerValue =
    pickingDate === 'from'
      ? (draftFromDate ??
        (draftToDate && draftToDate < today ? draftToDate : today))
      : (draftToDate ??
        (draftFromDate && draftFromDate > today ? draftFromDate : today));
  const choices = categories.filter(
    (category) => !filters.type || category.kind === filters.type
  );
  const selectedCategory = categories.find(
    (category) => category.code === draftCategoryCode
  );
  const amountActive = BigInt(draftMinimum) > 0n || draftUpperLimited;
  const datesActive = Boolean(draftFromDate || draftToDate);
  const activeCount =
    Number(Boolean(draftCategoryCode)) +
    Number(datesActive) +
    Number(amountActive);
  const invalidDates = Boolean(
    draftFromDate && draftToDate && draftFromDate > draftToDate
  );

  const section = (
    id: FilterSection,
    title: string,
    detail: string,
    active: boolean
  ) => (
    <Button
      variant="ghost"
      className="w-full justify-start gap-2 rounded-2xl border border-border bg-card px-4 py-3"
      accessibilityLabel={t(
        expanded === id ? 'sectionExpanded' : 'sectionCollapsed',
        { title, detail }
      )}
      accessibilityState={{ expanded: expanded === id }}
      onPress={() => {
        setPickingDate(null);
        setExpanded(expanded === id ? null : id);
      }}
    >
      <View className="min-w-0 flex-1">
        <Text className="text-[17px] font-semibold text-foreground">
          {title}
        </Text>
        <Text
          className={
            active
              ? 'text-[15px] text-primary'
              : 'text-[15px] text-muted-foreground'
          }
        >
          {detail}
        </Text>
      </View>
      <Icon
        as={expanded === id ? ChevronUp : ChevronDown}
        size={20}
        className="text-muted-foreground"
      />
    </Button>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        <View className="flex-1 justify-end">
          <Pressable
            className="absolute inset-0 bg-scrim opacity-50 dark:opacity-70"
            accessibilityLabel={t('closeFilters')}
            accessibilityRole="button"
            onPress={onClose}
          />
          <SafeAreaView
            edges={['bottom']}
            className="h-[92%] rounded-t-[20px] bg-background"
          >
            <View className="flex-row items-center justify-between px-5 pt-4">
              <Text className="flex-1 text-2xl font-semibold text-foreground">
                {t('filters')}
              </Text>
              <Button
                className="w-12 px-0"
                variant="ghost"
                accessibilityLabel={t('closeFilters')}
                onPress={onClose}
              >
                <Icon as={X} size={24} />
              </Button>
            </View>
            <ScrollView
              className="flex-1"
              contentContainerClassName="gap-3 p-5"
              showsVerticalScrollIndicator={false}
            >
              {section(
                'CATEGORY',
                t('category'),
                (selectedCategory
                  ? categoryName(selectedCategory.code)
                  : undefined) ?? t('allCategories'),
                Boolean(draftCategoryCode)
              )}
              {expanded === 'CATEGORY' ? (
                <View className="pb-2">
                  {[{ code: undefined }, ...choices].map((category) => {
                    const selected = draftCategoryCode === category.code;
                    const symbol = category.code
                      ? CATEGORY_ICONS[category.code]
                      : Shapes;
                    return (
                      <Button
                        key={category.code ?? 'ALL'}
                        variant="ghost"
                        className="min-h-12 w-full justify-start gap-3 rounded-none px-0 py-2"
                        accessibilityState={{ selected }}
                        onPress={() => setDraftCategoryCode(category.code)}
                      >
                        <View className="h-8 w-8 items-center justify-center rounded-full bg-secondary">
                          <Icon
                            as={symbol}
                            size={18}
                            className="text-secondary-foreground"
                          />
                        </View>
                        <Text className="min-w-0 flex-1 text-base font-normal text-foreground">
                          {category.code
                            ? categoryName(category.code)
                            : t('allCategories')}
                        </Text>
                        {selected ? (
                          <Icon as={Check} size={20} className="text-primary" />
                        ) : null}
                      </Button>
                    );
                  })}
                </View>
              ) : null}

              {section(
                'DATE',
                t('date'),
                datesActive
                  ? t('range', {
                      from: isolate(dateLabel(draftFromDate)),
                      to: isolate(dateLabel(draftToDate))
                    })
                  : t('anyDate'),
                datesActive
              )}
              {expanded === 'DATE' ? (
                <View className="gap-3 py-4">
                  {!pickingDate ? (
                    <View className="flex-row flex-wrap gap-2">
                      {(['This month', 'Last month', 'This year'] as const).map(
                        (period) => {
                          const dates = currentPeriodDates(period);
                          return (
                            <Button
                              key={period}
                              size="compact"
                              variant="outline"
                              accessibilityState={{
                                selected:
                                  draftFromDate === dates.fromDate &&
                                  draftToDate === dates.toDate
                              }}
                              onPress={() => {
                                setPickingDate(null);
                                setDraftFromDate(dates.fromDate);
                                setDraftToDate(dates.toDate);
                              }}
                            >
                              <Text>
                                {t(
                                  (
                                    {
                                      'This month': 'thisMonth',
                                      'Last month': 'lastMonth',
                                      'This year': 'thisYear'
                                    } as const
                                  )[period]
                                )}
                              </Text>
                            </Button>
                          );
                        }
                      )}
                    </View>
                  ) : null}
                  <View className="flex-row gap-3">
                    {(['from', 'to'] as const).map((side) => {
                      const open = pickingDate === side;
                      const date = open
                        ? t('useDate', {
                            date: isolate(formatDate(pickerValue))
                          })
                        : dateLabel(
                            side === 'from' ? draftFromDate : draftToDate
                          );
                      return (
                        <Button
                          key={side}
                          variant={open ? 'default' : 'outline'}
                          className="min-w-0 flex-1 flex-col items-start gap-1 px-3 py-2"
                          accessibilityLabel={t(
                            side === 'from' ? 'fromDate' : 'toDate',
                            { date: isolate(date) }
                          )}
                          accessibilityState={{ expanded: open }}
                          onPress={() => {
                            if (!open) return setPickingDate(side);
                            if (side === 'from') setDraftFromDate(pickerValue);
                            else setDraftToDate(pickerValue);
                            setPickingDate(null);
                          }}
                        >
                          <Text
                            className={
                              open ? 'text-xs' : 'text-xs text-muted-foreground'
                            }
                          >
                            {side === 'from' ? t('from') : t('to')}
                          </Text>
                          <Text className="text-sm">{date}</Text>
                        </Button>
                      );
                    })}
                  </View>
                  {pickingDate ? (
                    <DateTimePicker
                      mode="date"
                      display="inline"
                      locale={intlLocale()}
                      positiveButton={{ label: t('common:done') }}
                      negativeButton={{ label: t('common:cancel') }}
                      presentation="dialog"
                      key={pickingDate}
                      value={localPickerDate(pickerValue)}
                      accentColor={primaryColor}
                      minimumDate={
                        pickingDate === 'to' && draftFromDate
                          ? localPickerDate(draftFromDate)
                          : undefined
                      }
                      maximumDate={
                        pickingDate === 'from' && draftToDate
                          ? localPickerDate(draftToDate)
                          : undefined
                      }
                      onValueChange={(_, date) => {
                        if (pickingDate === 'from')
                          setDraftFromDate(localDateKey(date));
                        else setDraftToDate(localDateKey(date));
                        setPickingDate(null);
                      }}
                      onDismiss={() => setPickingDate(null)}
                    />
                  ) : null}
                  {datesActive ? (
                    <Button
                      variant="ghost"
                      className="self-start px-0"
                      onPress={() => {
                        setPickingDate(null);
                        setDraftFromDate(undefined);
                        setDraftToDate(undefined);
                      }}
                    >
                      <Text className="text-primary">{t('clearDates')}</Text>
                    </Button>
                  ) : null}
                  <Text className="text-[13px] text-muted-foreground">
                    {t('utcDays')}
                  </Text>
                  {invalidDates ? (
                    <Text className="text-sm text-destructive">
                      {t('fromMustBeOnOrBeforeTo')}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {section(
                'AMOUNT',
                t('amount'),
                amountActive
                  ? t('range', {
                      from: isolate(
                        formatMinorAmount(draftMinimum, displayCurrency)
                      ),
                      to: isolate(
                        formatMinorAmount(draftMaximum, displayCurrency)
                      )
                    })
                  : t('anyAmount'),
                amountActive
              )}
              {expanded === 'AMOUNT' ? (
                <View className="gap-3 py-4">
                  {sliderMaximum ? (
                    <>
                      <Text className="text-center text-base text-foreground">
                        {t('range', {
                          from: isolate(
                            formatMinorAmount(draftMinimum, displayCurrency)
                          ),
                          to: isolate(
                            formatMinorAmount(draftMaximum, displayCurrency)
                          )
                        })}
                      </Text>
                      <AmountRangeSlider
                        displayCurrency={displayCurrency}
                        maximumMinor={sliderMaximum}
                        minimumMinor={draftMinimum}
                        upperMinor={draftMaximum}
                        onChange={(minimum, maximum) => {
                          setDraftMinimum(minimum);
                          setDraftMaximum(maximum);
                          setDraftUpperLimited(BigInt(maximum) < amountMaximum);
                        }}
                      />
                    </>
                  ) : (
                    <Text className="text-sm text-muted-foreground">
                      {amountLimitMinor === null
                        ? t('noPositiveAmountsAreAvailableForThisSelection')
                        : t('amountRangeIsTemporarilyUnavailable')}
                    </Text>
                  )}
                </View>
              ) : null}
            </ScrollView>
            <View className="gap-2 border-t border-border px-5 py-3">
              <Button
                disabled={invalidDates}
                accessibilityState={{ disabled: invalidDates }}
                onPress={() =>
                  onApply({
                    type: filters.type,
                    categoryCode: draftCategoryCode,
                    fromDate: draftFromDate,
                    toDate: draftToDate,
                    minAmountMinor:
                      amountActive && BigInt(draftMinimum) > 0n
                        ? draftMinimum
                        : undefined,
                    maxAmountMinor: draftUpperLimited ? draftMaximum : undefined
                  })
                }
              >
                <Text>{t('seeResults')}</Text>
              </Button>
              <Button
                variant="ghost"
                disabled={!activeCount}
                accessibilityState={{ disabled: !activeCount }}
                onPress={() => {
                  setDraftCategoryCode(undefined);
                  setPickingDate(null);
                  setDraftFromDate(undefined);
                  setDraftToDate(undefined);
                  setDraftMinimum('0');
                  setDraftMaximum(sliderMaximum ?? '0');
                  setDraftUpperLimited(false);
                }}
              >
                <Text className="text-primary">
                  {t('clearFilters', { count: activeCount })}
                </Text>
              </Button>
            </View>
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}
