import CryptoKit
import Foundation
import LocalAuthentication
import Security

private let limit = 32 * 1024
private let version = 1
private let publicKeyBytes = 1952
private let encapsulationBytes = 1088
private let signatureBytes = 3309
private let domain = Data("earth.planetary/enclave/tls-wrap/v\(version)\u{0}".utf8)
private let memoryDomain = Data("earth.planetary/enclave/memory-wrap/v\(version)\u{0}".utf8)

private enum Failure: Error {
    case rejected
}

private struct SealedIdentity: Codable {
    let version: Int
    let signingHandle: Data
    let wrappingHandle: Data
    let encapsulated: Data
    let wrappedTLS: Data

    func signingKey(context: LAContext) throws -> SecureEnclave.MLDSA65.PrivateKey {
        try SecureEnclave.MLDSA65.PrivateKey(dataRepresentation: signingHandle, authenticationContext: context)
    }
}

// A notebook has a dedicated device key, independent of all peer identities.
private struct SealedMemory: Codable {
    let version: Int
    let wrappingHandle: Data
    let encapsulated: Data
    let wrappedKey: Data
}

private func memoryWrapper(_ secret: SymmetricKey) -> SymmetricKey {
    HKDF<SHA256>.deriveKey(inputKeyMaterial: secret, info: memoryDomain, outputByteCount: 32)
}

private func sealMemory(_ key: Data, binding: Data, context: LAContext) throws -> [String: Data] {
    guard key.count == 32, binding.count == 32,
          let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly, [], nil)
    else { throw Failure.rejected }
    let wrapper = try SecureEnclave.MLKEM768.PrivateKey(accessControl: access, authenticationContext: context)
    let result = try wrapper.publicKey.encapsulate()
    let box = try AES.GCM.seal(key, using: memoryWrapper(result.sharedSecret), authenticating: memoryDomain + binding)
    guard result.encapsulated.count == encapsulationBytes, let wrappedKey = box.combined else { throw Failure.rejected }
    let record = SealedMemory(version: version, wrappingHandle: wrapper.dataRepresentation,
                              encapsulated: result.encapsulated, wrappedKey: wrappedKey)
    return ["sealed": try JSONEncoder().encode(record)]
}

private func openMemory(_ data: Data, binding: Data, context: LAContext) throws -> [String: Data] {
    let record = try JSONDecoder().decode(SealedMemory.self, from: data)
    guard binding.count == 32, record.version == version, !record.wrappingHandle.isEmpty,
          record.encapsulated.count == encapsulationBytes, record.wrappedKey.count == 60 else { throw Failure.rejected }
    let wrapper = try SecureEnclave.MLKEM768.PrivateKey(dataRepresentation: record.wrappingHandle,
                                                        authenticationContext: context)
    let secret = try wrapper.decapsulate(record.encapsulated)
    let box = try AES.GCM.SealedBox(combined: record.wrappedKey)
    let key = try AES.GCM.open(box, using: memoryWrapper(secret), authenticating: memoryDomain + binding)
    return ["key": key]
}

private func readRequest() throws -> [String: String] {
    let input = FileHandle.standardInput
    var bytes = Data()
    while let chunk = try input.read(upToCount: min(4096, limit + 1 - bytes.count)), !chunk.isEmpty {
        bytes.append(chunk)
        guard bytes.count <= limit else { throw Failure.rejected }
    }
    guard let request = try JSONSerialization.jsonObject(with: bytes) as? [String: String] else {
        throw Failure.rejected
    }
    return request
}

private func decode(_ encoded: String?) throws -> Data {
    guard let encoded, let bytes = Data(base64Encoded: encoded),
          !bytes.isEmpty, bytes.base64EncodedString() == encoded else { throw Failure.rejected }
    return bytes
}

private func validateTLS(_ bytes: Data) throws {
    guard let pem = String(data: bytes, encoding: .utf8) else { throw Failure.rejected }
    let lines = pem.split(whereSeparator: \.isNewline)
    guard lines.count >= 3, lines.first == "-----BEGIN PRIVATE KEY-----",
          lines.last == "-----END PRIVATE KEY-----" else { throw Failure.rejected }
    let der = try decode(lines.dropFirst().dropLast().joined())
    guard der.first == 0x30 else { throw Failure.rejected }
}

