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
            // По окончанию тревоги отправляем по sse команду для завершения анимации без ее записи в БД
            event.skip_record_to_redis = true
            await this.recordEvent(event)
        }
    }

}

module.exports = new AlertsEventsHandler()