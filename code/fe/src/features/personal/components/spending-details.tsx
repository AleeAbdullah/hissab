import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import {
  Clock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import type { DisplayCurrency } from '@/api/contracts';
import {
  AmountText,
  Card,
  ErrorMessage,
  ListRow,
  Row,
  SectionLabel,
  SegmentedControl
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import {
  personalCategoriesQuery,
  personalReportQuery
} from '@/features/personal/api';
import { IncludeSharedSwitch } from '@/features/personal/components/include-shared-switch';
import {
  SpendingChart,
  SpendingPlotFrame
} from '@/features/personal/components/spending-chart';
import {
  CategorySwatch,
  SpendingDonut
} from '@/features/personal/components/spending-donut';
import { periodLabel } from '@/features/personal/form';
import {
  SPENDING_PERIOD_NAMES,
  SPENDING_PERIODS,
  spendingBucket,
  spendingRange,
  spendingRangeLabel,
  spendingSeriesName,
  spendingShareLabel,
  type SpendingPeriod
} from '@/features/personal/spending';
import { isolate } from '@/i18n';
import { categoryName } from '@/i18n/categories';
import { formatDate, formatTime, todayDate, shiftDate } from '@/lib/dates';
import { formatMinorAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

export function SpendingDetails({
  displayCurrency
}: {
  displayCurrency: DisplayCurrency;
}) {
  const { t } = useTranslation(['personal', 'common']);
  const [period, setPeriod] = useState<SpendingPeriod>('1M');
  const [graph, setGraph] = useState<'line' | 'bar' | 'donut'>('donut');
  const [showAmounts, setShowAmounts] = useState(false);
  const [includeShared, setIncludeShared] = useState(true);
  const [monthOffset, setMonthOffset] = useState(0);
  const [anchor, setAnchor] = useState(Date.now);
  const [now, setNow] = useState(Date.now);
  // Keep an open report on its selected dates until the reader refreshes.
  const range = spendingRange(period, new Date(anchor), monthOffset);
  const nextDay = spendingRange('1M', new Date(now)).to;
  useEffect(() => {
    const nextMidnight = new Date(now);
    nextMidnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(
        0,
        Math.min(Date.parse(nextDay), nextMidnight.getTime()) - Date.now()
      ) + 50
    );
    return () => clearTimeout(timer);
  }, [nextDay, now]);

  const filters = {
    ...range,
    includeShared: includeShared ? ('true' as const) : ('false' as const),
    bucket: spendingBucket(period)
  };
  const report = useQuery({
    ...personalReportQuery(filters),
    placeholderData: keepPreviousData
  });
  // Only placeholder data belongs to the previous range. A cached response
  // can already have daily buckets on the first render after a monthly view.
  const refreshing = report.isPlaceholderData;
  const [previous, setPrevious] = useState(filters);
  if (
    !refreshing &&
    (previous.from !== filters.from ||
      previous.to !== filters.to ||
      previous.bucket !== filters.bucket ||
      previous.includeShared !== filters.includeShared)
  )
    setPrevious(filters);
  const shown = refreshing ? previous : filters;
  const shownBucket = shown.bucket;
  const end = shiftDate(shown.to.slice(0, 10), -1);
  const nextDate = shiftDate(nextDay.slice(0, 10), -1);
  const stale = end < nextDate;
  const today = todayDate();
  const rangeLabel = t('utcPeriod', {
    range: isolate(spendingRangeLabel(shown))
  });
  const hasSpending = Boolean(
    report.data && BigInt(report.data.expenseMinor) > 0n
  );
  const categories = useQuery(personalCategoriesQuery);
  const expenseCategories = (categories.data ?? []).filter(
    (category) => category.kind === 'EXPENSE'
  );
  const categoryReports = useQueries({
    // Nine fixed categories. Use a grouped endpoint if the category list grows.
    queries: expenseCategories.map((category) => ({
      ...personalReportQuery({
        ...filters,
        type: 'EXPENSE',
        categoryCode: category.code
      }),
      enabled: hasSpending && !refreshing
    }))
  });
  const categoryError =
    categories.error ?? categoryReports.find((result) => result.error)?.error;
  const categoryRows = expenseCategories
    .map((category, index) => ({
      ...category,
      amountMinor: categoryReports[index].data?.expenseMinor ?? '0'
    }))
    .filter((category) => BigInt(category.amountMinor) > 0n)
    .sort((a, b) =>
      BigInt(a.amountMinor) > BigInt(b.amountMinor)
        ? -1
        : BigInt(a.amountMinor) < BigInt(b.amountMinor)
          ? 1
          : 0
    );
  const categoriesLoading =
    categories.isLoading || categoryReports.some((result) => result.isPending);
  const showDonut =
    graph === 'donut' &&
    hasSpending &&
    !categoryError &&
    !report.error &&
    !refreshing;

  return (
    <>
      <View className="gap-1">
        <SegmentedControl
          compact
          options={SPENDING_PERIODS.map((value) => ({
            value,
            label: t(
              (
                {
                  '1W': 'weekShort',
                  '1M': 'monthShort',
                  '6M': 'halfYearShort',
                  '1Y': 'yearShort'
                } as const
              )[value]
            ),
            accessibilityLabel: SPENDING_PERIOD_NAMES[value]
          }))}
          value={period}
          onChange={(value) => {
            setAnchor(Date.now());
            setNow(Date.now());
            setPeriod(value);
            setMonthOffset(0);
          }}
        />
        <View className="min-h-12 flex-row items-center justify-center gap-1">
          {period === '1M' ? (
            <Button
              variant="ghost"
              className="w-12 px-0"
              accessibilityLabel={t('previousMonth')}
              onPress={() => setMonthOffset(monthOffset - 1)}
            >
              <Icon as={ChevronLeft} size={20} className="text-primary" />
            </Button>
          ) : null}
          <Text className="flex-1 text-center text-[15px] font-semibold leading-[22px]">
            {rangeLabel}
          </Text>
          {period === '1M' ? (
            <Button
              variant="ghost"
              className="w-12 px-0"
              accessibilityLabel={t('nextMonth')}
              disabled={monthOffset === 0}
              onPress={() => setMonthOffset(monthOffset + 1)}
            >
              <Icon
                as={ChevronRight}
                size={20}
                className={
                  monthOffset === 0 ? 'text-muted-foreground' : 'text-primary'
                }
              />
            </Button>
          ) : null}
        </View>
      </View>
      {!refreshing && monthOffset === 0 && (stale || today > end) ? (
        <View className="flex-row gap-3 rounded-xl bg-accent p-4">
          <Icon as={Clock} size={20} className="mt-0.5 text-primary" />
          <View className="flex-1 gap-1">
            <Text className="font-semibold">
              {stale
                ? t('newReportingDay')
                : t('phoneDate', { date: isolate(formatDate(today, false)) })}
            </Text>
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {stale
                ? t('refreshPeriod', {
                    date: isolate(formatDate(end, false)),
                    nextDate: isolate(formatDate(nextDate, false))
                  })
                : t('reportEnds', {
                    date: isolate(formatDate(end, false)),
                    time: isolate(formatTime(shown.to, true))
                  })}
            </Text>
            {stale ? (
              <Button
                size="compact"
                variant="outline"
                className="mt-1 self-start"
                onPress={() => setAnchor(Date.now())}
              >
                <Text>{t('refreshReport')}</Text>
              </Button>
            ) : null}
          </View>
        </View>
      ) : null}
      {hasSpending && !report.error ? (
        <SegmentedControl
          compact
          value={graph}
          onChange={setGraph}
          options={[
            {
              value: 'donut',
              label: t('categoryGraph'),
              accessibilityLabel: t('categoryDonutGraph')
            },
            {
              value: 'bar',
              label: spendingSeriesName('bar', shownBucket),
              accessibilityLabel: t('barGraph', {
                series: spendingSeriesName('bar', shownBucket)
              })
            },
            {
              value: 'line',
              label: spendingSeriesName('line', shownBucket),
              accessibilityLabel: t('cumulativeLineGraph')
            }
          ]}
        />
      ) : null}
      <Card
        className={cn(
          'gap-3 p-4',
          showDonut && 'flex-row flex-wrap items-center justify-between'
        )}
      >
        {refreshing ? (
          <ActivityIndicator
            accessibilityLabel={t('refreshingSpending')}
            className="text-primary"
          />
        ) : null}
        {report.data && !report.error && !refreshing ? (
          <View
            className={cn(
              'gap-3',
              showDonut
                ? 'shrink'
                : 'flex-row flex-wrap items-center justify-between border-b border-border pb-3'
            )}
          >
            <View className="min-w-0 shrink gap-1">
              <Text className="text-base text-muted-foreground">
                {t('spent')}
              </Text>
              <AmountText className="text-[32px] font-semibold leading-[38px]">
                {formatMinorAmount(report.data.expenseMinor, displayCurrency)}
              </AmountText>
            </View>
            <View
              className={cn(
                'min-w-0 shrink gap-1',
                showDonut
                  ? 'flex-row flex-wrap items-center gap-x-2'
                  : 'items-end'
              )}
            >
              <Text className="text-[15px] leading-[22px] text-muted-foreground">
                {t('income')}
              </Text>
              <AmountText
                className={cn(
                  'text-lg font-semibold',
                  BigInt(report.data.incomeMinor) > 0n && 'text-positive'
                )}
              >
                {formatMinorAmount(report.data.incomeMinor, displayCurrency)}
              </AmountText>
            </View>
          </View>
        ) : null}
        <View className={cn(refreshing && 'opacity-50')}>
          {report.isLoading ? (
            <SpendingPlotFrame>
              <ActivityIndicator
                accessibilityLabel={t('loadingSpending')}
                className="text-primary"
              />
            </SpendingPlotFrame>
          ) : report.error || !report.data ? (
            <SpendingPlotFrame>
              <View className="w-full gap-2">
                <ErrorMessage
                  error={report.error ?? new Error(t('spendingIsUnavailable'))}
                />
                <Button variant="outline" onPress={() => report.refetch()}>
                  <Text>{t('tryAgain')}</Text>
                </Button>
              </View>
            </SpendingPlotFrame>
          ) : !hasSpending ? (
            <Text className="text-muted-foreground">
              {t('noSpendingRecordedForThisPeriod')}
            </Text>
          ) : graph === 'donut' ? (
            showDonut ? (
              categoriesLoading ? (
                <View className="size-28 items-center justify-center">
                  <ActivityIndicator
                    accessibilityLabel={t('loadingCategoryGraph')}
                    className="text-primary"
                  />
                </View>
              ) : (
                <SpendingDonut categories={categoryRows} />
              )
            ) : null
          ) : (
            <SpendingChart
              variant={graph}
              buckets={report.data.buckets}
              range={shown}
              bucket={shownBucket}
              displayCurrency={displayCurrency}
              emptyLabel={t('noSpendingRecordedForThisPeriod')}
            />
          )}
        </View>
      </Card>
      <IncludeSharedSwitch
        value={includeShared}
        onValueChange={setIncludeShared}
      />
      {report.data && !report.error && !refreshing && !hasSpending ? (
        <Link href="/personal/transactions" asChild>
          <Button variant="outline" role="link">
            <Text>{t('allHistory')}</Text>
          </Button>
        </Link>
      ) : null}
      {report.data && !report.error && !refreshing && hasSpending ? (
        <View className="gap-1">
          <SectionLabel>{t('spendingByCategory')}</SectionLabel>
          {categoryError ? (
            <View className="gap-2">
              <ErrorMessage error={categoryError} />
              <Button
                variant="outline"
                onPress={() => {
                  void categories.refetch();
                  categoryReports.forEach((result) => {
                    void result.refetch();
                  });
                }}
              >
                <Text>{t('retryCategories')}</Text>
              </Button>
            </View>
          ) : categoriesLoading ? (
            <Text>{t('loadingCategoriesProgress')}</Text>
          ) : (
            <View>
              {categoryRows.map((category, rank) => {
                const share = spendingShareLabel(
                  category.amountMinor,
                  report.data.expenseMinor
                );
                const amount = formatMinorAmount(
                  category.amountMinor,
                  displayCurrency
                );
                return (
                  <ListRow
                    key={category.code}
                    divided={rank > 0}
                    accessibilityLabel={t('categorySpending', {
                      category: categoryName(category.code),
                      amount: isolate(amount),
                      share: isolate(share)
                    })}
                    href={{
                      pathname: '/personal/transactions',
                      params: {
                        categoryCode: category.code,
                        from: shown.from.slice(0, 10),
                        to: end,
                        includeShared: shown.includeShared
                      }
                    }}
                    leading={<CategorySwatch rank={rank} />}
                    title={categoryName(category.code)}
                    subtitle={t('shareOfSpending', { share: isolate(share) })}
                    trailing={
                      <View className="shrink flex-row items-center gap-2">
                        <Text
                          selectable
                          className="shrink text-base font-semibold tabular-nums leading-[22px]"
                        >
                          {amount}
                        </Text>
                        <Icon
                          as={ChevronRight}
                          size={18}
                          className="text-primary"
                        />
                      </View>
                    }
                  />
                );
              })}
            </View>
          )}
          <Button
            variant="link"
            size="compact"
            className="justify-start self-start px-0"
            accessibilityState={{ expanded: showAmounts }}
            onPress={() => setShowAmounts(!showAmounts)}
          >
            <Text>
              {t(
                shownBucket === 'MONTH'
                  ? showAmounts
                    ? 'hideMonthly'
                    : 'showMonthly'
                  : showAmounts
                    ? 'hideDaily'
                    : 'showDaily'
              )}
            </Text>
            <Icon
              as={showAmounts ? ChevronUp : ChevronDown}
              size={20}
              className="text-primary"
            />
          </Button>
          {showAmounts ? (
            <Card>
              {report.data.buckets
                .filter((bucket) => BigInt(bucket.expenseMinor) > 0n)
                .map((bucket) => (
                  <Row
                    key={bucket.period}
                    title={periodLabel(bucket.period, shownBucket)}
                    detail={formatMinorAmount(
                      bucket.expenseMinor,
                      displayCurrency
                    )}
                  />
                ))}
            </Card>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
