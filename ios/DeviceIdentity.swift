import CryptoKit
import Foundation
import Network
import Security

// One pairing attempt. Keep the two signing handles in memory and give
// the Mac only the self-signed certificate and public proof material.
@available(iOS 26, macOS 26, *)
struct DeviceIdentity: Sendable {
    private enum Failure: Error { case unavailable }
    // Security imports SecKey without concurrency annotations. This
    // immutable handle is only used to construct fresh TLS identities.
    private struct TLSHandle: @unchecked Sendable { let key: SecKey }
    private let tls: TLSHandle
    #if targetEnvironment(simulator) || os(macOS)
    private let signer: MLDSA65.PrivateKey
    #else
    private let signer: SecureEnclave.MLDSA65.PrivateKey
    #endif
    let certificate: Data
    var publicKey: Data { signer.publicKey.rawRepresentation }

    init() throws {
        var attributes: [CFString: Any] = [
            kSecAttrKeyType: kSecAttrKeyTypeECSECPrimeRandom,
            kSecAttrKeySizeInBits: 256
        ]
        #if targetEnvironment(simulator) || os(macOS)
        // Isolated interoperability tests only. No fallback on a phone.
        signer = try MLDSA65.PrivateKey()
        #else
        guard SecureEnclave.isAvailable,
              let protection = SecAccessControlCreateWithFlags(nil,
                  kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .privateKeyUsage, nil)
        else { throw Failure.unavailable }
        attributes[kSecAttrTokenID] = kSecAttrTokenIDSecureEnclave
        attributes[kSecPrivateKeyAttrs] = [kSecAttrIsPermanent: false, kSecAttrAccessControl: protection] as [CFString: Any]
        signer = try SecureEnclave.MLDSA65.PrivateKey(accessControl: protection)
        #endif
        guard let key = SecKeyCreateRandomKey(attributes as CFDictionary, nil),
              let pub = SecKeyCopyPublicKey(key),
              let point = SecKeyCopyExternalRepresentation(pub, nil) as Data?,
              point.count == 65, point.first == 4, signer.publicKey.rawRepresentation.count == 1952
        else { throw Failure.unavailable }
        tls = TLSHandle(key: key)
        let body = ClientCertificate.body(point: point, proofKey: signer.publicKey.rawRepresentation)
        guard let signature = SecKeyCreateSignature(key, .ecdsaSignatureMessageX962SHA256, body as CFData, nil),
              SecKeyVerifySignature(pub, .ecdsaSignatureMessageX962SHA256, body as CFData, signature, nil)
        else { throw Failure.unavailable }
        certificate = ClientCertificate.signed(body, signature: signature as Data)
    }

    func identity() throws -> sec_identity_t {
        guard let leaf = SecCertificateCreateWithData(nil, certificate as CFData),
              let identity = SecIdentityCreate(nil, leaf, tls.key),
              let result = sec_identity_create(identity) else { throw Failure.unavailable }
        return result
    }

    func sign(_ challenge: Data) throws -> Data {
        guard challenge.count == 32 else { throw Failure.unavailable }
        let signature = try signer.signature(for: challenge)
        guard signature.count == 3309 else { throw Failure.unavailable }
        return signature
    }
}

// Encode only the fixed X.509 v3 client profile checked by src/identity.ts.
// No peer-provided DER, names, extensions or algorithms are accepted here.
private enum ClientCertificate {
    private static func field(_ tag: UInt8, _ body: Data) -> Data {
        let n = body.count
        let length: [UInt8] = n < 128 ? [UInt8(n)] : n < 256 ? [0x81, UInt8(n)] :
            [0x82, UInt8(n >> 8), UInt8(n & 255)]
        return Data([tag] + length) + body
    }
    private static func sequence(_ items: Data...) -> Data { field(0x30, items.reduce(Data(), +)) }
    private static func oid(_ bytes: UInt8...) -> Data { field(0x06, Data(bytes)) }
    private static func bits(_ content: Data) -> Data { field(0x03, Data([0]) + content) }
    private static func attribute(_ id: UInt8, _ value: String) -> Data {
        field(0x31, sequence(oid(0x55, 4, id), field(0x0c, Data(value.utf8))))
    }
    private static func ext(_ id: UInt8, _ value: Data, critical: Bool = false) -> Data {
        sequence(oid(0x55, 0x1d, id), critical ? Data([1, 1, 0xff]) : Data(), field(4, value))
    }
    private static let algorithm = sequence(oid(0x2a, 0x86, 0x48, 0xce, 0x3d, 4, 3, 2)) // ecdsa-with-SHA256

    static func body(point: Data, proofKey: Data) -> Data {
        let hash = Data(SHA256.hash(data: proofKey)).base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
            .replacingOccurrences(of: "=", with: "")
        let name = "planetary-peer.invalid"
        let subject = sequence(attribute(3, name), attribute(11, "planetary1-" + hash))
        let publicKey = sequence(oid(0x2a, 0x86, 0x48, 0xce, 0x3d, 2, 1),
                                 oid(0x2a, 0x86, 0x48, 0xce, 0x3d, 3, 1, 7))
        let extensions = sequence(
            ext(19, sequence(), critical: true), // CA false
            ext(15, field(3, Data([7, 0x80])), critical: true), // digitalSignature
            ext(37, sequence(oid(0x2b, 6, 1, 5, 5, 7, 3, 2))), // clientAuth
            ext(17, sequence(field(0x82, Data(name.utf8)))))
        let clock = DateFormatter()
        clock.locale = Locale(identifier: "en_US_POSIX")
        clock.timeZone = TimeZone(secondsFromGMT: 0)
        clock.dateFormat = "yyMMddHHmmss'Z'"
        let now = Date()
        func time(_ offset: TimeInterval) -> Data {
            field(0x17, Data(clock.string(from: now.addingTimeInterval(offset)).utf8))
        }
        let serial = Data([1]) + SHA256.hash(data: point).prefix(16)
        return sequence(field(0xa0, Data([2, 1, 2])), field(2, serial), algorithm, subject,
                        sequence(time(-120), time(3600)), subject, sequence(publicKey, bits(point)),
                        field(0xa3, extensions))
    }

    static func signed(_ body: Data, signature: Data) -> Data {
        sequence(body, algorithm, bits(signature))
    }
}
