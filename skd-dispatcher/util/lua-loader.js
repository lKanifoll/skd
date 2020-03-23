const redis = require('redis')
const config = require('config')
const fs = require('fs')
const path = require('path')
const intel = require('intel')
const glob = require('glob')

let LUA_ROOT_PATH = path.join(__dirname, '../lua')

const log = intel.getLogger('DISPATCHER.LUA')
const db = redis.createClient(config.redis_main)
db.on('error', err => log.critical(`Redis error: ${err}`))

let reloadScripts = false
db.on('reconnecting', () => reloadScripts = true)
db.on('connect', () => {
  if (reloadScripts) {
    log.info(`Successfully reconnected to redis, reloading LUA scripts`)
    LuaLoader.loadScripts().then(loaded => {
      Object.keys(loaded).forEach(item => {
        log.debug(`${item} -> ${loaded[item]}`)
      })
    })
    reloadScripts = false
  }
})

process.on('SkdClose', () => {
  db.quit()
})

let scripts = {}

class LuaLoader {
  set lua_root_path(path) {
    LUA_ROOT_PATH = path
  }

  static loadScripts() {
    const paths = glob.sync(path.join(LUA_ROOT_PATH, '/**/*.lua'))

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
