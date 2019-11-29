#!/usr/bin/python3

import re

If = open("vendors-config-base.json")
LIST = list(If)


def GetSubValue(name, idx):
    for i in range(idx, 0, -1):
        line = LIST[i-1].strip()
        SubValue = re.findall('"' + name + '"', line)
        if SubValue:
            SubValue = re.findall('(.*):(.*)"(.*)"(.*)', line) + \
                re.findall("(.*):(.*)'(.*)'(.*)", line)
            if SubValue and SubValue[0] and SubValue[0][2]:
                return SubValue[0][2]


Of = open("vendors-config.json", "w")
for i, line in enumerate(LIST):
    SubName = re.findall("%(\S*)%", line)
    if SubName:
        SubValue = GetSubValue(SubName[0], i)
        if SubValue:
            Of.write(line.replace('%' + SubName[0] + '%', SubValue))
            continue

    Of.write(line)

Of.close()
