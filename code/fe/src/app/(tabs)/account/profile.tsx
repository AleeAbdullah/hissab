import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useNavigation } from 'expo-router/react-navigation';
import { Banknote } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import type { Profile } from '@/api/contracts';
import { queryClient } from '@/api/query-client';
import {
  Avatar,
  Card,
  ErrorMessage,
  Field,
  Loading,
  Row,
  Screen
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery, updateProfile } from '@/features/account/api';
import { homeQuery } from '@/features/home/api';

export default function ProfileScreen() {
  const query = useQuery(profileQuery);
  if (query.isLoading) return <Loading />;
  if (query.error || !query.data)
    return (
      <Screen>
        <ErrorMessage error={query.error} />
      </Screen>
    );
  return <ProfileForm key={query.data.id} profile={query.data} />;
}

function ProfileForm({ profile }: { profile: Profile }) {
  const { t } = useTranslation(['account', 'common']);
  const navigation = useNavigation();
  const [name, setName] = useState<string>();
  const displayName = name ?? profile.displayName;
  const mutation = useMutation({
    mutationFn: () => updateProfile({ displayName: displayName.trim() }),
    onSuccess: async (updated) => {
      queryClient.setQueryData(profileQuery.queryKey, updated);
      await queryClient.invalidateQueries({ queryKey: homeQuery.queryKey });
      if (navigation.isFocused())
        router.dismissTo({
          pathname: '/account',
          params: { saved: 'name', at: updated.updatedAt }
        });
    }
  });
  const disabled =
    mutation.isPending ||
    !displayName.trim() ||
    displayName.trim() === profile.displayName;
  return (
    <Screen
      footer={
        <Button
          disabled={disabled}
          accessibilityState={{ disabled, busy: mutation.isPending }}
          onPress={() => mutation.mutate()}
        >
          {mutation.isPending ? (
            <ActivityIndicator className="text-primary-foreground" />
          ) : (
            <Text>{t('save')}</Text>
          )}
        </Button>
      }
    >
      {mutation.error ? <ErrorMessage error={mutation.error} /> : null}
      <View className="items-center">
        <Avatar large name={displayName.trim() || profile.displayName} />
      </View>
      <Field
        label={t('displayName')}
        value={displayName}
        onChangeText={setName}
        editable={!mutation.isPending}
        hint={t('everyoneYouShareALedgerWithSeesThisName')}
      />
      <Field
        label={t('email')}
        value={profile.email}
        editable={false}
        hint={t('changingYourEmailIsNotSupportedInThisVersion')}
      />
      <Card>
        <Row
          title={t('displayCurrency')}
          leading={<Icon as={Banknote} size={20} className="text-primary" />}
          detail={profile.displayCurrency}
          disabled={mutation.isPending}
          href={{ pathname: '/account/currency', params: { from: 'profile' } }}
        />
      </Card>
    </Screen>
  );
}
