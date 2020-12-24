#ifndef WTC2_CDEFS_H
#define WTC2_CDEFS_H

// Идентификаторы событий (DSDK_IO_EVENT::event)
#define WTC2_EVENT_START                 (1)    // Старт системы
#define WTC2_EVENT_IDENT_OK              (2)    // Идентификация успешна
#define WTC2_EVENT_IDENT_FAILED          (3)    // Идентификация неудачна
#define WTC2_EVENT_WAIT_FINGERPRINT      (4)    // Ожидание отпечатка
#define WTC2_EVENT_WAIT_CARD             (5)    // Ожидание карты
#define WTC2_EVENT_BLOCKED               (6)    // Пользователь заблокирован
#define WTC2_EVENT_SEARCH_FINGERPRINT    (7)    // Ожидание результата идентификации
#define WTC2_EVENT_HACK_CASE             (11)   // Взлом корпуса
#define WTC2_EVENT_FREE_EXIT             (12)   // Режим свободного прохода
#define WTC2_EVENT_ANTI_PASS_BACK        (13)   // Недопуск по антипассбэк
#define WTC2_EVENT_HACK_DOOR             (14)   // Взлом двери

// Идентификаторы периферии (DSDK_IO_EVENT::out)
#define WTC2_OUT_RELAY                   (1)    // Бортовое реле
#define WTC2_OUT_RELAY_1_BUR             (2)    // Реле №1 БУР
#define WTC2_OUT_RELAY_2_BUR             (3)    // Реле №2 БУР
#define WTC2_OUT_SPEAKER                 (4)    // Звукоизлучатель

#endif // WTC2_CDEFS_H
