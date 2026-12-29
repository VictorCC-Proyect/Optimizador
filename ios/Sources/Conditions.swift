import Foundation
import CoreLocation

// MARK: - Posición del sol (sin internet)

enum Sun {
    /// Elevación del sol en grados sobre el horizonte.
    static func elevation(at date: Date, lat: Double, lon: Double) -> Double {
        let rad = Double.pi / 180
        let jd = date.timeIntervalSince1970 / 86400 + 2440587.5
        let n = jd - 2451545.0
        let meanLong = (280.460 + 0.9856474 * n).truncatingRemainder(dividingBy: 360)
        let anomaly = (357.528 + 0.9856003 * n).truncatingRemainder(dividingBy: 360) * rad
        let eclLong = (meanLong + 1.915 * sin(anomaly) + 0.020 * sin(2 * anomaly)) * rad
        let obliquity = (23.439 - 0.0000004 * n) * rad
        let declination = asin(sin(obliquity) * sin(eclLong))
        let rightAscension = atan2(cos(obliquity) * sin(eclLong), cos(eclLong))
        let gmst = (18.697374558 + 24.06570982441908 * n).truncatingRemainder(dividingBy: 24)
        let hourAngle = (gmst * 15 + lon) * rad - rightAscension
        let latR = lat * rad
        let el = asin(sin(latR) * sin(declination) + cos(latR) * cos(declination) * cos(hourAngle))
        return el / rad
    }

    static func isRising(at date: Date, lat: Double, lon: Double) -> Bool {
        elevation(at: date.addingTimeInterval(600), lat: lat, lon: lon) > elevation(at: date, lat: lat, lon: lon)
    }

    /// Minutos hasta que el sol baje a cierta elevación por la tarde (nil si no ocurre en 12 h).
    static func minutes(until target: Double, from date: Date, lat: Double, lon: Double) -> Int? {
        var t = date
        let start = elevation(at: date, lat: lat, lon: lon)
        guard start > target else { return nil }
        for step in 1...144 {
            t = date.addingTimeInterval(Double(step) * 300)
            if elevation(at: t, lat: lat, lon: lon) <= target { return step * 5 }
        }
        return nil
    }
}

// MARK: - Ubicación

@MainActor
final class LocationProvider: NSObject, ObservableObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var locationCont: CheckedContinuation<CLLocation?, Never>?
    private var authCont: CheckedContinuation<Void, Never>?

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
    }

    func current() async -> CLLocation? {
        if manager.authorizationStatus == .notDetermined {
            await withCheckedContinuation { cont in
                authCont = cont
                manager.requestWhenInUseAuthorization()
            }
        }
        let status = manager.authorizationStatus
        guard status == .authorizedWhenInUse || status == .authorizedAlways else { return nil }
        if let recent = manager.location, recent.timestamp.timeIntervalSinceNow > -1800 { return recent }
        return await withCheckedContinuation { cont in
            locationCont?.resume(returning: nil)
            locationCont = cont
            manager.requestLocation()
        }
    }

    private func finish(_ location: CLLocation?) {
        locationCont?.resume(returning: location)
        locationCont = nil
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        let last = locations.last
        Task { @MainActor in self.finish(last) }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in self.finish(nil) }
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        Task { @MainActor in
            if status != .notDetermined {
                self.authCont?.resume()
                self.authCont = nil
            }
        }
    }
}

// MARK: - Clima (Open-Meteo, gratis y sin cuenta)

struct WeatherNow {
    let code: Int
    let temperature: Double
    let cloudCover: Double
    let wind: Double
    let isDay: Bool
}

enum WeatherService {
    static func fetch(lat: Double, lon: Double) async -> WeatherNow? {
        let query = "latitude=\(lat)&longitude=\(lon)&current=temperature_2m,weather_code,cloud_cover,is_day,wind_speed_10m&timezone=auto"
        guard let url = URL(string: "https://api.open-meteo.com/v1/forecast?" + query) else { return nil }
        struct Response: Decodable {
            struct Current: Decodable {
                let temperature_2m: Double
                let weather_code: Int
                let cloud_cover: Double
                let is_day: Int
                let wind_speed_10m: Double
            }
            let current: Current
        }
        do {
            let (data, _) = try await URLSession.shared.data(from: url)
            let c = try JSONDecoder().decode(Response.self, from: data).current
            return WeatherNow(code: c.weather_code, temperature: c.temperature_2m,
                              cloudCover: c.cloud_cover, wind: c.wind_speed_10m, isDay: c.is_day == 1)
        } catch {
            return nil
        }
    }
}
