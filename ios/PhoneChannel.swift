#if PHONE_CONTROLLER
import Foundation
import Network
import Security
import CryptoKit

struct MacPair: Decodable {
    let port: UInt16
    let address: String
    let expires: Int64
    let client: String
    let server: String
    let peerSigningKey: Data
}

private func fingerprint(_ certificate: SecCertificate) -> String {
    SHA256.hash(data: SecCertificateCopyData(certificate) as Data)
        .map { String(format: "%02X", $0) }.joined(separator: ":")
}

private func connect(_ pair: MacPair, _ key: DeviceIdentity) throws -> NWConnection {
    let identity = try key.identity()
    let tls = NWProtocolTLS.Options()
    let parameters = tls.securityProtocolOptions
    sec_protocol_options_set_local_identity(parameters, identity)
    sec_protocol_options_set_min_tls_protocol_version(parameters, .TLSv13)
    sec_protocol_options_set_max_tls_protocol_version(parameters, .TLSv13)
    sec_protocol_options_set_tls_resumption_enabled(parameters, false)
    sec_protocol_options_set_tls_tickets_enabled(parameters, false)
    sec_protocol_options_set_tls_server_name(parameters, "planetary-peer.invalid")
    sec_protocol_options_set_verify_block(parameters, { _, trust, finish in
        let value = sec_trust_copy_ref(trust).takeRetainedValue()
        guard SecTrustSetNetworkFetchAllowed(value, false) == errSecSuccess,
              let chain = SecTrustCopyCertificateChain(value) as? [SecCertificate],
              let leaf = chain.first, fingerprint(leaf) == pair.server,
              SecTrustSetAnchorCertificates(value, [leaf] as CFArray) == errSecSuccess,
              SecTrustSetAnchorCertificatesOnly(value, true) == errSecSuccess else { finish(false); return }
        finish(SecTrustEvaluateWithError(value, nil))
    }, .global())
    guard let port = NWEndpoint.Port(rawValue: pair.port), pair.port > 0 else { throw ReviewFailure.unavailable }
    guard let address = IPv4Address(pair.address) else { throw ReviewFailure.unavailable }
    let network = NWParameters(tls: tls)
    #if !targetEnvironment(simulator)
    network.requiredInterfaceType = .wifi
    #endif
    return NWConnection(host: .ipv4(address), port: port, using: network)
}

private func start(_ connection: NWConnection) async throws {
    let events = AsyncThrowingStream<Void, Error> { stream in
        connection.stateUpdateHandler = { state in
            switch state {
            case .ready: stream.yield(()); stream.finish()
            case .failed, .waiting, .cancelled: stream.finish(throwing: ReviewFailure.unavailable)
            default: break
            }
        }
        connection.start(queue: .global())
    }
    for try await _ in events { return }
    throw ReviewFailure.unavailable
}

// One exact, bounded request. Never follow redirects, cookies or links.
private func post(_ connection: NWConnection, proof: Bool, body: Data) async throws -> Data {
    try Task.checkCancellation()
    let path = proof ? "/identity" : "/peer"
    let type = proof ? "application/octet-stream" : "application/json"
    let header = "POST \(path) HTTP/1.1\r\nHost: planetary-peer.invalid\r\nContent-Type: \(type)\r\nContent-Length: \(body.count)\r\n\r\n"
    try await withCheckedThrowingContinuation { (reply: CheckedContinuation<Void, Error>) in
        connection.send(content: Data(header.utf8) + body, completion: .contentProcessed { error in
            if let error { reply.resume(throwing: error) } else { reply.resume() }
        })
    }
    let limit = proof ? 5261 : 16384
    var buffer = Data()
    while buffer.count < limit + 2048 {
        try Task.checkCancellation()
        let (bytes, ended): (Data, Bool) = try await withCheckedThrowingContinuation { reply in
            connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) { data, _, ended, error in
                guard error == nil, let data, !data.isEmpty else { reply.resume(throwing: ReviewFailure.unavailable); return }
                reply.resume(returning: (data, ended))
            }
        }
        buffer.append(bytes)
        if let split = buffer.range(of: Data("\r\n\r\n".utf8)) {
            let fields = String(decoding: buffer[..<split.lowerBound], as: UTF8.self).lowercased().components(separatedBy: "\r\n")
            let prefix = "content-length:"
            let lengths = fields.filter { $0.hasPrefix(prefix) }
                .map { $0.dropFirst(prefix.count).trimmingCharacters(in: .whitespaces) }
            guard split.upperBound <= 2048, fields.first == "http/1.1 200 ok",
                  fields.contains("content-type: " + type), !fields.contains(where: { $0.hasPrefix("transfer-encoding:") }),
                  lengths.count == 1, lengths[0].utf8.allSatisfy({ (48...57).contains($0) }), let size = Int(lengths[0]),
                  (1...limit).contains(size), (!proof || size == limit) else { throw ReviewFailure.unavailable }
            let response = buffer[split.upperBound...]
            if response.count == size { return Data(response) }
            if response.count > size { throw ReviewFailure.unavailable }
        }
        if ended { break }
    }
    throw ReviewFailure.unavailable
}

