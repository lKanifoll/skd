'use strict'
import m from 'mithril'
import BasicControl from './basic-control'
import {match} from "cytoscape/src/selector/query-type-match";

/**
 * окно log
 * @class Log
 * @extends BasicControl
 * @alias Log
 * */
class Log extends BasicControl {
	/**
	 * @typedef Log.Options
	 * @type {object}
	 * //@property {string} name       - Имя поля, необязательный параметр
	 * */
	constructor() {
		super()
		this.log_ = []
	}

	oninit(vnode) {
		super.oninit(vnode)
		this.pauseFunc_ = vnode.attrs.pauseFunc
	}

	addMessage(text,group) {
		const msg = this.newMessage_(text, '', 'info', group)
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

	getTriangle() {
		return m('i.fas.fa-exclamation-triangle', { style: { marginRight: '4px' } })
	}

	getCaret(isExpanded) {
		return m(`i.fas.fa-caret-${isExpanded ? 'down' : 'right'}`, { style: { marginRight: '4px' } })
	}

	handleExpand(e) {
		const caret = e.currentTarget.querySelector('i')
		caret.className = caret.className.replace(/right|down/, match => {
			return match === 'right' ? 'down' : 'right'
		})
	}

	getRowAccordion(row, rowNum) {
		let isExpanded = false
		row.style.cursor = 'pointer'
		return m(`#rowAccordion${rowNum}.accordion${row.styleClass}`, [

			m(`#heading${rowNum}[data-toggle=collapse][data-target=#collapse${rowNum}][aria-expanded=${isExpanded}][aria-controls=collapse${rowNum}]`,
				{ style: row.style, onclick: e => { this.handleExpand(e) } },
				[
					this.getCaret(isExpanded),
					m('', { style: { marginRight: '4px' } }, `(${row.messages.length})`),
					(row.type === 'warning' || row.type === 'error') && this.getTriangle(),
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
		super.view(vnode)

		return 	m('', { style: { height: '300px', overflowY: 'auto', margin: '0 4px 0 4px' } }, [
			this.log_.map((row, rowNum) => {
				return row.messages.length > 1
					// ? m('', `(${row.messages.length}) ${row.group}`)
					? this.getRowAccordion(row, rowNum)
					: m(
						`${row.styleClass}`,
						{ style: row.style },
						[
							(row.type === 'warning' || row.type === 'error') && this.getTriangle(),
							m('', `${row.group ? row.group + ': ' : ''} ${row.messages[0].text}`)
						]
					)
			})
		])
	}
}

export default Log