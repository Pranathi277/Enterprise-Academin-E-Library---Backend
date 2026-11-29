package com.library.borrow.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.library.borrow.entity.Reservation;
import com.library.borrow.service.ReservationService;

@RestController
@RequestMapping("/reservations")
public class ReservationController {

    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @PostMapping
    public ResponseEntity<Reservation> createReservation(
            @RequestParam Long userId,
            @RequestParam Long bookId) {
        return ResponseEntity.ok(reservationService.createReservation(userId, bookId));
    }

    @GetMapping
    public List<Reservation> getReservations() {
        return reservationService.getReservationsForCaller();
    }

    @GetMapping("/user/{userId}")
    public List<Reservation> getReservationsByUser(@PathVariable Long userId) {
        return reservationService.getReservationsByUser(userId);
    }

    @GetMapping("/book/{bookId}")
    public ResponseEntity<Map<String, Object>> getBookWaitlist(@PathVariable Long bookId) {
        return ResponseEntity.ok(reservationService.getBookWaitlistSummary(bookId));
    }

    @PostMapping("/{id}/claim")
    public ResponseEntity<Map<String, Object>> claimReservation(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.claimReservation(id));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Reservation> cancelReservation(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.cancelReservation(id));
    }
}
