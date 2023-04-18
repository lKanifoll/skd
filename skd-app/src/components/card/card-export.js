import m from 'mithril'
import { DateTime } from 'luxon'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'
import QRCode from 'qrcode'
import JsBarcode from 'jsbarcode'
import IdentifierModel from '../../models/identifier'
import StaffModel from '../../models/staff'
import VisitorModel from '../../models/visitor'
import Status from '../status'

const IDENTIFIER_FORMAT_MAP = {
  qr: 'QR-Код',
  barcode: 'Штрихкод',
  card: 'Карта'
}

export default class CardExport {
  constructor() {
    this.format_ = 'JSON'
    this.delimeter_ = ';'
    this.writeHeader_ = true
    this.exporting_ = false
    this.cardsCount_ = 0
    this.status_ = new Status()
    this.progress_ = 0

    this.exportList_ = null
    this.searchQuery_ = null
    this.searchCursor_ = 0
  }

  oncreate() {
    m.mount(document.getElementById('cards_export_status'), this.status_)

    this.exportList_ = m.route.param('card_list') || null
    if (!this.exportList_) {
      this.searchQuery_ = m.route.param('search') || null
    } else {
      this.cardsCount_ = this.exportList_.length
    }

    if (this.exportList_) {
      this.cardsCount_ = this.exportList_.length
    } else if (this.searchQuery_) {
      IdentifierModel.search(this.searchQuery_, this.searchCursor_)
        .then(search => {
          this.cardsCount_ = search.count
        })
    } else {
      IdentifierModel.count()
        .then(count => {
          this.cardsCount_ = count
          m.redraw()
        })
        .catch(err => {
          if (err.status === 401) { m.route.set('/login', { redirect: '/cards/export' }); return }
          this.status_.error = `Ошибка при загрузке данных: ${err.message}`
        })
    }
  }

  async loadCardPage(page) {
    let cards = []
    if (this.exportList_) {
      if (page > 1) { return [] }

      for (const code of this.exportList_) {
        cards.push(await IdentifierModel.load(code))
      }
    } else if (this.searchQuery_) {
      if (page > 1 && this.searchCursor_ === 0) { return [] }
      const search = await IdentifierModel.search(this.searchQuery_, this.searchCursor_)
      this.searchCursor_ = search.cursor
      cards = search.cards
    } else {
      cards = await IdentifierModel.loadPage(page)
    }

    return cards
  }

  async generateJSON() {
    let page = 0
    const cards = []
    let next = []
    const pages = this.cardsCount_ / IdentifierModel.PAGE_SIZE

    this.progress_ = 1
    do {
      next = await this.loadCardPage(++page)
      cards.push(...next.map(card => ({
        code: card.code,
        privilege: card.privilege,
        disposable: card.disposable,
        active_from: card.active_from,
        active_to: card.active_to,
        no_expire_delete: card.no_expire_delete,
        comment: card.comment,
        format: card.format
      })))
      this.progress_ = Math.ceil((page * 100) / pages) - 1 || 1
      m.redraw()
    } while (next.length)

    return JSON.stringify(cards)
  }

  // drawIdentifiers(pdf, identifiers) {
  //   const pageWidth = pdf.internal.pageSize.getWidth()
  //   const pageHeight = pdf.internal.pageSize.getHeight()
  //   let rowWidth = 0
  //   let columnHeight = 50

  //   identifiers.forEach(identifier => {
  //     const width = identifier.format === 'qr' ? 100 : 200
  //     const height = 100

  //     if (rowWidth + width > pageWidth) {
  //       rowWidth = 0
  //       columnHeight += height
  //     }

  //     if (columnHeight + height > pageHeight) {
  //       rowWidth = 0
  //       columnHeight = 0
  //       pdf.addPage()
  //     }

  //     const canvas = document.getElementById('qr_code')
  //     if (identifier.format === 'qr') {
  //       QRCode.toCanvas(canvas, identifier.code, { errorCorrectionLevel: 'H' })
  //     } else {
  //       JsBarcode(canvas, identifier.code, { format: 'EAN13' })
  //     }
  //     const imgData = canvas.toDataURL()
  //     pdf.addImage(imgData, 'png', 20 + rowWidth, columnHeight, width, height, identifier.code)

