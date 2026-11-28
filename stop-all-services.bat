@echo off
title Archivalia Digital Library - Stop All Services
echo Stopping all Archivalia microservice instances (Ports: 8761, 8080, 8090, 8081, 8082, 8083)...

for %%P in (8761 8080 8090 8081 8082 8083 8084) do (
    for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":%%P" ^| findstr "LISTENING"') do (
        echo Killing PID %%a on port %%P...
        taskkill /F /PID %%a >nul 2>&1
    )
)

echo All services stopped successfully!
pause
