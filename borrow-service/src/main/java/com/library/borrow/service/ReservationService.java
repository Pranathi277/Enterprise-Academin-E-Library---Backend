package com.library.borrow.service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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
import com.library.borrow.entity.Borrow;
import com.library.borrow.entity.Reservation;
import com.library.borrow.exception.ResourceNotFoundException;
import com.library.borrow.exception.ServiceUnavailableException;
import com.library.borrow.repository.BorrowRepository;
import com.library.borrow.repository.ReservationRepository;
import com.library.borrow.security.JwtUtil;

import jakarta.servlet.http.HttpServletRequest;

@Service
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final BorrowRepository borrowRepository;
    private final BorrowService borrowService;
    private final RestClient restClient;
    private final HttpServletRequest request;
    private final JwtUtil jwtUtil;

    @Value("${book.service.url:http://book-service}")
    private String bookServiceUrl;

    public ReservationService(
            ReservationRepository reservationRepository,
            BorrowRepository borrowRepository,
            BorrowService borrowService,
            RestClient restClient,
            HttpServletRequest request,
            JwtUtil jwtUtil) {
        this.reservationRepository = reservationRepository;
        this.borrowRepository = borrowRepository;
        this.borrowService = borrowService;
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

    private Long extractCurrentUserId() {
        String bearer = getToken();
        if (bearer != null) {
            return jwtUtil.extractUserId(bearer.substring(7));
        }
        return null;
    }

    private void enforceUserOwnership(Long targetUserId) {
        if (isAdmin()) {
            return;
        }
        Long tokenUserId = extractCurrentUserId();
        if (tokenUserId != null && !tokenUserId.equals(targetUserId)) {
            throw new AccessDeniedException("Forbidden: Users may only manage their own reservations.");
        }
    }

    @Transactional
    public Reservation createReservation(Long userId, Long bookId) {
        if (userId == null || userId <= 0 || bookId == null || bookId <= 0) {
            throw new IllegalArgumentException("userId and bookId must be positive numbers.");
        }

        enforceUserOwnership(userId);

        if (!borrowRepository.findByUserIdAndBookIdAndReturnDateIsNull(userId, bookId).isEmpty()) {
            throw new IllegalStateException("You already have an active loan for Book ID " + bookId + ".");
        }

        if (!reservationRepository.findByUserIdAndBookIdAndStatusIn(
                userId, bookId, List.of("PENDING", "READY_FOR_PICKUP")).isEmpty()) {
            throw new IllegalStateException("You already hold an active waitlist reservation for Book ID " + bookId + ".");
        }

        BookResponse book = fetchBook(bookId);
        if (book.getAvailableCopies() > 0) {
            throw new IllegalStateException(
                    "Book currently has " + book.getAvailableCopies()
                            + " available copies. Please borrow directly instead of joining the waitlist.");
        }

        Reservation reservation = new Reservation(userId, bookId, "PENDING");
        reservation.setCreatedAt(LocalDateTime.now());
        Reservation saved = reservationRepository.save(reservation);
        attachQueuePosition(saved);
        return saved;
    }

    public List<Reservation> getReservationsForCaller() {
        List<Reservation> list;
        if (isAdmin()) {
            list = reservationRepository.findAllByOrderByCreatedAtDesc();
        } else {
            Long currentUserId = extractCurrentUserId();
            list = currentUserId != null
                    ? reservationRepository.findByUserIdOrderByCreatedAtDesc(currentUserId)
                    : List.of();
        }
        list.forEach(this::attachQueuePosition);
        return list;
    }

    public List<Reservation> getReservationsByUser(Long userId) {
        enforceUserOwnership(userId);
        List<Reservation> list = reservationRepository.findByUserIdOrderByCreatedAtDesc(userId);
        list.forEach(this::attachQueuePosition);
        return list;
    }

    public Map<String, Object> getBookWaitlistSummary(Long bookId) {
        List<Reservation> queue = reservationRepository.findByBookIdAndStatusInOrderByCreatedAtAsc(
                bookId, List.of("PENDING", "READY_FOR_PICKUP"));
        queue.forEach(this::attachQueuePosition);
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("bookId", bookId);
        summary.put("queueLength", queue.size());
        summary.put("queue", queue);
        return summary;
    }

    @Transactional
    public Map<String, Object> claimReservation(Long reservationId) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("Reservation not found with ID: " + reservationId));

        enforceUserOwnership(reservation.getUserId());

        if (!"READY_FOR_PICKUP".equalsIgnoreCase(reservation.getStatus())
                && !"PENDING".equalsIgnoreCase(reservation.getStatus())) {
            throw new IllegalStateException("Reservation #" + reservationId + " cannot be claimed in status: " + reservation.getStatus());
        }

        BookResponse book = fetchBook(reservation.getBookId());
        if (book.getAvailableCopies() <= 0) {
            throw new IllegalStateException("No available copy yet to claim Reservation #" + reservationId + ".");
        }

        Borrow borrow = borrowService.borrowBook(reservation.getUserId(), reservation.getBookId());
        reservation.setStatus("FULFILLED");
        Reservation updated = reservationRepository.save(reservation);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reservation", updated);
        result.put("borrow", borrow);
        return result;
    }

    @Transactional
    public Reservation cancelReservation(Long reservationId) {
        Reservation reservation = reservationRepository.findById(reservationId)
                .orElseThrow(() -> new ResourceNotFoundException("Reservation not found with ID: " + reservationId));

        enforceUserOwnership(reservation.getUserId());

        if ("FULFILLED".equalsIgnoreCase(reservation.getStatus())
                || "CANCELLED".equalsIgnoreCase(reservation.getStatus())) {
            throw new IllegalStateException("Reservation #" + reservationId + " is already " + reservation.getStatus() + ".");
        }

        reservation.setStatus("CANCELLED");
        return reservationRepository.save(reservation);
    }

    private void attachQueuePosition(Reservation reservation) {
        if (!"PENDING".equalsIgnoreCase(reservation.getStatus())
                && !"READY_FOR_PICKUP".equalsIgnoreCase(reservation.getStatus())) {
            reservation.setQueuePosition(null);
            return;
        }
        List<Reservation> queue = reservationRepository.findByBookIdAndStatusInOrderByCreatedAtAsc(
                reservation.getBookId(), List.of("READY_FOR_PICKUP", "PENDING"));
        for (int i = 0; i < queue.size(); i++) {
            if (queue.get(i).getReservationId().equals(reservation.getReservationId())) {
                reservation.setQueuePosition(i + 1);
                return;
            }
        }
    }

    private BookResponse fetchBook(Long bookId) {
        try {
            var req = restClient.get().uri(bookServiceUrl + "/books/" + bookId);
            String token = getToken();
            String correlationId = getCorrelationId();
            if (token != null) {
                req.header(HttpHeaders.AUTHORIZATION, token);
            }
            if (correlationId != null) {
                req.header("X-Correlation-Id", correlationId);
            }
            BookResponse book = req.retrieve().body(BookResponse.class);
            if (book == null) {
                throw new ResourceNotFoundException("Book not found with ID: " + bookId);
            }
            return book;
        } catch (HttpClientErrorException.NotFound ex) {
            throw new ResourceNotFoundException("Book not found with ID: " + bookId);
        } catch (ResourceAccessException ex) {
            throw new ServiceUnavailableException("book-service is currently unavailable.", ex);
        }
    }
}
