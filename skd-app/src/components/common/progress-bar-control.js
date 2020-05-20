'use strict';
import m from 'mithril';

export default class ProgressBarControl {
  constructor() {
    console.log('progressbar constructor');
  }
  oninit(vnode) {
    this.progress = vnode.attrs.progress;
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
    console.log('view -> progress-bar-control');

    this.progress = vnode.attrs.progressOptions.progress;
    this.info = vnode.attrs.progressOptions.info;

    if (this.info && this.info.text) {
      this.info.text = this.getDateTime() + this.info.text;
      this.log.push(this.info);
    }

    return m('.progress-bar-control', {style:(this.progress)?'':'display:none'}, [
      (this.info)?
      m('.log-wrapper', m('.log', this.log.map(row => m('span', {class:(row&&row.error)?'error':''}, (row.text)?row.text:'')))):null,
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
