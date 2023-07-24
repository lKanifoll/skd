import m from 'mithril'
import { DateTime } from 'luxon'
import BasicControl from './basic-control'
import DateTimeInput from '../../date-time/date-time-input'

/**
 * Контрол для отображения и задания даты действия иентификатора.
 * @class DateInput
 * @extends BasicControl
 * @alias DateInput
 * */
class DateInput extends BasicControl {
  view(vnode) {
    super.oninit(vnode)

    return m('.input-group.mb-1', [m('.input-group-prepend', m('span.input-group-text', this.opt_.label)),
      m(DateTimeInput, {
        date_time: DateTime.fromMillis(this.opt_.model[this.opt_.model_prop]),
        on_change: dt => {
          this.opt_.model[this.opt_.model_prop] = this.opt_.model_prop === 'active_to' ? dt.endOf('day').toMillis() : dt.toMillis()
        },
        mode: 'date',
        min_date_time: this.opt_.model[this.opt_.min_date],
        max_date_time: this.opt_.model[this.opt_.max_date]
      })])
  }
}

export default DateInput
