'use strict'
import m from 'mithril'

export default class ProgressBar {
    constructor() {
        this.progress_ = 0
        this.stage_ = ''
    }
    oninit(vnode) {
        this.progress_ = vnode.attrs.progress
        this.stage_ = vnode.attrs.stage
    }

    onupdate(vnode) {
        if (this.progress_ != vnode.attrs.progress) {
            this.progress_ = vnode.attrs.progress
        }
        if (this.stage_ != vnode.attrs.stage) {
            this.stage_ = vnode.attrs.stage
        }
    }

    view() {
        return m('.progress', {style: 'position: relative'}, [
            m('.progress-bar', {
                role: 'progressbar',
                class: this.progress_ == 100 ? 'bg-success' : 'process',
                style: `width: ${this.progress_}%`
            }),
            m('.progress-bar-info', m('span', {
                class: this.progress_ < 50 ? 'black' : 'light'
            }, this.stage_ ? this.progress_+'% - '+this.stage_ : this.progress_+'%'))
          ])
    }
}