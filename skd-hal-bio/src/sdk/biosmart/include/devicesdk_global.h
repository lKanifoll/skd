#ifndef DEVICESDK_GLOBAL_H
#define DEVICESDK_GLOBAL_H

#if defined(__linux__) || defined(__linux)
#  define OS_LINUX
#elif !defined(SAG_COM) && (!defined(WINAPI_FAMILY) || WINAPI_FAMILY==WINAPI_FAMILY_DESKTOP_APP) && (defined(WIN64) || defined(_WIN64) || defined(__WIN64__))
#  define OS_WIN
#elif !defined(SAG_COM) && (defined(WIN32) || defined(_WIN32) || defined(__WIN32__) || defined(__NT__))
#  define OS_WIN
#endif

#ifdef OS_LINUX
#   if defined(DEVICESDK5_LIBRARY)
#       define DEVICESDK5SHARED_EXPORT __attribute__((visibility("default")))
#   else
#       define DEVICESDK5SHARED_EXPORT __attribute__((visibility("default")))
#   endif
#elif defined(OS_WIN)
#   if defined(DEVICESDK5_LIBRARY)
#       define DEVICESDK5SHARED_EXPORT __declspec(dllexport)
#   else
#       define DEVICESDK5SHARED_EXPORT __declspec(dllimport)
#   endif
#endif

#endif // DEVICESDK_GLOBAL_H
