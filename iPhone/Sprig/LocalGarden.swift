import Foundation

enum GardenError: LocalizedError {
    case invalidDocument, newerDocument, invalidExport

    var errorDescription: String? {
        switch self {
        case .invalidDocument: return "Sprig couldn’t read this garden."
        case .newerDocument: return "A newer copy of your garden is available. Reopen Sprig and try again."
        case .invalidExport: return "This file couldn’t be exported."
        }
    }
}

/// A single-writer, revision-checked document in the app's private container.
actor LocalGarden {
    static let shared = LocalGarden()
    private let directory: URL

    init(directory: URL? = nil) {
        self.directory = directory ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Sprig", isDirectory: true)
    }

    private var file: URL { directory.appendingPathComponent("garden.json") }

    func read() throws -> String {
        guard FileManager.default.fileExists(atPath: file.path) else { return "" }
        return try String(contentsOf: file, encoding: .utf8)
    }

    private func revision(_ text: String) throws -> Int {
        guard let document = try JSONSerialization.jsonObject(with: Data(text.utf8)) as? [String: Any],
              document["format"] as? String == "sprig-garden",
              document["version"] as? Int == 1, document["plants"] is [Any],
              let revision = document["revision"] as? Int, revision >= 0
        else { throw GardenError.invalidDocument }
        return revision
    }

    func write(_ text: String, replacing expected: Int) throws {
        let before = try read()
        let current = before.isEmpty ? 0 : try revision(before)
        guard current == expected else { throw GardenError.newerDocument }
        guard try revision(text) == expected + 1 else { throw GardenError.invalidDocument }
        try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        #if os(iOS)
        try Data(text.utf8).write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        #else
        try Data(text.utf8).write(to: file, options: .atomic)
        #endif
    }

    static func export(_ content: String, named name: String) throws -> URL {
        guard name.hasPrefix("Sprig-"), name.count < 90,
              !name.contains("/"), !name.contains("\\"), !name.contains(".."),
              name.hasSuffix(".json") || name.hasSuffix(".ics") else { throw GardenError.invalidExport }
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let file = folder.appendingPathComponent(name)
        try Data(content.utf8).write(to: file, options: .atomic)
        return file
    }
}
