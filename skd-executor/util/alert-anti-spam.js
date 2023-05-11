class AlertAntiSpam {
    constructor() {
        this.ALERT_TIME_RANGE = 10000
        this.storage = {}
    }

    checkAlert(data) {
        if (!this.storage[data.controller]) this.storage[data.controller] = {}
        return this.storage[data.controller][data.event_reason]
    }

    setAlert(data) {
        if (data.event_type !== 'ALERT') return
        this.storage[data.controller][data.event_reason] = true
        setTimeout(() => { this.clearAlert(data) }, this.ALERT_TIME_RANGE)
    }

    clearAlert(data) {
        this.storage[data.controller][data.event_reason] = false
    }

    handle(data) {
        if (this.checkAlert(data)) return
        this.setAlert(data)
        return true
    }
}

module.exports = AlertAntiSpam