import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
  TextInput,
  View
} from 'react-native';

import type { DisplayCurrency } from '@/api/contracts';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { isolate } from '@/i18n';
import { logicalTextAlign } from '@/i18n/locale';
import { currencySymbol } from '@/lib/money';
export { currencySymbol } from '@/lib/money';

// iOS number pads have no return key; inputs opt into this "Done" bar by its ID.
export const DONE_BAR_ID = 'decimal-done';

function DoneBar() {
  const { t } = useTranslation('common');
  if (Platform.OS !== 'ios') return null;
  return (
    <InputAccessoryView nativeID={DONE_BAR_ID}>
      <View className="flex-row justify-end border-t border-border bg-muted px-2">
        <Button variant="link" size="compact" onPress={Keyboard.dismiss}>
          <Text>{t('done')}</Text>
        </Button>
      </View>
    </InputAccessoryView>
  );
}

// Shared amount entry for personal transactions, bills and payments.
export function AmountField({
  displayCurrency,
  label,
  value,
  onChangeText,
  autoFocus,
  editable = true,
  error,
  inputRef
}: {
  displayCurrency: DisplayCurrency;
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  autoFocus?: boolean;
  editable?: boolean;
  error?: string;
  inputRef?: RefObject<TextInput | null>;
}) {
  const { t, i18n } = useTranslation('common');
  return (
    <View className="gap-1.5">
      {/* Mounted before the input so an auto-focused field finds its bar. */}
      <DoneBar />
      <Text className="text-[13px] text-muted-foreground">{label}</Text>
      <View className="min-h-14 flex-row items-center gap-2">
        <Text className="text-2xl font-medium text-muted-foreground">
          {currencySymbol(displayCurrency)}
        </Text>
        <TextInput
          ref={inputRef}
          inputAccessoryViewID={DONE_BAR_ID}
          accessibilityLabel={t('amountLabel', {
            currency: isolate(displayCurrency),
            label
          })}
          autoFocus={autoFocus}
          editable={editable}
          keyboardType="decimal-pad"
          placeholder={t('zero')}
          value={value}
          onChangeText={onChangeText}
          className="min-w-0 flex-1 py-0 text-[40px] font-semibold tabular-nums leading-[48px] text-foreground placeholder:text-muted-foreground"
          style={{ textAlign: logicalTextAlign('start', i18n.language) }}
        />
      </View>
      {error ? (
        <Text
          selectable
          className="text-[13px] leading-[18px] text-destructive"
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}
