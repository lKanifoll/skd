#ifndef BIS_CDEFS_H
#define BIS_CDEFS_H

#define BIS_SYS_KEY_USER_MAX                        (0) // Количество пользователй в БД СИ (ro)
#define BIS_SYS_KEY_APB                             (1) // Включить/выключить режим anti-passback
#define BIS_SYS_KEY_FPMATH_MIN_QUALITY              (2) // Минимально качество отпечатка пальца
#define BIS_SYS_KEY_FPMATH_FAR                      (3) // FAR для отпечатков пальцев
#define BIS_SYS_KEY_FPMATH_FAST_MODE                (4) // Включить быстрый режим распознавания
#define BIS_SYS_KEY_FPMATH_IDENT_TIMEOUT            (5) // Максимальное время идентификации
#define BIS_SYS_KEY_FPMATH_THREAD_MODE              (6) // Включить многопоточный режим идентификации по отпечаткам пальцев
#define BIS_SYS_KEY_PVMATH_USE_PRESELECT            (9) // Использовать предвыборку при идентификации по венам ладони
#define BIS_SYS_KEY_PVMATH_VERSION                  (10) // Версия библиотеки идентификации по венам ладони
#define BIS_SYS_KEY_APB_DROP_TIME                   (12) // Время сброса состояния anti-passback пользователя

#endif // BIS_CDEFS_H
