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
    address: '0x112233',
    type: 'reader',
    name: 'reader 0x112233',
    access_point: ''
  },

  {
    uuid: '6942ff92-25d9-43e9-ac51-3cb2f17a6159',
    controller: config.serial,
    address: '0x223344',
    type: 'reader',
    name: 'reader 0x223344',
    access_point: ''
  },

  {
    uuid: '73655dd1-6966-465f-af61-b53d6cc41c91',
    controller: config.serial,
    address: '0x334455',
    type: 'lock',
    name: 'lock 0x334455',
    access_point: ''
  },

  {
    uuid: 'ade5bef2-b51f-47df-8387-8f628c78dde2',
    controller: config.serial,
    address: '0x332211',
    type: 'reader',
    name: 'reader 0x332211',
    access_point: ''
  },

  {
    uuid: '2cab67f9-0fea-4b40-9a12-97a93f39dfd7',
    controller: config.serial,
    address: '0x443322',
    type: 'reader',
    name: 'reader 0x443322',
    access_point: ''
  },

  {
    uuid: 'fbbf7294-30ed-49a4-9dc6-11a39c8f92fa',
    controller: config.serial,
    address: '0x556677',
    type: 'lock',
    name: 'lock 0x556677',
    access_point: ''
  },
]

devices.forEach(device => {
  db.exists(`device:${device.uuid}`, (err, res) => {
    if (!err && res === 0) {
      db.hmset(`device:${device.uuid}`, device, err => {
        if (err) {
          console.error(`Error setting device:${device.uuid}: ${err}`)
        } else {
          console.log('Success!')
        }
      })
    }
  })
})
