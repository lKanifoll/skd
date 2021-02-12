import m from 'mithril'
import jquery from 'jquery'
import { DateTime } from 'luxon'
import Util from '../../utils/util'
import TemporaryAccessModel from '../../models/temporary-access'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import StaffModel from '../../models/staff'
import BasicComponent from '../common/basic-component'
import DateTimeInput from '../date-time/date-time-input'
import DropdownInputSearch from '../dropdown-input-search'
import AccessEventModel from '../../models/access-event'

const MAX_USERS_IN_LIST = 8

class TemporaryAccess extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'tmp_access'
    this.componentPath_ = '/admin/tmp_access'

    this.accessPointsList_ = []
    this.eventsType_ = AccessEventModel.TYPE

    this.accessCards_ = []
    this.newAccessCard_ = {
      model: new TemporaryAccessModel(),
      employeeName: '',
      accessPoints: [],
      staffSearch: {
        staff: [],
        count: 0,
        isLoading: false
      },
      isNew: true
    }
  }

  async oninit() {
    super.oninit()

    AccessPointsFactory.loadAll()
      .then(points => {
        this.accessPointsList_ = points
        return TemporaryAccessModel.loadAll()
      })
      .then(models => {
        models.forEach(async model => {
          const emp = await StaffModel.load(model.user_uuid)
          this.accessCards_.push({
            model,
            accessPoints: this.accessPointsList_
              .filter(point => model.access_points.some(modelPoint => point.uuid === modelPoint))
              .map(point => ({ val: point.uuid, title: point.name })),
            employeeName: emp.full_name,
            staffSearch: {
              staff: [],
              count: 0,
              isLoading: false
            }
          })
        })
      })
  }

  onUpdateAccessCard(accessCard) {
    try {
      accessCard.model.save()
    } catch (err) {
      this.onError(err, 'Ошибка при обновлении пропуска')
    }
  }

  onAddAccessCard(accessCard) {
    try {
      accessCard.model.create()

      const cardClone = { ...accessCard }
      cardClone.isNew = false
      cardClone.accessPoints = JSON.parse(JSON.stringify(accessCard.accessPoints))
      cardClone.staffSearch = {
        staff: [],
        count: 0,
        isLoading: false
      }
      this.accessCards_.push(cardClone)

      this.newAccessCard_ = {
        model: new TemporaryAccessModel(),
        employeeName: '',
        accessPoints: [],
        staffSearch: {
          staff: [],
          count: 0,
          isLoading: false
        },
        isNew: true
      }
    } catch (err) {
      this.onError(err, 'Ошибка при создании пропуска')
    }
  }

  onDeleteAccessCard(accessCard) {
    try {
      accessCard.model.delete()
      const index = this.accessCards_.findIndex(card => card.model.uuid === accessCard.model.uuid)
      this.accessCards_.splice(index, 1)
    } catch (err) {
      this.onError(err, 'Ошибка при удалении пропуска')
    }
  }

  async onUserSearch(accessCard) {
    const searchState = accessCard.staffSearch
    const [surname, name] = accessCard.employeeName.trim().split(' ')
    const search = { surname, name }
    searchState.isLoading = true

    try {
      const res = await StaffModel.search(search, MAX_USERS_IN_LIST)
      searchState.staff = res.staff.slice(0)
      searchState.count = res.count

      searchState.isLoading = false
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: this.componentPath_ }); return }
      this.onError(err, 'Ошибка поиска')
      searchState.isLoading = false
    }
  }

  createUserImport(accessCard) {
    const tmpAccess = accessCard.model
    const searchState = accessCard.staffSearch

    const dd = jquery(`#staff_select_dropdown-${tmpAccess.uuid}`)
    dd.on('shown.bs.dropdown', m.redraw)
    dd.on('hidden.bs.dropdown', m.redraw)

    return m('form.flex-grow-1', { onsubmit: event => { event.preventDefault(); this.onAddUser() } }, [
      m('.input-group', [
        m(`#staff_select_dropdown-${tmpAccess.uuid}.flex-grow-1`, [
          m(`input.form-control#staff_select_input-${tmpAccess.uuid}`, {
            type: 'text',
            'aria-expanded': false,
            'data-toggle': 'dropdown',
            value: accessCard.employeeName,
            autocomplete: 'off',
            required: true,
            oninput: event => {
              accessCard.employeeName = event.target.value.split(' ').map(word => Util.capFirst(word)).join(' ')
              if (accessCard.employeeName.length) {
                this.onUserSearch(accessCard)
              }
            }
          }),
          m(`.dropdown-menu.shadow#staff_select_dropdown_menu-${tmpAccess.uuid}`, { type: 'button' }, [
            searchState.staff.map(employee => m('a.dropdown-item[href=#]', {
              class: employee.user_uuid ? 'disabled' : '',
              onclick: event => {
                event.preventDefault()
                tmpAccess.user_uuid = employee.uuid
                accessCard.employeeName = employee.full_name
              }
            }, employee.full_name)),
            searchState.count > MAX_USERS_IN_LIST
              ? m('a.dropdown-item.disabled[href=#].text-center', {
                onclick: event => { event.preventDefault() }
              }, '...')
              : null,
            searchState.isLoading
              ? m('a.dropdown-item.[href=#].text-center', {
                onclick: event => event.preventDefault()
              }, m('.spinner-border.spinner-border-sm.text-primary'))
              : null
          ])
        ]) // dropdown
      ]), // input-group
    ]) // form
  }

  createAccessCard(accessCard) {
    const tmpAccess = accessCard.model

    return m('.card', [
      m('.card-body.d-flex.justify-content-between', [
        m('.col-auto.d-flex', [
          this.createUserImport(accessCard)
        ]),

        m('.col-2.d-flex', [
          m(DateTimeInput, {
            date_time: DateTime.fromFormat(tmpAccess.interval_from, 'H:mm'),
            mode: 'time',
            has_limit: true,
            max_date_time: DateTime.fromFormat(tmpAccess.interval_to, 'H:mm'),
            on_change: dt => { tmpAccess.interval_from = dt.toFormat('H:mm') }
          }),
          m('span.input-group-text.bg-light', { style: 'cursor: default' }, '-'),
          m(DateTimeInput, {
            date_time: DateTime.fromFormat(tmpAccess.interval_to, 'H:mm'),
            mode: 'time',
            has_limit: true,
            min_date_time: DateTime.fromFormat(tmpAccess.interval_from, 'H:mm'),
            on_change: dt => { tmpAccess.interval_to = dt.toFormat('H:mm') }
          })
        ]),

        m('.col-2', m(DateTimeInput, {
          date_time: DateTime.fromFormat(tmpAccess.date, 'dd.MM.yyyy'),
          mode: 'date',
          on_change: dt => {
            tmpAccess.date = dt < DateTime.local()
              ? DateTime.local().toFormat('dd.MM.yyyy')
              : dt.toFormat('dd.MM.yyyy')
          }
        })),

        // TODO если выбрать точку прохода, а потом сделать поиск по ней, она будет предложена на выбор еще раз и в случае выбора добавится еще раз
        m('.col-3.mb-2.mb-xl-0', { style: this.eventsType_ !== 'access' ? 'display: none' : '' }, m(DropdownInputSearch, {
          input_label_: 'Точки прохода',
          func_mode_: 'searchInput, multiselect',
          optionsList: this.accessPointsList_,
          val_cell: 'uuid',
          title_cell: 'name',
          current_value: accessCard.accessPoints,
          on_input_cb_2: value => {
            accessCard.accessPoints = value
            accessCard.model.access_points = value.map(val => val.val)
          },
          accept_new_values: true
        })),

        m('.col-2.d-flex.justify-content-end', [
          accessCard.isNew
            ? m('button.btn.btn-outline-success.mr-2',
              {
                onclick: () => { this.onAddAccessCard(accessCard) },
                disabled: !tmpAccess.user_uuid
              },
              m('i.fa.fa-plus'))
            : [
              m('button.btn.btn-outline-secondary.mr-2',
                {
                  onclick: () => { this.onUpdateAccessCard(accessCard) },
                  disabled: !tmpAccess.user_uuid
                },
                m('i.fa.fa-save')),
              m('button.btn.btn-outline-danger', { onclick: () => { this.onDeleteAccessCard(accessCard) } }, m('i.fa.fa-trash-alt')),
            ]
        ])
      ])
    ])
  }

  componentView() {
    return m('', [
      m('.col-11', [
        this.accessCards_.map(card => m('.mb-2', this.createAccessCard(card))),
        this.createAccessCard(this.newAccessCard_),
      ]),
    ])
  }
}

export default TemporaryAccess
