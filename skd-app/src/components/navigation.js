'use strict'
import m from 'mithril'

const paths = [
  { path: 'card', name: 'Карты' },
  { path: 'staff', name: 'Персонал' }
]

export default class Navigation {
  view(vnode) {
    return m('nav', { class: 'navbar navbar-expand-lg navbar-dark bg-dark' }, [
      m('span', { class: 'navbar-brand' }, 'SKD'),
      m('button', { class: 'navbar-toggler', type: 'button', 'data-toggle': 'collapse', 'data-target':'#navbarContent' }),
      m('div', { class: 'collapse navbar-collapse', id: 'navbarContent'},
        m('ul', { class: 'navbar-nav mr-auto' }, paths.map((path, idx) => {
          let realClass = 'nav-item'
          if (path.path === vnode.attrs.path) {
            realClass = 'nav-item active'
          }
          return m('li', { class: realClass }, m('a', { id: `path#${idx}`, class: 'nav-link', href: `#!/${path.path}` }, path.name))
        }))
      )
    ])
  }
}
