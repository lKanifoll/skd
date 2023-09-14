const AccessProfileModel = require("../nosql/access-profile")
const { v1: genUuid } = require('uuid')
const redis = require('redis')
const config = require("config");
const db = redis.createClient(config.redis_main)
process.on('SkdClose', () => {
  db.quit()
})

/**
 * The UserAccessProfilesManager class provides methods for managing .
 * @class
 */
class UserAccessProfilesManager {
  static timers = {}

  static get START_TIMERS_MINUTES() { return 3 }

  /*
  * Очищаем все таймауты для пользователя и
  * создаем таймауты для профилей с временем действия меньше 3 минут
  */
   static async updateProfilesExpire(uuid){
    this.clearTimers(uuid)
    const profilesUuids = await AccessProfileModel.getUserProfiles(uuid)
    for (const profileUuid of profilesUuids){
      await this.createProfileExpire(profileUuid, uuid)
    }
  }

  // Удаляем профиль доступа по таймауту
  static async detachUserProfile(uuid, profileUuid, timerUuid){
    if (!this.timers[uuid]) {
      return
    }
    this.timers[uuid].delete(timerUuid)

    const tokenKey = `token:${uuid}`
    const profileKey = `access_profile:${profileUuid}`
    const userProfileKey = `access_profile:${profileUuid}:user:${uuid}`

    const multi = db.multi()
    multi.hdel(tokenKey, profileKey)
    multi.del(userProfileKey)

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err){
          reject(err)
        }
        resolve()
      })
    })
  }

  static clearTimers(uuid){
    if (!this.timers[uuid]) return

    this.timers[uuid].forEach(timer =>{
      clearTimeout(timer)
    })
    delete this.timers[uuid]
  }

  // Создаем timeouts для профилей с временем действия меньше 3 минут
  static async createProfileExpire(profileUuid, uuid){
    const profileOpt = await AccessProfileModel.readUserAccessProfile(profileUuid, uuid)
    if(!profileOpt || !profileOpt.to || profileOpt.to === 'UNLIMITED') {
      return
    }
    const expireTime = +profileOpt.to - Date.now()
    // If expire more then 3 minutes - skip
    if (expireTime > this.START_TIMERS_MINUTES * 60 * 1000) {
      return
    }

    const timerUuid = genUuid()
    const timer = setTimeout(() => {
      this.detachUserProfile(uuid, profileUuid, timerUuid)
    }, expireTime)

    const userTimers = this.timers[uuid]
    if(!userTimers){
      this.timers[uuid] = new Map()
    }

    this.timers[uuid].set(timerUuid, timer)
  }
}

module.exports = UserAccessProfilesManager