export default class Field {
  constructor(name, title, controlClass, options) {
    this.name = name
    this.title = title
    this.controlClass = controlClass
    this.options = options
    this.checked = false
  }
}
