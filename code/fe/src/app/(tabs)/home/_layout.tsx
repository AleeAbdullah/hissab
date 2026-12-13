import { Image } from 'expo-image';
import { Stack } from 'expo-router/stack';
import { useTranslation } from 'react-i18next';
import { useColorScheme, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { InboxButton } from '@/features/account/components/inbox-button';
import { LARGE_TEXT_SCALE } from '@/lib/text-scale';

export default function HomeLayout() {
  const { t } = useTranslation(['home', 'common']);
  const dark = useColorScheme() === 'dark';
  return (
    <Stack
      screenOptions={{
        headerBackButtonDisplayMode: 'minimal',
        headerShadowVisible: false
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          title: t('tallyStick'),
          headerRight: () => <InboxButton />,
          headerTitleAlign: 'center',
          headerTitle: () => (
            <View className="flex-row items-center gap-2">
              <Image
                source={
                  dark
                    ? require('@/assets/images/icons/icon-light.png')
                    : require('@/assets/images/icons/icon-dark.png')
                }
                contentFit="contain"
                accessible={false}
                style={{ width: 28, height: 28 }}
              />
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={LARGE_TEXT_SCALE}
                className="font-serif text-2xl"
              >
                {t('tallyStick')}
              </Text>
            </View>
          )
        }}
      />
      <Stack.Screen
        name="inbox"
        options={{ title: t('inbox'), headerTitleAlign: 'center' }}
      />
    </Stack>
  );
}
