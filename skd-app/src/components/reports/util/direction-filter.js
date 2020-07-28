function emptyIsOuterNonEmptyIsInner(event) {
  if ((event.from === '' || event.from === '::') && event.to !== '' && event.to !== '::') {
    return 'ENTRANCE'
  }

  if ((event.to === '' || event.to === '::') && event.from !== '' && event.from !== '::') {
    return 'EXIT'
  }

  return ''
}

function onlyInnerSpecified(event, inner) {
  if (event.to === event.from) { return '' }

  const toInInner = !!inner.find(terra => terra === event.to)
  const fromInInner = !!inner.find(terra => terra === event.from)
  if (toInInner && !fromInInner) { return 'ENTRANCE' }

  if (fromInInner && !toInInner) { return 'EXIT' }

  return ''
}

function onlyOuterSpecified(event, _inner, outer) {
  if (event.to === event.from) { return '' }

  const toInOuter = !!outer.find(terra => terra === event.to)
  const fromInOuter = !!outer.find(terra => terra === event.from)

  if (toInOuter && !fromInOuter) { return 'EXIT' }
  if (fromInOuter && !toInOuter) { return 'ENTRANCE' }

  return ''
}

function innerAndOuterSpecified(event, inner, outer) {
  if (event.to === event.from) { return '' }

  const toInInner = !!inner.find(terra => terra === event.to)
  const fromInInner = !!inner.find(terra => terra === event.from)
  const toInOuter = !!outer.find(terra => terra === event.to)
  const fromInOuter = !!outer.find(terra => terra === event.from)

  if (toInInner && !toInOuter && fromInOuter && !fromInInner) { return 'ENTRANCE' }
  if (toInOuter && !toInInner && fromInInner && !fromInOuter) { return 'EXIT' }

  return ''
}

export default class DirectionFilter {
  static getClassificationFunc(inner, outer) {
    if (!inner.length && !outer.length) { return emptyIsOuterNonEmptyIsInner }
    if (!outer.length) { return onlyInnerSpecified }
    if (!inner.length) { return onlyOuterSpecified }

    return innerAndOuterSpecified
  }
}
