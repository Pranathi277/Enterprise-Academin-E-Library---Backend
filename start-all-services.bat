@echo off
title Archivalia Digital Library - Launch All Services
echo ===============================================================================
echo   Archivalia Digital Libraries - Enterprise Academic E-Library System
echo   Team: PS38-S-54-04 | Course: 24SDCS03A - SOA PROGRAMMING AND MICROSERVICES
echo ===============================================================================
echo.

cd /d "%~dp0"

echo [1/7] Launching Eureka Discovery Server (Port 8761)...
start "1. Eureka Server [8761]" cmd /k "cd eureka-server && mvn spring-boot:run"
echo Waiting 15 seconds for Eureka Server to initialize...
timeout /t 15 /nobreak >nul

echo [2/7] Launching Auth Service (Port 8090)...
start "2. Auth Service [8090]" cmd /k "cd auth-service && mvn spring-boot:run"

echo [3/7] Launching Book Service (Port 8081)...
start "3. Book Service [8081]" cmd /k "cd book-service && mvn spring-boot:run"

echo [4/7] Launching Fine Service (Port 8083)...
start "4. Fine Service [8083]" cmd /k "cd fine-service && mvn spring-boot:run"

echo [5/7] Launching Borrow Service (Port 8082)...
start "5. Borrow Service [8082]" cmd /k "cd borrow-service && mvn spring-boot:run"

echo Waiting 15 seconds for microservices to register with Eureka...
timeout /t 15 /nobreak >nul

echo [6/7] Launching Spring Cloud API Gateway (Port 8080)...
start "6. API Gateway [8080]" cmd /k "cd api-gateway && mvn spring-boot:run"

echo [7/7] Launching React + Vite Frontend (Port 5173)...
start "7. Frontend UI [5173]" cmd /k "cd frontend && npm run dev"

echo.
echo ===============================================================================
echo   All 6 microservices + Frontend UI have been launched!
echo   Frontend Web App : http://localhost:5173
echo   Eureka Dashboard : http://localhost:8761
echo   API Gateway      : http://localhost:8080
echo   Run test script  : powershell -ExecutionPolicy Bypass -File test-api-flow.ps1
echo ===============================================================================
pause
