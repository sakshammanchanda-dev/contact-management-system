@echo off
cd /d "%~dp0"
gcc -std=c99 -Wall -Wextra -O2 -o cms.exe src\auth_main.c src\contact.c src\str.c
if errorlevel 1 (
    echo Build failed. Check that GCC ^(MinGW or MSYS2^) is installed and on your PATH.
    exit /b 1
)
echo Built cms.exe
