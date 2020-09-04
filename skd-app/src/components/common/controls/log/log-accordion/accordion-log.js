'use strict'
import m from 'mithril'
import BasicView from '../basic-view'
import LogView from '../view'

class LogAccordion extends BasicView {
	constructor() {
		super()
	}

	oninit(vnode) {
		this.state = vnode.attrs.logState
	}

	view() {
		const state = this.state
		const id = state.id_
		let isExpanded = false

		return m(`#logAccordion${id}.accordion.shadow.mt-2`, [
			//header
			m('.card', [
				m(
					`#headingOne${id}.card-header[data-toggle=collapse][data-target=#collapseLogAccordion${id}][aria-expanded=${isExpanded}][aria-controls=collapseLogAccordion${id}]`,
					{ onclick: e => this.handleExpand_(e) },
					[
						this.getCaret_(isExpanded),
						'Журнал импорта'
					]
				)
			]),

			//body
			m(
				`#collapseLogAccordion${id}.collapse.card[aria-labelledby=headingOne][data-parent=#logAccordion${id}]`,
				{ style: { padding: '20px', transition: 'all 0.1s linear' } },
				[ m(LogView, { logState: state }) ]
			),
		])
	}
}

export default LogAccordion
