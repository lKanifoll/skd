const localizedString = {
  // Главная страница виджет
  errorDataLoad: {
    ru: 'Ошибка при загрузке данных:',
    en: '',
  },
  deviceFailure: {
    ru: 'Отказы оборудования',
    en: ''
  },
  deviceTitle: {
    ru: 'Устройство',
    en: ''
  },
  statusTitle: {
    ru: 'Статус',
    en: ''
  },
  // abstract access point
  accessPointNameLabel: {
    ru: '_Имя_',
    en: ''
  },
  accessPointNamePlaceholder: {
    ru: '_Введите имя_',
    en: ''
  },
  accessPointPrivilege: {
    ru: 'Уровень привилегий',
    en: ''
  },
  accessPointPrivilegePlaceholder: {
    ru: 'Введите минимальный уровень привилегий',
    en: ''
  },
  errorCreateAccessPoint: {
    ru: 'Не удалось создать точку прохода:',
    en: ''
  },
  errorSaveAccessPoint: {
    ru: 'Ошибка сохранения данных:',
    en: ''
  },
  errorDeleteAccessPoint: {
    ru: '`Ошибка при удалении', // Имя точки + сообщение об ошибке
    en: ''
  },
  accessPointTypeLabel: {
    ru: 'Тип',
    en: ''
  },
  accessPointRemoteButtonLabel: {
    ru: 'Кнопка удалённого открытия',
    en: ''
  },
  accessPointRemoteButtonInvalidFeedback: {
    ru: 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!',
    en: ''
  },
  accessPointLockLabel: {
    ru: 'Реле замка',
    en: ''
  },
  accessPointLockInvalidFeedback: {
    ru: 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!',
    en: ''
  },
  accessPointSensorLabel: {
    ru: 'Датчик положения двери',
    en: ''
  },
  accessPointSensorInvalidFeedback: {
    ru: 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!',
    en: ''
  },
  accessPointCopyButton: {
    ru: 'Создать новую точку прохода на основе этой',
    en: ''
  },
  accessPointSaveButton: {
    ru: 'Сохранить изменения',
    en: ''
  },
  accessPointDeleteButton: {
    ru: 'Удалить',
    en: ''
  },
  accessPointConfirmDeleteText: {
    ru: 'Вы действительно хотите удалить точку прохода', // + название точки прохода
    en: ''
  },
  newAccessPointHeaderCard: {
    ru: 'Новая точка прохода', // + название точки прохода
    en: ''
  },
  accessPointAddExtParams: {
    ru: 'Дополнительные параметры',
    en: ''
  },
  accessPointExtParamsDefaultYes: {
    ru: 'Да',
    en: ''
  },
  accessPointExtParamsDefaultNo: {
    ru: 'Нет',
    en: ''
  },
  accessPointAddExtParamsDefaultValue: {
    ru: 'по умолчанию', // например "по умолчанию: 5 секунд"
    en: ''
  },
  accessPointExtParamsValueYes: {
    ru: 'Да',
    en: ''
  },
  accessPointExtParamsValueNo: {
    ru: 'Нет',
    en: ''
  },
  accessPointStateLabel: {
    ru: 'Дополнительные параметры',
    en: ''
  },
  accessPointStateNormal: {
    ru: 'Дежурный',
    en: ''
  },
  accessPointStateBlocked: {
    ru: 'Заблокирована',
    en: ''
  },
  accessPointStateBlocked_side_a: {
    ru: 'Заблокирована со стороны A',
    en: ''
  },
  accessPointStateBlocked_side_b: {
    ru: 'Заблокирована со стороны В',
    en: ''
  },
  accessPointStateBlocked_single_a: {
    ru: 'Считыватель заблокирован',
    en: ''
  },
  accessPointStateBlocked_single_b: {
    ru: 'Кнопка заблокирована',
    en: ''
  },
  accessPointStateUnblocked: {
    ru: 'Разблокирована',
    en: ''
  },
  accessPointStateGuarded: {
    ru: 'На охране',
    en: ''
  },
  // accessPointRemoteButtonLabel: {
  //   ru: '',
  //   en: ''
  // },
}

export default class Localized {
  constructor() {
    return new Proxy(localizedString, {
      get(target, key) {
        return target[key].ru
      }
    })
  }
}
