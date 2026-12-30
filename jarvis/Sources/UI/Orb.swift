import SwiftUI

/// La esfera de puntos: gira siempre y reacciona a tu voz, a lo que piensa y a lo que dice.
struct Orb: View {
    var phase: Voice.Phase
    var level: Double
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// Puntos repartidos parejo en una esfera (espiral de Fibonacci).
    private static let points: [SIMD3<Double>] = {
        let n = 760, golden = Double.pi * (3 - 5.0.squareRoot())
        return (0..<n).map { i in
            let y = 1 - 2 * (Double(i) + 0.5) / Double(n), r = (1 - y * y).squareRoot(), a = golden * Double(i)
            return SIMD3(cos(a) * r, y, sin(a) * r)
        }
    }()
    private static let buckets = 7

    private var color: Color { phase == .thinking ? Theme.violet : Theme.accent }

    var body: some View {
        TimelineView(.animation(minimumInterval: 1 / 60, paused: reduceMotion)) { tl in
            let t = tl.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: 10_000)
            Canvas { ctx, size in draw(&ctx, size, t) }
        }
        .accessibilityHidden(true)
    }

    private func energy(_ t: Double) -> Double {
        switch phase {
        case .idle, .waiting: 0.08 + 0.04 * sin(t * 1.3)
        case .listening: 0.12 + level * 0.9
        case .thinking: 0.22 + 0.10 * sin(t * 5)
        case .speaking: 0.25 + 0.22 * abs(sin(t * 7.1)) * abs(sin(t * 2.3 + 1)) + 0.15 * abs(sin(t * 11.7))
        }
    }

    private func draw(_ ctx: inout GraphicsContext, _ size: CGSize, _ t: Double) {
        let c = CGPoint(x: size.width / 2, y: size.height / 2)
        let base = min(size.width, size.height) / 2
        let e = energy(t), radius = base * (0.66 + 0.07 * e)

        // Resplandor
        let glow = base * (0.95 + 0.1 * e)
        ctx.fill(Path(ellipseIn: CGRect(x: c.x - glow, y: c.y - glow, width: glow * 2, height: glow * 2)),
                 with: .radialGradient(Gradient(colors: [color.opacity(0.20 + 0.25 * e), .clear]), center: c, startRadius: 0, endRadius: glow))

        // Anillos
        for (i, spec) in [(0.80, 0.55, 0.22), (0.87, 0.35, -0.15), (0.94, 0.22, 0.09)].enumerated() {
            let (r, opacity, speed) = spec
            let spin = Angle(radians: t * speed * (phase == .thinking ? 6 : 1))
            var p = Path()
            p.addArc(center: c, radius: base * r, startAngle: spin, endAngle: spin + .degrees(150 + Double(i) * 55), clockwise: false)
            p.move(to: CGPoint(x: c.x + base * r * cos(spin.radians + 3.6 + Double(i)), y: c.y + base * r * sin(spin.radians + 3.6 + Double(i))))
            p.addArc(center: c, radius: base * r, startAngle: spin + .radians(3.6 + Double(i)), endAngle: spin + .radians(5.4 + Double(i) * 0.3), clockwise: false)
            ctx.stroke(p, with: .color(color.opacity(opacity)), style: StrokeStyle(lineWidth: 1.2, lineCap: .round))
        }

        // Puntos, agrupados por profundidad para dibujar pocos trazos.
        let ay = t * 0.35, ax = 0.35 + 0.12 * sin(t * 0.4)
        let (sy, cy, sx, cx) = (sin(ay), cos(ay), sin(ax), cos(ax))
        var paths = [Path](repeating: Path(), count: Self.buckets)
        for p in Self.points {
            let wave = 1 + e * 0.16 * sin(p.y * 6 + t * 5) * cos(p.x * 5 - t * 3)
            let x1 = p.x * cy + p.z * sy, z1 = p.z * cy - p.x * sy
            let y2 = p.y * cx - z1 * sx, z2 = z1 * cx + p.y * sx
            let depth = (z2 + 1) / 2
            let s = base * (0.006 + 0.012 * depth) * (1 + e * 0.5)
            let pt = CGPoint(x: c.x + x1 * radius * wave, y: c.y + y2 * radius * wave)
            let b = min(Self.buckets - 1, Int(depth * Double(Self.buckets)))
            paths[b].addEllipse(in: CGRect(x: pt.x - s, y: pt.y - s, width: s * 2, height: s * 2))
        }
        for (i, p) in paths.enumerated() {
            let d = Double(i + 1) / Double(Self.buckets)
            ctx.fill(p, with: .color(color.opacity(0.10 + 0.88 * d * d)))
        }
    }
}
