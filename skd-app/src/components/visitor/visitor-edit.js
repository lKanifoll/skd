import m from 'mithril'
import jquery from 'jquery'
import { DateTime } from 'luxon'
import VisitorModel from '../../models/visitor'
import UserAccessProfileModel from '../../models/user-access-profile'
import ConfirmDialog from '../common/confirm-dialog'
import AccessPoints from '../../models/access-point-v2/access-point'
import ImageModel from '../../models/image'
import ComponentPhotoPicker from '../photo-picker'
import QrBarCode from '../qr-bar-code'
import DownloadButton from '../download-button'
import Status from '../status'
import VisitorsIdentifierSelect from './visitor-identifier-select'
import IdentifierModel from '../../models/identifier'
import DropdownInput from '../dropdown-input'
import Validations from '../../utils/validations'
import DirectoryModel from '../../models/directory'
import TextInput from '../common/controls/text-input'
import PrintButton from '../print-button'
import VisitorPropertyModel from '../../models/visitor-property'
import VisitorsIdentifierSettingsForm from './visitor-identifier-settings-form'
import ExpandArrow from '../common/graphic-elements/expand-arrow'
import CustomDialog from '../common/custom-dialog'
import AccessProfileDateInput from '../access-profile-date-input'

// TODO: Вынести одинаковую логику и стили для staff и visitor
export default class Visitor {
  constructor() {
    this.visitor_ = new VisitorModel()
    this.myAccessProfiles_ = []
    this.notAddedProfiles_ = []
    this.selectedProfile_ = new UserAccessProfileModel()
    this.pointsMap = new Map()
    this.allAccessProfiles = []
    this.profileAddingDialog = null
    this.myIdentifier_ = null
    this.deleteDialog_ = m('div')
    this.profiles_ = []
    this.props_ = []
    this.dirs_ = []
    this.photo_ = null
    this.status_ = new Status()
    this.editForm_ = false
    this.isProfileClosed_ = true

    this.saving_ = false
    this.operationSuccess_ = false
  }

