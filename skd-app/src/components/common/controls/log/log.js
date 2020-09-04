'use strict'
import genUuid from 'uuid/v1'

//TODO может сделать наведение экрана на ошибку если isExceptionPaused_ = true

class Log {
	constructor(vnode) {
		this.id_ = genUuid()
		this.log_ = []
		this.pauseFunc_ = vnode?.pauseFunc
		this.isExceptionPaused_ = false
		this.isProcessActive_ = null
		this.exceptionList_ = ['warning', 'error']
	}

	set isProcessActive(val) {
		this.isProcessActive_ = !!val
	}

	get isProcessActive() { return this.isProcessActive_ }

	addMessage(text,group) {
		const msg = this.newMessage_(text, '', 'info', group)
		this.addMessage_(msg)
	}

	addSuccess(text,group) {
		const msg = this.newMessage_(text, '.text-success', 'success', group)
		this.addMessage_(msg)
	}

	addError(text, group) {
		const msg = this.newMessage_(text, '.text-danger', 'error', group)
		this.addMessage_(msg)
	}

	addWarning(text, group) {
		const msg = this.newMessage_(text, '.text-warning', 'warning', group)
		this.addMessage_(msg)
	}

	clear() {
		this.log_ = []
	}

	pause() {
		(this.pauseFunc_)()
	}

	addMessage_(msg) {
		this.checkException_(msg)

		const log = this.log_
		const lastRow = log.length ? log[log.length - 1] : null

		if(msg.group && lastRow?.group === msg.group) {
			lastRow.messages.push(msg)
		} else {
			log.push(this.newRow_(msg))
		}
	}

	newMessage_(text, styleClass, type, group) {
		return {
			group,
			text,
			type,
			styleClass
		}
	}

	newRow_(msg) {
		return {
			group: msg.group,
			type: msg.type,
			styleClass: msg.styleClass,
			style: { display: 'flex', flexDirection: 'row', alignItems: 'center', margin: '0px 4px' },
			messages: [msg]
		}
	}

	checkException_(msg) {
		if(this.isExceptionPaused_ && this.exceptionList_.some(exc => exc === msg.type)) {
			this.pause()
		}
	}

	handleExceptionPause_() {
		this.isExceptionPaused_ = !this.isExceptionPaused_
	}
}

export default Log