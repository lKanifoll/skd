process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = 0
const request = require('request')
const fs = require('fs')

const host = '172.16.4.199'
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

function writeData(file, data) {
    return new Promise(resolve => {
      fs.writeFile(file, data, err => {
        if (err) { console.error(`Error writing file: ${err.message}`) }
        resolve()
      })
    })
}

async function getCards() {
  await new Promise(resolve => {
    const get = request.get({
      url: 'https://' + host + '/api/v1/cards?page=1&page_size=50',
      headers: { 'Authorization': `Bearer ${token}` }
    })

    get.on('error', err => console.error('Error getting cards: ' + err.message))
    get.on('response', res => {
      res.on('data', data => {
        const str = data.toString()
        console.log('---------------------------------- Cards ----------------------------------')
        console.log(str)
        const cards = JSON.parse(str)
        cards.forEach(card => card.user_uuid = '')
        writeData('export/cards.export', JSON.stringify(cards)).then(() => resolve())
      })
    })
  })
}

function getStaff() {
  return new Promise(resolve => {
    const get = request.get({
      url: 'https://' + host + '/api/v1/staff',
      headers: { 'Authorization': `Bearer ${token}` }
    })

    get.on('error', err => console.error('Error getting staff: ' + err.message))
    get.on('response', res => {
      res.on('data', async data => {
        const str = data.toString()
        console.log('---------------------------------- Staff ----------------------------------')
        console.log(str)
        const staff = JSON.parse(str)
        let images = []
        for (let item of staff) {
          images.push(await getImage(item.uuid))
        }
        // let images = await Promise.all(staff.map(employee => getImage(employee.uuid)))
        images = images.filter(item => item !== null)
        await writeData('export/staff.export', str)
        await writeData('export/images.export', JSON.stringify(images))
        resolve()
      })
    })
  })
}

function getImage(uuid) {
  console.log('Gotting image ' + uuid)
  return new Promise(resolve => {
    const get = request.get({
      url: 'https://' + host + '/api/v1/images/' + uuid,
      headers: { 'Authorization': `Bearer ${token}` }
    })
    get.on('error', err => console.error('Error getting images: ' + err.message))
    get.on('response', res => {
      if (res.statusCode === 200) {
        let data = ''
        res.on('data', chunk => {
          data += chunk.toString()
        })
        res.on('end', () => {
          let ret = null
          try {
            ret = JSON.parse(data)
            resolve(ret)
            console.log('Got image ' + uuid)
          } catch (err) {
            resolve(null)
            console.log('Error getting image: ' + err.message)
          }
        })
      } else {
        resolve(null)
      }
    })
  })
}

async function run() {
  await auth()
  await getCards()
  await getStaff()
  process.exit()
}

run()
