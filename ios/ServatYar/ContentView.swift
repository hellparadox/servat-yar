import SwiftUI

struct ContentView: View {
    @State private var store: AppStore = AppStore()
    @State private var showSplash: Bool = true
    @State private var showSettings: Bool = false

    var body: some View {
        ZStack {
            RootAppView(store: store, showSettings: $showSettings)
                .opacity(showSplash ? 0 : 1)
            if showSplash {
                SplashView()
                    .transition(.opacity)
            }
        }
        .environment(store)
        .preferredColorScheme(.dark)
        .task {
            try? await Task.sleep(for: .seconds(2))
            withAnimation(.easeInOut(duration: 0.35)) { showSplash = false }
        }
        .sheet(isPresented: $showSettings) { SettingsView(store: store) }
    }
}

struct RootAppView: View {
    let store: AppStore
    @Binding var showSettings: Bool

    var body: some View {
        TabView {
            DashboardView(store: store, showSettings: $showSettings)
                .tabItem { Label("داشبورد", systemImage: "rectangle.grid.2x2.fill") }
            TransactionsView(store: store)
                .tabItem { Label("تراکنش‌ها", systemImage: "arrow.left.arrow.right") }
            AssetsView(store: store)
                .tabItem { Label("طلا و نقره", systemImage: "diamond.fill") }
            AdvisorView(store: store)
                .tabItem { Label("مشاور", systemImage: "chart.line.uptrend.xyaxis") }
            BillsView(store: store)
                .tabItem { Label("اقساط", systemImage: "bell.fill") }
        }
        .tint(AppTheme.gold)
        .background(AppTheme.background)
        .sheet(item: Binding(get: { store.selectedTool }, set: { store.selectedTool = $0 })) { tool in
            ToolDetailView(tool: tool, store: store)
        }
    }
}

struct SplashView: View {
    @State private var pulse: Bool = false
    @State private var reveal: Bool = false

    var body: some View {
        ZStack {
            LinearGradient.appBackground.ignoresSafeArea()
            Circle().stroke(AppTheme.gold.opacity(0.20), lineWidth: 1)
                .frame(width: pulse ? 220 : 120, height: pulse ? 220 : 120)
                .opacity(pulse ? 0 : 0.8)
            Circle().fill(AppTheme.gold.opacity(0.16))
                .frame(width: pulse ? 170 : 120, height: pulse ? 170 : 120)
                .blur(radius: 24)
            VStack(spacing: 24) {
                ZStack {
                    RoundedRectangle(cornerRadius: 30)
                        .fill(LinearGradient.gold)
                        .frame(width: 104, height: 104)
                        .shadow(color: AppTheme.gold.opacity(0.55), radius: 28)
                    Image(systemName: "wallet.pass.fill")
                        .font(.system(size: 46, weight: .bold))
                        .foregroundStyle(AppTheme.background)
                }
                .scaleEffect(reveal ? 1 : 0.45)
                .opacity(reveal ? 1 : 0)
                VStack(spacing: 8) {
                    Text("ثروت‌یار")
                        .font(.system(size: 44, weight: .black, design: .rounded))
                        .foregroundStyle(AppTheme.gold)
                    Text("مدیریت هوشمند دارایی")
                        .font(.headline)
                        .foregroundStyle(AppTheme.textSecondary)
                }
                .opacity(reveal ? 1 : 0)
            }
        }
        .onAppear {
            withAnimation(.spring(response: 0.7, dampingFraction: 0.62)) { reveal = true }
            withAnimation(.easeInOut(duration: 1.5).repeatForever(autoreverses: true)) { pulse = true }
        }
    }
}

struct DashboardView: View {
    let store: AppStore
    @Binding var showSettings: Bool

    var body: some View {
        NavigationStack {
            ScrollView(showsIndicators: false) {
                VStack(spacing: 16) {
                    header
                    heroCard
                    assetBreakdown
                    healthCard
                    quickActions
                    budgetCard
                    savingsGoals
                    marketPreview
                    reminders
                    toolsGrid
                    recentTransactions
                    tipCard
                }
                .padding(16)
                .padding(.bottom, 24)
            }
            .background(LinearGradient.appBackground.ignoresSafeArea())
        }
    }

