bin_PROGRAMS = \
  skd_hal_bio

AM_CXXFLAGS = \
  $(all_includes) \
  -std=c++14

skd_hal_bio_SOURCES = \
  main.cpp \
  common/entry_point.hpp \
  common/task_config.cpp common/task_config.h \
  common/locale.hpp \
  bio_common.cpp bio_common.h \
  vendors/biosmart.cpp vendors/biosmart.hpp \
  mqtt_client.hpp \
  redis_client.hpp \
  hw_enumerator.hpp
