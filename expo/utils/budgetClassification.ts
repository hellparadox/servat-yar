/**
 * Budget-type classification for the expense pie chart.
 *
 * Regular monthly budgets are shown as their own slices; every one-off
 * expense (insurance, tuition, big purchases, anything unclassified) is
 * grouped into a single «سایر» slice so one large one-off payment can
 * never distort the 100% breakdown.
 *
 * Transactions store the category as free text (custom Persian names from
 * the user, or one of the fixed category ids). Classification therefore
 * matches both the known ids and Persian name substrings, in a fixed order
 * (rent before house — «اجاره خانه» contains «خانه»).
 */

export type BudgetGroup = 'house' | 'loans' | 'rent' | 'daily' | 'other';

export interface BudgetSlice {
  label: string;
  value: number;
  color: string;
}

/** Slice colors follow the existing chart palette family (theme untouched). */
export const BUDGET_GROUP_META: Record<BudgetGroup, { label: string; color: string }> = {
  house: { label: 'خرجی خانه', color: '#4FC3F7' },
  loans: { label: 'وام‌ها', color: '#FF8A65' },
  rent: { label: 'اجاره خانه', color: '#BA68C8' },
  daily: { label: 'خرج‌های خرد روزانه', color: '#FFB74D' },
  other: { label: 'سایر', color: '#90A4AE' },
};

/** Main slices always render in this order, then «سایر» last. */
export const REGULAR_GROUP_ORDER: Exclude<BudgetGroup, 'other'>[] = ['house', 'loans', 'rent', 'daily'];

const matches = (category: string, needles: string[]): boolean =>
  needles.some(n => category.includes(n));

/**
 * Maps one transaction's category string to a budget group.
 * Regular groups: خرجی خانه / وام‌ها / اجاره خانه / خرج‌های خرد روزانه.
 * Everything else (بیمه، مدرسه، خریدهای یک‌باره، نامشخص) → 'other'.
 */
export function getBudgetGroup(category: string): BudgetGroup {
  const cat = (category ?? '').trim();

  // Rent first — «اجاره خانه» contains «خانه» which would also match house.
  if (cat === 'rent' || matches(cat, ['اجاره', 'کرایه', 'رهن'])) return 'rent';
  if (cat === 'installment' || matches(cat, ['قسط', 'وام'])) return 'loans';
  if (
    cat === 'food' || cat === 'transport' || cat === 'entertainment' ||
    matches(cat, [
      'خرج خرد', 'خرد روزانه', 'خوراک', 'غذا', 'ناهار', 'شام', 'صبحانه',
      'حمل', 'تاکسی', 'اسنپ', 'کافه', 'قهوه', 'تفریح', 'خرید روزانه',
    ])
  ) return 'daily';
  if (cat === 'bills' || matches(cat, ['خرجی', 'خانه', 'منزل', 'قبض', 'قبوض', 'خواربار', 'سوپرمارکت'])) return 'house';
  return 'other';
}

/**
 * Aggregates expense transactions into budget slices for the pie chart:
 * the four regular groups (only when non-zero, in REGULAR_GROUP_ORDER)
 * plus exactly one «سایر» slice for all one-offs. The returned set always
 * sums to the same total as the raw expense list.
 */
export function buildBudgetSlices(
  transactions: { type: string; amount: number; category: string }[],
  fallbackColor: string
): BudgetSlice[] {
  const totals = new Map<BudgetGroup, number>();
  transactions.forEach(t => {
    if (t.type !== 'expense') return;
    const group = getBudgetGroup(t.category);
    totals.set(group, (totals.get(group) ?? 0) + t.amount);
  });

  const slices: BudgetSlice[] = [];
  for (const group of REGULAR_GROUP_ORDER) {
    const value = totals.get(group) ?? 0;
    if (value > 0) {
      slices.push({ label: BUDGET_GROUP_META[group].label, value, color: BUDGET_GROUP_META[group].color });
    }
  }
  const otherTotal = totals.get('other') ?? 0;
  if (otherTotal > 0) {
    slices.push({ label: BUDGET_GROUP_META.other.label, value: otherTotal, color: fallbackColor });
  }
  return slices;
}
