import {
  BedDouble,
  BriefcaseBusiness,
  BusFront,
  Check,
  Clapperboard,
  ChevronRight,
  X,
  CircleDollarSign,
  Gift,
  HeartPulse,
  PlugZap,
  RotateCcw,
  Shapes,
  ShoppingBag,
  ShoppingBasket,
  Store,
  UtensilsCrossed,
  Wallet,
  type LucideIcon
} from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Modal, ScrollView, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import type { PersonalCategoryCode } from '@/api/contracts';
import { Row } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { categoryName } from '@/i18n/categories';
import { useLargeText } from '@/lib/text-scale';
import { cn } from '@/lib/utils';

export const CATEGORY_ICONS: Record<PersonalCategoryCode, LucideIcon> = {
  FOOD_AND_DRINK: UtensilsCrossed,
  GROCERIES: ShoppingBasket,
  TRANSPORT: BusFront,
  ACCOMMODATION: BedDouble,
  UTILITIES: PlugZap,
  ENTERTAINMENT: Clapperboard,
  SHOPPING: ShoppingBag,
  HEALTHCARE: HeartPulse,
  OTHER: Shapes,
  SALARY: Wallet,
  FREELANCE: BriefcaseBusiness,
  BUSINESS: Store,
  GIFTS: Gift,
  REFUNDS: RotateCcw,
  OTHER_INCOME: CircleDollarSign
};

// Shared by personal transactions and shared expenses.
export function CategoryPicker<T extends PersonalCategoryCode>({
  categories,
  loading,
  disabled,
  onChange,
  value
}: {
  categories: { code: T; name: string }[];
  loading: boolean;
  disabled?: boolean;
  onChange: (code: T) => void;
  value: T | null;
}) {
  const { t } = useTranslation(['personal', 'common', 'expenses']);
  const [open, setOpen] = useState(false);
  const largeText = useLargeText();
  if (loading)
    return (
      <View className="min-h-12 items-start justify-center">
        <ActivityIndicator
          accessibilityLabel={t('loadingCategories')}
          className="text-primary"
        />
      </View>
    );
  return (
    <>
      <Row
        title={t('category')}
        leading={
          <Icon
            as={value ? CATEGORY_ICONS[value] : Shapes}
            size={20}
            className="text-primary"
          />
        }
        detail={value ? categoryName(value) : t('expenses:chooseCategory')}
        detailClassName={!value ? 'text-primary' : undefined}
        trailing={<Icon as={ChevronRight} size={18} className="text-primary" />}
        disabled={disabled || categories.length === 0}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <Modal
          visible
          transparent
          animationType="slide"
          onRequestClose={() => setOpen(false)}
        >
          <SafeAreaProvider>
            <View className="flex-1 justify-end">
              <View className="absolute inset-0 bg-scrim opacity-50 dark:opacity-70" />
              <SafeAreaView
                edges={['bottom']}
                accessibilityViewIsModal
                onAccessibilityEscape={() => setOpen(false)}
                className="max-h-[92%] rounded-t-[20px] bg-background"
              >
                <View className="flex-row items-center gap-2 px-5 pt-4">
                  <Text
                    accessibilityRole="header"
                    className="min-w-0 flex-1 text-2xl font-semibold"
                  >
                    {t('expenses:chooseCategory')}
                  </Text>
                  <Button
                    variant="ghost"
                    className="w-12 px-0"
                    accessibilityLabel={t('common:cancel')}
                    onPress={() => setOpen(false)}
                  >
                    <Icon as={X} size={22} />
                  </Button>
                </View>
                <ScrollView
                  className="shrink"
                  contentContainerClassName="gap-4 p-5 pt-2"
                  keyboardShouldPersistTaps="handled"
                >
                  <Text className="text-[15px] leading-[22px] text-muted-foreground">
                    {t(
                      categories.some((item) => item.code === 'SALARY')
                        ? 'incomeQuestion'
                        : 'expenseQuestion'
                    )}
                  </Text>
                  <View
                    accessibilityLabel={t('category')}
                    accessibilityRole="radiogroup"
                    className="-mx-1 flex-row flex-wrap"
                  >
                    {categories.map((category) => {
                      const selected = category.code === value;
                      return (
                        <View
                          key={category.code}
                          className={largeText ? 'w-full p-1' : 'w-1/2 p-1'}
                        >
                          <Button
                            variant="ghost"
                            role="radio"
                            accessibilityLabel={categoryName(category.code)}
                            disabled={disabled}
                            accessibilityState={{ checked: selected, disabled }}
                            onPress={() => {
                              onChange(category.code);
                              setOpen(false);
                            }}
                            className={cn(
                              'h-auto flex-1 justify-start gap-2 border border-border bg-card px-3 py-4',
                              selected && 'border-primary bg-accent'
                            )}
                          >
                            <Icon
                              as={CATEGORY_ICONS[category.code]}
                              size={20}
                              className="text-primary"
                            />
                            <Text className="min-w-0 flex-1 text-[15px] font-medium leading-5">
                              {categoryName(category.code)}
                            </Text>
                            {selected ? (
                              <Icon
                                as={Check}
                                className="text-primary"
                                size={16}
                              />
                            ) : null}
                          </Button>
                        </View>
                      );
                    })}
                  </View>
                </ScrollView>
              </SafeAreaView>
            </View>
          </SafeAreaProvider>
        </Modal>
      ) : null}
    </>
  );
}