    private var header: some View {
        HStack {
            Button { showSettings = true } label: { Image(systemName: "gearshape.fill").foregroundStyle(AppTheme.textMuted).font(.title3) }
                .buttonStyle(.plain)
            Spacer()
            VStack(alignment: .trailing, spacing: 4) {
                Text("سلام \(store.userName) 👋").font(.title2.bold()).foregroundStyle(AppTheme.text)
                Text("جمعه، ۲۴ خرداد ۱۴۰۵").font(.subheadline).foregroundStyle(AppTheme.gold)
                if store.showGregorian { Text("(2026-06-13)").font(.caption).foregroundStyle(AppTheme.textMuted) }
            }
        }
    }

    private var heroCard: some View {
        VStack(alignment: .trailing, spacing: 12) {
            HStack { Image(systemName: "wallet.pass.fill").foregroundStyle(AppTheme.gold); Spacer(); Text("ارزش خالص دارایی").foregroundStyle(AppTheme.textSecondary) }
            Text(formatToman(store.netWorth)).font(.system(size: 34, weight: .black)).foregroundStyle(.white).frame(maxWidth: .infinity, alignment: .trailing)
            Text("تومان").foregroundStyle(AppTheme.textSecondary)
            Label("+\(formatToman(0)) تومان امروز", systemImage: "arrow.up.right").font(.subheadline.bold()).foregroundStyle(AppTheme.profit)
        }
        .padding(22)
        .background(LinearGradient.hero)
        .overlay(RoundedRectangle(cornerRadius: 24).stroke(AppTheme.border))
        .clipShape(.rect(cornerRadius: 24))
    }

    private var assetBreakdown: some View {
        VStack(alignment: .trailing, spacing: 14) {
            Text("ترکیب دارایی‌ها").font(.headline).foregroundStyle(AppTheme.text)
            HStack(spacing: 3) {
                Capsule().fill(AppTheme.accent).frame(maxWidth: .infinity)
                Capsule().fill(AppTheme.gold).frame(maxWidth: .infinity)
                Capsule().fill(AppTheme.orange).frame(width: 46)
                Capsule().fill(.gray).frame(width: 28)
            }.frame(height: 12)
            HStack { legend("نقدی", AppTheme.accent); legend("طلا", AppTheme.gold); legend("سکه", AppTheme.orange); legend("نقره", .gray) }.frame(maxWidth: .infinity, alignment: .trailing)
        }.cardStyle()
    }

    private func legend(_ text: String, _ color: Color) -> some View { HStack(spacing: 4) { Text(text).font(.caption).foregroundStyle(AppTheme.textSecondary); Circle().fill(color).frame(width: 8, height: 8) } }

    private var healthCard: some View {
        VStack(alignment: .trailing, spacing: 10) {
            HStack { Text("\(store.financialHealthScore)/100").foregroundStyle(AppTheme.profit).font(.title3.bold()); Spacer(); Text("امتیاز سلامت مالی").font(.headline).foregroundStyle(AppTheme.text) }
            GeometryReader { proxy in
                Capsule().fill(AppTheme.surfaceLight).overlay(alignment: .leading) { Capsule().fill(AppTheme.profit).frame(width: proxy.size.width * CGFloat(store.financialHealthScore) / 100) }
            }.frame(height: 8)
        }.cardStyle()
    }

    private var quickActions: some View {
        HStack(spacing: 18) {
            QuickAction(title: "پیامک بانک", icon: "building.columns.fill", color: AppTheme.purple)
            QuickAction(title: "تبدیل", icon: "arrow.triangle.2.circlepath", color: AppTheme.accent)
            QuickAction(title: "هزینه", icon: "arrow.down.right", color: AppTheme.loss)
            QuickAction(title: "درآمد", icon: "plus", color: AppTheme.profit)
        }.frame(maxWidth: .infinity)
    }

    private var budgetCard: some View {
        VStack(alignment: .trailing, spacing: 10) {
            HStack { Text("\(Int(store.monthlySpentPercent * 100))%").foregroundStyle(AppTheme.gold).font(.headline.bold()); Spacer(); Text("بودجه ماهانه").font(.headline).foregroundStyle(AppTheme.text) }
            GeometryReader { proxy in Capsule().fill(AppTheme.surfaceLight).overlay(alignment: .leading) { Capsule().fill(LinearGradient.gold).frame(width: proxy.size.width * store.monthlySpentPercent) } }.frame(height: 10)
            HStack { Text("\(abbreviate(store.monthlyBudget)) بودجه"); Spacer(); Text("\(abbreviate(store.totalExpense)) خرج شده") }.font(.caption).foregroundStyle(AppTheme.textSecondary)
        }.cardStyle()
    }

