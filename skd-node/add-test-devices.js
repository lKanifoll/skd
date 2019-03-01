process.env.NODE_APP_INSTANCE = 'skd-node'

const redis = require('redis')
const config = require('config')
db = redis.createClient(config.redis_config)

db.on('error', err => {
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
  const multi = db.multi()
  const subdevices = device.subdevices
  delete device.subdevices

  multi.rpush(`devices_all`, device.uuid, err => {
    if (err) { console.error(`Error adding device ${device.uuid} to devices list: ${err}`) }
  })
  multi.set(`device_search:${device.controller}:${device.address}`, device.uuid, err => {
    if (err) { console.error(`Error writing device ${device.name} search key: ${err}`) }
  })
  multi.hmset(`device:${device.uuid}`, device, err => {
    if (err) { console.error(`Error setting device:${device.uuid}: ${err}`) }
  })
  subdevices.forEach(subdev => {
    multi.rpush(`device_subdevs_all:${device.uuid}`, subdev.address, err => {
      if (err) { console.error(`Error adding device ${device.uuid} subdevice ${subdev.address} to subdevs list: ${err}`) }
    })
    multi.hmset(`device_subdev:${device.uuid}:${subdev.address}`, subdev, err => {
      if (err) { console.error(`Error writing device ${device.uuid} subdevice data: ${err}`) }
    })
  })

  return new Promise((resolve, reject) => {
    multi.exec((err, results) => {
      if (err) {
        console.error(`Error writing device ${device.uuid} to db: ${err}`)
        reject()
        return
      }

      for (let res of results) {
        if (res instanceof redis.RedisError) { reject(); return }
      }

      resolve()
    })
  })
}

function checkAndWriteDevice(device) {
  return new Promise(resolve => {
    db.exists(`device:${device.uuid}`, (err, res) => {
      if (!err && res === 0) {
        resolve(writeDevice(device))
      } else {
        resolve(Promise.resolve())
      }
    })
  })
}

const promises = devices.map(device => {
  return checkAndWriteDevice(device)
})

Promise.all(promises).then(() => { console.log('Done'); process.exit() })
.catch(() => { console.error('Errors occured during operations!'); process.exit(1) })
