import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import type { Href } from 'expo-router';
import { Link, router } from 'expo-router';
import { useNavigation } from 'expo-router/react-navigation';
import {
  ArrowLeftRight,
  CircleCheck,
  Plus,
  Shapes,
  ShieldCheck,
  UsersRound,
  Wallet
} from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { RefreshControl, useColorScheme, View } from 'react-native';

import type { Home, HomeRecentItem } from '@/api/contracts';
import { Icons } from '@/components/icons';
import {
  AmountText,
  Card,
  DayHeading,
  ErrorMessage,
  IconTile,
  ListRow,
  Loading,
  Screen,
  SectionLabel
} from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { surfaceVariants } from '@/components/ui/surface';
import { Text } from '@/components/ui/text';
import { profileQuery } from '@/features/account/api';
import { groupByDay } from '@/features/activity/presentation';
import { userBalancesQuery } from '@/features/balances/api';
import { connectionsQuery } from '@/features/connections/api';
import { groupsQuery } from '@/features/groups/api';
import { homeQuery } from '@/features/home/api';
import { CATEGORY_ICONS } from '@/features/personal/components/category-picker';
import { i18n, isolate } from '@/i18n';
import { categoryName } from '@/i18n/categories';
import { formatMonth } from '@/lib/dates';
import { absMinor, formatMinorAmount } from '@/lib/money';
import { usePullToRefresh } from '@/lib/pull-to-refresh';
import { useLargeText } from '@/lib/text-scale';
import { THEME_VARIABLES, useThemeVariable } from '@/lib/theme';
import { cn } from '@/lib/utils';

type AmountTone = 'positive' | 'negative' | 'neutral';

const toneClass: Record<AmountTone, string> = {
  positive: 'text-positive',
  negative: 'text-destructive',
  neutral: 'text-foreground'
};

const amountTone = (net: bigint): AmountTone =>
  net > 0n ? 'positive' : net < 0n ? 'negative' : 'neutral';

