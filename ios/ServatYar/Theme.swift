import SwiftUI

nonisolated enum AppTheme {
    static let background = Color(red: 0.102, green: 0.102, blue: 0.180)
    static let backgroundLight = Color(red: 0.086, green: 0.129, blue: 0.243)
    static let card = Color(red: 0.133, green: 0.169, blue: 0.271)
    static let surface = Color(red: 0.122, green: 0.161, blue: 0.251)
    static let surfaceLight = Color(red: 0.153, green: 0.208, blue: 0.314)
    static let gold = Color(red: 1.0, green: 0.843, blue: 0.0)
    static let goldDark = Color(red: 0.941, green: 0.753, blue: 0.251)
    static let profit = Color(red: 0.0, green: 0.902, blue: 0.463)
    static let loss = Color(red: 1.0, green: 0.322, blue: 0.322)
    static let accent = Color(red: 0.310, green: 0.765, blue: 0.969)
    static let purple = Color(red: 0.733, green: 0.525, blue: 0.988)
    static let orange = Color(red: 1.0, green: 0.718, blue: 0.302)
    static let teal = Color(red: 0.302, green: 0.714, blue: 0.675)
    static let pink = Color(red: 0.957, green: 0.561, blue: 0.694)
    static let text = Color.white
    static let textSecondary = Color(red: 0.561, green: 0.608, blue: 0.702)
    static let textMuted = Color(red: 0.369, green: 0.420, blue: 0.518)
    static let border = Color(red: 0.180, green: 0.227, blue: 0.349)
}

extension LinearGradient {
    static let appBackground = LinearGradient(colors: [Color(red: 0.059, green: 0.059, blue: 0.137), AppTheme.background, Color(red: 0.059, green: 0.059, blue: 0.137)], startPoint: .topLeading, endPoint: .bottomTrailing)
    static let gold = LinearGradient(colors: [AppTheme.gold, AppTheme.goldDark], startPoint: .topLeading, endPoint: .bottomTrailing)
    static let hero = LinearGradient(colors: [Color(red: 0.165, green: 0.165, blue: 0.290), AppTheme.background], startPoint: .topLeading, endPoint: .bottomTrailing)
}

extension View {
    func cardStyle(border: Color = AppTheme.border) -> some View {
        self
            .padding(18)
            .background(AppTheme.card)
            .overlay(RoundedRectangle(cornerRadius: 22).stroke(border, lineWidth: 1))
            .clipShape(.rect(cornerRadius: 22))
    }
}
