import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import OsdpLineBackupModel from '../../../models/osdp-line-backup'
import ControllerBackupState from './controller-backup-state'
import BasicComponent from '../../common/basic-component'
import VpnMember from '../../../models/vpn-members'
import SearchInput from '../../common/controls/search-input'

class OsdpLinesBackup extends BasicComponent {
  constructor() {
    super()
    this.backupModels_ = []
    this.vpnMembers_ = {}

    this.newBackup_ = {
      uuid: genUuid(),
      controller: '',
      line_1: {
        controller: '',
        line: null
      },
      line_2: {
        controller: '',
        line: null
      },

      isNew: true,
      searchText: '',

      leftState: new ControllerBackupState(),
      rightState: new ControllerBackupState(),
      backupState: new ControllerBackupState()
    }

    this.drag_ = {
      uuid: '',
      controller: '',
      line: null,
      controllerState: {}
    }
  }

  oninit() {
    super.oninit()
    OsdpLineBackupModel.loadAll()
      .then(backupModels => {
        this.backupModels_ = backupModels
        return VpnMember.loadAll()
      })
      .then(vpnMembers => { this.vpnMembers_ = vpnMembers })
      .catch(err => { this.onError(err) })
  }

  onSave() {}

  onControllerSearch(searchState, backupModel, controllerState) {
    searchState.isLoading = true
    const members = this.vpnMembers_.members
    const states = ['leftState', 'backupState', 'rightState']
    const options = []

    members.forEach(member => {
      const isUnused = states.every(state => backupModel[state].controller !== member.serial_)
      if (
        (controllerState.searchText.length && member.serial_.includes(controllerState.searchText) && isUnused)
        || (controllerState.searchText.length === 0 && isUnused)
      ) {
        options.push({ display: member.serial_, value: member.serial_ })
      }
    })

    searchState.options = options
    searchState.count = options.length
    if (searchState.options.length > 32) searchState.options.length = 32

    searchState.isLoading = false
    m.redraw()
  }

  syncBackupController(backupModel, controllerState) {
    if (controllerState === backupModel.backupState) {
      backupModel.controller = controllerState.controller
    }
  }

  clearDragElem() {
    const drag = this.drag_

    drag.uuid = ''
    drag.backupLine = null
    drag.oldLine = null
    drag.oldControllerState = {}
  }

  onDrag(event, backupModel, backupLine, oldLine, oldControllerState) {
    if (event.button === 0) {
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

      if (drag.oldLine) {
        drag.oldControllerState[`backupLine${drag.oldLine}`] = null
        drag.oldControllerState[`disabled${drag.oldLine}`] = false
      }

      controllerState[`backupLine${targetLine}`] = drag.backupLine
      backupModel.backupState[`disabled${drag.backupLine}`] = true

      this.clearDragElem()
    }
  }

  isDropValid(backupModel, targetController, targetLine, controllerState) {
    const drag = this.drag_

    return !(
      drag.uuid !== backupModel.uuid
      || (controllerState === drag.oldControllerState && drag.backupLine === targetLine)
    )
  }

  createHeader() {
    return m('nav.navbar.sticky-top.bg-light.p-3.mb-3.shadow-sm', [
      m('button.btn.btn-outline-secondary', {
        onclick: this.onSave.bind(this),
      }, 'Сохранить')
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
      customSearchFunc: searchState => { this.onControllerSearch(searchState, backupModel, controllerState) },
      onInputClick: (e, searchState) => { this.onControllerSearch(searchState, backupModel, controllerState) },
      onclick: () => { this.syncBackupController(backupModel, controllerState) },
      onclear: () => { this.syncBackupController(backupModel, controllerState) }
    })
  }

  createDraggableElem(backupModel, backupLine, oldLine, oldControllerState) {
    return m('.card.flex-row.flex-grow-1.align-items-baseline.border-info.py-1.px-3', {
      style: 'cursor: move;',
      draggable: true,
      onmousedown: event => { this.onDrag(event, backupModel, backupLine, oldLine, oldControllerState || {}) },
      onmouseup: () => { this.clearDragElem() },
      ondragend: () => { this.clearDragElem() }
    }, [
      m('i.fas.fa-ellipsis-v.btn-outline-info'),
      m('.ml-2', `OSDP Line ${backupLine}`)
    ])
  }

