import SwiftUI

enum Theme {
    static let bg = Color(red: 0.012, green: 0.031, blue: 0.082)
    static let card = Color(red: 0.043, green: 0.090, blue: 0.188)
    static let cardHi = Color(red: 0.075, green: 0.145, blue: 0.275)
    static let line = Color(red: 0.16, green: 0.27, blue: 0.44)
    static let accent = Color(red: 0.44, green: 0.91, blue: 1.0)
    static let amber = Color(red: 1.0, green: 0.72, blue: 0.27)
    static let green = Color(red: 0.31, green: 0.89, blue: 0.62)
    static let red = Color(red: 1.0, green: 0.42, blue: 0.47)
    static let violet = Color(red: 0.66, green: 0.58, blue: 1.0)
    static let text = Color(red: 0.93, green: 0.96, blue: 1.0)
    static let muted = Color(red: 0.60, green: 0.69, blue: 0.82)
    // Series de gráficas, validadas sobre el fondo de tarjeta.
    static let chartIncome = Color(red: 0.122, green: 0.627, blue: 0.769)
    static let chartExpense = Color(red: 0.851, green: 0.541, blue: 0.122)
}

extension Tint {
    var color: Color {
        switch self {
        case .cyan: Theme.accent
        case .blue: Color(red: 0.36, green: 0.60, blue: 1.0)
        case .violet: Theme.violet
        case .pink: Color(red: 1.0, green: 0.55, blue: 0.78)
        case .amber: Theme.amber
        case .green: Theme.green
        case .red: Theme.red
        case .teal: Color(red: 0.30, green: 0.80, blue: 0.75)
        }
    }
}

extension Understanding {
    var icon: String {
        switch self {
        case .nada: "questionmark.circle"
        case .masOMenos: "circle.lefthalf.filled"
        case .bien: "checkmark.circle"
        }
    }
    var color: Color {
        switch self {
        case .nada: Theme.red
        case .masOMenos: Theme.amber
        case .bien: Theme.green
        }
    }
}

extension TaskKind {
    var icon: String {
        switch self {
        case .tarea: "pencil.and.list.clipboard"
        case .trabajo: "doc.text"
        case .proyecto: "folder"
        case .examen: "graduationcap"
        case .exposicion: "person.wave.2"
        case .lectura: "book"
        }
    }
}

extension MoneyCategory {
    var icon: String {
        switch self {
        case .sueldo: "briefcase.fill"
        case .beca: "graduationcap.fill"
        case .familia: "house.fill"
        case .ventas: "tag.fill"
        case .comida: "fork.knife"
        case .transporte: "bus.fill"
        case .escuela: "books.vertical.fill"
        case .gym: "dumbbell.fill"
        case .suplementos: "pills.fill"
        case .salidas: "party.popper.fill"
        case .ropa: "tshirt.fill"
        case .casa: "lightbulb.fill"
        case .suscripciones: "play.rectangle.fill"
        case .salud: "cross.case.fill"
        case .otro: "circle.grid.2x2.fill"
        }
    }
}

// MARK: - Piezas

/// Ícono pegado a su texto; dentro de una lista el estilo normal deja mucho hueco.
struct TightLabel: LabelStyle {
    func makeBody(configuration: Configuration) -> some View { HStack(spacing: 5) { configuration.icon; configuration.title } }
}

/// Campo con su nombre a la izquierda, para que se entienda aun cuando ya está lleno.
struct NamedField: View {
    let title: String
    var prompt = ""
    @Binding var text: String
    var body: some View {
        HStack(spacing: 16) {
            Text(title).foregroundStyle(Theme.muted)
            TextField(title, text: $text, prompt: Text(prompt)).multilineTextAlignment(.trailing)
        }
    }
}

struct Card: ViewModifier {
    var padding: CGFloat = 16
    func body(content: Content) -> some View {
        content
            .padding(padding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
    }
}

extension View {
    func card(_ padding: CGFloat = 16) -> some View { modifier(Card(padding: padding)) }

    /// Fondo y filas de las listas de toda la app.
    func jarvisList() -> some View {
        self.scrollContentBackground(.hidden)
            .background(Theme.bg.ignoresSafeArea())
            .environment(\.defaultMinListRowHeight, 48)
            .contentMargins(.top, 8, for: .scrollContent)
            .listSectionSpacing(20)
            .demoScroll()
    }

    func row() -> some View { listRowBackground(Theme.card) }

    /// Fila sin fondo, a todo el ancho.
    func bareRow() -> some View {
        listRowBackground(Color.clear).listRowInsets(EdgeInsets()).listRowSeparator(.hidden)
    }
}

/// Selector de páginas dentro de una pestaña.
struct PagePicker<Page: RawRepresentable & CaseIterable & Identifiable & Hashable>: View where Page.RawValue == String, Page.AllCases: RandomAccessCollection {
    @Binding var page: Page

