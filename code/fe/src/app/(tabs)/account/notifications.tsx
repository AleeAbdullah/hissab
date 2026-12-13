import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import type { NotificationPreferences } from '@/api/contracts';
import { queryClient } from '@/api/query-client';
import {
  Card,
  ErrorMessage,
  Loading,
  Notice,
  Screen,
  SectionLabel
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/components/ui/dialog';
import { ThemedSwitch } from '@/components/ui/switch';
import { Text } from '@/components/ui/text';
import {
  notificationPreferencesQuery,
  updateNotificationPreferences
} from '@/features/account/api';
import {
  canRegisterPushNotifications,
  pushDeviceQuery,
  registerForPushNotifications,
  revokePushNotifications
} from '@/features/account/push';
import { useSession } from '@/features/auth/session';

type PreferenceKey = Exclude<keyof NotificationPreferences, 'updatedAt'>;

export default function NotificationsScreen() {
  const { t } = useTranslation(['account', 'common']);
  const options: { key: PreferenceKey; title: string; description: string }[] =
    [
      {
        key: 'expenseActivityEnabled',
        title: t('expenses'),
        description: t('newAndUpdatedSharedExpenses')
      },
      {
        key: 'settlementActivityEnabled',
        title: t('settlements'),
        description: t('recordedAndUpdatedSettlements')
      },
      {
        key: 'socialActivityEnabled',
        title: t('socialActivity'),
        description: t('connectionAndGroupInvitationUpdates')
      },
      {
        key: 'remindersEnabled',
        title: t('balanceReminders'),
        description: t('manualRemindersFromPeopleYouOwe')
      }
    ];
  const dialog = useDialog();
  const session = useSession();
  const preferences = useQuery(notificationPreferencesQuery);
  const mutation = useMutation({ mutationFn: updateNotificationPreferences });
  const revokePush = useMutation({
    mutationFn: () => revokePushNotifications(session?.user.id ?? '')
  });
  const [setupError, setSetupError] = useState<string>();
  const userId = session?.user.id;
  const pushDevice = useQuery({
    ...pushDeviceQuery(userId ?? ''),
    enabled: !!userId
  });
  const deviceRegistered = pushDevice.data === true;
  const setDeviceRegistered = (registered: boolean) => {
    if (userId)
      queryClient.setQueryData(pushDeviceQuery(userId).queryKey, registered);
  };
  const updating = useRef(false);
  const [isUpdating, setIsUpdating] = useState(false);

  if (preferences.isLoading) return <Loading />;
  const update = async (key: PreferenceKey, value: boolean) => {
    if (updating.current || revokePush.isPending) return;
    updating.current = true;
    setIsUpdating(true);
    setSetupError(undefined);
    try {
      if (key === 'pushEnabled' && value && session?.user.id) {
        await registerForPushNotifications(session.user.id);
        setDeviceRegistered(true);
      }
      const next = await mutation.mutateAsync({ [key]: value });
      queryClient.setQueryData(notificationPreferencesQuery.queryKey, next);
    } catch (error) {
      setSetupError(
        error instanceof Error
          ? error.message
          : t('couldNotUpdateNotificationSettings')
      );
    } finally {
      updating.current = false;
      setIsUpdating(false);
    }
  };

  return (
    <Screen>
      {preferences.error ? (
        <View className="gap-3">
          <ErrorMessage error={preferences.error} />
          <Button
            variant="outline"
            disabled={preferences.isFetching}
            onPress={() => preferences.refetch()}
          >
            <Text>{t('common:tryAgain')}</Text>
          </Button>
        </View>
      ) : null}
      {setupError ? (
        <Notice title={t('couldNotUpdateNotifications')} error>
          {setupError}
        </Notice>
      ) : null}
      <Card>
        {canRegisterPushNotifications() ? (
          preferences.data ? (
            <PreferenceRow
              title={t('pushNotifications')}
              description={t('receiveTallyStickAlertsOnThisDevice')}
              value={preferences.data.pushEnabled && deviceRegistered}
              disabled={isUpdating || revokePush.isPending}
              onChange={(value) => update('pushEnabled', value)}
            />
          ) : null
        ) : (
          <View className="gap-2 p-4 pb-1">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="text-[17px] font-semibold leading-[23px]">
                {t('pushHere')}
              </Text>
              <Text className="rounded-lg bg-muted px-2 py-1 text-[13px] leading-[18px] text-muted-foreground">
                {t('unavailable')}
              </Text>
            </View>
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {t('pushIsntAvailableInThisVersionOfTallyStick')}
            </Text>
          </View>
        )}
        <Link href="/home/inbox" asChild>
          <Button
            role="link"
            size="compact"
            variant="link"
            className="self-start px-4"
          >
            <Text>{t('openInbox')}</Text>
          </Button>
        </Link>
      </Card>
      {preferences.data ? (
        <>
          <View className="gap-1">
            <SectionLabel>{t('pushPreferences')}</SectionLabel>
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {t('pushChoices')}
            </Text>
          </View>
          <Card>
            {options.map((option) => (
              <PreferenceRow
                key={option.key}
                title={option.title}
                description={option.description}
                value={preferences.data[option.key]}
                disabled={isUpdating || revokePush.isPending}
                onChange={(value) => update(option.key, value)}
              />
            ))}
          </Card>
        </>
      ) : null}
      {deviceRegistered ? (
        <Button
          variant="destructiveOutline"
          disabled={revokePush.isPending || isUpdating}
          accessibilityState={{
            disabled: revokePush.isPending || isUpdating,
            busy: revokePush.isPending
          }}
          onPress={() =>
            dialog(
              t('disablePushOnThisDevice'),
              t('thisStopsPushAlertsOnThisInstallationOtherDevices'),
              [
                { text: t('common:cancel'), style: 'cancel' },
                {
                  text: t('disable'),
                  style: 'destructive',
                  onPress: () =>
                    revokePush.mutate(undefined, {
                      onSuccess: () => setDeviceRegistered(false),
                      onError: (error) =>
                        setSetupError(
                          error instanceof Error
                            ? error.message
                            : t('couldNotDisablePushNotifications')
                        )
                    })
                }
              ]
            )
          }
        >
          {revokePush.isPending ? (
            <ActivityIndicator className="text-destructive" />
          ) : (
            <Text>{t('disablePushOnThisDevice2')}</Text>
          )}
        </Button>
      ) : null}
    </Screen>
  );
}

function PreferenceRow({
  title,
  description,
  value,
  disabled,
  onChange
}: {
  title: string;
  description: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View className="gap-2 border-b border-border p-4">
      <View className="min-h-12 flex-row items-center gap-3">
        <View className="flex-1 gap-1">
          <Text className="text-[17px] leading-[23px]">{title}</Text>
          <Text className="text-[13px] leading-[18px] text-muted-foreground">
            {description}
          </Text>
        </View>
        <ThemedSwitch
          accessibilityLabel={title}
          accessibilityHint={description}
          value={value}
          disabled={disabled}
          onValueChange={onChange}
        />
      </View>
    </View>
  );
}
