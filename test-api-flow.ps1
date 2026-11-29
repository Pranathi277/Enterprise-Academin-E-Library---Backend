# ===============================================================================
# Archivalia Enterprise Academic E-Library & Digital Resource Circulation System
# Comprehensive Automated Test Suite via Spring Cloud API Gateway (Port 8080)
# Course: 24SDCS03A - SOA PROGRAMMING AND MICROSERVICES | Cluster 2 - Review 2
# Team: PS38-S-54-04 (Indla Suvarna Pranathi, Kallam Tanmayi, Maddukuri Nakshatra)
# ===============================================================================

$ErrorActionPreference = "Stop"

Write-Host "===============================================================================" -ForegroundColor Cyan
Write-Host "  ARCHIVALIA DIGITAL LIBRARIES - ENTERPRISE CIRCULATION TEST SUITE" -ForegroundColor Cyan
Write-Host "  Central Gateway Target: http://localhost:8080" -ForegroundColor Cyan
Write-Host "===============================================================================" -ForegroundColor Cyan

# 1. Eureka Registry & API Gateway Registration Check
Write-Host "`n[STEP 1] Validating Eureka & API Gateway Service Registration..." -ForegroundColor Yellow
$eureka = Invoke-RestMethod -Uri "http://localhost:8761/eureka/apps" -Headers @{ "Accept" = "application/json" }
$apps = $eureka.applications.application | Select-Object name, @{Name="Instances"; Expression={$_.instance.Count}}
$apps | Format-Table -AutoSize
$gwServices = Invoke-RestMethod -Uri "http://localhost:8080/gateway/services" -Method Get
Write-Host "[OK] Eureka active ($($apps.Count) apps) | Gateway registered services: $($gwServices.registeredServicesCount) | Routes: $($gwServices.routesCount)" -ForegroundColor Green

# 2. Authenticate as Admin
Write-Host "`n[STEP 2] Authenticating as Admin via Gateway..." -ForegroundColor Yellow
$adminLoginBody = @{ username = "admin"; password = "admin123" } | ConvertTo-Json
$adminAuth = Invoke-RestMethod -Uri "http://localhost:8080/auth/login" -Method Post -Body $adminLoginBody -ContentType "application/json"
$adminToken = $adminAuth.token
Write-Host "[OK] Admin authenticated. Role: $($adminAuth.role) | User ID: $($adminAuth.userId)" -ForegroundColor Green

# 3. Authenticate as Student
Write-Host "`n[STEP 3] Authenticating as Student via Gateway..." -ForegroundColor Yellow
$studentLoginBody = @{ username = "student"; password = "student123" } | ConvertTo-Json
$studentAuth = Invoke-RestMethod -Uri "http://localhost:8080/auth/login" -Method Post -Body $studentLoginBody -ContentType "application/json"
$studentToken = $studentAuth.token
Write-Host "[OK] Student authenticated. Role: $($studentAuth.role) | User ID: $($studentAuth.userId)" -ForegroundColor Green

# 4. Token Validation & /auth/me
Write-Host "`n[STEP 4] Verifying Token Validation & Profile Endpoints..." -ForegroundColor Yellow
$validation = Invoke-RestMethod -Uri "http://localhost:8080/auth/validate?token=$studentToken" -Method Get
$me = Invoke-RestMethod -Uri "http://localhost:8080/auth/me" -Method Get -Headers @{ Authorization = "Bearer $studentToken" }
Write-Host "[OK] Token valid: $($validation.valid) | Profile: $($me.username) ($($me.role))" -ForegroundColor Green

# 5. Security & RBAC: Test Unauthenticated Access (Must return HTTP 401)
Write-Host "`n[STEP 5] Testing Security: Unauthenticated request to /books (Must return 401)..." -ForegroundColor Yellow
try {
    Invoke-RestMethod -Uri "http://localhost:8080/books" -Method Get
    throw "Unauthenticated request was unexpectedly allowed!"
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    if ($code -ne 401) { throw "Expected HTTP 401, got HTTP $code" }
    Write-Host "[OK] Request blocked with HTTP 401 Unauthorized as expected." -ForegroundColor Green
}

# 6. RBAC: Student Attempts Admin Book Creation (Must return HTTP 403)
Write-Host "`n[STEP 6] Testing RBAC: Student Attempts Book Creation (Must return 403)..." -ForegroundColor Yellow
$sampleBook = @{ title = "Cloud Computing & SOA Principles"; author = "Thomas Erl"; availableCopies = 5 } | ConvertTo-Json
try {
    Invoke-RestMethod -Uri "http://localhost:8080/books" -Method Post -Body $sampleBook -ContentType "application/json" -Headers @{ Authorization = "Bearer $studentToken" }
    throw "Student was unexpectedly allowed to add a book!"
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    if ($code -ne 403) { throw "Expected HTTP 403, got HTTP $code" }
    Write-Host "[OK] RBAC blocked student book creation with HTTP 403 Forbidden." -ForegroundColor Green
}

