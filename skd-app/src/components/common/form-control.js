'use strict'
import m from 'mithril';
import TextControl from './text-control';
import SelectControl from './select-control';

export default class FormControl {
  constructor(vnode) {
    this.result = vnode.attrs.result;
    this.field = vnode.attrs.field;
  }
  view() {
    let control = null;
    let options = { field: this.field, result: this.result };

    switch (this.field.type) {
      case 'text':
        control = m(TextControl, options);
        break;
      case 'select':
        control = m(SelectControl, options);
        break;
      default:
        control = m(TextControl, options);
    }
    return control;
  }
}
