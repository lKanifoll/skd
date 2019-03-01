const redis = require('redis')
const config = require('config')
const fs = require('fs')
const path = require('path')
const intel = require('intel')

const log = intel.getLogger('REST.LUA')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

process.on('SkdClose', () => {
  db.quit()
})

const paths = [
  'card/create.lua', 'card/delete.lua', 'card/update.lua',
  'staff/create.lua', 'staff/delete.lua', 'staff/update.lua'
]

let scripts = {}

class LuaLoader {
  static loadScripts() {
    const promises = paths.map(script => {
      return new Promise((resolve, reject) => {
        const file = path.join(__dirname, '../lua/', script)
        fs.readFile(file, (err, data) => {
          if (err) { reject(new Error(`Error reading script '${file}': ${err}`)); return }
          db.script('load', data, (err, res) => {
            if (err) { reject(new Error(`Error loading script ${file} to db: ${err}`)); return }
            resolve(res)
          })
        })
      })
    })

    return Promise.all(promises)
      .then(shas => {
        scripts = {}
        shas.forEach((sha, idx) => { scripts[paths[idx]] = sha })
        return scripts
      })
  }

  static getLoadedScripts() {
    return scripts
  }

  static getScriptSha(name) {
    return scripts[name]
  }
}

module.exports = LuaLoader
