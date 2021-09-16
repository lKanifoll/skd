import m from 'mithril'

const icons = {
  love: params => m('svg', {
    width: '100%', height: '100%', viewBox: '0 0 24 24', fill: 'none', xmlns: 'http://www.w3.org/2000/svg'
  }, [
    m('path', {
      d: 'M 10,30 A 20,20 0,0,1 50,30 A 20,20 0,0,1 90,30 Q 90,60 50,90 Q 10,60 10,30 z',
      transform: 'scale(.25)',
      fill: params.color || '#E74C3C'
    })
  ]),
}

export default icons
