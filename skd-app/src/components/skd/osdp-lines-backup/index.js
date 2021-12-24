import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import notification from '../../../services/notification'
import OsdpLineBackupModel from '../../../models/osdp-line-backup'
import ControllerBackupState from './controller-backup-state'
import BasicComponent from '../../common/basic-component'
import VpnMember from '../../../models/vpn-members'
import SearchInput from '../../common/controls/search-input'
import CustomDialog from '../../common/custom-dialog'
import TableViewToggle from '../../common/table-view-toggle'
import Draggable from '../../common/drag-n-drop/draggable'
import Droppable from '../../common/drag-n-drop/droppable'

class OsdpLinesBackup extends BasicComponent {
  constructor() {
    super()
    this.backupModels_ = []
    this.newBackup_ = this.getNewBackup()
    this.vpnMembers_ = {}

    this.drag_ = {
      uuid: '',
      controller: '',
      line: null,
      controllerState: {}
    }

    this.dialog_ = {
      isShown: false,
      header: '',
      body: '',
      confirmCb: () => {}
    }

    this.isTableView_ = TableViewToggle.getStorageValue('osdp_lines_backup_table_view')
  }

  oninit() {
    super.oninit()
    OsdpLineBackupModel.loadAll()
      .then(backupModels => {
        this.backupModels_ = backupModels.map(model => {
          model.uuid = genUuid()
          model.isNew = false
          model.leftState = new ControllerBackupState()
          model.backupState = new ControllerBackupState()
          model.rightState = new ControllerBackupState()

          const leftState = model.leftState
          const backupState = model.backupState
          const rightState = model.rightState
          const emptyLine = { controller: '', line: null }
          let line1 = model.line_1
          let line2 = model.line_2

          backupState.controller = model.controller
          backupState.searchText = model.controller
          if (line1 && line1.controller === backupState.controller) {
            backupState.backupLine2 = 1
            backupState.disabled1 = true
            backupState.disabled2 = true
            line2 = emptyLine
            model.line_2 = line2
            return model
          }
          if (line2 && line2.controller === backupState.controller) {
            backupState.backupLine1 = 2
            backupState.disabled1 = true
            backupState.disabled2 = true
            line1 = emptyLine
            model.line_1 = line1
            return model
          }

          let linesNum = 0
          if (line1) linesNum++
          if (line2) linesNum++

          if (linesNum === 1) {
            if (line1) {
              leftState.controller = line1.controller
              leftState.searchText = line1.controller
              leftState[`backupLine${line1.line}`] = 1
              backupState.disabled1 = true
              line2 = emptyLine
              model.line_2 = line2
            } else {
              leftState.controller = line2.controller
              leftState.searchText = line2.controller
              leftState[`backupLine${line2.line}`] = 2
              backupState.disabled2 = true
              line1 = emptyLine
              model.line_1 = line1
            }
            return model
          }

          if (linesNum === 2) {
            leftState.controller = line1.controller
            leftState.searchText = line1.controller
            leftState[`backupLine${line1.line}`] = 1
            backupState.disabled1 = true
            backupState.disabled2 = true
            if (line2.controller === line1.controller) {
              leftState[`backupLine${line2.line}`] = 2
            } else {
              rightState.controller = line2.controller
              rightState.searchText = line2.controller
              rightState[`backupLine${line2.line}`] = 2
            }
          }

          return model
        })
        m.redraw()
        return VpnMember.loadAll()
      })
      .then(vpnMembers => {
        this.vpnMembers_ = vpnMembers
        // this._addFakeVpnMembers()
      })
      .catch(err => {
        this.onError(err)
        notification.addError({ header: this.localized_.statusErrorLoadPage, body: err })
      })
  }

  _addFakeVpnMembers() {
    const fakeDataArr = [
      { serial: '00000012', address: '0.0.0.1', online: true },
      { serial: '00000013', address: '0.0.1.0', online: true },
      { serial: '00000014', address: '0.1.0.0', online: true },
      { serial: '00000011', address: '1.0.0.0', online: true },
      { serial: '00000015', address: '0.0.1.1', online: true },
      { serial: '00000016', address: '0.1.1.0', online: true },
      { serial: '00000017', address: '1.1.0.0', online: true },
      { serial: '00000018', address: '0.1.1.1', online: true },
      { serial: '00000019', address: '1.1.1.0', online: true },
      { serial: '00000020', address: '1.1.1.1', online: true },
    ]
    fakeDataArr.forEach(data => {
      this.vpnMembers_.members.push(new VpnMember(data))
    })
  }

