import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { ShieldCheck, UsersRound, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { IconTile, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { LARGE_TEXT_SCALE, useLargeText } from '@/lib/text-scale';

const illustration = {
  light: require('@/assets/images/welcome/tally-stick.png'),
  dark: require('@/assets/images/welcome/tally-stick-dark.png')
};

export default function WelcomeScreen() {
  const { t } = useTranslation(['auth', 'common', 'home']);
  const points = [
    { icon: UsersRound, title: t('shareWithOthers'), detail: t('whoPaidWhat') },
    {
      icon: Wallet,
      title: t('trackYourSpending'),
      detail: t('privateIncomeAndExpenses')
    }
  ];
  const scheme = useColorScheme();
  const largeText = useLargeText();
  return (
    <SafeAreaView edges={['top', 'bottom']} className="flex-1 bg-background">
      <Screen>
        <View className="flex-grow justify-between gap-8">
          <View className="flex-grow justify-center gap-6 py-4">
            {/* Decorative: a split tally stick, the product's namesake. Hidden at large text so the actions stay in view. */}
            {largeText ? null : (
              <Image
                source={illustration[scheme === 'dark' ? 'dark' : 'light']}
                contentFit="contain"
                accessible={false}
                style={{ width: '100%', height: 190 }}
              />
            )}
            <View className="gap-4">
              {/* The wordmark is already display-sized; scaling it further splits the name mid-word. */}
              <Text
                selectable
                maxFontSizeMultiplier={LARGE_TEXT_SCALE}
                className="font-serif text-[56px] font-medium leading-[60px]"
              >
                {t('tallyStick')}
              </Text>
              <View className="h-px w-12 bg-primary" />
            </View>
            <View className="gap-4">
              {points.map((point) => (
                <View key={point.title} className="flex-row items-center gap-3">
                  <IconTile icon={point.icon} />
                  <View className="flex-1 gap-0.5">
                    <Text
                      selectable
                      className="text-[17px] font-semibold leading-[22px]"
                    >
                      {point.title}
                    </Text>
                    <Text
                      selectable
                      className="text-[15px] leading-[22px] text-muted-foreground"
                    >
                      {point.detail}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
          <View className="gap-2.5">
            <Link href="/register" asChild>
              <Button role="link">
                <Text>{t('createAccount')}</Text>
              </Button>
            </Link>
            <Link href="/sign-in" asChild>
              <Button variant="outline" role="link">
                <Text>{t('signIn')}</Text>
              </Button>
            </Link>
            <View className="mt-1 flex-row items-center justify-center gap-1.5">
              <Icon
                as={ShieldCheck}
                size={18}
                className="text-muted-foreground"
              />
              <Text
                selectable
                className="shrink text-center text-[13px] leading-[18px] text-muted-foreground"
              >
                {t('home:neverMovesMoney')}
              </Text>
            </View>
          </View>
        </View>
      </Screen>
    </SafeAreaView>
  );
}
