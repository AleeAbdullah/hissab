import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useNavigation } from 'expo-router/react-navigation';
import { ListFilter, UsersRound, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  useColorScheme,
  View,
  type GestureResponderEvent
} from 'react-native';

import type { ActivityItem } from '@/api/contracts';
import {
  Chip,
  DayHeading,
  ErrorMessage,
  Loading,
  Screen
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import {
  activityAreaFromParam,
  activityInfiniteQuery
} from '@/features/activity/api';
import { ActivityEventRow } from '@/features/activity/components/activity-event-row';
import {
  ActivityFilterSheet,
  activityAreas,
  type ActivityLedgerChoice,
  type ActivityFilters
} from '@/features/activity/components/activity-filter-sheet';
import {
  activityDayLabel,
  collapseInvitations
} from '@/features/activity/presentation';
import { connectionsQuery } from '@/features/connections/api';
import { groupsQuery } from '@/features/groups/api';
import { isolate } from '@/i18n';
import { todayDate } from '@/lib/dates';
import { usePullToRefresh } from '@/lib/pull-to-refresh';
import { THEME_VARIABLES, useThemeVariable } from '@/lib/theme';

export default function ActivityScreen() {
  const { t } = useTranslation(['activity', 'common']);
  const primary = useThemeVariable(THEME_VARIABLES.primary);
  const params = useLocalSearchParams<{
    area?: string;
    ledgerId?: string;
    filters?: string;
    ledgerName?: string;
  }>();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filterButton = useRef<GestureResponderEvent['currentTarget'] | null>(
    null
  );
  const wasOpen = useRef(false);
  const groups = useQuery(groupsQuery);
  const connections = useQuery(connectionsQuery);
  const filters = {
    area: activityAreaFromParam(params.area),
    ledgerId: typeof params.ledgerId === 'string' ? params.ledgerId : undefined
  };
  const activity = useInfiniteQuery(activityInfiniteQuery(filters));
  const pull = usePullToRefresh(() => activity.refetch());
  const profile = useQuery(profileQuery);
  const items = useMemo(
    () => activity.data?.pages.flatMap((page) => page.items) ?? [],
    [activity.data]
  );
  const sections = groupByDay(collapseInvitations(items));
  const ledgers: ActivityLedgerChoice[] = [
    ...(groups.data ?? []).map((group) => ({
      id: group.id,
      name: group.name,
      type: 'GROUP' as const,
      subtitle: group.status === 'ARCHIVED' ? t('archived') : ''
    })),
    ...(connections.data ?? []).map((connection) => ({
      id: connection.ledgerId,
      name: connection.displayName,
      type: 'DIRECT' as const,
      subtitle: ''
    }))
  ].sort((left, right) => left.name.localeCompare(right.name));
  if (
    filters.ledgerId &&
    !ledgers.some((ledger) => ledger.id === filters.ledgerId)
  ) {
    ledgers.unshift({
      id: filters.ledgerId,
      name:
        items.find((item) => item.ledger?.id === filters.ledgerId)?.ledger
          ?.name ??
        params.ledgerName ??
        t('archivedLedger'),
      subtitle: t('selectedLedgerHistory')
    });
  }
  const selectedLedgerName = ledgers.find(
    (ledger) => ledger.id === filters.ledgerId
  )?.name;
  const hasFilters = Boolean(filters.area || filters.ledgerId);
  const differentDay = todayDate() !== new Date().toISOString().slice(0, 10);
  const empty =
    !hasFilters && !items.length && activity.isSuccess && !profile.error;
  const open = filtersOpen || params.filters === 'open';
  useEffect(() => {
    if (wasOpen.current && !open) {
      const frame = requestAnimationFrame(() => {
        if (filterButton.current) {
          filterButton.current.focus();
          AccessibilityInfo.sendAccessibilityEvent(
            filterButton.current,
            'focus'
          );
        }
      });
      wasOpen.current = open;
      return () => cancelAnimationFrame(frame);
    }
    wasOpen.current = open;
  }, [open]);
  const close = () => {
    setFiltersOpen(false);
    router.setParams({ filters: undefined });
  };
  const apply = (next: ActivityFilters) => {
    router.setParams({
      area: next.area,
      ledgerId: next.ledgerId,
      ledgerName: next.ledgerId
        ? ledgers.find((ledger) => ledger.id === next.ledgerId)?.name
        : undefined,
      filters: undefined
    });
    setFiltersOpen(false);
  };

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: empty
            ? undefined
            : () => (
                <Button
                  size="compact"
                  variant="ghost"
                  accessibilityLabel={t('filterByGroupOrFriend')}
                  accessibilityState={{ expanded: open }}
                  onPress={(event) => {
                    filterButton.current = event.currentTarget;
                    setFiltersOpen(true);
                  }}
                >
                  <Icon as={ListFilter} size={18} className="text-primary" />
                  <Text className="text-primary">{t('filters')}</Text>
                </Button>
              )
        }}
      />
      <View
        collapsable={false}
        className="flex-1"
        accessibilityElementsHidden={open}
        importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
      >
        <Screen
          refreshControl={
            <RefreshControl {...pull} tintColor={primary} colors={[primary]} />
          }
        >
          {activity.error || profile.error ? (
            <ErrorMessage error={activity.error ?? profile.error} />
          ) : null}
          {!empty ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 grow-0"
              contentContainerClassName="gap-2 px-5"
            >
              {activityAreas.map((area) => (
                <Chip
                  key={area.value ?? 'all'}
                  label={t(area.label)}
                  selected={filters.area === area.value}
                  onPress={() => apply({ ...filters, area: area.value })}
                />
              ))}
            </ScrollView>
          ) : null}
          {filters.ledgerId ? (
            <View className="flex-row">
              <Chip
                selected
                label={selectedLedgerName ?? t('selectedLedger')}
                trailingIcon={X}
                accessibilityLabel={t('removeFilter', {
                  name: isolate(selectedLedgerName ?? t('selectedLedger'))
                })}
                onPress={() => apply({ ...filters, ledgerId: undefined })}
              />
            </View>
          ) : null}
          {activity.isLoading || profile.isLoading ? (
            <Loading />
          ) : items.length ? (
            sections.map((section) => (
              <View key={section.title}>
                <DayHeading>
                  {differentDay
                    ? t('activityDate', { date: isolate(section.title) })
                    : section.title}
                </DayHeading>
                <View>
                  {section.items.map((item, index) =>
                    profile.data ? (
                      <ActivityEventRow
                        key={item.id}
                        divided={index > 0}
                        item={item}
                        currentUserId={profile.data.id}
                        displayCurrency={profile.data.displayCurrency}
                      />
                    ) : null
                  )}
                </View>
              </View>
            ))
          ) : activity.isSuccess && !profile.error ? (
            <EmptyActivity
              filtered={hasFilters}
              onReset={() => {
                apply({});
              }}
            />
          ) : null}
          {activity.hasNextPage ? (
            <Button
              variant="outline"
              disabled={activity.isFetchingNextPage}
              accessibilityState={{
                disabled: activity.isFetchingNextPage,
                busy: activity.isFetchingNextPage
              }}
              onPress={() => activity.fetchNextPage()}
            >
              {activity.isFetchingNextPage ? (
                <ActivityIndicator className="text-primary" />
              ) : (
                <Text>{t('loadMoreActivity')}</Text>
              )}
            </Button>
          ) : null}
        </Screen>
      </View>
      {open ? (
        <ActivityFilterSheet
          filters={filters}
          ledgers={ledgers}
          error={groups.error ?? connections.error}
          loading={groups.isLoading || connections.isLoading}
          onRetry={() => {
            void groups.refetch();
            void connections.refetch();
          }}
          onClose={close}
          onApply={apply}
        />
      ) : null}
    </>
  );
}

