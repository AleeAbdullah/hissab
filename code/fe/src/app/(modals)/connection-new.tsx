import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, useColorScheme, View } from 'react-native';

import { queryClient } from '@/api/query-client';
import { ApiError } from '@/api/transport';
import { ErrorMessage, Field, FormSheet, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  connectionsQuery,
  findCandidate,
  pendingRequestsQuery,
  sendRequest
} from '@/features/connections/api';
import { ConnectionCandidateCard } from '@/features/connections/components/connection-candidate-card';
import { DiscoveryFeedback } from '@/features/connections/components/discovery-feedback';
import { ShareAppButton } from '@/features/connections/components/share-app-button';
import { homeQuery } from '@/features/home/api';
import { isolate } from '@/i18n';

export default function NewConnectionScreen() {
  const { t } = useTranslation(['connections', 'common']);
  const dark = useColorScheme() === 'dark';
  const [email, setEmail] = useState('');
  const searching = useRef(false);
  const sending = useRef(false);
  const lookup = useMutation({
    mutationFn: findCandidate,
    onSettled: () => {
      searching.current = false;
    }
  });
  const send = useMutation({
    mutationFn: sendRequest,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: pendingRequestsQuery.queryKey
        }),
        queryClient.invalidateQueries({ queryKey: connectionsQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: homeQuery.queryKey }),
        queryClient.invalidateQueries({ queryKey: ['activity'] })
      ]);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        lookup.mutate(email.trim().toLowerCase());
    },
    onSettled: () => {
      sending.current = false;
    }
  });
  const normalizedEmail = email.trim().toLowerCase();
  const busy = lookup.isPending || send.isPending;
  const canSearch = normalizedEmail.includes('@') && !busy;
  const candidate =
    lookup.variables === normalizedEmail ? lookup.data : undefined;
  const sent = Boolean(
    candidate && send.isSuccess && send.variables === candidate.userId
  );
  const search = () => {
    if (!canSearch || searching.current || sending.current) return;
    searching.current = true;
    send.reset();
    lookup.mutate(normalizedEmail);
  };

  return (
    <FormSheet
      title={t('addFriend')}
      action={{ label: t('close'), onPress: () => router.back() }}
    >
      <Screen
        footer={
          !candidate ? (
            <Button
              disabled={!canSearch}
              accessibilityState={{
                disabled: !canSearch,
                busy: lookup.isPending
              }}
              onPress={search}
            >
              {lookup.isPending ? (
                <ActivityIndicator className="text-primary-foreground" />
              ) : (
                <Text>{t('findPerson')}</Text>
              )}
            </Button>
          ) : sent ? (
            <Button onPress={() => router.back()}>
              <Text>{t('common:done')}</Text>
            </Button>
          ) : undefined
        }
      >
        {send.error ? <ErrorMessage error={send.error} /> : null}
        {!candidate ? (
          <>
            <View className="gap-2">
              <Text
                accessibilityRole="header"
                className="text-2xl font-semibold"
              >
                {t('findFriend')}
              </Text>
              <Text
                selectable
                className="text-[15px] leading-[22px] text-muted-foreground"
              >
                {t('yourFriendNeedsATallyStickAccountEnterTheEmail')}
              </Text>
            </View>
            <Field
              autoFocus
              label={t('emailAddress')}
              placeholder={t('personExampleCom')}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              maxLength={254}
              editable={!busy}
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                lookup.reset();
                send.reset();
              }}
              onSubmitEditing={search}
              returnKeyType="search"
            />
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {t('checkRecipient')}
            </Text>
            {lookup.isSuccess &&
            lookup.variables === normalizedEmail &&
            !candidate ? (
              <DiscoveryFeedback />
            ) : null}
            {lookup.error ? <DiscoveryFeedback error onRetry={search} /> : null}
            <ShareAppButton />
          </>
        ) : (
          <>
            {sent ? (
              <View className="items-center gap-3 py-4">
                <Image
                  source={
                    dark
                      ? require('@/assets/images/welcome/mail-dark.png')
                      : require('@/assets/images/welcome/mail.png')
                  }
                  accessible={false}
                  contentFit="contain"
                  style={{ width: 158, height: 112 }}
                />
                <Text
                  accessibilityRole="header"
                  className="text-center text-2xl font-semibold"
                >
                  {t('friendRequestSent')}
                </Text>
                <Text className="text-center leading-6 text-muted-foreground">
                  {t('sentNext', { name: isolate(candidate.displayName) })}
                </Text>
              </View>
            ) : candidate.state === 'AVAILABLE' ? (
              <View className="gap-2">
                <Text
                  accessibilityRole="header"
                  className="text-2xl font-semibold"
                >
                  {t('sendQuestion')}
                </Text>
                <Text className="text-[15px] leading-[22px] text-muted-foreground">
                  {t('afterAcceptance')}
                </Text>
              </View>
            ) : null}
            <ConnectionCandidateCard
              candidate={candidate}
              isSending={busy}
              requestSent={sent}
              onSend={() => {
                if (
                  busy ||
                  sending.current ||
                  searching.current ||
                  candidate.state !== 'AVAILABLE' ||
                  send.isSuccess
                )
                  return;
                sending.current = true;
                send.mutate(candidate.userId);
              }}
            />
            {!sent ? (
              <Button
                variant="link"
                disabled={busy}
                onPress={() => {
                  lookup.reset();
                  send.reset();
                }}
              >
                <Text>{t('changeEmail')}</Text>
              </Button>
            ) : null}
          </>
        )}
      </Screen>
    </FormSheet>
  );
}
