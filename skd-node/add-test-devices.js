process.env.NODE_APP_INSTANCE = 'skd-node'

const redis = require('redis')
const config = require('config')
const fs = require('fs')
const path = require('path')

replica = redis.createClient(config.redis_replica)

replica.on('error', err => {
  console.error(`Redis error: ${err}`)
})

const devices = [
  {
    uuid: '95bf21ac-4189-43ed-840a-11bd2251f0ac',
    controller: config.serial,
    address: '0x42',
    name: 'RVI weigand adapter 1',
    subdevices: [
      {
        address: '0x1',
        type: 'reader',
        name: 'reader 0x1',
        access_point: ''
      }, {
        address: '0x2',
        type: 'reader',
        name: 'reader 0x2',
        access_point: ''
      }, {
        address: '0x3',
        type: 'lock',
        name: 'lock 0x3',
        access_point: ''
      }
    ]
  }, {
    uuid: '2cab67f9-0fea-4b40-9a12-97a93f39dfd7',
    controller: config.serial,
    address: '0x44',
    name: 'RVI weigand adapter 2',
    subdevices: [
      {
        address: '0x1',
        type: 'reader',
        name: 'reader 0x1',
        access_point: ''
      }, {
        address: '0x2',
        type: 'reader',
        name: 'reader 0x2',
        access_point: ''
      }, {
        address: '0x3',
        type: 'lock',
        name: 'lock 0x3',
        access_point: ''
      }
    ]
  }
]

function writeDevice(device) {
  return new Promise((resolve, reject) => {
    const script = fs.readFileSync(path.join(__dirname, '/lua/device/create.lua'), 'utf-8')
    replica.eval(script, 2, device.uuid, config.serial, JSON.stringify(device), (err, res) => {
        if (err) { reject(new Error(`Error creating device ${device.uuid}: ${err}`)); return }
        if (res) {
          resolve()
        } else {
          reject(new Error(`Device ${device.uuid} already exists`))
        }
      })
  })
}

const promises = devices.map(device => {
  return writeDevice(device)
})

Promise.all(promises).then(() => { console.log('Done'); process.exit() })
.catch((err) => { console.error(`Errors occured during operations: ${err.message}`); process.exit(1) })
