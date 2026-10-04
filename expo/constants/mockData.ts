import { Transaction, GoldItem, CoinItem, Installment, Bill, Subscription, SavingsGoal, Debt, MarketPrice, Category, PriceAlert } from '@/types';

export const categories: Category[] = [
  { id: 'salary', name: 'حقوق', icon: 'Briefcase', color: '#4FC3F7', type: 'income' },
  { id: 'freelance', name: 'فریلنس', icon: 'Laptop', color: '#81C784', type: 'income' },
  { id: 'gift', name: 'هدیه', icon: 'Gift', color: '#F48FB1', type: 'income' },
  { id: 'investment_return', name: 'سود سرمایه‌گذاری', icon: 'TrendingUp', color: '#FFD700', type: 'income' },
  { id: 'rent_income', name: 'اجاره دریافتی', icon: 'Home', color: '#CE93D8', type: 'income' },
  { id: 'rent', name: 'اجاره', icon: 'Home', color: '#EF5350', type: 'expense' },
  { id: 'food', name: 'خوراک', icon: 'UtensilsCrossed', color: '#FFB74D', type: 'expense' },
  { id: 'transport', name: 'حمل‌ونقل', icon: 'Car', color: '#4DB6AC', type: 'expense' },
  { id: 'bills', name: 'قبوض', icon: 'FileText', color: '#7986CB', type: 'expense' },
  { id: 'shopping', name: 'خرید', icon: 'ShoppingBag', color: '#F06292', type: 'expense' },
  { id: 'health', name: 'سلامت', icon: 'Heart', color: '#E57373', type: 'expense' },
  { id: 'education', name: 'آموزش', icon: 'BookOpen', color: '#64B5F6', type: 'expense' },
  { id: 'entertainment', name: 'تفریح', icon: 'Music', color: '#BA68C8', type: 'expense' },
  { id: 'savings', name: 'پس‌انداز', icon: 'PiggyBank', color: '#AED581', type: 'expense' },
  { id: 'investment', name: 'سرمایه‌گذاری', icon: 'BarChart3', color: '#FFD54F', type: 'expense' },
  { id: 'installment', name: 'قسط', icon: 'CreditCard', color: '#FF8A65', type: 'expense' },
  { id: 'other', name: 'سایر', icon: 'MoreHorizontal', color: '#90A4AE', type: 'expense' },
];

