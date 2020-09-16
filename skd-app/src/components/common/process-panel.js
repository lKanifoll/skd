'use strict'
import m from 'mithril'

class ProcessPanel {
	constructor() {
		this.isStarted_ = false
		this.isPaused_ = false
		this.isStopped_ = false
	}

	oninit(vnode) {
		this.startCb_ = vnode.attrs.startCb
		this.pauseCb_ = vnode.attrs.pauseCb
		this.stopCb_ = vnode.attrs.stopCb
	}

	onupdate(vnode) {
	// 	console.log('this', this, '\nvnode', vnode)
	}

	start_() {
		this.isStarted_ = true;
		this.isPaused_ = false;
		this.isStopped_= false;
		(this.startCb_)()
	}

	pause_() {
		this.isPaused_ = true;
		(this.pauseCb_)()
	}

	stop_() {
		this.isStopped_ = true;
		this.isStarted_ = false;
		this.isPaused_ = false;
		(this.stopCb_)()
	}

	getProgressBar_(progress) {
		return m('.progress.mb-2', [
			m('.progress-bar.progress-bar-striped', {
				role: 'progressbar',
				style: `width: ${progress}%`,
				class: progress >= 100 ? 'bg-success' : 'progress-bar-animated'
			}, `${progress}%`),
		])
	}

	isPlayButton_(progress) {
		return this.isPaused_ || !progress
	}

	view(vnode) {
		const name = vnode.attrs.name
		const progress = vnode.attrs.progress
		const disabled = vnode.attrs.disabled
		// console.log('attrs', attrs)
		// console.log('this', this)
		return m('', [
				m(
					'.process-panel.form-inline.align-items-baseline',
					// { onsubmit: event => { event.preventDefault(); this.start_() } },
					[
						// start process button

							 m('.animation-wrapper', { style: { display: `${(!progress && name) ? 'inline' : 'none'}` } }, [
									m('button.btn.btn-outline-dark', {
										type: 'submit',
										onclick: e => this.start_(),
										disabled: disabled || this.isStarted_ || this.isPaused_ || progress === 100,
									}, name)
								]),
							 m('.animation-wrapper', { style: { display: `${(!progress && name) ? 'none' : 'inline'}` } }, [
								// pause/play button
									m('button.btn.btn-outline-dark.mr-2', {
										type: 'button',
										onclick: () => this.isPlayButton_(progress) ? this.start_() : this.pause_(),
										disabled: disabled || progress === 100
									}, this.isPlayButton_(progress) ? m('i.fa.fa-play') : m('i.fa.fa-pause')),
								// stop button
									m('button.btn.btn-outline-danger', {
										type: 'button',
										onclick: () => this.stop_(),
										disabled: disabled || !progress || this.isStopped_ || progress === 100,
									}, m('i.fa.fa-stop')),
								]),

						// progress bar
						progress !== undefined && m('.ml-3', { style: { flex: '1 1 auto' } }, [
							this.getProgressBar_(progress),
						]),
					]
				),

				vnode.children && m('.mt-2', vnode.children)

			])
		// ])
	}

}

export default ProcessPanel