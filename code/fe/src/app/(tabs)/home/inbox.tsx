import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { Stack } from 'expo-router/stack';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl } from 'react-native';

import { queryClient } from '@/api/query-client';
import { Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  markAllNotificationsRead,
  markNotificationRead,
  notificationInboxInfiniteQuery,
  notificationInboxQueryKey,
  unreadCountQuery
} from '@/features/account/api';
import { NotificationInbox } from '@/features/account/components/notification-inbox';
import { pendingRequestsQuery } from '@/features/connections/api';
import { incomingGroupInvitationsQuery } from '@/features/groups/api';
import { usePullToRefresh } from '@/lib/pull-to-refresh';
import { THEME_VARIABLES, useThemeVariable } from '@/lib/theme';

export default function InboxScreen() {
  const { t } = useTranslation(['home', 'common']);
  const primary = useThemeVariable(THEME_VARIABLES.primaryText);
  const inbox = useInfiniteQuery(notificationInboxInfiniteQuery());
  const count = useQuery(unreadCountQuery);
  const pending = useRef(false);
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: notificationInboxQueryKey });
  const pull = usePullToRefresh(() =>
    Promise.all([
      refresh(),
      queryClient.invalidateQueries({
        queryKey: incomingGroupInvitationsQuery.queryKey
      }),
      queryClient.invalidateQueries({ queryKey: pendingRequestsQuery.queryKey })
    ])
  );
  const mutation = useMutation({
    mutationFn: (id: string | null) =>
      id ? markNotificationRead(id) : markAllNotificationsRead(),
    onSuccess: refresh,
    onSettled: () => {
      pending.current = false;
    }
  });
  const mark = (id: string | null) => {
    if (pending.current) return;
    pending.current = true;
    mutation.mutate(id);
  };
  const unread =
    count.error || count.isFetching ? 0 : (count.data?.unreadCount ?? 0);
  return (
    <Screen
      refreshControl={
        <RefreshControl {...pull} tintColor={primary} colors={[primary]} />
      }
    >
      <Stack.Screen
        options={{
          headerRight: () =>
            unread > 0 ? (
              <Button
                size="compact"
                variant="link"
                disabled={mutation.isPending}
                onPress={() => mark(null)}
              >
                {mutation.isPending && mutation.variables === null ? (
                  <ActivityIndicator className="text-primary" />
                ) : (
                  <Text>{t('markAllRead')}</Text>
                )}
              </Button>
            ) : null
        }}
      />
      <NotificationInbox
        items={inbox.data?.pages.flatMap((page) => page.items) ?? []}
        error={inbox.error ?? mutation.error}
        isLoading={inbox.isLoading}
        hasNextPage={inbox.hasNextPage}
        isLoadingMore={inbox.isFetchingNextPage}
        busy={mutation.isPending}
        onMarkRead={mark}
        onLoadMore={() => inbox.fetchNextPage()}
        onRetry={() => {
          mutation.reset();
          void refresh();
        }}
      />
    </Screen>
  );
}
