#ifndef DEVICESDKDEFS_H
#define DEVICESDKDEFS_H

#if defined(_MSVC_) || defined(__MSVC__)
#pragma warning(disable: 4251)
#pragma warning(disable: 4275)
#endif

#include <cstdint>
#include <ctime>
#include <map>

#if defined(_MSVC_) || defined(__MSVC__)
#define METHOD_OVERRIDE
#define METHOD_FINAL
#else
#define METHOD_OVERRIDE override
#define METHOD_FINAL final
#endif

namespace devicesdk {

typedef uint32_t DEVICE_SERIAL;
typedef std::map< devicesdk::DEVICE_SERIAL, uint32_t > DEVICE_USER_COUNT;
typedef std::map< devicesdk::DEVICE_SERIAL, uint32_t > DEVICE_TEMPLATE_COUNT;

const int MAC_ADDR_LENGTH( 6 );

enum ConnectionState {
    Disconnected = 0,
    Connecting,
    Connected
};

enum DeviceError {
    DEVERR_OK = 0,
    DEVERR_TIMEOUT,
    DEVERR_NOT_OPENED,
    DEVERR_COMMAND_ERROR,
    DEVERR_INVALID_ARGUMENT,
    DEVERR_UNKNOWN_ERROR,
    DEVERR_TRY_AGAIN,
    DEVERR_NOT_FOUND,
    DEVERR_NOT_CONNECTED,
    DEVERR_INVALID_PACKET,
    DEVERR_TOO_BIG,
    DEVERR_UNSUPPORTED,
    DEVERR_MEM,
    DEVERR_CONNECTION_ERROR,
    DEVERR_BUSY,
    DEVERR_LICENCE,
    DEVERR_CHILD_NOT_FOUND,
    DEVERR_EXISTS
};

const uint8_t CMD_STATUS_OK             = 0x00;
const uint8_t CMD_STATUS_ERROR          = 0x01;
const uint8_t CMD_STATUS_BUSY           = 0x02;
const uint8_t CMD_STATUS_NO_COMMAND     = 0xAA;
const uint8_t CMD_STATUS_TIMEOUT        = 0xF0;
const uint8_t CMD_STATUS_SIZE_ERROR     = 0xF1;

struct LOG_RECORD
{
    uint32_t device;
    uint32_t user;
    uint16_t  event;

    uint16_t year;
    uint8_t month;
    uint8_t day;
    uint8_t hour;
    uint8_t minute;
    uint8_t second;

    LOG_RECORD() :
        device(0),
        user(0),
        event(0),
        year(0),
        month(0),
        day(0),
        hour(0),
        minute(0),
        second(0)
    {
    }
};

struct IO_EVENT {
    uint32_t device;
    uint16_t out;                 // идентификатор периферии
    uint16_t event;               // идентификатор события
    uint16_t start_value;         // активное состояние периферийного выхода
    uint16_t period;              // период переключения
    uint16_t count;               // количество переключений
    IO_EVENT( uint32_t _d = 0, uint16_t _o = 0, uint16_t _e = 0, uint16_t _sv = 0, uint16_t _p = 0, uint16_t _c = 0 ) :
        device( _d ),
        out( _o ),
        event( _e ),
        start_value( _sv ),
        period( _p ),
        count( _c )
    {
    }
};

enum BACKGROUND {
    BGR_STANDARD    = 0,
    BGR_ENTER       = 1,
    BGR_EXIT        = 2,
    BGR_BUTTON_MODE = 3
};

enum Diagnostics {
    DIAGNOSTICS_KEYBOARD_STATE = 0,
    DIAGNOSTICS_ETHERNET_CTRL_STATE,
    DIAGNOSTICS_BIOMETRIC_READER_STATE,
    DIAGNOSTICS_FRAM_STATE,
    DIAGNOSTICS_FLASH_STATE,
    DIAGNOSTICS_SDRAM_STATE,
    DIAGNOSTICS_LINK_STATE,
    DIAGNOSTICS_IDENT_SERVER_CONNECTION,
    DIAGNOSTICS_STUDIO_CONNECTION,
    DIAGNOSTICS_IP_CONFLICT
};

} // namespace devicesdk

#endif // DEVICESDKDEFS_H
