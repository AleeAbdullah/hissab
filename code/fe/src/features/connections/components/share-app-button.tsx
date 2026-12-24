import { Share2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Share } from 'react-native';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

export function ShareAppButton() {
  const { t } = useTranslation('connections');
  return (
    <Button
      variant="outline"
      onPress={() =>
        void Share.share({
          message: t('shareMessage', { url: 'https://hissabapp.vercel.app/' })
        })
      }
    >
      <Icon as={Share2} size={20} className="text-primary" />
      <Text>{t('shareApp')}</Text>
    </Button>
  );
}