  onSave() {
    return OsdpLineBackupModel.saveAll(this.backupModels_)
      .then(() => {
        this.oninit()
        notification.addSuccess({ header: this.localized_.osdpBackupSuccessUpdateHeader, body: this.localized_.osdpBackupSuccessUpdateBody })
      })
      .catch(err => {
        notification.addError({ header: this.localized_.osdpBackupErrorUpdateHeader, body: `${this.localized_.osdpBackupErrorUpdateBody}. ${err}` })
      })
  }

  onDeleteAll() {
    return OsdpLineBackupModel.deleteAll()
      .then(() => {
        this.oninit()
        notification.addSuccess({ header: this.localized_.osdpBackupSuccessDeleteHeader, body: this.localized_.osdpBackupSuccessDeleteBody })
      })
      .catch(err => {
        notification.addError({ header: this.localized_.osdpBackupErrorDeleteHeader, body: `${this.localized_.osdpBackupErrorDeleteBody} ${err}` })
      })
  }

  onDelete(backupModel) {
    const line1 = backupModel.line_1
    const line2 = backupModel.line_2

    line1.controller = ''
    line2.controller = ''
    backupModel.line_1 = line1
    backupModel.line_2 = line2

    return this.onSave()
      .then(() => {
        this.oninit()
        notification.addSuccess({ header: this.localized_.osdpBackupSuccessDeleteHeader, body: this.localized_.osdpBackupSuccessDeleteControllerBody.replace('#####', backupModel.controller) })
      })
      .catch(err => {
        notification.addError({ header: this.localized_.osdpBackupSuccessDeleteHeader, body: `${this.localized_.osdpBackuposdpBackupErrorDeleteBody} ${backupModel.controller}. ${err}` })
      })
  }

  onAdd() {
    const newModel = new OsdpLineBackupModel(this.newBackup_)
    newModel.uuid = this.newBackup_.uuid
    newModel.isNew = false
    newModel.leftState = this.newBackup_.leftState
    newModel.backupState = this.newBackup_.backupState
    newModel.rightState = this.newBackup_.rightState

    this.backupModels_.push(newModel)
    this.newBackup_ = this.getNewBackup()

    m.redraw()
  }

  getNewBackup() {
    const newModel = new OsdpLineBackupModel()
    newModel.uuid = genUuid()
    newModel.isNew = true
    newModel.leftState = new ControllerBackupState()
    newModel.backupState = new ControllerBackupState()
    newModel.rightState = new ControllerBackupState()

    return newModel
  }

  closeDialog() {
    const dialog = this.dialog_

    dialog.isShown = false
    dialog.header = ''
    dialog.body = ''
    dialog.confirmCb = () => {}
    m.redraw()
  }

  onControllerSearch(searchState, backupModel, controllerState) {
    searchState.isLoading = true
    const members = this.vpnMembers_.members
    const states = ['leftState', 'backupState', 'rightState']
    const options = []

    members.forEach(member => {
      const isUnused = states.every(state => backupModel[state].controller !== member.serial)
      if (
        (controllerState.searchText.length && member.serial.includes(controllerState.searchText) && isUnused)
        || (controllerState.searchText.length === 0 && isUnused)
      ) {
        options.push({ display: member.serial, value: member.serial })
      }
    })

    searchState.options = options
    searchState.count = options.length
    if (searchState.options.length > 32) { searchState.options.length = 32 }

    searchState.isLoading = false
    m.redraw()
  }

  syncBackupController(backupModel, controllerState) {
    if (controllerState === backupModel.backupState) {
      backupModel.controller = controllerState.controller
    }
    if (controllerState.backupLine1) {
      const line = backupModel[`line_${controllerState.backupLine1}`]
      line.controller = controllerState.controller
      backupModel[`line_${controllerState.backupLine1}`] = line
    }
    if (controllerState.backupLine2) {
      const line = backupModel[`line_${controllerState.backupLine2}`]
      line.controller = controllerState.controller
      backupModel[`line_${controllerState.backupLine2}`] = line
    }
  }

  removeDrag(backupModel, backupLine, oldLine, oldControllerState) {
    const line = backupModel[`line_${backupLine}`]

    line.line = null
    backupModel[`line_${backupLine}`] = line
    backupModel.backupState[`disabled${backupLine}`] = false

    oldControllerState[`backupLine${oldLine}`] = null
    oldControllerState[`disabled${oldLine}`] = false
  }

  clearDrag() {
    const drag = this.drag_

    drag.uuid = ''
    drag.backupLine = null
    drag.oldLine = null
    drag.oldControllerState = {}
  }

