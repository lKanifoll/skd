export default class Field {
  constructor(name, title, controlClass, options, secondControl) {
    this.name = name
    this.title = title
    this.controlClass = controlClass
    this.options = options
    this.checked = false
    this.second = secondControl || null
  }
}
