import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { DisplayCurrency, PersonalReportBucket } from '@/api/contracts';
import { AmountText, Card } from '@/components/ui';
import { Text } from '@/components/ui/text';
import { isolate } from '@/i18n';
import { formatMinorAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

export function PersonalHistorySummary({
  displayCurrency,
  report,
  title,
  caption,
  type,
  loading
}: {
  displayCurrency: DisplayCurrency;
  report?: Pick<
    PersonalReportBucket,
    'incomeMinor' | 'expenseMinor' | 'netMinor'
  >;
  title: string;
  caption?: string;
  type?: 'INCOME' | 'EXPENSE';
  loading: boolean;
}) {
  const { t } = useTranslation(['personal', 'common']);
  const income = BigInt(report?.incomeMinor ?? '0');
  const spending = BigInt(report?.expenseMinor ?? '0');
  const net = BigInt(report?.netMinor ?? '0');
  const money = (amount: bigint) =>
    formatMinorAmount(amount.toString(), displayCurrency);
  const figures = [
    ...(type !== 'EXPENSE'
      ? [
          {
            label: t('income'),
            value: money(income),
            tone: income > 0n ? 'text-positive' : undefined
          }
        ]
      : []),
    ...(type !== 'INCOME'
      ? [{ label: t('spending'), value: money(spending), tone: undefined }]
      : []),
    ...(!type
      ? [
          {
            label: t('net'),
            value:
              net > 0n
                ? t('signedIncome', { amount: isolate(money(net)) })
                : money(net),
            tone:
              net < 0n
                ? 'text-destructive'
                : net > 0n
                  ? 'text-positive'
                  : undefined
          }
        ]
      : [])
  ];
  const pending = loading || !report;
  return (
    <Card className="px-4 py-3">
      <View
        accessible
        accessibilityLabel={t(
          caption ? 'summaryLabel' : 'summaryWithoutCaption',
          {
            title,
            caption: caption ?? '',
            figures: pending
              ? t('loadingTotals')
              : figures
                  .map((figure) =>
                    t('itemValue', {
                      label: figure.label,
                      value: isolate(figure.value)
                    })
                  )
                  .join(t('listSeparator'))
          }
        )}
        className={cn(
          'gap-2',
          type && 'flex-row flex-wrap items-center justify-between'
        )}
      >
        <Text className="shrink text-[15px] font-semibold leading-[22px]">
          {title}
        </Text>
        <View className={cn('flex-row gap-4', type && 'shrink')}>
          {figures.map((figure) => (
            <View
              key={figure.label}
              className={cn('gap-0.5', type ? 'shrink' : 'flex-1')}
            >
              <Text className="text-[13px] leading-[18px] text-muted-foreground">
                {figure.label}
              </Text>
              {pending ? (
                <View className="h-[22px] w-20 rounded bg-muted" />
              ) : (
                <AmountText
                  className={cn(
                    'text-base font-semibold tabular-nums leading-[22px]',
                    figure.tone
                  )}
                >
                  {figure.value}
                </AmountText>
              )}
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}
