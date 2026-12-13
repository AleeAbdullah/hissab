import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useNavigation } from 'expo-router/react-navigation';
import { useTranslation } from 'react-i18next';

import { ErrorMessage, Loading, Screen } from '@/components/ui';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { LocalePicker } from '@/features/account/components/locale-picker';

export default function LanguageScreen() {
  const { t } = useTranslation('account');
  const navigation = useNavigation();
  const profile = useQuery(profileQuery);
  if (profile.isLoading) return <Loading />;
  return (
    <Screen>
      <Text accessibilityRole="header" className="text-xl font-semibold">
        {t('chooseLanguage')}
      </Text>
      {profile.error ? <ErrorMessage error={profile.error} /> : null}
      <LocalePicker
        savedLocale={profile.data?.locale}
        onSaved={(at) => {
          if (navigation.isFocused())
            router.dismissTo({
              pathname: '/account',
              params: { saved: 'language', at }
            });
        }}
      />
    </Screen>
  );
}