export const sampleTransactions: Transaction[] = [
  { id: '1', type: 'income', amount: 45000000, currency: 'toman', category: 'salary', categoryIcon: 'Briefcase', description: 'حقوق اسفند ماه', date: '2026-02-20', shamsiDate: '۱۴۰۴/۱۲/۰۱', isRecurring: true, recurringInterval: 'monthly' },
  { id: '2', type: 'expense', amount: 15000000, currency: 'toman', category: 'rent', categoryIcon: 'Home', description: 'اجاره ماهانه', date: '2026-02-20', shamsiDate: '۱۴۰۴/۱۲/۰۱', isRecurring: true, recurringInterval: 'monthly' },
  { id: '3', type: 'expense', amount: 850000, currency: 'toman', category: 'food', categoryIcon: 'UtensilsCrossed', description: 'خرید هفتگی میوه و سبزیجات', date: '2026-02-22', shamsiDate: '۱۴۰۴/۱۲/۰۳', isRecurring: false },
  { id: '4', type: 'expense', amount: 2500000, currency: 'toman', category: 'shopping', categoryIcon: 'ShoppingBag', description: 'خرید لباس زمستانی', date: '2026-02-22', shamsiDate: '۱۴۰۴/۱۲/۰۳', isRecurring: false },
  { id: '5', type: 'income', amount: 8000000, currency: 'toman', category: 'freelance', categoryIcon: 'Laptop', description: 'پروژه طراحی وبسایت', date: '2026-02-24', shamsiDate: '۱۴۰۴/۱۲/۰۵', isRecurring: false },
  { id: '6', type: 'expense', amount: 450000, currency: 'toman', category: 'transport', categoryIcon: 'Car', description: 'بنزین و عوارض', date: '2026-02-25', shamsiDate: '۱۴۰۴/۱۲/۰۶', isRecurring: false },
  { id: '7', type: 'expense', amount: 3200000, currency: 'toman', category: 'bills', categoryIcon: 'FileText', description: 'قبض برق و گاز', date: '2026-02-26', shamsiDate: '۱۴۰۴/۱۲/۰۷', isRecurring: false },
  { id: '8', type: 'expense', amount: 1800000, currency: 'toman', category: 'health', categoryIcon: 'Heart', description: 'ویزیت دکتر و دارو', date: '2026-02-27', shamsiDate: '۱۴۰۴/۱۲/۰۸', isRecurring: false },
  { id: '9', type: 'expense', amount: 5500000, currency: 'toman', category: 'installment', categoryIcon: 'CreditCard', description: 'قسط ماشین', date: '2026-02-28', shamsiDate: '۱۴۰۴/۱۲/۰۹', isRecurring: true, recurringInterval: 'monthly' },
  { id: '10', type: 'income', amount: 3000000, currency: 'toman', category: 'gift', categoryIcon: 'Gift', description: 'عیدی از پدربزرگ', date: '2026-03-01', shamsiDate: '۱۴۰۴/۱۲/۱۰', isRecurring: false },
  { id: '11', type: 'expense', amount: 950000, currency: 'toman', category: 'entertainment', categoryIcon: 'Music', description: 'بلیط سینما و شام', date: '2026-03-02', shamsiDate: '۱۴۰۴/۱۲/۱۱', isRecurring: false },
  { id: '12', type: 'expense', amount: 4200000, currency: 'toman', category: 'education', categoryIcon: 'BookOpen', description: 'دوره آنلاین برنامه‌نویسی', date: '2026-03-03', shamsiDate: '۱۴۰۴/۱۲/۱۲', isRecurring: false },
  { id: '13', type: 'expense', amount: 680000, currency: 'toman', category: 'food', categoryIcon: 'UtensilsCrossed', description: 'رستوران با دوستان', date: '2026-03-04', shamsiDate: '۱۴۰۴/۱۲/۱۳', isRecurring: false },
  { id: '14', type: 'income', amount: 12000000, currency: 'toman', category: 'investment_return', categoryIcon: 'TrendingUp', description: 'سود فروش سهام', date: '2026-03-05', shamsiDate: '۱۴۰۴/۱۲/۱۴', isRecurring: false },
  { id: '15', type: 'expense', amount: 7800000, currency: 'toman', category: 'savings', categoryIcon: 'PiggyBank', description: 'واریز به حساب پس‌انداز', date: '2026-03-06', shamsiDate: '۱۴۰۴/۱۲/۱۵', isRecurring: true, recurringInterval: 'monthly' },
  { id: '16', type: 'expense', amount: 1200000, currency: 'toman', category: 'shopping', categoryIcon: 'ShoppingBag', description: 'لوازم آرایشی و بهداشتی', date: '2026-03-07', shamsiDate: '۱۴۰۴/۱۲/۱۶', isRecurring: false },
  { id: '17', type: 'expense', amount: 350000, currency: 'toman', category: 'transport', categoryIcon: 'Car', description: 'اسنپ', date: '2026-03-08', shamsiDate: '۱۴۰۴/۱۲/۱۷', isRecurring: false },
  { id: '18', type: 'income', amount: 5500000, currency: 'toman', category: 'rent_income', categoryIcon: 'Home', description: 'اجاره ملک', date: '2026-03-09', shamsiDate: '۱۴۰۴/۱۲/۱۸', isRecurring: true, recurringInterval: 'monthly' },
];

