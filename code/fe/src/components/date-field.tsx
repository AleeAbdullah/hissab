import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { CalendarDays, ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Row } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { intlLocale } from '@/i18n';
import {
  dateLabel,
  localDateKey,
  localPickerDate,
  todayDate
} from '@/lib/dates';
import { THEME_VARIABLES, useThemeVariable } from '@/lib/theme';

export function DateField({
  error,
  disabled = false,
  allowFuture = false,
  onChange,
  value
}: {
  error?: string;
  disabled?: boolean;
  allowFuture?: boolean;
  onChange: (value: string) => void;
  value: string;
}) {
  const { t } = useTranslation('common');
  const primaryColor = useThemeVariable(THEME_VARIABLES.primary);
  const [picking, setPicking] = useState(false);
  const today = todayDate();
  return (
    <View className="gap-1.5">
      <Row
        title={t('date')}
        detail={dateLabel(value, today)}
        detailClassName="max-w-[62%]"
        leading={<Icon as={CalendarDays} size={20} className="text-primary" />}
        trailing={<Icon as={ChevronRight} size={18} className="text-primary" />}
        disabled={disabled}
        onPress={() => setPicking(!picking)}
      />
      {error ? (
        <Text
          selectable
          className="text-[13px] leading-[18px] text-destructive"
        >
          {error}
        </Text>
      ) : null}
      {picking ? (
        <DateTimePicker
          mode="date"
          display="inline"
          locale={intlLocale()}
          positiveButton={{ label: t('done') }}
          negativeButton={{ label: t('cancel') }}
          presentation="dialog"
          value={localPickerDate(value)}
          accentColor={primaryColor}
          maximumDate={allowFuture ? undefined : localPickerDate(today)}
          onValueChange={(_, date) => {
            if (!disabled) onChange(localDateKey(date));
            setPicking(false);
          }}
          onDismiss={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}
