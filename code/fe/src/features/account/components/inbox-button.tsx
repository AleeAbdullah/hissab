import { useQuery } from '@tanstack/react-query';
import { Link } from 'expo-router';
import { Inbox } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { unreadCountQuery } from '@/features/account/api';

export function InboxButton() {
  const { t } = useTranslation(['account', 'common']);
  const count = useQuery(unreadCountQuery);
  // A persisted count cannot stand in for a current server response.
  const unread =
    count.isFetchedAfterMount && !count.isFetching && !count.error
      ? (count.data?.unreadCount ?? 0)
      : 0;
  return (
    <Link href="/home/inbox" asChild>
      <Button
        variant="ghost"
        role="link"
        className="min-w-12 gap-1 px-2"
        accessibilityLabel={
          unread > 0 ? t('inboxUnread', { count: unread }) : t('inbox')
        }
      >
        <Icon as={Inbox} size={24} className="text-primary" />
        {unread > 0 ? (
          <View className="min-h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1">
            <Text className="text-xs font-semibold leading-4 text-primary-foreground">
              {unread > 99 ? t('badgeOverflow') : unread}
            </Text>
          </View>
        ) : null}
      </Button>
    </Link>
  );
}
