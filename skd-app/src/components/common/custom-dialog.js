'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'

class CustomDialog {
	constructor(vnode) {
		this.id_ = genUuid()
		this.handleKeys = e => {
			if(e.key === 'Escape') this.handleCancel()
			if(e.key === 'Enter') this.handleConfirm()
		}
	}

	oninit(vnode) {
		// this.header_ = vnode.attrs.header
		this.confirmCb_ = vnode.attrs.confirmCb || (() => {})
		this.cancelCb_ = vnode.attrs.cancelCb || (() => {})
		this.confirmRedirect_ = vnode.attrs.confirmRedirect
		this.cancelRedirect_ = vnode.attrs.cancelRedirect
		// this.body_ = vnode.attrs.body
		// this.footer_ = vnode.attrs.footer
		this.showConfirmBtn_ = typeof vnode.attrs.showConfirmBtn === 'boolean' ? vnode.attrs.showConfirmBtn : true
		this.showCancelBtn_ = typeof vnode.attrs.showCancelBtn === 'boolean' ? vnode.attrs.showCancelBtn : true
		this.showCancelCross_ = typeof vnode.attrs.showCancelCross === 'boolean' ? vnode.attrs.showCancelCross : true
		this.showFooter_ = typeof vnode.attrs.showFooter === 'boolean' ? vnode.attrs.showFooter : true
	}

	oncreate() {
		window.addEventListener('keyup', this.handleKeys)
	}

	onremove() {
		// console.log(vnode)
		window.removeEventListener('keyup', this.handleKeys)
	}

	redirect(path) {
		return m.route.set(path)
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

	handleConfirm() {
		(this.confirmCb_)()
		if(this.confirmRedirect_) this.redirect(this.confirmRedirect_)
	}

	handleCancel() {
		(this.cancelCb_)()
		if(this.cancelRedirect_) this.redirect(this.cancelRedirect_)
	}

	view(vnode) {
		return m(`#${this.id_}.custom-modal`, {	onclick: e => this.handleWrapperClick(e)	}, [
			m('.custom-modal-content.card', [

			vnode.attrs.header
				? m('.card-header.d-flex.justify-content-between.align-items-center.bg-white.px-4', [
						// this.header_,
						m('.font-weight-bold', vnode.attrs.header ),
						this.showCancelCross_
							? m('i.fas.fa-times.custom-close-cross', { onclick: () => this.handleCancel() })
							: null,
					])
				: null,

			vnode.attrs.body
				? m('.card-body.overflow-auto', [ vnode.attrs.body ])
				: null,

			this.showFooter_
				? m('.card-footer.d-flex.justify-content-end.bg-white.p-3', [
					vnode.attrs.footer
						? m('', vnode.attrs.footer)
						: null,

					this.showCancelBtn_
						? m('button.btn.btn-outline-secondary.ml-2', {
								type: 'button',
								onclick: () => this.handleCancel(),
							}, 'Отмена')
						: null,

					this.showConfirmBtn_
						? m('button.btn.btn-outline-primary.ml-2', {
								type: 'button',
								onclick: () => this.handleConfirm(),
						}, 'Принять')
						: null,
					])
				: null,
			])
		])
	}
}

export default CustomDialog