  createDropZone(backupModel, controller, line, controllerState) {
    const dashedBorderStyle = 'border: 4px dashed rgb(108,117,125, .4);'

    return m('.card.w-50', {
      style: dashedBorderStyle,
      ondragover: event => { event.preventDefault() },
      ondrop: this.onDrop.bind(this, backupModel, controller, line, controllerState)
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

    return m('.card.mb-4.shadow-sm', { style: 'min-width: 1000px;' }, [
      m('.card-header', backupModel.isNew ? 'Новое резервирование' : `Резервирование контроллером ${backupModel.controller}`),
      m('.card-body.d-flex', [
        m('.flex-grow-1', [
        // m('.overflow-auto-x.flex-grow-1', [
          m('.d-flex', [
            m(`.card.d-flex.flex-grow-1.w-25.flex-column.p-3${isLeftBackuped ? '.border-dark' : ''}`, [
              m('.mb-2', 'Резервируемый контроллер'),
              m('.mb-3', this.createSearchInput(backupModel, leftState)),
              m('.d-flex.mb-2', [
                m('.card.w-50.pl-2.py-1.mr-2', 'OSDP Line 1'),
                leftState.backupLine1
                  ? m('.w-50', this.createDraggableElem(backupModel, leftState.backupLine1, 1, leftState))
                  : this.createDropZone(backupModel, leftState.controller, 1, backupModel.leftState),
              ]),
              m('.d-flex', [
                m('.card.w-50.pl-2.py-1.mr-2', 'OSDP Line 2'),
                leftState.backupLine2
                  ? m('.w-50', this.createDraggableElem(backupModel, leftState.backupLine2, 2, leftState))
                  : this.createDropZone(backupModel, leftState.controller, 2, backupModel.leftState),
              ]),
            ]),

            m('.flex-column.flex-grow-1', [
              m(`.h-25${isLeftBackuped ? '.border-bottom.border-info' : ''}`),
              m('.h-25'),
              m(`.h-25${isLeftFullBackuped ? '.border-bottom.border-info' : ''}`),
            ]),

            m('.card.border-info.flex-grow-1.w-25.d-flex.flex-column.p-3', [
              m('.mb-2', 'Резервный контроллер'),
              m('.mb-3', this.createSearchInput(backupModel, backupState)),
              m('.d-flex.mb-2', [
                backupState.disabled1
                  ? m('.card.w-50.pl-2.py-1.mr-2', 'OSDP Line 1')
                  : m('.w-50.mr-2', this.createDraggableElem(backupModel, 1, null, backupState)),
                backupState.backupLine1
                  ? m('.w-50', this.createDraggableElem(backupModel, backupState.backupLine1, 1, backupState))
                  : this.createDropZone(backupModel, backupModel.controller, 1, backupState),
              ]),
              m('.d-flex', [
                backupState.disabled2
                  ? m('.card.w-50.pl-2.py-1.mr-2', 'OSDP Line 2')
                  : m('.w-50.mr-2', this.createDraggableElem(backupModel, 2, null, backupState)),
                backupState.backupLine2
                  ? m('.w-50', this.createDraggableElem(backupModel, backupState.backupLine2, 2, backupState))
                  : this.createDropZone(backupModel, backupModel.controller, 2, backupState),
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
              m('.mb-2', 'Резервируемый контроллер'),
              m('.mb-3', this.createSearchInput(backupModel, rightState)),
              m('.d-flex.mb-2', [
                m('.card.w-50.pl-2.py-1.mr-2', 'OSDP Line 1'),
                rightState.backupLine1
                  ? m('.w-50', this.createDraggableElem(backupModel, rightState.backupLine1, 1, rightState))
                  : this.createDropZone(backupModel, rightState.controller, 1, rightState),
              ]),
              m('.d-flex', [
                m('.card.w-50.pl-2.py-1.mr-2', 'OSDP Line 2'),
                rightState.backupLine2
                  ? m('.w-50', this.createDraggableElem(backupModel, rightState.backupLine2, 2, rightState))
                  : this.createDropZone(backupModel, rightState.controller, 2, rightState),
              ]),
            ])
          ]),
        ]),
      ])
    ])
  }

  componentView() {
    return m('', [
      this.createHeader(),
      m('.col-12.col-lg-11 ', [
        this.createCard(this.newBackup_)
      ]),
    ])
  }
}

export default OsdpLinesBackup
