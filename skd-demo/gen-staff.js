process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = 0
process.env.NODE_APP_INSTANCE = 'skd-demo'

const path = require('path')
const fs = require('fs')
// const config = require('config')
const request = require('request')
const DemoGenerator = require(path.join(__dirname, './src/demo-generator'))

const count = 100000
// const host = config.rest_api.host
const host = '127.0.0.1:5000'
// const host = '172.16.30.15'
let token = ''

function auth() {
  return new Promise(resolve => {
    const login = request.post({
      url: 'https://' + host + '/api/v1/login',
      json: { login: 'admin', password: 'abc12345' }
    })
    login.on('error', err => console.error(err.message))
    login.on('response', res => {
      res.on('data', data => {
        token = JSON.parse(data).token
        console.log(`Got token: ${token}`)
        resolve()
      })
    })
  })
}

function readStaffList() {
  return new Promise((resolve, reject) => {
    fs.readFile('staff.list', (err, data) => {
      if (err) { return reject(new Error(`Error reading staff list: ${err.message}`)) }
      try {
        resolve(JSON.parse(data.toString()))
      } catch (err) { reject(new Error(`Error parsing staff list: ${err.message}`)) }
    })
  })
}


async function createStaff() {
  let end = count
  let staff = await readStaffList()
  if (staff.length) {
    end = staff.length > count ? count : staff.length

    for (let i = 0; i < end; ++i) {
      console.log(`Sending employee ${staff[i].uuid} #${i + 1}`)
      await new Promise(resolve => {
        const post = request.post({
          url: 'https://' + host + '/api/v1/staff',
          json: staff[i],
          headers: { 'Authorization': `Bearer ${token}` }
        })

        post.on('error', err => console.error(err.message))
        post.on('response', res => {
          if (res.statusCode !== 201) {
            let body = Buffer.from([])
            res.on('data', data => body = Buffer.concat([body, data]))
            res.on('end', () => {
              console.log(`Error creating employee: ${body.toString()}`)
              resolve()
            })
          } else { resolve() }
        })
      }) // promise
    } // for
  } else {
    const demo = new DemoGenerator({ staff_size: count })

    try {
      await demo.generateData()
      console.info('Successfully generated demo data. Starting generating events')
    } catch (err) {
      console.error(`Error generating demo: ${err}`)
      await demo.removeGeneratedData()
    }
  }
}

auth().then(() => createStaff().then(() => process.exit()))