    private var savingsGoals: some View {
        VStack(alignment: .trailing, spacing: 14) {
            Text("اهداف پس‌انداز").font(.headline).foregroundStyle(AppTheme.text)
            ForEach(store.savingsGoals) { goal in
                let progress = goal.currentAmount / goal.targetAmount
                VStack(alignment: .trailing, spacing: 7) {
                    HStack { Text("\(Int(progress * 100))%").foregroundStyle(AppTheme.gold).bold(); Spacer(); Text(goal.name).foregroundStyle(AppTheme.text).bold() }
                    ProgressView(value: progress).tint(AppTheme.gold)
                    HStack { Text("از \(abbreviate(goal.targetAmount)) تومان"); Spacer(); Text(abbreviate(goal.currentAmount)) }.font(.caption).foregroundStyle(AppTheme.textMuted)
                }
            }
        }.cardStyle()
    }

    private var marketPreview: some View {
        VStack(alignment: .trailing, spacing: 12) {
            Text("نگاه سریع بازار").font(.headline).foregroundStyle(AppTheme.text)
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 12) { ForEach(store.marketPrices) { MarketMiniCard(price: $0) } }
            }
        }
    }

    private var reminders: some View {
        VStack(alignment: .trailing, spacing: 8) {
            Text("یادآوری‌های پیش رو").font(.headline).foregroundStyle(AppTheme.text)
            ForEach(store.reminders) { reminder in ReminderRow(reminder: reminder) }
        }.cardStyle()
    }

    private var toolsGrid: some View {
        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
            ForEach(FinancialTool.allCases) { tool in Button { store.selectedTool = tool } label: { ToolCard(tool: tool) }.buttonStyle(.plain) }
        }
    }

    private var recentTransactions: some View {
        VStack(alignment: .trailing, spacing: 8) {
            Text("تراکنش‌های اخیر").font(.headline).foregroundStyle(AppTheme.text)
            ForEach(store.transactions.prefix(5)) { TransactionRow(transaction: $0) }
        }.cardStyle()
    }

    private var tipCard: some View {
        VStack(alignment: .trailing, spacing: 8) {
            Label("نکته مالی روز", systemImage: "lightbulb.fill").font(.headline).foregroundStyle(AppTheme.gold)
            Text("قانون ۵۰/۳۰/۲۰: ۵۰٪ نیازها، ۳۰٪ خواسته‌ها، ۲۰٪ پس‌انداز").foregroundStyle(AppTheme.textSecondary).multilineTextAlignment(.trailing)
        }.padding(20).background(LinearGradient.hero).clipShape(.rect(cornerRadius: 22))
    }
}

struct QuickAction: View { let title: String; let icon: String; let color: Color; var body: some View { VStack(spacing: 8) { Circle().fill(color).frame(width: 50, height: 50).overlay(Image(systemName: icon).foregroundStyle(.white).bold()); Text(title).font(.caption.bold()).foregroundStyle(AppTheme.textSecondary) } } }
struct MarketMiniCard: View { let price: MarketPrice; var body: some View { VStack(spacing: 7) { Text(price.nameFa).font(.caption).foregroundStyle(AppTheme.textSecondary); Image(systemName: price.symbol).foregroundStyle(AppTheme.gold); Text(abbreviate(price.price)).font(.caption.bold()).foregroundStyle(.white); Text("\(price.changePercent >= 0 ? "+" : "")\(price.changePercent, specifier: "%.1f")%").font(.caption2.bold()).foregroundStyle(price.changePercent >= 0 ? AppTheme.profit : AppTheme.loss) }.frame(width: 112).cardStyle() } }
struct ReminderRow: View { let reminder: Reminder; var body: some View { HStack { Text(abbreviate(reminder.amount)).font(.subheadline.bold()).foregroundStyle(.white); Spacer(); VStack(alignment: .trailing) { Text(reminder.title).font(.subheadline.bold()).foregroundStyle(.white); Text(reminder.body).font(.caption).foregroundStyle(AppTheme.textMuted) }; Image(systemName: "bell.fill").foregroundStyle(AppTheme.orange).frame(width: 34, height: 34).background(AppTheme.orange.opacity(0.15)).clipShape(.rect(cornerRadius: 10)) }.padding(.vertical, 6) } }
struct ToolCard: View { let tool: FinancialTool; var body: some View { VStack(alignment: .trailing, spacing: 8) { Image(systemName: tool.systemImage).foregroundStyle(tool.tint).frame(width: 44, height: 44).background(tool.tint.opacity(0.16)).clipShape(.rect(cornerRadius: 14)); Text(tool.title).font(.headline).foregroundStyle(.white); Text(tool.subtitle).font(.caption).foregroundStyle(AppTheme.textMuted) }.frame(maxWidth: .infinity, alignment: .trailing).cardStyle() } }
struct TransactionRow: View { let transaction: Transaction; var body: some View { HStack(spacing: 12) { Text("\(transaction.kind == .income ? "+" : "-")\(formatToman(transaction.amount))").font(.subheadline.bold()).foregroundStyle(transaction.kind == .income ? AppTheme.profit : AppTheme.loss); Spacer(); VStack(alignment: .trailing) { Text(transaction.detail).foregroundStyle(.white); Text(transaction.shamsiDate).font(.caption).foregroundStyle(AppTheme.textMuted) }; Image(systemName: transaction.icon).foregroundStyle(AppTheme.gold).frame(width: 40, height: 40).background(AppTheme.surface).clipShape(.rect(cornerRadius: 12)) }.padding(.vertical, 8) } }

