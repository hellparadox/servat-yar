import Foundation
import SwiftUI
import Observation

@Observable
final class AppStore {
    var userName: String = "کاربر"
    var selectedTool: FinancialTool?
    var monthlyBudget: Double = 50_000_000
    var pinEnabled: Bool = false
    var showGregorian: Bool = true
    var transactions: [Transaction] = SampleData.transactions
    var marketPrices: [MarketPrice] = SampleData.marketPrices
    var goldItems: [GoldItem] = SampleData.goldItems
    var installments: [Installment] = SampleData.installments
    var bills: [Bill] = SampleData.bills
    var savingsGoals: [SavingsGoal] = SampleData.savingsGoals
    var debts: [Debt] = SampleData.debts

    var totalIncome: Double { transactions.filter { $0.kind == .income }.reduce(0) { $0 + $1.amount } }
    var totalExpense: Double { transactions.filter { $0.kind == .expense }.reduce(0) { $0 + $1.amount } }
    var cashBalance: Double { totalIncome - totalExpense }
    var goldValue: Double { goldItems.reduce(0) { $0 + ($1.weight * 4_200_000 * Double($1.karat) / 18.0) } }
    var coinValue: Double { 42_000_000 }
    var silverValue: Double { 6_240_000 }
    var netWorth: Double { cashBalance + goldValue + coinValue + silverValue }
    var financialHealthScore: Int {
        let savingRatio: Double = totalIncome > 0 ? (totalIncome - totalExpense) / totalIncome : 0
        let savingScore: Int = savingRatio >= 0.3 ? 35 : savingRatio >= 0.15 ? 25 : 14
        let billScore: Int = bills.filter { !$0.isPaid }.count <= 2 ? 25 : 10
        let assetScore: Int = goldItems.isEmpty ? 15 : 25
        let goalScore: Int = savingsGoals.contains { $0.currentAmount / $0.targetAmount > 0.5 } ? 15 : 8
        return min(100, savingScore + billScore + assetScore + goalScore)
    }
    var reminders: [Reminder] {
        let billReminders = bills.filter { !$0.isPaid }.map { Reminder(id: "r-\($0.id)", title: "پرداخت \($0.name)", body: "موعد \($0.shamsiDueDate)", amount: $0.amount, shamsiDate: $0.shamsiDueDate, colorName: "orange") }
        let installmentReminders = installments.map { Reminder(id: "ri-\($0.id)", title: "قسط \($0.lenderName)", body: "روز \($0.dueDay) هر ماه", amount: $0.monthlyPayment, shamsiDate: "۱۴۰۵/۰۱/\($0.dueDay)", colorName: "purple") }
        return Array((billReminders + installmentReminders).prefix(4))
    }
    var monthlySpentPercent: Double { min(totalExpense / monthlyBudget, 1.0) }
}

