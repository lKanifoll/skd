import m from 'mithril'

export default class TableList {
  constructor() {
    this.dataTitle_ = []
    this.dataRows_ = []
    this.buttonGroup_ = []
    this.loading_ = false
    this.itemCounter_ = {}
  }

  oninit(vnode) {
    this.dataTitle_ = vnode.attrs.data_title
    this.dataRows_ = vnode.attrs.data_rows || []
    this.buttonGroup_ = vnode.attrs.button_group || []
    this.loading_ = vnode.attrs.loading === undefined ? false : vnode.attrs.loading
    this.itemCounter_ = vnode.attrs.itemCounter || {}
  }

  onupdate(vnode) {
    if (this.dataTitle_ !== vnode.attrs.data_title) {
      this.oninit(vnode)
      m.redraw()
    }
  }

  createTitleRow(row) {
    return m('tr.thead-dark', [
      row.map(item => m('th', {
        class: item.setClass || item.class || '',
        onclick: item.onclick_func || (() => {}),
        ...item.setAttr
      }, item.display_name))
    ])
  }

  createRow(row) {
    return m('tr', {
      class: row.class ? row.class : '',
      onclick: row.onclick_func ? row.onclick_func : () => {},
      onmouseover: row.onmouseover_func ? row.onmouseover_func : () => {},
      onmouseleave: row.onmouseleave_func ? row.onmouseleave_func : () => {}
    }, [this.dataTitle_.map(item => m('td', {
      class: item.setClass ? item.setClass : '',
      ...item.setAttr,
      ...row[item.name]?.setAttr
    }, row[item.name]?.name || row[item.name]))])
  }

  createCol(item) {
    return m('td', item.display_name)
  }

  view(vnode) {
    this.dataRows_ = vnode.attrs.data_rows || []
    return m('div', [
      m('.form-inline.mb-2', [
        this.buttonGroup_.map((btn, idx) => m(`button.btn${btn.class}.mr-1`, {
          key: idx,
          type: 'button',
          onclick: btn.onclick_func,
          title: btn.title
        }, m(`i.fa${btn.icon}`))),
        m('span.font-weight-bold.mb-2.mt-2', { style: 'white-space: nowrap; flex-grow: 1; text-align: right;' },
          this.itemCounter_.text ? `${this.itemCounter_.text}: ${this.itemCounter_.counter}` : '')
      ]),
      m('.overflow-auto-x', m('table.table.table-hover.table-sm', [
        this.createTitleRow(this.dataTitle_),
        this.dataRows_.map((item, idx) => this.createRow(item, idx)),
        this.loading_ ? m('tr', m('td.text-center', { colspan: 9 }, m('.spinner-border.spinner-border-sm'))) : null
      ]))
    ])
  }
}