  onDrag(event, backupModel, backupLine, oldLine, oldControllerState) {
    if (event.button === 0 || event.targetTouches) {
      const drag = this.drag_

      drag.uuid = backupModel.uuid
      drag.backupLine = backupLine
      drag.oldLine = oldLine
      drag.oldControllerState = oldControllerState
    }
  }

  onDrop(backupModel, targetController, targetLine, controllerState) {
    const drag = this.drag_

    if (this.isDropValid(backupModel, targetController, targetLine, controllerState)) {
      const line = backupModel[`line_${drag.backupLine}`]

      line.controller = targetController
      line.line = targetLine
      backupModel[`line_${drag.backupLine}`] = line

      if (drag.oldLine) {
        drag.oldControllerState[`backupLine${drag.oldLine}`] = null
        drag.oldControllerState[`disabled${drag.oldLine}`] = false
      }

      controllerState[`backupLine${targetLine}`] = drag.backupLine
      backupModel.backupState[`disabled${drag.backupLine}`] = true
      if (controllerState === backupModel.backupState) {
        controllerState[`disabled${targetLine}`] = true
      }

      this.clearDrag()
    }
  }

  isDropValid(backupModel, targetController, targetLine, controllerState) {
    const drag = this.drag_

    return !(
      drag.uuid !== backupModel.uuid
      || (controllerState === backupModel.backupState && drag.backupLine === targetLine)
      || (controllerState === backupModel.backupState && (backupModel.line_1.line && backupModel.line_2.line))
    )
  }

  createHeader() {
    return m('nav.navbar.sticky-top.bg-light.p-3.mb-3.shadow-sm.mr-2', [
      m('', [
        m('button.btn.btn-outline-primary.mr-2', {
          onclick: () => {
            const dialog = this.dialog_
            dialog.isShown = true
            dialog.header = this.localized_.osdpBackupDialogSaveConfirmHeader
            dialog.body = this.localized_.osdpBackupDialogSaveConfirmBody
            dialog.confirmCb = () => this.onSave()
          },
          disabled: !this.backupModels_.length
        }, this.localized_.globalButtonSave),
        m('button.btn.btn-outline-danger.mr-2', {
          onclick: () => {
            const dialog = this.dialog_
            dialog.isShown = true
            dialog.header = this.localized_.osdpBackupDialogDeleteConfirmHeader
            dialog.body = this.localized_.osdpBackupDialogDeleteConfirmBody
            dialog.confirmCb = () => this.onDeleteAll()
          },
          disabled: !this.backupModels_.length
        }, this.localized_.globalButtonDelete)
      ]),

      m(TableViewToggle, {
        model: this,
        model_prop: 'isTableView_',
        storageKey: 'osdp_lines_backup_table_view'
      }),
    ])
  }

  createSearchInput(backupModel, controllerState) {
    return m(SearchInput, {
      model: controllerState,
      model_prop: 'controller',
      text_model: controllerState,
      text_model_prop: 'searchText',
      maxOptionsInList: 32,
      optionDisplayProp: 'display',
      optionValueProp: 'value',
      isDropdownOpenByClick: true,
      placeholder: this.localized_.osdpBackupSerialNumberPlaceholder,
      customSearchFunc: searchState => { this.onControllerSearch(searchState, backupModel, controllerState) },
      onInputClick: (e, searchState) => { this.onControllerSearch(searchState, backupModel, controllerState) },
      onclick: () => { this.syncBackupController(backupModel, controllerState) },
      onclear: () => { this.syncBackupController(backupModel, controllerState) },
    })
  }

  createDraggableElem(backupModel, backupLine, oldLine, oldControllerState) {
    return m(Draggable, {
      styleClass: '.card.flex-row.justify-content-between.align-items-baseline.border-info.py-2.px-3',
      cssStyle: 'cursor: move;',
      onmousedown: event => { this.onDrag(event, backupModel, backupLine, oldLine, oldControllerState || {}) },
      onmouseup: () => { this.clearDrag() },
      ondragend: () => { this.clearDrag() },
      body: [
        m('.d-flex.flex-row.align-items-baseline.text-truncate', [
          m('i.fas.fa-ellipsis-v.text-info'),
          m('.text-truncate.ml-2', `OSDP Line ${backupLine}`)
        ]),
        backupModel[`line_${backupLine}`].line
          ? m('i.fas.fa-times.text-danger.ml-2', {
            tabindex: 0,
            onclick: this.removeDrag.bind(this, backupModel, backupLine, oldLine, oldControllerState || {}),
            style: 'cursor: pointer;'
          })
          : null,
      ]
    })
  }

