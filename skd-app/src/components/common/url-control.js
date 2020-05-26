'use strict';
import m from 'mithril';

export default class UrlControl {
  constructor() {
  }
  oninit(vnode) {
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
  }
  view() {
    this.url = this.field.options.url;
    this.text = this.field.options.text;

    return m('.input-group.mb-1.d-flex', [
      m('.input-group-prepend', m('span.input-group-text', this.field.title)),
      (this.url)?
      m(`a[href=${this.url}]`, {
        class: 'form-control',
        oncreate: m.route.link
      }, this.text):
      m('.input-group-append.flex-grow-1', m('span.input-group-text.w-100', this.text)),
    ]);
  }
}
