import m from 'mithril'
import {
  DateTime,
  Duration,
  FixedOffsetZone,
  LocalZone
} from 'luxon'
import { jsPDF } from 'jspdf'
import 'jspdf-autotable'
import ExcelJS from 'exceljs'
import DateTimeInput from '../date-time/date-time-input'
import SelectInput from '../common/controls/select-input'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import AccessEventModel from '../../models/access-event'
import StaffModel from '../../models/staff'
import Status from '../status'
import DurationInput from '../date-time/duration-input'
import ZonesSelect from './zones-select'
import AccessPointModel from '../../models/access-point-v2/access-point'
import DirectionFilter from './util/direction-filter'
import Popover from '../../../node_modules/bootstrap/js/src/popover'

import ExcelUtil from './util/excel-util'

export default class DailyTtReport {
  constructor() {
    this.dt_ = DateTime.local()
    this.startDt_ = DateTime.local().set({ hour: 9, minute: 0 })
    this.endDt_ = DateTime.local().set({ hour: 18, minute: 0 })
    this.dayDuration_ = Duration.fromObject({ hours: 9, minutes: 0 })
    this.loading_ = false
    this.staffMap_ = {}
    this.apb_ = []
    this.status_ = new Status()
    this.filtered_ = []
    this.filteredGrouped_ = {}
    this.nameFilter_ = ''
    this.allEvents_ = true
    this.colCount = 9// количество столбцов в таблице
    this.isCreatedReport = false

    this.props_ = []
    this.addProps_name_ = undefined
    this.addProps_displayName_ = undefined
    this.dirs_ = []
    this.groupBy_ = 'null'
    this.exporting_ = false
    this.format_ = 'CSV'
    this.delimeter_ = ';'

    this.lunchBreakMode_ = false
    this.lunchBreak_ = 60
    this.countTimeMode_ = false
    this.unused_terras = []
    this.outer_zones = []
    this.inner_zones = []
  }

  async onCreateReport() {
    if (this.countTimeMode_ && (this.inner_zones.length === 0 || this.outer_zones.length === 0)) {
      if (this.inner_zones.length === 0) {
        document.getElementById('inner_select').focus()
      }
      if (this.outer_zones.length === 0) {
        document.getElementById('outer_select').focus()
      }
      return
    }
    this.loading_ = true
    this.defaultDuration = Duration.fromObject(this.dayDuration_.values)
    this.staffMap_ = {}
    this.apb_ = []
    this.showPairsPopovers = this.countTimeMode_ && this.inner_zones.length && this.outer_zones.length
    if (this.countTimeMode_ && this.inner_zones.length && this.outer_zones.length) {
      this.classifyDirection_ = DirectionFilter.getClassificationFunc(this.inner_zones, this.outer_zones)
    }

    try {
      const from = this.dt_.startOf('day').toJSDate()
      const to = this.dt_.endOf('day').toJSDate()
      let cursor

      do {
        const res = await AccessEventModel.find(from, to, cursor)
        cursor = res.cursor
        res.events.forEach(event => this.handleEvent(event))
      } while (cursor)

      for (const uuid in this.staffMap_) {
        try {
          const info = this.staffMap_[uuid]
          info.employee = await StaffModel.load(uuid)
          this.apb_.push(info)
        } catch (err) {
          // TODO: Handle error
        }
      }

      // Sort by name
      this.apb_.sort((a, b) => {
        if (a.employee.full_name < b.employee.full_name) { return -1 }
        if (a.employee.full_name > b.employee.full_name) { return 1 }
        return 0
      })
      const idsForStay = []
      // Calculate interval
      this.apb_.forEach((info, idx) => {
        if (this.lunchBreakMode_) {
          info.duration = info.last.diff(info.first).minus({ minutes: this.lunchBreak_ })
        } else {
          info.duration = info.last.diff(info.first)
        }
        // this.calculateViolations(info)
        if (this.countTimeMode_) {
          this.calculatePassagesPairs(info)
          const pairs = []
          let popoverText = ''
          for (const item in info.pairsPassages) {
            pairs.push({
              enter: info.pairsPassages[item].enterance ? info.pairsPassages[item].enterance.time.toFormat('HH:mm') : '??:??',
              exit: info.pairsPassages[item].exit ? info.pairsPassages[item].exit.time.toFormat('HH:mm') : '??:??',
              duration: info.pairsPassages[item].lengthPair ? info.pairsPassages[item].lengthPair.toFormat('h:mm') : '??:??'
            })
            popoverText += `<span class="${pairs[item].duration === '??:??' ? 'text-danger' : ''}">${pairs[item].enter} - ${pairs[item].exit} = ${pairs[item].duration}</span><br>`
          }
          info.popoverText = popoverText
        }
        this.calculateViolations(info)
        if (!((this.countTimeMode_ && info.passages && info.passages.length === 0) || (this.countTimeMode_ && info.pairsPassages && info.pairsPassages.length === 0))) {
          idsForStay.push(idx)
        }
      })
      const temparr = []
      idsForStay.forEach(item => temparr.push(this.apb_[item]))
      this.apb_ = temparr
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/reports/daily_tt_report' }); return }
      this.status_.error = `Ошибка во время составления отчёта: ${err.message}`
    }

    this.onApplyFilter(this.nameFilter_)
    this.groupingByProp(this.groupBy_)
    this.loading_ = false
    m.redraw()
    const popoverTriggerList = document.querySelectorAll('[data-toggle="popover"]')
    // eslint-disable-next-line no-unused-vars
    const popoverList = [...popoverTriggerList].map(item => new Popover(item))
    this.isCreatedReport = true
  }

