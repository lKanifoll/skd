const redis = require('redis')
const config = require('config')
const fs = require('fs')
const path = require('path')
const intel = require('intel')
const glob = require('glob')

const log = intel.getLogger('REST.LUA')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.error(`Redis error: ${err}`))

process.on('SkdClose', () => {
  db.quit()
})

let scripts = {}

class LuaLoader {
  static loadScripts(luaRootPath) {
    const paths = glob.sync(path.join(luaRootPath, '/**/*.lua'))

    const promises = paths.map(file => {
      return new Promise((resolve, reject) => {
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
        const prepend = path.join(__dirname, '../lua').length + 1
        shas.forEach((sha, idx) => {
          const relPath = paths[idx].substring(prepend)
          scripts[relPath] = sha
        })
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
