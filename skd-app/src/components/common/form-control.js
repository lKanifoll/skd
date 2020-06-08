'use strict'
import m from 'mithril'
// import TextControl from './text-control'
// import ExpireControl from './expire-control'
// import SelectControl from './select-control'
// import DropdownControl from './dropdown-control'
// import ChecklistControl from './checklist-control'
// import UrlControl from './url-control'

export default class FormControl {
  constructor() {
  }

  oninit(vnode) {
    this.field = vnode.attrs.field
    this.obj = vnode.attrs.fieldObject
  }

  onupdate(vnode) {
    if (this.field !== vnode.attrs.field || this.obj !== vnode.attrs.fieldObject) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  view() {
    return null
  }

  //   let control = null
  //
  //   let options = {
  //     field: this.field,
  //     fieldObject: this.obj,
  //     isSelectable: vnode.attrs.isSelectable
  //   }
  //
  //   switch (this.field.type) {
  //     case 'text':
  //       control = m(TextControl, options)
  //       break
  //     case 'select':
  //       control = m(SelectControl, options)
  //       break
  //     case 'expire':
  //       control = m(ExpireControl, options)
  //       break
  //     case 'dropdown':
  //       control = m(DropdownControl, options)
  //       break
  //     case 'checklist':
  //       control = m(ChecklistControl, options)
  //       break
  //     case 'url':
  //       control = m(UrlControl, options)
  //       break
  //     default:
  //       control = m(TextControl, options)
  //   }
  //   return control
  // }
}
