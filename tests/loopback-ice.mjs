import { createSocket } from 'node:dgram'
import { once } from 'node:events'
import assert from 'node:assert/strict'

// Tiny synthetic two-port NAT for loopback only. STUN advertises the mapped
// ports. Only the two registered sockets can exchange local packets through
// their peer's mapping. The fixture never decrypts or fabricates channel data.
export async function loopbackIce(peers, id) {
  const host = '127.0.0.1'
  const cookie = 0x2112a442
  const sockets = []
  async function bind() {
    const socket = createSocket('udp4')
    sockets.push(socket)
    socket.bind(0, host)
    await once(socket, 'listening')
    return socket
  }
  const link = { delay: 0, blocked: false, loseAck: false, drops: 0, forwarded: 0,
    close() { for (const socket of sockets.splice(0)) socket.close() } }
  try {
    const stun = await bind()
    const slots = [{ socket: await bind() }, { socket: await bind() }]
    for (const slot of slots) slot.socket.on('message', (input, remote) => {
      const sender = slots.find(s => s !== slot && s.port === remote.port)
      if (!sender || !slot.port || remote.address !== host || input.length > 1500) return
      // An encrypted Resonance direct receipt is a 90-byte frame.
      if (link.blocked || (link.loseAck && input[0] === 0x80 && input.length === 90)) {
        link.drops++
        return
      }
      link.forwarded++
      const forward = () => { if (sockets.length) sender.socket.send(input, slot.port, host) }
      if (link.delay) setTimeout(forward, link.delay)
      else forward()
    })
    stun.on('message', (input, remote) => {
      if (remote.address !== host || input.length < 20 || input.readUInt16BE() !== 1 ||
        input.readUInt32BE(4) !== cookie || input.readUInt16BE(2) !== input.length - 20) return
      const slot = slots.find(s => s.port === remote.port) ?? slots.find(s => s.port === undefined)
      if (!slot) return
      slot.port = remote.port
      const response = Buffer.alloc(32)
      response.writeUInt16BE(0x101)
      response.writeUInt16BE(12, 2)
      input.copy(response, 4, 4, 20)
      response.writeUInt16BE(0x20, 20)
      response.writeUInt16BE(8, 22)
      response[25] = 1
      response.writeUInt16BE(slot.socket.address().port ^ (cookie >>> 16), 26)
      response.writeUInt32BE(0x7f000001 ^ cookie, 28)
      stun.send(response, remote.port, host)
    })
    const config = { stun: { host, port: stun.address().port } }
    const paths = await Promise.all(peers.map(p => p.manager.openDirect(id, config)))
    assert.deepEqual(paths, ['udp', 'udp'])
    assert.ok(link.forwarded > 0)
    return link
  } catch (error) { link.close(); throw error }
}

// Propagation delay for the encrypted stream, including TLS records. Chunk
// delivery is ordered. Do not charge a separate delay for each queued byte.
export async function delayedStream(port, delay) {
  const { createServer, connect } = await import('node:net')
  const host = '127.0.0.1'
  const server = createServer({ allowHalfOpen: true }, client => {
    const target = connect({ port, host, allowHalfOpen: true })
    for (const [from, to] of [[client, target], [target, client]]) {
      from.setNoDelay()
      from.on('data', data => setTimeout(() => {
        if (!to.destroyed && to.writable) to.write(data)
      }, delay))
      from.on('end', () => setTimeout(() => to.end(), delay))
      from.on('error', () => to.destroy())
    }
  })
  server.listen(0, host)
  await once(server, 'listening')
  return { port: server.address().port, close: () => server.close() }
}
