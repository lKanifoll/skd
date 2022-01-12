const localizedString = {
  automation: {
    ru: 'Автоматизация',
    en: 'Automation'
  },
  alertActivateAutomation: {
    ru: 'Несанкционированная попытка активации автоматизации картой',
    en: 'Unauthorized attempt to activate automation with card'
  },
  alertAutomationTrgger: {
    ru: 'Сработала автоматизация точек прохода',
    en: 'Access points automation triggered'
  },
  alertAutomationDeactivated: {
    ru: 'Отмена автоматизации точек прохода',
    en: 'Access points automation deactivated'
  },

  accessPointShort: {
    ru: 'ТП',
    en: 'AP'
  },

  accessPointStateNormal: {
    ru: 'Дежурный',
    en: 'Standby'
  },
  accessPointStateBlocked: {
    ru: 'Заблокирована',
    en: 'Locked'
  },
  accessPointStateBlocked_side_a: {
    ru: 'Заблокирована со стороны A',
    en: 'Locked from A side'
  },
  accessPointStateBlocked_side_b: {
    ru: 'Заблокирована со стороны В',
    en: 'Locked from B side'
  },
  accessPointStateBlocked_single_a: {
    ru: 'Считыватель заблокирован',
    en: 'Card reader is locked'
  },
  accessPointStateBlocked_single_b: {
    ru: 'Кнопка заблокирована',
    en: 'Button is locked'
  },
  accessPointStateUnblocked: {
    ru: 'Разблокирована',
    en: 'Unlocked'
  },
  accessPointStateGuarded: {
    ru: 'На охране',
    en: 'At security mode'
  },
  accessPointSwitchMode: {
    ru: 'Несанкционированная попытка перевода в режим "#####" картой',
    en: 'Unauthorized attempt to switch to "#####" mode with card'
  },

  accessPointBlockBrutforceId: {
    ru: 'Попытка подбора идентификатора доступа на заблокированной точке прохода',
    en: 'Attempt to bruteforce an access ID on a blocked access point'
  },
  accessPointBrutforceId: {
    ru: 'Попытка подбора идентификатора доступа на заблокированной точке прохода',
    en: 'Attempt to bruteforce an access ID on a blocked access point'
  },
  accessPointRestoredBruteforce: {
    ru: 'Работа точки прохода "#####" восстановлена после попытки подбора идентификатора',
    en: 'The operation of the access point "#####" was restored after bruteforce the identifier'
  }
}

class Localized {
  constructor() {
    return new Proxy(localizedString, {
      get(target, key) {
        // console.log(key)
        // if (!target[key]) console.log(key)
        return target[key] ? target[key].en : `__Неизвестная переменная__ (${key})`
      }
    })
  }
}

const localized = new Localized()

module.exports = localized