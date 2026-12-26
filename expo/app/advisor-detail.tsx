import React, { useMemo } from 'react';
import { dismissToRoot, useIsInitialRoute } from "@/lib/navigation";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
} from 'react-native';
import { useRouter, useLocalSearchParams, Redirect } from "expo-router";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X, BookOpen, ChevronLeft, Lightbulb } from 'lucide-react-native';
import { colors, spacing, borderRadius, fontSize } from '@/constants/theme';
import { advisorTopics } from '@/constants/mockData';

function AdvisorDetailScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const topic = advisorTopics.find(t => t.id === id);

  const relatedTopics = useMemo(() => {
    if (!topic) return [];
    return advisorTopics.filter(t => t.id !== id).slice(0, 3);
  }, [id, topic]);

  const contentParagraphs = useMemo(() => {
    if (!topic) return [];
    return topic.content.split(/[.،]/).filter(s => s.trim().length > 5).map(s => s.trim());
  }, [topic]);

  if (!topic) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
            <X color={colors.text} size={24} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>مقاله</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>مقاله یافت نشد</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => dismissToRoot()} style={styles.closeBtn}>
          <X color={colors.text} size={24} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>مقاله آموزشی</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.iconContainer}>
          <BookOpen color={colors.gold} size={32} />
        </View>

        <Text style={styles.title}>{topic.title}</Text>

        <View style={styles.metaRow}>
          <Text style={styles.metaText}>زمان مطالعه: ۳ دقیقه</Text>
          <View style={styles.metaDot} />
          <Text style={styles.metaText}>آموزشی</Text>
        </View>

        <View style={styles.divider} />

        <Text style={styles.content}>{topic.content}</Text>

        {contentParagraphs.length > 2 && (
          <View style={styles.keyPointsCard}>
            <View style={styles.keyPointsHeader}>
              <Lightbulb color={colors.gold} size={18} />
              <Text style={styles.keyPointsTitle}>نکات کلیدی</Text>
            </View>
            {contentParagraphs.slice(0, 4).map((point, idx) => (
              <View key={idx} style={styles.keyPointRow}>
                <Text style={styles.keyPointText}>{point}</Text>
                <View style={styles.keyPointBullet}>
                  <Text style={styles.keyPointNumber}>{idx + 1}</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {relatedTopics.length > 0 && (
          <>
            <Text style={styles.relatedTitle}>مقالات مرتبط</Text>
            {relatedTopics.map(related => (
              <TouchableOpacity
                key={related.id}
                style={styles.relatedCard}
                onPress={() => router.push({ pathname: '/advisor-detail', params: { id: related.id } })}
              >
                <ChevronLeft color={colors.textMuted} size={18} />
                <View style={styles.relatedInfo}>
                  <Text style={styles.relatedCardTitle}>{related.title}</Text>
                  <Text style={styles.relatedPreview} numberOfLines={1}>{related.content}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </>
        )}

        <View style={{ height: 50 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700' as const,
    color: colors.text,
  },
  closeBtn: {
    padding: spacing.sm,
  },
  scrollContent: {
    padding: spacing.xl,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.gold + '15',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginBottom: spacing.lg,
  },
  title: {
    fontSize: fontSize.xxxl,
    fontWeight: '800' as const,
    color: colors.gold,
    textAlign: 'right',
    lineHeight: 42,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  metaText: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
  },
  metaDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.textMuted,
  },
  divider: {
    height: 2,
    backgroundColor: colors.gold + '30',
    marginVertical: spacing.xl,
    borderRadius: 1,
  },
  content: {
    fontSize: fontSize.lg,
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 32,
  },
  keyPointsCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.xl,
    padding: spacing.xl,
    marginTop: spacing.xl,
    borderWidth: 1,
    borderColor: colors.gold + '20',
  },
  keyPointsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  keyPointsTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  keyPointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  keyPointBullet: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.gold + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  keyPointNumber: {
    fontSize: fontSize.xs,
    fontWeight: '700' as const,
    color: colors.gold,
  },
  keyPointText: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.textSecondary,
    textAlign: 'right',
    lineHeight: 26,
  },
  relatedTitle: {
    fontSize: fontSize.lg,
    fontWeight: '700' as const,
    color: colors.text,
    textAlign: 'right',
    marginTop: spacing.xl,
    marginBottom: spacing.md,
  },
  relatedCard: {
    backgroundColor: colors.card,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  relatedInfo: {
    flex: 1,
    alignItems: 'flex-end',
  },
  relatedCardTitle: {
    fontSize: fontSize.md,
    fontWeight: '600' as const,
    color: colors.gold,
  },
  relatedPreview: {
    fontSize: fontSize.sm,
    color: colors.textMuted,
    marginTop: 2,
    textAlign: 'right',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: fontSize.lg,
    color: colors.textMuted,
  },
});


// NoHistoryGuard: a direct mount (deep link, notification, Expo Go relaunch)
// has no history — go to the dashboard immediately instead of dead-ending.
// X itself never uses RESET or replace: with history present it always
// dismisses back to where the user came from (dismissToRoot / router.back).
export default function AdvisorDetailScreenGuarded() {
  // State-based direct-mount guard: the imperative router is unavailable
  // during the first render (router.canGoBack() would throw on a cold launch
  // at this screen), so the decision reads the root navigation state instead.
  const isInitialRoute = useIsInitialRoute('advisor-detail');
  if (isInitialRoute) return <Redirect href="/" />;
  return <AdvisorDetailScreen />;
}
