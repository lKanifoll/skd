'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import BasicView from '../basic-view'
import jquery from "jquery";
import CustomDialog from "../../custom-dialog";

class LogDialog {
	constructor() {
		this.id_ = genUuid()
	}

	oninit(vnode) {
		this.state = vnode.attrs.logState
		this.header_ = vnode.attrs.header
		this.confirmCb_ = vnode.attrs.confirmCb || (() => {})
		this.cancelCb_ = vnode.attrs.cancelCb || (() => {})
		this.id_ = vnode.attrs.id
		this.children_ = vnode.children
	}

	onupdate(vnode) {
		this.confirmCb_ = vnode.attrs.confirmCb || (() => {})
		this.cancelCb_ = vnode.attrs.cancelCb || (() => {})
		this.children_ = vnode.children

		// if (this.id_ !== vnode.attrs.id || this.question_ !== vnode.attrs.question) {
		// 	this.oninit(vnode)
		// 	jquery(`#${this.id_}`).modal('show')
		// 	m.redraw()
		// }
	}

	oncreate() {
		const dialog = jquery(`#${this.id_}`)
		dialog.on('shown.bs.modal', () => m.redraw())
		dialog.on('hidden.bs.modal', () => jquery(`#${this.id_}`).modal('dispose'))
		dialog.modal('show')
	}

	pass() {
		jquery(`#${this.id_}`).modal('hide')
		this.confirmCb_.apply()
		// (this.confirmCb_)()
		document.querySelectorAll(`#${this.id_}`).forEach(element => element.remove())
		document.querySelectorAll('.modal-backdrop').forEach(element => element.remove())
	}

	cancel() {
		jquery(`#${this.id_}`).modal('hide')
		this.cancelCb_.apply()
		document.querySelectorAll(`#${this.id_}`).forEach(element => element.remove())
		document.querySelectorAll('.modal-backdrop').forEach(element => element.remove())
		// this.cancelCb_()
		// this.cancelCb_.apply()
		// m.redraw()
	}

	view(vnode) {
		return m(CustomDialog, {
			header: this.header_,
			confirmCb: this.confirmCb_,
			cancelCb: this.cancelCb_
		}, vnode.children)
	}

	// view() {
	// 	return m('.modal.fade', { id: this.id_, tabindex: '-1', role: 'dialog', 'aria-hidden': 'true', 'data-backdrop': 'static', 'aria-labelledby': this.id_ + '_modTitle' },
	// 		m('.modal-dialog.modal-dialog-centered', { role: 'document' },
	// 			m('.modal-content', [
	// 				this.question_ != null ? m('.modal-header', [
	// 					m('h5.modal-title', { id: this.id_ + '_modTitle' }, this.question_)
	// 				]) : null,
	// 				this.children_ != null ? m('.modal-body', [ m('', this.children_) ]) : null,
	// 				m('.modal-footer', [
	// 					// m('button.btn.btn-outline-secondary', { type: 'button', onclick: this.cancel.bind(this) }, 'Отмена'),
	// 					m('button.btn.btn-outline-secondary', { type: 'button', 'data-dismiss': 'modal', 'data-target': this.id_, onclick: () => (this.cancelCb_)() }, 'Отмена'),
	// 					// m('button.btn.btn-outline-secondary', { type: 'button', 'data-dismiss': 'modal', 'data-target': this.id_, onclick: this.cancel.bind(this) }, 'Отмена'),
	//
	// 					// m('button.btn.btn-outline-danger', { type: 'button', onclick: () => this.pass() }, 'Да')
	// 					m('button.btn.btn-outline-danger', { type: 'button', 'data-dismiss': 'modal', 'data-target': this.id_, onclick: () => (this.confirmCb_)() }, 'Да')
	// 					// m('button.btn.btn-outline-danger', { type: 'button', onclick: this.pass.bind(this) }, 'Да')
	// 				])
	// 			])
	// 		)
	// 	)
	// }
}

export default LogDialog