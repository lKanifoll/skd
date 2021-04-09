class CheckUtils {
  static makeAccessHandler(client, props, resolve, reject) {
    let handler = null
    const timer = setTimeout(() => {
      client.off('message', handler)
      reject(new Error(`Access event timeout expired`))
    }, 1000)

    handler = (_topic, message) => {
      const event = JSON.parse(message)

      try {
        for (const prop in props) {
          event.should.have.property(prop)
          event[prop].should.equal(props[prop])
        }
      } catch (err) {
        reject(err)
      }

      client.off('message', handler)
      clearTimeout(timer)
      resolve()
    }

    client.on('message', handler)
  }
}

module.exports = CheckUtils