import { Check } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { DisplayCurrency } from '@/api/contracts';
import { AmountText, Card } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { isolate } from '@/i18n';
import { formatMinorAmount } from '@/lib/money';
import { cn } from '@/lib/utils';

const displayCurrencies: DisplayCurrency[] = [
  'PKR',
  'USD',
  'GBP',
  'EUR',
  'AED',
  'SAR'
];

export function CurrencyPicker({
  value,
  onChange,
  disabled
}: {
  value: DisplayCurrency;
  onChange: (value: DisplayCurrency) => void;
  disabled: boolean;
}) {
  const { t } = useTranslation(['account', 'common']);
  return (
    <>
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-xl font-semibold">
          {t('chooseSymbol')}
        </Text>
        <Text className="text-[15px] leading-[22px] text-muted-foreground">
          {t('displayCurrencyChangesTheSymbolTallyStickUsesFor')}
        </Text>
      </View>
      <Card>
        {displayCurrencies.map((code) => {
          const selected = code === value;
          return (
            <Button
              key={code}
              role="radio"
              variant="ghost"
              disabled={disabled}
              accessibilityState={{ checked: selected, disabled }}
              className={cn(
                'min-h-[52px] flex-wrap justify-start gap-3 rounded-none border-b border-border py-3',
                selected && 'bg-accent'
              )}
              onPress={() => onChange(code)}
            >
              <View
                className={cn(
                  'size-5 items-center justify-center rounded-full border border-muted-foreground',
                  selected && 'border-primary bg-primary'
                )}
              >
                {selected ? (
                  <Icon
                    as={Check}
                    size={14}
                    className="text-primary-foreground"
                  />
                ) : null}
              </View>
              <Text className="flex-1 text-base font-semibold">
                {isolate(code)}
              </Text>
              <AmountText className="max-w-full shrink text-base">
                {formatMinorAmount('100000', code)}
              </AmountText>
            </Button>
          );
        })}
      </Card>
      <View className="flex-row flex-wrap items-center justify-between gap-3 rounded-2xl bg-accent p-4">
        <View className="min-w-0 shrink gap-1">
          <Text className="font-semibold">
            {t('exampleCurrency', { currency: isolate(value) })}
          </Text>
          <Text className="text-[13px] text-muted-foreground">
            {t('noConversion')}
          </Text>
        </View>
        <AmountText className="shrink text-xl font-semibold">
          {formatMinorAmount('100000', value)}
        </AmountText>
      </View>
    </>
  );
}
