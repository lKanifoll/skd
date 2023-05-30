const EventModel = require('../nosql/event')

class AlertsJournalCleaner extends EventModel {
  static get TYPE(){
    return 'alerts'
  }

  static async clearEvents() {
    let cursor = ''
    for(;;){
      const alerts = await this.readPage(0, 200, cursor)
      cursor = alerts.cursor
      const events = alerts.events

      for (let i = 0; i < events.length; i++){
        await events[i].delete()
      }

      if (!events.length) {
        break
      }
    }
  }
}

module.exports = AlertsJournalCleaner
