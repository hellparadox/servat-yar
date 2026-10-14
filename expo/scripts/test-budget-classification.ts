import { getBudgetGroup, buildBudgetSlices } from '../utils/budgetClassification';
const cases: [string, string][] = [
  ['خرجی منزل', 'house'], ['خرجی خانه', 'house'], ['قبوض', 'house'], ['بیمه', 'other'],
  ['قسط وام', 'loans'], ['قسط', 'loans'], ['اجاره خانه', 'rent'], ['اجاره', 'rent'],
  ['حمل‌ونقل', 'daily'], ['خوراک', 'daily'], ['نامشخص', 'other'], ['other', 'other'],
  ['آموزش', 'other'], ['سلامت', 'other'], ['food', 'daily'], ['rent', 'rent'], ['installment', 'loans'],
];
let fail = 0;
for (const [c, want] of cases) {
  const got = getBudgetGroup(c);
  if (got !== want) { console.log('FAIL', c, '→', got, 'want', want); fail++; }
}
const txs = [
  { type: 'expense', amount: 60000000, category: 'خرجی منزل' },
  { type: 'expense', amount: 19183647, category: 'بیمه' },
  { type: 'expense', amount: 26425995, category: 'other' },
  { type: 'expense', amount: 23370000, category: 'قسط وام' },
  { type: 'expense', amount: 3992150, category: 'نامشخص' },
  { type: 'expense', amount: 2700000, category: 'حمل‌ونقل' },
  { type: 'expense', amount: 1050000, category: 'خوراک' },
  { type: 'income', amount: 999, category: 'بیمه' },
];
const slices = buildBudgetSlices(txs, '#90A4AE');
console.log(slices);
const sum = slices.reduce((s, x) => s + x.value, 0);
const expected = 136721792;
console.log('sum', sum, sum === expected ? 'OK' : 'MISMATCH');
console.log(fail === 0 ? 'ALL CASES PASS' : `${fail} FAILURES`);
