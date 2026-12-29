import SwiftUI
import CoreLocation

@MainActor
final class CameraConditions: ObservableObject {
    @Published var subject: Subject = .retrato
    @Published var place: Place = .exterior
    @Published var momentOverride: Moment?
    @Published var lightOverride: Light?
    @Published var weatherOverride: Weather?

    @Published var autoMoment: Moment = .tarde
    @Published var autoWeather: Weather = .despejado
    @Published var weatherNow: WeatherNow?
    @Published var goldenText: String?
    @Published var locationLabel = "Detectando…"
    @Published var loading = false

    private let locator = LocationProvider()
    // Si no hay permiso de ubicación se usa una ubicación aproximada (Guadalajara)
    private let fallback = CLLocationCoordinate2D(latitude: 20.67, longitude: -103.35)

    var moment: Moment { momentOverride ?? autoMoment }
    var weather: Weather { weatherOverride ?? autoWeather }
    var light: Light { lightOverride ?? inferLight(moment: moment, weather: weather, place: place) }

    var advice: Advice {
        CameraAdvisor.advice(subject: subject, place: place, moment: moment, light: light, weather: weather)
    }

    func refresh() async {
        loading = true
        defer { loading = false }
        let location = await locator.current()
        let coord = location?.coordinate ?? fallback
        locationLabel = location == nil ? "Ubicación aproximada (sin permiso de ubicación)" : "Tu ubicación actual"

        let now = Date()
        let elevation = Sun.elevation(at: now, lat: coord.latitude, lon: coord.longitude)
        let rising = Sun.isRising(at: now, lat: coord.latitude, lon: coord.longitude)
        autoMoment = Moment.from(elevation: elevation, rising: rising)
        goldenText = nil
        if autoMoment == .tarde,
           let m = Sun.minutes(until: 8, from: now, lat: coord.latitude, lon: coord.longitude), m <= 180 {
            goldenText = "La hora dorada empieza en ~\(m) min: luz cálida y suave, la mejor para fotos."
        } else if autoMoment == .atardecer,
                  let m = Sun.minutes(until: 0, from: now, lat: coord.latitude, lon: coord.longitude) {
            goldenText = "¡Es hora dorada! Quedan ~\(m) min antes de que se ponga el sol."
        } else if autoMoment == .horaAzul && !rising {
            goldenText = "Hora azul: unos minutos de cielo azul intenso con luces encendidas."
        }

        if let w = await WeatherService.fetch(lat: coord.latitude, lon: coord.longitude) {
            weatherNow = w
            autoWeather = Weather.from(w)
        }
    }
}

