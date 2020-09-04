'use strict'
import m from 'mithril'

/**
 * окно log
 * @class LogView
 * @extends Log
 * @alias LogView
 * */
class LogView {
	/**
	 * @typedef LogView.Options
	 * @type {object}
	 * //@property {string} name       - Имя поля, необязательный параметр
	 * */

	// constructor() {
	// }

	oninit(vnode) {
		this.state = vnode.attrs.logState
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

	view() {
		return 	m('.d-flex.flex-column', { style: { height: '300px', overflowY: 'auto', margin: '0 4px 0 4px' } }, [
			m('.flex-fill', [
				this.state.log_.map((row, rowNum) => {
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
			this.state.pauseFunc_ &&
			m('.form-inline', {}, [
				m('.custom-control.custom-checkbox.mr-2', [
					m('input.custom-control-input', {
						id: "logExceptionPauseCheck",
						type: 'checkbox',
						onclick: (e) => this.state.handleExceptionPause_(e),
						checked: this.state.isExceptionPaused_,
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

export default LogView