  //     if (identifier.format === 'qr') {
  //       pdf.setFontSize(12)
  //       pdf.text(identifier.code, rowWidth + width / 2, columnHeight + height - 2)
  //     }

  //     rowWidth += width
  //   })
  // }
  // getTableBody(identifiers) {

  //   return identifiers.map(async (identifier) => [
  //     identifier.code,
  //     IDENTIFIER_FORMAT_MAP[identifier.format],
  //     identifier.privilege,
  //     identifier.disposable ? 'Одноразовая' : 'Многоразовая',
  //     identifier.active_from_string,
  //     identifier.active_to_string,
  //     userName,
  //     identifier.comment,
  //     { content: '', styles: { minCellHeight: 100, minCellWidth: 110 } }])
  // }
  getTableBody(identifiers) {
    return identifiers.map((identifier) => [
      identifier.code,
      IDENTIFIER_FORMAT_MAP[identifier.format],
      identifier.privilege,
      identifier.disposable ? 'Одноразовая' : 'Многоразовая',
      { content: identifier.active_from_string, styles: { minCellWidth: 80 } },
      { content: identifier.active_to_string, styles: { minCellWidth: 80 } },
      { content: identifier.user_name, styles: { minCellWidth: 80 } },
      { content: identifier.comment, styles: { minCellWidth: 80 } },
      { content: '', styles: { minCellHeight: 100, minCellWidth: 120 } }
    ])
  }

  createAutoTable(pdf, identifiers) {
    const headers = ['Код', 'Формат', 'Уровень', 'Тип', 'Действет с', 'Действует по', 'Пользователь', 'Описание', 'Изображение']
    autoTable(pdf, {
      theme: 'grid',
      head: [headers],
      body: this.getTableBody(identifiers),
      margin: { top: 15 },
      styles: {
        font: 'PTSans-Regular', fontStyle: 'normal', fontSize: 12, halign: 'center', valign: 'middle'
      },
      headStyles: { valign: 'top' },
      didDrawCell: (data) => {
        const identifier = identifiers[data.row.index]
        if (data.section === 'body'
          && data.column.index === headers.length - 1
          && data.row.index >= 0
          && identifier.format !== 'card'
        ) {
          const isQr = identifier.format === 'qr'
          const width = isQr ? 90 : 110
          const height = isQr ? 90 : 70
          const canvas = document.getElementById('qr_code')
          if (isQr) {
            QRCode.toCanvas(canvas, identifier.code, { errorCorrectionLevel: 'H' })
          } else {
            JsBarcode(canvas, identifier.code, { format: 'EAN13' })
          }
          const imgData = canvas.toDataURL()
          pdf.addImage(
            imgData,
            'png',
            data.cell.x + data.cell.width / 2 - width / 2,
            data.cell.y + data.cell.height / 2 - height / 2,
            width, height
          )
        }
      },
    })
  }

