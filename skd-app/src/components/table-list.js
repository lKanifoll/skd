'use strict'
import m from 'mithril'
import validator from 'validator'
// import Status from '../status'
import ConfirmDialog from './confirm-dialog'
import StaffFloatingImage from './staff/staff-floating-image'

export default class TableList {
  constructor(vnode) {
  	this.dataTitle_ = []
  	this.dataRows_ = []
  	this.buttonGroup_ = []
  	this.loading_ = false
  }

  oninit(vnode) {
  	this.dataTitle_ = vnode.attrs.data_title
  	this.dataRows_ = vnode.attrs.data_rows || []
  	this.buttonGroup_ = vnode.attrs.button_group || []
  	this.loading_ = vnode.attrs.loading == undefined ? false : vnode.attrs.loading
  }

  onupdate(vnode) {
  	// console.log(this.dataTitle_ != vnode.attrs.data_title)
  	// console.log(this.dataRows_ != vnode.attrs.data_rows)
  	// console.log(this.dataRows_)
  	// console.log(vnode.attrs.data_title)
  	if(this.dataTitle_ != vnode.attrs.data_title || this.dataRows_ != vnode.attrs.data_rows) {
		this.oninit(vnode)
		m.redraw()
  	}
  }

  createTitleRow(row) {
  	// console.log(row)
  	// row.map(item => createCol(item))

  	return m('tr.thead-dark',{
  		}, [
  		row.map(item => m('th', {
  					class: item.setClass ? item.setClass : '',
  					...item.setAttr
  				}, item.display_name)
  			)]
  		)
  }
  createRow(row, idx) {
  	return m(`tr.${row.class}`, {
  		onclick: row.onclick_func,
      onmouseover: row.onmouseover_func ? row.onmouseover_func : () => {},
      onmouseleave: row.onmouseleave_func ? row.onmouseleave_func : () => {}
  	}, [ this.dataTitle_.map(item => {
        return m('td', {
        class: item.setClass ? item.setClass : '',
        ...item.setAttr
        }, row[item.name] )})
      ])
  }

  createCol(item) {
  	// console.log(item)
  	return m('td', item.display_name)
  }

  view() {
  	return m('div', [
  		m('.form-inline.mb-2', [
  			this.buttonGroup_.map(btn => m(`button.btn${btn.class}.mr-1`, {type: 'button', onclick: btn.onclick_func}, m(`i.fa${btn.icon}`)))
  		]),
      m('table.table.table-hover.table-sm', [
        this.createTitleRow(this.dataTitle_),
        this.dataRows_.map((item, idx) => { return this.createRow(item, idx)}),
        this.loading_ ?
          m('tr', m('td.text-center', { colspan: 9 }, m('.spinner-border.spinner-border-sm'))) : null
		  ])
  	])
  }
}