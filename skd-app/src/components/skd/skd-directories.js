import m from 'mithril'
import DirectoryModel from '../../models/directory'
import DirectoryEdit from '../directory-edit'
import LongList from '../long-list'
import Status from '../status'
import CustomDialog from '../common/custom-dialog'

export default class SkdDirectories {
  constructor() {
    this.loadedDirs_ = []
    this.dirs_ = []
    this.newDir_ = new DirectoryModel()
    this.status_ = new Status()

    this.deleteDialog_ = {
      header: 'Вы действительно хотите удалить справочник "#####"?',
      body: null
    }
    this.duplicateDialog_ = {
      header: 'Обнаружены и удалены повторяющиеся значения',
      body: null
    }
    this.showDialog_ = null
  }

  oncreate() {
    m.mount(document.getElementById('admin_directories_status'), this.status_)
    document.getElementById('directory_search_input').focus()

    DirectoryModel.loadAll()
      .then(dirs => {
        this.loadedDirs_ = dirs.sort()
        this.dirs_ = this.loadedDirs_.map(({ data_, origin_ }) => {
          const dir = new DirectoryModel(data_)
          if (origin_) dir.origin_ = origin_
          return dir
        })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/directories' }); return }
        this.status_.error = `Не удалось загрузить справочники: ${err.message}`
      })
  }

  createNewDir() {
    this.status_.clear()
    this.newDir_.values = this.newDir_.values.filter(value => value.length)
    this.newDir_.create()
      .then(() => {
        this.dirs_.push(this.newDir_)
        this.loadedDirs_.push(this.newDir_)
        this.newDir_ = new DirectoryModel()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/directories' }); return }

        this.status_.error = `Не удалось создать справочник: ${err.message}`
        this.newDir_ = new DirectoryModel(this.newDir_.data_)
      })
  }

  deleteDir(dir) {
    this.status_.clear()
    const deletedIndex = this.loadedDirs_.findIndex(({ name }) => name === dir.name)
    this.loadedDirs_.splice(deletedIndex, 1)
    dir.delete()
      .then(() => { this.dirs_ = this.dirs_.filter(item => dir.name !== item.name) })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/directories' }); return }
        this.status_.error = err.message
      })
  }

  async showDeleteDialog(dir) {
    this.showDialog_ = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header.replace('#####', dir.name),
        confirmCb: async () => {
          await this.deleteDir(dir)
          this.showDialog_ = null
        },
        cancelCb: () => { this.showDialog_ = null; m.redraw() },
      }
    )
  }

  showDuplicateDialog(duplicate) {
    this.showDialog_ = m(
      CustomDialog,
      {
        header: this.duplicateDialog_.header,
        body: `${duplicate} дубликатов удалено из справочника`,
        confirmCb: () => { this.showDialog_ = null; m.redraw() },
        showCancelBtn: false,
        showCancelCross: false
      }
    )
  }

  setDirEdit(dirs, idx) {
    let duples = 0
    const dir = new DirectoryModel(dirs[idx].data_)
    if (dirs[idx].origin_) dir.origin_ = dirs[idx].origin_
    this.dirs_.splice(idx, 1, dir)

    const e = document.getElementById(`id_dir_${idx}`)
    m.mount(e, null)
    m.mount(e, {
      view: () => m(DirectoryEdit, {
        dir,
        edit_form: true,
        dirs: this.dirs_,
        on_cancel_cb: () => {
          this.setDirView(this.loadedDirs_, idx)
        },
        on_save_cb: () => {
          this.status_.clear()
          dir.values = dir.values.filter((value, index) => {
            const indOf = dir.values.indexOf(value)
            duples = indOf !== index ? duples + 1 : duples
            return value.length && indOf === index
          })
          dir.save()
            .then(() => {
              this.loadedDirs_.splice(idx, 1, dir)
              this.setDirView(this.dirs_, idx)
            })
            .then(() => {
              this.showDuplicateDialog(duples)
            })
            .catch(err => {
              if (err.status === 401) { m.route.set('/login', { redirect: '/skd/directories' }); return }
              this.status_.error = `Не удалось сохранить справочник "${dir.name}": ${err.message}`
            })
        }
      })
    })
  }

  createDirView(dirs, idx) {
    const dir = dirs[idx]
    const longTitle = dir.name.length > 33
    if (!dir) { return null }
    return m('.card.card-directory.mb-4.shadow', [
      m('.card-header', [
        m('.directory-title', {
          class: longTitle ? 'info-oversize slide' : '',
          onmouseover: (e) => {
            let toLeft = 0
            let elem
            if (longTitle) {
              if (e.target.children[0] !== undefined) {
                elem = e.target.children[0]
              } else {
                elem = e.target
              }
              toLeft = e.target.parentElement.offsetWidth - 30 >= e.target.offsetWidth ? 0 : e.target.parentElement.offsetWidth - e.target.offsetWidth - 30
              elem.style.left = `${toLeft}px`
              elem.style.transitionDuration = `${(Number.parseInt(dir.name.length, 10) - 33) / 8}s`
            }
            e.preventDefault()
          },
          onmouseout: (e) => {
            if (longTitle) {
              if (e.target.children[0] !== undefined) {
                e.target.children[0].style.left = '0px'
              } else {
                e.target.style.left = '0px'
              }
            }
            e.preventDefault()
          }
        }, m('span', dir.name)),
        m('.buttons', [
          m('i.fa.fa-edit.btn', { onclick: () => { this.setDirEdit(dirs, idx) }, style: 'cursor: pointer' }),
          m('i.fas.fa-trash-alt.btn.text-danger', { onclick: () => this.showDeleteDialog(dir), style: 'cursor: pointer' })
        ])
      ]),
      m('.loist-gropu-outer',
        m(LongList, { values: dir.values }))
    ])
  }

  setDirView(dirs, idx) {
    const e = document.getElementById(`id_dir_${idx}`)
    m.mount(e, null)
    m.mount(e, {
      view: () => this.createDirView(dirs, idx)
    })
  }

  view() {
    return m('admin_directories', [
      m('#admin_directories_status'),
      m('nav.navbar.navbar-light.bg-light.shadow.mb-4', [
        m('.input-group.col-xl-3.my-2', [
          m('.input-group-prepend', m('span.input-group-text', m('i.fa.fa-search'))),
          m('input.form-control#directory_search_input', {
            type: 'search',
            placeholder: 'Поиск справочников',
            oninput: m.withAttr('value', value => {
              if (value) {
                this.dirs_ = this.loadedDirs_.filter(dir => dir.name.toLocaleLowerCase().search(value.toLocaleLowerCase()) !== -1)
              } else {
                this.dirs_ = [...this.loadedDirs_]
              }
            })
          })
        ])
      ]),

      // Existing directories cards
      m('.row', [
        this.dirs_.map((_dir, idx) => m(`.col-lg-6.col-xl-4#id_dir_${idx}`, { key: `dir_${idx}` }, this.createDirView(this.dirs_, idx))),
        m('.col-lg-6.col-xl-4', m(DirectoryEdit, {
          dir: this.newDir_,
          dirs: this.dirs_,
          on_save_cb: () => this.createNewDir()
        }))
      ]),

      m('br'),

      this.showDialog_
    ])
  }
}