  async generatePDF() {
    let next = []
    const pages = this.cardsCount_ / IdentifierModel.PAGE_SIZE
    const identifiersData = {
      card: [],
      qr: [],
      barcode: [],
    }

    let page = 0

    // eslint-disable-next-line new-cap
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'pt',
      format: 'a4',
      putOnlyUsedFonts: true
    })

    this.progress_ = 1
    do {
      next = await this.loadCardPage(++page)
      for (let i = 0; i < next.length; i++) {
        const identifier = next[i]
        if (identifier.user_uuid) {
          identifier.user_name = (identifier.user_type === 'visitor'
            ? await VisitorModel.load(identifier.user_uuid)
            : await StaffModel.load(identifier.user_uuid)).full_name
        }

        identifiersData[identifier.format].push(identifier)
      }
      m.redraw()
      this.progress_ = Math.ceil((page * 100) / pages) - 1 || 1
    } while (next.length)

    const identifiers = [...identifiersData.qr, ...identifiersData.barcode, ...identifiersData.card]
    this.createAutoTable(pdf, identifiers)

    pdf.save(`identifiers_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}.pdf`)
  }

  async generateCSV() {
    let page = 0
    const rows = ['\uFEFF']
    let next = []
    const pages = this.cardsCount_ / IdentifierModel.PAGE_SIZE

    if (this.writeHeader_) {
      rows.push(`${['code', 'privilege', 'format', 'disposable', 'active_from', 'active_to', 'no_expire_delete', 'comment', 'ext_privileges'].join(this.delimeter_)}\n`)
    }

    this.progress_ = 1
    do {
      next = await this.loadCardPage(++page)
      rows.push(...next.map(card => `${card.code}${this.delimeter_}${card.privilege}${this.delimeter_}${card.format}${this.delimeter_}${card.disposable}${this.delimeter_}${DateTime.fromMillis(card.active_from).toFormat('"dd.MM.yyyy HH:mm:ss"')}${this.delimeter_}${DateTime.fromMillis(card.active_to).toFormat('"dd.MM.yyyy HH:mm:ss"')}${this.delimeter_}${card.no_expire_delete}${this.delimeter_}${card.comment}${this.delimeter_}"${card.ext_privileges.join(',')}"\n`))
      this.progress_ = Math.ceil((page * 100) / pages) - 1 || 1

      m.redraw()
    } while (next.length)

    return rows
  }

  async onExport() {
    this.exporting_ = true

    try {
      let file
      switch (this.format_) {
        case 'JSON':
          file = new Blob([await this.generateJSON()])
          break
        case 'CSV': {
          const rows = await this.generateCSV()
          file = new Blob(rows, { endings: 'native', type: 'binary' })
          break
        }
        case 'PDF':
          await this.generatePDF()
          this.exporting_ = false
          return

        default:
          break
      }

      const url = window.URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      const ext = this.format_ === 'JSON' ? '.json' : '.csv'
      link.download = `identifiers_export_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}${ext}`
      document.body.append(link)
      link.click()
      window.setImmediate(() => {
        document.body.removeChild(link)
        window.URL.revokeObjectURL(url)
      })
    } catch (err) {
      if (err.status === 401) { m.route.set('/login', { redirect: '/staff/export' }); return }
      this.status_.error = `Ошибка во время экспорта: ${err.message}`
    }

    this.exporting_ = false
  }

  view() {
    return m('cards_export', [
      m('#cards_export_status'),
      m('canvas#qr_code.d-none'),
      m('nav.navbar.navbar-expand-lg.navbar-light.bg-light', [
        m('form.form-inline.my-2', { onsubmit: event => { event.preventDefault(); this.onExport() } }, [
          m('select.custom-select', {
            value: this.format_,
            oninput: m.withAttr('value', value => { this.format_ = value }),
            disabled: this.exporting_
          }, [
            m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
            m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV'),
            m('option', { value: 'PDF', selected: this.format_ === 'PDF' }, 'В формате PDF')
          ]),

          this.format_ === 'CSV'
            ? [
            // Choose delimiter
              m('select.custom-select.mx-2', {
                value: this.delimeter_,
                oninput: m.withAttr('value', value => { this.delimeter_ = value })
              }, [
                m('option', { value: ';', selected: this.delimeter_ === ';' }, 'разделитель ";"'),
                m('option', { value: ',', selected: this.delimeter_ === ',' }, 'разделитель ","'),
                m('option', { value: '\t', selected: this.delimeter_ === '\t' }, 'разделитель табуляция')
              ]),

              // Write header?
              m('.custom-control.custom-checkbox', [
                m('input.custom-control-input', {
                  type: 'checkbox',
                  checked: this.writeHeader_,
                  disabled: this.exporting_
                }),
                m('label.custom-control-label', {
                  onclick: () => { this.writeHeader_ = !this.writeHeader_ },
                  disabled: this.exporting_
                }, 'Записывать заголовок')
              ])
            ]
            : null,

          m('button.btn.btn-outline-dark.ml-2', { type: 'submit', disabled: this.exporting_ }, m('i.fa.fa-download'))
        ]) // form
      ]), // nav

      // Progress bar
      this.progress_
        ? m('.progress', [
          m('.progress-bar.progress-bar-striped', {
            role: 'progressbar',
            style: `width: ${this.progress_}%`,
            class: this.progress_ >= 100 ? 'bg-success' : 'progress-bar-animated'
          })
        ])
        : null,

      m('h5.text-center.font-weight-bold', `Всего карт: ${this.cardsCount_}`)
    ])
  }
}