struct TransactionsView: View { let store: AppStore; var body: some View { List(store.transactions) { TransactionRow(transaction: $0).listRowBackground(AppTheme.card) }.scrollContentBackground(.hidden).background(AppTheme.background).navigationTitle("تراکنش‌ها") } }
struct AssetsView: View { let store: AppStore; var body: some View { ScrollView { VStack(spacing: 14) { SummaryCard(title: "ارزش طلا", value: store.goldValue, icon: "diamond.fill", color: AppTheme.gold); ForEach(store.goldItems) { item in HStack { Text("\(item.weight, specifier: "%.1f") گرم").foregroundStyle(AppTheme.textSecondary); Spacer(); Text(item.name).foregroundStyle(.white).bold() }.cardStyle() } } .padding() }.background(AppTheme.background) } }
struct AdvisorView: View { let store: AppStore; var body: some View { ScrollView { VStack(spacing: 14) { ForEach(store.marketPrices) { price in MarketMiniCard(price: price).frame(maxWidth: .infinity) }; ToolCard(tool: .forecast) } .padding() }.background(AppTheme.background) } }
struct BillsView: View { let store: AppStore; var body: some View { ScrollView { VStack(spacing: 14) { SummaryCard(title: "پرداخت‌های پیش رو", value: store.reminders.reduce(0) { $0 + $1.amount }, icon: "bell.fill", color: AppTheme.orange); ForEach(store.bills) { bill in HStack { Text(bill.isPaid ? "پرداخت شده" : "در انتظار").font(.caption.bold()).foregroundStyle(bill.isPaid ? AppTheme.profit : AppTheme.orange); Spacer(); VStack(alignment: .trailing) { Text(bill.name).foregroundStyle(.white).bold(); Text(bill.shamsiDueDate).foregroundStyle(AppTheme.textMuted).font(.caption) } }.cardStyle() } } .padding() }.background(AppTheme.background) } }
struct SummaryCard: View { let title: String; let value: Double; let icon: String; let color: Color; var body: some View { HStack { VStack(alignment: .leading) { Text(formatToman(value)).font(.title3.bold()).foregroundStyle(.white); Text("تومان").font(.caption).foregroundStyle(AppTheme.textMuted) }; Spacer(); VStack(alignment: .trailing) { Image(systemName: icon).foregroundStyle(color); Text(title).foregroundStyle(AppTheme.textSecondary) } }.cardStyle(border: color.opacity(0.35)) } }

