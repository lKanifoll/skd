import m from 'mithril'
import { DateTime } from 'luxon'
import notification from '../../services/notification'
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
import SearchInput from '../common/controls/search-input'
import CustomDialog from '../common/custom-dialog'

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
      isNew: true
    }

    this.filters_ = {
      employeeName: '',
      employeeUuid: '',
      date: '',
    }

    this.deleteDialog_ = {
      header: this.localized_.temporaryAccessProfileConfirmDeleteText,
      body: null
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
        this.onError(err, this.localized_.temporaryAccessProfileErrorLoad)
      })
  }

  onUpdateAccessCard(accessCard) {
    try {
      accessCard.model.save()
      notification.addSuccess({
        header: this.localized_.temporaryAccessProfileUpdateCardSuccessHeader,
        body: `${this.localized_.temporaryAccessProfileUpdateCardSuccessBody_1} ${accessCard.employeeName} ${this.localized_.temporaryAccessProfileUpdateCardSuccessBody_2}.`
      })
    } catch (err) {
      this.onError(err, this.localized_.temporaryAccessProfileUpdateCardStatusError)
      notification.addError({
        header: this.localized_.temporaryAccessProfileUpdateCardErrorHeader,
        body: `${this.localized_.temporaryAccessProfileUpdateCardErrorBody_1} ${accessCard.employeeName} ${this.localized_.temporaryAccessProfileUpdateCardErrorBody_2}\n${err}`
      })
    }
  }

  onSaveAccessCard(accessCard) {
    try {
      accessCard.model.create()

      const cardClone = { ...accessCard }
      cardClone.isNew = false
      cardClone.accessPoints = JSON.parse(JSON.stringify(accessCard.accessPoints))
      this.accessCards_.push(cardClone)

      this.clearNewCard()
      notification.addSuccess({
        header: this.localized_.temporaryAccessProfileSaveCardSuccessHeader,
        body: `${this.localized_.temporaryAccessProfileSaveCardSuccessBody_1} ${accessCard.employeeName} ${this.localized_.temporaryAccessProfileSaveCardSuccessBody_2}`
      })
    } catch (err) {
      this.onError(err, this.localized_.temporaryAccessProfileSaveCardStatusError)
      notification.addError({
        header: this.localized_.temporaryAccessProfileSaveCardErrorHeader,
        body: `${this.localized_.temporaryAccessProfileSaveCardErrorBody_1} ${accessCard.employeeName} ${this.localized_.temporaryAccessProfileSaveCardErrorBody_2}\n${err}`
      })
    }
  }

  onDeleteAccessCard(accessCard) {
    try {
      accessCard.model.delete()
      const index = this.accessCards_.findIndex(card => card.model.uuid === accessCard.model.uuid)
      this.accessCards_.splice(index, 1)
      notification.addSuccess({
        header: this.localized_.temporaryAccessProfileDeleteCardSuccessHeader,
        body: `${this.localized_.temporaryAccessProfileDeleteCardSuccessBody_1} ${accessCard.employeeName} ${this.localized_.temporaryAccessProfileDeleteCardSuccessBody_2}`
      })
    } catch (err) {
      this.onError(err, this.localized_.temporaryAccessProfileDeleteCardStatusError)
      notification.addError({
        header: this.localized_.temporaryAccessProfileDeleteCardErrorHeader,
        body: `${this.localized_.temporaryAccessProfileDeleteCardErrorBody_1} ${accessCard.employeeName} ${this.localized_.temporaryAccessProfileDeleteCardErrorBody_2}\n${err}`
      })
    }
  }

  async showDeleteDialog(accessCard) {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header,
        confirmCb: async () => {
          await this.onDeleteAccessCard(accessCard)
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() },
      }
    )
  }

  clearNewCard() {
    this.newAccessCard_ = {
      model: new TemporaryAccessModel(),
      employeeName: '',
      accessPoints: [],
      photo: '',
      isNew: true
    }
  }

  clearFilters() {
    const filters = this.filters_

    filters.employeeName = ''
    filters.employeeUuid = ''
    filters.date = ''

    TemporaryAccessModel.loadAll()
      .then(async models => {
        this.accessCards_ = []
        await this.addAccessCards(models)
      })
      .catch(err => {
        this.onError(err, this.localized_.statusErrorLoadData)
      })
  }

  loadCardsByFilters() {
    const state = this.filters_
    let promise

    if (state.date && state.employeeUuid) {
      promise = TemporaryAccessModel.loadByUserAndDate(state.employeeUuid, state.date)
    } else if (state.employeeUuid) {
      promise = TemporaryAccessModel.loadByUser(state.employeeUuid)
    } else if (state.date) {
      promise = TemporaryAccessModel.loadByDate(state.date)
    } else {
      promise = TemporaryAccessModel.loadAll()
    }

    promise.then(async models => {
      this.accessCards_ = []
      await this.addAccessCards(models)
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

  createHeader() {
    const state = this.filters_

    return m('nav.navbar.sticky-top.justify-content-between.bg-light.p-3.mb-3.shadow-sm', [
      m('.d-flex.align-items-center', [
        m(
          '.mr-2',
          { style: 'min-width: 250px;' },
          m(SearchInput, {
            name: m('i.fa.fa-search'),
            model: this.filters_,
            model_prop: 'employeeUuid',
            text_model_prop: 'employeeName',
            placeholder: this.localized_.temporaryAccessSearchStaff,
            optionValueProp: 'uuid',
            optionDisplayProp: 'full_name',
            onclick: () => { this.loadCardsByFilters() },
            oninput: event => {
              if (state.employeeUuid && !event.target.value.length) {
                state.employeeUuid = ''
                this.loadCardsByFilters()
              }
            },
            onclear: () => {
              state.employeeUuid = ''
              state.employeeName = ''
              this.loadCardsByFilters()
            }
          })
        ),

        m('.mr-2', m(DateTimeInput, {
          date_time: state.date ? DateTime.fromFormat(state.date, 'dd.MM.yyyy') : undefined,
          mode: 'date',
          placeholder: this.localized_.temporaryAccessSearchDate,
          on_change: dt => {
            state.date = dt.toFormat('dd.MM.yyyy')
            this.loadCardsByFilters()
          }
        })),

        m('button.btn.btn-outline-secondary.mr-2',
          { onclick: () => { this.clearFilters() } },
          this.localized_.temporaryAccessCleanSearch),
      ]),

      m(TableViewToggle, {
        model: this,
        model_prop: 'isTableView_',
        storageKey: 'temporary_access_table_view'
      }),
    ])
  }

  createUserImport(accessCard) {
    return m(
      '',
      { style: this.isTableView_ ? 'min-width: 300px;' : '' },
      m(SearchInput, {
        model: accessCard.model,
        model_prop: 'user_uuid',
        text_model: accessCard,
        text_model_prop: 'employeeName',
        optionValueProp: 'uuid',
        optionDisplayProp: 'full_name',
        placeholder: this.localized_.temporaryAccessInputFullnamePlaceholder,
        editableTextMode: true,
        selectedStyle: 'font-weight: bold;',
        onclick: () => { this.setPhoto(accessCard) },
        onclear: () => { accessCard.photo = '' }
      })
    )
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
      { style: `${this.eventsType_ !== 'access' ? 'display: none;' : ''}` },
      [
        m(DropdownInputSearch, {
          input_label_: this.localized_.apAutoAccessPoint,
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

  createOperationButtons(accessCard) {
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
        m('button.btn.btn-outline-danger', { onclick: () => { this.showDeleteDialog(accessCard) } }, m('i.fa.fa-trash-alt')),
      ]
  }

  createCardView() {
    return m('.row', [
      this.accessCards_.map(card => m('.col-xl-6.mb-3', this.createAccessCard(card))),
      m('.col-xl-6.mb-3', this.createAccessCard(this.newAccessCard_)),
    ])
  }

  createAccessCard(accessCard) {
    const tmpAccess = accessCard.model

    return m('.card.shadow-sm', [
      m('.card-header.d-flex.justify-content-end', this.createOperationButtons(accessCard)),
      m('.card-body', [
        m('.row', [
          m('.col-md-5', [
            m('.text-center', {
              onclick: () => {
                if (tmpAccess.user_uuid) {
                  m.route.set(`/employee/${tmpAccess.user_uuid}`)
                }
              }
            }, [
              m('img.img-fluid', {
                style: `${tmpAccess.user_uuid ? 'cursor: pointer;' : ''}`,
                src: accessCard.photo ? accessCard.photo.image_data : NoPhotoImage
              }),
            ])
          ]),
          m('.col-md-7', [
            m('.form-row.mb-2', [
              m('.col', this.createUserImport(accessCard))
            ]),
            m('.form-row.mb-2', [
              m('.col-xl-6.mb-2.mb-xl-0', this.createDateInput(accessCard)),
              m('.col-xl-6', this.createTimeImport(accessCard))
            ]),
            m('.form-row', [
              m('.col', this.createAccessPointsInput(accessCard))
            ]),
          ]),
        ]),
      ])
    ])
  }

  createTableView() {
    return m('ul.list-group.list-group-flush.mb-4', [
      this.accessCards_.map(accessCard => this.createTableRow(accessCard)),
      this.createTableRow(this.newAccessCard_)
    ])
  }

  createTableRow(accessCard) {
    return m('li.list-group-item',
      [
        m('.form-inline.justify-content-between.align-items-start', [
          m('.form-inline.col', [
            m('.form-group.mr-3.my-1', this.createUserImport(accessCard)),

            m('.form-group.mr-3.my-1', this.createDateInput(accessCard)),

            m('.form-group.mr-3.my-1', { style: 'width: 170px;' }, this.createTimeImport(accessCard)),

            m('.form-group.mr-3.my-1', { style: 'width: 300px;' }, this.createAccessPointsInput(accessCard)),
          ]),

          m('.form-group.mr-3.my-1', this.createOperationButtons(accessCard)),
        ])
      ])
  }

  componentView() {
    return m('', [
      this.createHeader(),

      m('.row', m('.col-xl-11.col-lg-12', [
        this.isTableView_
          ? this.createTableView()
          : this.createCardView(),
      ])),

      this.deleteDialog_.body
    ])
  }
}

export default TemporaryAccess
