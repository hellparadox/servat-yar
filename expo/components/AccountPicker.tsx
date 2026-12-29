import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { borderRadius, colors, fontSize, spacing } from '@/constants/theme';
import type { Account } from '@/types';

interface Props {
  accounts: Account[];
  value: string | null;
  onChange: (id: string) => void;
  label?: string;
}

export function AccountPicker({ accounts, value, onChange, label = 'حساب' }: Props) {
  if (accounts.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {accounts.map(a => {
          const active = value === a.id;
          return (
            <TouchableOpacity
              key={a.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              testID={`account-${a.id}`}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => onChange(a.id)}
            >
              <Text style={[styles.text, active && styles.textActive]}>{a.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.xl },
  label: { fontSize: fontSize.md, fontWeight: '600', color: colors.textSecondary, textAlign: 'right', marginBottom: spacing.sm },
  row: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: spacing.sm },
  chip: { flexGrow: 1, alignItems: 'center', paddingVertical: spacing.md, paddingHorizontal: spacing.lg, borderRadius: borderRadius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.gold + '20', borderColor: colors.gold },
  text: { fontSize: fontSize.md, color: colors.textMuted, fontWeight: '600' },
  textActive: { color: colors.gold },
});
