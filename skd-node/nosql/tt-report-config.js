/**
 * Apb report config module
 * @module nosql/tt-report-config
 * @see TtReportConfigModel
 */

const path = require('path')
const TtExportConfigModel = require(path.join(__dirname, './tt-export-config'))

class TtReportConfigModel extends TtExportConfigModel {

  /**
   * @typedef TtReportConfigModel.ReportParameters
   * @property {string} period                - export events in period
   * @property {string} name                  - user defined name
   * @property {string[]} outer_zones         - zones moving to which is interpreted as exit, from - entrance
   * @property {string[]} inner_zones         - zones moving to which is interpreted as entrance, from - exit
   * @property {object[]} [staff_filter]      - staff filter
   * @property {string} work_start_time       - work day start time
   * @property {string} work_end_time         - work day end time
   * @property {string} work_day_length_min   - work day length in minutes
   * @property {string} [time_zone_offset]    - time zone offset to return events in
   */

   /** @type {string} */
  static get CONFIG_TYPE() { return 'report' }
  /** @type {string} */
  static get DEFAULT_FORMAT() { return 'JSON' }

  /** @type {string} */
  get audit_name() { return 'Конфигурация отчёта УРВ ' + this.data_.name }

  /**
   * Get configuration as JSON object
   * @return {TtReportConfigModel.ReportParameters} - configuration as JSON object
   */
  json() {
    const ret = super.json()
    ret.work_day_length_min = Number.parseInt(ret.work_day_length_min, 10)
    if (ret.time_zone_offset) { ret.time_zone_offset = Number.parseInt(ret.time_zone_offset, 10) }
    if (ret.count_time_mode) { ret.count_time_mode = ret.count_time_mode === 'true' }
    if (ret.lunch_break_mode) { ret.lunch_break_mode = ret.lunch_break_mode === 'true' }
    if (ret.use_zones) { ret.use_zones = ret.use_zones === 'true' }
    if (ret.lunch_calc_day_end) { ret.lunch_calc_day_end = ret.lunch_calc_day_end === 'true' }

    return ret
  }
}

module.exports = TtReportConfigModel
