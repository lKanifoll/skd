import m from 'mithril'
import jquery from 'jquery'
import { DateTime } from 'luxon'
import Util from '../../utils/util'
import TemporaryAccessModel from '../../models/temporary-access'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import StaffModel from '../../models/staff'
import AccessEventModel from '../../models/access-event'
import ImageModel from '../../models/image'
import BasicComponent from '../common/basic-component'
import DateTimeInput from '../date-time/date-time-input'
import DropdownInputSearch from '../dropdown-input-search'
import NoPhotoImage from '../../../images/no-photo.jpg'
import TableViewToggle from '../common/table-view-toggle'

const MAX_USERS_IN_LIST = 8

class TemporaryAccess extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'tmp_access'
    this.componentPath_ = '/admin/tmp_access'

    this.accessPointsList_ = []
    this.eventsType_ = AccessEventModel.TYPE
    this.isTableView_ = TableViewToggle.getStorageValue('temporary_access_table_view')

    this.accessCards_ = []
    this.newAccessCard_ = {
      model: new TemporaryAccessModel(),
      employeeName: '',
      photo: '',
      accessPoints: [],
      staffSearch: {
        staff: [],
        count: 0,
        isLoading: false
      },
      isNew: true
    }

    this.filters_ = {
      employeeName: '',
      employeeUuid: '',
      date: '',
      staffSearch: {
        staff: [],
        count: 0,
        isLoading: false
      }
    }
  }

  async oninit() {
    super.oninit()

    AccessPointsFactory.loadAll()
      .then(points => {
        this.accessPointsList_ = points
        return TemporaryAccessModel.loadAll()
      })
      .then(async models => {
        await this.addAccessCards(models)
      })
      .catch(err => {
        this.onError(err, 'Ошибка при загрузке')
      })
  }

  onUpdateAccessCard(accessCard) {
    try {
      accessCard.model.save()
    } catch (err) {
      this.onError(err, 'Ошибка при обновлении пропуска')
    }
  }

  onSaveAccessCard(accessCard) {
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

      this.clearNewCard()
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

  clearNewCard() {
    this.newAccessCard_ = {
      model: new TemporaryAccessModel(),
      employeeName: '',
      accessPoints: [],
      staffSearch: {
        staff: [],
        count: 0,
        isLoading: false
      },
      photo: '',
      isNew: true
    }
  }

  clearFilters() {
    const filters = this.filters_

    filters.employeeName = ''
    filters.employeeUuid = ''
    filters.date = ''
    filters.staffSearch = {
      staff: [],
      count: 0,
      isLoading: false
    }

    TemporaryAccessModel.loadAll()
      .then(async models => {
        this.accessCards_ = []
        await this.addAccessCards(models)
      })
      .catch(err => {
        this.onError(err, 'Ошибка при загрузке')
      })
  }

  async addAccessCards(models) {
    models.forEach(async tmpAccess => {
      const accessCard = {
        model: tmpAccess,
        accessPoints: this.accessPointsList_
          .filter(point => tmpAccess.access_points.some(modelPoint => point.uuid === modelPoint))
          .map(point => ({ val: point.uuid, title: point.name })),
        employeeName: '',
        staffSearch: {
          staff: [],
          count: 0,
          isLoading: false
        },
        photo: '',
      }

      this.accessCards_.push(accessCard)
      const emp = await StaffModel.load(tmpAccess.user_uuid)
      accessCard.employeeName = emp.full_name
      await this.setPhoto(accessCard)
    })
  }

  async setPhoto(accessCard) {
    let photo
    try {
      photo = await ImageModel.load(accessCard.model.user_uuid)
      accessCard.photo = photo
    } catch (err) {
      if (err.status === 404) {
        accessCard.photo = ''
      } else { this.onError(err) }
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

  createHeader() {
    const state = this.filters_
    const searchState = state.staffSearch
    const dd = jquery('#staff_filter_dropdown')

    dd.on('shown.bs.dropdown', m.redraw)
    dd.on('hidden.bs.dropdown', m.redraw)

    return m('nav.navbar.sticky-top.justify-content-between.bg-light.p-3.mb-3.shadow-sm', [
      m('.d-flex.align-items-center', [
        m('.mr-3', m('i.fas.fa-filter')),

        m('form.mr-2', [
          m('.input-group', [
            m('#staff_filter_dropdown', [
              m('input.form-control#staff_filter_input', {
                type: 'text',
                'aria-expanded': false,
                'data-toggle': 'dropdown',
                value: state.employeeName,
                autocomplete: 'off',
                placeholder: 'Фильтр по сотруднику',
                required: true,
                oninput: event => {
                  state.employeeName = event.target.value.split(' ').map(word => Util.capFirst(word)).join(' ')
                  if (state.employeeName.length) {
                    this.onUserSearch(state)
                  }
                }
              }),
              m('.dropdown-menu.shadow#staff_filter_dropdown_menu', { type: 'button' }, [
                searchState.staff.map(employee => m('a.dropdown-item[href=#]', {
                  class: employee.user_uuid ? 'disabled' : '',
                  onclick: event => {
                    event.preventDefault()
                    state.employeeUuid = employee.uuid
                    state.employeeName = employee.full_name
                    let promise
                    if (state.date) {
                      promise = TemporaryAccessModel.loadByUserAndDate(employee.uuid, state.date)
                    } else {
                      promise = TemporaryAccessModel.loadByUser(employee.uuid)
                    }
                    promise.then(async models => {
                      this.accessCards_ = []
                      await this.addAccessCards(models)
                    })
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
        ]), // form

        m('.mr-2', m(DateTimeInput, {
          date_time: state.date ? DateTime.fromFormat(state.date, 'dd.MM.yyyy') : undefined,
          mode: 'date',
          placeholder: 'Фильтр по дате',
          on_change: dt => {
            state.date = dt.toFormat('dd.MM.yyyy')
            let promise
            if (state.employeeUuid) {
              promise = TemporaryAccessModel.loadByUserAndDate(state.employeeUuid, state.date)
            } else {
              promise = TemporaryAccessModel.loadByDate(state.date)
            }
            promise.then(async models => {
              this.accessCards_ = []
              await this.addAccessCards(models)
            })
          }
        })),

        m('button.btn.btn-outline-secondary.mr-2',
          {
            onclick: () => { this.clearFilters() },
          },
          'Убрать фильтры'),
      ]),

      m(TableViewToggle, {
        model: this,
        model_prop: 'isTableView_',
        storageKey: 'temporary_access_table_view'
      }),
    ])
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
                this.setPhoto(accessCard)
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

  createDateInput(accessCard) {
    const tmpAccess = accessCard.model

    return m(DateTimeInput, {
      date_time: DateTime.fromFormat(tmpAccess.date, 'dd.MM.yyyy'),
      mode: 'date',
      on_change: dt => {
        tmpAccess.date = dt < DateTime.local()
          ? DateTime.local().toFormat('dd.MM.yyyy')
          : dt.toFormat('dd.MM.yyyy')
      }
    })
  }

  createTimeImport(accessCard) {
    const tmpAccess = accessCard.model

    return m('.d-flex', [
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
    ])
  }

  createAccessPointsInput(accessCard) {
    return m(
      '',
      { style: `${this.eventsType_ !== 'access' ? 'display: none;' : ''} min-width: 300px;` },
      [
        m(DropdownInputSearch, {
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
        })
      ]
    )
  }

  createCardButtons(accessCard) {
    const tmpAccess = accessCard.model

    return accessCard.isNew
      ? m('button.btn.btn-outline-success',
        {
          onclick: () => { this.onSaveAccessCard(accessCard) },
          disabled: !tmpAccess.user_uuid
        }, m('i.fa.fa-plus'))
      : [
        m('button.btn.btn-outline-secondary.mr-2',
          {
            onclick: () => { this.onUpdateAccessCard(accessCard) },
            disabled: !tmpAccess.user_uuid
          },
          m('i.far.fa-save')),
        m('button.btn.btn-outline-danger', { onclick: () => { this.onDeleteAccessCard(accessCard) } }, m('i.fa.fa-trash-alt')),
      ]
  }

  createAccessCard(accessCard) {
    const tmpAccess = accessCard.model

    return m('.card.shadow-sm', { style: 'min-width: 550px' }, [
      m('.card-header.d-flex.justify-content-end', this.createCardButtons(accessCard)),
      m('.card-body.d-flex', [
        m('.mr-3', {
          onclick: () => {
            if (tmpAccess.user_uuid) {
              m.route.set(`/employee/${tmpAccess.user_uuid}`)
            }
          }
        }, [
          m('img', {
            style: `width: 240px; height: 160px; ${tmpAccess.user_uuid ? 'cursor: pointer;' : ''}`,
            src: accessCard.photo ? accessCard.photo.image_data : NoPhotoImage
          }),
        ]),

        m('.d-flex.flex-column.justify-content-between', { style: 'min-width: 250px' }, [
          m('.mb-2', [
            m('.mb-2', this.createUserImport(accessCard)),

            m('.mb-2.d-flex', [
              m('.w-50.mr-2', this.createDateInput(accessCard)),
              m('.w-50', this.createTimeImport(accessCard))
            ]),

            // TODO если выбрать точку прохода, а потом сделать поиск по ней, она будет предложена на выбор еще раз и в случае выбора добавится еще раз
            m('.mb-2', this.createAccessPointsInput(accessCard)),
          ])
        ]),
      ])
    ])
  }

  createTable() {
    return m('ul.list-group.list-group-flush.mb-4', [
      this.accessCards_.map(accessCard => this.createTableRow(accessCard)),
      this.createTableRow(this.newAccessCard_)
    ])
  }

  createTableRow(accessCard) {
    return m('li.list-group-item',
      [
        m('.form-inline.justify-content-between', [
          m('.form-inline.col', [
            m('.form-group.mr-3.my-1', this.createUserImport(accessCard)),

            m('.form-group.mr-3.my-1', this.createDateInput(accessCard)),

            m('.form-group.mr-3.my-1', { style: 'width: 170px;' }, this.createTimeImport(accessCard)),

            m('.form-group.mr-3.my-1', { style: 'width: 300px;' }, this.createAccessPointsInput(accessCard)),
          ]),

          m('.form-group.mr-3.my-1', this.createCardButtons(accessCard)),
        ])
      ])
  }

  componentView() {
    return m('', [
      this.createHeader(),

      m('.col-11', [
        this.isTableView_
          ? this.createTable()
          : m('.row', [
            this.accessCards_.map(card => m('.col-6.mb-3', this.createAccessCard(card))),
            m('.col-6.mb-3', this.createAccessCard(this.newAccessCard_)),
          ]),
      ])
    ])
  }
}

export default TemporaryAccess
