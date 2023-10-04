import m from 'mithril'
import { DateTime } from 'luxon'
import DateTimeInput from './date-time/date-time-input'

class AccessProfileDateInput {
  static createDateTimeInput(label, profile, type) {
    return m('.input-group.flex-nowrap.d-flex.align-items-center.ml-1',
      { style: 'background-color:#e9ecef' },
      m('span.pl-1.pr-1', { style: 'cursor: default;padding:0.23rem 0;border-right: 1px solid #ced4da;font-size:0.9rem' }, label),
      m(DateTimeInput, {
        date_time: DateTime.fromMillis(+profile[type]),
        max_date_time: profile.to,
        min_date_time: profile.from,
        additional_style: 'cursor:pointer;border:none;height:65%;background-color:#e9ecef;font-size:0.9rem;padding-bottom:0;padding-top:0',
        on_change: dt => { profile[type] = dt.set({ seconds: 0 }).toMillis().toString() }
      }))
  }

  static createTimeControl(profile) {
    return m('.input-group.mt-1.mb-3.flex-nowrap.align-items-center',
      m('.input-group-prepend.d-flex',
        m('.input-group-text', 'Время действия')),
      m('.input-group.flex-nowrap.align-items-center.pr-1',
        {
          style: 'height: 100%;border: 1px solid #ced4da;padding: 0.21rem 0',
        },
        this.createDateTimeInput('с', profile, 'from'),
        m('span.mr-1.ml-1', { style: 'cursor: default;' }, '-'),
        m('.input-group.flex-nowrap.d-flex.align-items-center',
          {
            style: 'cursor:pointer;background-color:#e9ecef',
            onclick: profile.to === 'UNLIMITED' || !profile.to ? () => {
              profile.to = DateTime.local().plus({ days: 3 }).toMillis().toString()
            } : {}
          },
          profile.to === 'UNLIMITED' || !profile.to
            ? m('.flex-nowrap.d-flex.align-items-center',
              m('span.ml-1.pl-1.pr-1', {
                style: 'cursor: default;padding:0.23rem 0;border-right: 1px solid #ced4da;font-size:0.9rem'
              }, 'по'),
              m('.ml-3', {
              }, ''))
            : this.createDateTimeInput('по', profile, 'to'))),

      profile.to === 'UNLIMITED' || !profile.to
        ? m('button.ml-2', {
          class: 'button btn btn-outline-success',
          style: 'width: 2.5rem',
          onclick: (event) => {
            event.preventDefault()
            profile.to = DateTime.local().plus({ days: 3 }).toMillis().toString()
          }
        },
        m('i.fas.fa-plus'))
        : m('button.ml-2', {
          class: 'button btn btn-outline-danger',
          style: 'width: 2.9rem',
          onclick: (event) => {
            event.preventDefault()
            profile.to = 'UNLIMITED'
          }
        }, m('i.fas.fa-times')))
  }
}

export default AccessProfileDateInput