struct ToolDetailView: View { let tool: FinancialTool; let store: AppStore; @Environment(\.dismiss) private var dismiss; var body: some View { NavigationStack { ScrollView { VStack(spacing: 16) { ToolHero(tool: tool); switch tool { case .calendar: CalendarTool(store: store); case .monthlyComparison: MonthlyComparisonTool(store: store); case .forecast: ForecastTool(store: store); case .loan: LoanTool() } } .padding() }.background(AppTheme.background).toolbar { ToolbarItem(placement: .topBarLeading) { Button("بستن") { dismiss() }.foregroundStyle(AppTheme.gold) } } } } }
struct ToolHero: View { let tool: FinancialTool; var body: some View { VStack(spacing: 10) { Image(systemName: tool.systemImage).font(.largeTitle).foregroundStyle(tool.tint); Text(tool.title).font(.title2.bold()).foregroundStyle(.white); Text(tool.subtitle).foregroundStyle(AppTheme.textSecondary) }.frame(maxWidth: .infinity).cardStyle(border: tool.tint.opacity(0.35)) } }
struct CalendarTool: View { let store: AppStore; var body: some View { VStack(alignment: .trailing, spacing: 12) { Text("تقویم سررسیدها").font(.headline).foregroundStyle(.white); LazyVGrid(columns: Array(repeating: GridItem(.flexible()), count: 7), spacing: 10) { ForEach(1...31, id: \.self) { day in Text("\(day)").frame(width: 36, height: 36).background([5,15,24,29].contains(day) ? AppTheme.gold.opacity(0.25) : AppTheme.surface).clipShape(Circle()).foregroundStyle(.white) } }; ForEach(store.reminders) { ReminderRow(reminder: $0) } }.cardStyle() } }
struct MonthlyComparisonTool: View { let store: AppStore; var body: some View { VStack(spacing: 16) { SummaryCard(title: "درآمد این ماه", value: store.totalIncome, icon: "arrow.up.right", color: AppTheme.profit); SummaryCard(title: "هزینه این ماه", value: store.totalExpense, icon: "arrow.down.right", color: AppTheme.loss); Text("پس‌انداز نسبت به ماه قبل ۱۲٪ بهتر شده است.").foregroundStyle(AppTheme.textSecondary).cardStyle() } } }
struct ForecastTool: View { let store: AppStore; var body: some View { VStack(spacing: 14) { SummaryCard(title: "موجودی امروز", value: store.cashBalance, icon: "wallet.pass.fill", color: AppTheme.accent); SummaryCard(title: "پیش‌بینی ۳۰ روز", value: store.cashBalance + 28_000_000 - 9_000_000, icon: "chart.line.uptrend.xyaxis", color: AppTheme.purple); Text("با توجه به تراکنش‌های تکرارشونده، روند موجودی مثبت پیش‌بینی می‌شود.").foregroundStyle(AppTheme.textSecondary).multilineTextAlignment(.trailing).cardStyle() } } }
struct LoanTool: View { @State private var amount: Double = 300_000_000; @State private var months: Double = 36; @State private var rate: Double = 18; var monthly: Double { let r = rate / 100 / 12; return amount * r * pow(1 + r, months) / (pow(1 + r, months) - 1) }; var body: some View { VStack(spacing: 14) { SummaryCard(title: "قسط ماهانه", value: monthly, icon: "function", color: AppTheme.orange); VStack(alignment: .trailing) { Text("مبلغ وام").foregroundStyle(.white); Slider(value: $amount, in: 50_000_000...1_000_000_000, step: 10_000_000).tint(AppTheme.gold); Text(formatToman(amount)).foregroundStyle(AppTheme.textSecondary) }.cardStyle(); VStack(alignment: .trailing) { Text("مدت: \(Int(months)) ماه • سود: \(Int(rate))٪").foregroundStyle(.white); Slider(value: $months, in: 12...84, step: 1).tint(AppTheme.orange); Slider(value: $rate, in: 4...30, step: 1).tint(AppTheme.purple) }.cardStyle() } } }

struct SettingsView: View { let store: AppStore; @Environment(\.dismiss) private var dismiss; var body: some View { NavigationStack { ScrollView { VStack(spacing: 16) { TextField("نام کاربر", text: Binding(get: { store.userName }, set: { store.userName = $0 })).multilineTextAlignment(.trailing).padding().background(AppTheme.surface).clipShape(.rect(cornerRadius: 16)); Toggle("نمایش تاریخ میلادی", isOn: Binding(get: { store.showGregorian }, set: { store.showGregorian = $0 })).tint(AppTheme.gold).foregroundStyle(.white).cardStyle(); Toggle("قفل امنیتی", isOn: Binding(get: { store.pinEnabled }, set: { store.pinEnabled = $0 })).tint(AppTheme.gold).foregroundStyle(.white).cardStyle(); SummaryCard(title: "بودجه ماهانه", value: store.monthlyBudget, icon: "wallet.pass.fill", color: AppTheme.gold); Text("اشتراک‌گذاری خانوادگی، گزارش‌ها، یادآوری‌ها و پشتیبان‌گیری مطابق نسخه فعلی در تجربه بومی iOS بازسازی شده‌اند.").foregroundStyle(AppTheme.textSecondary).multilineTextAlignment(.trailing).cardStyle() }.padding() }.background(AppTheme.background).navigationTitle("تنظیمات").toolbar { ToolbarItem(placement: .topBarLeading) { Button("بستن") { dismiss() }.foregroundStyle(AppTheme.gold) } } } } }

#Preview { ContentView() }
