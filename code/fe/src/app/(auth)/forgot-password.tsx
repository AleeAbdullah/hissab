import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, useColorScheme, View } from 'react-native';

import { ErrorMessage, Field, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { forgotPassword } from '@/features/auth/api';
import { AuthPageHeader } from '@/features/auth/components/auth-page-header';
import { isEmail } from '@/features/auth/validation';
import { isolate } from '@/i18n';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const dark = useColorScheme() === 'dark';
  const [email, setEmail] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const mutation = useMutation({ mutationFn: forgotPassword });

  if (mutation.isSuccess) {
    return (
      <Screen>
        <View className="flex-grow items-center justify-center gap-4">
          <Image
            source={
              dark
                ? require('@/assets/images/welcome/mail-dark.png')
                : require('@/assets/images/welcome/mail.png')
            }
            style={{ width: 144, height: 101 }}
            contentFit="contain"
            accessible={false}
          />
          <Text
            selectable
            accessibilityRole="header"
            className="text-center text-[32px] font-semibold leading-[38px]"
          >
            {t('checkYourEmail')}
          </Text>
          <Text
            selectable
            className="text-center text-base text-muted-foreground"
          >
            {t('resetEmailSent', { email: isolate(email.trim()) })}
          </Text>
          <Link href="/sign-in" replace asChild>
            <Button className="mt-2 self-stretch" role="link">
              <Text>{t('backToSignIn')}</Text>
            </Button>
          </Link>
          <Button
            variant="link"
            onPress={() => {
              mutation.reset();
              setEmailTouched(false);
              setEmail('');
            }}
          >
            <Text>{t('anotherEmail')}</Text>
          </Button>
        </View>
      </Screen>
    );
  }

  const emailValid = isEmail(email);
  const submit = () => {
    if (emailValid && !mutation.isPending) mutation.mutate(email.trim());
  };

  return (
    <Screen
      footer={
        <View className="gap-1">
          <Button
            disabled={!emailValid || mutation.isPending}
            accessibilityState={{
              disabled: !emailValid || mutation.isPending,
              busy: mutation.isPending
            }}
            onPress={submit}
          >
            {mutation.isPending ? (
              <ActivityIndicator className="text-primary-foreground" />
            ) : (
              <Text>{t('sendResetLink')}</Text>
            )}
          </Button>
          <Link href="/sign-in" asChild replace>
            <Button variant="link" size="compact" role="link">
              <Text>{t('backToSignIn')}</Text>
            </Button>
          </Link>
        </View>
      }
    >
      <AuthPageHeader
        title={t('resetPassword')}
        description={t('enterTheEmailOnYourAccountAndWellSend')}
      />
      {mutation.error ? <ErrorMessage error={mutation.error} /> : null}
      <Field
        label={t('email')}
        placeholder={t('youexamplecom')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="send"
        onSubmitEditing={submit}
        onBlur={() => setEmailTouched(true)}
        error={
          emailTouched && email.trim() && !emailValid
            ? t('enterAFullEmailAddressLikeNameexamplecom')
            : undefined
        }
        value={email}
        onChangeText={setEmail}
      />
    </Screen>
  );
}
