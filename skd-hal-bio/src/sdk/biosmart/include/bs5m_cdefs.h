#ifndef BS5M_CDEFS_H
#define BS5M_CDEFS_H

// Идентификаторы событий (DSDK_IO_EVENT::event)
#define BS5M_EVENT_START                 (1)    // Старт системы
#define BS5M_EVENT_IDENT_OK              (2)    // Идентификация успешна
#define BS5M_EVENT_IDENT_FAILED          (3)    // Идентификация неудачна
#define BS5M_EVENT_WAIT_FINGERPRINT      (4)    // Ожидание отпечатка
#define BS5M_EVENT_WAIT_CARD             (5)    // Ожидание карты
#define BS5M_EVENT_BLOCKED               (6)    // Пользователь заблокирован
#define BS5M_EVENT_SEARCH_FINGERPRINT    (7)    // Ожидание результата идентификации
#define BS5M_EVENT_TIME_SCHEDULE_FAIL    (9)    // Недопуск по временной зоне
#define BS5M_EVENT_HOLIDAY_FAIL          (10)   // Недопуск по празднику
#define BS5M_EVENT_HACK_CASE             (11)   // Взлом корпуса
#define BS5M_EVENT_FREE_EXIT             (12)   // Режим свободного прохода
#define BS5M_EVENT_ANTI_PASS_BACK        (13)   // Недопуск по антипассбэк
#define BS5M_EVENT_HACK_DOOR             (14)   // Взлом двери

// Идентификаторы периферии (DSDK_IO_EVENT::out)
#define BS5M_OUT_RELAY                   (1)  // Бортовое реле
#define BS5M_OUT_LED_GREEN               (2)  // Зеленый светодиод
#define BS5M_OUT_LED_BLUE                (3)  // Синий светодиод
#define BS5M_OUT_LED_RED                 (4)  // Красный светодиод
#define BS5M_OUT_SPEAKER                 (5)  // Звукоизлучатель

#endif // BS5M_CDEFS_H
