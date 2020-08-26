'use strict'
import m from 'mithril'
import BasicControl from './basic-control'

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
	}

	view() {
		return 	m('', { style: { height: '300px', overflowY: 'auto' } }, [

		])

		// m('#logAccordion.accordion.shadow.mt-2', [
			// m('.card', [
			// 	m('#headingOne.card-header[data-toggle=collapse][data-target=#collapseOne][aria-expanded=true][aria-controls=collapseOne]', [
			// 		'Аккордеон'
			// 	])
			// ]),
			// m('#collapseOne.collapse.card[aria-labelledby=headingOne][data-parent=#logAccordion]' , [
			// 	m('', { style: { height: '300px', overflowY: 'auto' } })
			// ]),
		// ])
	}
}

export default Log