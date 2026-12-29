import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { borderRadius, colors, fontSize, spacing } from '@/constants/theme';
import { useTrendSettings } from '@/hooks/useTrendSettings';
import { latinDigits } from '@/lib/trend';
import { formatNumber } from '@/utils/formatters';

/** Empty input = automatic; invalid input is ignored and the old value kept. */
function Field({ label, hint, value, max, onSave }: {
  label: string; hint: string; value: number | null; max?: number; onSave: (v: number | null) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const text = latinDigits(draft).replace(/[,٬\s]/g, '');
    const n = Number(text);
    if (text === '') onSave(null);
    else if (Number.isInteger(n) && n > 0 && (!max || n <= max)) onSave(n);
    setDraft(null);
  };
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        accessibilityLabel={label}
        value={draft ?? (value === null ? '' : max ? String(value) : formatNumber(value))}
        placeholder={hint}
        placeholderTextColor={colors.textMuted}
        keyboardType="number-pad"
        onChangeText={setDraft}
        onBlur={commit}
        onSubmitEditing={commit}
        textAlign="center"
      />
    </View>
  );
}

export function TrendSettingsFields() {
  const { settings, save } = useTrendSettings();
  return (
    <View>
      <Field label="روز واریز حقوق" hint="خودکار" max={31} value={settings.salaryDay} onSave={v => save({ salaryDay: v })} />
      <Field label="مبلغ اجاره" hint="خودکار" value={settings.rentAmount} onSave={v => save({ rentAmount: v })} />
      <Field label="روز پرداخت اجاره" hint="خودکار" max={31} value={settings.rentDay} onSave={v => save({ rentDay: v })} />
      <Field label="هدف پس‌انداز ماهانه" hint="تعیین نشده" value={settings.savingsTarget || null} onSave={v => save({ savingsTarget: v ?? 0 })} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm, paddingHorizontal: spacing.lg, gap: spacing.md },
  label: { color: colors.text, fontSize: fontSize.md, textAlign: 'right', flexShrink: 1 },
  input: { width: 140, backgroundColor: colors.inputBg, borderRadius: borderRadius.md, borderWidth: 1, borderColor: colors.border, color: colors.gold, paddingVertical: spacing.sm, fontSize: fontSize.md },
});