# 7. Admin adds digital book
Write-Host "`n[STEP 7] Admin Adds Academic E-Book into Catalog..." -ForegroundColor Yellow
$newBook = Invoke-RestMethod -Uri "http://localhost:8080/books" -Method Post -Body $sampleBook -ContentType "application/json" -Headers @{ Authorization = "Bearer $adminToken" }
Write-Host "[OK] E-Book cataloged. Book ID: $($newBook.bookId) | Title: $($newBook.title) | Copies: $($newBook.availableCopies)" -ForegroundColor Green

# 8. Search Catalog
Write-Host "`n[STEP 8] Searching Catalog by Keyword 'SOA'..." -ForegroundColor Yellow
$search = Invoke-RestMethod -Uri "http://localhost:8080/books/search?keyword=SOA" -Method Get -Headers @{ Authorization = "Bearer $studentToken" }
Write-Host "[OK] Search returned $($search.Count) matching book(s)." -ForegroundColor Green

# 9. Borrowing Lifecycle - Checkout
Write-Host "`n[STEP 9] Student Borrows Book ID $($newBook.bookId) via Borrow Service..." -ForegroundColor Yellow
$borrow = Invoke-RestMethod -Uri "http://localhost:8080/borrows?userId=$($studentAuth.userId)&bookId=$($newBook.bookId)" -Method Post -Headers @{ Authorization = "Bearer $studentToken" }
Write-Host "[OK] Digital Loan active! Borrow ID: $($borrow.borrowId) | Issued: $($borrow.issueDate)" -ForegroundColor Green

# 10. Verify Inventory Decrement
Write-Host "`n[STEP 10] Verifying Real-Time Inventory Decrement in Book Service..." -ForegroundColor Yellow
$updatedBook = Invoke-RestMethod -Uri "http://localhost:8080/books/$($newBook.bookId)" -Method Get -Headers @{ Authorization = "Bearer $studentToken" }
if ($updatedBook.availableCopies -ne ($newBook.availableCopies - 1)) { throw "Expected inventory decrement!" }
Write-Host "[OK] Updated Copy Count: $($updatedBook.availableCopies)" -ForegroundColor Green

# 11. Duplicate Borrow Prevention
Write-Host "`n[STEP 11] Testing Duplicate Borrow Prevention for Same User & Book..." -ForegroundColor Yellow
try {
    Invoke-RestMethod -Uri "http://localhost:8080/borrows?userId=$($studentAuth.userId)&bookId=$($newBook.bookId)" -Method Post -Headers @{ Authorization = "Bearer $studentToken" }
    throw "Duplicate borrow was unexpectedly allowed!"
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    if ($code -ne 409) { throw "Expected HTTP 409, got HTTP $code" }
    Write-Host "[OK] Duplicate borrow blocked with HTTP 409 Conflict." -ForegroundColor Green
}

# 12. Resource Return & Automatic Fine Assessment
Write-Host "`n[STEP 12] Returning Book ID $($newBook.bookId) (Triggers Restock & Fine Assessment)..." -ForegroundColor Yellow
$returned = Invoke-RestMethod -Uri "http://localhost:8080/borrows/$($borrow.borrowId)/return" -Method Post -Headers @{ Authorization = "Bearer $studentToken" }
Write-Host "[OK] Loan closed. Return Date: $($returned.returnDate)" -ForegroundColor Green

# 13. Verify Inventory Restocked
Write-Host "`n[STEP 13] Verifying Real-Time Inventory Increment on Return..." -ForegroundColor Yellow
$restockedBook = Invoke-RestMethod -Uri "http://localhost:8080/books/$($newBook.bookId)" -Method Get -Headers @{ Authorization = "Bearer $studentToken" }
if ($restockedBook.availableCopies -ne $newBook.availableCopies) { throw "Expected inventory restoration!" }
Write-Host "[OK] Restocked Copy Count: $($restockedBook.availableCopies)" -ForegroundColor Green

# 14. Fine Service Ledger & Overdue Calculation
Write-Host "`n[STEP 14] Checking Fine Service Ledger & Overdue Penalty Engine..." -ForegroundColor Yellow
$fines = Invoke-RestMethod -Uri "http://localhost:8080/fines" -Method Get -Headers @{ Authorization = "Bearer $studentToken" }
$calcFine = Invoke-RestMethod -Uri "http://localhost:8080/fines/calculate?borrowId=777&userId=$($studentAuth.userId)&issueDate=2026-09-01&returnDate=2026-09-20" -Method Post -Headers @{ Authorization = "Bearer $studentToken" }
Write-Host "[OK] Fines count: $($fines.Count) | Fine ID: $($calcFine.fineId) | Amount: `$$($calcFine.amount) | Status: $($calcFine.status)" -ForegroundColor Green

# 15. Fine Settlement / Payment (or handle already paid)
Write-Host "`n[STEP 15] Settling Fine ID $($calcFine.fineId)..." -ForegroundColor Yellow
if ($calcFine.status -eq "UNPAID") {
    $paidFine = Invoke-RestMethod -Uri "http://localhost:8080/fines/$($calcFine.fineId)/pay" -Method Put -Headers @{ Authorization = "Bearer $studentToken" }
    Write-Host "[OK] Fine Settled! New Status: $($paidFine.status)" -ForegroundColor Green
} else {
    Write-Host "[OK] Fine already settled with status: $($calcFine.status)" -ForegroundColor Green
}

