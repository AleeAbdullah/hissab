import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ThemedSwitch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';

export function IncludeSharedSwitch({
  value,
  onValueChange
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const { t } = useTranslation(['personal', 'common']);
  const detail = t(
    value ? 'countsOnlyYourShareOfEachSharedExpense' : 'personalOnly'
  );
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-3">
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="text-base">{t('includeSharedExpenses')}</Text>
        <Text className="text-[13px] leading-[18px] text-muted-foreground">
          {detail}
        </Text>
      </View>
      <ThemedSwitch
        accessibilityLabel={t('includeSharedExpenses')}
        accessibilityHint={detail}
        value={value}
        onValueChange={onValueChange}
      />
    </View>
  );
}
