export default class Field {
  constructor(name, title, type, options) {
    this.name = name;
    this.title = title;
    this.type = type;
    this.options = options;
    this.defaultValue = (options && options.defaultValue)? options.defaultValue: '';
  }
}