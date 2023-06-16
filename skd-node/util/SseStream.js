const Stream = require('stream')

function dataString(data) {
  if (typeof data === 'object') return dataString(JSON.stringify(data))
  return data.split(/\r\n|\r|\n/).map(line => `data: ${line}\n`).join('')
}

function createChunkedData(data) {
  const dataSize = Buffer.byteLength(data, 'utf-8')
  return `${dataSize.toString(16)}\r\n${data}\r\n`
}

class SseStream extends Stream.Transform {
  constructor(req) {
    super({ objectMode: true })
    if (req) {
      req.socket.setKeepAlive(true)
      req.socket.setNoDelay(true)
      req.socket.setTimeout(0)
    }
  }

  pipe(destination, options) {
    if (typeof destination.writeHead === 'function') {
      destination.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Transfer-Encoding': 'chunked',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      })
      destination.flushHeaders()
    }

    destination.write(createChunkedData(':ok\n\n'))
    return super.pipe(destination, options)
  }

  _transform(message, _, callback) {
    let data = ''
    if (message.comment) data += `: ${message.comment}\n`
    if (message.event) data += `event: ${message.event}\n`
    if (message.id) data += `id: ${message.id}\n`
    if (message.retry) data += `retry: ${message.retry}\n`
    if (message.data) data += dataString(message.data)
    data += '\n'

    this.push(createChunkedData(data))
    callback()
  }
}

module.exports = SseStream
