import Foundation
import UserNotifications

struct PlantReminder: Equatable {
    let id: String
    let name: String
    let day: String

    init?(_ item: [String: String]) {
        guard let id = item["id"], !id.isEmpty, id.count <= 80,
              id.allSatisfy({ $0.isLetter || $0.isNumber || $0 == "-" }),
              let name = item["name"], !name.isEmpty,
              let day = item["date"], day.count == 10
        else { return nil }
        self.id = id
        self.name = String(name.prefix(60))
        self.day = day
    }

    func components(hour: Int, now: Date = Date(), timeZone: TimeZone = .current) -> DateComponents? {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3, (0...23).contains(hour) else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let fields = DateComponents(year: parts[0], month: parts[1], day: parts[2], hour: hour, minute: 0)
        guard fields.isValidDate(in: calendar), let fire = calendar.date(from: fields), fire > now else { return nil }
        return fields
    }
}

@MainActor
final class CheckIns {
    static let shared = CheckIns()
    private var latest = 0

    func replace(enabled: Bool, ask: Bool, hour: Int, items: [[String: String]]) async throws -> Bool {
        latest += 1
        let revision = latest
        let center = UNUserNotificationCenter.current()
        if !enabled {
            center.removeAllPendingNotificationRequests()
            return true
        }
        let status = await center.notificationSettings().authorizationStatus
        var allowed = status == .authorized || status == .provisional
        if status == .notDetermined && ask {
            allowed = try await center.requestAuthorization(options: [.alert, .sound])
        }
        guard allowed else { return false }
        guard revision == latest else { return true }
        let due = items.compactMap(PlantReminder.init).sorted { $0.day < $1.day }
        let dates = due.compactMap { item -> (PlantReminder, DateComponents)? in
            guard let parts = item.components(hour: hour) else { return nil }
            return (item, parts)
        }
        center.removeAllPendingNotificationRequests()
        for (item, parts) in dates.prefix(60) {
            guard revision == latest else { return true }
            let body = UNMutableNotificationContent()
            body.title = "Check " + item.name
            body.body = "How do the leaves look? Feel the potting mix and log any changes."
            body.sound = .default
            body.userInfo = ["plant": item.id]
            body.threadIdentifier = "sprig.checkins"
            let trigger = UNCalendarNotificationTrigger(dateMatching: parts, repeats: false)
            let request = UNNotificationRequest(identifier: "sprig." + item.id, content: body, trigger: trigger)
            try await center.add(request)
        }
        return true
    }
}
