const { v1: genUuid } = require('uuid')
const redis = require('redis')
const config = require("config")
const db = redis.createClient(config.redis_main)
const UserAccessProfileModel = require('../nosql/user-access-profile')
const EventSender = require('./event-sender')
process.on('SkdClose', () => {
  db.quit()
})

/**
 * The UserAccessProfilesManager class provides methods for managing expire of profiles.
 * @class
 */
class UserAccessProfilesManager {
  static timers = {}

  // Время в минутах когда создаются таймеры
  static get START_TIMERS_MINUTES() { return 3 }

  /*
  * Очищаем все таймауты для пользователя и
  * создаем таймауты для профилей с временем действия меньше 3 минут
  */
   static async updateProfilesExpire(uuid){
    this.clearTimers(uuid)
    const profilesUuids = await UserAccessProfileModel.getUserProfiles(uuid)
    for (const profileUuid of profilesUuids){
      await this.createProfileExpire(profileUuid, uuid)
    }
  }

  // Удаляем профиль доступа по таймауту
  static async detachUserProfile(uuid, profileUuid, timerUuid, profileName){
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

    const userParams = await UserAccessProfileModel.readAccessProfileUserParams(profileUuid, uuid)

    return new Promise((resolve, reject) => {
      multi.exec(err => {
        if (err){
          reject(err)
        }

        EventSender.sendEvent({
          object_type: userParams.userType,
          object_id: uuid ,
          author_id: timerUuid,
          reason: EventSender.EVENT_TYPE_DELETE,
          skipReplication: true,
          object_name: `Профиль: "${profileName}" Пользователя: "${userParams.userName}"`,
          author_name: 'Автоматическое удаление профилей'
        })

        resolve()
      })
    })
  }

  // Очищаем все таймауты для пользователя
  static clearTimers(uuid){
    if (!this.timers[uuid]) return

    this.timers[uuid].forEach(timer =>{
      clearTimeout(timer)
    })
    delete this.timers[uuid]
  }

  // Создаем timeouts для профилей с временем действия меньше 3 минут
  static async createProfileExpire(profileUuid, uuid){
    const profileOpt = await UserAccessProfileModel.readUserAccessProfile(profileUuid, uuid)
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
      this.detachUserProfile(uuid, profileUuid, timerUuid, profileOpt.name)
    }, expireTime)

    const userTimers = this.timers[uuid]
    if(!userTimers){
      this.timers[uuid] = new Map()
    }

    this.timers[uuid].set(timerUuid, timer)
  }
}

module.exports = UserAccessProfilesManager