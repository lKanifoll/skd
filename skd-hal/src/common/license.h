/**
 * @file     license.h
 * @brief
 * @details  Copyright (c) 2020 RUBEZH
 * @author   a.shumov (shumovag@rvigroup.ru)
 * @since
 */
//-------------------------------------------------------------------------------------------------
#pragma once

//-------------------------------------------------------------------------------------------------
#include <string>

//-------------------------------------------------------------------------------------------------
std::string GetBCMSerialNumber();
bool CheckLicense(const std::string& serial, const std::string& license, const std::string& signature);

//-------------------------------------------------------------------------------------------------
