import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useNavigation } from 'expo-router/react-navigation';
import {
  ArrowLeftRight,
  BellRing,
  ChevronRight,
  ReceiptText,
  UsersRound,
  type LucideIcon
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, useColorScheme, View } from 'react-native';

import type { InAppNotification } from '@/api/contracts';
import { ErrorMessage } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { pendingRequestsQuery } from '@/features/connections/api';
import { incomingGroupInvitationsQuery } from '@/features/groups/api';
import { reminderLedgerHref } from '@/features/reminders/navigation';
import { isolate } from '@/i18n';
import { dateLabel, formatTime, localDateKey, todayDate } from '@/lib/dates';
import { cn } from '@/lib/utils';

const KIND_ICONS: Record<InAppNotification['kind'], LucideIcon> = {
  EXPENSE: ReceiptText,
  SETTLEMENT: ArrowLeftRight,
  SOCIAL: UsersRound,
  REMINDER: BellRing
};

export function NotificationInbox({
  error,
  hasNextPage,
  isLoading,
  isLoadingMore,
  busy,
  items,
  onLoadMore,
  onMarkRead,
  onRetry
}: {
  error: unknown;
  hasNextPage: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  busy: boolean;
  items: InAppNotification[];
  onLoadMore: () => void;
  onMarkRead: (id: string) => void;
  onRetry: () => void;
}) {
  const { t } = useTranslation([
    'account',
    'common',
    'home',
    'groups',
    'connections'
  ]);
  const navigation = useNavigation();
  // Social rows can first appear after mount, including on a later page.
  // Enabling a query must recheck even a recently cached response.
  const invitations = useQuery({
    ...incomingGroupInvitationsQuery,
    enabled: items.some((item) => item.eventType === 'group.invitation_sent'),
    staleTime: 0
  });
  const requests = useQuery({
    ...pendingRequestsQuery,
    enabled: items.some((item) => item.eventType === 'connection.created'),
    staleTime: 0
  });
  const dark = useColorScheme() === 'dark';
  const today = todayDate();
  return (
    <View className="gap-4">
      {error ? (
        <View className="gap-3 pb-4">
          <ErrorMessage error={error} />
          <Button variant="outline" onPress={onRetry}>
            <Text>{t('common:tryAgain')}</Text>
          </Button>
        </View>
      ) : null}
      {isLoading ? (
        <ActivityIndicator
          accessibilityLabel={t('loadingNotifications')}
          className="text-primary"
        />
      ) : items.length ? (
        <View>
          {items.map((item, index) => {
            const unread = !item.readAt;
            const day = localDateKey(new Date(item.createdAt));
            const date = t('notificationTime', {
              day:
                day === today
                  ? t('common:today')
                  : isolate(dateLabel(day, today)),
              time: isolate(formatTime(item.createdAt, true))
            });
            // Read status is independent of whether a reply is still needed.
            const pending =
              item.eventType === 'group.invitation_sent' &&
              invitations.isFetchedAfterMount &&
              !invitations.isFetching &&
              !invitations.error
                ? invitations.data?.some(
                    (invite) =>
                      invite.groupId === item.aggregateId &&
                      invite.invitedByUserId === item.actorUserId &&
                      Date.parse(invite.invitedAt) <= Date.parse(item.createdAt)
                  )
                : item.eventType === 'connection.created' &&
                    requests.isFetchedAfterMount &&
                    !requests.isFetching &&
                    !requests.error
                  ? requests.data?.some(
                      (request) => request.id === item.aggregateId
                    )
                  : undefined;
            const status =
              pending === undefined
                ? undefined
                : t(pending ? 'waitingForReply' : 'noReplyNeeded');
            const href =
              pending === false
                ? null
                : item.eventType === 'connection.created'
                  ? '/groups/friends/requests'
                  : item.eventType === 'connection.accepted'
                    ? '/groups/friends'
                    : item.eventType === 'group.invitation_sent'
                      ? '/groups'
                      : reminderLedgerHref({ ...item.details, ...item });
            const label = t(
              unread ? 'unreadNotification' : 'readNotification',
              {
                title: isolate(item.title),
                body: status
                  ? t('alertWithStatus', {
                      message: isolate(item.body),
                      status
                    })
                  : isolate(item.body),
                date: isolate(date)
              }
            );
            const content = (
              <View className="w-full flex-row items-start gap-3">
                <Icon
                  as={KIND_ICONS[item.kind]}
                  size={20}
                  className={cn(
                    'mt-1',
                    unread ? 'text-primary' : 'text-muted-foreground'
                  )}
                />
                <View className="min-w-0 flex-1 gap-1">
                  {item.kind === 'REMINDER' ? (
                    <Text className="text-base font-semibold leading-[22px]">
                      {item.title}
                    </Text>
                  ) : null}
                  <Text
                    selectable
                    className={cn(
                      'text-base leading-[22px]',
                      unread && item.kind !== 'REMINDER'
                        ? 'font-semibold'
                        : 'font-normal'
                    )}
                  >
                    {item.body}
                  </Text>
                  {status ? (
                    <Text
                      className={cn(
                        'text-[13px] font-medium leading-[18px]',
                        pending ? 'text-primary' : 'text-muted-foreground'
                      )}
                    >
                      {status}
                    </Text>
                  ) : null}
                  <View className="flex-row items-center gap-2">
                    {unread ? (
                      <View className="size-2 rounded-full bg-primary" />
                    ) : null}
                    <Text className="shrink text-[13px] font-normal leading-[18px] text-muted-foreground">
                      {date}
                    </Text>
                  </View>
                </View>
                {href ? (
                  <Icon
                    as={ChevronRight}
                    size={18}
                    className="self-center text-primary"
                  />
                ) : null}
              </View>
            );
            const destination =
              item.eventType === 'connection.created'
                ? t('connections:requests')
                : item.eventType === 'connection.accepted'
                  ? t('groups:friends')
                  : item.eventType === 'group.invitation_sent'
                    ? t('groups:groups')
                    : item.kind === 'REMINDER'
                      ? t('home:openBalance')
                      : t('home:openRecord');
            return (
              <View
                key={item.id}
                className={cn(
                  'pt-3',
                  index > 0 && 'border-t border-border',
                  !unread && 'pb-3'
                )}
              >
                {href ? (
                  <Button
                    variant="ghost"
                    role="link"
                    className="h-auto items-stretch justify-start px-0 py-0"
                    accessibilityLabel={label}
                    accessibilityHint={destination}
                    disabled={busy}
                    onPress={() => {
                      if (unread) onMarkRead(item.id);
                      if (href === '/groups')
                        navigation
                          .getParent()
                          ?.navigate('groups', { screen: 'index', pop: true });
                      else router.navigate(href);
                    }}
                  >
                    {content}
                  </Button>
                ) : (
                  <View accessible accessibilityLabel={label}>
                    {content}
                  </View>
                )}
                {unread ? (
                  <Button
                    variant="link"
                    size="compact"
                    disabled={busy}
                    className="ms-8 self-start px-0"
                    onPress={() => onMarkRead(item.id)}
                  >
                    <Text className="text-[13px] font-medium leading-[18px] text-muted-foreground">
                      {t('home:markRead')}
                    </Text>
                  </Button>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : !error ? (
        <View className="items-center gap-3 py-10">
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
            selectable
            accessibilityRole="header"
            className="text-center text-xl font-semibold leading-[26px]"
          >
            {t('home:upToDate')}
          </Text>
          <Text
            selectable
            className="text-center leading-6 text-muted-foreground"
          >
            {t('home:inboxIntro')}
          </Text>
          <Link href="/activity" asChild>
            <Button role="link" variant="link">
              <Text>{t('home:viewSharedActivity')}</Text>
            </Button>
          </Link>
        </View>
      ) : null}
      {hasNextPage ? (
        <Button
          variant="outline"
          disabled={isLoadingMore}
          onPress={onLoadMore}
          className="mt-4"
        >
          {isLoadingMore ? (
            <ActivityIndicator className="text-primary" />
          ) : (
            <Text>{t('loadMore')}</Text>
          )}
        </Button>
      ) : null}
    </View>
  );
}