    var body: some View {
        HStack(spacing: 4) {
            ForEach(Page.allCases) { p in
                Button { withAnimation(.snappy(duration: 0.25)) { page = p } } label: {
                    Text(p.rawValue)
                        .font(.subheadline.weight(.semibold))
                        .lineLimit(1).minimumScaleFactor(0.75)
                        .foregroundStyle(p == page ? Theme.bg : Theme.muted)
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background { if p == page { Capsule().fill(Theme.accent) } }
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(p == page ? .isSelected : [])
            }
        }
        .padding(4)
        .background(Theme.card, in: Capsule())
        .padding(.horizontal, 16)
        .padding(.vertical, 8)
    }
}

struct Chip: View {
    let title: String
    var icon: String?
    var on = false
    var tint: Color = Theme.accent
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) {
                if let icon { Image(systemName: icon) }
                Text(title).lineLimit(1)
            }
            .font(.subheadline.weight(.medium))
            .foregroundStyle(on ? Theme.bg : Theme.text)
            .padding(.horizontal, 14)
            .frame(minHeight: 36)
            .background(on ? tint : Theme.cardHi, in: Capsule())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

/// Filas de botones que bajan de renglón cuando no caben.
struct Flow: Layout {
    var spacing: CGFloat = 8
    var centered = false

    private func rows(_ width: CGFloat, _ subviews: Subviews) -> [(items: [(Int, CGSize)], size: CGSize)] {
        var out: [(items: [(Int, CGSize)], size: CGSize)] = [], current: [(Int, CGSize)] = [], w: CGFloat = 0, h: CGFloat = 0
        for i in subviews.indices {
            var s = subviews[i].sizeThatFits(.unspecified)
            s.width = min(s.width, width)
            if !current.isEmpty, w + spacing + s.width > width {
                out.append((current, CGSize(width: w, height: h))); current = []; w = 0; h = 0
            }
            w += (current.isEmpty ? 0 : spacing) + s.width
            h = max(h, s.height)
            current.append((i, s))
        }
        if !current.isEmpty { out.append((current, CGSize(width: w, height: h))) }
        return out
    }

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let r = rows(proposal.width ?? .infinity, subviews)
        return CGSize(width: proposal.width ?? r.map(\.size.width).max() ?? 0,
                      height: r.map(\.size.height).reduce(0, +) + spacing * CGFloat(max(0, r.count - 1)))
    }

    func placeSubviews(in b: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = b.minY
        for row in rows(b.width, subviews) {
            var x = b.minX + (centered ? (b.width - row.size.width) / 2 : 0)
            for (i, s) in row.items {
                subviews[i].place(at: CGPoint(x: x, y: y + (row.size.height - s.height) / 2), proposal: ProposedViewSize(s))
                x += s.width + spacing
            }
            y += row.size.height + spacing
        }
    }
}

/// Hora sin fecha, guardada como minutos del día.
struct MinutePicker: View {
    let title: String
    @Binding var minute: DayMinute

    var body: some View {
        DatePicker(title, selection: Binding(
            get: { Calendar.current.at(Fmt.wrap(minute), on: Date()) },
            set: { minute = Calendar.current.minute($0) }
        ), displayedComponents: .hourAndMinute)
    }
}

struct WeekdayPicker: View {
    @Binding var days: Set<Int>

    var body: some View {
        HStack(spacing: 6) {
            ForEach(Week.ordered, id: \.self) { d in
                let on = days.contains(d)
                Button { if on { days.remove(d) } else { days.insert(d) } } label: {
                    Text(Week.short[d]!)
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(on ? Theme.bg : Theme.text)
                        .frame(maxWidth: .infinity, minHeight: 40)
                        .background(on ? Theme.accent : Theme.cardHi, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Week.name(d))
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
    }
}

struct SubjectPicker: View {
    @EnvironmentObject private var store: Store
    @Binding var id: UUID?
    var none = "Sin materia"

    var body: some View {
        Picker("Materia", selection: $id) {
            Text(none).tag(UUID?.none)
            ForEach(store.data.subjects) { Text($0.name).tag(UUID?.some($0.id)) }
        }
    }
}

struct AmountField: View {
    let title: String
    @Binding var amount: Double?

    var body: some View {
        HStack {
            Text(title)
            Spacer()
            Text("$").foregroundStyle(Theme.muted)
            TextField("0", value: $amount, format: .number.precision(.fractionLength(0...2)))
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.trailing)
                .frame(maxWidth: 140)
                .font(.body.monospacedDigit().weight(.semibold))
        }
    }
}

struct ProgressRing: View {
    var progress: Double
    var color: Color
    var width: CGFloat = 8

    var body: some View {
        ZStack {
            Circle().stroke(Theme.cardHi, lineWidth: width)
            Circle().trim(from: 0, to: max(0.001, min(1, progress)))
                .stroke(color, style: StrokeStyle(lineWidth: width, lineCap: .round))
                .rotationEffect(.degrees(-90))
                .animation(.easeOut(duration: 0.5), value: progress)
        }
    }
}

struct Bar: View {
    var progress: Double
    var color: Color
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Capsule().fill(Theme.cardHi)
                Capsule().fill(color).frame(width: progress <= 0 ? 0 : max(8, g.size.width * min(1, progress)))
            }
        }
        .frame(height: 8)
        .accessibilityHidden(true)
    }
}

