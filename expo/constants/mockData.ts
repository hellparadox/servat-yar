import { MarketPrice, Category } from '@/types';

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

// NOTE: There are intentionally NO sample/demo financial rows (transactions,
// gold/coin/silver items, installments, bills, subscriptions, savings goals,
// debts, price alerts) anywhere in the codebase. The local store is a pure
// cache of the user's Supabase tables — the app never invents a financial row.
// `sampleMarketPrices` below is market REFERENCE data (fallback quotes for the
// market UI when the live feed is unreachable), not user entity data.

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
