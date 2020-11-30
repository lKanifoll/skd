class LogMessage {
  constructor(args, type, styleClass) {
    this.availableTypes_ = ['info', 'success', 'warning', 'error']
    this.text_ = args[0]
    this.group_ = typeof args[1] === 'string' ? args[1] : undefined

    this.options_ = undefined
    if (typeof args[1] === 'object' && args[1] !== null) {
      this.options_ = { ...args[1] }
    } else if (typeof args[2] === 'object' && args[2] !== null) {
      this.options_ = { ...args[2] }
    }

    this.type_ = this.availableTypes_.some(t => t === type) ? type : this.availableTypes_[0]
    this.styleClass_ = styleClass || ''
  }

  // текст сообщения
  set text(val) {
    if (typeof val === 'string') { this.text_ = val }
  }

  // группа сообщений. если подряд идут сообщения с одинаковой группой, то они объединяются в одну группу с выпадающим списком
  set group(val) {
    if (typeof val === 'string') { this.group_ = val }
  }

  // необязательный объект опций. Сейчас есть только onclick
  set options(val) {
    if (typeof val === 'object' && val !== null) { this.group_ = val }
  }

  // тип сообщения. Доступны 'error', 'warning', 'info', 'success'
  set type(val) {
    if (this.availableTypes_.some(type => type === val)) { this.type_ = val }
  }

  // bootstrap css стиль с точкой в начале
  set styleClass(val) { this.styleClass_ = val }

  get text() { return this.text_ }

  get group() { return this.group_ }

  get options() { return this.options_ }

  get type() { return this.type_ }

  get styleClass() { return this.styleClass_ }
}

export default LogMessage
