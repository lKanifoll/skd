import m from 'mithril'
import Status from '../status'
import notification from '../../services/notification'
import Localized from '../../models/localiztion'

export default class BasicComponent {
  constructor() {
    this.localized_ = new Localized()
    this.status_ = new Status()
    this.componentName_ = 'basic_component'
    this.componentPath_ = ''
  }

  oninit() {}

  oncreate() {
    const element = document.getElementById(`${this.componentName_}_status`)
    if (element) { m.mount(element, this.status_) }
  }

  onupdate() {}

  onbeforeremove() {
    notification.clearAll()
  }

  onremove() {
    const element = document.getElementById(`${this.componentName_}_status`)
    if (element) { m.mount(element, null) }
  }

  onError(err, dsc = this.localized_.errorDataLoad) {
    if (err.status === 401) { m.route.set('/login', { redirect: this.componentPath_ ? this.componentPath_ : '/' }); return }
    this.status_.error = `${dsc}: ${err.message}`
  }

  componentView() {
  }

  view(vnode) {
    return m(this.componentName_, [
      m(`#${this.componentName_}_status`),
      this.componentView(vnode)
    ])
  }
}
