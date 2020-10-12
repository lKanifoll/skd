/**
 * @file     locale.hpp
 * @brief    String constants localization
 * @details  ...
 *  Copyright (c) 2019 RVI
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include "advanced/entry_point.hpp"
#include "runtime/task_config.h"

#include <string>
#include <unordered_map>

//-------------------------------------------------------------------------------------------------
namespace locale
{

//-------------------------------------------------------------------------------------------------
class LangFormatter
{
public:
  struct Message
  {
    const char* eng = nullptr;
    const char* rus = nullptr;
  };

  enum class Lang
  {
    Eng = 0,
    Rus = 1,
  };

public:
  LangFormatter()
  {
    if ("rus" == RootEntry::Instance()->Settings().Locale)
      CurrLang = Lang::Rus;

    Init();
  };
  ~LangFormatter() = default;

  void Init()
  {
    Message m;

    m.eng = "Lost connection with the device";
    m.rus = "Потеряна связь с устройством";
    AddMessage(m);

    m.eng = "Tamper is detected";
    m.rus = "Вскрытие корпуса";
    AddMessage(m);

    m.eng = "Power failure is detected";
    m.rus = "Ошибка питания";
    AddMessage(m);

    m.eng = "Unknown state";
    m.rus = "Неизвестное состояние";
    AddMessage(m);

    m.eng = "Short Circuit";
    m.rus = "Короткое замыкание";
    AddMessage(m);

    m.eng = "Line Break";
    m.rus = "Обрыв линии";
    AddMessage(m);

    m.eng = "Starting the update process";
    m.rus = "Начало процесса обновления";
    AddMessage(m);

    m.eng = "Checking the update file";
    m.rus = "Проверка файла обновления";
    AddMessage(m);

    m.eng = "Switching to the bootloader";
    m.rus = "Переключение в режим загрузчика";
    AddMessage(m);

    m.eng = "Checking the bootloader version";
    m.rus = "Проверка версии загрузчика";
    AddMessage(m);

    m.eng = "Checking the firmware compatibility";
    m.rus = "Проверка совместимости файла обновления";
    AddMessage(m);

    m.eng = "Erasing the memory";
    m.rus = "Стирание памяти";
    AddMessage(m);

    m.eng = "Uploading the firmware";
    m.rus = "Загрузка ПО в контроллер";
    AddMessage(m);

    m.eng = "Switching to the new application";
    m.rus = "Запуск новой программы";
    AddMessage(m);

    m.eng = "Update complete";
    m.rus = "Обновление завершено";
    AddMessage(m);

    m.eng = "Checking the update file failed";
    m.rus = "Ошибка проверки файла обновления";
    AddMessage(m);

    m.eng = "Checking the bootloader version failed";
    m.rus = "Ошибка проверки версии загрузчика";
    AddMessage(m);

    m.eng = "Checking the firmware compatibility failed";
    m.rus = "Ошибка совместимости файла обновления";
    AddMessage(m);

    m.eng = "Erasing the memory failed";
    m.rus = "Ошибка стирания памяти";
    AddMessage(m);

    m.eng = "Uploading the firmware failed";
    m.rus = "Ошибка загрузки ПО в контроллер";
    AddMessage(m);

    m.eng = "Switching to the new application failed";
    m.rus = "Ошибка запуска новой программы";
    AddMessage(m);

    m.eng = "Undefined vendor";
    m.rus = "Неизвестный производитель";
    AddMessage(m);

    m.eng = "Undefined device";
    m.rus = "Неизвестное устройство";
    AddMessage(m);

    m.eng = "__________";
    m.rus = "__________";
    AddMessage(m);
  }

  const char* Format(const char* eng)
  {
    switch (CurrLang)
    {
    case Lang::Eng:
      return eng;
    case Lang::Rus:
      return Dictionary[eng].rus ? Dictionary[eng].rus : eng;
    }
    return eng;
  }

protected:
  void AddMessage(Message& m)
  {
    Dictionary[m.eng] = m;
    m = {};
  }

private:
  const char* Eng;
  const char* Rus;
  std::unordered_map<std::string, Message> Dictionary;
  Lang CurrLang = Lang::Eng;
};

//-------------------------------------------------------------------------------------------------
static inline const char* formatter(const char* str)
{
  return EntryPoint<locale::LangFormatter>::Instance()->Format(str);
}

//-------------------------------------------------------------------------------------------------
namespace literals
{
static const char* operator"" _locale(const char* str, size_t size)
{
  return formatter(str);
}
} // namespace literals

//-------------------------------------------------------------------------------------------------
} // namespace locale

//-------------------------------------------------------------------------------------------------
using namespace locale::literals;

//-------------------------------------------------------------------------------------------------