export const sampleGoldItems: GoldItem[] = [
  { id: 'g1', name: 'دستبند طلا', type: 'jewelry', karat: 18, weight: 12, purchasePrice: 42000000, purchaseDate: '2025-10-07', shamsiPurchaseDate: '۱۴۰۴/۰۷/۱۵' },
  { id: 'g2', name: 'انگشتر طلا', type: 'jewelry', karat: 18, weight: 4.5, purchasePrice: 15750000, purchaseDate: '2025-11-24', shamsiPurchaseDate: '۱۴۰۴/۰۹/۰۳' },
];

export const sampleCoinItems: CoinItem[] = [
  { id: 'c1', name: 'سکه تمام بهار آزادی', type: 'full', quantity: 1, purchasePrice: 38500000, purchaseDate: '2025-11-24', shamsiPurchaseDate: '۱۴۰۴/۰۹/۰۳' },
];

export const sampleInstallments: Installment[] = [
  { id: 'i1', lenderName: 'بانک ملت — وام خودرو', totalAmount: 132000000, monthlyPayment: 5500000, totalInstallments: 24, paidInstallments: 8, dueDay: 15, interestRate: 18, notes: 'وام خرید خودرو پراید', startDate: '2025-07-23', shamsiStartDate: '۱۴۰۴/۰۵/۰۱' },
  { id: 'i2', lenderName: 'فروشگاه — اقساط گوشی', totalAmount: 24000000, monthlyPayment: 2000000, totalInstallments: 12, paidInstallments: 5, dueDay: 5, notes: 'آیفون ۱۵', startDate: '2025-10-23', shamsiStartDate: '۱۴۰۴/۰۸/۰۱' },
];

export const sampleBills: Bill[] = [
  { id: 'b1', name: 'قبض برق', type: 'electricity', amount: 850000, dueDate: '2026-03-15', shamsiDueDate: '۱۴۰۴/۱۲/۲۴', isPaid: false, isRecurring: true, reminderDays: 1 },
  { id: 'b2', name: 'قبض گاز', type: 'gas', amount: 1200000, dueDate: '2026-03-10', shamsiDueDate: '۱۴۰۴/۱۲/۱۹', isPaid: true, isRecurring: true, reminderDays: 1 },
  { id: 'b3', name: 'اینترنت', type: 'internet', amount: 450000, dueDate: '2026-03-20', shamsiDueDate: '۱۴۰۴/۱۲/۲۹', isPaid: false, isRecurring: true, reminderDays: 2 },
  { id: 'b4', name: 'بیمه ماشین', type: 'insurance', amount: 8500000, dueDate: '2026-04-10', shamsiDueDate: '۱۴۰۵/۰۱/۲۱', isPaid: false, isRecurring: false, reminderDays: 3 },
];

export const sampleSubscriptions: Subscription[] = [
  { id: 's1', name: 'فیلیمو', amount: 159000, billingCycle: 'monthly', nextPaymentDate: '2026-03-25', shamsiNextPaymentDate: '۱۴۰۵/۰۱/۰۵', isActive: true },
  { id: 's2', name: 'اسپاتیفای', amount: 250000, billingCycle: 'monthly', nextPaymentDate: '2026-03-20', shamsiNextPaymentDate: '۱۴۰۴/۱۲/۲۹', isActive: true },
  { id: 's3', name: 'باشگاه ورزشی', amount: 2500000, billingCycle: 'monthly', nextPaymentDate: '2026-03-18', shamsiNextPaymentDate: '۱۴۰۴/۱۲/۲۷', isActive: true },
];

export const sampleSavingsGoals: SavingsGoal[] = [
  { id: 'sg1', name: 'سفر استانبول', targetAmount: 80000000, currentAmount: 48000000, deadline: '2026-06-22', shamsiDeadline: '۱۴۰۵/۰۴/۰۱', category: 'travel', icon: 'Plane' },
  { id: 'sg2', name: 'صندوق اضطراری', targetAmount: 200000000, currentAmount: 85000000, deadline: '2026-09-22', shamsiDeadline: '۱۴۰۵/۰۷/۰۱', category: 'emergency', icon: 'Shield' },
];