export default function HomeScreen() {
  const { t } = useTranslation(['home', 'common', 'personal', 'expenses']);
  const navigation = useNavigation();
  const dark = useColorScheme() === 'dark';
  const primary = useThemeVariable(THEME_VARIABLES.primaryText);
  const home = useQuery(homeQuery);
  const profile = useQuery(profileQuery);
  const sharedNet = BigInt(home.data?.shared.totalNetMinor ?? '0');
  const personalNet = BigInt(home.data?.personal.monthNetMinor ?? '0');
  const ledgers = home.data?.shared.unsettledLedgerCount ?? 0;
  const multiple = ledgers > 1;
  const empty =
    !!home.data &&
    !home.data.recent.length &&
    !ledgers &&
    sharedNet === 0n &&
    personalNet === 0n;
  const balances = useQuery({ ...userBalancesQuery, enabled: multiple });
  const groups = useQuery({ ...groupsQuery, enabled: empty });
  const friends = useQuery({ ...connectionsQuery, enabled: empty });
  const pull = usePullToRefresh(() =>
    Promise.all([
      home.refetch(),
      multiple && balances.refetch(),
      empty && groups.refetch(),
      empty && friends.refetch()
    ])
  );
  const largeText = useLargeText();
  if (home.isLoading) return <Loading />;
  if (!home.data)
    return (
      <Screen>
        <ErrorMessage error={home.error ?? new Error(t('homeIsUnavailable'))} />
        <Button
          variant="outline"
          disabled={home.isFetching}
          onPress={() => home.refetch()}
        >
          <Text>{t('tryAgain')}</Text>
        </Button>
      </Screen>
    );

  const { currency, personal, shared, recent } = home.data;
  const sharedExpense: Href = {
    pathname: '/shared-expense',
    params: { choose: '1' }
  };
  const canShare =
    empty &&
    ((friends.isSuccess && friends.data.length > 0) ||
      (groups.isSuccess &&
        groups.data.some(
          (group) =>
            group.status === 'ACTIVE' &&
            group.membershipStatus === 'ACTIVE' &&
            group.memberCount >= 2
        )));
  // Separate debts from amounts due to you. A zero net can still mean two open bills.
  const open = multiple
    ? (balances.data?.ledgers
        .map((row) => BigInt(row.netMinor))
        .filter((net) => net !== 0n) ?? [])
    : [sharedNet];
  const amounts =
    multiple &&
    (balances.error ||
      open.length !== ledgers ||
      balances.data?.totalNetMinor !== shared.totalNetMinor)
      ? []
      : [open.filter((net) => net < 0n), open.filter((net) => net > 0n)].filter(
          (side) => side.length
        );
  const month = formatMonth(
    home.dataUpdatedAt ? new Date(home.dataUpdatedAt) : new Date()
  );
  const monthlyAmount = formatMinorAmount(personal.monthNetMinor, currency);

  return (
    <Screen
      refreshControl={
        <RefreshControl {...pull} tintColor={primary} colors={[primary]} />
      }
    >
      {home.error ? <ErrorMessage error={home.error} /> : null}
      {empty ? (
        <>
          <Text
            accessibilityRole="header"
            className="text-[32px] font-semibold leading-[38px]"
          >
            {t('whatToTrack')}
          </Text>
          {(
            [
              {
                title: t('splitABill'),
                intro: canShare
                  ? t('expenses:chooseGroupOrFriend')
                  : t('splitIntro'),
                image: dark
                  ? require('@/assets/images/welcome/shared-dark.png')
                  : require('@/assets/images/welcome/shared.png'),
                href: canShare ? sharedExpense : '/groups',
                label: canShare ? t('sharedExpense') : t('goToGroups'),
                icon: canShare ? Plus : UsersRound,
                variant: 'default'
              },
              {
                title: t('trackSpending'),
                intro: t('personalIntro'),
                image: dark
                  ? require('@/assets/images/welcome/personal-dark.png')
                  : require('@/assets/images/welcome/personal.png'),
                href: '/personal-transaction',
                label: t('personal:addPersonalTransaction'),
                icon: Plus,
                variant: 'outline'
              }
            ] as const
          ).map((action) => (
            <Card key={action.title} className="gap-4 p-4">
              <View className="flex-row items-center gap-3">
                <View className="min-w-0 flex-1 gap-1">
                  <Text
                    accessibilityRole="header"
                    className="text-xl font-semibold leading-[26px]"
                  >
                    {action.title}
                  </Text>
                  <Text className="text-[15px] leading-[22px] text-muted-foreground">
                    {action.intro}
                  </Text>
                </View>
                {!largeText ? (
                  <Image
                    source={action.image}
                    accessible={false}
                    contentFit="contain"
                    style={{ width: 104, height: 76 }}
                  />
                ) : null}
              </View>
              <Button
                role="link"
                variant={action.variant}
                onPress={() =>
                  action.href === '/groups'
                    ? navigation
                        .getParent()
                        ?.navigate('groups', { screen: 'index', pop: true })
                    : router.push(action.href)
                }
              >
                <Icon
                  as={action.icon}
                  size={20}
                  className={
                    action.variant === 'default'
                      ? 'text-primary-foreground'
                      : 'text-primary'
                  }
                />
                <Text className="shrink text-center">{action.label}</Text>
              </Button>
            </Card>
          ))}
          <View className="flex-row items-center justify-center gap-2">
            <Icon
              as={ShieldCheck}
              size={18}
              className="text-muted-foreground"
            />
            <Text className="shrink text-[15px] leading-[22px] text-muted-foreground">
              {t('neverMovesMoney')}
            </Text>
          </View>
        </>
      ) : (
        <>
          <Button
            onPress={() =>
              navigation
                .getParent()
                ?.navigate('groups', { screen: 'index', pop: true })
            }
            role="link"
            variant="ghost"
            className={cn(
              surfaceVariants(),
              'flex-col items-stretch gap-3 p-4'
            )}
          >
            <View className="flex-row items-center gap-3">
              <IconTile icon={UsersRound} />
              <Text className="flex-1 font-semibold">
                {t('sharedBalances')}
              </Text>
              <Icon
                as={Icons.chevronRight}
                size={20}
                className="text-primary"
              />
            </View>
            {!ledgers ? (
              <View className="flex-row items-center gap-2">
                <Icon as={CircleCheck} size={20} className="text-positive" />
                <Text className="shrink text-base font-semibold">
                  {t('allSettled')}
                </Text>
              </View>
            ) : amounts.length ? (
              <View
                className={cn(
                  'gap-4',
                  !largeText && 'flex-row flex-wrap justify-between'
                )}
              >
                {amounts.map((side) => {
                  const total = side.reduce((sum, net) => sum + net, 0n);
                  return (
                    <View key={amountTone(total)} className="shrink gap-1">
                      <Text className="text-[15px] font-normal leading-[22px] text-muted-foreground">
                        {amounts.length > 1
                          ? t(total < 0n ? 'youOwe' : 'youreOwed')
                          : t(total < 0n ? 'oweBalances' : 'owedBalances', {
                              count: side.length
                            })}
                      </Text>
                      <AmountText
                        className={cn(
                          'font-semibold tabular-nums',
                          amounts.length > 1
                            ? 'text-2xl leading-8'
                            : 'text-[32px] leading-[38px]',
                          toneClass[amountTone(total)]
                        )}
                      >
                        {formatMinorAmount(absMinor(total), currency)}
                      </AmountText>
                    </View>
                  );
                })}
              </View>
            ) : (
              <Text className="text-base font-semibold text-primary">
                {t('viewOpenBalances')}
              </Text>
            )}
          </Button>

          <Button
            onPress={() =>
              navigation
                .getParent()
                ?.navigate('personal', { screen: 'index', pop: true })
            }
            role="link"
            variant="ghost"
            className={cn(
              surfaceVariants(),
              'flex-col items-stretch gap-3 p-4'
            )}
          >
            <View className="flex-row items-center gap-3">
              <IconTile icon={Wallet} />
              <Text className="flex-1 font-semibold">
                {t('personalMonth', { month: isolate(month) })}
              </Text>
              <Icon
                as={Icons.chevronRight}
                size={20}
                className="text-primary"
              />
            </View>
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <Text className="text-[15px] font-normal leading-[22px] text-muted-foreground">
                {t('incomeMinusSpending')}
              </Text>
              <AmountText
                className={cn(
                  'text-xl font-semibold tabular-nums',
                  personalNet > 0n && 'text-positive',
                  personalNet < 0n && 'text-destructive'
                )}
              >
                {personalNet > 0n
                  ? t('personal:signedIncome', {
                      amount: isolate(monthlyAmount)
                    })
                  : monthlyAmount}
              </AmountText>
            </View>
          </Button>

          <View className={cn('gap-3', !largeText && 'flex-row')}>
            <Link href={sharedExpense} asChild>
              <Button
                role="link"
                className={cn('px-2', !largeText && 'flex-1')}
              >
                <Icon as={Plus} size={18} className="text-primary-foreground" />
                <Text className="shrink text-center">{t('sharedExpense')}</Text>
              </Button>
            </Link>

            <Link href="/personal-transaction" asChild>
              <Button
                role="link"
                variant="outline"
                className={cn('px-2', !largeText && 'flex-1')}
                accessibilityLabel={t('personal:addPersonalTransaction')}
              >
                <Icon as={Plus} size={18} className="text-primary" />
                <Text className="shrink text-center">
                  {t('personalTransaction')}
                </Text>
              </Button>
            </Link>
          </View>
          <View className="gap-2">
            <View className="flex-row flex-wrap items-center justify-between gap-2">
              <SectionLabel>{t('recent')}</SectionLabel>
              <Link href="/activity" asChild>
                <Button
                  variant="link"
                  size="compact"
                  className="px-0"
                  role="link"
                >
                  <Text>{t('sharedActivity')}</Text>
                  <Icon
                    as={Icons.chevronRight}
                    size={17}
                    className="text-primary"
                  />
                </Button>
              </Link>
            </View>
            {recent.length ? (
              groupByDay(recent).map((day) => (
                <View key={day.title}>
                  <DayHeading>{day.title}</DayHeading>
                  {day.items.map((item, index) => (
                    <RecentRow
                      key={`${item.kind}-${item.id}-${item.createdAt}`}
                      item={item}
                      currency={currency}
                      viewerId={profile.data?.id}
                      divided={index > 0}
                    />
                  ))}
                </View>
              ))
            ) : (
              <Text selectable className="leading-6 text-muted-foreground">
                {t('noRecentActivityYet')}
              </Text>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

function RecentRow({
  item,
  currency,
  viewerId,
  divided
}: {
  item: HomeRecentItem;
  currency: Home['currency'];
  viewerId?: string;
  divided: boolean;
}) {
  const { title, subtitle, amount, tone, href } = recentPresentation(
    item,
    currency,
    viewerId
  );
  return (
    <ListRow
      href={href}
      title={title}
      subtitle={subtitle}
      divided={divided}
      accessibilityLabel={i18n.t('home:rowLabel', {
        title: isolate(title),
        subtitle: isolate(subtitle),
        amount: isolate(amount ?? '')
      })}
      leading={
        <IconTile
          icon={
            item.kind === 'SHARED_SETTLEMENT'
              ? ArrowLeftRight
              : item.category
                ? CATEGORY_ICONS[item.category.code]
                : Shapes
          }
        />
      }
      trailing={
        amount ? (
          <Text
            selectable
            className={cn(
              'text-base font-semibold tabular-nums leading-[22px]',
              toneClass[tone]
            )}
          >
            {amount}
          </Text>
        ) : null
      }
    />
  );
}

function recentPresentation(
  item: HomeRecentItem,
  currency: Home['currency'],
  viewerId?: string
): {
  title: string;
  subtitle: string;
  amount: string | null;
  tone: AmountTone;
  href: Href;
} {
  const where = item.ledger?.name ?? i18n.t('home:sharedLedger');
  const deleted = item.eventType?.endsWith('_DELETED') ?? false;
  const edited = item.eventType?.endsWith('_REPLACED') ?? false;
  const money = (minor: string) => formatMinorAmount(minor, currency);
  if (item.kind === 'PERSONAL_INCOME' || item.kind === 'PERSONAL_EXPENSE') {
    const income = item.kind === 'PERSONAL_INCOME';
    const tag = income ? i18n.t('home:income') : i18n.t('home:expense');
    return {
      title:
        item.description ??
        (item.category ? categoryName(item.category.code) : undefined) ??
        tag,
      subtitle: i18n.t('home:personalCategory', {
        category: isolate(
          item.category ? categoryName(item.category.code) : tag
        )
      }),
      amount: income
        ? i18n.t('personal:signedIncome', {
            amount: isolate(money(item.amountMinor))
          })
        : money(item.amountMinor),
      tone: income ? 'positive' : 'neutral',
      href: {
        pathname: '/personal/[transactionId]',
        params: { transactionId: item.id }
      }
    };
  }
  if (item.kind === 'SHARED_EXPENSE')
    return {
      title: item.description ?? i18n.t('home:sharedExpense'),
      subtitle: i18n.t(
        deleted
          ? 'home:sharedDeleted'
          : edited
            ? 'home:sharedEdited'
            : 'home:sharedShare',
        { ledger: isolate(where) }
      ),
      // A snapshot saved before shareMinor existed shows no amount until the refetch lands.
      amount:
        deleted || item.shareMinor == null ? null : money(item.shareMinor),
      tone: 'neutral',
      href: { pathname: '/expense/[expenseId]', params: { expenseId: item.id } }
    };
  const name = (user: HomeRecentItem['from'], fallback: string) =>
    !user
      ? fallback
      : user.userId === viewerId
        ? i18n.t('home:you')
        : user.displayName;
  const to = name(item.to, i18n.t('home:member'));
  return {
    title: i18n.t(
      item.from?.userId === viewerId
        ? 'home:paidByYou'
        : item.to?.userId === viewerId
          ? 'home:paidToYou'
          : 'home:paidPerson',
      {
        from: isolate(name(item.from, i18n.t('home:member'))),
        to: isolate(to)
      }
    ),
    subtitle: i18n.t(
      deleted
        ? 'home:paymentDeleted'
        : edited
          ? 'home:paymentEdited'
          : 'home:paymentLedger',
      { ledger: isolate(where) }
    ),
    amount: deleted ? null : money(item.amountMinor),
    tone: 'neutral',
    href: { pathname: '/payment/[paymentId]', params: { paymentId: item.id } }
  };
}
