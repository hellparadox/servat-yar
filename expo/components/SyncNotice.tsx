import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CloudOff } from 'lucide-react-native';
import { useApp } from '@/providers/AppProvider';
import { colors, borderRadius, fontSize, spacing } from '@/constants/theme';

/**
 * Brief, NON-BLOCKING cloud-sync failure notice. Renders nothing unless a
 * notice is active, auto-hides after a few seconds, and uses
 * pointerEvents="none" so it can never intercept a touch. No local data is
 * ever changed by a failed pull — this is purely informational.
 */
export default function SyncNotice() {
  const { syncNotice } = useApp();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, {
      toValue: syncNotice ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [syncNotice, opacity]);

  if (!syncNotice) return null;

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, { top: insets.top + 8, opacity }]}>
      <View style={styles.pill}>
        <CloudOff color={colors.loss} size={14} />
        <Text style={styles.text}>{syncNotice}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.loss + '80',
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  text: {
    fontSize: fontSize.sm,
    color: colors.loss,
    fontWeight: '600' as const,
  },
});
