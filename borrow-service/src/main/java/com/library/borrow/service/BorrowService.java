package com.library.borrow.service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

import com.library.borrow.dto.BookResponse;
import com.library.borrow.dto.FineResponse;
import com.library.borrow.entity.Borrow;
import com.library.borrow.entity.Reservation;
import com.library.borrow.exception.ResourceNotFoundException;
import com.library.borrow.exception.ServiceUnavailableException;
import com.library.borrow.repository.BorrowRepository;
import com.library.borrow.repository.ReservationRepository;
import com.library.borrow.security.JwtUtil;

import jakarta.servlet.http.HttpServletRequest;

@Service
public class BorrowService {

    private static final Logger log = LoggerFactory.getLogger(BorrowService.class);

    private final BorrowRepository borrowRepository;
    private final ReservationRepository reservationRepository;
    private final RestClient restClient;
    private final HttpServletRequest request;
    private final JwtUtil jwtUtil;

    @Value("${book.service.url:http://book-service}")
    private String bookServiceUrl;

    @Value("${fine.service.url:http://fine-service}")
    private String fineServiceUrl;

    @Value("${borrow.loan-period-days:7}")
    private int loanPeriodDays = 7;

    @Value("${borrow.max-renewals:1}")
    private int maxRenewals = 1;

    @Value("${reservation.hold-hours:48}")
    private int holdHours = 48;

    public BorrowService(
            BorrowRepository borrowRepository,
            RestClient restClient,
            HttpServletRequest request,
            JwtUtil jwtUtil) {
        this(borrowRepository, null, restClient, request, jwtUtil);
    }

    @Autowired
    public BorrowService(
            BorrowRepository borrowRepository,
            ReservationRepository reservationRepository,
            RestClient restClient,
            HttpServletRequest request,
            JwtUtil jwtUtil) {
        this.borrowRepository = borrowRepository;
        this.reservationRepository = reservationRepository;
        this.restClient = restClient;
        this.request = request;
        this.jwtUtil = jwtUtil;
    }

