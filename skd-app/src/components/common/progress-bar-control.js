'use strict'
import m from 'mithril'
import { DateTime } from 'luxon'

export default class ProgressBarControl {
  constructor() {
  }

  oninit(vnode) {
    this.progress = vnode.attrs.progress
    this.completed = false
    this.prevUid = ''
    this.log = []
  }

  view(vnode) {
    this.progress = vnode.attrs.progressOptions.progress
    this.info = vnode.attrs.progressOptions.info

    if (this.info && this.info.text && !this.completed && this.info.uid !== this.prevUid) {
      this.prevUid = this.info.uid
      this.info.text = DateTime.local().toFormat('[HH:mm:ss] ') + this.info.text
      this.log.push(this.info)
    }

    if (this.progress >= 100) {
      this.completed = true
    }

    return m('.progress-bar-control', {
      style: (this.progress) ? '' : 'display:none'
    }, [
      (this.info) ?
      m('.log-wrapper',
        m('.log', this.log.map(row =>
          m('span', {
            class: (row && row.isError) ? 'error' : ''
          },
            (row.text) ? ((row.url) ?
              m(`a[href=${row.url}]`, { target: '_blank' }, row.text) : row.text)
              : ''
          )
        ))) : null,
      m('.progress.mt-2', [
        m('.progress-bar.progress-bar-striped', {
          role: 'progressbar',
          style: `width: ${this.progress}%`,
          class: this.progress >= 100 ? 'bg-success' : 'progress-bar-animated'
        }, `${this.progress}%`)
      ])
    ])
  }
}