export const sampleDebts: Debt[] = [
  { id: 'd1', personName: 'علی محمدی', amount: 5000000, paidAmount: 0, type: 'receivable', date: '2026-02-22', shamsiDate: '۱۴۰۴/۱۲/۰۳', dueDate: '2026-03-21', shamsiDueDate: '۱۴۰۵/۰۱/۰۱', isSettled: false },
  { id: 'd2', personName: 'مریم احمدی', amount: 3000000, paidAmount: 1000000, type: 'owed', date: '2026-01-21', shamsiDate: '۱۴۰۴/۱۱/۰۱', isSettled: false },
];

export const sampleMarketPrices: MarketPrice[] = [
  { id: 'mp1', name: 'USD', nameFa: 'دلار آمریکا', price: 72000, change24h: 500, changePercent: 0.7, icon: 'DollarSign', sparkline: [70500, 71000, 71200, 71800, 72000, 71500, 72000] },
  { id: 'mp2', name: 'EUR', nameFa: 'یورو', price: 78500, change24h: -300, changePercent: -0.38, icon: 'Euro', sparkline: [79000, 78800, 78500, 78200, 78000, 78300, 78500] },
  { id: 'mp3', name: 'Gold 18K', nameFa: 'طلای ۱۸ عیار (گرم)', price: 4200000, change24h: 50000, changePercent: 1.2, icon: 'Gem', sparkline: [4100000, 4120000, 4150000, 4180000, 4200000, 4190000, 4200000] },
  { id: 'mp4', name: 'Gold Coin', nameFa: 'سکه تمام بهار', price: 42000000, change24h: 800000, changePercent: 1.94, icon: 'Coins', sparkline: [41000000, 41200000, 41500000, 41800000, 42000000, 41900000, 42000000] },
  { id: 'mp5', name: 'Silver', nameFa: 'نقره (گرم)', price: 52000, change24h: 1000, changePercent: 1.96, icon: 'CircleDot', sparkline: [50000, 50500, 51000, 51500, 52000, 51800, 52000] },
  { id: 'mp6', name: 'BTC', nameFa: 'بیت‌کوین', price: 6800000000, change24h: 150000000, changePercent: 2.25, icon: 'Bitcoin', sparkline: [6500000000, 6600000000, 6650000000, 6700000000, 6750000000, 6780000000, 6800000000] },
  { id: 'mp7', name: 'ETH', nameFa: 'اتریوم', price: 245000000, change24h: -5000000, changePercent: -2.0, icon: 'Hexagon', sparkline: [250000000, 248000000, 246000000, 245000000, 243000000, 244000000, 245000000] },
  { id: 'mp8', name: 'USDT', nameFa: 'تتر', price: 71800, change24h: 200, changePercent: 0.28, icon: 'CircleDollarSign', sparkline: [71500, 71600, 71700, 71800, 71700, 71800, 71800] },
];

export const samplePriceAlerts: PriceAlert[] = [
  { id: 'pa1', asset: 'طلای ۱۸ عیار', targetPrice: 4500000, condition: 'above', isActive: true },
  { id: 'pa2', asset: 'بیت‌کوین', targetPrice: 6000000000, condition: 'below', isActive: true },
];

export const financialTips = [
  'قانون ۵۰/۳۰/۲۰: ۵۰٪ نیازها، ۳۰٪ خواسته‌ها، ۲۰٪ پس‌انداز',
  'صندوق اضطراری حداقل ۳ تا ۶ ماه هزینه‌های زندگی داشته باشید',
  'تنوع در سرمایه‌گذاری کلید کاهش ریسک است',
  'قبل از سرمایه‌گذاری، ابتدا بدهی‌های با بهره بالا را پرداخت کنید',
  'خرید طلا به صورت پلکانی ریسک نوسانات قیمت را کاهش می‌دهد',
  'هر ماه حداقل ۱۰٪ درآمدتان را پس‌انداز کنید',
  'برای خریدهای بزرگ حداقل ۲۴ ساعت صبر کنید',
  'بیمه مناسب یکی از ارکان امنیت مالی است',
];

