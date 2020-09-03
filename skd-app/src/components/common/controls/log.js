'use strict'
import m from 'mithril'
import BasicControl from './basic-control'

/**
 * окно log
 * @class Log
 * @extends BasicControl
 * @alias Log
 * */
class Log {
	/**
	 * @typedef Log.Options
	 * @type {object}
	 * //@property {string} name       - Имя поля, необязательный параметр
	 * */
	constructor(vnode) {
		this.log_ = []
		this.pauseFunc_ = vnode.pauseFunc
		this.isProcessActive_ = vnode.isProcessActive
		this.isExceptionPaused_ = false
		this.exceptionList = ['warning', 'error']
		console.log('vnode: ', vnode)
	}

	oninit() {
		// super.oninit(vnode)
		// this.pauseFunc_ = vnode.attrs.pauseFunc
		// this.isProcessActive_ = vnode.attrs.isProcessActive
	}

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
		console.log("!!!!!!!!!!!!!!!!!!!!")
	}

	addMessage_(msg) {
		const log = this.log_
		const lastRow = log.length ? log[log.length - 1] : null

		this.checkException_(msg)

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
		console.log(msg, this.isExceptionPaused_, this.exceptionList.some(exc => exc === msg.type))
		console.log('isExceptionPaused_: ', this.isExceptionPaused_,'this.exceptionList.some(): ', this.exceptionList.some(exc => exc === msg.type))
		if(this.isExceptionPaused_ && this.exceptionList.some(exc => exc === msg.type)) {
			this.pause()
		}
	}

	handleExceptionPause_(e) {
		console.log('1',this.isExceptionPaused_)
		this.isExceptionPaused_ = !this.isExceptionPaused_
		// m.redraw()
		console.log('2',this.isExceptionPaused_)
		// if(!this.isProcessActive_) this.isExceptionPaused_ = !this.isExceptionPaused_
	}

	handleExpand_(e) {
		const caret = e.currentTarget.querySelector('i')
		caret.className = caret.className.replace(/right|down/, match => {
			return match === 'right' ? 'down' : 'right'
		})
	}

	getTriangle_() {
		return m('i.fas.fa-exclamation-triangle', { style: { marginRight: '4px' } })
	}

	getCaret_(isExpanded) {
		return m(`i.fas.fa-caret-${isExpanded ? 'down' : 'right'}`, { style: { marginRight: '4px' } })
	}

	getRowAccordion_(row, rowNum) {
		let isExpanded = false
		row.style.cursor = 'pointer'
		return m(`#rowAccordion${rowNum}.accordion${row.styleClass}`, [

			m(
				`#heading${rowNum}[data-toggle=collapse][data-target=#collapse${rowNum}][aria-expanded=${isExpanded}][aria-controls=collapse${rowNum}]`,
				{ style: row.style, onclick: e => { this.handleExpand_(e) } },
				[
					this.getCaret_(isExpanded),
					m('', { style: { marginRight: '4px' } }, `(${row.messages.length})`),
					(row.type === 'warning' || row.type === 'error') && this.getTriangle_(),
					m('',`${row.group}`)
				]
			),

			m(
				`#collapse${rowNum}.collapse[aria-labelledby=heading${rowNum}][data-parent=#rowAccordion${rowNum}]`,
				row.messages.map(msg => {
					return m(`${row.styleClass}`, { style: { paddingLeft: '24px' } }, `${msg.group}: ${msg.text}`)
				})
			)

		])
	}

	view(vnode) {

		return 	m('.d-flex.flex-column', { style: { height: '300px', overflowY: 'auto', margin: '0 4px 0 4px' } }, [
			m('.flex-fill', [
				this.log_.map((row, rowNum) => {
					// this.checkException_()
					return row.messages.length > 1
						? this.getRowAccordion_(row, rowNum)
						: m(
							`${row.styleClass}`,
							{ style: row.style },
							[
								(row.type === 'warning' || row.type === 'error') && this.getTriangle_(),
								m('', `${row.group ? row.group + ': ' : ''} ${row.messages[0].text}`)
							]
						)
				})
			]),

			//checkbox
			m('.form-inline', {}, [
				m('.custom-control.custom-checkbox.mr-2', [
					m('input.custom-control-input', {
						id: "logExceptionPauseCheck",
						type: 'checkbox',
						onclick: (e) => this.handleExceptionPause_(e),
						checked: this.isExceptionPaused_,
						// disabled: this.isProcessActive_
					}),
					m('label.custom-control-label', {
						for: 'logExceptionPauseCheck'
					}, 'Останавливаться на исключениях')
				]),
			])
		])
	}
}

export default Log