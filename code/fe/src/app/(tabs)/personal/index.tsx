import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, Stack, useSegments } from 'expo-router';
import { ChartColumn, Clock, Pencil, UsersRound } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useColorScheme, View } from 'react-native';

import { Icons } from '@/components/icons';
import {
  AmountText,
  Card,
  DayHeading,
  ErrorMessage,
  Loading,
  Screen
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { surfaceVariants } from '@/components/ui/surface';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { groupByDay } from '@/features/activity/presentation';
import { usePersistentDraft } from '@/features/local-data/draft';
import {
  personalHistoryInfiniteQuery,
  personalReportQuery
} from '@/features/personal/api';
import { PersonalHistoryRow } from '@/features/personal/components/personal-history-row';
import type { PersonalTransactionFormDraft } from '@/features/personal/components/personal-transaction-editor';
import { SpendingChart } from '@/features/personal/components/spending-chart';
import {
  spendingRange,
  spendingRangeLabel
} from '@/features/personal/spending';
import { isolate } from '@/i18n';
import { formatDate, formatTime, shiftDate, todayDate } from '@/lib/dates';
import { formatMinorAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

export default function PersonalScreen() {
  const { t } = useTranslation(['personal', 'common', 'home']);
  const dark = useColorScheme() === 'dark';
  const segments = useSegments();
  const { draft, ready } = usePersistentDraft<PersonalTransactionFormDraft>(
    segments[0] === 'personal-transaction' ? null : 'personal-transaction'
  );
  const resume = ready && !!draft;
  const profile = useQuery(profileQuery);
  const [now, setNow] = useState(Date.now);
  const range = spendingRange('1M', new Date(now));
  useEffect(() => {
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.max(0, Date.parse(range.to) - Date.now()) + 50
    );
    return () => clearTimeout(timer);
  }, [range.to]);
  const report = useQuery(personalReportQuery({ ...range, bucket: 'DAY' }));
  const history = useInfiniteQuery(personalHistoryInfiniteQuery({}, 5));
  const recent = useMemo(
    () => history.data?.pages.flatMap((page) => page.items) ?? [],
    [history.data]
  );
  if (profile.isLoading || report.isLoading || history.isLoading)
    return <Loading />;
  if (
    profile.error ||
    report.error ||
    history.error ||
    !profile.data ||
    !report.data
  )
    return (
      <Screen>
        <ErrorMessage
          error={
            profile.error ??
            report.error ??
            history.error ??
            new Error(t('personalDataIsUnavailable'))
          }
        />
      </Screen>
    );
  const net = BigInt(report.data.netMinor);
  const currency = profile.data.displayCurrency;
  const spending = formatMinorAmount(report.data.expenseMinor, currency);
  const income = formatMinorAmount(report.data.incomeMinor, currency);
  const netAmount = formatMinorAmount(report.data.netMinor, currency);
  const signedNet =
    net > 0n ? t('signedIncome', { amount: isolate(netAmount) }) : netAmount;
  const empty =
    !recent.length &&
    BigInt(report.data.incomeMinor) === 0n &&
    BigInt(report.data.expenseMinor) === 0n;
  const end = shiftDate(range.to.slice(0, 10), -1);
  const today = todayDate();
  const laterEntry =
    today > end &&
    recent.some((item) => item.occurredAt.slice(0, 10) === today);

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () =>
            empty ? null : (
              <Link href="/personal-transaction" asChild>
                <Button size="compact" variant="ghost" role="link">
                  <Icon
                    as={resume ? Pencil : Icons.add}
                    size={18}
                    className="text-primary"
                  />
                  <Text className="text-primary">
                    {t(resume ? 'resumeDraft' : 'addTransaction')}
                  </Text>
                </Button>
              </Link>
            )
        }}
      />
      <Screen>
        {empty ? (
          <>
            <Card className="items-center gap-3 p-5">
              <Image
                source={
                  dark
                    ? require('@/assets/images/welcome/personal-dark.png')
                    : require('@/assets/images/welcome/personal.png')
                }
                style={{ width: 172, height: 120 }}
                accessible={false}
              />
              <Text
                accessibilityRole="header"
                className="text-center text-xl font-semibold"
              >
                {t('startPrivate')}
              </Text>
              <Text className="text-center text-base text-muted-foreground">
                {t('home:personalIntro')}
              </Text>
              <Link href="/personal-transaction" asChild>
                <Button className="mt-1 self-stretch" role="link">
                  <Icon
                    as={resume ? Pencil : Icons.add}
                    size={20}
                    className="text-primary-foreground"
                  />
                  <Text className="shrink text-center">
                    {t(resume ? 'resumeDraft' : 'addTransaction')}
                  </Text>
                </Button>
              </Link>
            </Card>
            <View className="flex-row gap-3 px-1">
              <Icon
                as={UsersRound}
                size={20}
                className="mt-0.5 text-muted-foreground"
              />
              <Text className="flex-1 text-[15px] leading-[22px] text-muted-foreground">
                {t('sharedHint')}
              </Text>
            </View>
            <Link href="/personal/spending" asChild>
              <Button variant="link" role="link">
                <Icon as={ChartColumn} size={20} className="text-primary" />
                <Text className="shrink text-center">{t('openReport')}</Text>
              </Button>
            </Link>
          </>
        ) : (
          <>
            <Link href="/personal/spending" asChild>
              <Button
                variant="ghost"
                role="link"
                className={cn(
                  surfaceVariants(),
                  'flex-col items-stretch gap-4 p-4'
                )}
                accessibilityLabel={t('homeSummary', {
                  spent: isolate(spending),
                  income: isolate(income),
                  balanceLabel: t('home:incomeMinusSpending'),
                  balance: isolate(signedNet)
                })}
              >
                <View className="flex-row items-start justify-between gap-2">
                  <View className="min-w-0 flex-1 gap-1">
                    <Text className="text-[15px] font-normal leading-[22px] text-muted-foreground">
                      {today === end
                        ? t('spentThisMonth')
                        : t('spentRange', {
                            range: isolate(spendingRangeLabel(range))
                          })}
                    </Text>
                    <AmountText className="text-[32px] font-semibold leading-[38px]">
                      {spending}
                    </AmountText>
                    <Text className="text-[13px] font-normal leading-[18px] text-muted-foreground">
                      {t('includesYourShareOfSharedExpenses')}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-1">
                    <Text className="text-[15px] leading-[22px] text-primary">
                      {t('reportLabel')}
                    </Text>
                    <Icon
                      as={Icons.chevronRight}
                      size={18}
                      className="text-primary"
                    />
                  </View>
                </View>
                {BigInt(report.data.expenseMinor) > 0n &&
                report.data.buckets.length > 1 ? (
                  <SpendingChart
                    compact
                    buckets={report.data.buckets}
                    range={range}
                    displayCurrency={currency}
                    emptyLabel={t('noSpendingYetThisMonth')}
                  />
                ) : null}
                <View className="flex-row gap-4 border-t border-border pt-3">
                  {[
                    {
                      label: t('income'),
                      value: income,
                      tone: BigInt(report.data.incomeMinor) > 0n
                    },
                    {
                      label: t('home:incomeMinusSpending'),
                      value: signedNet,
                      tone: net !== 0n
                    }
                  ].map((figure, index) => (
                    <View
                      key={figure.label}
                      className={cn(
                        'flex-1 gap-0.5',
                        index === 1 && 'items-end'
                      )}
                    >
                      <Text className="text-[13px] font-normal leading-[18px] text-muted-foreground">
                        {figure.label}
                      </Text>
                      <AmountText
                        className={cn(
                          'text-base font-semibold tabular-nums leading-[22px]',
                          figure.tone &&
                            (index === 1 && net < 0n
                              ? 'text-destructive'
                              : 'text-positive')
                        )}
                      >
                        {figure.value}
                      </AmountText>
                    </View>
                  ))}
                </View>
              </Button>
            </Link>
            {laterEntry ? (
              <View className="flex-row gap-3 rounded-xl bg-accent p-4">
                <Icon as={Clock} size={20} className="mt-0.5 text-primary" />
                <View className="flex-1 gap-1">
                  <Text className="font-semibold">
                    {t('dateInHistory', {
                      date: isolate(formatDate(today, false))
                    })}
                  </Text>
                  <Text className="text-[15px] leading-[22px] text-muted-foreground">
                    {t('reportEnds', {
                      date: isolate(formatDate(end, false)),
                      time: isolate(formatTime(range.to, true))
                    })}
                  </Text>
                </View>
              </View>
            ) : null}
            <View className="gap-2">
              <View className="flex-row items-center justify-between gap-2">
                <Text
                  accessibilityRole="header"
                  className="flex-1 text-xl font-semibold"
                >
                  {t('history')}
                </Text>
                <Link href="/personal/transactions" asChild>
                  <Button
                    variant="link"
                    size="compact"
                    role="link"
                    className="px-0"
                  >
                    <Text>{t('seeAll')}</Text>
                    <Icon
                      as={Icons.chevronRight}
                      size={18}
                      className="text-primary"
                    />
                  </Button>
                </Link>
              </View>
              {recent.length ? (
                groupByDay(recent).map((day) => (
                  <View key={day.title}>
                    <DayHeading>{day.title}</DayHeading>
                    {day.items.map((item, index) => (
                      <PersonalHistoryRow
                        key={`${item.kind}-${item.id}`}
                        divided={index > 0}
                        displayCurrency={profile.data.displayCurrency}
                        item={item}
                      />
                    ))}
                  </View>
                ))
              ) : (
                <Text selectable>{t('noHistoryYet')}</Text>
              )}
            </View>
          </>
        )}
      </Screen>
    </>
  );
}