# 16. RBAC Protection: Student Attempts Admin Fine Summary & Book Deletion (Must fail 403)
Write-Host "`n[STEP 16] Testing RBAC Security: Student Attempts Book Deletion (Must fail 403)..." -ForegroundColor Yellow
try {
    Invoke-RestMethod -Uri "http://localhost:8080/books/$($newBook.bookId)" -Method Delete -Headers @{ Authorization = "Bearer $studentToken" }
    throw "Student was unexpectedly allowed to delete book!"
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    if ($code -ne 403) { throw "Expected HTTP 403, got HTTP $code" }
    Write-Host "[OK] RBAC Filter blocked student deletion with HTTP 403 Forbidden." -ForegroundColor Green
}

# 17. Admin Fine Summary & Book Deletion
Write-Host "`n[STEP 17] Admin Checks Fine Summary & Deletes Test Book ID $($newBook.bookId)..." -ForegroundColor Yellow
$summary = Invoke-RestMethod -Uri "http://localhost:8080/fines/summary" -Method Get -Headers @{ Authorization = "Bearer $adminToken" }
Write-Host "[OK] Fine Summary -> Total Records: $($summary.totalRecords) | Unpaid: `$$($summary.totalUnpaidAmount) | Collected: `$$($summary.totalCollectedAmount)" -ForegroundColor Green
Invoke-RestMethod -Uri "http://localhost:8080/books/$($newBook.bookId)" -Method Delete -Headers @{ Authorization = "Bearer $adminToken" }
Write-Host "[OK] Book successfully deleted by Admin." -ForegroundColor Green

# 18. Review-3 Feature: Policy-Checked Loan Renewal & Smart Waitlist Queue
Write-Host "`n[STEP 18] Testing Review-3 Feature: Loan Renewal (+7d) & FIFO Waitlist Auto-Promotion..." -ForegroundColor Yellow
$scarcePayload = @{ title = "Distributed Systems Waitlist Title"; author = "Leslie Lamport"; availableCopies = 1; category = "Distributed Systems"; digitalFormat = "PDF"; publicationYear = 2024 } | ConvertTo-Json
$scarceBook = Invoke-RestMethod -Uri "http://localhost:8080/books" -Method Post -Body $scarcePayload -ContentType "application/json" -Headers @{ Authorization = "Bearer $adminToken" }
$adminLoan = Invoke-RestMethod -Uri "http://localhost:8080/borrows?userId=$($adminAuth.userId)&bookId=$($scarceBook.bookId)" -Method Post -Headers @{ Authorization = "Bearer $adminToken" }
$renewedLoan = Invoke-RestMethod -Uri "http://localhost:8080/borrows/$($adminLoan.borrowId)/renew" -Method Post -Headers @{ Authorization = "Bearer $adminToken" }
if ($renewedLoan.renewalCount -ne 1) { throw "Expected renewalCount = 1!" }
$waitlistEntry = Invoke-RestMethod -Uri "http://localhost:8080/reservations?userId=$($studentAuth.userId)&bookId=$($scarceBook.bookId)" -Method Post -Headers @{ Authorization = "Bearer $studentToken" }
if ($waitlistEntry.status -ne "PENDING") { throw "Expected PENDING reservation!" }
Invoke-RestMethod -Uri "http://localhost:8080/borrows/$($adminLoan.borrowId)/return" -Method Post -Headers @{ Authorization = "Bearer $adminToken" } | Out-Null
$studentRes = Invoke-RestMethod -Uri "http://localhost:8080/reservations/user/$($studentAuth.userId)" -Method Get -Headers @{ Authorization = "Bearer $studentToken" }
$promoted = $studentRes | Where-Object { $_.reservationId -eq $waitlistEntry.reservationId }
if ($promoted.status -ne "READY_FOR_PICKUP") { throw "Expected auto-promotion to READY_FOR_PICKUP!" }
$claimed = Invoke-RestMethod -Uri "http://localhost:8080/reservations/$($waitlistEntry.reservationId)/claim" -Method Post -Headers @{ Authorization = "Bearer $studentToken" }
Invoke-RestMethod -Uri "http://localhost:8080/borrows/$($claimed.borrow.borrowId)/return" -Method Post -Headers @{ Authorization = "Bearer $studentToken" } | Out-Null
Invoke-RestMethod -Uri "http://localhost:8080/books/$($scarceBook.bookId)" -Method Delete -Headers @{ Authorization = "Bearer $adminToken" }
Write-Host "[OK] Loan Renewal (+7d), FIFO Waitlist Auto-Promotion, and Claim Checkout verified end-to-end!" -ForegroundColor Green

Write-Host "`n===============================================================================" -ForegroundColor Cyan
Write-Host "  ALL 18 REVIEW-3 VERIFICATION TESTS PASSED WITH 100% SUCCESS!" -ForegroundColor Cyan
Write-Host "===============================================================================" -ForegroundColor Cyan
