import SwiftUI

/// Colores y letra de gis.
enum Chalk {
    static let board = Color(red: 0.075, green: 0.200, blue: 0.165)
    static let edge = Color(red: 0.045, green: 0.135, blue: 0.110)
    static let wood = Color(red: 0.42, green: 0.29, blue: 0.18)
    static let white = Color(red: 0.95, green: 0.96, blue: 0.92)
    static let yellow = Color(red: 1.0, green: 0.88, blue: 0.45)
    static let blue = Color(red: 0.60, green: 0.87, blue: 1.0)
    static let pink = Color(red: 1.0, green: 0.70, blue: 0.76)
    static let green = Color(red: 0.68, green: 0.95, blue: 0.68)

    static func font(_ size: CGFloat, bold: Bool = false) -> Font { .custom(bold ? "ChalkboardSE-Bold" : "ChalkboardSE-Regular", size: size, relativeTo: .body) }
}

/// Texto que se va escribiendo letra por letra. Reserva su lugar completo desde el inicio para que nada brinque.
private struct Writing: View, Animatable {
    let text: String
    let color: Color
    var shown: Double
    var animatableData: Double { get { shown } set { shown = newValue } }

    var body: some View {
        let n = Int((Double(text.count) * shown).rounded())
        var a = AttributedString(text)
        a.foregroundColor = color
        if n < text.count { a[a.index(a.startIndex, offsetByCharacters: n)...].foregroundColor = Color.clear }
        return Text(a)
    }
}

struct ChalkText: View {
    let text: String
    var color = Chalk.white
    /// Segundos que espera antes de empezar, para escribir un renglón después de otro.
    var delay = 0.0
    @Environment(\.chalkFresh) private var fresh
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shown = 0.0

    var body: some View {
        Writing(text: text, color: color, shown: shown)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityElement()
            .accessibilityLabel(text)
            .onAppear {
                guard fresh, !reduceMotion else { shown = 1; return }
                withAnimation(.linear(duration: BoardItem.seconds(text)).delay(delay)) { shown = 1 }
            }
    }
}

/// Aparece suave: cajas, flechas y líneas.
private struct Appear: ViewModifier {
    var delay: Double
    @Environment(\.chalkFresh) private var fresh
    @State private var on = false
    func body(content: Content) -> some View {
        content.opacity(on ? 1 : 0).onAppear {
            guard fresh else { on = true; return }
            withAnimation(.easeOut(duration: 0.35).delay(delay)) { on = true }
        }
    }
}

private struct FreshKey: EnvironmentKey { static let defaultValue = true }
extension EnvironmentValues {
    /// Solo cuenta al aparecer: false al regresar a algo que ya estaba escrito, para mostrarlo completo.
    var chalkFresh: Bool { get { self[FreshKey.self] } set { self[FreshKey.self] = newValue } }
}

struct BoardItemView: View {
    let item: BoardItem

