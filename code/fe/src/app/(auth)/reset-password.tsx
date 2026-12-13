import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { Link, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  type TextInput,
  useColorScheme,
  View
} from 'react-native';

import { ErrorMessage, Field, Notice, Screen } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { resetPassword } from '@/features/auth/api';
import { AuthPageHeader } from '@/features/auth/components/auth-page-header';
import {
  MIN_PASSWORD_LENGTH,
  PasswordRequirement
} from '@/features/auth/components/password-requirement';

export default function ResetPasswordScreen() {
  const { t } = useTranslation(['auth', 'common']);
  const dark = useColorScheme() === 'dark';
  const { token = '' } = useLocalSearchParams<{ token?: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const confirmRef = useRef<TextInput>(null);
  const mutation = useMutation({
    mutationFn: () => resetPassword(token, password)
  });
  const mismatch = confirm.length > 0 && password !== confirm;
  const valid =
    token.length >= 32 &&
    password.length >= MIN_PASSWORD_LENGTH &&
    password === confirm;

  if (typeof token !== 'string' || token.length < 32)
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
            {t('resetLinkMissing')}
          </Text>
          <Text
            selectable
            className="text-center text-base text-muted-foreground"
          >
            {t('openThisScreenFromTheLinkInYourEmail')}
          </Text>
          <Link href="/forgot-password" replace asChild>
            <Button role="link" className="mt-2 self-stretch">
              <Text>{t('requestANewLink')}</Text>
            </Button>
          </Link>
          <Link href="/sign-in" replace asChild>
            <Button role="link" variant="link">
              <Text>{t('backToSignIn')}</Text>
            </Button>
          </Link>
        </View>
      </Screen>
    );

  if (mutation.isSuccess) {
    return (
      <Screen>
        <AuthPageHeader title={t('passwordChanged')} />
        <Notice title={t('signInAgain')}>
          {t('everySessionHasEndedSignInAgainWithYour')}
        </Notice>
        <Link href="/sign-in" asChild>
          <Button variant="outline" role="link">
            <Text>{t('backToSignIn')}</Text>
          </Button>
        </Link>
      </Screen>
    );
  }

  const submit = () => {
    if (valid && !mutation.isPending) mutation.mutate();
  };

  return (
    <Screen
      footer={
        <View className="gap-1">
          <Button
            disabled={!valid || mutation.isPending}
            accessibilityState={{
              disabled: !valid || mutation.isPending,
              busy: mutation.isPending
            }}
            onPress={submit}
          >
            {mutation.isPending ? (
              <ActivityIndicator className="text-primary-foreground" />
            ) : (
              <Text>{t('saveNewPassword')}</Text>
            )}
          </Button>
          <Link href="/sign-in" replace asChild>
            <Button role="link" variant="link" size="compact">
              <Text>{t('backToSignIn')}</Text>
            </Button>
          </Link>
        </View>
      }
    >
      <AuthPageHeader
        title={t('setNewPassword')}
        description={t('youllNeedToSignInAgainOnEveryDevice')}
      />
      {mutation.error ? <ErrorMessage error={mutation.error} /> : null}
      <Field
        label={t('newPassword')}
        placeholder={t('createAPassword')}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => confirmRef.current?.focus()}
        value={password}
        onChangeText={setPassword}
      />
      <PasswordRequirement password={password} />
      <Field
        inputRef={confirmRef}
        label={t('confirmNewPassword')}
        placeholder={t('typeItAgain')}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
        value={confirm}
        onChangeText={setConfirm}
        error={mismatch ? t('thePasswordsDontMatch') : undefined}
      />
      {valid ? (
        <Text
          accessibilityLiveRegion="polite"
          className="text-[15px] text-positive"
        >
          {t('passwordsMatch')}
        </Text>
      ) : null}
    </Screen>
  );
}
