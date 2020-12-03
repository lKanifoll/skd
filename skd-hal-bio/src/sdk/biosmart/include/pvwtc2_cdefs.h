#ifndef PVWTC2_CDEFS_H
#define PVWTC2_CDEFS_H

#define PVWTC2_SYS_KEY_ADDRESS                 (0)    // адрес контроллера (ro)
#define PVWTC2_SYS_KEY_USR_MAX                 (1)    // максимально возможное количество сотрудников (ro)
#define PVWTC2_SYS_KEY_TEMPLATE_MAX            (2)    // максимально возможное количество шаблонов (ro)
#define PVWTC2_SYS_KEY_USER_EXIST              (3)    // фактическое количество сотрудников (ro)
#define PVWTC2_SYS_KEY_TEMPLATES_PER_USER_MAX  (6)    // максимальное число шаблонов на пользователя
#define PVWTC2_SYS_KEY_PING_LIVE_MAX           (7)    // максимальное время в 10 секундах без получения каких-либо запросов
#define PVWTC2_SYS_KEY_IDENT_TYPE              (8)    // тип идентификации
#define PVWTC2_SYS_KEY_DISPLAY_LANGUAGE        (11)   // язык интерфейса
#define PVWTC2_SYS_KEY_KEYBOARD_LOCK           (12)   // блокировка клавиатуры
#define PVWTC2_SYS_KEY_SPEAKER_MODE            (18)   // управление звуком
#define PVWTC2_SYS_KEY_OPERATING_MODE          (19)   // рабочий режим устройства
#define PVWTC2_SYS_KEY_DEFAULT_GROUP_PIN       (20)   // ПИН-код группы по умолчанию
#define PVWTC2_SYS_KEY_VOLUME                  (22)   // громкость воспроизмедения звука
#define PVWTC2_SYS_KEY_MIN_QUALITY             (25)   // минимальное качество шаблона для идентификации
#define PVWTC2_SYS_KEY_MATH_OPTIONS            (26)   // параметры распознавания ладони


#define PVWTC2_SYS_KEY_IDENT_TYPE_PALM_OR_CARD  (0)
#define PVWTC2_SYS_KEY_IDENT_TYPE_PALM_AND_CARD (1)
#define PVWTC2_SYS_KEY_IDENT_TYPE_PALM_OR_PIN   (2)
#define PVWTC2_SYS_KEY_IDENT_TYPE_PALM_AND_PIN  (3)

#define PVWTC2_SYS_KEY_DISPLAY_LANGUAGE_RU     (0)
#define PVWTC2_SYS_KEY_DISPLAY_LANGUAGE_EN     (1)

#define PVWTC2_SYS_KEY_KEYBOARD_LOCK_OFF       (0)
#define PVWTC2_SYS_KEY_KEYBOARD_LOCK_ON        (1)

#define PVWTC2_SYS_KEY_SPEAKER_MODE_BEEP            (0)
#define PVWTC2_SYS_KEY_SPEAKER_MODE_BEEP_KEY_OFF    (1)
#define PVWTC2_SYS_KEY_SPEAKER_MODE_OFF             (2)
#define PVWTC2_SYS_KEY_SPEAKER_MODE_SPEAKER         (3)
#define PVWTC2_SYS_KEY_SPEAKER_MODE_SPEAKER_KEY_OFF (4)

#define PVWTC2_SYS_KEY_OPERATING_MODE_NETWORK  (0)
#define PVWTC2_SYS_KEY_OPERATING_MODE_LOCAL    (1)
#define PVWTC2_SYS_KEY_OPERATING_MODE_SERVER   (2)

#define PVWTC2_SYS_KEY_MATH_OPTIONS_DISABLED               (0x00)
#define PVWTC2_SYS_KEY_MATH_OPTIONS_ANTIFAKE               (0x01)
#define PVWTC2_SYS_KEY_MATH_OPTIONS_ANTIFAKE_WAHITEPAPER   (0x03)

#endif // PVWTC2_CDEFS_H
