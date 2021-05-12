const config = require('config')

const REQUEST_TOPIC = `/${config.serial}/events/access`
const RESPONSE_TOPIC = `/${config.serial}/commands/access`
// const HARDWARE_TOPIC = `/${config.serial}/commands/hardware`

function checkProps(props, event) {
  for (const prop in props) {
    event.should.have.property(prop)
    event[prop].should.equal(props[prop])
  }
}

class CheckUtils {
  static makeAccessHandler(client, resolve, reject, props) {
    let handler = null
    let checksLeft = 2

    const timer = setTimeout(() => {
      client.off('message', handler)
      reject(new Error(`Access event timeout expired`))
    }, 1000)

    handler = (topic, message) => {
      const event = JSON.parse(message)

      // Skip EXECUTED
      if (event.type === 'EXECUTED') { return }

      switch(topic) {
        case REQUEST_TOPIC:
          try {
            const rprops = { ...props }
            rprops.type = 'REQUEST'
            delete rprops.reason// = 'ACCESS REQUEST'
            checkProps(rprops, event)
            --checksLeft
          } catch (err) {
            reject(err)
          }
        break
        case RESPONSE_TOPIC:
          try {
            checkProps(props, event)
            --checksLeft
          } catch (err) {
            reject(err)
          }
        break
      }

      if (!checksLeft) {
        client.off('message', handler)
        clearTimeout(timer)
        resolve()
      }
    }

    client.on('message', handler)
  }
}

module.exports = CheckUtils