    var body: some View {
        switch item {
        case .title(let t):
            VStack(alignment: .leading, spacing: 4) {
                ChalkText(text: t, color: Chalk.yellow).font(Chalk.font(27, bold: true))
                Capsule().fill(Chalk.yellow.opacity(0.7)).frame(width: 90, height: 3).rotationEffect(.degrees(-0.8)).modifier(Appear(delay: BoardItem.seconds(t)))
            }
        case .text(let t): ChalkText(text: t).font(Chalk.font(20))
        case .formula(let t):
            ChalkText(text: t, color: Chalk.blue).font(Chalk.font(25, bold: true)).multilineTextAlignment(.center)
                .padding(.horizontal, 18).padding(.vertical, 10)
                .overlay { RoundedRectangle(cornerRadius: 12).stroke(Chalk.blue.opacity(0.75), style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [38, 3, 14, 2])).modifier(Appear(delay: BoardItem.seconds(t))) }
                .frame(maxWidth: .infinity)
        case .step(let t): line("arrow.right", Chalk.green, t)
        case .bullet(let t): line("circle.fill", Chalk.white, t, small: true)
        case .question(let t): line("questionmark", Chalk.pink, t, bold: true)
        case .example(let t, let lines):
            VStack(alignment: .leading, spacing: 6) {
                ChalkText(text: "Ejemplo", color: Chalk.pink).font(Chalk.font(17, bold: true))
                if !t.isEmpty { ChalkText(text: t, delay: 0.3).font(Chalk.font(20)) }
                ForEach(Array(lines.enumerated()), id: \.offset) { i, l in
                    ChalkText(text: l, color: i == lines.count - 1 && lines.count > 1 ? Chalk.yellow : Chalk.white, delay: 0.3 + BoardItem.seconds(t) + Double(i) * 0.9).font(Chalk.font(20)).padding(.leading, 14)
                }
            }
            .padding(.leading, 14)
            .overlay(alignment: .leading) { Capsule().fill(Chalk.pink.opacity(0.7)).frame(width: 3) }
        case .table(let rows): table(rows)
        case .flow(let nodes, let loop): flow(nodes, loop)
        case .map(let center, let branches): map(center, branches)
        case .bars(let bars): chart(bars)
        }
    }

    private func line(_ icon: String, _ color: Color, _ t: String, bold: Bool = false, small: Bool = false) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Image(systemName: icon).font(.system(size: small ? 7 : 15, weight: .bold)).foregroundStyle(color).frame(width: 18).offset(y: small ? -4 : 0).accessibilityHidden(true)
            ChalkText(text: t, color: bold ? color : Chalk.white).font(Chalk.font(bold ? 22 : 20, bold: bold))
        }
    }

    private func table(_ rows: [[String]]) -> some View {
        Grid(alignment: .leading, horizontalSpacing: 16, verticalSpacing: 8) {
            ForEach(Array(rows.enumerated()), id: \.offset) { i, r in
                GridRow {
                    ForEach(Array(r.enumerated()), id: \.offset) { _, c in
                        ChalkText(text: c, color: i == 0 ? Chalk.yellow : Chalk.white, delay: Double(i) * 0.6).font(Chalk.font(i == 0 ? 18 : 19, bold: i == 0))
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                if i == 0 { Rectangle().fill(Chalk.white.opacity(0.55)).frame(height: 1.5).modifier(Appear(delay: 0.4)) }
            }
        }
    }

    private func node(_ t: String, _ color: Color, _ i: Int) -> some View {
        ChalkText(text: t, color: color, delay: Double(i) * 0.7).font(Chalk.font(19, bold: true)).multilineTextAlignment(.center)
            .padding(.horizontal, 12).padding(.vertical, 7)
            .overlay { RoundedRectangle(cornerRadius: 10).stroke(color.opacity(0.7), lineWidth: 2).modifier(Appear(delay: Double(i) * 0.7)) }
    }

    private func arrow(_ icon: String, _ i: Int) -> some View {
        Image(systemName: icon).font(.system(size: 17, weight: .bold)).foregroundStyle(Chalk.white).modifier(Appear(delay: Double(i) * 0.7 - 0.2)).accessibilityHidden(true)
    }

    private func flow(_ nodes: [String], _ loop: Bool) -> some View {
        let list = Array(nodes.enumerated())
        return VStack(spacing: 8) {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 8) {
                    ForEach(list, id: \.offset) { i, n in
                        if i > 0 { arrow("arrow.right", i) }
                        node(n, i % 2 == 0 ? Chalk.blue : Chalk.green, i).fixedSize()
                    }
                }
                VStack(spacing: 6) {
                    ForEach(list, id: \.offset) { i, n in
                        if i > 0 { arrow("arrow.down", i) }
                        node(n, i % 2 == 0 ? Chalk.blue : Chalk.green, i)
                    }
                }
            }
            if loop {
                HStack(spacing: 8) {
                    arrow("arrow.triangle.2.circlepath", nodes.count)
                    ChalkText(text: "y vuelve a «\(nodes[0])»", color: Chalk.yellow, delay: Double(nodes.count) * 0.7).font(Chalk.font(17))
                }
            }
        }.frame(maxWidth: .infinity)
    }

    private func map(_ center: String, _ branches: [String]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            node(center, Chalk.yellow, 0)
            ForEach(Array(branches.enumerated()), id: \.offset) { i, b in
                HStack(spacing: 8) {
                    BranchLine(last: i == branches.count - 1).stroke(Chalk.white.opacity(0.75), style: StrokeStyle(lineWidth: 2, lineCap: .round)).frame(width: 30)
                        .modifier(Appear(delay: 0.5 + Double(i) * 0.7))
                    ChalkText(text: b, delay: 0.6 + Double(i) * 0.7).font(Chalk.font(20)).padding(.vertical, 6)
                }.padding(.leading, 20).fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    private func chart(_ bars: [BoardItem.Bar]) -> some View {
        let top = max(bars.map(\.value).max() ?? 1, 0.0001)
        return VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(bars.enumerated()), id: \.offset) { i, b in
                VStack(alignment: .leading, spacing: 4) {
                    HStack { ChalkText(text: b.label, delay: Double(i) * 0.6).font(Chalk.font(18)); Spacer(); ChalkText(text: b.shown, color: Chalk.yellow, delay: Double(i) * 0.6).font(Chalk.font(18, bold: true)) }
                    GeometryReader { g in
                        RoundedRectangle(cornerRadius: 4).fill(Chalk.blue.opacity(0.8)).frame(width: max(3, g.size.width * b.value / top)).modifier(Appear(delay: 0.3 + Double(i) * 0.6))
                    }.frame(height: 14).accessibilityHidden(true)
                }
            }
        }
    }
}