nonisolated enum SampleData {
    static let formatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()
    static func date(_ value: String) -> Date { formatter.date(from: value) ?? Date() }

    static let transactions: [Transaction] = [
        Transaction(id: "1", kind: .income, amount: 45_000_000, category: "حقوق", icon: "briefcase.fill", detail: "حقوق اسفند ماه", date: date("2026-02-20"), shamsiDate: "۱۴۰۴/۱۲/۰۱", isRecurring: true),
        Transaction(id: "2", kind: .expense, amount: 15_000_000, category: "اجاره", icon: "house.fill", detail: "اجاره ماهانه", date: date("2026-02-20"), shamsiDate: "۱۴۰۴/۱۲/۰۱", isRecurring: true),
        Transaction(id: "3", kind: .expense, amount: 850_000, category: "خوراک", icon: "fork.knife", detail: "خرید هفتگی میوه", date: date("2026-02-22"), shamsiDate: "۱۴۰۴/۱۲/۰۳", isRecurring: false),
        Transaction(id: "4", kind: .expense, amount: 2_500_000, category: "خرید", icon: "bag.fill", detail: "خرید لباس زمستانی", date: date("2026-02-22"), shamsiDate: "۱۴۰۴/۱۲/۰۳", isRecurring: false),
        Transaction(id: "5", kind: .income, amount: 8_000_000, category: "فریلنس", icon: "laptopcomputer", detail: "پروژه طراحی وبسایت", date: date("2026-02-24"), shamsiDate: "۱۴۰۴/۱۲/۰۵", isRecurring: false),
        Transaction(id: "6", kind: .expense, amount: 5_500_000, category: "قسط", icon: "creditcard.fill", detail: "قسط ماشین", date: date("2026-02-28"), shamsiDate: "۱۴۰۴/۱۲/۰۹", isRecurring: true)
    ]
    static let marketPrices: [MarketPrice] = [
        MarketPrice(id: "mp1", name: "USD", nameFa: "دلار آمریکا", price: 72_000, changePercent: 0.7, symbol: "dollarsign.circle.fill", sparkline: [70500, 71000, 71200, 71800, 72000]),
        MarketPrice(id: "mp2", name: "Gold", nameFa: "طلای ۱۸ عیار", price: 4_200_000, changePercent: 1.2, symbol: "diamond.fill", sparkline: [4100000, 4120000, 4180000, 4200000]),
        MarketPrice(id: "mp3", name: "BTC", nameFa: "بیت‌کوین", price: 6_800_000_000, changePercent: 2.25, symbol: "bitcoinsign.circle.fill", sparkline: [6500000000, 6650000000, 6750000000, 6800000000]),
        MarketPrice(id: "mp4", name: "EUR", nameFa: "یورو", price: 78_500, changePercent: -0.38, symbol: "eurosign.circle.fill", sparkline: [79000, 78800, 78200, 78500])
    ]
    static let goldItems: [GoldItem] = [GoldItem(id: "g1", name: "دستبند طلا", weight: 12, karat: 18, purchasePrice: 42_000_000), GoldItem(id: "g2", name: "انگشتر طلا", weight: 4.5, karat: 18, purchasePrice: 15_750_000)]
    static let installments: [Installment] = [Installment(id: "i1", lenderName: "بانک ملت — وام خودرو", monthlyPayment: 5_500_000, totalInstallments: 24, paidInstallments: 8, dueDay: 15), Installment(id: "i2", lenderName: "اقساط گوشی", monthlyPayment: 2_000_000, totalInstallments: 12, paidInstallments: 5, dueDay: 5)]
    static let bills: [Bill] = [Bill(id: "b1", name: "قبض برق", amount: 850_000, dueDate: date("2026-03-15"), shamsiDueDate: "۱۴۰۴/۱۲/۲۴", isPaid: false), Bill(id: "b2", name: "اینترنت", amount: 450_000, dueDate: date("2026-03-20"), shamsiDueDate: "۱۴۰۴/۱۲/۲۹", isPaid: false), Bill(id: "b3", name: "قبض گاز", amount: 1_200_000, dueDate: date("2026-03-10"), shamsiDueDate: "۱۴۰۴/۱۲/۱۹", isPaid: true)]
    static let savingsGoals: [SavingsGoal] = [SavingsGoal(id: "sg1", name: "سفر استانبول", targetAmount: 80_000_000, currentAmount: 48_000_000, deadline: "۱۴۰۵/۰۴/۰۱", icon: "airplane"), SavingsGoal(id: "sg2", name: "صندوق اضطراری", targetAmount: 200_000_000, currentAmount: 85_000_000, deadline: "۱۴۰۵/۰۷/۰۱", icon: "shield.fill")]
    static let debts: [Debt] = [Debt(id: "d1", personName: "علی محمدی", amount: 5_000_000, paidAmount: 0, isReceivable: true, shamsiDueDate: "۱۴۰۵/۰۱/۰۱", isSettled: false)]
}

nonisolated func formatToman(_ value: Double) -> String {
    let formatter = NumberFormatter()
    formatter.numberStyle = .decimal
    formatter.groupingSeparator = ","
    formatter.maximumFractionDigits = 0
    return formatter.string(from: NSNumber(value: value)) ?? "0"
}

nonisolated func abbreviate(_ value: Double) -> String {
    if value >= 1_000_000_000 { return "\(String(format: "%.1f", value / 1_000_000_000))B" }
    if value >= 1_000_000 { return "\(String(format: "%.1f", value / 1_000_000))M" }
    if value >= 1_000 { return "\(String(format: "%.0f", value / 1_000))K" }
    return formatToman(value)
}