private func wrappingKey(_ secret: SymmetricKey) -> SymmetricKey {
    HKDF<SHA256>.deriveKey(inputKeyMaterial: secret, info: domain, outputByteCount: 32)
}

private func create(_ tls: Data, context: LAContext) throws -> [String: Data] {
    try validateTLS(tls)
    guard let access = SecAccessControlCreateWithFlags(nil, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly, [], nil) else {
        throw Failure.rejected
    }
    let signer = try SecureEnclave.MLDSA65.PrivateKey(accessControl: access, authenticationContext: context)
    let wrapper = try SecureEnclave.MLKEM768.PrivateKey(accessControl: access, authenticationContext: context)
    let publicKey = signer.publicKey.rawRepresentation
    let encapsulation = try wrapper.publicKey.encapsulate()
    guard publicKey.count == publicKeyBytes, encapsulation.encapsulated.count == encapsulationBytes else {
        throw Failure.rejected
    }
    let box = try AES.GCM.seal(tls, using: wrappingKey(encapsulation.sharedSecret), authenticating: domain + publicKey)
    guard let wrappedTLS = box.combined else { throw Failure.rejected }
    let sealed = SealedIdentity(version: version, signingHandle: signer.dataRepresentation,
                               wrappingHandle: wrapper.dataRepresentation, encapsulated: encapsulation.encapsulated,
                               wrappedTLS: wrappedTLS)
    return ["publicKey": publicKey, "sealed": try JSONEncoder().encode(sealed)]
}

private func readIdentity(_ encoded: String?) throws -> SealedIdentity {
    let sealed = try JSONDecoder().decode(SealedIdentity.self, from: decode(encoded))
    guard sealed.version == version, !sealed.signingHandle.isEmpty, !sealed.wrappingHandle.isEmpty,
          sealed.encapsulated.count == encapsulationBytes, sealed.wrappedTLS.count > 28 else { throw Failure.rejected }
    return sealed
}

private func run() throws -> [String: Data] {
    guard CommandLine.arguments.count == 1, SecureEnclave.isAvailable else { throw Failure.rejected }
    let request = try readRequest()
    let keys = Set(request.keys)
    let context = LAContext()
    context.interactionNotAllowed = true
    defer { context.invalidate() }

    switch request["op"] {
    case "memory-seal" where keys == ["op", "key", "binding"]:
        return try sealMemory(decode(request["key"]), binding: decode(request["binding"]), context: context)

    case "memory-open" where keys == ["op", "sealed", "binding"]:
        return try openMemory(decode(request["sealed"]), binding: decode(request["binding"]), context: context)

    case "create" where keys == ["op", "tls"]:
        return try create(decode(request["tls"]), context: context)

    case "open" where keys == ["op", "sealed"]:
        let sealed = try readIdentity(request["sealed"])
        let signer = try sealed.signingKey(context: context)
        let publicKey = signer.publicKey.rawRepresentation
        guard publicKey.count == publicKeyBytes else { throw Failure.rejected }
        let wrapper = try SecureEnclave.MLKEM768.PrivateKey(dataRepresentation: sealed.wrappingHandle,
                                                            authenticationContext: context)
        let secret = try wrapper.decapsulate(sealed.encapsulated)
        let box = try AES.GCM.SealedBox(combined: sealed.wrappedTLS)
        let tls = try AES.GCM.open(box, using: wrappingKey(secret), authenticating: domain + publicKey)
        try validateTLS(tls)
        return ["tls": tls, "publicKey": publicKey]

    case "sign" where keys == ["op", "sealed", "message"]:
        let message = try decode(request["message"])
        guard message.count == 32 else { throw Failure.rejected }
        let sealed = try readIdentity(request["sealed"])
        let signer = try sealed.signingKey(context: context)
        let signature = try signer.signature(for: message)
        guard signature.count == signatureBytes else { throw Failure.rejected }
        return ["signature": signature]

    default:
        throw Failure.rejected
    }
}

var output = Data(#"{"error":"Secure Enclave operation failed."}"#.utf8)
var status: Int32 = 1
do {
    let response = try JSONEncoder().encode(run())
    guard response.count < limit else { throw Failure.rejected }
    output = response
    status = 0
} catch {
    // Framework errors can contain details about the operation or the key state.
}
output.append(0x0a)
do {
    try FileHandle.standardOutput.write(contentsOf: output)
} catch {
    exit(1)
}
exit(status)