struct IconBadge: View {
    let icon: String
    let color: Color
    var size: CGFloat = 38
    var body: some View {
        Image(systemName: icon)
            .font(.system(size: size * 0.42, weight: .semibold))
            .foregroundStyle(color)
            .frame(width: size, height: size)
            .background(color.opacity(0.16), in: RoundedRectangle(cornerRadius: size * 0.3, style: .continuous))
            .accessibilityHidden(true)
    }
}

/// Lo que se ve cuando todavía no hay nada guardado.
struct EmptyNote: View {
    let icon: String
    let title: String
    let text: String
    var button: String?
    var action: () -> Void = {}

    var body: some View {
        VStack(spacing: 10) {
            Image(systemName: icon).font(.system(size: 34)).foregroundStyle(Theme.accent)
            Text(title).font(.headline).foregroundStyle(Theme.text)
            Text(text).font(.subheadline).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
            if let button {
                Button(button, action: action).buttonStyle(.borderedProminent).foregroundStyle(Theme.bg).padding(.top, 4)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 28)
        .padding(.horizontal, 20)
    }
}

struct Tip: View {
    let text: String
    var icon = "lightbulb"
    var color = Theme.amber
    var body: some View {
        Label { Text(text).font(.subheadline).foregroundStyle(Theme.text) } icon: { Image(systemName: icon).foregroundStyle(color) }
    }
}

/// Hoja de edición con Cancelar / Guardar.
struct EditorSheet<Content: View>: View {
    let title: String
    var canSave = true
    let save: () -> Void
    @ViewBuilder let content: () -> Content
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form { content().row() }
                .jarvisList()
                .navigationTitle(title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancelar") { dismiss() } }
                    ToolbarItem(placement: .confirmationAction) { Button("Guardar") { save(); dismiss() }.disabled(!canSave) }
                }
                .scrollDismissesKeyboard(.interactively)
        }
        .presentationBackground(Theme.bg)
    }
}

struct MarkdownView: View {
    let text: String

    private func inline(_ s: String) -> Text {
        Text((try? AttributedString(markdown: s, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace))) ?? AttributedString(s))
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(Array(MarkdownBlock.parse(text).enumerated()), id: \.offset) { _, b in
                switch b {
                case .heading(let n, let t): inline(t).font(n <= 2 ? .title3.bold() : .headline).padding(.top, 4)
                case .paragraph(let t): inline(t)
                case .bullet(let level, let t):
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Circle().fill(Theme.accent).frame(width: 5, height: 5).offset(y: -3)
                        inline(t)
                    }.padding(.leading, CGFloat(level) * 16)
                case .numbered(let n, let t):
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text("\(n).").font(.body.monospacedDigit().bold()).foregroundStyle(Theme.accent)
                        inline(t)
                    }
                case .quote(let t):
                    inline(t).foregroundStyle(Theme.muted).padding(12).frame(maxWidth: .infinity, alignment: .leading)
                        .background(Theme.cardHi, in: RoundedRectangle(cornerRadius: 12))
                case .code(let t):
                    ScrollView(.horizontal, showsIndicators: false) { Text(t).font(.callout.monospaced()).padding(12) }
                        .background(Theme.bg, in: RoundedRectangle(cornerRadius: 12))
                case .table(let rows): table(rows)
                case .rule: Divider().overlay(Theme.line)
                }
            }
        }
        .foregroundStyle(Theme.text)
        .textSelection(.enabled)
    }

    private func table(_ rows: [[String]]) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            Grid(alignment: .topLeading, horizontalSpacing: 16, verticalSpacing: 8) {
                ForEach(Array(rows.enumerated()), id: \.offset) { i, r in
                    GridRow {
                        ForEach(Array(r.enumerated()), id: \.offset) { _, c in
                            inline(c).font(i == 0 ? .subheadline.bold() : .subheadline).frame(maxWidth: 170, alignment: .leading)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    if i == 0 { Divider().overlay(Theme.line) }
                }
            }
            .padding(12)
        }
        .background(Theme.bg, in: RoundedRectangle(cornerRadius: 12))
    }
}
