import m from 'mithril'
import DirectoryModel from '../../models/directory'
import DirectoryEdit from '../directory-edit'
import LongList from '../long-list'
import Status from '../status'

export default class SkdDirectories {
  constructor() {
    this.loadedDirs_ = []
    this.dirs_ = []
    this.newDir_ = new DirectoryModel()
    this.status_ = new Status()
  }

  view() {
    return m('admin_directories', [
      m('#admin_directories_status'),
      m('nav.navbar.navbar-light.bg-light.shadow.mb-4', [
        m('.input-group.col-sm-3.my-2', [
          m('.input-group-prepend', m('span.input-group-text', m('i.fa.fa-search'))),
          m('input.form-control#directory_search_input', {
            type: 'search',
            placeholder: 'Поиск справочников',
            oninput: m.withAttr('value', value => {
              if (value) {
                this.dirs_ = this.loadedDirs_.filter(dir => dir.name.toLocaleLowerCase().search(value.toLocaleLowerCase()) !== -1)
              } else {
                this.dirs_ = this.loadedDirs_
              }
            })
          })
        ])
      ]),

      // Existing directories cards
      m('.row', [
        this.dirs_.map((_dir, idx) => m(`.col-lg-6.col-xl-4#id_dir_${idx}`, { key: `dir_${idx}` }, this.createDirView(idx))),
        m('.col-lg-6.col-xl-4', m(DirectoryEdit, {
          dir: this.newDir_,
          dirs: this.dirs_,
          on_save_cb: () => this.createNewDir()
        }))
      ]),

      m('br')
    ])
  }

  oncreate() {
    m.mount(document.getElementById('admin_directories_status'), this.status_)
    document.getElementById('directory_search_input').focus()

    DirectoryModel.loadAll()
      .then(dirs => {
        this.loadedDirs_ = dirs.sort()
        this.dirs_ = this.loadedDirs_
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
    dir.delete()
      .then(() => { this.dirs_ = this.dirs_.filter(item => dir.name !== item.name) })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/directories' }); return }
        this.status_.error = err.message
      })
  }

  setDirEdit(idx) {
    const dir = this.dirs_[idx]
    const e = document.getElementById(`id_dir_${idx}`)
    m.mount(e, null)
    m.mount(e, {
      view: () => m(DirectoryEdit, {
        dir,
        edit_form: true,
        on_cancel_cb: () => { this.setDirView(idx) },
        on_save_cb: () => {
          this.status_.clear()
          dir.values = dir.values.filter(value => value.length)
          dir.save()
            .then(() => { this.setDirView(idx) })
            .catch(err => {
              if (err.status === 401) { m.route.set('/login', { redirect: '/skd/directories' }); return }
              this.status_.error = `Не удалось сохранить справочник "${dir.name}": ${err.message}`
            })
        }
      })
    })
  }

  createDirView(idx) {
    const dir = this.dirs_[idx]
    const longTitle = dir.name.length > 33
    if (!dir) { return null }
    return m('.card.card-directory.mb-4.shadow', [
      m('.card-header', [
        m('.directory-title', {
          class: longTitle ? 'info-oversize slide' : '',
          onmouseover: (e) => {
            let toLeft = 0
            if (longTitle) {
              if (e.target.children[0] !== undefined) {
                toLeft = e.target.offsetWidth - 30 >= e.target.children[0].offsetWidth ? 0 : e.target.offsetWidth - e.target.children[0].offsetWidth - 30
                e.target.children[0].style = `left: ${toLeft}px`
              } else {
                toLeft = e.target.parentElement.offsetWidth - 30 >= e.target.offsetWidth ? 0 : e.target.parentElement.offsetWidth - e.target.offsetWidth - 30
                e.target.style = `left: ${toLeft}px`
              }
            }
            e.preventDefault()
          },
          onmouseout: (e) => {
            if (longTitle) {
              if (e.target.children[0] !== undefined) {
                e.target.children[0].style = 'left: 0'
              } else {
                e.target.style = 'left: 0'
              }
            }
            e.preventDefault()
          }
        }, m('span', dir.name)),
        m('.buttons', [
          m('i.fa.fa-edit.btn', { onclick: () => { this.setDirEdit(idx) }, style: 'cursor: pointer' }),
          m('i.fas.fa-trash-alt.btn.text-danger', { onclick: () => { this.deleteDir(dir) }, style: 'cursor: pointer' })
        ])
      ]),
      m(LongList, { values: dir.values })
    ])
  }

  setDirView(idx) {
    const e = document.getElementById(`id_dir_${idx}`)
    m.mount(e, null)
    m.mount(e, {
      view: () => this.createDirView(idx)
    })
  }
}
