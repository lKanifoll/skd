import BasicModel from './basic-model'

class TtExportConfigModel extends BasicModel {
  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/tt_export/configs' }

  constructor(data) {
    super(data)
    if (!data) {
      this.data_ = {
        ...this.data_,
        name: '',
        period: 'day',
        format: 'CSV',
        delimeter: ';',
        additional_field: '',
        outer_zones: [],
        inner_zones: [],
        staff_filter: []
      }
    }

    this.data_.format = this.data_.format || 'CSV'
    this.data_.staff_filter = this.data_.staff_filter || []
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get period() { return this.data_.period }

  /** @type {string} */
  get format() { return this.data_.format }

  /** @type {string} */
  get delimeter() { return this.data_.delimeter }

  /** @type {string[]} */
  get outer_zones() { return this.data_.outer_zones }

  /** @type {string[]} */
  get inner_zones() { return this.data_.inner_zones }

  get staff_filter() { return this.data_.staff_filter }

  /** @type {string} */
  get additional_field() { return this.data_.additional_field }

  // Setters

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /** @type {string[]} */
  set period(value) { this.data_.period = value }

  /** @type {string} */
  set format(value) { this.data_.format = value }

  /** @type {string} */
  set delimeter(value) { this.data_.delimeter = value }

  set staff_filter(value) { this.data_.staff_filter = value }

  /** @type {string} */
  set additional_field(value) { this.data_.additional_field = value }
}

export default TtExportConfigModel
