const localizedString = {
  luxonDateFormat: {
    ru: 'dd.MM.yyyy',
    en: 'MM.dd.yyyy'
  },
  luxonDateTimeFormatCSV: {
    ru: 'dd.MM.yyyy__HH:mm',
    en: 'MM.dd.yyyy__HH:mm'
  },
  luxonDateTimeFormat: {
    ru: 'dd.MM.yyyy HH:mm:ss',
    en: 'MM.dd.yyyy HH:mm:ss'
  },
  statusError: {
    ru: 'Ошибка',
    en: 'Error'
  },
  statusErrorConnect: {
    ru: 'Ошибка подключения',
    en: 'Сonnection error'
  },
  statusErrorUploadData: {
    ru: 'Не удалось загрузить данные',
    en: 'Failed to load data'
  },
  statusErrorLoadControlerDevice: {
    ru: 'Ошибка при загрузке списка контроллеров', // + : errore message
    en: 'Controller list loading error', // + : errore message
  },
  statusErrorLoadDevice: {
    ru: 'Ошибка при загрузке устройств', // + : errore message
    en: 'Devices loading error', // + : errore message
  },
  statusErrorSaveControlerDevice: {
    ru: 'Ошибка при сохранении устройства', // + : errore message
    en: 'Saving device error', // + : error message
  },
  statusErrorDeleteControlerDevice: {
    ru: 'Не удалось удалить устройство', // + : errore message
    en: 'Failed to delete device', // + : errore message
  },
  statusErrorLoadData: {
    ru: 'Ошибка при загрузке данных',
    en: 'Data loading error'
  },
  statusErrorCreateConfig: {
    ru: 'Ошибка при добавлении новой конфигурации',
    en: 'Error while adding new configuration'
  },
  statusErrorSaveConfig: {
    ru: 'Ошибка при сохранении конфигурации',
    en: 'Error while saving new configuration'
  },
  statusErrorDeleteConfig: {
    ru: 'Ошибка при удалении конфигурации',
    en: 'Error while deleting new configuration'
  },
  statusErrorSave: {
    ru: 'Ошибка сохранения',
    en: 'Saving error'
  },

  errorAuth: {
    ru: 'Ошибка авторизации',
    en: ''
  },

  exportFormatJSON: {
    ru: 'В формате JSON',
    en: 'In JSON format'
  },
  exportFormatCSV: {
    ru: 'В формате CSV',
    en: 'In CSV format'
  },
  exportDelimeterSemicolonValue: {
    ru: 'разделитель ";"',
    en: 'delimiter ";"'
  },
  exportDelimeterCommaValue: {
    ru: 'разделитель ","',
    en: 'delimiter ";"'
  },
  exportDelimeterTabValue: {
    ru: 'разделитель табуляция',
    en: 'tab delimiter'
  },

  globalPeriodPrevDay: {
    ru: 'За вчера',
    en: 'For yesterday'
  },
  globalPeriodCurDay: {
    ru: 'За сегодня',
    en: 'For today'
  },
  globalPeriodPrevWeek: {
    ru: 'За прошлую неделю',
    en: 'For last week'
  },
  globalPeriodCurWeek: {
    ru: 'За текущую неделю',
    en: 'For current week'
  },
  globalPeriodPrevMounth: {
    ru: 'За прошлый месяц',
    en: 'For last month'
  },
  globalPeriodCurMount: {
    ru: 'За текущий месяц',
    en: 'for current month'
  },
  globalErrorExport: {
    ru: 'Ошибка во время экспорта',
    en: 'Error during export'
  },
  globalErrorLoadData: {
    ru: 'Ошибка при загрузке данных', // + : errore message
    en: 'Loading data error', // + : errore message
  },
  globalYes: {
    ru: 'Да',
    en: 'Yes'
  },
  globalNo: {
    ru: 'Нет',
    en: 'No'
  },
  globalSetIntervalFromLabel: {
    ru: 'С',
    en: 'From'
  },
  globalSetIntervalToLabel: {
    ru: 'По',
    en: 'To'
  },
  globalButtonSearch: {
    ru: 'Поиск',
    en: 'Search'
  },
  globalLabelSearch: {
    ru: 'Поиск',
    en: 'Search'
  },
  globalLabelLoginLabel: {
    ru: 'Имя пользователя',
    en: 'Username'
  },
  globalLabelLoginPlaceholder: {
    ru: 'Введите имя пользователя',
    en: 'Enter username'
  },
  globalLabelPassLabel: {
    ru: 'Пароль',
    en: 'Password'
  },
  globalLabelPassPlaceholder: {
    ru: 'Введите пароль',
    en: 'Enter password'
  },
  globalAddFieldLabelShort: {
    ru: 'Доп. поле',
    en: 'Additional field'
  },
  globalButtonApply: {
    ru: 'Приметь',
    en: 'Apply'
  },
  globalButtonExport: {
    ru: 'Экспортировать',
    en: 'Export'
  },
  globalButtonEdit: {
    ru: 'Редактировать',
    en: 'Edit'
  },
  globalButtonDelete: {
    ru: 'Удалить',
    en: 'Delete'
  },
  globalButtonRemove: {
    ru: 'Убрать',
    en: 'Remove'
  },
  globalButtonSave: {
    ru: 'Сохранить',
    en: 'Save'
  },
  globalButtonAdd: {
    ru: 'Добавить',
    en: 'Add'
  },
  globalButtonSelectAll: {
    ru: 'Выбрать всё',
    en: 'Select all'
  },
  globalButtonCancelAll: {
    ru: 'Отменить всё',
    en: 'Cancel all'
  },
  globalButtonRollUp: {
    ru: 'Свернуть',
    en: 'Changes saved successfully'
  },
  globalButtonSign: {
    ru: 'Войти',
    en: 'Sign in'
  },
  globalAddedComment: {
    ru: 'Добавлена',
    en: 'Added by'
  },

  progressStatusSave: {
    ru: 'Сохранение',
    en: 'Saving'
  },
  progressStatusUpdate: {
    ru: 'Идет обновление',
    en: 'Update in progress'
  },

  // login
  errorLoadCapcha: {
    ru: 'Ошибка при загрузке капчи',
    en: 'Capcha loading error'
  },
  incorrectLogin: {
    ru: 'Неверное имя пользователя или пароль',
    en: 'username or password is incorrect'
  },
  incorrectCapcha: {
    ru: 'Неверный код с картинки',
    en: 'username or password is incorrect'
  },
  loginCapchaInput: {
    ru: 'Код с картинки',
    en: 'Capcha'
  },

  // Пункты Меню
  submenuAbout: {
    ru: 'О системе',
    en: 'About system'
  },
  submenuNetwork: {
    ru: 'Сеть',
    en: 'Network'
  },
  submenuDateTime: {
    ru: 'Дата/Время',
    en: 'Date/Time'
  },
  submenuSettingOSDP: {
    ru: 'Настройки OSDP',
    en: 'OSDP settings'
  },
  submenuControlOSDP: {
    ru: 'Контроль связи OSDP',
    en: 'OSDP control'
  },
  submenuSearchDevice: {
    ru: 'Поиск устройств',
    en: 'Devices search'
  },
  submenuUpdate: {
    ru: 'Обновление',
    en: 'Update'
  },
  submenuONVIF: {
    ru: 'ONVIF',
    en: 'ONVIF'
  },
  submenuSSL: {
    ru: 'SSL сертификаты',
    en: 'SSL certificates'
  },
  submenuSysLog: {
    ru: 'Системный журнал',
    en: 'System log'
  },
  submenuReboot: {
    ru: 'Перезапуск/Сброс',
    en: 'Restart/Reset'
  },
  submenuLicence: {
    ru: 'Лицензия',
    en: 'License'
  },
  submenuBackup: {
    ru: 'Резервирование',
    en: 'Backup'
  },
  submenuSearch: {
    ru: 'Поиск',
    en: 'Search'
  },
  submenuAdd: {
    ru: 'Добавление',
    en: 'Add'
  },
  submenuExport: {
    ru: 'Экспорт',
    en: 'Export'
  },
  submenuImport: {
    ru: 'Импорт',
    en: 'Import'
  },
  submenuEditor: {
    ru: 'Редактор',
    en: 'Editor'
  },
  submenuReportConfig: {
    ru: 'Настройки отчётов УРВ',
    en: 'Time and attendance reports configuration'
  },
  submenuReportPeriod: {
    ru: 'Отчёт УРВ за период',
    en: 'Time and attendance report over a period'
  },
  submenuReportDaily: {
    ru: 'Дневной отчёт УРВ',
    en: 'Time and attendance day report'
  },
  submenuReportExport: {
    ru: 'Настройка экспорта данных УРВ',
    en: 'Time and attendance data export settings'
  },
  submenuAccessExport: {
    ru: 'Экспорт событий доступа',
    en: 'Access events export'
  },
  submenuAccessProfiles: {
    ru: 'Профили доступа',
    en: 'Access profiles'
  },
  submenuSchedules: {
    ru: 'Расписания',
    en: 'Schedules'
  },
  submenuTmpAccess: {
    ru: 'Разовый доступ',
    en: 'Temporary access'
  },
  submenuDirectories: {
    ru: 'Справочники',
    en: 'Guide'
  },
  submenuStaffProperties: {
    ru: 'Поля персонала',
    en: 'Emploees properties'
  },
  submenuCluster: {
    ru: 'Управление кластером',
    en: 'Cluster management'
  },
  submenuDeviceList: {
    ru: 'Карта устройств',
    en: 'Device list'
  },
  submenuOsdpBackup: {
    ru: 'Резервирование OSDP линий',
    en: 'OSDP line redundancy'
  },
  submenuNotification: {
    ru: 'Оповещения и тревоги',
    en: 'Notifications and alerts'
  },
  submenuAccessPoint: {
    ru: 'Точки прохода',
    en: 'Access points'
  },
  submenuAccessPointAuto: {
    ru: 'Автоматизация',
    en: 'Automation'
  },
  submenuR3: {
    ru: 'Интеграция с R3',
    en: 'R3 integration'
  },
  submenuAccessPlan: {
    ru: 'Графплан',
    en: 'Graphical plan'
  },
  submenuAuthUser: {
    ru: 'Профили входа',
    en: 'Authorised users'
  },
  submenuLicensePlateRecognition: {
    ru: 'Распознавание номеров',
    en: 'License plate recognition'
  },
  submenuAddStaff: {
    ru: 'Добавить сотрудника',
    en: 'Add emploee'
  },
  submenuAddCard: {
    ru: 'Добавить карту',
    en: 'Add access card '
  },
  submenuBio: {
    ru: 'Биометрия',
    en: 'Biometrics'
  },
  submenuController: {
    ru: 'Настройки контроллера',
    en: 'Controller settings'
  },
  submenuManual: {
    ru: 'Руководство пользователя',
    en: 'User manual'
  },
  submenuExit: {
    ru: 'Выход',
    en: 'Exit'
  },
  topMenuStaff: {
    ru: 'Персонал',
    en: 'Staff'
  },
  topMenuCard: {
    ru: 'Карты',
    en: 'Access cards'
  },
  topMenuReport: {
    ru: 'Отчёты',
    en: 'Reports'
  },
  topMenuAdmin: {
    ru: 'Администрирование доступа',
    en: 'Access administration'
  },
  topMenuSKD: {
    ru: 'Настройки СКД',
    en: 'ACS settings'
  },
  topMenuJournal: {
    ru: 'Журнал событий',
    en: 'Event log'
  },
  topMenuSecurity: {
    ru: 'Пост охраны',
    en: 'Security post'
  },
  topMenuPlan: {
    ru: 'План',
    en: 'Plan'
  },

  // Home

  errorProcessNewWarning: {
    ru: 'Ошибка при обработке нового события тревоги', // +
    en: 'New alarm event processing error', // + : errore message
  },
  errorLoadPassWeek: {
    ru: 'Ошибка при загрузке проходов за неделю', // +
    en: 'Week passes loading error ', // +: errore message
  },
  homeActiveNotificationHeader: {
    ru: 'Активные оповещения',
    en: 'Dynamic notifications'
  },
  homeNotificationLabel: {
    ru: 'Оповещение',
    en: 'Notification'
  },
  homeDeviceLabel: {
    ru: 'Устройства',
    en: 'Devices'
  },
  homeNotificationsAlertsHeader: {
    ru: 'Недавние тревоги',
    en: 'Recent alerts'
  },
  homeTableThDateTime: {
    ru: 'Дата/Время',
    en: 'Date/Time'
  },
  homeTableThEvent: {
    ru: 'Событие',
    en: 'Event'
  },
  homeTableThLink: {
    ru: 'Источник',
    en: 'Link'
  },
  homeTableThController: {
    ru: 'Контроллер',
    en: 'Controller'
  },
  homeChartPassLegend: {
    ru: 'Всего проходов',
    en: 'Passes legend'
  },
  homeChartPass: {
    ru: 'Проходы',
    en: 'Passes'
  },
  homeChartPassWeek: {
    ru: 'Проходов за текущую неделю',
    en: 'Current week passes'
  },
  homePassWeek: {
    ru: 'Проходов за сегодня',
    en: 'Today passes'
  },
  homeHeaderPassWeek: {
    ru: 'Статистика проходов за неделю',
    en: 'Week passes statistics'
  },
  homeHeaderPassDay: {
    ru: 'Статистика проходов за сутки',
    en: 'Day passes statistics'
  },

  // Контроллеры
  controlUploadFileLabel: {
    ru: 'Выберите файл',
    en: 'Upload file'
  },
  controlUploadFilePlaceholder: {
    ru: 'Файл не выбран',
    en: 'No file uploaded'
  },
  controlNumberInputPlaceholder: {
    ru: 'Введите число',
    en: 'Insert number'
  },
  controlSearchError: {
    ru: 'Ошибка поиска :(',
    en: 'Search error :('
  },
  backupStatusWarningEmpty: {
    ru: 'Ничего не выбрано',
    en: 'Nothing selected'
  },
  backupErrorNotification: {
    ru: 'Ошибка отправки уведомления',
    en: 'Sending notification error'
  },
  backupStatusImportSuccess: {
    ru: 'Импорт завершён',
    en: 'Import completed successfully'
  },
  backupErrorImportReserve: {
    ru: 'Ошибка импорта резервной копии', // + error message
    en: 'Import backup error', // + error message
  },
  backupStage: {
    ru: 'Восстановление резервной копии',
    en: 'Restore backup error'
  },
  backupStageLoad: {
    ru: 'Загрузка резервной копии',
    en: 'Loading backup'
  },
  backupErroreExport: {
    ru: 'Ошибка во время экспорта',
    en: 'Export error '
  },
  backupErrorLoadData: {
    ru: 'Не удалось загрузить данные',
    en: 'Load data failed '
  },
  backupReserveTitle: {
    ru: 'Резервирование',
    en: 'Redundancy'
  },
  backupSelectReserveTitle: {
    ru: 'Выберите разделы для импорта или экспорта:',
    en: 'Select file to import or export:'
  },
  backupReserveOptionEventLabel: {
    ru: 'События',
    en: 'Events'
  },
  backupReserveOptionEmployeeLabel: {
    ru: 'Персонал',
    en: 'Staff'
  },
  backupReserveOptionDeviceLabel: {
    ru: 'Оборудование',
    en: 'Device'
  },
  backupReserveOptionSettingLabel: {
    ru: 'Настройки СКД',
    en: 'ACS settings'
  },
  backupImportField: {
    ru: 'Импорт',
    en: 'Import'
  },
  backupImportReplaceCheck: {
    ru: 'Замещение при совпадении',
    en: 'Replacement on match'
  },
  backupButton: {
    ru: 'Экспорт',
    en: 'Export'
  },

  logViewButtonClean: {
    ru: 'Очистить',
    en: 'Clear'
  },
  logViewExceptionPauseCheck: {
    ru: 'Останавливаться на исключениях',
    en: 'Stop at exceptions'
  },

  // Form
  formConfirmDelete: {
    ru: 'Действительно хотите удалить?',
    en: 'Are you sure you want to delete?'
  },
  formError: {
    ru: 'Ошибка', // + error message
    en: 'Error', // + error message
  },
  formErrorSave: {
    ru: 'Не удалось сохранить',
    en: 'Failed to save'
  },
  formErrorCreate: {
    ru: 'Не удалось создать',
    en: 'Failed to create'
  },
  formErrorDelete: {
    ru: 'Не удалось удалить',
    en: 'Failed to delete'
  },
  formFilterLabel: {
    ru: 'Фильтры',
    en: 'Filter'
  },
  formFilterSelectEmployeeLabel: {
    ru: 'Сотрудник',
    en: 'Employee'
  },
  formFilterDateLabel: {
    ru: 'Дата',
    en: 'Date'
  },
  formFilterButtonClean: {
    ru: 'Очистить фильтры',
    en: 'Clear filters'
  },
  formFilterButtonCancel: {
    ru: 'Отмена',
    en: 'Сancel'
  },
  formButtonFilterAcept: {
    ru: 'Принять',
    en: 'Accept'
  },

  // confirm dialog
  dialogButtonYes: {
    ru: 'Да',
    en: 'Yes'
  },
  dialogButtonCancel: {
    ru: 'Отмена',
    en: 'Cancel'
  },
  dialogButtonOk: {
    ru: 'Ок',
    en: 'Ok'
  },

  // Главная страница виджет
  errorDataLoad: {
    ru: 'Ошибка при загрузке данных:',
    en: 'Data loading error '
  },
  deviceFailure: {
    ru: 'Отказы оборудования',
    en: 'Device failures'
  },
  deviceTitle: {
    ru: 'Устройство',
    en: 'Device'
  },
  statusTitle: {
    ru: 'Статус',
    en: 'Status'
  },
  // access point
  accessPointNameLabel: {
    ru: 'Имя',
    en: 'Name'
  },
  accessPointNamePlaceholder: {
    ru: 'Введите имя',
    en: 'Enter name'
  },
  accessPointPrivilege: {
    ru: 'Уровень привилегий',
    en: 'Privilege level'
  },
  accessPointPrivilegePlaceholder: {
    ru: 'Введите минимальный уровень привилегий',
    en: 'Enter minimum privilege level'
  },
  errorCreateAccessPoint: {
    ru: 'Не удалось создать точку прохода:',
    en: 'Failed to create access point:'
  },
  errorSaveAccessPoint: {
    ru: 'Ошибка сохранения данных:',
    en: 'Data save error: '
  },
  errorDeleteAccessPoint: {
    ru: '`Ошибка при удалении', // Имя точки + сообщение об ошибке
    en: '`Error while deleting ', // Access point name + error message
  },
  accessPointTypeLabel: {
    ru: 'Тип',
    en: 'Type'
  },
  accessPointRemoteButtonLabel: {
    ru: 'Кнопка удалённого открытия',
    en: 'Remote unlock button'
  },
  accessPointRemoteButtonInvalidFeedback: {
    ru: 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!',
    en: 'The device does not exist, is busy or does not match the rest, select other device!'
  },
  accessPointLockLabel: {
    ru: 'Реле замка',
    en: 'Lock relay'
  },
  accessPointLockInvalidFeedback: {
    ru: 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!',
    en: 'The device does not exist, is busy or does not match the rest, select other device!'
  },
  accessPointSensorLabel: {
    ru: 'Датчик положения двери',
    en: 'Door contact sensor'
  },
  accessPointSensorInvalidFeedback: {
    ru: 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!',
    en: 'The device does not exist, is busy or does not match the rest, select other device!'
  },
  accessPointCopyButton: {
    ru: 'Создать новую точку прохода на основе этой',
    en: 'Create new access point based on this'
  },
  accessPointSaveButton: {
    ru: 'Сохранить изменения',
    en: 'Save changes'
  },
  accessPointDeleteButton: {
    ru: 'Удалить',
    en: 'Delete'
  },
  accessPointConfirmDeleteText: {
    ru: 'Вы действительно хотите удалить точку прохода', // + название точки прохода
    en: 'Are you shure you want to delete the access point ', // + access point name
  },
  newAccessPointHeaderCard: {
    ru: 'Новая точка прохода', // + название точки прохода
    en: 'New access point', // + access point name
  },
  accessPointControlerLabel: {
    ru: 'Контроллер',
    en: 'Controller'
  },
  accessPointAddExtParams: {
    ru: 'Дополнительные параметры',
    en: 'Extra options'
  },
  accessPointAddExtParamsDefaultYes: {
    ru: 'Да',
    en: 'Yes'
  },
  accessPointAddExtParamsDefaultNo: {
    ru: 'Нет',
    en: 'No'
  },
  accessPointAddExtParamsDefaultValue: {
    ru: 'по умолчанию', // например "по умолчанию: 5 секунд"
    en: 'default', // for example "default: 5 seconds"
  },
  accessPointExtParamsValueYes: {
    ru: 'Да',
    en: 'Yes'
  },
  accessPointExtParamsValueNo: {
    ru: 'Нет',
    en: 'No'
  },
  accessPointStateLabel: {
    ru: 'Дополнительные параметры',
    en: 'Extra options'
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
  accessPointDeleteSuccess_1: {
    ru: 'Точка прохода',
    en: 'Access point'
  },
  accessPointDeleteSuccess_2: {
    ru: 'успешно удалена', // Точка прохода + "название точки прохода" + успешно удалена
    en: 'Sccessfully deleted', // Access point + "access point name" + successfully deleted'
  },
  accessPointErroreLoadDevaice: {
    ru: 'Ошибка при загрузке устройств', // + errore message
    en: 'Devices loading error ', // +: errore message
  },
  accessPointErroreLoadControlerDevaice: {
    ru: 'Ошибка при загрузке списка контроллеров', // + : errore message
    en: 'Controller list loading error', // +: errore message
  },
  accessPointErroreLoadRecognitionDevices: {
    ru: 'Ошибка при загрузке устройств распознавания номеров:', // + : errore message
    en: 'Number plate recognition device loading error:', // + : errore message
  },
  accessPointListEmpty: {
    ru: 'Нет точек прохода',
    en: 'No access points'
  },
  accessPointErrorLoadData: { // globalErrorLoadData
    ru: 'Ошибка при загрузке данных', // + : errore message
    en: 'Data loading error'
  },
  accessPointUnknownDevice: {
    ru: 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!',
    en: 'The device does not exist, is busy or does not match the rest, select other device!'
  },
  accessPointButtonCreateNew: {
    ru: 'Создать новую',
    en: 'Create new'
  },
  accessPointFilterPlaceholder: {
    ru: 'Поиск по имени',
    en: 'Search by name'
  },
  accessPointFilterBuildings: {
    ru: 'все здания',
    en: 'all buildings'
  },
  accessPointFilterAllFloor: {
    ru: 'все этажи',
    en: 'all floors'
  },
  accessPointFilterNoFloor: {
    ru: 'без этажа',
    en: 'no floor'
  },
  accessPointFilterFloor: {
    ru: 'этаж', // floor + этаж
    en: 'floor', // floor + floor
  },
  accessPointBarrierRelay: {
    ru: 'Реле подъёма',
    en: 'Barrier lift relay'
  },
  accessPointSideATitle: {
    ru: 'Сторона А',
    en: 'A side'
  },
  accessPointSideBTitle: {
    ru: 'Сторона В',
    en: 'B side'
  },
  accessPointSideInputLabel: {
    ru: 'Зона',
    en: 'Zone'
  },
  accessPointFloorInputLabel: {
    ru: 'Этаж',
    en: 'Floor'
  },
  accessPointBuildingInputLabel: {
    ru: 'Здание',
    en: 'Building'
  },
  accessPointRecognitionInputLabel: {
    ru: 'Устройство распознавания номеров',
    en: 'Label plate recognition device'
  },
  accessPointSideControlInputLabel: {
    ru: 'Зональный контроль',
    en: 'Zone controle'
  },
  accessPointSideControlValueOff: {
    ru: 'Выключен',
    en: 'Off'
  },
  accessPointSideControlValueOn: {
    ru: 'Включен',
    en: 'On'
  },
  accessPointReaderInputLabel: {
    ru: 'Считыватель',
    en: 'Reader'
  },
  accessPointIdentificationMethodLabel: {
    ru: 'Метод идентификации',
    en: 'Identification method'
  },
  accessPointIdentificationValueCard: {
    ru: 'по карте',
    en: 'by access card'
  },
  accessPointIdentificationValueCardAndPin: {
    ru: 'по карте и пин коду',
    en: 'by access card and PIN code'
  },
  accessPointIdentificationValueCardorPin: {
    ru: 'по карте или пин коду',
    en: 'by access card or PIN code'
  },
  accessPointIdentificationValueLpr: {
    ru: 'по номеру',
    en: 'by number'
  },
  accessPointIdentificationValueLprAndCard: {
    ru: 'по номеру и карте',
    en: 'by number and access card'
  },
  accessPointIdentificationValueBio: {
    ru: 'по биометрии',
    en: 'by biometrics'
  },
  accessPointMantrapCardHolderTypeTake: {
    ru: 'забора', // забирает карточку
    en: 'take type', // takes an access card
  },
  accessPointMantrapCardHolderTypeReturn: {
    ru: 'возврата', // возвращает карточку
    en: 'return type', // returns an access card
  },
  accessPointMantrapInternalSensor: {
    ru: 'Датчик прохода',
    en: 'Pass sensor'
  },
  accessPointMantrapInsideBooth: {
    ru: 'Внутри кабинки',
    en: 'Inside mantrap'
  },
  accessPointMantrapConfirmRelay: {
    ru: 'Реле подтверждения прохода',
    en: 'Pass confirm sensor'
  },
  accessPointMantrapIndicationRelay: {
    ru: 'Реле индикации занятости',
    en: 'Mantrap busy indicator relay'
  },
  accessPointMantrapCardHolderTitle: {
    ru: 'Картоприёмник',
    en: 'Card holder'
  },
  accessPointMantrapCardHolderTypeLabel: {
    ru: 'Тип',
    en: 'Type'
  },
  accessPointMantrapCardHolderValueTypeTake: {
    ru: 'с забором карты',
    en: 'with card take'
  },
  accessPointMantrapCardHolderValueTypeReturn: {
    ru: 'с возвратом карты',
    en: 'with card return'
  },
  // составная фраза для картоприёмника
  accessPointMantrapRelayTake: {
    ru: 'Реле забора',
    en: 'Take type relay'
  },
  accessPointMantrapRelayReturn: {
    ru: 'Реле возврата',
    en: 'Return type relay'
  },
  accessPointMantrapSensorTakeCard: {
    ru: 'Датчик забора карты',
    en: 'Card take type relay'
  },
  accessPointMantrapSensorReturnCard: {
    ru: 'Датчик возврата карты',
    en: 'Card return type relay'
  },
  accessPointDeviceTitle: {
    ru: 'Устройства',
    en: 'Devices'
  },
  accessPointSinglButtonLabel: {
    ru: 'Кнопка',
    en: 'Button'
  },
  accessPointSideATh: {
    ru: 'Территория А',
    en: 'A territory'
  },
  accessPointSideBTh: {
    ru: 'Территория В',
    en: 'B territory'
  },
  accessPointSideControllTh: {
    ru: 'ЗК', // Зональный контроль
    en: 'ZC', // Zone control
  },
  accessPointToggleVeiwCard: {
    ru: 'Перейти в режим просмотра карточек',
    en: 'Switch to card view mode',
  },
  accessPointToggleVeiwTable: {
    ru: 'Перейти в табличный режим',
    en: 'Switch to table mode',
  },
  // Access Profile
  errorSaveAccessProfile: {
    ru: 'Не удалось сохранить изменения:', // + error message
    en: 'Failed to save changes:', // + error message
  },
  errorCreateAccessProfile: {
    ru: 'Не удалось создать профиль:', // + error message
    en: 'Failed to create profile:', // + error message
  },
  errorDeleteAccessProfile: {
    ru: 'Не удалось удалить профиль:', // + error message
    en: 'Failed to delete changes:', // + error message
  },
  errorLoadAccessProfile: {
    ru: 'Ошибка при загрузке данных:', // + error message
    en: 'Data loading error:', // + error message
  },
  accessProfileDeleteButton: {
    ru: 'Удалить профиль доступа',
    en: 'Delete access profile'
  },
  accessProfileConfirmDeleteText: {
    ru: 'Вы действительно хотите удалить ', // + название профиля работы
    en: 'Are you sure you want to delete', // + profile name
  },
  accessProfileNamePlaceholder: {
    ru: 'Введите имя',
    en: 'Enter name'
  },
  accessProfileNameLabel: {
    ru: 'Имя',
    en: 'Name'
  },
  accessProfileSchedulesTitle: {
    ru: 'Расписание точек прохода',
    en: 'Access ponts scheduel'
  },
  newAccessProfileHeaderCard: {
    ru: 'Новый профиль ', // + название нового профиля
    en: 'New profile', // + new profile name
  },
  accessProfileScheduleRoundClock: {
    ru: 'Доступ круглосуточно',
    en: '24/7 access'
  },
  accessProfileDeletedSchedule: {
    ru: 'Расписание удалено',
    en: 'Schedule is deleted'
  },
  accessProfileTableThName: {
    ru: 'Имя',
    en: 'Name'
  },
  accessProfileTableThAccessPoints: {
    ru: 'Точки прохода',
    en: 'Access points'
  },
  accessProfileTableThSchedules: {
    ru: 'Расписания',
    en: 'Schedules'
  },
  accessProfileCreateNew: {
    ru: 'Создать новый профиль',
    en: 'Create new profie'
  },
  accessProfileEmptyList: {
    ru: 'Нет профилей',
    en: 'No profiles'
  },
  accessProfileVeiwCards: {
    ru: 'Вид карточками',
    en: 'Cards view'
  },
  accessProfileVeiwTable: {
    ru: 'Вид списком',
    en: 'Table view'
  },
  accessProfileFilterAllPoints: {
    ru: 'все точки прохода',
    en: 'All access points'
  },
  accessProfileNotExistSchedule: {
    ru: 'Установлено несуществующее расписание',
    en: 'Non-existent schedule has been set'
  },
  temporaryAccessProfileConfirmDeleteText: {
    ru: 'Вы действительно хотите удалить разовый доступ?',
    en: 'Are you sure you want to delete temporary access?'
  },
  temporaryAccessProfileErrorLoad: {
    ru: 'Ошибка при загрузке',
    en: 'Loading error'
  },
  temporaryAccessProfileUpdateCardSuccessHeader: {
    ru: 'Обновление разового доступа прошло успешно!',
    en: 'Temporary access was successfully updated!'
  },
  temporaryAccessProfileUpdateCardSuccessBody_1: {
    ru: 'Права разового доступа пользователя',
    en: 'Temporary user access rights'
  },
  temporaryAccessProfileUpdateCardSuccessBody_2: {
    ru: 'успешно обновлены.', // составноая фраза
    en: 'updated successfully.', // compound phrase
  },
  temporaryAccessProfileUpdateCardStatusError: {
    ru: 'Ошибка при обновлении прав разового доступа',
    en: 'Temporary user access rights updating error'
  },
  temporaryAccessProfileUpdateCardErrorHeader: {
    ru: 'Ошибка при обновлении разового доступа :(',
    en: 'Temporary user access updating error :('
  },
  temporaryAccessProfileUpdateCardErrorBody_1: {
    ru: 'Обновление прав разового доступа пользователя',
    en: 'Temporary user access rights updating'
  },
  temporaryAccessProfileUpdateCardErrorBody_2: {
    ru: 'успешно не удалось.', // составноая фраза
    en: 'failed.', // compound phrase
  },
  temporaryAccessProfileSaveCardSuccessHeader: {
    ru: 'Разовый доступ успешно создан!',
    en: 'Temporary access successfully created!'
  },
  temporaryAccessProfileSaveCardSuccessBody_1: {
    ru: 'Права разового доступа пользователя',
    en: 'Temporary user access rights'
  },
  temporaryAccessProfileSaveCardSuccessBody_2: {
    ru: 'успешно созданы.',
    en: 'Successfully created'
  },
  temporaryAccessProfileSaveCardStatusError: {
    ru: 'Ошибка при создании прав разового доступа',
    en: 'Temporary user access rights creating error'
  },
  temporaryAccessProfileSaveCardErrorHeader: {
    ru: 'Ошибка при создании разового доступа :(',
    en: 'Temporary user access creating error :('
  },
  temporaryAccessProfileSaveCardErrorBody_1: {
    ru: 'Создание прав разового доступа пользователя',
    en: 'Temporary user access rights creation'
  },
  temporaryAccessProfileSaveCardErrorBody_2: {
    ru: 'не удалось.',
    en: 'Failed'
  },
  temporaryAccessProfileDeleteCardSuccessHeader: {
    ru: 'Разовый доступ успешно удален!',
    en: 'Temporary access successfully removed!'
  },
  temporaryAccessProfileDeleteCardSuccessBody_1: {
    ru: 'Права разового доступа пользователя',
    en: 'Temporary user access rights'
  },
  temporaryAccessProfileDeleteCardSuccessBody_2: {
    ru: 'успешно удалены.',
    en: 'successfully deleted.'
  },
  temporaryAccessProfileDeleteCardStatusError: {
    ru: 'Ошибка при удалении прав разового доступа',
    en: 'Temporary access rights removing error'
  },
  temporaryAccessProfileDeleteCardErrorHeader: {
    ru: 'Ошибка при удалении разового доступа :(',
    en: 'Temporary access removing error :('
  },
  temporaryAccessProfileDeleteCardErrorBody_1: {
    ru: 'Удаление прав разового доступа пользователя',
    en: 'Temporary user access rights removing'
  },
  temporaryAccessProfileDeleteCardErrorBody_2: {
    ru: 'не удалось.',
    en: 'Failed'
  },
  // Card
  cardExtPrivilegesInputLabel: {
    ru: 'Доп. привилегии',
    en: 'Additional privileges'
  },
  cardExtPrivilegesInputLabelLong: {
    ru: 'Дополнительные привилегии',
    en: 'Additional privileges'
  },
  cardErrorDataLoad: {
    ru: 'Ошибка при загрузке данных', // + error message
    en: 'Data loading error', // + error message
  },
  cardErrorAccessPointLoad: {
    ru: 'Не удалось загрузить точки прохода', // + error message
    en: 'Access points load data failed'
  },
  cardErrorExport: { // globalErrorExport
    ru: 'Ошибка во время экспорта', // + error message
    en: 'Error during export'
  },
  cardErrorCheckExist_1: {
    ru: 'Ошибка',
    en: 'Error'
  },
  cardErrorCheckExist_2: {
    ru: 'при проверки карты на существование', // cardErrorCheckExist_1 + error message + cardErrorCheckExist_2
    en: 'when checking the card for existence'
  },
  cardErrorImport: {
    ru: 'Ошибка импорта', // + error message
    en: 'Import error', // + error message
  },
  cardErrorImportFile: {
    ru: 'Ошибка при чтении файла импорта', // + error message
    en: 'Reading import file error', // + error message
  },
  cardCodeInputLabel: {
    ru: 'Код карты',
    en: 'Access card code'
  },
  cardCodeInputInvalidFeedback: {
    ru: 'Введите уникальное число',
    en: 'Enter a unique number'
  },
  cardPrivilegeInputLabel: {
    ru: 'Уровень привилегий',
    en: 'Privelege level'
  },
  cardPrivilegeInvalidFeedback: {
    ru: 'Введите число',
    en: 'Enter number'
  },
  cardDisposableInputLabel: {
    ru: 'Тип', // Тип карточки, многоразовый или одноразовый
    en: 'Type', // Card type, reusable or disposable'
  },
  cardDisposableInputLabelLong: {
    ru: 'Тип карты', // Тип карточки, многоразовый или одноразовый
    en: 'Card type', // Card type, reusable or disposable'
  },
  cardDisposableValueFalse: {
    ru: 'Многоразовая',
    en: 'Reusable'
  },
  cardDisposableValueTrue: {
    ru: 'Разовая',
    en: 'Disposabe'
  },
  cardExpireInputLabel: {
    ru: 'Время действия',
    en: 'Expire time'
  },
  cardCommentInputLabel: {
    ru: 'Описание',
    en: 'Comments'
  },
  cardUserUuidInputLabel: {
    ru: 'Пользователь',
    en: 'User'
  },
  cardUserUuidInputValueEmpty: {
    ru: 'не привязана',
    en: 'Empty card'
  },
  cardCreateStatusSuccess: {
    ru: 'Все карты успешно добавлены',
    en: 'All cards are added successfully'
  },
  cardCreateStatusError: {
    ru: 'Не удалось добавить карту', // + номер карты: error message
    en: 'Failed to add card', // + card number: error message
  },
  cardFormHeader: {
    ru: 'Автоматизация ввода',
    en: 'Input automation'
  },
  cardFormDefaultPropTitle: {
    ru: 'Параметры по-умолчанию',
    en: 'Default options'
  },
  cardFormSetReaderTitle: {
    ru: 'Получать с точки прохода',
    en: 'Receive from access point'
  },
  cardFormPrivilegeSetModePoint: {
    ru: 'Установка режима точек прохода (кроме постановки/снятия режима охраны)',
    en: 'Setting the access points mode (except for arming / disarming)'
  },
  cardFormPrivilegeSecurityOn: {
    ru: 'Постановка точки прохода на охрану',
    en: 'Access point arming'
  },
  cardFormPrivilegeSecurityOff: {
    ru: 'Снятие точки прохода с охраны',
    en: 'Access point disarmin'
  },
  cardFormPrivilegeAuto: {
    ru: 'Запуск автоматизации',
    en: 'Start automation'
  },
  cardFormPrivilege: {
    ru: 'Подтверждение прохода',
    en: 'Confirm of pass'
  },
  cardSetAllReaderValue: {
    ru: 'Все точки прохода',
    en: 'All access points'
  },
  cardSaveButton: {
    ru: 'Сохранить добавленные карты в систему',
    en: 'Save added cards to the system'
  },
  cardExportCheckboxWriteTitleLabel: {
    ru: 'Записывать заголовок',
    en: 'Record title'
  },
  cardExporTotalCount: {
    ru: 'Всего карт',
    en: 'Total cards'
  },
  cardImportBreakWarning: {
    ru: 'Процесс импорта ещё не закончен, вы уверены, что хотите уйти?',
    en: 'Import process is not finished yet, are you sure you want to exit?'
  },
  cardImportCellCodeLabel: {
    ru: 'Код',
    en: 'Code'
  },
  cardImportCommentValue: {
    ru: 'Импортирована', // + дата в формате ДД.ММ.ГГГГ в Час:Мин
    en: 'Imported', // + date in format DD.MM.YYYY in Hour: Min
  },
  cardImportFormateDateValue: {
    ru: 'dd.MM.yyyy в HH:mm',
    en: 'dd.MM.yyyy in HH:mm'
  },
  cardImportStatusSuccess_1: {
    ru: 'Успешно импортировано карт:',
    en: 'Successfully imported cards:'
  },
  cardImportStatusSuccess_2: {
    ru: 'из них с заменой:', // cardImportStatusSuccess_1 + status message + cardImportStatusSuccess_2 + replace message
    en: 'from them with replacement:', // cardImportStatusSuccess_1 + status message + cardImportStatusSuccess_2 + replace message
  },
  cardErrorUploadStaffData: {
    ru: 'Не удалось загрузить данные сотрудника', // +
    en: 'Failed to load emploee data', // +: errore message
  },
  cardDeleteConfirmDialog: {
    ru: 'Вы действительно хотите удалить ##### карт(ы)?',
    en: 'Are you sure you want to delete ##### card(s)?'
  },
  cardErrorDeleteStaff: {
    ru: 'Ошибка при удалении работника', // +
    en: 'Deleting emploee error', // +: errore message
  },
  cardErrorDeleteCard: {
    ru: 'Ошибка при удалении карты', // +
    en: 'Deleting card error', // +: errore message
  },
  cardErrorSearch: {
    ru: 'Ошибка поиска', // +
    en: 'Search error', // + : errore message
  },
  cardTableThCode: {
    ru: 'Код',
    en: 'Code'
  },
  cardTableThPrivilege: {
    ru: 'Уровень',
    en: 'Level'
  },
  cardTableThdisposable: {
    ru: 'Тип',
    en: 'Type'
  },
  cardTableThExpire: {
    ru: 'Время действия',
    en: 'Expire time'
  },
  cardTableThUser: {
    ru: 'Пользователь',
    en: 'User'
  },
  cardTableThComment: {
    ru: 'Описание',
    en: 'Comments'
  },
  cardStatusNoUser: {
    ru: 'не привязана',
    en: 'Empty card'
  },
  cardDisposableTrue: {
    ru: 'Разовая',
    en: 'Disposable'
  },
  cardDisposableFalse: {
    ru: 'Многоразовая',
    en: 'Reusable'
  },
  cardTotalCount: {
    ru: 'Всего карт',
    en: 'Reusable'
  },
  // Card Mass Editor
  cardEditorFormTitle: {
    ru: 'Редактирование',
    en: 'Editing'
  },
  cardEditorPrivilegeLabel: {
    ru: 'Уровень привилегий',
    en: 'Privilege level'
  },
  cardEditorPrivilegeInvalidFeedback: {
    ru: 'Введите целое число',
    en: 'Enter a whole number'
  },
  cardEditorDisposableLabel: {
    ru: 'Тип карты',
    en: 'Card type'
  },
  cardEditor: {
    ru: 'Время действия',
    en: 'Expire time'
  },
  cardEditorProgressSave: {
    ru: 'Карта с кодом ##### сохранена',
    en: 'Card with code ##### is saved'
  },
  cardEditorErrorSearch: {
    ru: 'Ошибка во время поиска карт', // +
    en: 'Error while cards searching', // +: errore message
  },
  cardEditorLoad: {
    ru: 'Ошибка при загрузке карт', // +
    en: 'Loading cards error', // +: errore message
  },
  cardEditorLoadData: {
    ru: 'Ошибка при загрузке данных карт', // +
    en: 'Cards data losding error', // +: errore message
  },
  cardEditorErrorLoadExtPrivilege: {
    ru: 'Ошибка при загрузке списка доп. привилегий', // +
    en: 'Loading additional privileges error', // +: errore message
  },
  cardEditorExtPrivilege: {
    ru: 'Доп.привилегии',
    en: 'Additional privileges'
  },
  cardEditorSelectCount: {
    ru: 'выбрано карт', // + кол-во карт
    en: 'Cards selected', // + cards number
  },
  cardEditorFound: {
    ru: 'найдено карт', // + кол-во карт
    en: 'Cards found', // + cards number
  },

  // certificate
  certificateErrorStatusUpload: {
    ru: 'Не удалось загрузить сертификат',
    en: 'Failed to load certificate'
  },
  certificateSSLTitle: {
    ru: 'SSL сертификаты',
    en: 'SSL certificates'
  },
  certificateInstructionsTitle: {
    ru: 'Для установки сертификата в систему необходимо:',
    en: 'To install a certificate into the system, you need to:'
  },
  certificateInstructionsPoint_1: {
    ru: 'Загрузить корневой сертификат на диск',
    en: 'Upload root certificate to disk'
  },
  certificateInstructionsPoint_2: {
    ru: 'Запустить загруженный файл (skd-root.crt)',
    en: 'Run downloaded file (skd-root.crt)'
  },
  certificateInstructionsPoint_3: {
    ru: 'В окне просмотра данных корневого сертификата нажать на кнопку "Установить сертификат"',
    en: 'In the window of the root certificate data viewing, click on the "Install certificate" button'
  },
  certificateInstructionsPoint_4: {
    ru: 'В мастере импорта в секции "Расположение хранилища" выбираем пункт "Текущий пользователь"',
    en: 'In the import wizard, in the "Storage location" section, select the "Current user" item'
  },
  certificateInstructionsPoint_5: {
    ru: 'Затем выбираем пункт "Поместить все сертификаты в следующее хранилище" и устанавливаем "Доверенные корневые центры сертификации"',
    en: 'Then select the item "Place all certificates in the following store" and install "Trusted Root Certification Authorities"'
  },
  certificateRootButton: {
    ru: 'Получить корневой сертификат',
    en: 'Get root certificate'
  },
  certificateServerButton: {
    ru: 'Получить сертификат сервера',
    en: 'Get server certificate'
  },

  DateTimeErrorLoadControlers: {
    ru: 'Ошибка при загрузке списка контроллеров',
    en: 'List of controllers loading error'
  },
  DateTimeErrorDataLoad: {
    ru: 'Не удалось загрузить данные', // + error message
    en: 'Failed to load data', // + error message
  },
  DateTimeConfigStatusSucces: {
    ru: 'Настройки даты/времени успешно установлены',
    en: 'Date / time settings have been successfully set'
  },
  DateTimeConfigStatusError: {
    ru: 'Не удалось установить настройки даты/времени',
    en: 'Failed to set date / time settings'
  },
  DateTimeButtonApply: {
    ru: 'Установить',
    en: 'Install'
  },
  DateTimeButtonSyncPC: {
    ru: 'Синхронизировать с ПК',
    en: 'Synchronize with PC'
  },
  DateTimeSettingTitle: {
    ru: 'Настройки даты и времени',
    en: 'Date and time settings'
  },
  DateTimeModeTimeSetLabel: {
    ru: 'Установка',
    en: 'Installation'
  },
  DateTimeModeTimeSetManual: {
    ru: 'Задать дату/время вручную',
    en: 'Set date / time manually'
  },
  DateTimeModeTimeSetServer: {
    ru: 'Задать NTP сервер',
    en: 'Set NTP server'
  },
  DateTimeModeTimeSetController: {
    ru: 'Задать контроллер из кластера в качестве NTP сервера',
    en: 'Set a controller from the cluster as an NTP server'
  },
  DateTimeSetTimeLabel: {
    ru: 'Время',
    en: 'Time'
  },
  DateTimeSetTimeInvalidFeedback: {
    ru: 'Формат ввода: чч:мм:сс',
    en: 'Input format: hh:mm:ss'
  },
  DateTimeSetDateLabel: {
    ru: 'Дата',
    en: 'Date'
  },
  DateTimeSetDateInvalidFeedback: {
    ru: 'Формат ввода: дд.мм.гггг',
    en: 'Input format: dd.mm.yyyy'
  },
  DateTimeTimeZoneLabel: {
    ru: 'Часовой пояс',
    en: 'Time zone'
  },
  DateTimeNtpServerLabel: {
    ru: 'NTP сервер',
    en: 'NTP server'
  },
  DateTimeControllerClusterLabel: {
    ru: 'Контроллеры в кластере',
    en: 'Controllers in a cluster'
  },
  DateTimeControllerClusterPlaceholder: {
    ru: 'Выберете контролер из кластера',
    en: 'Select a controller from the cluster'
  },
  DateTimeControllerClusterInvalidFeedback: {
    ru: 'Нет других контроллеров в кластере',
    en: 'No other controllers in the cluster'
  },

  firmwareStatusSuccess: {
    ru: 'Связь восстановлена',
    en: 'Connection restored successfully'
  },
  firmwareErrorUpdate: {
    ru: 'Ошибка обновления',
    en: 'Update error'
  },
  firmwareStageUpdate: {
    ru: 'Обновление запущено',
    en: 'Update started'
  },
  firmwareErrorUpdateStatus: {
    ru: 'Ошибка получения статуса обновления',
    en: 'Getting update status error'
  },
  firmwareErrorStartUpdate: {
    ru: 'Не удалось начать обновление',
    en: 'Failed to start update'
  },
  firmwareUpdateTitle: {
    ru: 'Обновление прошивки контроллера',
    en: 'Updating controller firmware'
  },
  firmwareCurentVersion: {
    ru: 'Текущая версия',
    en: 'Current version'
  },
  firmwareUploadFileLabel: {
    ru: 'Выбрать файл обновления',
    en: 'Select update file'
  },
  firmwareUploadFileInvalidDeedback: {
    ru: 'Файл обновления не выбран',
    en: 'Update file not selected'
  },
  firmwareStatusStart: {
    ru: 'Обновление запущено',
    en: 'Update started'
  },
  firmwareButtonUpdate: {
    ru: 'Установить обновление',
    en: 'Install update'
  },
  firmwareNetError: {
    ru: 'Ошибка сети',
    en: 'Network error'
  },
  firmwareNotRights: {
    ru: 'недостаточно прав',
    en: 'Not enough rights'
  },

  infoUseResource: {
    ru: 'Используется, %',
    en: 'Used,%'
  },
  infoErrorSendCommand: {
    ru: 'Не удалось отправить команду',
    en: 'Failed to send command'
  },
  infoTitleSystem: {
    ru: 'Информация о системе',
    en: 'System iInformation'
  },
  infoToggleLedTooltip: {
    ru: 'Включить/выключить красный световой индикатор',
    en: 'On / off red indicator light'
  },
  infoButtonUpdate: {
    ru: 'Обновить',
    en: 'Update'
  },
  infoTableSerial: {
    ru: 'Серийный номер',
    en: 'Serial number'
  },
  infoTableVersion: {
    ru: 'Версия прошивки',
    en: 'Firmware version'
  },
  infoTableLicence: {
    ru: 'Лицензия',
    en: 'License'
  },
  infoTableCurrentDateTime: {
    ru: 'Текущее время',
    en: 'Current time'
  },
  infoTableUptime: {
    ru: 'Время работы',
    en: 'Opening hours'
  },
  infoTableRam: {
    ru: 'Всего RAM',
    en: 'Total RAM'
  },
  infoTableDisk: {
    ru: 'Всего места на диске',
    en: 'Total disk space'
  },
  infoTableApiLink: {
    ru: 'Описание REST API',
    en: 'REST API description'
  },
  infoTableSettingLink: {
    ru: 'Настройка обработчика событий',
    en: 'Events handler onfiguring'
  },

  licenceErrorGetLicence: {
    ru: 'Ошибка во время получения типа лицензии',
    en: 'License type obtaining error'
  },
  licenceErrorSetLicence: {
    ru: 'Не удалось установить лицензию',
    en: 'Failed to install license'
  },
  licenceTitle: {
    ru: 'Лицензирование',
    en: 'Licensing'
  },
  licenceTypeLabel: {
    ru: 'Тип лицензии',
    en: 'License type'
  },
  licenceUploadFileLabel: {
    ru: 'Файл лицензии',
    en: 'License file'
  },
  licenceUploadFile: {
    ru: 'Выберите файл лицензии',
    en: 'Select a license file'
  },
  licenceButtonUploadFile: {
    ru: 'Загрузить файл лицензии',
    en: 'Upload license file'
  },

  networkErrorNetSetting: {
    ru: 'Не удалось получить сетевые настройки',
    en: 'Failed to get network settings'
  },
  networkButtonApply: {
    ru: 'Установить',
    en: 'Install'
  },
  networkSettingSucces: {
    ru: 'Настройки успешно установлены',
    en: 'Settings have been successfully installed'
  },
  networkTitle: {
    ru: 'Сетевые настройки',
    en: 'Network settings'
  },
  networkAlertWarning: {
    ru: 'Динамический адрес не был получен, рекомендуется установить статический!',
    en: 'The dynamic address was not received, it is recommended to set the static!'
  },
  networkDhcpLabel: {
    ru: 'Установка IP адреса',
    en: 'IP address setting'
  },
  networkOptionDhcpDinamyc: {
    ru: 'Динамический',
    en: 'Dynamic'
  },
  networkOptionDhcpStatic: {
    ru: 'Статический',
    en: 'Static'
  },
  networkIpAdressLabel: {
    ru: 'IP адрес',
    en: 'IP address'
  },
  networkNetMaskLabel: {
    ru: 'Маска подсети',
    en: 'Subnet mask'
  },
  networkGatewayLabel: {
    ru: 'Шлюз',
    en: 'Gateway'
  },
  networkMacLabel: {
    ru: 'MAC адрес',
    en: 'MAC address'
  },
  networkDnsServerLabel_one: {
    ru: 'DNS сервер 1',
    en: 'DNS server 1'
  },
  networkDnsServerLabel_two: {
    ru: 'DNS сервер 2',
    en: 'DNS server 2'
  },

  onvifErrorLoadConfig: {
    ru: 'Ошибка во время загрузки конфигурации',
    en: 'Loading configuration error'
  },
  onvifErrorSetConfig: {
    ru: 'Не удалось установить конфигурацию',
    en: 'Failed to set configuration'
  },
  onvifTitle: {
    ru: 'Настройки службы ONVIF',
    en: 'ONVIF service settings'
  },
  onvifDiscoveryModeLabel: {
    ru: 'Отвечать на запросы',
    en: 'Answer requests'
  },
  onvifDiscoveryModeOptionYes: {
    ru: 'Да',
    en: 'Yes'
  },
  onvifDiscoveryModeOptionNo: {
    ru: 'Нет',
    en: 'No'
  },
  onvifAuthGroupTitle: {
    ru: 'Авторизация',
    en: 'Authorization'
  },
  onvifAuthLoginLabel: {
    ru: 'Имя пользователя',
    en: 'Username'
  },
  onvifAuthLoginInvalidFeedback: {
    ru: 'Имя пользователя должно быть не менее 3-х символов в длину',
    en: 'Username must be at least 3 characters long'
  },
  onvifAuthPassLabel: {
    ru: 'Пароль',
    en: 'Password'
  },
  onvifAuthPassInvalidFeedback: {
    ru: 'Пароль должен быть не менее 8-и символов в длину',
    en: 'Password must be at least 8 characters long'
  },
  onvifButtonApply: {
    ru: 'Установить',
    en: 'Install'
  },
  // OSDP
  osdpErrorLoadData: {
    ru: 'Ошибка во время загрузки данных',
    en: 'Data loading error'
  },
  osdpErrorLoadDevice: {
    ru: 'Ошибка при загрузке устройств',
    en: 'Devices loading error'
  },
  osdpErrorClearStatistics: {
    ru: 'Ошибка сброса статистики',
    en: 'Reset statistics error'
  },
  osdpStatusConnectSuccess: {
    ru: 'Связь восстановлена',
    en: 'Connection restored'
  },
  osdpDeviceLinkLabel: {
    ru: 'Качество OSDP связи',
    en: 'OSDP connection quality'
  },
  osdpDeviceLinkOptionRefresh: {
    ru: 'Обновить данные с контроллера',
    en: 'Update data from controller'
  },
  osdpDeviceLinkOptionClean: {
    ru: 'Сбросить данные на контроллере',
    en: 'Reset data on the controller'
  },
  osdpTableAdress: {
    ru: 'Адрес',
    en: 'Address'
  },
  osdpTableName: {
    ru: 'Название',
    en: 'Title'
  },
  osdpTableNameShort: {
    ru: 'Имя',
    en: 'Name'
  },
  osdpTableSentReceived: {
    ru: 'Отправлено/получено',
    en: 'Sent / Received'
  },
  osdpTableConnect: {
    ru: 'Качество связи',
    en: 'Communication quality'
  },
  osdpTableDescription: {
    ru: 'Описание',
    en: 'Description'
  },
  osdpStatusUpdateSuccess: {
    ru: 'Обновление завершено',
    en: 'Update completed'
  },
  osdpErrorGetStatus: {
    ru: 'Ошибка получения статуса обновления',
    en: 'Update status getting errore'
  },
  osdpUpdateUploadSuccess: {
    ru: 'Обновление загружено',
    en: 'Update downloaded'
  },
  osdpErrorStartUpdate: {
    ru: 'Не удалось начать обновление',
    en: 'Failed to start update'
  },
  osdpTitle: {
    ru: 'Обновление OSDP устройств',
    en: 'Updating OSDP devices'
  },
  osdpUploadFileLabel: {
    ru: 'Выбрать файл обновления',
    en: 'Select update file'
  },
  osdpUploadFileInvalidDeedback: {
    ru: 'Файл обновления не выбран',
    en: 'Update file not selected'
  },
  osdpStatusStart: {
    ru: 'Обновление запущено',
    en: 'Update started'
  },
  osdpButtonUpdate: {
    ru: 'Установить обновление',
    en: 'Install update'
  },
  osdpErrorLoadDataV2: {
    ru: 'Не удалось загрузить данные',
    en: 'Failed to load data'
  },
  osdpStatusUpdateConfigSuccess: {
    ru: 'Конфигурация успешно установлена',
    en: 'Configuration successfully installed'
  },
  osdpErrorUpdateConfig: {
    ru: 'Не удалось установить конфигурацию', // + error message
    en: 'Failed to set configuration', // + error message
  },
  osdpPageTitle: {
    ru: 'Конфигурация OSDP',
    en: 'OSDP configuration'
  },
  osdpGroupTitle1: {
    ru: 'Линия 1',
    en: 'Line 1'
  },
  osdpGroupTitle2: {
    ru: 'Линия 2',
    en: 'Line 2'
  },
  osdpSpeedLabel: {
    ru: 'Скорость',
    en: 'Speed'
  },
  osdpIntervalLabel: {
    ru: 'Интервал опроса',
    en: 'Polling interval'
  },
  osdpIntervalInvalidFeedback: {
    ru: 'Введите неотрицательное число',
    en: 'Please enter a non-negative number'
  },
  osdpTimeLineLabel: {
    ru: 'Таймаут ответа',
    en: 'Response timeout'
  },
  osdpTimeLineInvalidFeedback: {
    ru: 'Введите число не меньше 10',
    en: 'Enter a number at least 10'
  },
  osdpButtonApply: {
    ru: 'Установить',
    en: 'Install'
  },

  rebootErrorCleanConfig: {
    ru: 'Не удалось стереть конфигурацию',
    en: 'Failed to erase configuration'
  },
  rebootErrorRestartServer: {
    ru: 'Не удалось перезапустить REST сервер',
    en: 'Failed to restart REST server'
  },
  rebootErrorRestartController: {
    ru: 'Не удалось перезагрузить контроллер',
    en: 'Failed to restart controller'
  },
  rebootPageTitle: {
    ru: 'Перезапуск и сброс',
    en: 'Restart and reset'
  },
  rebootConfirmDialog: {
    ru: 'Контроллер будет перезапущен. Вы уверены?',
    en: 'The controller will be restarted. Are you sure?'
  },
  rebootButtonRestart: {
    ru: 'Перезагрузить контроллер',
    en: 'Reload controller'
  },
  rebootRestRestartConfirmDialog: {
    ru: 'REST сервер будет перезапущен. Вы уверены?',
    en: 'REST server will be restarted. Are you sure?'
  },
  rebootRestRestartButton: {
    ru: 'Перезапустить REST сервер',
    en: 'Restart REST server'
  },
  rebootCleanConfigConfirmDialog: {
    ru: 'Конфигурация будет удалена, без возможности отменить это действие. Вы уверены?',
    en: 'The configuration will be deleted, without the possibility to undo this action. Are you sure?'
  },
  rebootCleanConfigButton: {
    ru: 'Стереть конфигурацию',
    en: 'Clean configuration'
  },

  systemlogWarningMessage: {
    ru: 'Все полученные сообщения будут утеряны, вы уверены, что хотите уйти?',
    en: 'All received messages will be lost, are you sure you want to exit?'
  },
  systemlogStatusConnectSucces: {
    ru: 'Соединение установлено',
    en: 'Connection established'
  },
  systemlogMaxlineBegin: {
    ru: 'Не более',
    en: 'No more'
  },
  systemlogMaxlineEnd: {
    ru: 'сообщений', // Не более X сообщений
    en: 'messages', // No more than X messages
  },
  systemlogLevelAllMessage: {
    ru: 'Все сообщения',
    en: 'All messages'
  },
  systemlogLevelImportantMessage: {
    ru: 'Важные сообщения и ошибки',
    en: 'Important messages and errors'
  },
  systemlogLevelErrorAndWarning: {
    ru: 'Ошибки и предупреждения',
    en: 'Errors and warnings'
  },

  datePickerMon: {
    ru: 'Пн',
    en: 'Mon'
  },
  datePickerTue: {
    ru: 'Вт',
    en: 'Tu'
  },
  datePickerWed: {
    ru: 'Ср',
    en: 'Wed'
  },
  datePickerThu: {
    ru: 'Чт',
    en: 'Th'
  },
  datePickerFri: {
    ru: 'Пт',
    en: 'Fri'
  },
  datePickerSat: {
    ru: 'Сб',
    en: 'Sat'
  },
  datePickerSun: {
    ru: 'Вс',
    en: 'Sun'
  },
  datePickerToday: {
    ru: 'Сегодня',
    en: 'Today'
  },
  datePickerDate: {
    ru: 'Дата',
    en: 'Date'
  },
  datePickerTime: {
    ru: 'Время',
    en: 'Time'
  },
  datePickerHours: {
    ru: 'Часов',
    en: 'Hours'
  },
  datePickerMinuts: {
    ru: 'Минут',
    en: 'Minutes'
  },
  datePickerMinValueBegin: {
    ru: 'допустимо не меньше',
    en: 'at least allowed'
  },
  datePickerMinValueEnd: {
    ru: 'минут', // допустимо не меньше X минут
    en: 'minutes', // not less than X minute(s) allowed
  },
  datePickerIntervalEnd: {
    ru: 'До',
    en: 'Before'
  },
  datePickerYears: {
    ru: 'Лет',
    en: 'Years'
  },
  datePickerMonths: {
    ru: 'Месяцев',
    en: 'Months'
  },
  datePickerDays: {
    ru: 'Дней',
    en: 'Days'
  },
  datePickerIntervalInvalidFeedback: {
    ru: 'временной интервал указан с ошибкой',
    en: 'time interval with error'
  },
  datePickerButtonNow: {
    ru: 'Сейчас',
    en: 'Now'
  },
  deviceCopyFromAccessPointTitle: {
    ru: 'Точка прохода на основе устройства', // + название точки прохода
    en: 'Access point based on device', // + name of the access point
  },
  deviceStatusNotexistDevice: {
    ru: 'Нет подключённых устройств',
    en: 'No connected devices'
  },
  deviceErrorSaveDifference: {
    ru: 'Не удалось сохранить изменения',
    en: 'Failed to save changes'
  },
  deviceErrorNoDifference: {
    ru: 'Нет изменений',
    en: 'No changes'
  },
  deviceErrorGetData: {
    ru: 'Не удалось получить данные устройства', // + название устройства + error message
    en: 'Failed to get device data', // + device name + error message
  },
  deviceErrorUpdateSpeed: {
    ru: 'Не удалось изменить скорость устройства', // + название устройства + error message
    en: 'Failed to change device speed', // + device name + error message
  },
  deviceCreateDescriptionLabel: {
    ru: 'Описание',
    en: 'Description'
  },
  deviceCreateDescriptionPlaceholder: {
    ru: 'Введите описание',
    en: 'Enter description'
  },
  deviceCreateAdressLabel: {
    ru: 'Адрес',
    en: 'Address'
  },
  deviceCreateModelLabel: {
    ru: 'Модель',
    en: 'Model'
  },
  deviceCreateSpeedLabel: {
    ru: 'Скорость',
    en: 'Speed'
  },
  deviceCreateSubdeviceLabel: {
    ru: 'Периферия',
    en: 'Peripherals'
  },
  deviceCreateSubdeviceNameLabel: {
    ru: 'Введите имя',
    en: 'Enter name'
  },
  deviceLineControlOn: {
    ru: 'Контроль линии включён',
    en: 'Line contro enabled'
  },
  deviceLineControlOff: {
    ru: 'Контроль линии выключен',
    en: 'Line control disabled'
  },
  deviceWithoutNotification: {
    ru: 'Без оповещения',
    en: 'No notification'
  },
  deviceAccesPointStatusSuccess: {
    ru: 'Работает',
    en: 'Operates'
  },
  deviceCreateAccessPoint: {
    ru: 'создать точку прохода',
    en: 'create access point'
  },
  deviceDeleteConfirm: {
    ru: 'Вы действительно хотите удалить', // + Имя устройства
    en: 'Do you really want to delete', // + Device name
  },
  deviceTableAdressLine: {
    ru: 'Адрес на линии',
    en: 'Address on line'
  },
  deviceTableDescription: {
    ru: 'Описание',
    en: 'Description'
  },
  deviceTableModel: {
    ru: 'Модель',
    en: 'Model'
  },
  deviceTableState: {
    ru: 'Состояние',
    en: 'State'
  },
  deviceLine: {
    ru: 'Линия', // + Line name
    en: 'Line', // + Line name
  },
  deviceReserveController: {
    ru: 'Резервируется',
    en: 'Reserved'
  },
  deviceReserveLine: {
    ru: 'линией',
    en: 'line'
  },
  deviceBackModelLineOne: {
    ru: 'Линия 1',
    en: 'Line 1'
  },
  deviceBackModelLineTwo: {
    ru: 'Линия 2',
    en: 'Line 2'
  },
  deviceSegmentController: {
    ru: 'Сегмент контроллера',
    en: 'Controller segment'
  },
  deviceAllController: {
    ru: 'Все контроллеры',
    en: 'All controllers'
  },
  deviceCurrent: {
    ru: 'Текущий', // + (серийный номер контроллера)
    en: 'Current', // + (controller serial number)
  },
  deviceFilterNamePlaceholder: {
    ru: 'Поиск устройств по имени',
    en: 'Devices search by name'
  },
  deviceErrorRequestStatus: {
    ru: 'Ошибка при запросе статуса', // + error message
    en: 'Status request error', // + error message
  },
  deviceErrorLoadList: {
    ru: 'Не удалось получить список добавленных устройств', // + error message
    en: 'Failed to get added devices list', // + error message
  },
  deviceErrorStartSearch: {
    ru: 'Не удалось выполнить команду начала поиска', // + error message
    en: 'Failed to do start search command', // + error message
  },
  deviceErrorSearchResult: {
    ru: 'Не удалось получить результаты поиска', // + error message
    en: 'Failed to get search results', // + error message
  },
  deviceErrorStopSearch: {
    ru: 'Не удалось отправить остановить поиск', // + error message
    en: 'Failed to send stop search', // + error message
  },
  deviceErrorAdd: {
    ru: 'Не удалось добавить устройство',
    en: 'Failed to add device'
  },
  deviceErrorDelete: {
    ru: 'Не удалось удалить устройство',
    en: 'Failed to delete device'
  },
  deviceRateSelectFromLabel: { // globalSetIntervalFromLabel
    ru: 'С', // Установка интервала
    en: ''
  },
  deviceRateSelectToLabel: {
    ru: 'По',
    en: 'By'
  },
  deviceInterfaceLabel: {
    ru: 'Интерфейс',
    en: 'Interface'
  },
  deviceInterfaceStartAddresLabel: {
    ru: 'Начальный адрес',
    en: 'Start address'
  },
  deviceInterfaceStopAddresLabel: {
    ru: 'Конечный адрес',
    en: 'End address'
  },
  deviceButtonStartSearch: {
    ru: 'Начать поиск',
    en: 'Start search'
  },
  deviceButtonStopSearch: {
    ru: 'Остановить поиск',
    en: 'Stop search'
  },
  deviceSearchFilterLabel: {
    ru: 'Параметры поиска',
    en: 'Search options'
  },
  deviceSearchLastResult: {
    ru: 'Результаты последнего поиска',
    en: 'Last search results'
  },
  deviceTableThAdd: {
    ru: 'Добавить',
    en: 'Add'
  },
  deviceStateAdded: {
    ru: 'Добавлено',
    en: 'Added'
  },
  deviceStateNoAdded: {
    ru: 'Несоответствие',
    en: 'Inconsistency'
  },
  // journal
  journalAccessTab: {
    ru: 'Доступ',
    en: 'Access'
  },
  journalAuditTab: {
    ru: 'Аудит',
    en: 'Audit'
  },
  journalNotificationTab: {
    ru: 'Оповещения',
    en: 'Notifications'
  },
  journalTableThTime: {
    ru: 'Время',
    en: 'Time'
  },
  journalTableThEvent: {
    ru: 'Событие',
    en: 'Event'
  },
  journalTableThObjAction: {
    ru: 'Объект действия',
    en: 'Action object'
  },
  journalTableThWho: {
    ru: 'Кто совершил',
    en: 'Who made'
  },
  journalErrorLoadEvents: {
    ru: 'Ошибка при получении событий',
    en: 'Error receiving events'
  },
  journalStatusConnectSucces: {
    ru: 'Соединение установлено',
    en: 'Connection established'
  },
  journalErrorLoadAccessPoint: {
    ru: 'Ошибка во время загрузки точек доступа',
    en: 'Error while loading access points'
  },
  journalErrorHandingEvents: {
    ru: 'Ошибка при обработке события',
    en: 'Error processing event'
  },
  journalErrorSearch: {
    ru: 'Ошибка поиска',
    en: 'Search error'
  },
  journalErrorLoadEvents2: {
    ru: 'Ошибка во время загрузки событий',
    en: 'Error loading events'
  },
  journalErrorSearchEvents: {
    ru: 'Ошибка во время поиска событий',
    en: 'Error while searching for events'
  },
  journalHeaderDateTime: {
    ru: 'Дата/время',
    en: 'Date / time'
  },
  journalAutoUpdateLabel: {
    ru: 'Авто обновление',
    en: 'Auto update'
  },
  journalAccessPointsLabel: {
    ru: 'Точка прохода',
    en: 'Access point'
  },
  journalFilterDateFromLabel: {
    ru: 'с',
    en: 'from'
  },
  journalFilterDateToLabel: {
    ru: 'по',
    en: 'to'
  },
  journalFormFilterEventLabel: {
    ru: 'Событие',
    en: 'Event'
  },
  journalFormFilterAccessPointLabel: {
    ru: 'Точка прохода',
    en: 'Access point'
  },
  journalFormFilterWhoLabel: {
    ru: 'Кто совершил',
    en: 'Who made'
  },
  journalFormFilterWhoDefault: {
    ru: 'все пользователи',
    en: 'all users'
  },
  journalFormFilterObjectLabel: {
    ru: 'Объект', // список с перечнем контроллеров
    en: 'Object', // list of controllers
  },
  journalFormFilterObjectDefault: {
    ru: 'все объекты',
    en: 'all objects'
  },
  journalFormFilterStaff: {
    ru: 'Персонал',
    en: 'Staff'
  },
  journalButtonShowFilter: {
    ru: 'Фильтры результатов поиска',
    en: 'Search result filters'
  },
  journalButtonApplyFilter: {
    ru: 'Начать поиск',
    en: 'Start search'
  },
  journalButtonExport: {
    ru: 'Экспорт событий',
    en: 'Export events'
  },
  // report
  reportTotalWorkTime: {
    ru: 'рабочее время', // + HH:mm
    en: 'working hours', // + HH: mm
  },
  reportExportHeader: {
    ru: 'Настройки экспорта',
    en: 'Export settings'
  },
  reportExportPeriodTitle: {
    ru: 'За период',
    en: 'For the period'
  },
  reportExportCountEvent: {
    ru: 'всего событий',
    en: 'total events'
  },
  reportSetPeriodDaily: {
    ru: 'за день',
    en: 'for day'
  },
  reportSetPeriodWeekly: {
    ru: 'за неделю',
    en: 'for week'
  },
  reportSetPeriodMonthly: {
    ru: 'за месяц',
    en: 'for month'
  },
  reportExportFilterAccessPointTitle: {
    ru: 'Фильтровать по точкам прохода',
    en: 'Filter by access points'
  },
  reportExportFilterAccessPointDefault: {
    ru: 'Все точки прохода',
    en: 'All access points'
  },
  reportExportFilterStaffTitle: {
    ru: 'Фильтровать по персоналу',
    en: 'Filter by emploee'
  },
  reportExportSortTimeValue: {
    ru: 'сортировать по времени',
    en: 'sort by time'
  },
  reportExportSortFIOValue: {
    ru: 'сортировать по ФИО',
    en: 'sort by full name'
  },
  reportErrorCreate: {
    ru: 'Ошибка во время составления отчёта',
    en: 'Report creation error'
  },
  reportDateLabel: {
    ru: 'За',
    en: 'For'
  },
  reportSelectAllEventsValue: {
    ru: 'Учитывать все события',
    en: 'Consider all events'
  },
  reportSelectPassEventsValue: {
    ru: 'Учитывать только совершённые проходы',
    en: 'Consider only real passes'
  },
  reportButtonCreate: {
    ru: 'Сформировать отчёт',
    en: 'Create report'
  },
  reportFilterNameLabel: {
    ru: 'Фильтр по имени',
    en: 'Filter by first name'
  },
  reportFilterNameLabelLong: {
    ru: 'Фильтр по фамилии и имени',
    en: 'Filter by last name and first name'
  },
  reportStartDayLabel: {
    ru: 'Начало',
    en: 'Beginning'
  },
  reportEndDayLabel: {
    ru: 'Окончание',
    en: 'End'
  },
  reportDurationWorkTime: {
    ru: 'Рабочий день',
    en: 'Working day'
  },
  reportButtonApplyFilter: {
    ru: 'Применить',
    en: 'Apply'
  },
  reportTableThPersone: {
    ru: 'ФИО',
    en: 'Full name'
  },
  reportTableThFirstPass: {
    ru: 'Приход',
    en: 'Came'
  },
  reportTableThWarnFirst: {
    ru: 'Опоздание',
    en: 'Late'
  },
  reportTableThLastPass: {
    ru: 'Уход',
    en: 'Leave'
  },
  reportTableThWarnLasr: {
    ru: 'Уход раньше',
    en: 'Earlier leave'
  },
  reportTableThTotalTime: {
    ru: 'Отработано',
    en: 'Completed'
  },
  reportTableThLossTime: {
    ru: 'Пропущено',
    en: 'Missed'
  },
  reportStageStatusStaffLoad: {
    ru: 'Загрузка персонала',
    en: 'Staff loading'
  },
  reportStatusWarningNoStaff: {
    ru: 'Нет сотрудников соответствующих критериям отбора!',
    en: 'There is no emploee meeting the selection criteria!'
  },
  reportStageStatusProcessingEvents: {
    ru: 'Обработка журнала событий',
    en: 'Event log prosessing'
  },
  reportStageCalc: {
    ru: 'Расчёт нарушений',
    en: 'Violations calculation'
  },
  reportErrorShaping: {
    ru: 'Ошибка во время формирования отчёта', // + error message
    en: 'An error occurred while generating the report', // + error message
  },
  reportConfigSelectLabel: {
    ru: 'Выберите конфигурацию отчёта',
    en: 'Select a report configuration'
  },
  reportSelectLabel: {
    ru: 'Выберите отчёт',
    en: 'Select report'
  },
  reportCountOnPage: {
    ru: 'Сотрудников на странице',
    en: 'Emploees per page'
  },
  reportButtonShaping: {
    ru: 'Сформировать',
    en: 'Form'
  },
  reportConfirmDelete: {
    ru: 'Отчет ##### будет удалён. Продолжить?',
    en: 'Report ##### will be deleted. Continue?'
  },
  reportNameLabel: {
    ru: 'Имя',
    en: 'Name'
  },
  reportPeriodLabel: {
    ru: 'Период',
    en: 'Period'
  },
  reportDayStartLabel: {
    ru: 'Начало рабочего дня',
    en: 'Start of the working day'
  },
  reportDayEndLabel: {
    ru: 'Окончание рабочего дня',
    en: 'End of the working day'
  },
  reportDurationDay: {
    ru: 'Длительность рабочего дня',
    en: 'Duration of the working day'
  },
  reportSetEnterExit: {
    ru: 'Определение входа/выхода',
    en: 'Define entry / exit'
  },
  reportOuterSide: {
    ru: 'Внешние зоны',
    en: 'Outside zones'
  },
  reportInnerSide: {
    ru: 'Внутренние зоны',
    en: 'Inside zones'
  },
  reportFilterStaff: {
    ru: 'Фильтровать по персоналу',
    en: 'Filter by emploee'
  },
  reportButtonTo: {
    ru: 'Перейти к формированию отчёта',
    en: 'Go to report generation'
  },
  // staff
  staffSelectDefault: {
    ru: 'Весь персонал',
    en: 'All staff'
  },
  // schedule
  scheduleConfirmDelete: {
    ru: 'Вы действительно хотите удалить расписание "#####"?',
    en: 'Are you sure you want to delete the "#####" schedule?'
  },
  scheduleDayWork: {
    ru: 'рабочий',
    en: 'working day'
  },
  scheduleDayShort: {
    ru: 'сокращённый',
    en: 'half-time working day'
  },
  scheduleWeekend: {
    ru: 'выходной',
    en: 'weekend'
  },
  scheduleSpecial: {
    ru: 'специальный', // пользователь сам придумывает себе тип дня
    en: 'special', // the user chooses the day type
  },
  scheduleUserTypeDay: {
    ru: 'самоопределенный', // тип дня загружен из сторонней системы
    en: 'self-defined', // day type loaded from a third-party system
  },
  scheduleSetTypeDay: {
    ru: 'Установка рабочих/выходных дней',
    en: 'Setting working days / days off'
  },
  scheduleTemplate: {
    ru: 'шаблон', // + имя шаблона
    en: 'template', // + template name
  },
  scheduleCleanTemplate: {
    ru: 'сброс',
    en: 'reset'
  },
  scheduleSelectButton: {
    ru: 'Выделить',
    en: 'Select'
  },
  schedulePresetTemplate1_3: {
    ru: '1/3',
    en: '1/3'
  },
  schedulePresetTemplate2_2: {
    ru: '2/2',
    en: '2/2'
  },
  schedulePresetTemplate5_2: {
    ru: '5/2',
    en: '5/2'
  },
  schedulePresetTemplate5_2s: {
    ru: '5/2 + сокращённая пятница',
    en: '5/2 + shortened Friday'
  },
  scheduleCreateSuccess: {
    ru: 'Расписание "#####" успешно сохранено',
    en: 'Schedule "#####" saved successfully'
  },
  scheduleSaveError: {
    ru: 'Не удалось сохранить расписание', // +
    en: 'Failed to save schedule', // +: errore message
  },
  scheduleIntervalInvalidFeedBack: {
    ru: 'Интервал задан не верно',
    en: 'The interval is set incorrectly'
  },
  scheduleNameInvalidFeedBack: {
    ru: 'Вы не заполнили имя расписания',
    en: 'You did not fill in the name of the schedule'
  },
  scheduleButtonSave: {
    ru: 'Сохранить расписание', // + schedule name
    en: 'Save schedule', // + schedule name
  },
  scheduleCreateButton: {
    ru: 'Создать расписание',
    en: 'Create schedule'
  },
  scheduleNameLabel: {
    ru: 'Имя',
    en: 'Name'
  },
  scheduleButtonDefaultValue: {
    ru: 'сбросить по умолчанию',
    en: 'reset to default'
  },
  scheduleAddInterval: {
    ru: 'Добавить интервал',
    en: 'Add interval'
  },
  scheduleExtProps: {
    ru: 'Дополнительные параметры',
    en: 'Additional parameters'
  },
  scheduleAccessFullTime: {
    ru: 'Доступ в полный рабочий день',
    en: 'Full time access'
  },
  scheduleAccessShortTime: {
    ru: 'Доступ в сокращённый рабочий день',
    en: 'Half-time working day access'
  },
  scheduleAccessWeekend: {
    ru: 'Доступ в выходной день',
    en: 'Weekends access'
  },
  scheduleAccessSpecialDay: {
    ru: 'Доступ в специальный день',
    en: 'Special day access'
  },

  securityAccessPoint: {
    ru: 'Точка прохода',
    en: 'Access point'
  },
  securityMoveAtoB: {
    ru: 'Движение из А в В',
    en: 'Movement from A to B'
  },
  securityMoveBtoA: {
    ru: 'Движение из В в А',
    en: 'Movement from B to A'
  },
  securityExtField: {
    ru: 'Дополнительные поля',
    en: 'Additional fields'
  },
  securityNoAccessPoint: {
    ru: 'Не выбрана точка прохода',
    en: 'No access point selected'
  },
  securityNoAccessPointShort: {
    ru: 'не выбрана',
    en: 'not selected'
  },
  securityStaffNoPhoto: {
    ru: 'Фото не загружено в систему',
    en: 'The photo is not uploaded to the system'
  },
  securityStartSuccess: {
    ru: 'Система успешно запущена',
    en: 'The system has started successfully'
  },
  securityPassToday: {
    ru: 'Проходы за сегодня',
    en: 'Passages for today'
  },
  securityButtonPassSuccess: {
    ru: 'Пропустить',
    en: 'Skip'
  },
  securityNoEvent: {
    ru: 'Ожидаем событие',
    en: 'Waiting for an event'
  },
  securityMoveFromA: {
    ru: ' из А',
    en: 'from A'
  },
  securityMoveFromB: {
    ru: 'из Б ',
    en: 'from B'
  },
  securityAccessPointState: {
    ru: 'Дежурный',
    en: 'Standby'
  },
  // bio
  bioSelectControllerLabel: {
    ru: 'выберите контроллер',
    en: 'select a controller'
  },
  bioControllerError: {
    ru: 'Возможно контроллер ##### был удален, выберите другой',
    en: 'Perhaps the controller ##### has been deleted, please select another'
  },
  bioErrorNotFoundReader: {
    ru: 'Не найден считыватель для', // +
    en: 'No reader found for', // +: errore message
  },
  bioErrorReader: {
    ru: 'Проблема со считывателем для',
    en: 'Problem with reader for'
  },
  bioUpdateReaderLabel: {
    ru: 'Обновление биометрических считывателей',
    en: 'Updating biometric readers'
  },
  bioUpdateReaderState: {
    ru: 'Идёт обновление баз данных сотрудников на биометрических считывателях, пожалуйста, подождите.',
    en: 'The database of employees on biometric readers is updated, please wait.'
  },
  bioReaderBusy: {
    ru: 'Считыватель ##### используется. Пожалуйста, подождите.',
    en: 'Reader ##### is in use. Please wait.'
  },
  bioErrorDataUpdateHerader: {
    ru: 'Биометрические базы данных обновлены с ошибкой!',
    en: 'Biometric databases were updated with an error!'
  },
  bioErrorDataUpdateMessage: {
    ru: 'Базы данных сотрудников на биометрических считывателях были обновлены с ошибками:',
    en: 'Databases of emploees on biometric readers were updated with errors:'
  },
  bioSuccessDataUpdateHerader: {
    ru: 'Биометрические базы данных обновлены!',
    en: 'Biometric databases have been updated!'
  },
  bioSuccessDataUpdateMessage: {
    ru: 'Успешно обновлены базы данных сотрудников на биометрических считывателях.',
    en: 'Databases of emploees on biometric readers have been successfully updated.'
  },
  bioReaderLabel: {
    ru: 'Считыватель',
    en: 'Reader'
  },
  bioStaffDataUpdate: {
    ru: 'Обновление баз данных сотрудников на биометрических считывателях',
    en: 'Updating emploees databases on biometric readers'
  },
  bioStaffDataUpdateButton: {
    ru: 'Обновить',
    en: 'Update'
  },
  bioStaffDataUpdateFinish: {
    ru: 'Ок',
    en: 'Ok'
  },
  bioErrorStaffDataUpdate: {
    ru: 'Ошибка ##### при попытке начать обновление',
    en: 'Error ##### when trying to start update'
  },
  bioSubDeviceUpdateDialog: {
    ru: 'Обновление может занять несколько минут, в это время все считыватели биометрии не будут работать. Вы уверены что хотите продолжить?',
    en: 'The update may take several minutes, this time all biometrics readers will not work. Are you sure you want to continue? '
  },
  bioErrorDialogUpdateSubdevice: {
    ru: 'Обновление завершено с ошибками:',
    en: 'Update completed with errors:'
  },
  bioSuccessUpdateSubdevice: {
    ru: 'Обновление успешно завершено!',
    en: 'Update completed successfully!'
  },
  bioStateUpdateTitle: {
    ru: 'Состояние обновления считывателей',
    en: 'Readers update status'
  },
  bioReaderError: {
    ru: 'Считыватель', // + reader + error message
    en: 'Reader', // + reader + error message
  },
  bioDeleteConfirmDialog: {
    ru: 'Удалить биометрию?',
    en: 'Do you want to elete biometrics?'
  },

  ttExportDeleteDialog: {
    ru: 'Вы действительно хотите удалить настройку "#####"?',
    en: 'Are you sure you want to delete the "#####" setting?'
  },
  ttExportApiLinkLabel: {
    ru: 'Ссылка API',
    en: 'API Link'
  },
  ttExportNameConfigLabel: {
    ru: 'Имя',
    en: 'Name'
  },
  ttExportTitleSetEnterExit: {
    ru: 'Определение входа/выхода',
    en: 'Define entry / exit'
  },
  ttExportOutterTerra: {
    ru: 'Внешние зоны',
    en: 'Outside zones'
  },
  ttExportInnerTerra: {
    ru: 'Внутренние зоны',
    en: 'Inside zones'
  },
  ttExportTitleStaffFilter: {
    ru: 'Фильтровать по персоналу',
    en: 'Filter by emploees'
  },

  // directory
  directorySelectDirectoryFile: {
    ru: 'Выбрать файл словаря',
    en: 'Select dictionary file'
  },
  directoryUploadFromFile: {
    ru: 'Загрузить из файла',
    en: 'Load from file'
  },
  directoryValueLabel: {
    ru: 'Значения',
    en: 'Values'
  },
  directoryTooltipInput: {
    ru: 'Введите значения: каждое значение с новой строки',
    en: 'Enter values: each value on a new line'
  },
  directoryInvalidFeedbackInput: {
    ru: 'Значения могут быть только числовыми',
    en: 'Values ​​can be numeric only '
  },
  directoryTitleCreateNew: {
    ru: 'Создать новый справочник',
    en: 'Create a new directory'
  },
  directoryNameLabel: {
    ru: 'Название',
    en: 'Title'
  },
  directoryNamePlaceholder: {
    ru: 'Введите название',
    en: 'Enter name'
  },
  directoryNameInvalidFeedBack: {
    ru: 'Должно быть указано уникальное имя',
    en: 'A unique name must be specified'
  },
  directoryTypeLabel: {
    ru: 'Тип значений',
    en: 'Value type'
  },
  directoryTypeStringValue: {
    ru: 'Строка',
    en: 'Line'
  },
  directoryTypeNumberValue: {
    ru: 'Целое число',
    en: 'Integer'
  },
  directoryFileCodeLabel: {
    ru: 'Кодировка файла',
    en: 'File encoding'
  },

  // ...
  failureHeader: {
    ru: 'Отказы оборудования',
    en: 'Device failures'
  },
  failureDeviceLabel: {
    ru: 'Устройство',
    en: 'Device'
  },
  failureDeviceStatus: {
    ru: 'Статус',
    en: 'Status'
  },
  shareVpnConnectToClusterSucces: {
    ru: 'Контроллер успешно подключён к кластеру',
    en: 'The controller is successfully connected to the cluster'
  },
  shareVpnErrorStatusConnectToCluster: {
    ru: 'Ошибка при запросе статуса подключения к кластеру', // +
    en: 'Error while requesting the status of connection to the cluster', // +: errore message
  },
  shareVpnErrorConnectToCluster: {
    ru: 'Ошибка при подключении к кластеру',
    en: 'Connecting to cluster errore'
  },
  shareVpnAlertDialog: {
    ru: 'Контроллер уже находится в кластере! Вы уверены что хотите продолжить?',
    en: 'The controller is already in the cluster! Are you sure you want to continue? '
  },
  shareVpnButtonToCluster: {
    ru: 'Подключиться к кластеру',
    en: 'Connect to cluster'
  },
  statusErrorConfigFile: {
    ru: 'Неверный формат файла конфигурации', // + ...
    en: 'File format configuration error' // + error message
  },
  statusErrorLoadPage: {
    ru: 'Ошибка при загрузке страницы :(', // + ...
    en: 'Page loading error :(' // + error message
  },
  statusErrorLoadDataUser: {
    ru: 'Ошибка при загрузке данных пользователей', // + ...
    en: 'Users data loading error' // + error message
  },
  statusErrorSaveChange: {
    ru: 'Не удалось сохранить изменения', // + ...
    en: 'Failed to save changes' // + error message
  },
  statusErrorSaveData: {
    ru: 'Ошибка при сохранении данных', // + ...
    en: 'Saving data error' // + error message
  },
  statusErrorGetStatusSync: {
    ru: 'Ошибка при получения статуса синхронизации',
    en: 'Getting synchronization status error'
  },
  statusErrorStartSync: {
    ru: 'Ошибка при запуске синхронизации',
    en: 'Starting synchronization error'
  },
  statusErrorStopSync: {
    ru: 'Ошибка при остановке синхронизации',
    en: 'Stopping synchronization error'
  },
  statusErrorDeleteControler: {
    ru: 'Ошибка при удалении контроллера',
    en: 'Error while dleting controller'
  },
  statusErrorEdit: {
    ru: 'Ошибка редактирования',
    en: 'Editing error'
  },
  statusErrorEditField: {
    ru: 'Ошибка редактирования поля',
    en: 'Editing field error'
  },
  // ---
  globalButtonClose: {
    ru: 'Закрыть',
    en: 'Close'
  },
  globalButtonCancel: {
    ru: 'Отмена',
    en: 'Cancel'
  },
  globalButtonSkipAll: {
    ru: 'Пропустить всё',
    en: 'Skip all'
  },
  globalButtonCleanAll: {
    ru: 'Очистить всё',
    en: 'Clear all'
  },
  globalButtonRollDown: {
    ru: 'Развернуть',
    en: 'Expand'
  },
  globalButtonUnblock: {
    ru: 'Разблокировать',
    en: 'Unblock'
  },
  globalButtonBlock: {
    ru: 'Заблокировать',
    en: 'Block'
  },
  globalUploadFileSuccess: {
    ru: 'Файл загружен',
    en: 'File uploaded'
  },
  globalUploadFileLabel: {
    ru: 'Выбрать файл импорта',
    en: 'Select import file'
  },
  globalUploadNoFile: {
    ru: 'Файл импорта не выбран',
    en: 'Import file not selected'
  },
  globalErrorUploadFile: {
    ru: 'Ошибка при загрузке файла импорта',
    en: 'Loading import file error'
  },
  globalDeletedValue: {
    ru: 'Ранее удалённая',
    en: 'Previously deleted'
  },
  globalConfirmDelete: {
    ru: 'Точно удалить?',
    en: 'Do you really want to delete?'
  },
  globalConfirmDeleteDevice: {
    ru: 'Удалить устройство?',
    en: 'Do you really want to delete device?'
  },
  // --
  inputNameLabel: {
    ru: 'Имя',
    en: 'Name'
  },
  inputTypeLabel: {
    ru: 'Тип',
    en: 'Type'
  },
  inputEditLabel: {
    ru: 'Редактирование',
    en: 'Editing'
  },
  inputRequiredPlaceholder: {
    ru: 'Обязательно для заполнения',
    en: 'Required to fill in'
  },
  inputNotRequiredPlaceholder: {
    ru: 'Не Обязательно для заполнения',
    en: 'Optional'
  },
  inputRequiredEmptyFeedback: {
    ru: 'не заполнено обязательное поле',
    en: 'required field is not filled'
  },
  inputNumberInvalidFeedback: {
    ru: 'Введите целое число',
    en: 'Enter an integer'
  },
  // --
  codeUTF8: {
    ru: 'кодировка UTF-8',
    en: 'UTF-8 encoding'
  },
  codeCP1251: {
    ru: 'кодировка CP1251',
    en: 'CP1251 encoding'
  },
  statusSuccessSave: {
    ru: 'Изменения успешно сохранены',
    en: 'Changes have been successfully saved'
  },
  // ...
  stateOptionsNormal: {
    ru: 'Поставить на дежурство',
    en: 'Activate normal mode'
  },
  stateOptionsGuarded: {
    ru: 'Поставить на охрану',
    en: 'Activate guarded mode'
  },
  stateOptionsBlocked: {
    ru: 'Заблокировать',
    en: 'Block'
  },
  stateOptionsBlockedSideA: {
    ru: 'Заблокировать сторону А',
    en: 'Block A side'
  },
  stateOptionsBlockedSideB: {
    ru: 'Заблокировать сторону B',
    en: 'Block B side'
  },
  stateOptionsUnblocked: {
    ru: 'Разблокировать',
    en: 'Unblock'
  },
  stateNormal: {
    ru: 'На дежурстве',
    en: 'In normal mode'
  },
  stateGuarded: {
    ru: 'На охране',
    en: 'On guard'
  },
  stateBlocked: {
    ru: 'Заблокировано',
    en: 'Blocked'
  },
  stateBlockedSideA: {
    ru: 'Заблокирована сторона A',
    en: 'Side A is blocked'
  },
  stateBlockedSideB: {
    ru: 'Заблокирована сторона B',
    en: 'Side B is blocked'
  },
  stateUnblocked: {
    ru: 'Разблокирована',
    en: 'Unlocked'
  },
  statusErrorLoadImage: {
    ru: 'Ошибка  считывании изображения',
    en: 'Reading image error'
  },
  statusProccesShowImage: {
    ru: 'Ошибка отрисовки изображения',
    en: 'Showing image error'
  },
  // Access controll Plan
  accessControlplanDialogDeleteConfirm: {
    ru: 'При удалении графплана удалятся все маркеры. Продолжить?',
    en: 'When deleting the graphplan, all markers will be deleted. Do you want to continue?'
  },
  accessControlplanSelectImageLabel: {
    ru: 'Выберите изображение',
    en: 'Select an image'
  },
  accessControlplanDeleteLabel: {
    ru: 'Удалить план',
    en: 'Delete plan'
  },
  accessControlplanDeleteMark: {
    ru: 'Удалить маркер',
    en: 'Deete marker'
  },
  accessControlplanNoImage: {
    ru: 'Изображение не загружено :(',
    en: 'Image is not loaded :('
  },
  accssControllInBuilding: {
    ru: 'В здании',
    en: 'In the building'
  },
  accssControllOnFloor: {
    ru: 'на этаже',
    en: 'on the floor'
  },
  accssControllInNoBuilding: {
    ru: 'Вне здания',
    en: 'Outside the building'
  },
  accssControllOnNoFloor: {
    ru: 'Без этажа',
    en: 'No floor'
  },
  accssControllNoAccesPoint: {
    ru: 'Отсутствуют точки прохода',
    en: 'No access points'
  },
  //
  accessPointDeleted: {
    ru: 'Точка прохода удалена!',
    en: 'Access point deleted!'
  },
  //
  apAutoErrorCreateNew: {
    ru: 'Ошибка при создании новой автоматизации',
    en: 'Error while creating new automation'
  },
  apAutoErrorSave: {
    ru: 'Ошибка при сохранении', // + имя + error message
    en: 'Error while saving' // + name + error message
  },
  apAutoErrorDelete: {
    ru: 'Ошибка при удалении', // + имя + error message
    en: 'Error while deleting' // + name + error message
  },
  apAutoSensorLabel: {
    ru: 'Датчик',
    en: 'Sensor'
  },
  apAutoChooseControllerLabel: {
    ru: 'Выберите контроллер',
    en: 'Coose a controller'
  },
  apAutoChooseSensorLabel: {
    ru: 'Выберите датчик',
    en: 'Coose a sensor'
  },
  apAutoTypeSensorLabel: {
    ru: 'Тип датчика',
    en: 'Sensor type'
  },
  apAutoTypeSensorNcValue: {
    ru: 'Нормально замкнутый',
    en: 'Normally closed'
  },
  apAutoTypeSensorNoValue: {
    ru: 'Нормально разомкнутый',
    en: 'Normally open'
  },
  apAutoControlLineLabel: {
    ru: 'Контроль линии',
    en: 'Line control'
  },
  apAutoControlLineOnValue: {
    ru: 'Включен',
    en: 'On'
  },
  apAutoControlLineOffValue: {
    ru: 'Выключен',
    en: 'Off'
  },
  apAutoActivationCodeLabel: {
    ru: 'Код активации',
    en: 'Activation code'
  },
  apAutoActivationCodeInvalidFeedback: {
    ru: 'Введите целое число от 10 до 99 либо пустую строку',
    en: 'Enter an integer from 10 to 99 or an empty line'
  },
  apAutoWorkModeLabel: {
    ru: 'Сменить режим работы на',
    en: 'Change operating mode to'
  },
  apAutoReturnOriginalMode: {
    ru: 'Возвращать в исходный режим',
    en: 'Return to original mode'
  },
  apAutoReturnSensorValue: {
    ru: 'По датчику',
    en: 'By sensor'
  },
  apAutoReturnTimeValue: {
    ru: 'По таймеру',
    en: 'By timer'
  },
  apAutoReturnNo: {
    ru: 'Нет',
    en: 'No'
  },
  apAutoAccessPoint: {
    ru: 'Точки прохода',
    en: 'Access points'
  },
  apAutoReturnTimerLabel: {
    ru: 'Таймаут возврата в исходный режим, сек.',
    en: 'Timeout for returning to initial mode, sec.'
  },
  apAutoReturnInvalidFeedback: {
    ru: 'Введите целое число не меньше 5',
    en: 'Please enter an integer not less than 5'
  },
  // ---
  apAuthUserDialogDeleteConfirm: {
    ru: 'Вы действительно хотите удалить профиль',
    en: 'Do you really want to delete the profile'
  },
  apAuthUserErrorCreateNew: {
    ru: 'Не удалось создать нового пользователя',
    en: 'Failed to create new user'
  },
  apAuthUserErrorDelete: {
    ru: 'Не удалось удалить пользователя',
    en: 'Failed to delete user'
  },
  apAuthUserErrorDeleteData: {
    ru: 'Не удалось сохранить данные пользователя',
    en: 'Failed to save user data'
  },
  apAuthUserNameLabel: {
    ru: 'Имя пользователя',
    en: 'Username'
  },
  apAuthUserNamePlaceholder: {
    ru: 'Введите имя пользователя',
    en: 'Enter username'
  },
  apAuthUserNameInvalidFeedback1: {
    ru: 'должно быть уникальным',
    en: 'must be unique'
  },
  apAuthUserNameInvalidFeedback2: {
    ru: 'допустимы только латинские буквы и цифры',
    en: 'only Latin letters and numbers are allowed'
  },
  apAuthUserPasswordLabel: {
    ru: 'Пароль',
    en: 'Password'
  },
  apAuthUserPasswordPlaceholder: {
    ru: 'Введите пароль',
    en: 'Enter password'
  },
  apAuthUserPasswordInvalidFeedback1: {
    ru: 'длина не менее 8 символов',
    en: 'at least 8 characters long'
  },
  apAuthUserPasswordInvalidFeedback2: {
    ru: 'допустимы только латинские буквы и цифры',
    en: 'only Latin letters and numbers are allowed'
  },
  apAuthUserPasswordConfirmLabel: {
    ru: 'Подтверждение пароля',
    en: 'Password confirmation'
  },
  apAuthUserPasswordConfirmPlaceholder: {
    ru: 'Подтвердите пароль',
    en: 'Confirm password'
  },
  apAuthUserPasswordConfirmInvalidFeedback: {
    ru: 'подтверждение должно совпадать с паролем',
    en: 'confirmation must match the password'
  },
  apAuthRoleLabel: {
    ru: 'Права',
    en: 'Rights'
  },
  apAuthRoleAdminValue: {
    ru: 'Администратор',
    en: 'Administrator'
  },
  apAuthRoleManagerValue: {
    ru: 'Менеджер',
    en: 'Manager'
  },
  apAuthRoleOperatorValue: {
    ru: 'Оператор',
    en: 'Operator'
  },
  apAuthRoleInstallerValue: {
    ru: 'Инсталлятор',
    en: 'Installer'
  },
  apAuthLongSessionLabel: {
    ru: 'Время сессии',
    en: 'Session time'
  },
  apAuthLongSessionInvalidFeedback: {
    ru: 'допустимо не меньше 5 минут',
    en: 'at least 5 minutes is allowed'
  },
  apAuthUnknown: {
    ru: 'Неизвестный сотрудник',
    en: 'Unknown emploee'
  },
  apAuthNewUser: {
    ru: 'Новый пользователь',
    en: 'New user'
  },
  //
  controllerSearchErrorLoadControllerList: {
    ru: 'Ошибка при загрузке списка контроллеров', // +...
    en: 'Loading the list of controllers error' // + error message
  },
  controllerSearchErrorStart: {
    ru: 'Ошибка при старте поиска', // +...
    en: 'Starting search error' // + error message
  },
  controllerSearchErrorStop: {
    ru: 'Ошибка при остановки поиска', // +...
    en: 'Stopping search error' // + error message
  },
  controllerSearchErrorVpnKey: {
    ru: 'Ошибка при получение ключа VPN', // +...
    en: 'VPN key receiving error' // + error message
  },
  controllerSearchErrorLinkController: {
    ru: 'Не удалось связаться с контроллером', // + адрес + error message
    en: 'Failed to contact the controller' // + address + error messag
  },
  controllerSearchHeader: {
    ru: 'Добавление контроллеров',
    en: 'Adding controllers'
  },
  controllerSearchAdressLabel: {
    ru: 'Указать адрес вручную:',
    en: 'Specify address manually:'
  },
  controllerSearchThAddress: {
    ru: 'Адрес',
    en: 'Address'
  },
  controllerSearchThSerial: {
    ru: 'Серийный номер',
    en: 'Serial number'
  },
  controllerSearchThName: {
    ru: 'Имя',
    en: 'Name'
  },
  controllerSearchThModel: {
    ru: 'Модель',
    en: 'Model'
  },
  controllerSearchAddedSuccess: {
    ru: 'Добавлен в сеть',
    en: 'Added to the network'
  },
  controllerSearchAdd: {
    ru: 'Добавить в сеть',
    en: 'Add to network'
  },
  controllerSearchStartSearch: {
    ru: 'Начать поиск',
    en: 'Start search'
  },
  controllerSearchStopSearch: {
    ru: 'Остановить поиск',
    en: 'Stop search'
  },
  //
  cardImportNewImport: {
    ru: 'новая карта', // + номер карты
    en: 'new card' // + card number
  },
  cardImportNewSuccess: {
    ru: 'Импортировано',
    en: 'Imported'
  },
  cardImportReplaceSuccess: {
    ru: 'Импортировано с заменой',
    en: 'Imported with replacement'
  },
  cardImportExeption: {
    ru: 'строка ##### пропущена',
    en: 'line ##### skipped'
  },
  cardImportWithoutCode: {
    ru: 'Отсутствует код',
    en: 'Missing code'
  },
  cardImportCodeDec: {
    ru: 'Код десятеричный',
    en: 'Code decimal'
  },
  cardImportCodeHex: {
    ru: 'Код шестнадцатеричный',
    en: 'Hexadecimal code'
  },
  cardImportCodePerco: {
    ru: 'Код Perco',
    en: 'Perco code'
  },
  cardImportPanelTitle: {
    ru: 'Импортировать',
    en: 'Import'
  },
  cardImportSkipTitle: {
    ru: 'Пропустить заголовок',
    en: 'Skip title'
  },
  cardImportReplaceLabel: {
    ru: 'Заменять существующие',
    en: 'Replace existing'
  },
  cardImportExeptStopLabel: {
    ru: 'Останавливаться на исключениях',
    en: 'Stop at exceptions'
  },
  cardImportButtonAnalysData: {
    ru: 'Проанализировать данные',
    en: 'Analyze data'
  },
  cardImportLogHeader: {
    ru: 'Журнал импорта',
    en: 'Import log'
  },
  cardImportExportError: {
    ru: 'Экспорт ошибок',
    en: 'Export errors'
  },
  cardImportActionExistTrue: {
    ru: 'Заменить',
    en: 'Replace'
  },
  cardImportActionExistFalse: {
    ru: 'Добавить',
    en: 'Add'
  },
  cardImportDefaultValueTitle: {
    ru: 'Параметры по-умолчанию (если значение не указано либо неверно)',
    en: 'Default parameters (if the value is not specified or is incorrect)'
  },
  cardImportAccordanceParamsTitle: {
    ru: 'Соответствие параметров',
    en: 'Parameter matching'
  },
  cardImportLogRow: {
    ru: 'строка',
    en: 'string'
  },
  cardImportLogAddWithReplace: {
    ru: 'добавлена карта ##### с заменой',
    en: 'added  card ##### with replacement'
  },
  cardImportLogNew: {
    ru: 'создана новая карта',
    en: 'a new card has been created'
  },
  cardImportFixCode: {
    ru: 'Исправлено отсутствие кода',
    en: 'Fixed missing code'
  },
  // bio
  bioNameLabel: {
    ru: 'Имя',
    en: 'Name'
  },
  bioDialogReadyHeader: {
    ru: 'Считывание биометрии',
    en: 'Reading biometrics'
  },
  bioDialogReadyBody: {
    ru: 'Один или несколько считывателей ожидают считывание биометрии.',
    en: 'One or more readers are waiting to read biometrics.'
  },
  // ---
  directoryDialogDeleteConfirm: {
    ru: 'Вы действительно хотите удалить справочник "#####"?',
    en: 'Do you really want to delete the directory "#####"?'
  },
  directoryErrorLoad: {
    ru: 'Не удалось загрузить справочники', // + ..
    en: 'Failed to load directories' // + error message
  },
  directoryErrorCreate: {
    ru: 'Не удалось создать справочник', // + ..
    en: 'Failed to create directory' // + error message
  },
  directoryErrorSave: {
    ru: 'Не удалось сохранить справочник', // + ...
    en: 'Failed to save the directory' // + error message
  },
  directorySearchPlaceholder: {
    ru: 'Поиск справочников',
    en: 'Search for reference books'
  },
  // ---
  notificationDialogDeleteConfirm: {
    ru: 'Вы действительно хотите удалить оповещение?',
    en: 'Do you really want to delete the alert?'
  },
  notificationErrorSave: {
    ru: 'Ошибка при сохранении оповещения', // + ...
    en: 'Saving notification error' // + error message
  },
  notificationErrorCreate: {
    ru: 'Не удалось создать новое оповещение',
    en: 'Failed to create new alert'
  },
  notificationErrorDelete: {
    ru: 'Не удалось удалить оповещение',
    en: 'Failed to delete alert'
  },
  notificationSelectConrollerDefault: {
    ru: 'Выберите контроллер',
    en: 'Select a controller'
  },
  notificationSelectReaderDefault: {
    ru: 'Выберите датчик',
    en: 'Select a sensor'
  },
  notificationInputErrorCodeLabel: {
    ru: 'Код ошибки',
    en: 'Error code'
  },
  notificationInputErrorCodePlaceholder: {
    ru: 'Код ошибки',
    en: 'Error code'
  },
  notificationInputErrorCodeInvalidFeedback: {
    ru: 'Код ошибки должен быть числом в пределах от 4001 до 4999',
    en: 'The error code must be a number in the range from 4001 to 4999'
  },
  notificationExtConnditionsLabel: {
    ru: 'Дополнительное условие сработки',
    en: 'Additional trigger condition'
  },
  notificationExtConnditionsFalse: {
    ru: 'Нет',
    en: 'No'
  },
  notificationExtConnditionsTrue: {
    ru: 'Точка прохода на охране',
    en: 'Access point on guard'
  },
  notificationSecureAccesPointLabel: {
    ru: 'Точка прохода на охране',
    en: 'Access point on guard'
  },
  notificationChangeStateLabel: {
    ru: 'Переход в состояние',
    en: 'Transition to state'
  },
  notificationStateWarningValue: {
    ru: 'Предупреждение',
    en: 'Warning'
  },
  notificationStateAlertValue: {
    ru: 'Тревога',
    en: 'Alarm'
  },
  notificationDescriptionStateLabel: {
    ru: 'Описание состояния',
    en: 'State description'
  },
  notificationDescriptionStatePlaceholder: {
    ru: 'Описание состояния',
    en: 'State description'
  },
  notificationDescriptionStateInvalidFeedback: {
    ru: 'Необходимо указать описание события',
    en: 'You must specify a description of the event'
  },
  notificationTypeHardware: {
    ru: 'Устройство на контроллере',
    en: 'Device is on controller'
  },
  notificationTypeNetwork: {
    ru: 'Сетевая служба',
    en: 'Network Service'
  },
  notificationTypeService: {
    ru: 'Сервис СКУД',
    en: 'ACS service'
  },
  notificationTypeSecurity: {
    ru: 'Точка прохода на контроллере',
    en: 'Access point on the controller'
  },
  notificationTypeDefault: {
    ru: 'Контроллер',
    en: 'Controller'
  },
  // ---
  networkIpAdressPlaceholder: {
    ru: 'формат 255.255.255.255',
    en: 'format 255.255.255.255'
  },
  networkIpAdressInvalidFeedback: {
    ru: 'Не соответствует формату 255.255.255.255',
    en: 'Does not match format 255.255.255.255'
  },
  //
  scheduleNotExist: {
    ru: 'Нет расписаний',
    en: 'No schedules'
  },
  r3notExistInConfig: {
    ru: 'Отсутствует в конфигурации',
    en: 'Missing in configuration'
  },
  r3AutoPointToSide: {
    ru: 'Распределение точек по зонам',
    en: 'Distribution of points by zones'
  },
  r3AutoSideToPount: {
    ru: 'Распределение зон по точкам',
    en: 'Distribution of zones by points'
  },
  // ---
  staffpropsDialogDeleteConfirm: {
    ru: 'Вы действительно хотите удалить поле "#####"?',
    en: 'Are you sure you want to delete the "#####" field?'
  },
  staffpropsLeavWarning: {
    ru: 'Процесс установки конфигурации ещё не закончен, вы уверены, что хотите уйти?',
    en: 'The process of installing the configuration is not finished yet, are you sure you want to leave?'
  },
  staffpropsAliasLabel: {
    ru: 'Имя для отображения',
    en: 'Name to display'
  },
  staffpropsAliasRestApiLabel: {
    ru: 'Имя для REST API',
    en: 'Name for REST API'
  },
  staffpropsCheckRequiredLabel: {
    ru: 'Обязательное поле',
    en: 'Required field'
  },
  staffpropsCheckSearchLabel: {
    ru: 'Показывать в результатах поиска',
    en: 'Show in search results'
  },
  staffpropsStatusSaveSuccess: {
    ru: 'Конфигурация успешно сохранена',
    en: 'Configuration saved successfully'
  },
  staffpropsErrorApplyConfig: {
    ru: 'Не удалось применить конфигурацию',
    en: 'Failed to apply configuration'
  },
  staffpropsTooltipAddField: {
    ru: 'Нажмите на плюс для создания нового поля',
    en: 'Click on plus symbol to create a new field'
  },
  staffpropsButtonApply: {
    ru: 'Применить конфигурацию',
    en: 'Apply configuration'
  },
  staffExportPhotoLabel: {
    ru: 'Экспортировать фотографии',
    en: 'Export photos'
  },
  staffExportPhotoNameValue1: {
    ru: 'Имя фотографий: Ф_И_О',
    en: 'Name of photos FULL NAME in formate: SN_N_P'
  },
  staffExportPhotoNameValue2: {
    ru: 'Имя фотографий: Ф_И_О_uuid',
    en: 'Name of photos: SN_N_P_uuid'
  },
  staffExportPrefixPhotoNameValue: {
    ru: 'Префикс к имени фото:',
    en: 'Prefix to photo name:'
  },
  staffExportWithoutPrefix: {
    ru: '(без префикса)',
    en: '(no prefix)'
  },
  staffExportCheckWriteTitleLabel: {
    ru: 'Записывать заголовок',
    en: 'Write title'
  },
  staffExportTotalCount: {
    ru: 'Всего человек',
    en: 'Total person'
  },
  // ---
  vpnQueueSync: {
    ru: '№##### в очереди на синхронизацию',
    en: '# ##### in the queue for synchronization'
  },
  vpnStatusErrorSync: {
    ru: 'Ошибка синхронизации', // +
    en: 'Synchronization error' //
  },
  vpnStatusSuccessSync: {
    ru: 'Синхронизация успешно завершена с',
    en: 'Synchronization completed successfully with'
  },
  vpnProgressStatus: {
    ru: '#####% синхронизировано: стадия @@@@@',
    en: '#####% synchronized: stage @@@@@'
  },
  vpnDialogConfirmSync: {
    ru: 'Все данные на контроллере ##### будут перезаписаны. Вы уверены, что хотите продолжить?',
    en: 'All data on the controller ##### will be overwritten. Are you sure you want to continue? '
  },
  vpnButtonSync: {
    ru: 'Синхронизировать данные',
    en: 'Synchronize data'
  },
  vpnDialogConfirmStopSync: {
    ru: 'Не все данные скопированы. Вы уверены, что хотите прервать синхронизацию?',
    en: 'Not all data has been copied. Are you sure you want to abort the sync? '
  },
  vpnButtonDeleteSync: {
    ru: 'Удалить из очереди на синхронизацию',
    en: 'Remove from the sync queue'
  },
  vpnButtonStopSync: {
    ru: 'Остановить синхронизацию',
    en: 'Stop syncing'
  },
  vpnControlerClusterTitle: {
    ru: 'Контроллеры в кластере',
    en: 'Controllers in a cluster'
  },
  vpnDialogDeleteConfirm: {
    ru: 'Контроллер ##### будет удалён из кластера. Продолжить?',
    en: 'Controller ##### will be removed from the cluster. Continue?'
  },
  vpnDialogDeleteInfoConfirm: {
    ru: 'Удалить всю информацию об этом контроллере из кластера',
    en: 'Delete all information about this controller from the cluster'
  },
  vpnButtonDelete: {
    ru: 'Удалить из кластера',
    en: 'Remove from cluster'
  },
  // ---
  staffCardErrorNotExist: {
    ru: 'Карты с кодом ##### не существует',
    en: 'The card with the code ##### does not exist'
  },
  staffCardStatusErrorAdd: {
    ru: 'Ошибка при добавлении карты', // + код карты: error message
    en: 'Adding a card error' // + card code: error messag
  },
  staffCardStatusErrorSearch: {
    ru: 'Ошибка при поиске карт', // + ...
    en: 'Cards searching error' // + error message
  },
  staffCardReadyControlerDefault: {
    ru: 'Ожидать все точки прохода',
    en: 'Wait for all access points'
  },
  // ---
  staffBioNotExist: {
    ru: 'отсутствуют',
    en: 'Do not exist'
  },
  staffStatusErrorNotExistStaff: {
    ru: 'Сотрудник с идентификатором ##### не существует',
    en: 'Employee with ID ##### does not exist'
  },
  staffStatusErrorLoadImage: {
    ru: '`Ошибка при загрузке фото', // + ...
    en: 'Loading photo error' // + error message
  },
  staffStatusErrorDataCard: {
    ru: 'Не удалось загрузить данные карт пользователя',
    en: 'Failed to load user card data'
  },
  staffCreatePhoto: {
    ru: 'Сделать фото сотрудника',
    en: 'Take a photo of an employee'
  },
  staffPhoto: {
    ru: 'Фото сотрудника',
    en: 'Photo of the employee'
  },
  staffStatusErrorCreateNew: {
    ru: 'Ошибка при создании пользователя',
    en: 'Creating user error'
  },
  staffStatusErrorDropCard: {
    ru: 'Ошибка при отвязывании карты', // + код карты: error message
    en: 'Error when unlinking the card' // + card code: error messag
  },
  staffWarningReaderUsed: {
    ru: 'Считыватель ##### используется. Пожалуйста, подождите.',
    en: 'Reader ##### is in use. Please wait.'
  },
  staffWarningUpdateBioData: {
    ru: 'Идет обновление баз данных сотрудников набиометрических считывателях. Пожалуйста, подождите.',
    en: 'The database of the employees of the nibiometric readers is being updated. Please wait.'
  },
  staffDialogErrorUpdateBioDataHeader: {
    ru: 'Биометрические базы данных обновлены с ошибкой!',
    en: 'Biometric databases were updated with an error!'
  },
  staffDialogErrorUpdateBioDataBody: {
    ru: 'Базы данных сотрудников на биометрических считывателях были обновлены с ошибками:',
    en: 'Databases of employees on biometric readers were updated with errors:'
  },
  staffDialogSuccessUpdateBioDataHeader: {
    ru: 'Биометрические базы данных обновлены!',
    en: 'Biometric databases have been updated!'
  },
  staffDialogSuccessUpdateBioDataBody: {
    ru: 'Успешно обновлены базы данных сотрудников на биометрических считывателях.',
    en: 'The databases of employees on biometric readers have been successfully updated.'
  },
  staffDialogReaderReadyDescription: {
    ru: 'Устройство готово к считыванию биометрии',
    en: 'The device is ready to read biometrics'
  },
  staffDialogReaderReadyHeader: {
    ru: 'Считывание биометрии',
    en: 'Reading biometrics'
  },
  staffDialogReaderReadyBody: {
    ru: 'Считыватель ##### готов к считыванию биометрии!',
    en: 'Reader ##### is ready to read biometrics!'
  },
  staffDialogReadBioSuccessDescription: {
    ru: 'Биометрия успешно считана!',
    en: 'Biometrics successfully read!'
  },
  staffDialogReadBioSuccessHeader: {
    ru: 'Биометрия успешно считана!',
    en: 'Biometrics successfully read!'
  },
  staffDialogReadBioSuccessBody: {
    ru: 'Считывателем ##### успешно считана биометрия сотрудника',
    en: 'Reader ##### successfully read employee biometrics'
  },
  staffDialogNotReadBioDescription: {
    ru: 'Биометрия не считана',
    en: 'Biometrics not read'
  },
  staffDialogNotReadBioHeader: {
    ru: 'Биометрия не считана',
    en: 'Biometrics not read'
  },
  staffDialogReadBioErrorDescription: {
    ru: 'Ой, что-то пошло не так =(',
    en: 'Something went wrong = ('
  },
  staffDialogErrorReadBioHeader: {
    ru: 'Ошибка считывания биометрии!',
    en: 'Error reading biometrics!'
  },
  staffDialogReadBioBody: {
    ru: 'Ой, что-то пошло не так =(',
    en: 'Something went wrong = ('
  },
  staffRequiredInvalidFeedback: {
    ru: '`Необходимо заполнить поле',
    en: 'You must fill in the field'
  },
  staffDialogDeleteConfirm: {
    ru: 'Сотрудник ##### будет удалён. Продолжить?',
    en: 'Employee ##### will be deleted. Do you want to continue?'
  },
  staffHeaderPersonalData: {
    ru: 'Личные данные сотрудника',
    en: 'Personal data of the employee'
  },
  staffHeaderStateBlock: {
    ru: 'Пользователь заблокирован',
    en: 'The user is blocked'
  },
  staffAccessProfileLabel: {
    ru: 'Профиль доступа',
    en: 'Access Profile'
  },
  staffPersonalAccessPointLabel: {
    ru: 'Личная точка прохода',
    en: 'Personal access point'
  },
  staffAuthRoleLabel: {
    ru: 'Пользователь для входа в систему', // поле для сопастовления с учетной записью для доступа в систему СКУД
    en: 'User to enter the system' // field for matching with an account to access the SKU system
  },
  staffPinCodeLabel: {
    ru: 'Пин код',
    en: 'PIN code'
  },
  staffPinCodeInvalidFeedback: {
    ru: 'Пин код должен содержать не менее 4 символов',
    en: 'PIN code must contain at least 4 characters'
  },
  staffCarNumberLabel: {
    ru: 'Номер автомобиля',
    en: 'Car number'
  },
  staffCarNumberInvalidFeedback: {
    ru: 'Неверный формат',
    en: 'Invalid format'
  },
  staffErrorBioUnhookCard: {
    ru: 'Ошибка при отвязке биометрии от карты',
    en: 'Unlinking biometrics from the card error'
  },
  staffErrorUpdateBio: {
    ru: 'Ошибка при изменении биометрической карты',
    en: 'Changing biometric card error'
  },
  staffInputModelBioReaderLabel: {
    ru: 'Модели считывателей биометрии',
    en: 'Models of biometrics readers'
  },
  staffStatusBioUpdate: {
    ru: 'Обновление баз данных сотрудников на биометрических считывателях',
    en: 'Updating employee databases on biometric readers'
  },
  staffButtonAddBio: {
    ru: 'Добавить биометрию',
    en: 'Add biometrics'
  },
  staffButtonDeleteBio: {
    ru: 'Удалить биометрию',
    en: 'Delete biometrics'
  },
  staffButtonDeleteAllBio: {
    ru: 'Удалить все биометрии',
    en: 'Delete all biometrics'
  },
  staffDialogCreateBioDescription: {
    ru: 'Ожидается ответ от считывателя...',
    en: 'Waiting for a response from the reader ...'
  },
  staffDialogErrorCreateBioHeader: {
    ru: 'Ошибка при создании биометрии',
    en: 'Creating biometrics error'
  },
  staffDialogReadBioHeader: {
    ru: 'Считывание биометрических данных',
    en: 'Reading biometric data'
  },
  staffButtonOnModeReadBio: {
    ru: 'Включить режим считывания биометрии',
    en: 'Enable biometrics reading mode'
  },
  staffDialogDeleteReaderHeader: {
    ru: 'Выберите модель считывателя для удаления',
    en: 'Select a reader model to delete'
  },
  staffErrorDeleteBio: {
    ru: 'Ошибка при удалении биометрии', // + ...
    en: 'Deleting biometrics error' // + error message
  },
  staffDialogDeleteAllReaderHeader: {
    ru: 'Удалить все модели считывателей?',
    en: 'Delete all reader models?'
  },
  staffDialogUpdateBioHeader: {
    ru: 'Обновление баз данных сотрудников на биометрических считывателях',
    en: 'Updating employee databases on biometric readers'
  },
  staffDialogErrorStartUpdateBioDataHeader: {
    ru: 'Ошибка ##### при попытке начать обновление',
    en: 'Error ##### when trying to start update'
  },
  staffInputBioReaderLabel: {
    ru: 'Биометрический считыватель',
    en: 'Biometric reader'
  },
  staffInputPassCardLabel: {
    ru: 'Карта сотрудника',
    en: 'Employee card'
  },
  staffWarningStartUpdateBioData: {
    ru: 'Обновление может занять несколько минут, в это время все считыватели биометрии не будут работать. Вы уверены что хотите продолжить?',
    en: 'The update may take several minutes, during which time all biometrics readers will not work. Are you sure you want to continue? '
  },
  staffProccessUpdateBioData: {
    ru: 'Идет обновление',
    en: 'Update in progress'
  },
  staffErrorFinishUpdateBio: {
    ru: 'Обновление завершено с ошибками:',
    en: 'Update completed with errors:'
  },
  staffSuccessinishUpdateBio: {
    ru: 'Обновление успешно завершено!',
    en: 'Update completed successfully!'
  },
  staffStateUpdateReader: {
    ru: 'Состояние обновления считывателей',
    en: 'Readers update status'
  },
  staffErrorDelete: {
    ru: 'Ошибка при удалении сотрудника',
    en: 'Deleting employee error'
  },
  staffPhotoHeader: {
    ru: 'Фото сотрудника',
    en: 'Photo of the employee'
  },
  staffManageCardHeader: {
    ru: 'Управление картами',
    en: 'Manage cards'
  },
  // ---
  staffListProfileNotAssignеd: {
    ru: 'не назначен',
    en: 'not assigned'
  },
  staffListProfileNotExist: {
    ru: 'не существует',
    en: 'does not exist'
  },
  staffListDialogDeleteConfirm: {
    ru: 'Вы действительно хотите удалить ##### сотрудника(ов)?',
    en: 'Are you sure you want to delete ##### employee (s)?'
  },
  staffListStatusErrorDelete: {
    ru: 'Ошибка при удалении работника', // + ...
    en: 'Error while deleting emploee' // + error message
  },
  staffListFullNameLabel: {
    ru: 'ФИО',
    en: 'Full name'
  },
  staffListAccessList: {
    ru: 'Профиль доступа',
    en: 'Access Profile'
  },
  staffListSearchPlaceholder: {
    ru: 'Поиск по фамилии и/или имени',
    en: 'Search by last name and / or first name'
  },
  staffListSearchNoFilter: {
    ru: 'Без фильтра',
    en: 'No filter'
  },
  // ---
  staffImportStatusErrorCheckExist: {
    ru: 'Ошибка ##### при проверки сотрудника @@@@@ на существование',
    en: 'Error ##### when checking employee @@@@@ for existence'
  },
  staffImportLogAddSuccess: {
    ru: 'Новый сотрудник импортирован',
    en: 'New employee imported'
  },
  staffImportLogAddReplaceSuccess: {
    ru: 'Сотрудник импортирован с заменой',
    en: 'Employee imported with replacement'
  },
  staffImportExist: {
    ru: 'уже существует',
    en: 'already exists'
  },
  staffImportLogSkip: {
    ru: 'Сотрудник не импортирован',
    en: 'The employee is not imported'
  },
  staffImportStatusSuccess_1: {
    ru: 'Успешно импортировано сотрудников',
    en: 'Successfully imported employees'
  },
  staffImportStatusSuccess_2: {
    ru: 'из них с заменой',
    en: 'of them with replacement'
  },
  staffImportInvalidUuidConfig: {
    ru: 'Нельзя импортировать сотрудников без генерации UUID и без указания колонки UUID',
    en: 'You cannot import employees without generating UUID and without specifying the UUID column'
  },
  staffImportErrorConfig: {
    ru: 'Ошибка конфигурации',
    en: 'Configuration error'
  },
  staffImportRow: {
    ru: 'Строка', // + номер строки
    en: 'String' // + number of lines
  },
  staffImportMissReauire: {
    ru: 'Отсутствует обязательное поле',
    en: 'Missing required field'
  },
  staffImportNoFormatName: {
    ru: 'Имя не по формату',
    en: 'Name is out of format'
  },
  staffImportLogCreate: {
    ru: 'Создана при импорте персонала', // + время и дата создания записи
    en: 'Created when importing personnel' // + time and date of record creation
  },
  staffImportErrorDuplicate: {
    ru: 'Найдено больше одного дубликата для персоны',
    en: 'Found more than one duplicate for a person'
  },
  staffImportErrorProcessPhoto: {
    ru: 'Ошибка при обработке фото',
    en: 'Processing photo error'
  },
  staffImportErrorUploadPhoto: {
    ru: 'Ошибка при загрузке фото',
    en: 'Loading photo error'
  },
  staffImportProccessNewHeader: {
    ru: 'Обработка новых значений',
    en: 'Processing new values'
  },
  staffImportDirectoryLabel: {
    ru: 'Справочники',
    en: 'Reference books'
  },
  staffImportDirectoryAddNewValue: {
    ru: 'Добавлять новые значения',
    en: 'Add new values'
  },
  staffImportDirectoryDefaultValue: {
    ru: 'Заменять значениями по-умолчанию',
    en: 'Replace with default values'
  },
  staffImportAccessProfileLabel: {
    ru: 'Профили доступа',
    en: 'Access profiles'
  },
  staffImportAccessProfileDefaultValue: {
    ru: 'Заменять значением по-умолчанию',
    en: 'Replace with default value'
  },
  staffImportAccessProfileCreateNewValue: {
    ru: 'Создавать новые профили',
    en: 'Create new profiles'
  },
  staffImportCardLabel: {
    ru: 'Карты',
    en: 'Cards'
  },
  staffImportCardIgnoreValue: {
    ru: 'Игнорировать',
    en: 'Ignore'
  },
  staffImportCardAddNewValue: {
    ru: 'Добавлять новые карты в систему',
    en: 'Add new cards to the system'
  },
  staffImportDefaultParametersHeader: {
    ru: 'Параметры по-умолчанию (если значение не указано либо неверно)',
    en: 'Default parameters (if the value is not specified or is incorrect)'
  },
  staffImportDefaultAccessProfile: {
    ru: 'Профиль доступа',
    en: 'Access Profile'
  },
  staffImportCompareHeader: {
    ru: 'Соответствие параметров',
    en: 'Parameter matching'
  },
  staffImportAutoUuid: {
    ru: 'Генерировать автоматически',
    en: 'Generate automatically'
  },
  staffImportFullNameSeparateLabel: {
    ru: 'ФИО в раздельных полях',
    en: 'Full name in separate fields'
  },
  staffImportFullNameOnCellLabel: {
    ru: 'ФИО в одном поле',
    en: 'Full name in one field'
  },
  staffImportTemplateFullNameLabel: {
    ru: 'Шаблон ФИО',
    en: 'Template name'
  },
  staffImportFirstSurname: {
    ru: 'Фамилия Имя Отчество',
    en: 'Surname First name Patronymic'
  },
  staffImportFirstName: {
    ru: 'Имя Отчество Фамилия',
    en: 'First Name Patronymic Surname'
  },
  staffImportFullNameLabel: {
    ru: 'ФИО',
    en: 'Full name'
  },
  staffImportPinCodeLabel: {
    ru: 'Пин код',
    en: 'PIN code'
  },
  staffImportCardFormatDecValue: {
    ru: 'Десятеричный формат',
    en: 'Decimal format'
  },
  staffImportCardFormatHexValue: {
    ru: 'Шестнадцатеричный формат',
    en: 'Hexadecimal format'
  },
  staffImportCardFormatPercoValue: {
    ru: 'Формат Perco',
    en: 'Perco format'
  },
  staffImportPathFilePhotoLabel: {
    ru: 'Путь к файлу с фото сотрудника',
    en: "Path to file with employee's photo"
  },
  staffImportSelectFilePhoto: {
    ru: 'Выбрать файлы для импорта фото',
    en: 'Select files to import photos'
  },
  staffImportSetDefaultPhoto: {
    ru: 'Использовать файлы для фото',
    en: 'Use files for photos'
  },
  staffImportDuplicatesHeader: {
    ru: 'Анализ дубликатов',
    en: 'Analysis of duplicates'
  },
  staffImportDuplicateUuidLabel: {
    ru: 'По UUID',
    en: 'By UUID'
  },
  staffImportDuplicateFullNameLabel: {
    ru: 'По ФИО',
    en: 'By name'
  },
  staffImportOtherFieldLabel: {
    ru: 'По параметру',
    en: 'By parameter'
  },
  staffImportProccessPanel: {
    ru: 'Импортировать',
    en: 'Import'
  },
  staffImportSkipFirstRow: {
    ru: 'Пропустить заголовок',
    en: 'Skip header'
  },
  staffImportReplaceExist: {
    ru: 'Заменять существующие',
    en: 'Replace existing'
  },
  staffImportStopException: {
    ru: 'Останавливаться на исключениях',
    en: 'Stop at exceptions'
  },
  staffImportAddPersone: {
    ru: 'добавлен сотрудник ##### (@@@@@) с заменой', // ##### - ФИО, @@@@@ - uuid
    en: 'added employee ##### (@@@@@) with replacement' // ##### - full name, @@@@@ - uui
  },
  staffImportNewPersone: {
    ru: 'создан новый сотрудник ##### (@@@@@)',
    en: 'a new employee has been created ##### (@@@@@)'
  },
  staffImportFix: {
    ru: 'Исправлено',
    en: 'Fixed'
  },
  staffImportActionExistTrue: {
    ru: 'Заменить',
    en: 'Replace'
  },
  staffImportActionExistFalse: {
    ru: 'Добавить',
    en: 'Add'
  },
  staffImportButtonAnalysData: {
    ru: 'Проанализировать данные',
    en: 'Analyze data'
  },
  staffImportLogHeader: {
    ru: 'Журнал импорта',
    en: 'Import log'
  },
  staffImportExportError: {
    ru: 'Экспорт ошибок',
    en: 'Export errors'
  },
  staffImportPinParse: {
    ru: 'прочитано',
    en: 'read'
  },
  staffImportPinInvalid: {
    ru: 'Некорректный пин-код',
    en: 'Invalid pin-code'
  },
  staffImportFullNameParse: {
    ru: 'запись верна',
    en: 'entry is correct'
  },
  staffImportFullNameInvalid: {
    ru: 'Рекомендуем проверить ФИО',
    en: 'We recommend checking your full name'
  },
  staffImportFullNamePersone: {
    ru: 'ФИО сотрудника',
    en: 'Full name of the employee'
  },
  // ---
  staffMassStaffDataSaveSuccess: {
    ru: 'Данные сотрудника ##### сохранены',
    en: 'Employee data ##### saved'
  },
  staffMassSelectedStaff: {
    ru: 'Выбрано сотрудников',
    en: 'Selected employees'
  },
  staffMassFoundStaff: {
    ru: 'Найдено сотрудников',
    en: 'Found employees'
  },
  staffMassEditorSuccess: {
    ru: 'Редактирование завершено',
    en: 'Editing completed'
  },
  staffMassNotExist: {
    ru: 'Сотрудник с идентификатором ##### не существует',
    en: 'Employee with ID ##### does not exist'
  },
  staffMassDataNotMatch: {
    ru: 'сохраненные данные не соответствуют типу поля',
    en: 'saved data does not match field type'
  },
  staffMassProblemRecord: {
    ru: 'Проблемные записи',
    en: 'Problematic entries'
  },
  staffMassLogEdit: {
    ru: 'Журнал редактирования',
    en: 'Editing Journal'
  },
  // ---
  temporaryAccessSearchStaff: {
    ru: 'Поиск по сотрудникам',
    en: 'Search by employees'
  },
  temporaryAccessSearchDate: {
    ru: 'Поиск по дате',
    en: 'Search by date'
  },
  temporaryAccessCleanSearch: {
    ru: 'Очистить поиск',
    en: 'Clear search'
  },
  temporaryAccessInputFullnamePlaceholder: {
    ru: 'Введите ФИО сотрудника',
    en: 'Enter the name of the employee'
  },
  // ---
  r3ErrorConfigFile: {
    ru: 'Ошибка загрузки файла конфигурации: Неверный формат файла',
    en: 'Error loading config file: Invalid file format'
  },
  r3ConflictDetect: {
    ru: 'Обнаружен конфликт',
    en: 'Conflict detected'
  },
  r3WhatToDo: {
    ru: 'В импортируемом файле конфигурации отсутствуют некоторые из имеющихся охранных зон. Что сделать c ними в случае сохранения изменений?',
    en: 'The imported configuration file is missing some of the available security zones. What to do with them if the changes are saved? '
  },
  r3MissConfig: {
    ru: 'Отсутствует в конфигурации',
    en: 'Missing in configuration'
  },
  r3MissingZone: {
    ru: 'Отсутствующие в конфигурации зоны:',
    en: 'Missing in the zone configuration:'
  },
  r3AccessPoints: {
    ru: 'Точки прохода',
    en: 'Access points'
  },
  r3ControlerLabel: {
    ru: 'Контроллер',
    en: 'Controller'
  },
  r3AdressMC1Label: {
    ru: 'Адрес модуля МС-1',
    en: 'MC-1 module address'
  },
  r3SpeedMC1Label: {
    ru: 'Скорость шины МС-1',
    en: 'MC-1 bus speed'
  },
  r3ConfigFileMC1Label: {
    ru: 'Файл конфигурации МС-1',
    en: 'MC-1 configuration file'
  },
  r3State: {
    ru: 'Состояние',
    en: 'State'
  },
  r3Active: {
    ru: 'Включена',
    en: 'Enabled'
  },
  r3Inactive: {
    ru: 'Выключена',
    en: 'Off'
  },
  // --- Model
  apModelTypeDouble: {
    ru: 'Двусторонняя',
    en: 'Double-sided'
  },
  apModelTypeSingle: {
    ru: 'Односторонняя',
    en: 'One-sided'
  },
  apModelTypeTurnstile: {
    ru: 'Турникет',
    en: 'Turnstile'
  },
  apModelTypeTurnstileCardbox: {
    ru: 'Турникет с картоприёмником',
    en: 'Turnstile with cardbox'
  },
  apModelTypeMantrap: {
    ru: 'Шлюз',
    en: 'Gateway'
  },
  apModelTypeBarrier: {
    ru: 'Шлагбаум',
    en: 'Barrier'
  },
  // ---
  eventModelDateZone: {
    ru: 'локальная', // локальная дата
    en: 'local' // local date
  },
  eventModelTimeZone: {
    ru: 'локальное', // локальное время
    en: 'local' // local time
  },
  eventModelAccess: {
    ru: 'Доступ',
    en: 'Access'
  },
  eventModelUnknown: {
    ru: 'неизвестно',
    en: 'unknown'
  },
  eventModelCard: {
    ru: 'Карта',
    en: 'Card'
  },
  eventModelWhere: {
    ru: 'Куда',
    en: 'Where'
  },
  eventModelStaff: {
    ru: 'Сотрудник',
    en: 'Employee'
  },
  eventModelPin: {
    ru: 'По пин коду',
    en: 'By pin code'
  },
  eventModelCarNumber: {
    ru: 'По номеру авто',
    en: 'By car number'
  },
  eventModelEvent: {
    ru: 'Событие',
    en: 'Event'
  },
  eventModelAccessPoint: {
    ru: 'Точка прохода',
    en: 'Access point'
  },
  eventModelDirection: {
    ru: 'Направление прохода',
    en: 'Direction of passage'
  },
  eventModelFullName: {
    ru: 'ФИО сотрудника',
    en: 'Full name of the employee'
  },
  // +------+
  // | Нужно учесть при переводе
  // | Все accessReason двойного назначения. Слова "доступ" заменяются на "проход"  и "разрешён" - "совершён" и "не совершён"
  // |
  // \/
  // +------+
  accessReasonRequest: {
    ru: 'запрос доступа',
    en: 'access request'
  },
  accessReasonPoint: {
    ru: 'доступ разрешён через личную ТП',
    en: 'access is allowed through personal AP'
  },
  accessReasonProfile: {
    ru: 'доступ разрешён по профилю',
    en: 'access allowed by profile'
  },
  accessReasonPinCode: {
    ru: 'доступ разрешён по пин коду точки прохода',
    en: 'access allowed by the pin code of AP'
  },
  accessReasonButtonPressedTrue: {
    ru: 'нажата кнопка',
    en: 'button pressed'
  },
  accessReasonButtonPressedFalse: {
    ru: 'доступ разрешён по нажатию кнопки',
    en: 'access allowed by pressing a button'
  },
  accessReasonRemoteButtonTrue: {
    ru: 'нажата кнопка удалённого открытия',
    en: 'remote open button pressed'
  },
  accessReasonRemoteButtonFalse: {
    ru: 'доступ разрешён по нажатию кнопки удалённого открытия',
    en: 'access allowed by pressing the remote open button'
  },
  accessReasonPointUnblocked: {
    ru: 'доступ разрешён: точка прохода разблокирована',
    en: 'access granted: AP unlocked'
  },
  accessReasonRequestTimeout: {
    ru: 'доступ запрещён: достигнут таймаут запроса',
    en: 'access denied: request timeout reached'
  },
  accessReasonNoProfile: {
    ru: 'доступ запрещён: не назначен профиль',
    en: 'access denied: no profile assigned'
  },
  accessReasonApb: {
    ru: 'доступ запрещён: нарушение правил зонального контроля',
    en: 'access denied: violation of zone control rules'
  },
  accessReasonNotInProfile: {
    ru: 'доступ запрещён: недостаточно прав',
    en: 'access denied: not enough rights'
  },
  accessReasonNoSchedule: {
    ru: 'доступ запрещён: нет расписания',
    en: 'access denied: no schedule'
  },
  accessReasonNotInSchedule: {
    ru: 'доступ запрещён: вне расписания',
    en: 'access denied: out of schedule'
  },
  accessReasonNoCardUser: {
    ru: 'доступ запрещён: карта не привязана к пользователю',
    en: 'access denied: card is not tied to user'
  },
  accessReasonUnknownCard: {
    ru: 'доступ запрещён: неизвестная карта',
    en: 'access denied: unknown card'
  },
  accessReasonLowCardPrivilege: {
    ru: 'доступ запрещён: низкий уровень привилегий карты',
    en: 'access denied: low privilege level of the card'
  },
  accessReasonCardExpired: {
    ru: 'доступ запрещён: время действия карты истекло',
    en: 'access denied: card has expired'
  },
  accessReasonWrongPinCode: {
    ru: 'доступ запрещён: неверный пин код',
    en: 'access denied: invalid pin code'
  },
  accessReasonError: {
    ru: 'Ошибка системы!',
    en: 'System error!'
  },
  accessReasonPointBlocked: {
    ru: 'доступ запрещён: точка прохода заблокирована',
    en: 'access denied: AP is blocked'
  },
  accessReasonPointSideBlocked: {
    ru: 'доступ запрещён: точка прохода частично заблокирована',
    en: 'access denied: AP is partially blocked'
  },
  accessReasonPointGuarded: {
    ru: 'доступ запрещён: точка прохода на охране',
    en: 'access denied: AP is on guard'
  },
  accessReasonDisposableCardsForbidden: {
    ru: 'доступ по разовым картам запрещён',
    en: 'one-time card access is denied'
  },
  accessReasonExternalResolution: {
    ru: 'доступ разрешен: подтвержден оператором',
    en: 'access granted: confirmed by the operator'
  },
  accessReasonExternalResolutionTimeout: {
    ru: 'доступ запрещён: истекло время ожидания',
    en: 'access denied: timed out'
  },
  accessReasonPinCodeTrue: {
    ru: 'доступ по пин коду под принуждением запрещён',
    en: 'access by pin code under duress is denied'
  },
  accessReasonPinCodeFalse: {
    ru: 'доступ разрешён по пин коду под принуждением',
    en: 'access allowed by pin code under duress'
  },
  // +------+
  // ^
  // | Нужно учесть при переводе
  // | Все accessReason двойного назначения. Слова "доступ" заменяются на "проход"  и "разрешён" - "совершён" и "не совершён"
  // |
  // +------+

  accessReasonReplace: {
    ru: 'разрешён', // слово которое заменяем
    en: 'allowed' // the word to replace
  },
  accessReasonUtterly: {
    ru: 'совершён',
    en: 'made'
  },
  accessReasonNoUtterly: {
    ru: 'не совершён',
    en: 'not made'
  },
  accessReasonAccess: {
    ru: 'доступ', // слово которое заменяем
    en: 'access' // the word to replace
  },
  accessReasonPassage: {
    ru: 'проход',
    en: 'pass'
  },
  // ---
  osdpBackupSuccessUpdateHeader: {
    ru: 'Успешное обновление!',
    en: 'Successful update!'
  },
  osdpBackupSuccessUpdateBody: {
    ru: 'Конфигурация резервирования успешно обновлена.',
    en: 'The redundancy configuration has been successfully updated.'
  },
  osdpBackupErrorUpdateHeader: {
    ru: 'Ошибка при сохранении :(',
    en: 'Saving error:('
  },
  osdpBackupErrorUpdateBody: {
    ru: 'Ошибка при удалении всех конфигураций', // + ...
    en: 'Error while deleting all configurations' // + error message
  },
  osdpBackupSuccessDeleteHeader: {
    ru: 'Успешное удаление!',
    en: 'Successful removal!'
  },
  osdpBackupSuccessDeleteBody: {
    ru: 'Конфигурация резервирования успешно удалена.',
    en: 'Backup configuration deleted successfully.'
  },
  osdpBackupSuccessDeleteControllerBody: {
    ru: 'Конфигурация резервирования ##### успешно удалена.',
    en: 'Redundancy configuration ##### deleted successfully.'
  },
  osdpBackupErrorDeleteHeader: {
    ru: 'Ошибка при удалении :(',
    en: 'Error while deleting :('
  },
  osdpBackupErrorAllDeleteBody: {
    ru: 'Ошибка при удалении всех конфигураций.', // + ...
    en: 'Error while deleting all configurations .' // + error message
  },
  osdpBackuposdpBackupErrorDeleteBody: {
    ru: 'Ошибка при удалении конфигурации',
    en: 'Error while deleting configurationr'
  },
  osdpBackupDialogSaveConfirmHeader: {
    ru: 'Перезаписать настройки?',
    en: 'Overwrite settings?'
  },
  osdpBackupDialogSaveConfirmBody: {
    ru: 'Внимание, старая конфигурация будет перезаписана!\nПродолжить?', // \n - это перенос строки
    en: 'Attention, the old configuration will be overwritten!\nContinue?' // \ n is line break
  },
  osdpBackupDialogDeleteConfirmHeader: {
    ru: 'Точно удалить?',
    en: 'Are you shure you want to delete?'
  },
  osdpBackupDialogDeleteConfirmBody: {
    ru: 'Будут удалены все настройки резервирования.',
    en: 'All redundancy settings will be deleted.'
  },
  osdpBackupDialogDeleteReserveConfirmBody: {
    ru: 'Резервирование контроллером ##### будет удалено. Внимание! Остальная конфигурация будет обновлена в соответсвии с выставленными настройками! Продолжить?',
    en: 'Redundancy by controller ##### will be deleted. Attention! The rest of the configuration will be updated in accordance with the settings! Continue?'
  },
  osdpBackupSerialNumberPlaceholder: {
    ru: 'Серийный номер',
    en: 'Serial number'
  },
  osdpBackupNewReserveTitle: {
    ru: 'Новое резервирование',
    en: 'New redundancy'
  },
  osdpBackupReserveTitle: {
    ru: 'Резервирование контроллером',
    en: 'Redundancy by controller'
  },
  osdpBackupReserveFrom: {
    ru: 'Резервируемый контроллер',
    en: 'Redundant controller'
  },
  osdpBackupReserveTo: {
    ru: 'Резервный контроллер',
    en: 'Redundant controller'
  },
  osdpBackupReserveFirstFrom: {
    ru: 'Резервируемый контроллер на первой OSDP линии',
    en: 'Redundant controller on the first OSDP line'
  },
  osdpBackupReserveSecondFrom: {
    ru: 'Резервируемый контроллер на второй OSDP линии',
    en: 'Redundant controller on the second OSDP line'
  },
  osdpBackupLine: {
    ru: 'линия',
    en: 'line'
  },

  notificationListSensor: {
    ru: 'Список датчиков',
    en: 'List of sensors'
  }
}

export default class Localized {
  constructor() {
    return new Proxy(localizedString, {
      get(target, key) {
        if (!target[key]) console.log(key)
        return target[key] ? target[key].en : `__Неизвестная переменная__ (${key})`
      }
    })
  }
}
