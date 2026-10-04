import Foundation
import SwiftUI

nonisolated enum TransactionKind: String, Codable, CaseIterable, Identifiable {
    case income, expense, transfer
    var id: String { rawValue }
}

nonisolated struct Transaction: Identifiable, Codable, Hashable {
    let id: String
    let kind: TransactionKind
    let amount: Double
    let category: String
    let icon: String
    let detail: String
    let date: Date
    let shamsiDate: String
    let isRecurring: Bool
}

nonisolated struct MarketPrice: Identifiable, Codable, Hashable {
    let id: String
    let name: String
    let nameFa: String
    let price: Double
    let changePercent: Double
    let symbol: String
    let sparkline: [Double]
}

nonisolated struct GoldItem: Identifiable, Codable, Hashable {
    let id: String
    let name: String
    let weight: Double
    let karat: Int
    let purchasePrice: Double
}

nonisolated struct Installment: Identifiable, Codable, Hashable {
    let id: String
    let lenderName: String
    let monthlyPayment: Double
    let totalInstallments: Int
    let paidInstallments: Int
    let dueDay: Int
}

nonisolated struct Bill: Identifiable, Codable, Hashable {
    let id: String
    let name: String
    let amount: Double
    let dueDate: Date
    let shamsiDueDate: String
    var isPaid: Bool
}

nonisolated struct SavingsGoal: Identifiable, Codable, Hashable {
    let id: String
    let name: String
    let targetAmount: Double
    let currentAmount: Double
    let deadline: String
    let icon: String
}

nonisolated struct Debt: Identifiable, Codable, Hashable {
    let id: String
    let personName: String
    let amount: Double
    let paidAmount: Double
    let isReceivable: Bool
    let shamsiDueDate: String?
    let isSettled: Bool
}

nonisolated struct Reminder: Identifiable, Hashable {
    let id: String
    let title: String
    let body: String
    let amount: Double
    let shamsiDate: String
    let colorName: String
}

nonisolated enum FinancialTool: String, CaseIterable, Identifiable {
    case calendar, monthlyComparison, forecast, loan
    var id: String { rawValue }
    var title: String {
        switch self {
        case .calendar: return "تقویم مالی"
        case .monthlyComparison: return "مقایسه ماهانه"
        case .forecast: return "پیش‌بینی موجودی"
        case .loan: return "محاسبه‌گر وام"
        }
    }
    var subtitle: String {
        switch self {
        case .calendar: return "سررسید پرداخت‌ها"
        case .monthlyComparison: return "درآمد و هزینه ماه‌ها"
        case .forecast: return "روند ۳۰ روز آینده"
        case .loan: return "اقساط و سود وام"
        }
    }
    var systemImage: String {
        switch self {
        case .calendar: return "calendar"
        case .monthlyComparison: return "arrow.left.arrow.right"
        case .forecast: return "chart.line.uptrend.xyaxis"
        case .loan: return "function"
        }
    }
    var tint: Color {
        switch self {
        case .calendar: return AppTheme.accent
        case .monthlyComparison: return AppTheme.teal
        case .forecast: return AppTheme.purple
        case .loan: return AppTheme.orange
        }
    }
}