private struct BranchLine: Shape {
    let last: Bool
    func path(in r: CGRect) -> Path {
        var p = Path()
        p.move(to: CGPoint(x: r.minX, y: r.minY))
        p.addLine(to: CGPoint(x: r.minX, y: last ? r.midY : r.maxY))
        p.move(to: CGPoint(x: r.minX, y: r.midY))
        p.addLine(to: CGPoint(x: r.maxX, y: r.midY))
        return p
    }
}

/// El pizarrón: marco de madera, la hoja actual y flechas para volver a las anteriores.
struct BoardView: View {
    let pages: [LiveLesson.Page]
    /// Hoja anterior que se está viendo; nil = la actual.
    @State private var looking: Int?

    private var current: Int { min(looking ?? pages.count - 1, pages.count - 1) }

    var body: some View {
        let page = pages[current]
        ScrollViewReader { proxy in
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    ForEach(page.items) { w in
                        BoardItemView(item: w.item).environment(\.chalkFresh, looking == nil && Date().timeIntervalSince(w.at) < 1).id(w.id)
                    }
                    Color.clear.frame(height: 1).id("fin")
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(20)
                .padding(.bottom, pages.count > 1 ? 44 : 0) // lugar para las flechas
                .id(page.id)
            }
            .scrollBounceBehavior(.basedOnSize)
            .onChange(of: page.items.count) { withAnimation(.easeOut(duration: 0.4)) { proxy.scrollTo("fin", anchor: .bottom) } }
            .onChange(of: page.id) {
                if looking == nil { proxy.scrollTo("fin", anchor: .bottom) } else if let first = page.items.first { proxy.scrollTo(first.id, anchor: .top) }
            }
            .onAppear { proxy.scrollTo("fin", anchor: .bottom) }
        }
        .background {
            RadialGradient(colors: [Chalk.board, Chalk.edge], center: .center, startRadius: 60, endRadius: 520)
        }
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay { RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(Chalk.wood, lineWidth: 7) }
        .overlay(alignment: .bottomTrailing) { if pages.count > 1 { pager.padding(16) } }
        .onChange(of: pages.count) { looking = nil }
    }

    private var pager: some View {
        HStack(spacing: 2) {
            Button { go(-1) } label: { Image(systemName: "chevron.left").frame(width: 40, height: 40) }.disabled(current == 0).accessibilityLabel("Pizarrón anterior")
            Text("\(current + 1)/\(pages.count)").font(.footnote.monospacedDigit().weight(.semibold))
            Button { go(1) } label: { Image(systemName: "chevron.right").frame(width: 40, height: 40) }.disabled(current == pages.count - 1).accessibilityLabel("Pizarrón siguiente")
        }
        .foregroundStyle(Chalk.white)
        .background(Chalk.edge.opacity(0.92), in: Capsule())
    }

    private func go(_ d: Int) {
        let n = current + d
        withAnimation(.easeOut(duration: 0.2)) { looking = n >= pages.count - 1 ? nil : max(0, n) }
    }
}