    private String getToken() {
        try {
            if (request != null) {
                String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);
                if (authHeader != null && authHeader.startsWith("Bearer ")) {
                    return authHeader;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private String getCorrelationId() {
        try {
            if (request != null) {
                return request.getHeader("X-Correlation-Id");
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private boolean isAdmin() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
    }

    private void enforceUserOwnership(Long targetUserId) {
        if (isAdmin()) {
            return;
        }
        String bearer = getToken();
        if (bearer != null) {
            Long tokenUserId = jwtUtil.extractUserId(bearer.substring(7));
            if (tokenUserId != null && !tokenUserId.equals(targetUserId)) {
                throw new AccessDeniedException("Forbidden: Users may only manage their own borrow transactions.");
            }
        }
    }

    @Transactional
    public Borrow borrowBook(Long userId, Long bookId) {
        if (userId == null || userId <= 0 || bookId == null || bookId <= 0) {
            throw new IllegalArgumentException("userId and bookId must be positive numbers.");
        }

        enforceUserOwnership(userId);

        List<Borrow> activeLoans = borrowRepository.findByUserIdAndBookIdAndReturnDateIsNull(userId, bookId);
        if (!activeLoans.isEmpty()) {
            throw new IllegalStateException("User already has an active loan for Book ID " + bookId
                    + " (Borrow ID: " + activeLoans.get(0).getBorrowId() + ")");
        }

        String token = getToken();
        String correlationId = getCorrelationId();

        BookResponse book = invokeBookStockEndpoint(
                bookServiceUrl + "/books/" + bookId + "/borrow-copy",
                token,
                correlationId);

        if (book == null) {
            throw new ResourceNotFoundException("Book not found with ID: " + bookId);
        }

        LocalDate today = LocalDate.now();
        Borrow borrow = new Borrow();
        borrow.setUserId(userId);
        borrow.setBookId(bookId);
        borrow.setIssueDate(today);
        borrow.setDueDate(today.plusDays(loanPeriodDays));
        borrow.setReturnDate(null);
        borrow.setRenewalCount(0);

        try {
            return borrowRepository.save(borrow);
        } catch (RuntimeException ex) {
            // Saga compensation: restore book copy if borrow persistence fails
            try {
                invokeBookStockEndpoint(
                        bookServiceUrl + "/books/" + bookId + "/return-copy",
                        token,
                        correlationId);
            } catch (Exception compensationEx) {
                log.error("Failed Saga stock compensation for bookId {}: {}", bookId, compensationEx.getMessage());
            }
            throw ex;
        }
    }

    public List<Borrow> getAllBorrows() {
        return borrowRepository.findAll();
    }

    public List<Borrow> getBorrowsByUserId(Long userId) {
        enforceUserOwnership(userId);
        return borrowRepository.findByUserId(userId);
    }

    public List<Borrow> getActiveBorrows() {
        return borrowRepository.findByReturnDateIsNull();
    }

    public Borrow getBorrowById(Long borrowId) {
        return borrowRepository.findById(borrowId)
                .orElseThrow(() -> new ResourceNotFoundException("Borrow record not found with ID: " + borrowId));
    }

    @Transactional
    public Borrow renewBorrow(Long borrowId) {
        Borrow borrow = getBorrowById(borrowId);
        enforceUserOwnership(borrow.getUserId());

        if (borrow.getReturnDate() != null) {
            throw new IllegalStateException("Cannot renew a loan that has already been returned.");
        }

        int currentRenewals = borrow.getRenewalCount();
        if (currentRenewals >= maxRenewals) {
            throw new IllegalStateException("Maximum renewal limit (" + maxRenewals + ") reached for Loan #" + borrowId);
        }

        String token = getToken();
        String correlationId = getCorrelationId();

        // Cross-service policy check: block renewal if user has unpaid fines
        try {
            var fineReq = restClient.get().uri(fineServiceUrl + "/fines/user/" + borrow.getUserId());
            if (token != null) {
                fineReq.header(HttpHeaders.AUTHORIZATION, token);
            }
            if (correlationId != null) {
                fineReq.header("X-Correlation-Id", correlationId);
            }
            FineResponse[] userFines = fineReq.retrieve().body(FineResponse[].class);
            if (userFines != null) {
                for (FineResponse f : userFines) {
                    if ("UNPAID".equalsIgnoreCase(f.getStatus())) {
                        throw new IllegalStateException(
                                "Cannot renew loan: user has unpaid overdue fines. Please settle fines first.");
                    }
                }
            }
        } catch (IllegalStateException ex) {
            throw ex;
        } catch (Exception e) {
            log.warn("Fine-service check skipped during renewal for borrowId {}: {}", borrowId, e.getMessage());
        }

        // Waitlist policy check: block renewal if another scholar is waiting for this title
        if (reservationRepository != null) {
            List<Reservation> waitingQueue = reservationRepository.findByBookIdAndStatusInOrderByCreatedAtAsc(
                    borrow.getBookId(), List.of("PENDING", "READY_FOR_PICKUP"));
            boolean otherWaiting = waitingQueue.stream()
                    .anyMatch(r -> !r.getUserId().equals(borrow.getUserId()));
            if (otherWaiting) {
                throw new IllegalStateException(
                        "Cannot renew loan: another scholar is currently waiting in the reservation queue for this resource.");
            }
        }

        LocalDate baseDue = borrow.getDueDate() != null ? borrow.getDueDate() : borrow.getIssueDate().plusDays(loanPeriodDays);
        borrow.setDueDate(baseDue.plusDays(loanPeriodDays));
        borrow.setRenewalCount(currentRenewals + 1);
        return borrowRepository.save(borrow);
    }

    @Transactional
    public Borrow returnBook(Long borrowId) {
        String token = getToken();
        String correlationId = getCorrelationId();

        Borrow borrow = getBorrowById(borrowId);
        enforceUserOwnership(borrow.getUserId());

        if (borrow.getReturnDate() != null) {
            throw new IllegalStateException("Book was already returned on: " + borrow.getReturnDate());
        }

        invokeBookStockEndpoint(
                bookServiceUrl + "/books/" + borrow.getBookId() + "/return-copy",
                token,
                correlationId);

        borrow.setReturnDate(LocalDate.now());
        Borrow savedBorrow = borrowRepository.save(borrow);

        // Assess overdue fine using effective start date accounting for approved renewals
        try {
            LocalDate effectiveIssueForFine = savedBorrow.getDueDate() != null
                    ? savedBorrow.getDueDate().minusDays(loanPeriodDays)
                    : savedBorrow.getIssueDate();
            String fineUrl = String.format("%s/fines/calculate?borrowId=%d&userId=%d&issueDate=%s&returnDate=%s",
                    fineServiceUrl,
                    savedBorrow.getBorrowId(),
                    savedBorrow.getUserId(),
                    effectiveIssueForFine,
                    savedBorrow.getReturnDate());

            var fineReq = restClient.post().uri(fineUrl);
            if (token != null) {
                fineReq.header(HttpHeaders.AUTHORIZATION, token);
            }
            if (correlationId != null) {
                fineReq.header("X-Correlation-Id", correlationId);
            }
            FineResponse fine = fineReq.retrieve().body(FineResponse.class);
            if (fine != null) {
                log.info("Fine assessment completed for borrowId {}: amount={}, status={}",
                        savedBorrow.getBorrowId(), fine.getAmount(), fine.getStatus());
            }
        } catch (Exception e) {
            log.warn("Could not contact fine-service for borrowId {}: {}", savedBorrow.getBorrowId(), e.getMessage());
        }

        // Auto-promote next scholar in FIFO reservation waitlist when copy is restocked
        if (reservationRepository != null) {
            List<Reservation> pending = reservationRepository.findByBookIdAndStatusOrderByCreatedAtAsc(
                    savedBorrow.getBookId(), "PENDING");
            if (!pending.isEmpty()) {
                Reservation next = pending.get(0);
                next.setStatus("READY_FOR_PICKUP");
                next.setReadyAt(LocalDateTime.now());
                next.setExpiresAt(LocalDateTime.now().plusHours(holdHours));
                reservationRepository.save(next);
                log.info("Promoted reservation #{} (userId={}) to READY_FOR_PICKUP for bookId={}",
                        next.getReservationId(), next.getUserId(), savedBorrow.getBookId());
            }
        }

        return savedBorrow;
    }

    private BookResponse invokeBookStockEndpoint(String uri, String token, String correlationId) {
        try {
            var req = restClient.post().uri(uri);
            if (token != null) {
                req.header(HttpHeaders.AUTHORIZATION, token);
            }
            if (correlationId != null) {
                req.header("X-Correlation-Id", correlationId);
            }
            return req.retrieve().body(BookResponse.class);
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResourceNotFoundException("Book not found in book-service.");
        } catch (HttpClientErrorException.Conflict | HttpClientErrorException.BadRequest ex) {
            throw new IllegalStateException(ex.getResponseBodyAsString());
        } catch (ResourceAccessException ex) {
            throw new ServiceUnavailableException("book-service is currently unavailable. Please try again shortly.", ex);
        }
    }
}
