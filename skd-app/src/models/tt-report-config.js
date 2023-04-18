import { DateTime } from 'luxon'
import BasicModel from './basic-model'

class TtReportConfigModel extends BasicModel {
  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/tt_report/configs' }

  constructor(data) {
    super(data)
    if (!data) {
      this.data_ = {
        ...this.data_,
        name: '',
        period: 'day',
        outer_zones: [],
        inner_zones: [],
        staff_filter: [],
        work_start_time: '09:00',
        work_end_time: '17:00',
        work_day_length_min: 8 * 60,
        lunch_break_mode: false,
        lunch_break: '',
        count_time_mode: false,
        use_zones: false,
        lunch_calc_day_end: false
      }
    }

    let dt = DateTime.fromFormat(this.data_.work_start_time, 'HH:mm')
    if (!dt.isValid) { this.data_.work_start_time = '09:00' }
    dt = DateTime.fromFormat(this.data_.work_end_time, 'HH:mm')
    if (!dt.isValid) { this.data_.work_end_time = '17:00' }
    this.data_.work_day_length_min = this.data_.work_day_length_min || (8 * 60)

    this.data_.staff_filter = this.data_.staff_filter || []
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {string} */
  get name() { return this.data_.name }

  /** @type {string} */
  get period() { return this.data_.period }

  /** @type {string[]} */
  get outer_zones() { return this.data_.outer_zones }

  /** @type {string[]} */
  get inner_zones() { return this.data_.inner_zones }

  /** @type {object} */
  get staff_filter() { return this.data_.staff_filter }

  /** @type {string} */
  get work_start_time() { return this.data_.work_start_time }

  /** @type {string} */
  get work_end_time() { return this.data_.work_end_time }

  /** @type {number} */
  get work_day_length_min() { return this.data_.work_day_length_min }

  /** @type {string} */
  get lunch_break_mode() { return this.data_.lunch_break_mode }

  /** @type {string} */
  get lunch_break() { return this.data_.lunch_break }

  /** @type {string} */
  get count_time_mode() { return this.data_.count_time_mode }

  /** @type {string} */
  get use_zones() { return this.data_.use_zones }

  /** @type {string} */
  get lunch_calc_day_end() { return this.data_.lunch_calc_day_end }

  // Setters

  /** @type {string} */
  set name(value) { this.data_.name = value }

  /** @type {string[]} */
  set period(value) { this.data_.period = value }

  /** @type {string[]} */
  set staff_filter(value) { this.data_.staff_filter = value }

  /** @type {string} */
  set work_start_time(value) { this.data_.work_start_time = value }

  /** @type {string} */
  set work_end_time(value) { this.data_.work_end_time = value }

  /** @type {number} */
  set work_day_length_min(value) { this.data_.work_day_length_min = value }

  /** @type {string} */
  set lunch_break_mode(value) { this.data_.lunch_break_mode = value }

  /** @type {string} */
  set lunch_break(value) { this.data_.lunch_break = value }

  /** @type {string} */
  set count_time_mode(value) { this.data_.count_time_mode = value }

  /** @type {string} */
  set use_zones(value) { this.data_.use_zones = value }

  /** @type {string} */
  set lunch_calc_day_end(value) { this.data_.lunch_calc_day_end = value }
}

export default TtReportConfigModel