private func prove(_ connection: NWConnection, _ pair: MacPair, _ key: DeviceIdentity) async throws {
    let label = "EXPORTER-Channel-Binding"
    guard let tls = connection.metadata(definition: NWProtocolTLS.definition) as? NWProtocolTLS.Metadata,
          let bytes = sec_protocol_metadata_create_secret(tls.securityProtocolMetadata, label.utf8.count, label, 32),
          let binding = (bytes as AnyObject) as? Data, binding.count == 32 else { throw ReviewFailure.unavailable }
    // Exactly src/channel-proof.ts, including role and both pinned certificates.
    func challenge(_ role: String) -> Data {
        let text = "Planetary/peer-identity/ml-dsa-65/v1\0\(role)\0\(pair.client)\0\(pair.server)\0"
        return Data(SHA256.hash(data: Data(text.utf8) + binding))
    }
    let proof = try key.publicKey + key.sign(challenge("organizer"))
    let data = try await post(connection, proof: true, body: proof)
    guard data.prefix(1952) == pair.peerSigningKey,
          let peer = try? MLDSA65.PublicKey(rawRepresentation: pair.peerSigningKey),
          peer.isValidSignature(data.suffix(3309), for: challenge("adviser")) else { throw ReviewFailure.unavailable }
}

private func matchesRoute(_ value: String) -> Bool {
    #if targetEnvironment(simulator)
    return value == "127.0.0.1"
    #else
    let parts = value.split(separator: ".", omittingEmptySubsequences: false).compactMap { UInt8($0) }
    guard parts.count == 4, parts.map(String.init).joined(separator: ".") == value else { return false }
    return parts[0] == 10 || (parts[0] == 192 && parts[1] == 168) ||
        (parts[0] == 172 && (16...31).contains(parts[1]))
    #endif
}

// The offer and response contain public pins only. Each launch creates
// independent, ephemeral signing and TLS keys. Never resume from files.
@MainActor final class PhoneChannel {
    static let shared = PhoneChannel()
    private var key: DeviceIdentity?
    private var pair: MacPair?
    private var active: NWConnection?
    private var until: ContinuousClock.Instant?
    private let folder = URL(filePath: NSHomeDirectory()).appending(path: "tmp")
    private var offerPath: URL { folder.appending(path: "agent-public") }
    private var responsePath: URL { folder.appending(path: "agent-pair") }
    private var approved = false

    func close() {
        active?.cancel()
        active = nil
        pair = nil
        key = nil
        approved = false
        until = nil
        try? FileManager.default.removeItem(at: offerPath)
        try? FileManager.default.removeItem(at: responsePath)
    }

    func offer() throws -> String {
        close()
        let signer = try DeviceIdentity()
        try signer.certificate.write(to: offerPath, options: [.atomic, .completeFileProtection])
        key = signer
        until = .now.advanced(by: .seconds(300))
        return SHA256.hash(data: signer.certificate).prefix(8).map { String(format: "%02X", $0) }.joined()
    }

    func review() throws -> String {
        guard let key, let until, ContinuousClock.now < until else { throw ReviewFailure.unavailable }
        let file = try FileHandle(forReadingFrom: responsePath)
        defer { try? file.close() }
        guard let data = try file.read(upToCount: 4097), data.count <= 4096,
              let certificate = SecCertificateCreateWithData(nil, key.certificate as CFData) else { throw ReviewFailure.unavailable }
        let candidate = try JSONDecoder().decode(MacPair.self, from: data)
        let now = milliseconds()
        guard candidate.expires > now else { throw ReviewFailure.unavailable }
        let remaining = candidate.expires - now
        guard matchesRoute(candidate.address), candidate.client == fingerprint(certificate),
              candidate.peerSigningKey.count == 1952, candidate.port >= 1024,
              (1...300000).contains(remaining), candidate.server.count == 95,
              candidate.server.allSatisfy({ $0.isHexDigit || $0 == ":" }) else { throw ReviewFailure.unavailable }
        self.until = min(until, ContinuousClock.now.advanced(by: .milliseconds(remaining)))
        pair = candidate
        try? FileManager.default.removeItem(at: responsePath)
        return String(candidate.server.filter { $0 != ":" }.prefix(16))
    }

    func confirm() { approved = pair != nil }

    var valid: Bool {
        guard approved, let until, let pair else { return false }
        return ContinuousClock.now < until && milliseconds() < pair.expires
    }

    func request(_ body: Data) async throws -> Data {
        guard let key, let pair, valid, active == nil, body.count <= 2048 else { throw ReviewFailure.unavailable }
        let connection = try connect(pair, key)
        active = connection
        defer {
            connection.cancel()
            if active === connection { active = nil }
        }
        DispatchQueue.global().asyncAfter(deadline: .now()+8) { connection.cancel() }
        return try await withTaskCancellationHandler {
            try await start(connection)
            try await prove(connection, pair, key)
            guard active === connection, valid else { throw ReviewFailure.unavailable }
            let answer = try await post(connection, proof: false, body: body)
            guard active === connection, valid else { throw ReviewFailure.unavailable }
            return answer
        } onCancel: { connection.cancel() }
    }
}
#endif
