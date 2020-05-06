'use strict'
import m from 'mithril';

export default class ProgressBarControl {
  constructor() {
  }
  oninit(vnode) {
    this.progress = vnode.attrs.progress;
  }
  view(vnode) {
    this.progress = vnode.attrs.progressOptions.progress;
    this.info = vnode.attrs.progressOptions.info;

    return m('div', {style:(this.progress)?'':'display:none'}, [
      m('div', {
        style:(this.info)?'opacity:'+((this.progress>=100)?'0':'1'):'display:none', 
        class:(this.progress>=100)?'op-1-1':''
      }, this.info),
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
