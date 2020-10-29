'use strict'
import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import jquery from 'jquery'
import BasicControl from './basic-control'

export default class MultiSelect extends BasicControl {
  constructor() {
    super()
    this.expanded_ = false
    this.id_ = genUuid()
    this.newSelected_ = null
  }

  oncreate(vnode) {
    super.oncreate(vnode)
  }

  toggleCollapse() {
    this.expanded_ = !this.expanded_
    jquery('#' + this.id_).collapse('toggle')
  }

  removeFromSelection(option) {
    const model = this.opt_.model
    const prop = this.opt_.model_prop

    model[prop] = model[prop].filter(item => item !== option.value)
  }

  onNewAdded() {
    this.opt_.model[this.opt_.model_prop].push(this.newSelected_.value)
    this.newSelected_ = null
    m.redraw()
  }

  view(vnode) {
    super.oninit(vnode)

    this.opt_.options = this.opt_.options || []
    const selected = this.opt_.model[this.opt_.model_prop]
    const notSelected = this.opt_.options.filter(option => selected.every(item => item !== option.value))
    if (!this.newSelected_) {
      this.newSelected_ = notSelected.length ? notSelected[0] : null
    }
    return m('div', [
      m('span.text-center', { style: 'cursor: pointer' }, m('.text-center', { onclick: this.toggleCollapse.bind(this) }, [
        this.expanded_ ?
          [m('i.fas.fa-angle-double-up'), m('strong.mx-1', `${this.opt_.name} (${selected.length})`), m('i.fas.fa-angle-double-up')] :
          [m('i.fas.fa-angle-double-down'), m('strong.mx-1', `${this.opt_.name} (${selected.length})`), m('i.fas.fa-angle-double-down')]
      ])),
      m('.collapse.mt-1#' + this.id_, [
          m('ul.list-group.list-group-flush', {
            class: selected.length > 0 ? 'min-h' : ''
          }, [
            selected.map(value => {
              let optionLi = this.opt_.options.find(option => option.value == value)
              if (optionLi === undefined) {
                optionLi = {}
                optionLi.value = value
              }
              return m('li.list-group-item.form-inline.text-left', [
                m('button.btn.btn-outline-danger.mr-2', {
                  type: 'button',
                  onclick: this.removeFromSelection.bind(this, optionLi)
                }, m('i.far.fa-trash-alt')),
                m('span', { class: optionLi.name === undefined ? 'text-danger' : '' }, optionLi.name === undefined ? 'Ранее удалённая' : optionLi.name)
              ])
            })

          ]), // ul
  
          this.newSelected_ ?
            m('.text-left', m('.input-group', [
              m('.input-group-prepend', m('button.btn.btn-outline-success', {
                type: 'button',
                onclick: this.onNewAdded.bind(this)
              }, m('i.fa.fa-plus'))),
              m('select.custom-select', {
                value: this.newSelected_ ? this.newSelected_.value : '',
                onchange: event => this.newSelected_ = this.opt_.options.find(item => item.value === event.target.value)
              }, notSelected.map((option, idx) => {
                return m('option', { key: idx, value: option.value, selected: option.value === this.newSelected_.value }, option.name)
              }))
            ])) : null
      ]) // collapse
    ])
  }
}
