package com.library.borrow.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.library.borrow.entity.Reservation;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    List<Reservation> findAllByOrderByCreatedAtDesc();

    List<Reservation> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<Reservation> findByBookIdAndStatusOrderByCreatedAtAsc(Long bookId, String status);

    List<Reservation> findByBookIdAndStatusInOrderByCreatedAtAsc(Long bookId, List<String> statuses);

    List<Reservation> findByUserIdAndBookIdAndStatusIn(Long userId, Long bookId, List<String> statuses);

    long countByBookIdAndStatusIn(Long bookId, List<String> statuses);
}
