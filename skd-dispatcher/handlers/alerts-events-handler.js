const intel = require('intel')
const EventsHandlerImpl = require('./events-handler-impl')

class AlertsEventsHandler extends EventsHandlerImpl {

    constructor() {
        super(intel.getLogger('DISPATCHER.EVENT.ALERTS'))
    }

    get TYPE() { return 'alerts' }

    async handleEvent(event) {
        if(event.type === 'ALERT') await this.recordEvent(event)
        if(event.type === 'INFO') {
            event.isAlertFinished = true // Свойство означает, что тревога завершилась и нужно отправить команду на клиент без записи в Redis в alerts
            await this.recordEvent(event)
        }
    }

}

module.exports = new AlertsEventsHandler()