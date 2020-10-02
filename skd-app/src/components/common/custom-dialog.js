'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'

class CustomDialog {
	constructor(vnode) {
		this.id_ = genUuid()
	}

	oninit(vnode) {
		// this.header_ = vnode.attrs.header
		this.confirmCb_ = vnode.attrs.confirmCb || (() => {})
		this.cancelCb_ = vnode.attrs.cancelCb || (() => {})
		// this.children_ = vnode.attrs.children
		// this.footer_ = vnode.attrs.footer
		this.showConfirmBtn_ = typeof vnode.attrs.showConfirmBtn === 'boolean' ? vnode.attrs.showConfirmBtn : false
		this.showCancelBtn_ = typeof vnode.attrs.showCancelBtn === 'boolean' ? vnode.attrs.showCancelBtn : false
		this.showCancelCross_ = typeof vnode.attrs.showCancelCross === 'boolean' ? vnode.attrs.showCancelCross : true
	}

	open() {
		const modal = document.getElementById(this.id_);
		modal.style.display = "block";
	}

	close() {
		const modal = document.getElementById(this.id_);
		modal.style.display = "none";
	}

	handleWrapperClick(e) {
		// console.log(e.target.querySelector('.custom-modal-content'));
		// const content = e.target.querySelector('.custom-modal-content')
		// content.style.animation = 'pulse .1s ease'
		// content.style.animation = 'none'
	}

	view(vnode) {
		return m(`#${this.id_}.custom-modal`, { onclick: e => this.handleWrapperClick(e) }, [
			m('.custom-modal-content.card', [

			vnode.attrs.header
				? m('.card-header.d-flex.justify-content-between.align-items-center.px-4', [
						// this.header_,
						m('.font-weight-bold', vnode.attrs.header ),
						this.showCancelCross_
							? m('i.fas.fa-times.custom-close-cross', { onclick: () => (this.cancelCb_)() })
							: null,
					])
				: null,

				vnode.attrs.children
					? m('.card-body.overflow-auto', [ vnode.attrs.children ])
					: null,

				m('.card-footer.d-flex.justify-content-end.p-3', [
					vnode.attrs.footer
						? m('', vnode.attrs.footer)
						: null,

					this.showCancelBtn_
						? m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => (this.cancelCb_)() }, 'Отмена')
						: null,

					this.showConfirmBtn_
						? m('button.btn.btn-outline-primary.ml-2', { type: 'button', onclick: () => (this.confirmCb_)() }, 'Принять')
						: null,
				]),

			])
		])
	}
}

export default CustomDialog