function EmptyActivity({
  filtered,
  onReset
}: {
  filtered: boolean;
  onReset: () => void;
}) {
  const { t } = useTranslation(['activity', 'common', 'home']);
  const navigation = useNavigation();
  const dark = useColorScheme() === 'dark';
  return (
    <View className="items-center gap-3 py-10">
      <Image
        source={
          filtered
            ? dark
              ? require('@/assets/images/welcome/mail-dark.png')
              : require('@/assets/images/welcome/mail.png')
            : dark
              ? require('@/assets/images/welcome/receipt-dark.png')
              : require('@/assets/images/welcome/receipt.png')
        }
        accessible={false}
        contentFit="contain"
        style={{ width: 158, height: 112 }}
      />
      <Text
        selectable
        className="text-center text-xl font-semibold leading-[26px]"
      >
        {filtered
          ? t('noActivityWithTheseFilters')
          : t('nothingHasHappenedYet')}
      </Text>
      <Text selectable className="text-center leading-6 text-muted-foreground">
        {filtered
          ? t('tryAnotherTypeGroupOrFriend')
          : t('sharedExpensesPaymentsGroupsAndFriendsWill')}
      </Text>
      {filtered ? (
        <Button variant="outline" onPress={onReset} className="mt-2 w-full">
          <Text>{t('resetFilters')}</Text>
        </Button>
      ) : (
        <Button
          role="link"
          className="mt-2 w-full"
          onPress={() =>
            navigation
              .getParent()
              ?.navigate('groups', { screen: 'index', pop: true })
          }
        >
          <Icon as={UsersRound} className="text-primary-foreground" size={20} />
          <Text>{t('home:goToGroups')}</Text>
        </Button>
      )}
    </View>
  );
}

function groupByDay(items: ActivityItem[]) {
  const sections: { title: string; items: ActivityItem[] }[] = [];
  for (const item of items) {
    const title = activityDayLabel(item.createdAt);
    const last = sections.at(-1);
    if (last?.title === title) last.items.push(item);
    else sections.push({ title, items: [item] });
  }
  return sections;
}