struct CameraTipsView: View {
    @StateObject private var conditions = CameraConditions()

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    nowCard
                    pickers
                    adviceSection(conditions.advice)
                }
                .padding()
            }
            .background(Theme.bg)
            .navigationTitle("Cámara 14 Pro Max")
            .task { await conditions.refresh() }
            .refreshable { await conditions.refresh() }
        }
    }

    // MARK: Condiciones actuales

    private var nowCard: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("Ahora mismo").font(.headline)
                Spacer()
                if conditions.loading {
                    ProgressView()
                } else {
                    Button { Task { await conditions.refresh() } } label: {
                        Image(systemName: "arrow.clockwise")
                    }
                }
            }
            HStack(spacing: 14) {
                Label(conditions.autoMoment.title, systemImage: conditions.autoMoment.icon)
                if let w = conditions.weatherNow {
                    Label("\(conditions.autoWeather.title) \(Int(w.temperature.rounded()))°", systemImage: conditions.autoWeather.icon)
                }
            }
            .font(.subheadline.weight(.semibold))
            if let text = conditions.goldenText {
                Text(text)
                    .font(.caption)
                    .foregroundStyle(Theme.accent)
            }
            Text(conditions.locationLabel).font(.caption2).foregroundStyle(Theme.muted)
        }
        .card()
    }

    // MARK: Selección

    private var pickers: some View {
        VStack(alignment: .leading, spacing: 12) {
            pickerRow("¿Qué vas a fotografiar?", Subject.allCases, selected: conditions.subject,
                      title: \.title, icon: \.icon) { conditions.subject = $0 }
            pickerRow("¿Dónde?", Place.allCases, selected: conditions.place,
                      title: \.title, icon: \.icon) { conditions.place = $0 }
            optionalRow("Momento del día", Moment.allCases, override: conditions.momentOverride,
                        auto: conditions.autoMoment, title: \.title, icon: \.icon) { conditions.momentOverride = $0 }
            optionalRow("Luz", Light.allCases, override: conditions.lightOverride,
                        auto: inferLight(moment: conditions.moment, weather: conditions.weather, place: conditions.place),
                        title: \.title, icon: \.icon) { conditions.lightOverride = $0 }
            optionalRow("Clima", Weather.allCases, override: conditions.weatherOverride,
                        auto: conditions.autoWeather, title: \.title, icon: \.icon) { conditions.weatherOverride = $0 }
        }
    }

    private func pickerRow<T: Hashable>(_ label: String, _ options: [T], selected: T,
                                        title: KeyPath<T, String>, icon: KeyPath<T, String>,
                                        onSelect: @escaping (T) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(options, id: \.self) { option in
                        Chip(title: option[keyPath: title], icon: option[keyPath: icon],
                             selected: option == selected) { onSelect(option) }
                    }
                }
            }
        }
    }

    private func optionalRow<T: Hashable>(_ label: String, _ options: [T], override: T?, auto: T,
                                          title: KeyPath<T, String>, icon: KeyPath<T, String>,
                                          onSelect: @escaping (T?) -> Void) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.subheadline.weight(.semibold))
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    Chip(title: "Auto: \(auto[keyPath: title])", icon: "wand.and.stars",
                         selected: override == nil) { onSelect(nil) }
                    ForEach(options, id: \.self) { option in
                        Chip(title: option[keyPath: title], icon: option[keyPath: icon],
                             selected: override == option) { onSelect(option) }
                    }
                }
            }
        }
    }

    // MARK: Resultado

    @ViewBuilder
    private func adviceSection(_ advice: Advice) -> some View {
        SectionHeader(title: "Configura así tu cámara", icon: "camera")
        HStack(spacing: 10) {
            bigItem(advice.lens)
            bigItem(advice.mode)
        }
        ForEach(advice.settings) { item in
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: item.icon).foregroundStyle(Theme.accent).frame(width: 26)
                VStack(alignment: .leading, spacing: 3) {
                    HStack {
                        Text(item.title).font(.subheadline.weight(.semibold))
                        Spacer()
                        Text(item.value).font(.subheadline.weight(.bold)).foregroundStyle(Theme.green)
                            .multilineTextAlignment(.trailing)
                    }
                    Text(item.detail).font(.caption).foregroundStyle(Theme.muted)
                }
            }
            .card()
        }
        tipList("Composición", icon: "viewfinder", tips: advice.composition, color: Theme.blue)
        tipList("Evita", icon: "exclamationmark.triangle", tips: advice.avoid, color: Theme.red)
        tipList("Extra", icon: "sparkles", tips: advice.extra, color: Theme.accent)
    }

    private func bigItem(_ item: AdviceItem) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Label(item.title, systemImage: item.icon).font(.caption).foregroundStyle(Theme.muted)
            Text(item.value).font(.headline).foregroundStyle(Theme.accent)
            Text(item.detail).font(.caption).foregroundStyle(Theme.muted)
            Spacer(minLength: 0)
        }
        .card()
    }

    @ViewBuilder
    private func tipList(_ title: String, icon: String, tips: [String], color: Color) -> some View {
        if !tips.isEmpty {
            SectionHeader(title: title, icon: icon)
            VStack(alignment: .leading, spacing: 10) {
                ForEach(tips, id: \.self) { tip in
                    HStack(alignment: .top, spacing: 8) {
                        Circle().fill(color).frame(width: 7, height: 7).padding(.top, 6)
                        Text(tip).font(.subheadline)
                    }
                }
            }
            .card()
        }
    }
}
