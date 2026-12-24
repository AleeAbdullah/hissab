import { useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useNavigation, usePreventRemove } from 'expo-router/react-navigation';
import { Stack } from 'expo-router/stack';
import { Ellipsis, X } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';

import { queryClient } from '@/api/query-client';
import { ErrorMessage, Loading } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { homeQuery } from '@/features/home/api';
import { usePersistentDraft } from '@/features/local-data/draft';
import { createPersonalTransaction } from '@/features/personal/api';
import {
  PersonalTransactionEditor,
  type PersonalTransactionFormDraft
} from '@/features/personal/components/personal-transaction-editor';
import { isolate } from '@/i18n';
import { formatDate } from '@/lib/dates';

export default function PersonalTransactionScreen() {
  const { t } = useTranslation(['personal', 'common']);
  const dialog = useDialog();
  const profile = useQuery(profileQuery);
  const persistedDraft = usePersistentDraft<PersonalTransactionFormDraft>(
    'personal-transaction'
  );
  const [liveDraft, setLiveDraft] =
    useState<PersonalTransactionFormDraft | null>(null);
  const { save: saveDraft } = persistedDraft;
  const trackDraft = useCallback(
    (draft: PersonalTransactionFormDraft | null) => {
      setLiveDraft(draft);
      saveDraft(draft);
    },
    [saveDraft]
  );
  const navigation = useNavigation();
  const allowExit = useRef(false);
  const create = useMutation({
    mutationFn: createPersonalTransaction,
    onSuccess: async (entry) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['personal'] }),
        queryClient.invalidateQueries({ queryKey: homeQuery.queryKey })
      ]);
      persistedDraft.clear();
      allowExit.current = true;
      router.back();
      dialog(
        t('savedEntry'),
        t('savedEntryDetails', {
          description: isolate(entry.description),
          date: isolate(formatDate(entry.occurredAt))
        }),
        [{ text: t('common:done') }],
        { tone: 'success' }
      );
    }
  });
  // Keep the sheet open while saving so the result can't navigate another screen.
  usePreventRemove(create.isPending, ({ data }) => {
    if (allowExit.current) navigation.dispatch(data.action);
  });
  const discard = () =>
    dialog(
      t('discardDraftTitle'),
      t('thisRemovesTheSavedPersonalTransactionDetailsFromThisDevice'),
      [
        { text: t('keepEditing'), style: 'cancel' },
        {
          text: t('discardDraft'),
          style: 'destructive',
          onPress: () => {
            persistedDraft.clear();
            router.back();
          }
        }
      ]
    );
  const close = (
    <Button
      variant="ghost"
      className="w-12 px-0"
      disabled={create.isPending}
      accessibilityLabel={t('closeAddTransaction')}
      onPress={() => router.back()}
    >
      <Icon as={X} size={24} />
    </Button>
  );
  const options = liveDraft ? (
    <Button
      variant="ghost"
      className="w-12 px-0"
      disabled={create.isPending}
      accessibilityLabel={t('moreOptions')}
      accessibilityHint={t('discardDraft')}
      onPress={discard}
    >
      <Icon as={Ellipsis} size={22} />
    </Button>
  ) : null;
  return (
    <View className="flex-1 bg-background">
      <Stack.Screen
        options={{
          title: t('addTransaction'),
          headerTitleAlign: 'center',
          headerShadowVisible: false,
          gestureEnabled: !create.isPending,
          headerLeft: () => close,
          headerRight: () => options
        }}
      />
      {Platform.OS === 'android' ? (
        <View className="flex-row items-center gap-1 px-3 pb-2 pt-5">
          {close}
          <Text
            accessibilityRole="header"
            className="flex-1 text-center text-xl font-semibold"
          >
            {t('addTransaction')}
          </Text>
          <View className="w-12">{options}</View>
        </View>
      ) : null}
      {profile.isLoading || !persistedDraft.ready ? (
        <Loading />
      ) : profile.error || !profile.data ? (
        <View className="px-5">
          <ErrorMessage
            error={profile.error ?? new Error(t('profileIsUnavailable'))}
          />
        </View>
      ) : (
        <PersonalTransactionEditor
          displayCurrency={profile.data.displayCurrency}
          error={create.error}
          saving={create.isPending}
          onSave={create.mutate}
          savedDraft={persistedDraft.draft}
          onDraftChange={trackDraft}
        />
      )}
    </View>
  );
}
