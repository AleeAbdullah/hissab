import { Check } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { queryClient } from '@/api/query-client';
import { getLoginVersion, getTokens } from '@/api/session-store';
import { Card } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { useDialog } from '@/components/ui/dialog';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { profileQuery, updateProfile } from '@/features/account/api';
import { isolate, setLocale } from '@/i18n';
import { isRTL, languageNames, locales, type Locale } from '@/i18n/locale';

export function LocalePicker({
  savedLocale,
  onSaved
}: {
  savedLocale?: Locale;
  onSaved: (at: string) => void;
}) {
  const { t, i18n } = useTranslation(['account', 'common']);
  const dialog = useDialog();
  const [busy, setBusy] = useState(false);
  const currentLocale = i18n.language as Locale;
  const value = savedLocale ?? currentLocale;
  const apply = async (locale: Locale) => {
    if (!getTokens()) return;
    const loginVersion = getLoginVersion();
    setBusy(true);
    try {
      await queryClient.cancelQueries({ queryKey: profileQuery.queryKey });
      if (getLoginVersion() !== loginVersion) return;
      const profile = await updateProfile({ locale });
      await queryClient.cancelQueries({ queryKey: profileQuery.queryKey });
      if (getTokens()?.user.id !== profile.id) return;
      if (getLoginVersion() !== loginVersion) {
        await queryClient.invalidateQueries({
          queryKey: profileQuery.queryKey
        });
        return;
      }
      queryClient.setQueryData(profileQuery.queryKey, profile);
      const invalidation = queryClient.invalidateQueries({
        queryKey: ['home']
      });
      await setLocale(profile.locale);
      await invalidation;
      if (
        getLoginVersion() === loginVersion &&
        getTokens()?.user.id === profile.id
      )
        onSaved(profile.updatedAt);
    } catch {
      if (getLoginVersion() !== loginVersion) return;
      dialog(t('language'), t('changeFailed'), [{ text: t('common:done') }], {
        tone: 'error'
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      {locales.map((locale) => {
        const selected = locale === value;
        return (
          <Button
            key={locale}
            variant="ghost"
            role="radio"
            className="min-h-[52px] justify-start rounded-none border-b border-border py-3"
            disabled={busy}
            accessibilityLabel={languageNames[locale]}
            accessibilityState={{ checked: selected, disabled: busy }}
            onPress={() => {
              if (busy || (selected && locale === currentLocale)) return;
              if (isRTL(locale) !== isRTL(currentLocale)) {
                dialog(
                  t('restartTitle'),
                  t('restartLanguages', {
                    from: isolate(languageNames[currentLocale]),
                    to: isolate(languageNames[locale])
                  }),
                  [
                    { text: t('common:cancel'), style: 'cancel' },
                    {
                      text: t('restart'),
                      onPress: () => {
                        void apply(locale);
                      }
                    }
                  ]
                );
              } else void apply(locale);
            }}
          >
            <Text className="flex-1 text-[17px] font-normal leading-[23px]">
              {isolate(languageNames[locale])}
            </Text>
            {selected ? (
              <Icon as={Check} size={22} className="text-primary" />
            ) : null}
          </Button>
        );
      })}
    </Card>
  );
}
