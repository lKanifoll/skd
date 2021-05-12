#ifndef DEVICESDK_H
#define DEVICESDK_H

#include "devicesdk_global.h"
#include <stdint.h>

#ifdef OS_LINUX
#	include <stddef.h>
#endif 

#ifdef __cplusplus
extern "C" {
#endif

typedef uintptr_t DSDK_HANDLE;

typedef uint32_t DSDK_HDEVICE;

#define DSDK_MAX_FIRMWARE_NAME_SIZE      (255)
#define DSDK_MAX_HOST_ADDR_SIZE          (16)
#define DSDK_MAC_ADDR_SIZE               (6)
#define DSDK_MAX_PARAMETES_COUNT         (1024)
#define DSDK_MAX_IO_EVENT_COUNT          (255)

/**
 * Return codes
 */
#define DSDK_ERR_OK                 (0)
#define DSDK_ERR_TIMEOUT            (1)
#define DSDK_ERR_NOT_OPENED         (2)
#define DSDK_ERR_COMMAND_ERROR      (3)
#define DSDK_ERR_INVALID_ARGUMENT   (4)
#define DSDK_ERR_UNKNOWN_ERROR      (5)
#define DSDK_ERR_TRY_AGAIN          (6)
#define DSDK_ERR_NOT_FOUND          (7)
#define DSDK_ERR_NOT_CONNECTED      (8)
#define DSDK_ERR_INVALID_PACKET     (9)
#define DSDK_ERR_TOO_BIG            (10)
#define DSDK_ERR_UNSUPPORTED        (11)
#define DSDK_ERR_MEM                (12)
#define DSDK_ERR_CONNECTION_ERROR   (13)
#define DSDK_ERR_BUSY               (14)
#define DSDK_ERR_LICENCE            (15)
#define DSDK_ERR_CHILD_NOT_FOUND    (16)
#define DSDK_ERR_EXISTS             (17)

enum DSDKTypes {
    DSDK_Type_Biosmart_WTC2 = 1,
    DSDK_Type_Biosmart_4,
    DSDK_Type_Biosmart_PVWTC_Obsolete,  //NOTE: Obsolete since 0.8.0
    DSDK_Type_Biosmart_5M,
    DSDK_Type_Biosmart_PVWTC2,
    DSDK_Type_Biosmart_UniPass2,
    DSDK_Type_Biosmart_ProxE,
    DSDK_Type_Biosmart_Quasar,
    DSDK_Type_Biosmart_IS,
};

enum DSDKReaderTypes {
    DSDK_Type_Biosmart_Mini = 100,
    DSDK_Type_Biosmart_RFID,
    DSDK_Type_Biosmart_PVWM,
//    DSDK_Type_Biosmart_RFID_Wiegand
};

typedef struct _DSDK_DEVICE {
    DSDKTypes type;
    uint32_t  serial;
    char      firmware[DSDK_MAX_FIRMWARE_NAME_SIZE];
    char      addr[DSDK_MAX_HOST_ADDR_SIZE];
    uint16_t  port;
} DSDK_DEVICE;

typedef struct _DSDK_SYS_PARAMETER {
    uint32_t id;
    uint32_t value;
} DSDK_SYS_PARAMETER;

typedef struct _DSDK_LOG_RECORD {
    uint32_t serial;
    uint32_t user;
    uint16_t event;

    uint16_t year;
    uint8_t  month;
    uint8_t  day;
    uint8_t  hour;
    uint8_t  minute;
    uint8_t  second;
} DSDK_LOG_RECORD;

#define USER_NAME_LENGTH (18)

typedef struct _DSDK_USER_DATA {
    uint32_t    uid;
    uint32_t    card;
    uint32_t    pin;
    char        name[ USER_NAME_LENGTH ];       // null-terminated
    char        surname[ USER_NAME_LENGTH ];    // null-terminated
    uint32_t    schedule;
    uint32_t    template_count;
    int         locked;
} DSDK_USER_DATA;

#define DSDK_FINGER_UNKNOWN (0)
#define DSDK_PALM_LEFT      (100)
#define DSDK_PALM_RIGHT     (101)
#define DSDK_FACE           (200)


#define DSDK_TF_UNKNOWN (0)
#define DSDK_TF_PB_PVS  (2)
#define DSDK_TF_FINGER  (2001)

typedef struct _DSDK_USER_TEMPLATE {
    int size;
    void *data;
    int finger_id;
    int format;
    int id;
} DSDK_USER_TEMPLATE;

typedef struct _DSDK_USER_ACCESS {
    uint32_t serial;
} DSDK_USER_ACCESS;

typedef struct _DSDK_TIME {
    uint16_t year;
    uint8_t month;
    uint8_t day;
    uint8_t hour;
    uint8_t minute;
    uint8_t second;
} DSDK_DATETIME;

/**
  * Diagnostincs parameter ids
  */
#define DSDK_DIAGNOSTICS_KEYBOARD_STATE          (0)
#define DSDK_DIAGNOSTICS_ETHERNET_CTRL_STATE     (1)
#define DSDK_DIAGNOSTICS_BIOMETRIC_READER_STATE  (2)
#define DSDK_DIAGNOSTICS_FRAM_STATE              (3)
#define DSDK_DIAGNOSTICS_FLASH_STATE             (4)
#define DSDK_DIAGNOSTICS_SDRAM_STATE             (5)
#define DSDK_DIAGNOSTICS_LINK_STATE              (6)
#define DSDK_DIAGNOSTICS_IDENT_SERVER_CONNECTION (7)
#define DSDK_DIAGNOSTICS_STUDIO_CONNECTION       (8)
#define DSDK_DIAGNOSTICS_IP_CONFLICT             (9)

typedef struct _DSDK_IO_EVENT {
    uint32_t device;
    uint16_t out;                 // идентификатор периферии
    uint16_t event;               // идентификатор события
    uint16_t start_value;         // активное состояние периферийного выхода
    uint16_t period;              // период переключения
    uint16_t count;               // количество переключений
} DSDK_IO_EVENT;

// события IO
#define IOE_UNKNOWN                   (0)  // не определено
#define IOE_HACK_CASE                 (1)  // взлом корпуса
#define IOE_POWER_SUPPLY_FAILED       (2)  // сбой питания
#define IOE_FIRE_ALARM                (3)  // пожарная тревога
#define IOE_BATTERY_LOW               (4)  // низкий заряд батареи
#define IOE_IDENTIFICATION_SUCCESSED  (5)  // идентификация успешна
#define IOE_IDENTIFICATION_FAILED     (6)  // идентификация неуспешна
#define IOE_WAIT_FINGERPRINT          (7)  // ожидание отпечатка/ладони
#define IOE_HACK_DOOR                 (8)  // взлом двери
#define IOE_USER_BLOCKED              (9)  // пользователь заблокирован
#define IOE_USER_BLOCKED_SCHEDULE     (10) // пользователь заблокирован временным режимом
#define IOE_USER_ANTI_PASSBACK        (11) // попытка двойного прохода пользователем, доступ запрещен
#define IOE_SYSTEM_START              (12) // старт системы
#define IOE_WAIT_WIEGAND              (13) // ожидание карты
#define IOE_IDENT_PROCESSING          (14) // ожидание результата идентификации
#define IOE_WAIT_FINGER_WIEGAND       (15) // ожидание отпечатка по wiegand
#define IOE_USER_BLOCKED_HOLIDAY      (16) // пользователь заблокирован праздником
#define IOE_FREE_EXIT                 (17) // режим свободного прохода


// выходы для настроек IO
#define IOO_UNKNOWN      (0) // не определен
#define IOO_RELAY_1      (1) // встроенное реле 1 или реле БУР 1
#define IOO_RELAY_2      (2) // встроенное реле 2 или реле БУР 2
#define IOO_LED_RED      (3) // красный светодиод
#define IOO_LED_GREEN    (4) // зеленый светодиод
#define IOO_LED_BLUE     (5) // синий светодиод
#define IOO_SPEAKER      (6) // спикер
#define IOO_WIEGAND_1    (7) // wiegand выход 1
#define IOO_WIEGAND_2    (8) // wiegand выход 2
#define IOO_OPTORELAY    (9) // бортовое реле


#define DSDK_BGR_STANDARD    (0)
#define DSDK_BGR_ENTER       (1)
#define DSDK_BGR_EXIT        (2)
#define DSDK_BGR_BUTTON_MODE (3)

#define DSDK_SCHEDULE_DAY_INTERVALS (5)
#define DSDK_SCHEDULE_DAYS          (7)

typedef struct _DSDK_SCHEDULE_INTERVAL {
    uint32_t start_minute; // минуты от начала суток
    uint32_t end_minute;   // минуты от начала суток
} DSDK_SCHEDULE_INTERVAL;

typedef struct _DSDK_SCHEDULE_DAY {
    DSDK_SCHEDULE_INTERVAL intervals[DSDK_SCHEDULE_DAY_INTERVALS];
} DSDK_SCHEDULE_DAY;

typedef struct _DSDK_SCHEDULE {
    uint32_t id;
    DSDK_SCHEDULE_DAY days[DSDK_SCHEDULE_DAYS];
} DSDK_SCHEDULE;


/**
 * Create Device SDK instance
 */
DSDK_HANDLE DEVICESDK5SHARED_EXPORT dsdk_create();
/**
 * Free Device SDK instance
 * @param handle instance
 */
void DEVICESDK5SHARED_EXPORT dsdk_release(DSDK_HANDLE *handle);

/**
 * Search devices
 *
 * int count = 100;
 * DSDK_DEVICE devices[100];
 *
 * result = dsdk_search_devices(handle, devices, &count);
 * if (result != DSDK_ERR_OK)
 *   return;
 *
 * for (int i = 0; i < count; i++) {
 *   ...
 * }
 *
 * @return DSDK_ERR_OK on succeed
 * @return DSDK_ERR_TOO_BIG if found moredevices than *count
 * @return other error on fail
 *
 */
int DEVICESDK5SHARED_EXPORT dsdk_search_devices( DSDK_HANDLE handle, DSDK_DEVICE *devices, int *count );

/**
  * Add new device by type
  */
DSDK_HDEVICE DEVICESDK5SHARED_EXPORT dsdk_add_device( DSDK_HANDLE handle, int type, uint32_t serial );

/**
  * Remove device by id
  */
int DEVICESDK5SHARED_EXPORT dsdk_remove_device( DSDK_HANDLE handle, DSDK_HDEVICE id );

/**
 * Add child device by input for Prox-E
 */
DSDK_HDEVICE DEVICESDK5SHARED_EXPORT dsdk_add_child_device( DSDK_HANDLE handle, DSDK_HDEVICE id, int type, int input );

/**
 * Add child device by serial number for UniPass 2
 */
DSDK_HDEVICE DEVICESDK5SHARED_EXPORT dsdk_add_child_device_by_serial( DSDK_HANDLE handle, DSDK_HDEVICE id, int type, uint32_t serial );

/**
 * Search child devices
 */
int DEVICESDK5SHARED_EXPORT dsdk_search_child( DSDK_HANDLE handle, DSDK_HDEVICE id, DSDK_HDEVICE *newids, int *count );

/**
 * Remove child device
 */
int DEVICESDK5SHARED_EXPORT dsdk_remove_child_device( DSDK_HANDLE handle, DSDK_HDEVICE id, DSDK_HDEVICE child );

/**
  * Connect to device
  */
int DEVICESDK5SHARED_EXPORT dsdk_connect( DSDK_HANDLE handle, DSDK_HDEVICE id, const char *addr, uint16_t port, uint16_t timeout );
int DEVICESDK5SHARED_EXPORT dsdk_reconnect( DSDK_HANDLE handle, DSDK_HDEVICE id );

/**
  * Disconnect from deviceDis
  */
int DEVICESDK5SHARED_EXPORT dsdk_disconnect( DSDK_HANDLE handle, DSDK_HDEVICE id );

/**
  * Initialize device
  */
int DEVICESDK5SHARED_EXPORT dsdk_init_device( DSDK_HANDLE handle, DSDK_HDEVICE id );

/**
  * Reset device to default configuration
  */
int DEVICESDK5SHARED_EXPORT dsdk_reset_device( DSDK_HANDLE handle, DSDK_HDEVICE id );

/**
  * Get device firmware version string
  *
  * @param version - firmware version, null-terminated string
  *
  */
int DEVICESDK5SHARED_EXPORT dsdk_get_firmware_version( DSDK_HANDLE handle, DSDK_HDEVICE id, char *version );

/**
  * Get device network configuration
  *
  * @param addr - ip address, null-terminated string
  *
  */
int DEVICESDK5SHARED_EXPORT dsdk_get_network_config( DSDK_HANDLE handle, DSDK_HDEVICE id, char *addr, uint16_t *port );
/**
 * Get device network configuration
 *
 * @param addr - ip address, null-terminated string
 * @param port - port
 * @param mask - network mask, null-terminated string
 * @param gate - gate ip address, null-terminated string
 * @param mac - mac address, DSDK_MAC_ADDR_SIZE byte size array
 * @return
 */
int DEVICESDK5SHARED_EXPORT dsdk_get_network_config_full( DSDK_HANDLE handle, DSDK_HDEVICE id, char *addr, uint16_t *port, char *mask, char *gate, char *mac );

/**
  * Set device network configuration
  *
  * @param addr - ip address, null-terminated string
  *
  */
int DEVICESDK5SHARED_EXPORT dsdk_set_network_config( DSDK_HANDLE handle, DSDK_HDEVICE id, const char *addr, uint16_t port );

/**
 * Set device network configuration
 *
 * @param addr - ip address, null-terminated string
 * @param port - port
 * @param mask - network mask, null-terminated string
 * @param gate - gate ip address, null-terminated string
 * @param mac - mac address, DSDK_MAC_ADDR_SIZE byte size array
 * @return
 */
int DEVICESDK5SHARED_EXPORT dsdk_set_network_config_full( DSDK_HANDLE handle, DSDK_HDEVICE id, const char *addr, uint16_t port, const char *mask, const char *gate, const char *mac );

/**
 * Set device mode:
 * - local identification mode. Set srv_addr to NULL and srv_port to 0.
 * - server identification mode. Set srv_addr:srv_port to Identification Server address and port
 *
 * @param srv_addr - ip address, null-terminated string or NULL to set local mode
 * @param srv_port - port
 * @return
 */
int DEVICESDK5SHARED_EXPORT dsdk_set_identification_mode(DSDK_HANDLE handle, DSDK_HDEVICE id, const char *srv_addr, uint16_t srv_port );


/**
  * Set time on device
  */
int DEVICESDK5SHARED_EXPORT dsdk_set_time( DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_DATETIME *devtime );

/**
  * Get system device parameters
  */
int DEVICESDK5SHARED_EXPORT dsdk_get_system_parameters( DSDK_HANDLE handle, DSDK_HDEVICE id, DSDK_SYS_PARAMETER *params, int *count );

/**
  * Set system device parameters
  */
int DEVICESDK5SHARED_EXPORT dsdk_set_system_parameters( DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_SYS_PARAMETER *params, int count );

/**
  * Get self-diagnostics information
  */
int DEVICESDK5SHARED_EXPORT dsdk_get_diagnostics(DSDK_HANDLE handle, DSDK_HDEVICE id, DSDK_SYS_PARAMETER *params, int *count );

/**
  * Get input/output configuration
  */
int DEVICESDK5SHARED_EXPORT dsdk_get_io_config(DSDK_HANDLE handle, DSDK_HDEVICE id, DSDK_IO_EVENT *events, int *count );

/**
  * Set input/output configuration
  */
int DEVICESDK5SHARED_EXPORT dsdk_set_io_config( DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_IO_EVENT *events, int count );

/**
  * Update device firmware
  */
int DEVICESDK5SHARED_EXPORT dsdk_update_firmware( DSDK_HANDLE handle, DSDK_HDEVICE id, const void *data, size_t size );

/**
  * Get logs
  */
int DEVICESDK5SHARED_EXPORT dsdk_get_logs(DSDK_HANDLE handle, DSDK_HDEVICE id, int maxcount, DSDK_LOG_RECORD *logs, int *count);

/**
  * Get log cache
  */
int DEVICESDK5SHARED_EXPORT dsdk_get_log_cache(DSDK_HANDLE handle, DSDK_HDEVICE id, int maxcount, DSDK_LOG_RECORD *logs, int *count);

/**
 * Add schedule to device
 * @param id device handler
 * @param schedule schedule data
 * @return DEVERR_OK on success, DeviceError on failure
 */
int DEVICESDK5SHARED_EXPORT dsdk_add_schedule(DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_SCHEDULE *schedule);

/**
 * Remove schedule from device
 * @param id device handler
 * @param schedule schedule data
 * @return DEVERR_OK on success, DeviceError on failure
 */
int DEVICESDK5SHARED_EXPORT dsdk_remove_schedule(DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_SCHEDULE *schedule);

/**
 * Get user count in controller
 * @param id
 * @param count
 * @return
 */
int DEVICESDK5SHARED_EXPORT dsdk_get_user_count(DSDK_HANDLE handle, DSDK_HDEVICE id, uint32_t *count);

/**
  * Add user to device
  *
  * Arguments access and acount are used only for Biosmart Identification Server
  * For other devices it can be set to access=NULL and acount=0.
  *
  */
int DEVICESDK5SHARED_EXPORT dsdk_add_user(DSDK_HANDLE handle, DSDK_HDEVICE id,
                                          const DSDK_USER_DATA *userdata, int tcount,
                                          const DSDK_USER_TEMPLATE *templates,
                                          int acount,
                                          const DSDK_USER_ACCESS *access);

/**
  * Remove user from device
  */
int DEVICESDK5SHARED_EXPORT dsdk_remove_user(DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_USER_DATA *userdata );

/**
  * Block user
  */
int DEVICESDK5SHARED_EXPORT dsdk_block_user(DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_USER_DATA *userdata );

/**
  * Unblock user
  */
int DEVICESDK5SHARED_EXPORT dsdk_unblock_user(DSDK_HANDLE handle, DSDK_HDEVICE id, const DSDK_USER_DATA *userdata );

/**
  * Open relay
  */
int DEVICESDK5SHARED_EXPORT dsdk_open_relay(DSDK_HANDLE handle, DSDK_HDEVICE id);

/**
  * Close relay
  */
int DEVICESDK5SHARED_EXPORT dsdk_close_relay(DSDK_HANDLE handle, DSDK_HDEVICE id);

/**
  * Set background
  */
int DEVICESDK5SHARED_EXPORT dsdk_set_background( DSDK_HANDLE handle, DSDK_HDEVICE id, int mode, const void *data, int size );

/**
  * Scan card id
  */
int DEVICESDK5SHARED_EXPORT dsdk_scan_card(DSDK_HANDLE handle, DSDK_HDEVICE id, uint32_t *card);

/**
  * Scan biometric data
  */
int DEVICESDK5SHARED_EXPORT dsdk_scan_biometric(DSDK_HANDLE handle, DSDK_HDEVICE id, uint16_t *quality, uint8_t **data, size_t *size);
/**
 * Free biometrics data allocated in dsdk_scan_biometric
 */
void DEVICESDK5SHARED_EXPORT dsdk_free_biometric(uint8_t *data);


#ifdef __cplusplus
} // extern "C"
#endif


#endif // DEVICESDK_H