  async oncreate() {
    setTimeout(() => {
      m.mount(document.getElementById('staff_edit_status_container'), this.status_)
    })
    jquery('[data-toggle="tooltip"]').tooltip()

    // Load visitor
    const uuid = m.route.param('uuid')

    this.setupProperties()

    if (uuid) {
      this.visitor_.uuid = uuid
      VisitorModel.load(uuid)
        .then(visitor => {
          this.visitor_ = visitor
          this.editForm_ = true
          return this.loadCode()
        })
        .then(() => {
          // Загружаем код в identifier select code container
          if ((this.visitor_.code && (this.visitor_.identifier_format === 'barcode' || this.visitor_.identifier_format === 'qr'))) {
            m.mount(document.getElementById('code_container'),
              {
                view: () => [m(QrBarCode, { format: this.visitor_.identifier_format, code: this.visitor_.code }),
                  m('.d-flex.flex-row', [
                    m(PrintButton, {
                      id: 'qr_bar_code',
                      additionalClasses: '.mr-1',
                      format: this.visitor_.identifier_format,
                    }),
                    m(DownloadButton, {
                      id: 'qr_bar_code',
                      pic_name: `code_${this.visitor_.code}`,
                    }),
                  ])
                ],
              })
          }
        })
        .catch(err => {
          if (err.status === 404) {
            this.status_.warning = `Посетитель с идентификатором ${uuid} не существует`
          } else { throw err }
        })
    }

    try {
      this.props_ = await VisitorPropertyModel.loadAll()
      this.dirs_ = await DirectoryModel.loadAll()
    } catch (err) {
      this.status_.error = `Ошибка при загрузке данных: ${err.message}`
    }

    ImageModel.load(this.visitor_.uuid)
      .then(image => {
        this.photo_ = image
        this.createImage(image)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        if (err.status !== 404) { this.status_.error = `Ошибка при загрузке фото: ${err.message}` }
        this.createImage()
      })
      .then(() => {
        if (this.editForm_) { this.validate() }
        return UserAccessProfileModel.loadAll()
      })
      .then(profiles => {
        this.allAccessProfiles = profiles
        this.notAddedProfiles_ = profiles.filter(profile => !this.visitor_.access_profiles
          .map(({ uuid: profileUuid }) => profileUuid).includes(profile.uuid))
        this.myAccessProfiles_ = this.visitor_.access_profiles.filter(({ uuid: profileUuid }) => profileUuid).map((data) => new UserAccessProfileModel(data))
        if (!this.myAccessProfiles_.length) {
          this.isProfileClosed_ = false
        }
        if (this.notAddedProfiles_[0]) {
          this.selectedProfile_ = this.notAddedProfiles_[0]
        }
        return AccessPoints.loadAll()
      })
      .then(points => {
        points.forEach(point => { this.pointsMap.set(point.uuid, point.name) })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    m.mount(document.getElementById('photo_picker_container'), null)
  }

  async loadCode() {
    try {
      if (this.visitor_.code) {
        this.myIdentifier_ = await IdentifierModel.load(this.visitor_.code)
      }
      m.redraw()
    } catch (err) {
      this.status_.error = `Не удалось загрузить идентификатор посетителя: ${err.message}`
      if (err.status === 401) { m.route.set('/login', { redirect: `/visitor/${this.visitor_.uuid}` }) }
    }
  }

  setupProperties() {
    this.props_.forEach(prop => {
      if (prop.type === 'directory_entry') {
        const dir = this.dirs_.find(item => item.name === prop.value_directory)
        if (dir && dir.values.length) {
          if (prop.required) {
            if (!this.employee_.getProperty(prop.name)) {
              this.employee_.setProperty(prop.name, '')
            }
          } else if (!dir.values.find(value => value === '')) {
            dir.values.unshift('')
          }
        }
      }
    })
  }

  getIntersectingPoints(addedProfiles, selectedProfile) {
    const points = []
    const profiles = []

    addedProfiles.forEach(profile => {
      const intersection = profile.access_points
        .filter(point => selectedProfile.access_points
          .map(({ uuid }) => uuid).includes(point.uuid))
      if (intersection.length) {
        profiles.push(selectedProfile, profile)
      }

      points.push(...intersection.map(({ uuid }) => this.pointsMap.get(uuid)))
    })

    return {
      points: [...new Set(points)],
      profiles: [...new Set(profiles.map(({ name }) => name))]
    }
  }

  showIntersectingPointsDialog(intObj, confirmFn) {
    this.profileAddingDialog = m(CustomDialog, {
      header: `Добавление профиля "${this.selectedProfile_.name}"`,
      body: m('', [m('', 'Пересечение точек прохода:'), m('b', intObj.points.join(', ')), m('', 'В назначенных профилях:'), m('b', intObj.profiles.join(', '))]),
      confirmBtnText: 'Добавить',
      confirmCb: () => {
        confirmFn()
        this.profileAddingDialog = null
      },
      cancelCb: () => { this.profileAddingDialog = null },
    })
  }

  addProfile() {
    this.myAccessProfiles_.push(this.selectedProfile_)
    this.notAddedProfiles_ = this.notAddedProfiles_.filter(({ uuid }) => uuid !== this.selectedProfile_.uuid)
    this.selectedProfile_ = this.notAddedProfiles_[0]
  }

  createProfileAddInput() {
    return m('.input-group.mt-2.mb-4',
      m('.input-group-prepend',
        m('.input-group-text', 'Профиль доступа')),
      m('select.custom-select', {
        oninput: m.withAttr('value', value => {
          const found = this.notAddedProfiles_.find(({ uuid }) => uuid === value)
          this.selectedProfile_ = found
        })
      }, [
        this.notAddedProfiles_.map(profile => m('option', {
          key: profile.uuid,
          placeholder: 'Выберете значение',
          selected: profile.uuid === this.selectedProfile_?.uuid,
          value: profile.uuid,
        }, profile.name))
      ]),

      m('button.ml-2', {
        class: 'button btn btn-outline-success',
        onclick: event => {
          event.preventDefault()
          if (!this.selectedProfile_ || !this.notAddedProfiles_.length || this.myAccessProfiles_.length >= 5) return

          const intObj = this.getIntersectingPoints(this.myAccessProfiles_, this.selectedProfile_)

          if (intObj.profiles.length) {
            this.showIntersectingPointsDialog(intObj, () => { this.addProfile() })
          } else {
            this.addProfile()
          }
        }
      }, m('i.fas.fa-plus')))
  }

  createProfileInput(selectedProfile, i) {
    if (!selectedProfile.uuid) {
      return null
    }

    const isProfileDeleted = !this.allAccessProfiles.find((profile) => profile.uuid === selectedProfile.uuid)

    return m('', [m('.input-group.mt-1.mb-1',
      m('.input-group-prepend',
        m('.input-group-text', 'Профиль доступа')),
      m(`select.custom-select${isProfileDeleted ? '.is-invalid' : ''}`, {
        id: selectedProfile.uuid,
        oninput: m.withAttr('value', value => {
          const found = this.notAddedProfiles_.find(({ uuid }) => uuid === value)
          // Нужна ли проверка?
          // const intObj = this.getIntersectingPoints(this.myAccessProfiles_, found)

          // const addProfile = () => {
          //   this.notAddedProfiles_ = this.notAddedProfiles_.filter(({ uuid }) => uuid !== found.uuid)
          //   this.notAddedProfiles_.push(this.myAccessProfiles_[i])
          //   this.myAccessProfiles_[i] = found
          // }

          // if (intObj.profiles.length) {
          //   this.showIntersectingPointsDialog(intObj, addProfile)
          // } else {
          //   addProfile()
          // }
          this.notAddedProfiles_ = this.notAddedProfiles_.filter(({ uuid }) => uuid !== found.uuid)
          this.notAddedProfiles_.push(this.myAccessProfiles_[i])
          this.myAccessProfiles_[i] = found
          this.selectedProfile_ = this.notAddedProfiles_[0]
        })
      }, [
        [selectedProfile, ...this.notAddedProfiles_].map(profile => m('option', {
          placeholder: 'Выбирете значение',
          key: profile.uuid,
          selected: profile.uuid === selectedProfile.uuid,
          value: profile.uuid
        }, profile.name))
      ]),

      m('button.ml-2', {
        class: 'btn btn-outline-danger',
        onclick: event => {
          event.preventDefault()
          this.myAccessProfiles_ = this.myAccessProfiles_.filter(({ uuid }) => uuid !== selectedProfile.uuid)
          this.notAddedProfiles_.push(selectedProfile)
          this.selectedProfile_ = this.notAddedProfiles_[0]
        }
      }, m('i.fas.fa-trash-alt')),
      isProfileDeleted && m('.invalid-feedback', 'Профиль удален')),

    !isProfileDeleted && AccessProfileDateInput.createTimeControl(selectedProfile, i)])
  }

  createExpandArrow() {
    const isProfileClosed = this.isProfileClosed_
    return m('label.', {
      type: 'div',
      style: {
        display: 'flex',
        justifyContent: 'flex-end',
        userSelect: 'none',
        cursor: 'pointer',
        color: '#8c8c8c',
        'align-items': 'center'
      },
      onclick: () => {
        if (!this.myAccessProfiles_.length) return
        this.isProfileClosed_ = !this.isProfileClosed_
      },
      title: isProfileClosed ? 'Свернуть' : 'Развернуть'
    }, ['Настройки доступа',
      m(ExpandArrow, {
        isExpanded: isProfileClosed,
        icon: '.fas.fa-chevron-',
        openName: 'down',
        closeName: 'up',
        style: {
          width: '16px',
          height: '16px',
          verticalAlign: 'middle',
          textAlign: 'center',
          marginLeft: '5px'
        }
      })
    ])
  }

  createImage(image) {
    if (!image) { document.getElementById('photo_caption').innerText = 'Сделать фото посетителя' }

    // Configure photo picker
    const picker = document.getElementById('photo_picker_container')
    m.mount(picker, null)
    m.mount(picker, {
      view: () => m(ComponentPhotoPicker, {
        photo: image,
        image_uuid: this.visitor_.uuid,
        on_photo_cb: photo => {
          this.photo_ = photo
          document.getElementById('photo_caption').innerText = 'Фото посетителя'
        },
        on_clear_cb: () => {
          this.photo_ = null
          image.delete()
          document.getElementById('photo_caption').innerText = 'Сделать фото посетителя'
        }
      }),
    })
  }

  validate() {
    let valid = true
    for (const prop of this.props_) {
      let ok = true
      const value = this.visitor_.getProperty(prop.name)
      if (prop.required && !value) {
        ok = false
      }

      if (prop.type === 'directory_entry' && prop.required && value) {
        const dir = this.dirs_.find(dirItem => dirItem.name === prop.value_directory)
        if (dir && dir.values.find(item => item === value) === undefined) {
          ok = false
        }
      }
      if (prop.type === 'directory_entry' && value) {
        const d = this.dirs_.find(dirItem => dirItem.name === prop.value_directory)
        if (d && d.value_type === 'integer' && d.values.find(item => item === value) === undefined) {
          const intValue = Number.parseInt(value, 10)
          if (Number.isNaN(intValue) || intValue === null) {
            ok = false
          } else {
            this.visitor_.setProperty(prop.name, intValue)
          }
        }
      }
      if (prop.type === 'integer' && value) {
        const int = Number.parseInt(value, 10)
        if (Number.isNaN(int) || int === null) {
          ok = false
        } else {
          this.visitor_.setProperty(prop.name, int)
        }
      }

      if (!ok) {
        const element = document.getElementById(`input_${prop.id}`)
        if (element) {
          element.classList.add('is-invalid')
          valid = false
        }
      }
    }

    return valid
  }

  onSubmit() {
    this.visitor_.access_profiles = this.myAccessProfiles_.map(({ uuid, from, to }) => ({ uuid, from, to }))
    if (this.editForm_) { this.onSaveVisitor() } else { this.onCreateVisitor() }
  }

  onCreateVisitor() {
    this.status_.clear()
    if (!this.validate()) { return }

    this.saving_ = true

    this.visitor_.create()
      .then(() => {
        if (this.photo_ !== null) {
          return this.photo_.create()
        }
        return undefined
      })
      .then(() => {
        this.editForm_ = true
        this.saving_ = false
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/staff' }) }
        this.status_.error = `Ошибка при создании пользователя: ${err.message}`
        this.saving_ = false
        return undefined
      })
  }

  onSaveVisitor() {
    this.status_.clear()
    if (!this.validate()) { return }

    this.saving_ = true
    this.operationSuccess_ = false

    this.visitor_.save()
      .then(() => {
        if (this.photo_ !== null) {
          return this.photo_.save()
            .catch(() => this.photo_.create())
        }
        return undefined
      })
      .then(() => {
        this.saving_ = false
        this.operationSuccess_ = true
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: `/visitor/${this.visitor_.uuid}` }) }
        this.status_.error = `Ошибка при сохранении данных: ${err.message}`
        this.saving_ = false
        return undefined
      })
  }

  async onDetachCode() {
    this.status_.clear()
    this.visitor_.code = ''
    this.visitor_.identifier_format = ''

    const container = document.getElementById('code_container')
    if (container) {
      m.mount(container, null)
    }

    if (this.myIdentifier_) {
      await this.myIdentifier_.delete()
    }

    if (!this.editForm_) {
      this.myIdentifier_ = null
      return Promise.resolve()
    }

    return this.visitor_.save()
      .then(() => {
        this.myIdentifier_ = null
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при отвязывании карты ${this.visitor_.code}: ${err.message}`
      })
  }

  createPropInput(prop) {
    if (prop.type === 'directory_entry') {
      let dir = this.dirs_.find(item => item.name === prop.value_directory)
      if (!dir) { dir = { values: [] } }
      return m('.input-group.mb-2', { key: prop.id }, [
        m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
        m(DropdownInput, {
          input_id: prop.id,
          values: dir.values,
          required: prop.required,
          placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязательно для заполнения',
          current_value: this.visitor_.getProperty(prop.name),
          on_input_cb: value => {
            if (dir.value_type === 'integer' && value === '') {
              this.visitor_.setProperty(prop.name, undefined)
            } else {
              this.visitor_.setProperty(prop.name, value)
            }
          }
        })
      ])
    }
    return m('.input-group.mb-2', { key: prop.id }, [
      m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
      m(`input.form-control#input_${prop.id}`, {
        type: 'text',
        autocomplete: 'new-password',
        required: prop.required,
        value: this.visitor_.getProperty(prop.name),
        placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязательно для заполнения',
        oninput: event => {
          event.target.classList.remove('is-invalid')
          const value = event.target.value
          if (value === '') {
            delete this.visitor_.deleteProperty(prop.name)
          } else {
            this.visitor_.setProperty(prop.name, value)
          }
        }
      }),
      prop.type === 'integer'
        ? m('.invalid-feedback', 'Введите число')
        : m('.invalid-feedback', `Необходимо заполнить поле "${prop.display_name}"`)
    ])
  }

  createControlButtons() {
    if (this.editForm_) {
      return [
        m('button.btn.btn-outline-dark.mr-2#save_visitor_btn', { type: 'submit' }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.far.fa-save#save_visitor_btn')),
        m('button.btn.btn-outline-danger#delete_visitor_btn', {
          type: 'button',
          onclick: () => {
            this.deleteDialog_ = m(ConfirmDialog, {
              question: `Посетитель ${this.visitor_.full_name} будет удалён. Продолжить?`,
              on_confirm_cb: () => this.onDeleteVisitor(),
              on_cancel_cb: () => { this.deleteDialog_ = null; m.redraw() },
              id: 'deleteDialog'
            })
          }
        }, m('i.fas.fa-trash-alt'))
      ]
    }

    return m('button.btn.btn-outline-success', { type: 'submit' }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fa.fa-plus#create_visitor_btn'))
  }

  createVisitorView() {
    return m(
      'form.card.shadow',
      {
        style: 'max-width: 720px',
        onsubmit: event => {
          event.preventDefault()
          this.onSubmit()
        }
      },
      [
        m('.card-header.d-flex.align-items-center', [
          m('h4.flex-grow-1', 'Личные данные посетителя'),
          this.createControlButtons()
        ]),
        m('.card-body', [
          this.visitor_.banned && m('.text-danger.mb-2', 'Пользователь заблокирован'),

          this.props_.map(prop => this.createPropInput(prop)),

          this.createExpandArrow(),
          this.isProfileClosed_
            ? m('.mb-4', [m(TextInput, {
              name: 'Профиль доступа',
              model: { text: this.myAccessProfiles_.map(({ name }) => name || 'Удален').join(', ') },
              model_prop: 'text',
              disabled: true,
              styles: { color: '#8c8c8c' }
            })])
            : m('', [
              this.myAccessProfiles_.map((profile, i) => this.createProfileInput(profile, i)),
              this.createProfileAddInput()]),

          // Company
          m('.mb-2', [
            m(TextInput, {
              name: 'Компания',
              model: this.visitor_,
              model_prop: 'company',
            })
          ]),

          // Сar number
          m('.mb-2', [
            m(TextInput, {
              name: 'Номер автомобиля',
              model: this.visitor_,
              model_prop: 'car_number',
              validation: {
                callback: (value) => Validations.carNumber(value),
                text: 'Неверный формат'
              }
            })
          ]),

          // Phone number
          m('.mb-2', [
            m(TextInput, {
              name: 'Телефон',
              model: this.visitor_,
              model_prop: 'phone',
              validation: {
                callback: (value) => Validations.phone(value),
                text: 'Неверный формат'
              }
            })
          ]),

          // Email
          m('.mb-4', [
            m(TextInput, {
              name: 'Почта',
              model: this.visitor_,
              model_prop: 'email',
              validation: {
                callback: (value) => Validations.email(value),
                text: 'Неверный формат'
              }
            })
          ]),

          m('.input-group.mb-3', [
            m('.input-group-prepend', m('span.input-group-text', 'Комментарий')),
            m('textarea.form-control', {
              rows: 8,
              value: this.visitor_.comment,
              oninput: m.withAttr('value', value => { this.visitor_.comment = value })
            }),
          ]),

          this.visitor_.banned
            ? m('button.btn.btn-block.btn-outline-success', {
              type: 'button',
              onclick: () => {
                this.visitor_.banned = false
                this.visitor_.status = ''

                this.onSubmit()
              }
            }, 'Разблокировать')
            : m('button.btn.btn-block.btn-outline-danger', {
              type: 'button',
              onclick: () => {
                this.visitor_.banned = true
                this.visitor_.status = 'BANNED'

                this.onSubmit()
              }
            }, 'Заблокировать'),

        ]) // card-body
      ]
    )
  }

  createProfileSelect() {
    return m('.input-group.mb-2', [
      m('.input-group-prepend', m('span.input-group-text', 'Профиль доступа')),
      m('select.form-control', {
        oninput: m.withAttr('value', value => {
          this.visitor_.access_profile = value
        }),
        value: this.visitor_.access_profile,
        'aria-label': 'access_profile',
        'aria-describedby': 'access_profile'
      }, [
        m('option', { selected: this.visitor_.access_profile === '', value: '' }),
        this.profiles_.map(profile => m('option', {
          key: profile.uuid,
          value: profile.uuid,
          selected: this.visitor_.access_profile === profile.uuid,
        }, profile.name))
      ])
    ])
  }

  createCodeView() {
    return this.myIdentifier_ && m('ul.mb-1.list-group.list-group-flush[data-toggle=buttons]', [
      m(
        'li.list-group-item.d-flex.align-items-center.justify-content-between.staff-edit__cards-list-card',
        {
          key: `card#${this.myIdentifier_.code}`,
        },
        m(`a[href=/card/${this.myIdentifier_.code}].mr-2.align-middle.staff-edit__cards-list-link`,
          {
            onclick: () => {
              document.getElementById('edit-form').style.display = 'flex'
            }
          },
          `${this.myIdentifier_.code} - уровень ${this.myIdentifier_.privilege}`),
        m('button.btn.btn-outline-danger.btn-sm.float-right', {
          type: 'button',
          onclick: () => {
            this.onDetachCode()
          }
        }, m('i.fas.fa-trash-alt')),
      ),
    ])
  }

  getIdentifierSettings(settings) {
    return {
      user_uuid: this.visitor_.uuid,
      privilege: +settings.privilege,
      disposable: settings.disposable === 'true',
      active_from: DateTime.fromISO(settings.active_from).toMillis(),
      active_to: DateTime.fromISO(settings.active_to).endOf('day').toMillis(),
      comment: settings.comment,
      no_expire_delete: settings.no_expire_delete,
      format: settings.format || this.visitor_.identifier_format,
      ext_privileges: settings.ext_privileges ? settings.ext_privileges : []
    }
  }

  onDeleteVisitor() {
    this.status_.clear()
    this.operationSuccess_ = false

    m.render(document.getElementById('delete_visitor_btn'), m('.spinner-grow.spinner-grow-sm'))
    this.visitor_.delete()
      .then(() => {
        m.route.set('/visitors')
        this.operationSuccess_ = true
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при удалении персонала: ${err.message}`
        const e = document.getElementById('delete_visitor_btn')
        if (e) { m.render(e, m('i.fa.fa-trash-alt')) }
      })
  }

  async onAttachIdentifier(code, format) {
    this.visitor_.code = code
    this.visitor_.identifier_format = format
    if (!this.visitor_.status) {
      this.visitor_.status = 'WAITING'
    }
    if (this.editForm_) { this.onSaveVisitor() }
    await this.loadCode()
  }

  view() {
    return m('visitor_edit', [
      m('#staff_edit_status_container'),
      this.operationSuccess_ ? m('#operation_success') : null,
      m('.row', [
        m('.col-auto.col-lg-4.text-center', [
          // Photo
          m('.card.shadow.mb-4', [
            m('.card-header', m('h4#photo_caption', 'Фото посетителя')),
            m('.card-body.px-2', [
              m('#photo_picker_container'),
            ]) // card-body
          ]), // card

          // Identifiers
          m('.card.shadow.mb-4', [
            m('.card-header', m('h4', 'Управление идентификаторами')),
            m(VisitorsIdentifierSelect, {
              on_error_cb: message => { this.status_.error = message },
              on_success_cb: message => { this.status_.success = message },
              on_card_add_cb: (card, format) => this.onAttachIdentifier(card, format),
              get_settings: settings => this.getIdentifierSettings(settings),
              on_detach_code: () => this.onDetachCode(),
              format: this.visitor_.identifier_format,
              code: this.visitor_.code,
            }),
            this.createCodeView(),
          ]) // card
        ]), // col

        m('.col-lg', [
          this.createVisitorView(),
          this.deleteDialog_
        ]),
        // Форма для изменения настроек идентификатора
        m(VisitorsIdentifierSettingsForm, {
          // Кнопка изменения настроек идентификатора
          on_button_press: async (settings) => {
            const identifierSettings = this.getIdentifierSettings(settings)
            identifierSettings.code = this.visitor_.code
            const identifierModel = new IdentifierModel(identifierSettings)
            try {
              await identifierModel.save()
              await this.loadCode()
              this.status_.success = 'Идентификатор успешно изменен'
            } catch (err) {
              this.status_.error = `Ошибка изменения идентификатора ${err.message}`
            }
          },
          format: this.visitor_.identifier_format,
          settings: this.myIdentifier_ && this.myIdentifier_.settings,
          type: 'edit',
        }),
        this.profileAddingDialog,
      ]), // row
    ])
  }
}
