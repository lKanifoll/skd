'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import BasicView from '../basic-view'
import jquery from "jquery";

class LogDialog {
	constructor() {
		this.id_ = genUuid()
	}

	oninit(vnode) {
		this.state = vnode.attrs.logState
		this.question_ = vnode.attrs.question
		this.confirmCb_ = vnode.attrs.confirmCb || (() => {})
		this.cancelCb_ = vnode.attrs.cancelCb || (() => {})
		// this.id_ = vnode.attrs.id
		this.children_ = vnode.children
	}

	onupdate(vnode) {
		this.confirmCb_ = vnode.attrs.confirmCb || (() => {})
		this.cancelCb_ = vnode.attrs.cancelCb || (() => {})
		if (this.id_ !== vnode.attrs.id || this.question_ !== vnode.attrs.question) {
			this.oninit(vnode)
			jquery(`#${this.id_}`).modal('show')
			m.redraw()
		}
	}

	oncreate() {
		const dialog = jquery(`#${this.id_}`)
		dialog.on('shown.bs.modal', () => m.redraw())
		dialog.on('hidden.bs.modal', () => jquery(`#${this.id_}`).modal('.dispose'))
		dialog.modal('show')
	}

	pass() {
		jquery(`#${this.id_}`).modal('hide')
		// this.confirmCb_.apply()
		(this.confirmCb_)()
		document.querySelectorAll(`#${this.id_}`).forEach(element => element.remove())
		document.querySelectorAll('.modal-backdrop').forEach(element => element.remove())
	}

	cancel() {
		jquery(`#${this.id_}`).modal('hide')
		document.querySelectorAll(`#${this.id_}`).forEach(element => element.remove())
		document.querySelectorAll('.modal-backdrop').forEach(element => element.remove())
		this.cancelCb_()
	}

	view() {
		return m('.modal.fade', { id: this.id_, tabindex: '-1', role: 'dialog', 'aria-hidden': 'true', 'aria-labelledby': this.id_ + '_modTitle' },
			m('.modal-dialog.modal-dialog-centered', { role: 'document' },
				m('.modal-content', [
					m('.modal-header', [
						m('h5.modal-title', { id: this.id_ + '_modTitle' }, this.question_)
					]),
					this.children_ && m('.modal-body', [ m('', this.children_) ]),
					m('.modal-footer', [
						m('button.btn.btn-outline-secondary', { type: 'button', 'data-dismiss': 'modal', onclick: this.cancel.bind(this) }, 'Отмена'),
						m('button.btn.btn-outline-danger', { type: 'button', onclick: this.pass.bind(this) }, 'Да')
					])
				])
			)
		)
	}
}

export default LogDialog