package com.library.fine.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;

import org.springframework.stereotype.Service;

import com.library.fine.entity.Fine;
import com.library.fine.repository.FineRepository;

@Service
public class FineService {

    private final FineRepository fineRepository;

    private static final int BORROWING_DAYS = 7;
    private static final double FINE_PER_DAY = 10.0;

    public FineService(FineRepository fineRepository) {
        this.fineRepository = fineRepository;
    }

    public Fine calculateFine(Long borrowId,
                              LocalDate issueDate,
                              LocalDate returnDate) {

        LocalDate dueDate = issueDate.plusDays(BORROWING_DAYS);

        long lateDays = 0;

        if (returnDate.isAfter(dueDate)) {
            lateDays = ChronoUnit.DAYS.between(dueDate, returnDate);
        }

        double amount = lateDays * FINE_PER_DAY;

        String status;

        if (amount > 0) {
            status = "UNPAID";
        } else {
            status = "NO FINE";
        }

        Fine fine = new Fine(borrowId, amount, status);

        return fineRepository.save(fine);
    }
    public java.util.List<Fine> getAllFines() {
        return fineRepository.findAll();
    }
}