'use strict'
import m from 'mithril'
import Status from '../status'

export default class BasicComponent {
  constructor() {
    this.status_ = new Status()
    this.componentName_ = 'basic_component'
    this.componentPath_ = ''
  }

  oninit() {}

  oncreate() {
    const element = document.getElementById(this.componentName_ + '_status')
    if (element) { m.mount(element, this.status_) }
  }

  onremove() {
    const element = document.getElementById(this.componentName_ + '_status')
    if (element) { m.mount(element, null) }
  }

  onError(err, dsc = 'Ошибка при загрузке данных') {
    if (err.status === 401) { return m.route.set('/login', { redirect: this.componentPath_ ? this.componentPath_ : '/' }) }
    this.status_.error = `${dsc}: ${err.message}`
  }

  componentView() {
  }

  view(vnode) {
    return m(this.componentName_, [
      m('#' + this.componentName_ + '_status'),
      this.componentView(vnode)
    ])
  }
}
