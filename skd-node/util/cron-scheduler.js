const CronJob = require('cron').CronJob
const VisitorModel = require('../nosql/visitor')
const StaffModel = require('../nosql/staff')
const IdentifierModel = require('../nosql/identifier')
const ScheduleModel = require('../nosql/schedule')
const UserAccessProfilesManager = require('./user-access-profiles-manager')
const intel = require('intel')

const EVERY_DAY_MIDNIGHT = '0 0 * * *'
const EVERY_MINUTES = (minutes) => `*/${minutes} * * * *`
//const EVERY_SECONDS = (seconds) => `*/${seconds} * * * * *`


const log = intel.getLogger('REST.CRON')

class CronScheduler {
  constructor() {
    this.commands = [
      [EVERY_DAY_MIDNIGHT, this.deleteExpiredIdentifiers],
      [EVERY_MINUTES(5), this.checkVisitorScheduleAlert],
      [EVERY_MINUTES(UserAccessProfilesManager.START_TIMERS_MINUTES), this.checkVisitorProfileExpire],
      [EVERY_MINUTES(UserAccessProfilesManager.START_TIMERS_MINUTES), this.checkStaffProfileExpire],
    ]

    this.jobs = {}
  }

  async deleteExpiredIdentifiers(){
    await IdentifierModel.deleteExpiredIdentifiers().catch(err => log.error(`Error deleting expired identifiers: ${err.message}`))
  }

  async checkVisitorProfileExpire(){
    await VisitorModel.checkUserProfilesExpire().catch(err =>  log.error(`Error checking visitor profile expire: ${err.message}`))
  }
  async checkStaffProfileExpire(){
    await StaffModel.checkUserProfilesExpire().catch(err =>  log.error(`Error checking staff profile expire: ${err.message}`))
  }

  async checkVisitorScheduleAlert(){
    try {
      let index = 0
      for (;;) {
        const visitors = await VisitorModel.readPage(index, VisitorModel.SEARCH_CHUNK_SIZE)

        for (let i = 0; i < visitors.length; i++) {
          const visitor = visitors[i]
          if (visitor.status === 'ACTIVE:INNER') {
            const isAlert = await ScheduleModel.checkScheduleAlert(visitor.uuid)
            if (isAlert) {
              await visitor.update({
                ...visitor.json(),
                status: 'VIOLATION',
              })

              VisitorModel.sendAlertNotification(visitor, 'Посетитель на территории! Рабочее время завершено')
            }
          }
        }
        if (!visitors.length) {
          break
        }
        index++
      }
    } catch(err) {
      log.error(`Error on check visitor schedule alert ${err.message}`)
    }
  }

  stop(commandName) {
    this.jobs[commandName].stop()
  }

  start(commandName) {
    this.jobs[commandName].start()
  }

  stopAllJobs() {
    Object.values(this.jobs).forEach(job => {
      job.stop()
    })
  }

  run() {
    this.commands.forEach(([expression, command]) => {
      const job = new CronJob(expression, command)
      this.jobs[command.name] = job
      job.start()
    })
  }
}

const cronScheduler = new CronScheduler()

process.on('SkdClose', () => {
  cronScheduler.stopAllJobs()
})

module.exports = cronScheduler