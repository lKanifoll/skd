'use strict'
import m from 'mithril';
import TextControl from './text-control';
import ExpireControl from './expire-control';
import SelectControl from './select-control';

export default class FormControl {
  constructor() {
  }
  oninit(vnode) {
    this.field = vnode.attrs.field;
    this.obj = vnode.attrs.fieldObject;
  }
  view() {
    let control = null;
    let options = { field: this.field, fieldObject: this.obj };

    switch (this.field.type) {
      case 'text':
        control = m(TextControl, options);
        break;
      case 'select':
        control = m(SelectControl, options);
        break;
      case 'expire':
        control = m(ExpireControl, options);
        break;
      default:
        control = m(TextControl, options);
    }
    return control;
  }
}
