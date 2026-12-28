// Compatibility check only. No app entry point, keychain write, phone
// enrollment, remote destination or access to a Planetary installation.
import Foundation
import Network
import Security
import CryptoKit

struct TestPair: Decodable {
    let port: UInt16
    let identity: Data
    let client: String
    let server: String
    let peerSigningKey: Data
}

private func fingerprint(_ certificate: SecCertificate) -> String {
    SHA256.hash(data: SecCertificateCopyData(certificate) as Data)
        .map { String(format: "%02X", $0) }.joined(separator: ":")
}

private func connect(_ pair: TestPair) throws -> NWConnection {
    var contents: CFArray?
    let options = [kSecImportExportPassphrase as String: "fixture", kSecImportToMemoryOnly as String: true] as CFDictionary
    guard SecPKCS12Import(pair.identity as CFData, options, &contents) == errSecSuccess,
          let items = contents as? [[String:Any]], items.count == 1,
          let item = items.first?[kSecImportItemIdentity as String], CFGetTypeID(item as CFTypeRef) == SecIdentityGetTypeID(),
          let identity = sec_identity_create(item as! SecIdentity) else { throw ReviewFailure.unavailable }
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
    return NWConnection(host: "127.0.0.1", port: port, using: NWParameters(tls: tls))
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

private func prove(_ connection: NWConnection, _ pair: TestPair, _ key: MLDSA65.PrivateKey) async throws {
    let label = "EXPORTER-Channel-Binding"
    guard let tls = connection.metadata(definition: NWProtocolTLS.definition) as? NWProtocolTLS.Metadata,
          let bytes = sec_protocol_metadata_create_secret(tls.securityProtocolMetadata, label.utf8.count, label, 32),
          let binding = (bytes as AnyObject) as? Data, binding.count == 32 else { throw ReviewFailure.unavailable }
    // Exactly src/channel-proof.ts, including role and both pinned certificates.
    func challenge(_ role: String) -> Data {
        let text = "Planetary/peer-identity/ml-dsa-65/v1\0\(role)\0\(pair.client)\0\(pair.server)\0"
        return Data(SHA256.hash(data: Data(text.utf8) + binding))
    }
    let proof = try key.publicKey.rawRepresentation + key.signature(for: challenge("organizer"))
    let data = try await post(connection, proof: true, body: proof)
    guard data.prefix(1952) == pair.peerSigningKey,
          let peer = try? MLDSA65.PublicKey(rawRepresentation: pair.peerSigningKey),
          peer.isValidSignature(data.suffix(3309), for: challenge("adviser")) else { throw ReviewFailure.unavailable }
}

// Only linked into the isolated --agent simulator. The key is ephemeral.
// This bootstrap assumes a trusted test runner with access to this container.
actor NativeTrial {
    static let shared = NativeTrial()
    private var key: MLDSA65.PrivateKey?
    private var pair: TestPair?
    private let folder = URL(filePath: NSHomeDirectory()).appending(path: "tmp")

    func offer() throws {
        if key != nil { return }
        let signer = try MLDSA65.PrivateKey()
        try signer.publicKey.rawRepresentation.write(to: folder.appending(path: "agent-public"), options: .atomic)
        key = signer
    }

    func request(_ body: Data) async throws -> Data {
        guard let key, body.count <= 2048 else { throw ReviewFailure.unavailable }
        if pair == nil {
            let file = folder.appending(path: "agent-pair")
            let data = try Data(contentsOf: file)
            try FileManager.default.removeItem(at: file)
            pair = try JSONDecoder().decode(TestPair.self, from: data)
        }
        guard let pair else { throw ReviewFailure.unavailable }
        let connection = try connect(pair)
        defer { connection.cancel() }
        DispatchQueue.global().asyncAfter(deadline: .now()+8) { connection.cancel() }
        return try await withTaskCancellationHandler {
            try await start(connection)
            try await prove(connection, pair, key)
            return try await post(connection, proof: false, body: body)
        } onCancel: { connection.cancel() }
    }
}
