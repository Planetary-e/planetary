// Host-only interoperability driver. No network, device tools or saved state.
import Foundation

@main
struct Exercise {
    static func main() {
        var client = Companion()
        var ticket: UUID?
        var wall: Int64 = 10_000_000
        var tick = ContinuousClock.now
        func send(_ line: String) {
            FileHandle.standardOutput.write(Data((line + "\n").utf8))
        }
        while let command = readLine() {
            do {
                let choice: OwnerChoice
                switch command {
                case "read": choice = .refresh
                case "hold": choice = .confirm("Stop this project. No outreach.")
                case "confirm": choice = .confirm("A tested entrance in München")
                case "add": choice = .add("Review the entrance with Zoë")
                case "toggle":
                    guard let task = client.project?.tasks.first else { throw ReviewFailure.unavailable }
                    choice = .toggle(task)
                case "lock": client.lock(); send("locked"); continue
                case "tick": tick += .seconds(60); send("elapsed"); continue
                case "rewind": wall -= 1; send("rewound"); continue
                default:
                    guard let ticket else { throw ReviewFailure.unavailable }
                    try client.receive(Data(command.utf8), ticket: ticket, at: wall, tick: tick)
                    send("accepted")
                    continue
                }
                let (issued, packet) = try client.begin(choice, at: wall, tick: tick)
                ticket = issued
                send(String(decoding: try JSONEncoder().encode(packet), as: UTF8.self))
            } catch {
                send("blocked")
            }
        }
    }
}
