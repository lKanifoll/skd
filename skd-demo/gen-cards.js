process.env['NODE_TLS_REJECT_UNAUTHORIZED'] = 0
const request = require('request')

const count = 100
const host = '172.16.30.88'
let token = ''

function auth() {
  return new Promise(resolve => {
    const login = request.post({
      url: 'https://' + host + '/api/v1/login',
      json: { login: 'super', password: 'abc12345' }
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

async function createCards() {
  for (let i = 0; i < count; ++i) {
    const code = 9000001 + i
    console.log(`Sending card #${i+1}`)
    await new Promise((resolve, reject) => {
      const post = request.post({
        url: 'https://' + host + '/api/v1/cards',
        json: { code, privilege: 1, comment: `Demo card ${i+1}` },
        headers: { 'Authorization': `Bearer ${token}` }
      })

      post.on('error', err => console.error(err.message))
      post.on('response', res => {
        res.on('data', data => {
          console.log(data.toString())
          resolve()
        })
      })
    })
  }
}

auth().then(() => createCards().then(() => process.exit()))
