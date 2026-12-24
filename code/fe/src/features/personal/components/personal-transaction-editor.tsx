import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, LockKeyhole } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  ScrollView,
  View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type {
  DisplayCurrency,
  PersonalCategoryCode,
  PersonalTransaction,
  PersonalTransactionType
} from '@/api/contracts';
import type { CreatePersonalTransactionDto } from '@/api/generated/types.gen';
import { AmountField } from '@/components/amount-field';
import { DateField } from '@/components/date-field';
import { Card, ErrorMessage, Field, SegmentedControl } from '@/components/ui';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { personalCategoriesQuery } from '@/features/personal/api';
import { CategoryPicker } from '@/features/personal/components/category-picker';
import {
  buildPersonalTransactionBody,
  personalTransactionInitialValues,
  type PersonalTransactionField
} from '@/features/personal/form';
import { todayDate } from '@/lib/dates';

export type PersonalTransactionFormDraft = {
  amount: string;
  categoryCode: PersonalCategoryCode | null;
  description: string;
  merchantOrSource: string;
  notes: string;
  occurredDate: string;
  type: PersonalTransactionType;
};

type FieldErrors = Partial<Record<PersonalTransactionField, string>>;

export function PersonalTransactionEditor({
  displayCurrency,
  error,
  onSave,
  onDraftChange,
  savedDraft,
  saving,
  transaction
}: {
  displayCurrency: DisplayCurrency;
  error?: unknown;
  onSave: (body: CreatePersonalTransactionDto) => void;
  onDraftChange?: (draft: PersonalTransactionFormDraft | null) => void;
  savedDraft?: PersonalTransactionFormDraft | null;
  saving: boolean;
  transaction?: PersonalTransaction;
}) {
  const { t } = useTranslation(['personal', 'common']);
  const TYPES: { label: string; value: PersonalTransactionType }[] = [
    { label: t('expense'), value: 'EXPENSE' },
    { label: t('income'), value: 'INCOME' }
  ];
  const insets = useSafeAreaInsets();
  const [keyboardHeight, setKeyboardHeight] = useState(
    () => Keyboard.metrics()?.height ?? 0
  );
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) =>
      setKeyboardHeight(event.endCoordinates.height)
    );
    const hide = Keyboard.addListener('keyboardDidHide', () =>
      setKeyboardHeight(0)
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const initial = transaction
    ? personalTransactionInitialValues(transaction)
    : (savedDraft ?? null);
  const categories = useQuery(personalCategoriesQuery);
  const [type, setType] = useState<PersonalTransactionType>(
    initial?.type ?? 'EXPENSE'
  );
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const [categoryCode, setCategoryCode] = useState<PersonalCategoryCode | null>(
    initial?.categoryCode ?? null
  );
  const [description, setDescription] = useState(initial?.description ?? '');
  const [occurredDate, setOccurredDate] = useState(
    initial?.occurredDate ?? todayDate()
  );
  const [merchantOrSource, setMerchantOrSource] = useState(
    initial?.merchantOrSource ?? ''
  );
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [detailsOpen, setDetailsOpen] = useState(
    Boolean(initial?.merchantOrSource || initial?.notes)
  );
  const scrollRef = useRef<ScrollView>(null);
  const fieldY = useRef<Partial<Record<PersonalTransactionField, number>>>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  useEffect(() => {
    const value: PersonalTransactionFormDraft = {
      amount,
      categoryCode,
      description,
      merchantOrSource,
      notes,
      occurredDate,
      type
    };
    const hasContent =
      Boolean(
        amount || categoryCode || description || merchantOrSource || notes
      ) ||
      occurredDate !== todayDate() ||
      type !== 'EXPENSE';
    onDraftChange?.(hasContent ? value : null);
  }, [
    amount,
    categoryCode,
    description,
    merchantOrSource,
    notes,
    occurredDate,
    onDraftChange,
    type
  ]);
  // Android reports the keyboard height without the navigation-bar inset.
  const keyboardPadding = keyboardHeight
    ? keyboardHeight + (Platform.OS === 'android' ? insets.bottom : 0)
    : 0;
  const availableCategories = (categories.data ?? []).filter(
    (category) => category.kind === type
  );
  const clearError = (field: PersonalTransactionField) =>
    setFieldErrors((current) =>
      current[field] ? { ...current, [field]: undefined } : current
    );
  const changeType = (value: PersonalTransactionType) => {
    setType(value);
    if (
      !(categories.data ?? []).some(
        (category) => category.kind === value && category.code === categoryCode
      )
    )
      setCategoryCode(null);
  };
  const save = () => {
    const built = buildPersonalTransactionBody({
      amount,
      categoryCode,
      description,
      merchantOrSource,
      notes,
      occurredDate,
      type
    });
    if ('error' in built) {
      setFieldErrors({ [built.field]: t(built.error) });
      scrollRef.current?.scrollTo({
        y: Math.max((fieldY.current[built.field] ?? 0) - 16, 0),
        animated: true
      });
      return;
    }
    setFieldErrors({});
    onSave(built.body);
  };
  const detailsLabel =
    type === 'INCOME' ? t('optionalSource') : t('optionalMerchant');
  const incomplete = !amount.trim() || !categoryCode || !description.trim();
  const saveLabel = transaction
    ? t('saveChanges')
    : type === 'INCOME'
      ? t('saveIncome')
      : t('saveExpense');

  return (
    <View
      collapsable={false}
      className="flex-1"
      style={{ paddingBottom: keyboardPadding }}
    >
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        contentContainerClassName="gap-2 px-5 pb-6 pt-2"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View className="gap-2">
          <SegmentedControl
            options={TYPES}
            value={type}
            onChange={changeType}
          />
          <View className="flex-row items-center justify-center gap-1.5">
            <Icon
              as={LockKeyhole}
              size={14}
              className="text-muted-foreground"
            />
            <Text
              accessibilityLabel={t('onlyYouCanSeeThis')}
              className="shrink text-[13px] leading-[18px] text-muted-foreground"
            >
              {t('private')}
            </Text>
          </View>
          {transaction ? (
            <Text className="text-[15px] leading-[22px] text-muted-foreground">
              {t('earlierInHistory')}
            </Text>
          ) : null}
        </View>

        <View
          onLayout={(event) => {
            fieldY.current.amount = event.nativeEvent.layout.y;
          }}
        >
          <AmountField
            label={t(type === 'INCOME' ? 'amountReceived' : 'amountSpent')}
            displayCurrency={displayCurrency}
            autoFocus={!transaction}
            value={amount}
            onChangeText={(value) => {
              setAmount(value);
              clearError('amount');
            }}
            error={fieldErrors.amount}
          />
        </View>

        <View
          onLayout={(event) => {
            fieldY.current.description = event.nativeEvent.layout.y;
          }}
        >
          <Field
            label={t(type === 'INCOME' ? 'receivedFor' : 'whatWasItFor')}
            placeholder={type === 'INCOME' ? t('egSalary') : t('egGroceries')}
            value={description}
            error={fieldErrors.description}
            onChangeText={(value) => {
              setDescription(value);
              clearError('description');
            }}
          />
        </View>

        <View
          className="gap-2"
          onLayout={(event) => {
            fieldY.current.category = event.nativeEvent.layout.y;
            fieldY.current.date = event.nativeEvent.layout.y;
          }}
        >
          <Card>
            <CategoryPicker
              categories={availableCategories}
              loading={categories.isLoading}
              value={categoryCode}
              onChange={(code) => {
                setCategoryCode(code);
                clearError('category');
              }}
            />
            <View className="border-t border-border">
              <DateField
                value={occurredDate}
                error={fieldErrors.date}
                onChange={(value) => {
                  setOccurredDate(value);
                  clearError('date');
                }}
              />
            </View>
          </Card>
          {categories.error ? <ErrorMessage error={categories.error} /> : null}
          {fieldErrors.category ? (
            <Text
              selectable
              className="text-[13px] leading-[18px] text-destructive"
            >
              {fieldErrors.category}
            </Text>
          ) : null}
        </View>

        <View className="gap-4">
          <Button
            variant="ghost"
            className="min-h-12 w-full justify-start gap-2 px-0"
            accessibilityLabel={t(
              detailsOpen ? 'detailsExpanded' : 'detailsCollapsed',
              { label: detailsLabel }
            )}
            accessibilityState={{ expanded: detailsOpen }}
            onPress={() => setDetailsOpen((open) => !open)}
          >
            <Text className="flex-1 text-[15px] font-semibold text-primary">
              {detailsLabel}
            </Text>
            <Icon
              as={detailsOpen ? ChevronUp : ChevronDown}
              size={20}
              className="text-muted-foreground"
            />
          </Button>
          {detailsOpen ? (
            <>
              <Field
                label={type === 'INCOME' ? t('source') : t('merchant')}
                value={merchantOrSource}
                onChangeText={setMerchantOrSource}
              />
              <Field
                label={t('notes')}
                multiline
                value={notes}
                onChangeText={setNotes}
                textAlignVertical="top"
                className="min-h-24"
              />
            </>
          ) : null}
        </View>
      </ScrollView>
      <View
        className="gap-3 border-t border-border bg-background px-5 pt-3"
        style={{
          paddingBottom: keyboardHeight ? 12 : insets.bottom + 12
        }}
      >
        {error ? <ErrorMessage error={error} /> : null}
        {incomplete && (amount || categoryCode || description) ? (
          <Text className="text-center text-[13px] leading-[18px] text-muted-foreground">
            {t(
              !amount.trim()
                ? 'enterAnAmountGreaterThanZero'
                : !description.trim()
                  ? 'enterADescription'
                  : 'chooseACategory'
            )}
          </Text>
        ) : null}
        <Button
          disabled={saving || incomplete}
          accessibilityState={{ disabled: saving || incomplete, busy: saving }}
          onPress={save}
        >
          {saving ? (
            <ActivityIndicator className="text-primary-foreground" />
          ) : (
            <Text>{saveLabel}</Text>
          )}
        </Button>
      </View>
    </View>
  );
}