  createDropZone(backupModel, controller, line, controllerState) {
    const drag = this.drag_

    return m(Droppable, {
      ondrop: () => { this.onDrop(backupModel, controller, line, controllerState) },
      // ondrop: this.onDrop.bind(this, backupModel, controller, line, controllerState),
      styleClass: '.card.h-100',
      showValid: !!drag.uuid,
      isValidFunc: () => this.isDropValid(backupModel, controller, line, controllerState)
    })
  }

  createCard(backupModel) {
    const leftState = backupModel.leftState
    const backupState = backupModel.backupState
    const rightState = backupModel.rightState

    const isLeftBackuped = !!(leftState.backupLine1 || leftState.backupLine2)
    const isLeftFullBackuped = !!(leftState.backupLine1 && leftState.backupLine2)
    const isSelfBackuped = !!(backupState.backupLine1 || backupState.backupLine2)
    const isRightBackuped = !!(rightState.backupLine1 || rightState.backupLine2)
    const isRightFullBackuped = !!(rightState.backupLine1 && rightState.backupLine2)

    return m('.card.mb-4.shadow-sm', { style: 'min-width: 1000px;', key: `card-${backupModel.uuid}-key` }, [
      m('.card-header.d-flex.justify-content-between.align-items-baseline', [
        backupModel.isNew ? m('.h4', this.localized_.osdpBackupNewReserveTitle) : m('.h4', `${this.localized_.osdpBackupReserveTitle} ${backupModel.controller}`),
        this.createButtonBlock(backupModel)
      ]),
      m('.card-body.d-flex', [
        m('.flex-grow-1', [
          m('.d-flex', [
            m(`.card.d-flex.flex-grow-1.w-25.flex-column.p-3${isLeftBackuped ? '.border-dark' : ''}`, [
              m('.mb-2', this.localized_.osdpBackupReserveFrom),
              m('.mb-3', this.createSearchInput(backupModel, leftState)),
              m('.d-flex.mb-2', [
                m('.col-6.pl-0.pr-2', m('.card.pl-2.py-2', 'OSDP Line 1')),
                m('.col-6.px-0', leftState.backupLine1
                  ? this.createDraggableElem(backupModel, leftState.backupLine1, 1, leftState)
                  : this.createDropZone(backupModel, leftState.controller, 1, backupModel.leftState)),
              ]),
              m('.d-flex', [
                m('.col-6.pl-0.pr-2', m('.card.pl-2.py-2', 'OSDP Line 2')),
                m('.col-6.px-0', leftState.backupLine2
                  ? this.createDraggableElem(backupModel, leftState.backupLine2, 2, leftState)
                  : this.createDropZone(backupModel, leftState.controller, 2, backupModel.leftState)),
              ]),
            ]),

            m('.flex-column.flex-grow-1', [
              m(`.h-25${isLeftBackuped ? '.border-bottom.border-info' : ''}`),
              m('.h-25'),
              m(`.h-25${isLeftFullBackuped ? '.border-bottom.border-info' : ''}`),
            ]),

            m('.card.border-info.flex-grow-1.w-25.d-flex.flex-column.p-3', [
              m('.mb-2', this.localized_.osdpBackupReserveTo),
              m('.mb-3', this.createSearchInput(backupModel, backupState)),
              m('.d-flex.mb-2', [
                m('.col-6.pl-0.pr-2', backupState.disabled1
                  ? m('.card.pl-2.py-2', 'OSDP Line 1')
                  : this.createDraggableElem(backupModel, 1, null, backupState)),
                m('.col-6.px-0', backupState.backupLine1
                  ? this.createDraggableElem(backupModel, backupState.backupLine1, 1, backupState)
                  : this.createDropZone(backupModel, backupModel.controller, 1, backupState)),
              ]),
              m('.d-flex', [
                m('.col-6.pl-0.pr-2', backupState.disabled2
                  ? m('.card.pl-2.py-2', 'OSDP Line 2')
                  : this.createDraggableElem(backupModel, 2, null, backupState)),
                m('.col-6.px-0', backupState.backupLine2
                  ? this.createDraggableElem(backupModel, backupState.backupLine2, 2, backupState)
                  : this.createDropZone(backupModel, backupModel.controller, 2, backupState)),
              ]),
            ]),

            m('.flex-grow-1', [
              m('.h-25.d-flex', [
                m(`.flex-grow-1${(isRightBackuped || isSelfBackuped) ? '.border-bottom.border-info' : ''}`),
                m(`.flex-grow-1${isRightBackuped ? '.border-bottom.border-info' : ''}`)
              ]),
              m('.h-25.d-flex', [m(`.flex-grow-1${isSelfBackuped ? '.border-right.border-info' : ''}`), m('.flex-grow-1')]),
              m('.h-25.d-flex', [
                m(`.flex-grow-1${(isRightFullBackuped || isSelfBackuped) ? '.border-bottom.border-info' : ''}${isSelfBackuped ? '.border-right.border-info' : ''}`),
                m(`.flex-grow-1${isRightFullBackuped ? '.border-bottom.border-info' : ''}`)
              ])
            ]),

            m(`.card.flex-grow-1.w-25.d-flex.flex-column.p-3${isRightBackuped ? '.border-dark' : ''}`, [
              m('.mb-2', this.localized_.osdpBackupReserveFrom),
              m('.mb-3', this.createSearchInput(backupModel, rightState)),
              m('.d-flex.mb-2', [
                m('.col-6.pl-0.pr-2', m('.card.pl-2.py-2', 'OSDP Line 1')),
                m('.col-6.px-0', rightState.backupLine1
                  ? this.createDraggableElem(backupModel, rightState.backupLine1, 1, rightState)
                  : this.createDropZone(backupModel, rightState.controller, 1, rightState)),
              ]),
              m('.d-flex', [
                m('.col-6.pl-0.pr-2', m('.card.pl-2.py-2', 'OSDP Line 2')),
                m('.col-6.px-0', rightState.backupLine2
                  ? this.createDraggableElem(backupModel, rightState.backupLine2, 2, rightState)
                  : this.createDropZone(backupModel, rightState.controller, 2, rightState)),
              ]),
            ])
          ]),
        ]),
      ])
    ])
  }

