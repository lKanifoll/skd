process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = 0
const request = require('request')
const fs = require('fs')

const host = '172.16.28.86'
let token = ''

function auth() {
  return new Promise(resolve => {
    const login = request.post({
      url: 'https://' + host + '/api/v1/login',
      json: { login: 'rubezh', password: 'rubezh1234' }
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

function readData(file) {
  return new Promise(resolve => {
    fs.readFile(file, (err, data) => {
      if (err) { console.error(`Error reading cards: ${err.message}`) }
      resolve(JSON.parse(data.toString()))
    })
  })
}

async function importCards(cards) {
  for (let card of cards) {
    await new Promise(resolve => {
      const post = request.post({
        url: 'https://' + host + '/api/v1/cards',
        headers: { 'Authorization': `Bearer ${token}` },
        json: card
      })

      post.on('error', err => console.error('Error importing staff: ' + err.message))
      post.on('response', res => {
        if (res.statusCode !== 200) {
          res.on('data', data => {
            console.error(`Error importing cards: ${data.toString()}`)
          })
        }
        resolve()
      })
    })
  }
}

async function importStaff(staff) {
  for (let employee of staff) {
    await new Promise(resolve => {
      const post = request.post({
        url: 'https://' + host + '/api/v1/staff',
        headers: { 'Authorization': `Bearer ${token}` },
        json: employee
      })

      post.on('error', err => console.error('Error importing staff: ' + err.message))
      post.on('response', res => {
        if (res.statusCode !== 200) {
          res.on('data', data => {
            console.error(`Error importing staff: ${data.toString()}`)
          })
        }
        resolve()
      })
    })
  }
}

async function importImages(images) {
  for (let image of images) {
    await new Promise(resolve => {
      const post = request.post({
        url: 'https://' + host + '/api/v1/images',
        headers: { 'Authorization': `Bearer ${token}` },
        json: image
      })

      post.on('error', err => console.error('Error importing images: ' + err.message))
      post.on('response', res => {
        if (res.statusCode !== 200) {
          res.on('data', data => {
            console.error(`Error importing images: ${data.toString()}`)
          })
        }
        resolve()
      })
    })
  }
}

async function run() {
  await auth()
  const cards = await readData('export/cards.export')
  const staff = await readData('export/staff.export')
  const images = await readData('export/images.export')
  await importCards(cards)
  await importStaff(staff)
  await importImages(images)
  process.exit()
}

run()
