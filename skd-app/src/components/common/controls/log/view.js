'use strict'
import m from 'mithril'
import BasicView from './basic-view'

/**
 * окно log
 * @class LogView
 * @extends Log
 * @alias LogView
 * */
class LogView extends BasicView {
	/**
	 * @typedef LogView.Options
	 * @type {object}
	 * //@property {string} name       - Имя поля, необязательный параметр
	 * */

	constructor() {
		super();
	}

	oninit(vnode) {
		this.state = vnode.attrs.logState
	}

	getRowAccordion_(row, rowNum) {
		let isExpanded = false
		const id = `${rowNum}${this.state._id}`
		row.style.cursor = 'pointer'

		return m(`#rowAccordion${id}.accordion${row.styleClass}`, [

			m(
				`#heading${id}[data-toggle=collapse][data-target=#collapse${id}][aria-expanded=${isExpanded}][aria-controls=collapse${id}]`,
				{ style: row.style, onclick: e => { this.handleExpand_(e) } },
				[
					this.getCaret_(isExpanded),
					m('', { style: { marginRight: '4px' } }, `(${row.messages.length})`),
					this.getIcon_(row.type),
					m('',`${row.group}`)
				]
			),

			m(
				`#collapse${id}.collapse[aria-labelledby=heading${id}][data-parent=#rowAccordion${id}]`,
				row.messages.map(msg => {
					return m(`${row.styleClass}`, { style: { paddingLeft: '24px' } }, `${msg.group}: ${msg.text}`)
				})
			)

		])
	}

	view() {
		const state = this.state

		return 	m('.d-flex.flex-column', { style: { height: '300px', overflowY: 'auto', margin: '0 4px 0 4px' } }, [
			m('.flex-fill', [
				state.log_.map((row, rowNum) => {
					return row.messages.length > 1
						? this.getRowAccordion_(row, rowNum)
						: m(
							`${row.styleClass}`,
							{ style: row.style },
							[
								// (row.type === 'warning' || row.type === 'error') && this.getTriangle_(),
								this.getIcon_(row.type),
								m('', `${row.group ? row.group + ': ' : ''} ${row.messages[0].text}`)
							]
						)
				})
			]),

			//checkbox
			state.pauseFunc_ &&
			m('.form-inline', {}, [
				m('.custom-control.custom-checkbox.mr-2', [
					m('input.custom-control-input', {
						id: "logExceptionPauseCheck",
						type: 'checkbox',
						onclick: e => state.handleExceptionPause_(e),
						checked: state.isExceptionPaused_,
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