  handleEvent(event) {
    if (!event.user_uuid || (!this.allEvents_ && event.event_type !== 'EXECUTED')) { return }

    const dt = DateTime.fromMillis(event.timestamp, { zone: event.tz_offset ? FixedOffsetZone.instance(event.tz_offset) : LocalZone.instance })
    let info = this.staffMap_[event.user_uuid]
    if (!info) { info = {}; this.staffMap_[event.user_uuid] = info }

    if (!info.first) { info.first = dt }
    if (!info.last) { info.last = dt } else if (info.first > dt) { info.first = dt }
    if (this.countTimeMode_ && this.inner_zones.length && this.outer_zones.length) {
      if (!info.passages) {
        info.passages = []
      }
      if (this.classifyDirection_(event, this.inner_zones, this.outer_zones)) {
        info.passages.push({
          type: this.classifyDirection_(event, this.inner_zones, this.outer_zones),
          time: dt,
          from: event.from,
          to: event.to
        })
      }
    }
  }

  calculatePassagesPairs(info) {
    let pairsCounter = 0
    if (info.passages) {
      for (let j = info.passages.length - 1; j >= 0; j--) {
        if (!info.pairsPassages) {
          info.pairsPassages = []
        }
        if (info.pairsPassages.length === 0) {
          if (info.passages[j].type === 'ENTRANCE') {
            info.pairsPassages.push({
              enterance: info.passages[j],
            })
            pairsCounter++
          }
        } else {
          switch (info.passages[j].type) {
            case 'EXIT':
              if (info.pairsPassages[pairsCounter - 1].enterance && !info.pairsPassages[pairsCounter - 1].exit) {
                info.pairsPassages[pairsCounter - 1].exit = info.passages[j]
              } else {
                info.pairsPassages.push({
                  exit: info.passages[j],
                })
                pairsCounter++
              }
              break
            case 'ENTRANCE':
              info.pairsPassages.push({
                enterance: info.passages[j],
              })
              pairsCounter++
              break
            default:
              break
          }
        }
      }
      if (info.pairsPassages) {
        for (let y = 0; y < info.pairsPassages.length; y++) {
          const pair = info.pairsPassages[y]
          if (pair.exit && pair.enterance) {
            pair.lengthPair = pair.exit.time.diff(pair.enterance.time)
            if (info.durationWithPairs) {
              info.durationWithPairs = info.durationWithPairs.plus(pair.lengthPair)
            } else { info.durationWithPairs = pair.lengthPair }
          } else {
            info.isWithoutPair = true
          }
          info.hasViolationsWithPairs = info.durationWithPairs < this.dayDuration_
        }
        if (this.lunchBreakMode_ && info.durationWithPairs) {
          info.durationWithPairs = info.durationWithPairs.minus({ minutes: this.lunchBreak_ })
          info.hasViolationsWithPairs = info.durationWithPairs < this.dayDuration_
        }
        if (info.pairsPassages[0]) {
          info.first = info.pairsPassages[0].enterance.time
        }
        // eslint-disable-next-line for-direction
        let isLastUpdate = false
        for (let t = info.pairsPassages.length - 1; t >= 0; t--) {
          if (info.pairsPassages[t] && info.pairsPassages[t].exit) {
            info.last = info.pairsPassages[t].exit.time
            isLastUpdate = true
            break
          }
        }
        if (!isLastUpdate && info.pairsPassages[0]) {
          info.last = info.pairsPassages[0].enterance.time
        }
      }
    }
  }