  createButtonBlock(backupModel) {
    return m('.d-flex', [
      backupModel.isNew
        ? m('button.btn.btn-outline-success', {
          onclick: () => { this.onAdd(backupModel) },
          disabled: !(
            backupModel.controller && (
              (backupModel.line_1.controller && backupModel.line_1.line)
              || (backupModel.line_2.controller && backupModel.line_2.line)
            )
          )
        }, m('i.fa.fa-plus'))
        : m('button.btn.btn-outline-danger', {
          onclick: () => {
            const dialog = this.dialog_
            dialog.isShown = true
            dialog.header = this.localized_.osdpBackupDialogDeleteConfirmHeader
            dialog.body = this.localized_.osdpBackupDialogDeleteReserveConfirmBody.replace('#####', backupModel.controller)
            dialog.confirmCb = () => this.onDelete(backupModel)
          }
        }, m('i.fa.fa-trash-alt')),
    ])
  }

  createDialog() {
    const dialog = this.dialog_

    const cancelCb = () => { this.closeDialog() }
    const confirmCb = () => {
      dialog.confirmCb()
      this.closeDialog()
    }
    const body = [
      dialog.body
    ]

    return m(CustomDialog, {
      header: dialog.header,
      confirmCb,
      cancelCb,
      body
    })
  }

  createCardView() {
    return m('.col-12.col-lg-11', [
      this.backupModels_.map(model => this.createCard(model)),
      this.createCard(this.newBackup_)
    ])
  }

  createTableView() {
    return m('.col-12.col-lg-11', [
      m('.overflow-auto-x', m('', { style: 'min-width: 720px;' }, [
        m('table.table.table-striped.text-center', [
          m('thead', [
            m('tr', [
              m('th', this.localized_.osdpBackupReserveTo),
              m('th', this.localized_.osdpBackupReserveFirstFrom),
              m('th', this.localized_.osdpBackupReserveSecondFrom),
            ])
          ]),
          m('tbody', [
            this.backupModels_.map(backupModel => {
              const line1 = backupModel.line_1
              const line2 = backupModel.line_2

              return m('tr', [
                m('td', backupModel.controller),
                m('td', (line1.controller && line1.line) ? `${line1.controller} (${line1.line} OSDP ${this.localized_.osdpBackupLine})` : '-'),
                m('td', (line2.controller && line2.line) ? `${line2.controller} (${line2.line} OSDP ${this.localized_.osdpBackupLine})` : '-'),
              ])
            }),
          ])
        ])
      ])),
    ])
  }

  componentView() {
    return m('', [
      this.dialog_.isShown ? this.createDialog() : null,
      this.createHeader(),

      m('.row', [
        this.isTableView_
          ? this.createTableView()
          : this.createCardView()
      ])
    ])
  }
}

export default OsdpLinesBackup
