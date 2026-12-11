import Foundation
@main struct NativeTests {
    static func main() async throws {
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: dir) }
        let store = LocalGarden(directory: dir)
        let fresh = try await store.read()
        precondition(fresh.isEmpty)
        let data = #"{"format":"sprig-garden","version":1,"revision":1,"plants":[{"name":"Pilea 🌱"}]}"#
        try await store.write(data, replacing: 0)
        let restored = try await LocalGarden(directory: dir).read()
        precondition(restored == data)
        do {
            try await store.write(data, replacing: 0)
            fatalError("Overwrote a stale version")
        } catch GardenError.newerDocument {}
        do {
            try await store.write("{}", replacing: 1)
            fatalError("Stored a malformed garden")
        } catch GardenError.invalidDocument {}
        let stillIntact = try await store.read()
        precondition(stillIntact == data)
        let file = try LocalGarden.export(data, named: "Sprig-2026-12-07.json")
        let text = try String(contentsOf: file,encoding:.utf8)
        precondition(text == data)
        try FileManager.default.removeItem(at: file.deletingLastPathComponent())
        do {
            _ = try LocalGarden.export(data, named: "Sprig-../../dest.json")
            fatalError("Unsafe export")
        } catch GardenError.invalidExport {}
        let timeZone = TimeZone(identifier:"America/New_York")!
        let earlier = Date(timeIntervalSince1970:0)
        let a = PlantReminder(["id":"abc-123","name":"Kitchen fern","date":"2028-02-29"])!
        let d = a.components(hour:10, now:earlier, timeZone:timeZone)!
        precondition(d.day == 29 && d.month == 2 && d.year == 2028 && d.hour == 10)
        precondition(a.components(hour:24,now:earlier,timeZone:timeZone)==nil)
        precondition(a.components(hour:10,now:Date.distantFuture,timeZone:timeZone)==nil)
        precondition(PlantReminder(["id":"bad/?","name":"Pothos","date":"2028-02-29"])==nil)
        let invalid = PlantReminder(["id":"abc","name":"Kitchen fern","date":"2026-02-29"])!
        precondition(invalid.components(hour:10, now:earlier,timeZone:timeZone)==nil)
        print("PASS native storage, stale writes, export validation and reminder dates")
    }
}