  oninit() {
    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props.filter(prop => prop.default !== true)
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs.sort()
        return AccessPointModel.loadAll()
      })
      .then(points => {
        points.forEach(point => point.tags.forEach(tag => {
          if (!this.unused_terras.find(terra => terra === tag)) { this.unused_terras.push(tag) }
        }))
      })
      .catch(() => {})
  }

  oncreate() {
    m.mount(document.getElementById('daily_apb_status'), this.status_)
    const popoverTriggerList = document.querySelectorAll('[data-toggle="popover"]')
    // eslint-disable-next-line no-unused-vars
    const popoverList = [...popoverTriggerList].map(item => new Popover(item))
  }

  onupdate() {
    if (this.props_.selectedProps_ !== this.addProps_name_) {
      const selectedProp = this.props_.find(prop => prop.name === this.props_.selectedProps_)
      this.addProps_name_ = selectedProp ? selectedProp.name : undefined
      this.addProps_displayName_ = selectedProp ? selectedProp.display_name : undefined
      m.redraw()
    }
    const popoverTriggerList = document.querySelectorAll('[data-toggle="popover"]')
    // eslint-disable-next-line no-unused-vars
    const popoverList = [...popoverTriggerList].map(item => new Popover(item))
  }

  onApplyFilter(value = '') {
    this.nameFilter_ = value.toLocaleLowerCase()
    if (!value) {
      this.filtered_ = this.apb_
      if (this.groupBy_ !== 'null') {
        this.groupingByProp(this.groupBy_)
      }
      return
    }

    this.filtered_ = this.apb_.filter(info => info.employee.full_name.toLocaleLowerCase().indexOf(this.nameFilter_) !== -1)
    if (this.groupBy_ !== 'null') {
      this.groupingByProp(this.groupBy_)
    }
  }

  onDateSelected(dt) {
    this.dt_ = dt
    this.startDt_ = this.startDt_.set({ day: dt.day, month: dt.month, year: dt.year })
    this.endDt_ = this.endDt_.set({ day: dt.day, month: dt.month, year: dt.year })
  }

  calculateViolations(info) {
    info.start_violation = info.first > this.startDt_ ? info.first.diff(this.startDt_) : null
    info.end_violation = info.last < this.endDt_ ? this.endDt_.diff(info.last) : null
    info.length_violation = this.dayDuration_ > info.duration ? this.dayDuration_.minus(info.duration) : null
  }

  groupingByProp(prop) {
    if (prop) {
      const groupsArr = this.filtered_.reduce((groups, item) => {
        const group = (groups[item.employee.data_[prop]] || [])
        group.push(item)
        groups[item.employee.data_[prop]] = group
        return groups
      }, {})

      this.filteredGrouped_ = groupsArr
    }
  }

  async generateJSON() {
    const result = []
    if (Object.keys(this.filteredGrouped_).length !== 0 && Object.keys(this.filteredGrouped_)[0] !== 'undefined') {
      Object.keys(this.filteredGrouped_).forEach(item => {
        result.push({
          group_name: item,
          group_data: this.filteredGrouped_[item].map(i => ({
            full_name: i.employee.full_name,
            additional_field: i.employee.data_[this.addProps_name_],
            first: i.first,
            last: i.last,
            duration: i.duration,
            start_violation: i.start_violation,
            end_violation: i.end_violation,
            length_violation: i.length_violation,
            passages: i.passages,
            pairs_of_passages: i.pairsPassages,
            duration_with_pairs: i.durationWithPairs
          }))
        })
      })
      return JSON.stringify(result)
    }
    this.filtered_.forEach(item => {
      result.push({
        full_name: item.employee.full_name,
        additional_field: item.employee.data_[this.addProps_name_],
        first: item.first,
        last: item.last,
        duration: item.duration,
        start_violation: item.start_violation,
        end_violation: item.end_violation,
        length_violation: item.length_violation,
        passages: item.passages,
        pairs_of_passages: item.pairsPassages,
        duration_with_pairs: item.durationWithPairs
      })
    })
    return JSON.stringify(result)
  }

  async generateCSV() {
    const rows = ['\uFEFF']
    rows.push(`Режим расчета рабочего времени: ${this.countTimeMode_ ? 'учет проходов в течении дня\n' : 'первый проход - последний проход\n'}`)
    rows.push(`Учет перерыва на обед: ${this.lunchBreakMode_ ? 'да\n' : 'нет\n'}`)
    rows.push('\n')
    rows.push(`ФИО${this.delimeter_}${this.addProps_name_ ? this.addProps_displayName_ + this.delimeter_ : ''}Приход${this.delimeter_}Опоздание${this.delimeter_}Уход${this.delimeter_}Уход раньше${this.delimeter_}Отработано${this.delimeter_}Пропущено${this.countTimeMode_ ? `${this.delimeter_}Пары проходов\n` : '\n'}`)
    const dataTable = this.generateDataForExport().flat()
    const uniqueArray = dataTable.filter((item, pos) => dataTable.indexOf(item) === pos)
    if (this.showPairsPopovers) {
      uniqueArray.forEach(row => {
        let pairsText = ''
        if (Array.isArray(row)) {
          row[row.length - 1].forEach(item => {
            pairsText += `${item.enter} - ${item.exit} = ${item.duration} | `
          })
          row[row.length - 1] = pairsText
        }
      })
    }
    uniqueArray.forEach(row => {
      if (Array.isArray(row)) {
        rows.push(`${row[0]}${this.delimeter_}${this.addProps_name_ ? row[1] + this.delimeter_ : ''}${row[2]}${this.delimeter_}${row[3]}${this.delimeter_}${row[4]}${this.delimeter_}${row[5]}${this.delimeter_}${row[6]}${this.delimeter_}${row[7]}${this.countTimeMode_ ? `${this.delimeter_}${row[8]}\n` : '\n'}`)
      } else rows.push(`${row !== 'undefined' ? row : ''}\n`)
    })
    return rows
  }

  generateDataForExport() {
    return Object.keys(this.filteredGrouped_).map(elem => this.filteredGrouped_[elem].map(item => {
      let duration = '', length_violation = ''
      const name = item.employee.full_name
      const field = this.addProps_name_ ? item.employee.data_[this.addProps_name_] : ''
      const first = item.first.toFormat('HH:mm')
      const start_violation = item.start_violation ? item.start_violation.toFormat('h:mm') : ''
      const last = item.last.toFormat('HH:mm')
      const end_violation = item.end_violation ? item.end_violation.toFormat('h:mm') : ''
      if (this.showPairsPopovers) {
        if (item.durationWithPairs) {
          const temp = item.durationWithPairs.toFormat('h:mm').split(':')
          if (temp[0] >= 0 && temp[1] >= 0) {
            duration = item.durationWithPairs.toFormat('h:mm')
          } else {
            duration = '0:00'
          }
        } else {
          duration = '0:00'
        }
      } else {
        const temp = item.duration.toFormat('h:mm').split(':')
        if (temp[0] >= 0 && temp[1] >= 0) {
          duration = item.duration.toFormat('h:mm')
        } else {
          duration = '0:00'
        }
      }

      if (this.showPairsPopovers) {
        if (item.hasViolationsWithPairs) {
          const temp1 = item.durationWithPairs.toFormat('h:mm').split(':')
          if (temp1[0] >= 0 && temp1[1] >= 0) {
            length_violation = this.dayDuration_.minus(item.durationWithPairs).toFormat('h:mm')
          } else {
            length_violation = this.dayDuration_.toFormat('h:mm')
          }
        } else if (item.durationWithPairs) {
          length_violation = ''
        } else {
          length_violation = this.dayDuration_.toFormat('h:mm')
        }
      } else if (item.length_violation) {
        length_violation = item.length_violation.toFormat('h:mm')
      } else {
        length_violation = ''
      }
      const pairs = []
      for (const i in item.pairsPassages) {
        pairs.push({
          enter: item.pairsPassages[i].enterance ? item.pairsPassages[i].enterance.time.toFormat('HH:mm') : '??:??',
          exit: item.pairsPassages[i].exit ? item.pairsPassages[i].exit.time.toFormat('HH:mm') : '??:??',
          duration: item.pairsPassages[i].lengthPair ? item.pairsPassages[i].lengthPair.toFormat('h:mm') : '??:??'
        })
      }
      return [elem, [
        name,
        field,
        first,
        start_violation,
        last,
        end_violation,
        duration,
        length_violation,
        pairs
      ]]
    })).flat()
  }

  generatePDF() {
    this.stage_ = 'Генерация PDF'
    // eslint-disable-next-line new-cap
    const doc = new jsPDF({ putOnlyUsedFonts: true, orientation: 'landscape' })
    doc.setFont('PTSans-Regular') // set font
    let finalY = 5

    doc.setFontSize(14)
    doc.setTextColor(0, 0, 0)
    doc.text(`Дневной отчет за ${this.dt_.toFormat('dd.MM.yyyy')}`, 15, finalY + 5)
    doc.setFontSize(12)
    doc.setTextColor(100)
    doc.text(`Режим расчета рабочего времени: ${this.countTimeMode_ ? 'учет проходов в течении дня' : 'первый проход - последний проход'}`, 15, finalY + 15)
    doc.text(`Учет перерыва на обед: ${this.lunchBreakMode_ ? 'да' : 'нет'}`, 15, finalY + 20)

    doc.setTextColor(0, 0, 0)

    const rows = this.generateDataForExport().flat()
    const uniqueArray = rows.filter((item, pos) => rows.indexOf(item) === pos)
    if (this.showPairsPopovers) {
      uniqueArray.forEach(row => {
        if (Array.isArray(row)) {
          let pairsText = ''
          row[row.length - 1].forEach(item => {
            pairsText += `${item.enter} - ${item.exit} = ${item.duration}\n`
          })
          row[row.length - 1] = pairsText
        }
      })
    }
    uniqueArray.forEach((row, idx) => {
      if (!Array.isArray(row)) {
        uniqueArray[idx] = [row !== 'undefined' ? row : '', '']
      }
    })
    const headers = [
      'ФИО',
      this.addProps_displayName_,
      'Приход',
      'Опоздание',
      'Уход',
      'Уход раньше',
      'Отработано',
      'Пропущено',
      this.showPairsPopovers ? 'Пары проходов' : ''
    ]

    doc.autoTable({
      startY: finalY + 25,
      styles: { font: 'PTSans-Regular', fontStyle: 'normal' },
      head: [headers],
      body: uniqueArray
    })
    finalY = doc.lastAutoTable.finalY

    doc.save(`day_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}.pdf`)
  }

  async generateXLS() {
    const headersTemp = ['ФИО']
    if (this.addProps_displayName_) {
      headersTemp.push(this.addProps_displayName_)
    }

    const headers = headersTemp.concat(['Приход',
      'Опоздание',
      'Уход',
      'Уход раньше',
      'Отработано',
      'Пропущено',
      this.showPairsPopovers ? 'Пары проходов' : null
    ])
    const xlsData = this.generateDataForExport().flat()
    const uniqueArray = xlsData.filter((item, pos) => xlsData.indexOf(item) === pos)
    const excelUnil = new ExcelUtil()
    this.stage_ = 'Генерация XLSX'

    const workbook = new ExcelJS.Workbook()
    workbook.created = new Date()
    const sheet = workbook.addWorksheet(`Дневной отчет за ${this.dt_.toFormat('dd.MM.yyyy')}`)
    excelUnil.setInfoHeader(sheet, this.countTimeMode_, this.dt_.toFormat('dd.MM.yyyy'), this.lunchBreakMode_)

    let rowNum = 7
    const row = sheet.getRow(rowNum)
    rowNum++
    row.values = headers
    row.eachCell((cell) => {
      cell.alignment = { vertical: 'middle', horizontal: 'center' }
      cell.border = {
        top: { style: 'thin' },
        right: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
      }
      cell.font = { bold: true }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'D3D3D3' }
      }
    })
    for (let i = 0; i < uniqueArray.length; i++) {
      const rowData = sheet.getRow(rowNum)
      if (Array.isArray(uniqueArray[i])) {
        if (!this.addProps_displayName_) {
          uniqueArray[i].splice(1, 1)
        }
        if (this.countTimeMode_) {
          let pairText = ''
          const pairs = uniqueArray[i].slice(-1)
          if (pairs[0].length > 0) {
            for (let j = 0; j < pairs[0].length; j++) {
              pairText += `${pairs[0][j].enter} - ${pairs[0][j].exit} = ${pairs[0][j].duration}\r`
            }
          }
          uniqueArray[i][uniqueArray[i].length - 1] = pairText
        } else { uniqueArray[i][uniqueArray[i].length - 1] = null }
        rowData.values = uniqueArray[i]
        rowData.eachCell((cell) => {
          cell.alignment = { vertical: 'middle', horizontal: 'center' }
          cell.border = {
            top: { style: 'thin' },
            right: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
          }
        })
        rowNum++
      } else {
        sheet.getCell(`A${rowNum}`).value = uniqueArray[i] !== 'undefined' ? uniqueArray[i] : ''
        sheet.getCell(`A${rowNum}`).font = { bold: true }
        sheet.getCell(`A${rowNum}`).border = {
          top: { style: 'thin' },
          right: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
        }
        sheet.mergeCells(`A${rowNum}:${this.countTimeMode_ ? 'H' : 'G'}${rowNum}`)
        rowNum++
      }
    }
    sheet.getColumn('A').width = 34
    sheet.getColumn('B').width = 10
    sheet.getColumn('C').width = 13
    sheet.getColumn('D').width = 10
    sheet.getColumn('E').width = 13
    sheet.getColumn('F').width = 13
    sheet.getColumn('G').width = 13
    if (this.countTimeMode_) {
      sheet.getColumn('H').width = 17
    }
    return workbook.xlsx.writeBuffer().then((data) => new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  }

  createFileLink(file) {
    const url = window.URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    let ext
    switch (this.format_) {
      case 'JSON':
        ext = '.json'
        break
      case 'XLSX':
        ext = '.xlsx'
        break
      case 'CSV':
        ext = '.csv'
        break
      default:
        ext = '.txt'
        break
    }
    link.download = `tt_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}${ext}`
    document.body.append(link)
    link.click()
    window.setImmediate(() => {
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)
    })
  }

  async onExport() {
    this.exporting_ = true
    try {
      let file
      let rows
      switch (this.format_) {
        case 'PDF':
          this.generatePDF()
          break
        case 'XLSX':
          file = await this.generateXLS()
          this.createFileLink(file)
          break
        case 'JSON':
          this.stage_ = 'Генерация JSON'
          file = new Blob([await this.generateJSON()])
          this.createFileLink(file)
          break
        case 'CSV':
          this.stage_ = 'Генерация CSV'
          rows = await this.generateCSV()
          file = new Blob(rows, { endings: 'native', type: 'binary' })
          this.createFileLink(file)
          break
        default:
      }
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/reports/daily_tt_report' }); return }
      this.status_.error = `Ошибка во время экспорта: ${err.message}`
    }
  }

  view() {
    return m('daily_tt_report', [
      m('#daily_apb_status'),
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('form.w-100.px-2.pb-1', { onsubmit: event => { event.preventDefault(); this.onCreateReport() } }, [
          m('.form-row',
            // Date
            m('.col-xl-3',
              m('.input-group.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'За')),
                m(DateTimeInput, { mode: 'date', date_time: this.dt_, on_change: dt => this.onDateSelected(dt) })
              ])),
            // Work day specs
            m('.col-md-3',
              m('.input-group.with-prepend.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Начало')),
                m(DateTimeInput, { mode: 'time', date_time: this.startDt_, on_change: dt => { this.startDt_ = dt } })
              ])),
            m('.col-md-3',
              m('.input-group.with-prepend.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Окончание')),
                m(DateTimeInput, { mode: 'time', date_time: this.endDt_, on_change: dt => { this.endDt_ = dt } })
              ])),
            // Day length
            m('.col-md-3',
              m('.input-group.with-prepend.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Рабочий день')),
                m(DurationInput, { duration: this.dayDuration_, on_change: duration => { this.dayDuration_ = duration } }),
              ])),
            // Events
            m('.col-xl-6',
              m('.input-group.mb-1', [
                m('select.custom-select', {
                  value: this.allEvents_,
                  onchange: m.withAttr('value', value => { this.allEvents_ = (value === 'true') })
                }, [
                  m('option', { value: 'true', selected: this.allEvents_ }, 'Учитывать все события'),
                  m('option', { value: 'false', selected: !this.allEvents_ }, 'Учитывать только совершённые проходы')
                ])
              ])),
            m('.col-xl-3',
              m('.input-group.mb-1', { style: 'margin-top: 0.5rem;' }, [m('input.mr-1', {
                type: 'checkbox',
                checked: this.lunchBreakMode_,
                id: 'lunch_break_toggle',
                onchange: event => {
                  if (event.target.checked) {
                    this.lunchBreakMode_ = true
                  } else {
                    this.lunchBreakMode_ = false
                  }
                }
              }),
              m('label', { for: 'lunch_break_toggle', style: 'margin-bottom: 0' }, 'Учитывать перерыв на обед')])),
            this.lunchBreakMode_ ? m('.col-xl-3',
              m('.input-group.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Длительность перерыва')),
                m('input.form-control', {
                  type: 'text',
                  value: this.lunchBreak_,
                  disabled: this.loading_,
                  placeholder: 'мин',
                  oninput: m.withAttr('value', value => { this.lunchBreak_ = value })
                })
              ])) : null,
            m('.col-xl-12.mb-2',
              m('.input-group.mb-1', { style: 'margin-top: 0.5rem;' }, [m('input.mr-1', {
                type: 'checkbox',
                checked: this.countTimeMode_,
                id: 'count_time_toggle',
                onchange: event => {
                  if (event.target.checked) {
                    this.countTimeMode_ = true
                  } else {
                    this.countTimeMode_ = false
                  }
                }
              }),
              m('label', { for: 'count_time_toggle', style: 'margin-bottom: 0' }, ['Учитывать проходы в течении дня',
                this.countTimeMode_ && (this.outer_zones.length !== 0 || this.inner_zones.length !== 0) ? m('button.btn.btn-light.mb-1.ml-1', {
                  type: 'button',
                  title: 'Поменять местами зоны',
                  onclick: () => {
                    const tempOut = this.outer_zones.slice()
                    const tempIn = this.inner_zones.slice()
                    this.outer_zones.splice(0, this.outer_zones.length)
                    this.outer_zones.push(...tempIn)
                    this.inner_zones.splice(0, this.inner_zones.length)
                    this.inner_zones.push(...tempOut)
                  }
                }, m('i.fas.fa-exchange-alt')) : null])])),
            this.countTimeMode_ ? m('.col-xl-6',
              m('.mb-2', m(ZonesSelect, {
                items: this.unused_terras,
                selected_items: this.outer_zones,
                label: 'Внешние зоны',
                validate: this.countTimeMode_,
                id: 'outer_select'
              })),)
              : null,
            this.countTimeMode_ ? m('.col-xl-6',
              m('.mb-2', m(ZonesSelect, {
                items: this.unused_terras,
                selected_items: this.inner_zones,
                label: 'Внутренние зоны',
                validate: this.countTimeMode_,
                id: 'inner_select'
              })),)
              : null,
            m('.col-xl-12',
              m('button.btn.btn-outline-danger', {
                type: 'submit',
                disabled: this.loading_
              }, this.loading_ ? m('.spinner-grow.spinner-grow-sm') : 'Сформировать отчёт')))
        ]),
        m('.form-row',) // form
      ]), // nav

      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('form.w-100.px-2.pb-1', { onsubmit: event => { event.preventDefault() } }, [
          m('.form-row', [
            // Name filter
            m('.col-xl-4',
              m('.input-group.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Фильтр по имени')),
                m('input.form-control', {
                  type: 'search',
                  value: this.nameFilter_,
                  disabled: this.loading_,
                  oninput: m.withAttr('value', value => this.onApplyFilter(value))
                })
              ])),
            // sub filter
            m('.col-xl-4', [
              m(SelectInput, {
                name: 'Доп. поле',
                model: this.props_,
                model_prop: 'selectedProps_',
                onchange: (event) => {
                  // eslint-disable-next-line no-unused-expressions
                  event.selectedProps_ === 'null' ? this.colCount = 9 : this.colCount = 10
                },
                options: [{ value: null, name: 'Без доп. поля' }].concat(
                  this.props_.map(prop_item => ({
                    value: prop_item.name,
                    name: prop_item.display_name
                  }))
                ),
              }),
            ]),
            m('.col-md-4', [
              m('.input-group.with-prepend', [
                m('.input-group-prepend', m('.input-group-text', 'Группировать по')),
                m('select.custom-select', {
                  value: this.groupBy_,
                  onchange: m.withAttr('value', value => {
                    this.groupBy_ = value
                    this.groupingByProp(this.groupBy_)
                  })
                },
                [{ name: null, display_name: 'Без группировки' }].concat(this.props_).map(item => m('option', { key: item.name, value: item.name, selected: item.name === this.groupBy_ }, item.display_name)))
              ])
            ]),
          ]),
        ]),
      ]), // form
      this.filtered_.length
        ? m('nav.navbar.navbar-expand-lg.navbar-light.bg-light.mb-4', [
          m('form.w-100.px-2.pb-1', m('.form-row', [
            m('div', { class: this.format_ === 'CSV' ? 'col-6 col-lg-4 col-xl-3' : 'col-lg-7 col-xl-5' }, m('select.custom-select.mr-2.mb-1', {
              value: this.format_,
              onchange: m.withAttr('value', value => { this.format_ = value })
            }, [
              m('option', { selected: this.format_ === 'CSV', value: 'CSV' }, 'Формат CSV'),
              m('option', { selected: this.format_ === 'JSON', value: 'JSON' }, 'Формат JSON'),
              m('option', { selected: this.format_ === 'PDF', value: 'PDF' }, 'Формат PDF'),
              m('option', { selected: this.format_ === 'XLSX', value: 'XLSX' }, 'Формат XLSX')
            ])),
            // Delimeter
            this.format_ === 'CSV' ? m('.col-6.col-lg-3.col-xl-2', m('select.custom-select.mr-2.mb-2', {
              value: this.delimeter_,
              oninput: m.withAttr('value', value => { this.delimeter_ = value })
            }, [
              m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
              m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
              m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция'),
            ])) : null,
            m('.col-lg-auto', m('button.btn.btn-outline-secondary', {
              onclick: (event) => { event.preventDefault(); this.onExport() }
            }, 'скачать')),
          ]))]) : null,
      // Report table
      this.groupBy_ !== 'null'
        ? m('div', m('.table-responsive-lg', m('table.table.table-sm.table-hover', [
          this.addProps_name_
            ? m('thead', m('tr', [['#', 5],
              ['ФИО', 15],
              [this.addProps_displayName_, 10],
              ['Приход', 10],
              ['Опоздание', 10],
              ['Уход', 10],
              ['Уход раньше', 10],
              ['Отработано', 10],
              ['Пропущено', 10],
              ['', 2]].map(item => m('th', { style: `width: ${item[1]}%;` }, item[0]))))
            : m('thead', m('tr', [['#', 5],
              ['ФИО', 15],
              ['Приход', 10],
              ['Опоздание', 10],
              ['Уход', 10],
              ['Уход раньше', 10],
              ['Отработано', 10],
              ['Пропущено', 10],
              ['', 2]].map(item => m('th', { style: `width: ${item[1]}%;` }, item[0]))))])),
        // eslint-disable-next-line no-nested-ternary
        Object.entries(this.filteredGrouped_).length > 0 ? Object.entries(this.filteredGrouped_).map(item => m('details', { open: 'open' }, [
          m('summary', item[0] && item[0] !== 'undefined' ? item[0] : 'Не указанно'),
          m('table.table.table-sm.table-hover',
            m('tbody', [item[1].map((info, idx) => m('tr', { key: info.employee.uuid }, [
              m('td', { style: 'width: 5%;' }, m('strong', idx + 1)),
              m('td', { style: 'width: 15%;' }, m('a', { href: info.employee.href, oncreate: m.route.link }, info.employee.full_name)),
              this.addProps_name_ ? m('td', { style: 'width: 10%;' }, info.employee.data_[this.addProps_name_]) : null,
              m('td', { style: 'width: 10%;', class: info.start_violation ? 'text-danger' : '' }, info.first.toFormat('HH:mm')),
              m('td.text-danger', { style: 'width: 10%;' }, info.start_violation ? info.start_violation.toFormat('h:mm') : ''),
              m('td', { style: 'width: 10%;', class: info.end_violation ? 'text-danger' : '' }, info.last.toFormat('HH:mm')),
              m('td.text-danger', { style: 'width: 10%;' }, info.end_violation ? info.end_violation.toFormat('h:mm') : ''),
              m('td', { style: 'width: 10%;', class: info.length_violation || info.hasViolationsWithPairs ? 'text-danger' : '' },
              // eslint-disable-next-line no-nested-ternary
                this.showPairsPopovers
                // eslint-disable-next-line no-nested-ternary
                  ? info.durationWithPairs
                    ? info.durationWithPairs.toFormat('h:mm').split(':')[0] >= 0 && info.durationWithPairs.toFormat('h:mm').split(':')[1] >= 0
                      ? info.durationWithPairs.toFormat('h:mm')
                      : '0:00'
                    : '0:00'
                  : info.duration > 0 ? info.duration.toFormat('h:mm') : '0:00'),
              m('td.text-danger', { style: 'width: 10%;' },
              // eslint-disable-next-line no-nested-ternary
                this.showPairsPopovers
                // eslint-disable-next-line no-nested-ternary
                  ? info.hasViolationsWithPairs
                    ? info.durationWithPairs.toFormat('h:mm').split(':')[0] >= 0 && info.durationWithPairs.toFormat('h:mm').split(':')[1] >= 0
                      ? this.defaultDuration.minus(info.durationWithPairs).toFormat('h:mm') : this.defaultDuration.toFormat('h:mm')
                    : info.durationWithPairs ? '' : this.defaultDuration.toFormat('h:mm')
                  // eslint-disable-next-line no-nested-ternary
                  : info.length_violation
                    ? (info.duration > 0
                      ? info.length_violation.toFormat('h:mm') : this.defaultDuration.toFormat('h:mm'))
                    : ''),
              m('td', { style: 'width: 2%;' }, this.showPairsPopovers ? m('a.text-info.clock-btn', {
                'data-toggle': 'popover',
                'data-content': info.popoverText,
                'data-html': 'true',
                'data-trigger': 'hover',
                title: 'Проходы',
              }, m('i.fa.fa-clock', {
                style: {
                  'font-weight': 500,
                  cursor: 'pointer'
                }
              })) : '',
              info.isWithoutPair ? m('i.fa.fa-exclamation.text-warning', {
                style: { 'font-size': '12px', 'line-height': '200%', 'padding-left': '5px' },
                title: 'Не все проходы имеют пару'
              }) : '')
            ]))]))
        ])) : this.isCreatedReport ? m('table.table-sm.table-hover', { style: 'width: 100%' },
          m('tbody', m('tr',
            m('td', { colspan: this.colCount, style: 'text-align: center; padding-top: 20px;padding-bottom: 20px;' },
              this.countTimeMode_ ? 'Нет данных для отображения за выбранный день по указанным зонам' : 'Нет данных для отображения за выбранный день')))) : null)
        : m('.table-responsive-lg', m('table.table.table-sm.table-hover', [
          this.addProps_name_
            ? m('thead', m('tr', ['#', 'ФИО', this.addProps_displayName_, 'Приход', 'Опоздание', 'Уход', 'Уход раньше', 'Отработано', 'Пропущено', ''].map(item => m('th', item))))
            : m('thead', m('tr', ['#', 'ФИО', 'Приход', 'Опоздание', 'Уход', 'Уход раньше', 'Отработано', 'Пропущено', ''].map(item => m('th', item)))),
          m('tbody', [
            // eslint-disable-next-line no-nested-ternary
            this.filtered_.length > 0 ? this.filtered_.map((info, idx) => m('tr', { key: info.employee.uuid }, [
              m('td', m('strong', idx + 1)),
              m('td', m('a', { href: info.employee.href, oncreate: m.route.link }, info.employee.full_name)),
              this.addProps_name_ ? m('td', info.employee.data_[this.addProps_name_]) : null,
              m('td', { class: info.start_violation ? 'text-danger' : '' }, info.first.toFormat('HH:mm')),
              m('td.text-danger', info.start_violation ? info.start_violation.toFormat('h:mm') : ''),
              m('td', { class: info.end_violation ? 'text-danger' : '' }, info.last.toFormat('HH:mm')),
              m('td.text-danger', info.end_violation ? info.end_violation.toFormat('h:mm') : ''),
              m('td', { class: info.length_violation || info.hasViolationsWithPairs ? 'text-danger' : '' },
                // eslint-disable-next-line no-nested-ternary
                this.showPairsPopovers
                  // eslint-disable-next-line no-nested-ternary
                  ? info.durationWithPairs
                    ? info.durationWithPairs.toFormat('h:mm').split(':')[0] >= 0 && info.durationWithPairs.toFormat('h:mm').split(':')[1] >= 0
                      ? info.durationWithPairs.toFormat('h:mm')
                      : '0:00'
                    : '0:00'
                  : info.duration > 0 ? info.duration.toFormat('h:mm') : '0:00'),
              m('td.text-danger',
              // eslint-disable-next-line no-nested-ternary
                this.showPairsPopovers
                  // eslint-disable-next-line no-nested-ternary
                  ? info.hasViolationsWithPairs
                    ? info.durationWithPairs.toFormat('h:mm').split(':')[0] >= 0 && info.durationWithPairs.toFormat('h:mm').split(':')[1] >= 0
                      ? this.defaultDuration.minus(info.durationWithPairs).toFormat('h:mm') : this.defaultDuration.toFormat('h:mm')
                    : info.durationWithPairs ? '' : this.defaultDuration.toFormat('h:mm')
                  // eslint-disable-next-line no-nested-ternary
                  : info.length_violation ? (info.duration > 0
                    ? info.length_violation.toFormat('h:mm') : this.defaultDuration.toFormat('h:mm'))
                    : ''),
              m('td', this.showPairsPopovers ? m('a.text-info.clock-btn', {
                'data-toggle': 'popover',
                'data-content': info.popoverText,
                'data-html': 'true',
                'data-trigger': 'hover',
                title: 'Проходы',
              }, m('i.fa.fa-clock', {
                style: {
                  'font-weight': 500,
                  cursor: 'pointer'
                }
              })) : '',
              info.isWithoutPair ? m('i.fa.fa-exclamation.text-warning', {
                style: { 'font-size': '12px', 'line-height': '200%', 'padding-left': '5px' },
                title: 'Не все проходы имеют пару'
              }) : '')
            ])) : this.isCreatedReport
              ? m('tr', m('td', { colspan: this.colCount, style: 'text-align: center; padding-top: 20px;padding-bottom: 20px;' },
                this.countTimeMode_ ? 'Нет данных для отображения за выбранный день по указанным зонам' : 'Нет данных для отображения за выбранный день')) : null
          ])
        ]))
    ]) // daily_tt_report
  }
}
