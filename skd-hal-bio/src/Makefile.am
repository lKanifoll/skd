bin_PROGRAMS = \
  skd_hal_bio

AM_CXXFLAGS = \
  $(all_includes) \
  -std=c++14

skd_hal_bio_SOURCES = \
  main.cpp \
  advanced/entry_point.hpp \
  runtime/task_config.cpp runtime/task_config.h \
  runtime/locale.hpp \
  bio_common.cpp bio_common.h \
  vendors/biosmart.cpp vendors/biosmart.hpp \
  mqtt_client.hpp \
  redis_client.hpp \
  hw_enumerator.hpp