export const advisorTopics = [
  {
    id: 'at1',
    title: 'چه زمانی طلا بخریم؟',
    icon: 'Gem',
    content: 'بهترین زمان خرید طلا معمولاً در فصل‌های کم‌تقاضا مثل تابستان است. همچنین وقتی قیمت دلار ثبات نسبی دارد، خرید طلا منطقی‌تر است. خرید پلکانی (هر ماه مقداری) بهترین استراتژی برای کاهش ریسک نوسانات است. از خرید در اوج قیمت و هیجانات بازار خودداری کنید.',
  },
  {
    id: 'at2',
    title: 'مبانی ارز دیجیتال',
    icon: 'Bitcoin',
    content: 'بیت‌کوین (BTC) اولین و بزرگ‌ترین ارز دیجیتال است. اتریوم (ETH) پلتفرم قراردادهای هوشمند است. تتر (USDT) استیبل‌کوینی است که ارزش آن معادل دلار آمریکاست. برای شروع، بیش از ۵-۱۰٪ سرمایه خود را در کریپتو قرار ندهید و همیشه از صرافی‌های معتبر استفاده کنید.',
  },
  {
    id: 'at3',
    title: 'استراتژی میانگین هزینه دلاری',
    icon: 'TrendingUp',
    content: 'در این روش، مبلغ ثابتی را در فواصل زمانی منظم (مثلاً هر ماه) سرمایه‌گذاری می‌کنید. این کار باعث می‌شود در قیمت‌های پایین بیشتر و در قیمت‌های بالا کمتر بخرید. نتیجه: میانگین قیمت خرید شما بهینه می‌شود و ریسک زمان‌بندی بازار حذف می‌شود.',
  },
  {
    id: 'at4',
    title: 'محافظت در برابر تورم',
    icon: 'Shield',
    content: 'در اقتصاد ایران، نگهداری پول نقد به دلیل تورم بالا ضرر دارد. بهترین راه‌ها: ۱) خرید طلا و سکه ۲) خرید دلار و ارز ۳) سرمایه‌گذاری در بورس ۴) خرید ملک ۵) سپرده بانکی بلندمدت. ترکیبی از این روش‌ها بهترین نتیجه را دارد.',
  },
  {
    id: 'at5',
    title: 'مقایسه ملک، طلا و کریپتو',
    icon: 'BarChart3',
    content: 'ملک: پایدار، نقدشوندگی کم، نیاز به سرمایه زیاد. طلا: نقدشوندگی بالا، حفظ ارزش در بلندمدت، بدون سود دوره‌ای. کریپتو: نوسان بالا، پتانسیل سود زیاد، ریسک بالا. توصیه: ترکیبی از هر سه بر اساس میزان ریسک‌پذیری شما.',
  },
  {
    id: 'at6',
    title: 'صندوق اضطراری چقدر لازم است؟',
    icon: 'Wallet',
    content: 'حداقل ۳ ماه و ایده‌آل ۶ ماه هزینه‌های ثابت زندگی‌تان را کنار بگذارید. این مبلغ باید در جایی نقدشونده مثل حساب بانکی یا سپرده کوتاه‌مدت باشد. اگر شغل آزاد دارید، ۹ تا ۱۲ ماه توصیه می‌شود.',
  },
  {
    id: 'at7',
    title: 'روش‌های پرداخت بدهی',
    icon: 'CreditCard',
    content: 'روش گلوله برفی: ابتدا کوچک‌ترین بدهی را پرداخت کنید (انگیزه بالا). روش بهمن: ابتدا بدهی با بالاترین نرخ بهره را پرداخت کنید (صرفه‌جویی بیشتر). در هر دو روش، حداقل اقساط بقیه بدهی‌ها را بپردازید و مازاد را روی بدهی هدف متمرکز کنید.',
  },
];
