const intel = require('intel')
const EventsHandlerImpl = require('./events-handler-impl')

const redis = require('redis')
const config = require('config')
const Util = require('../util/util')

class AlertsEventsHandler extends EventsHandlerImpl {

    constructor() {
        super(intel.getLogger('DISPATCHER.EVENT.ALERTS'))
        this.journalDb_ = redis.createClient(config.redis_journal)

        this.storage = false
        this.initBufferStorage()
    }

    get TYPE() { return 'alerts' }

    readAll() {
        return Util.scanModels(this.journalDb_, `${this.TYPE}_event:`, AlertsEventsHandler, `${this.TYPE} event`)
    }

    async initBufferStorage() {
        const alerts = await this.readAll()
        this.storage = {}
        alerts.forEach(alert => {
            this.storage[alert.access_point_uuid] = { [alert.event_reason]: 'true' }
        })
        intel.getLogger('DISPATCHER.EVENT.ALERTS - Buffer Storage has been updated')
    }

    findEventInBfferStorage(event) {
        if (!this.storage) return false // Обработка тревог начинается только после получения их списка из БД
        return (this.storage[event.access_point_uuid] && this.storage[event.access_point_uuid][event.event_reason]) ? true : false
    }

    recordEventToBufferStorage(event) {
        if(!this.storage[event.access_point_uuid]) this.storage[event.access_point_uuid] = { [event.event_reason]: 'true' }
        else this.storage[event.access_point_uuid] = { [event.event_reason]: 'true' }
    }

    removeEventFromBufferStorage(event) {
        if(this.storage[event.access_point_uuid]) delete this.storage[event.access_point_uuid][event.event_reason]
    }

    async handleEvent(event) {
        if(event.type === 'ALERT') {
            if (this.findEventInBfferStorage(event)) return false
            this.recordEventToBufferStorage(event)
            await this.recordEvent(event)
        }
        if(event.type === 'INFO') {
            // По окончанию тревоги отправляем по sse команду для завершения анимации без ее записи в БД
            event.skip_record_to_redis = true
            await this.recordEvent(event)
        }
        if(event.type === 'ACCEPT') {
            this.removeEventFromBufferStorage(event)
        }
    }

}

module.exports = AlertsEventsHandler