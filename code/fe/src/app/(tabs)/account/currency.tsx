import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useNavigation } from 'expo-router/react-navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import type { DisplayCurrency } from '@/api/contracts';
import { queryClient } from '@/api/query-client';
import { ErrorMessage, Loading, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { profileQuery, updateProfile } from '@/features/account/api';
import { CurrencyPicker } from '@/features/auth/currency-picker';
import { homeQuery } from '@/features/home/api';

export default function CurrencyScreen() {
  const { t } = useTranslation(['account', 'common']);
  const navigation = useNavigation();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const profile = useQuery(profileQuery);
  const [choice, setChoice] = useState<DisplayCurrency>();
  const save = useMutation({
    mutationFn: (displayCurrency: DisplayCurrency) =>
      updateProfile({ displayCurrency }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(profileQuery.queryKey, updated);
      await queryClient.invalidateQueries({ queryKey: homeQuery.queryKey });
      if (!navigation.isFocused()) return;
      if (from === 'profile') router.back();
      else
        router.dismissTo({
          pathname: '/account',
          params: { saved: 'currency', at: updated.updatedAt }
        });
    }
  });
  if (profile.isLoading) return <Loading />;
  if (profile.error || !profile.data)
    return (
      <Screen>
        <ErrorMessage error={profile.error} />
      </Screen>
    );
  const selected = choice ?? profile.data.displayCurrency;
  const disabled = save.isPending || selected === profile.data.displayCurrency;
  return (
    <Screen
      footer={
        <Button
          disabled={disabled}
          accessibilityState={{ disabled, busy: save.isPending }}
          onPress={() => save.mutate(selected)}
        >
          {save.isPending ? (
            <ActivityIndicator className="text-primary-foreground" />
          ) : (
            <Text>{t('save')}</Text>
          )}
        </Button>
      }
    >
      {save.error ? <ErrorMessage error={save.error} /> : null}
      <CurrencyPicker
        value={selected}
        onChange={setChoice}
        disabled={save.isPending}
      />
    </Screen>
  );
}
