// Compile with ios/DeviceIdentity.swift on macOS 26+. This test creates
// temporary software keys. Its JSON output contains only public material.
import CryptoKit
import Foundation
import Security

@main struct PhoneIdentityCheck {
    static func main() throws {
        let client = try DeviceIdentity()
        let other = try DeviceIdentity()
        precondition(client.publicKey != other.publicKey && client.certificate != other.certificate)
        _ = try client.identity()
        guard let leaf = SecCertificateCreateWithData(nil, client.certificate as CFData),
              SecCertificateCopyKey(leaf) != nil else { fatalError("Missing TLS public key") }
        let message = Data(SHA256.hash(data: Data("Synthetic phone proof".utf8)))
        let signature = try client.sign(message)
        let pub = try MLDSA65.PublicKey(rawRepresentation: client.publicKey)
        let wrong = try MLDSA65.PublicKey(rawRepresentation: other.publicKey)
        precondition(pub.isValidSignature(signature, for: message))
        precondition(!wrong.isValidSignature(signature, for: message))
        precondition(!pub.isValidSignature(signature, for: Data(repeating: 0, count: 32)))
        for size in [0, 31, 33] {
            do { _ = try client.sign(Data(count: size)); fatalError("Invalid challenge accepted") } catch { }
        }
        let proof = ["certificate": client.certificate, "publicKey": client.publicKey,
                     "message": message, "signature": signature]
        FileHandle.standardOutput.write(try JSONEncoder().encode(proof))
    }
}
