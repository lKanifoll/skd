'use strict';
import m from 'mithril';

export default class ProgressBarControl {
  constructor() {
  }

  oninit(vnode) {
    this.progress = vnode.attrs.progress;
    this.completed = false;
    this.prevUid = '';
    this.log = [];
  }

  addZero(n) {
    let res = (n<10)?'0':'';
    return res+n;
  }

  getDateTime() {
    let d = new Date();
    let h = d.getHours();
    let m = d.getMinutes();
    let s = d.getSeconds();
    return `[${this.addZero(h)}:${this.addZero(m)}:${this.addZero(s)}] `;
  }
  
  view(vnode) {
    this.progress = vnode.attrs.progressOptions.progress;
    this.info = vnode.attrs.progressOptions.info;

    if (this.info && this.info.text && !this.completed && this.info.uid !== this.prevUid) {
      this.prevUid = this.info.uid;
      this.info.text = this.getDateTime() + this.info.text;
      this.log.push(this.info);
    }

    if (this.progress >= 100) {
      this.completed = true;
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
