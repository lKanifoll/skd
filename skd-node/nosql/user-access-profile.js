const redis = require('redis')
const config = require("config");
const db = redis.createClient(config.redis_main)
process.on('SkdClose', () => {
  db.quit()
})

class UserAccessProfileModel {
  /**
   * Get user profiles
   * @return {string[]} - access profiles uuids
   */
  static getUserProfiles(userUuid){
    return new Promise((resolve, reject) => {
      db.hgetall(`token:${userUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error getting user ${userUuid} profiles: ${err}`))
        }
        const result = []
        for (const key in res){
          if(key.includes('access_profile')){
            result.push(res[key])
          }
        }

        resolve(result)
      })
    })
  }

  /**
   * @typedef {Object} UserAccessProfile
   * @property {number | undefined} from - time from which access profile work starts
   * @property {string | undefined} to -  time from which access profile work ends
   * @property {string | null} name - name of access profile
   *
   * Get user profiles object
   * @return {UserAccessProfile} - User access profile object
   */
  static readUserAccessProfile(uuid, userUuid){
    return new Promise((resolve, reject) => {
      db.hgetall(`access_profile:${uuid}:user:${userUuid}`, (err, res) => {
        if (err) {
          reject(new Error(`Error reading access profile ${uuid} for user: userUuid :${err}`))
        }

        db.hget(`access_profile:${uuid}`, 'name', (nameErr, name) => {
          if(nameErr){
            reject(new Error(`Error reading access point name ${err}`))
          }

          resolve({from: +res?.from, to: res?.to, name})
        })
    })
  })}

  /**
   * @typedef {Object} AccessProfileUserParams
   * @property {string | null} userName - Surname and first name of user of detached profile
   * @property {string | null } userType - User type
   *
   *@return {AccessProfileUserParams} - User access profile object
   */
  static readAccessProfileUserParams(uuid, userUuid){
    return new Promise((resolve, reject) => {
      db.hmget(`access_profile:${uuid}:user:${userUuid}`, 'user_name', 'user_type', (err, userParams) => {
        if (err) {
          reject(new Error(`Error reading access profile ${uuid} attached access points: ${err}`))
        }

        resolve({userName: userParams ? userParams[0] : null, userType: userParams ? userParams[1] : null})
      })
    })
  }
}

module.exports = UserAccessProfileModel