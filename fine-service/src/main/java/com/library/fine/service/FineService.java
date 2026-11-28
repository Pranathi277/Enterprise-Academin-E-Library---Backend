package com.library.fine.service;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.library.fine.entity.Fine;
import com.library.fine.exception.ResourceNotFoundException;
import com.library.fine.repository.FineRepository;

@Service
public class FineService {

    private final FineRepository fineRepository;

    @Value("${fine.borrowing-days:7}")
    private int borrowingDays = 7;

    @Value("${fine.per-day-amount:10.0}")
    private double finePerDay = 10.0;

    public FineService(FineRepository fineRepository) {
        this.fineRepository = fineRepository;
    }

    @Transactional
    public Fine calculateFine(Long borrowId,
                              LocalDate issueDate,
                              LocalDate returnDate) {
        return calculateFine(borrowId, null, issueDate, returnDate);
    }

    @Transactional
    public Fine calculateFine(Long borrowId,
                              Long userId,
                              LocalDate issueDate,
                              LocalDate returnDate) {
        if (borrowId == null || borrowId <= 0) {
            throw new IllegalArgumentException("borrowId must be a positive number.");
        }
        if (issueDate == null || returnDate == null) {
            throw new IllegalArgumentException("issueDate and returnDate are required.");
        }
        if (returnDate.isBefore(issueDate)) {
            throw new IllegalArgumentException("returnDate cannot be earlier than issueDate.");
        }

        LocalDate dueDate = issueDate.plusDays(borrowingDays);
        long lateDays = 0;

        if (returnDate.isAfter(dueDate)) {
            lateDays = ChronoUnit.DAYS.between(dueDate, returnDate);
        }

        double amount = lateDays * finePerDay;
        List<Fine> existingFines = fineRepository.findByBorrowId(borrowId);

        if (amount <= 0) {
            if (!existingFines.isEmpty()) {
                Fine existing = existingFines.get(0);
                if (!"PAID".equalsIgnoreCase(existing.getStatus())
                        && !"WAIVED".equalsIgnoreCase(existing.getStatus())) {
                    fineRepository.delete(existing);
                } else {
                    return existing;
                }
            }
            return new Fine(borrowId, userId, 0.0, "NO FINE");
        }

        if (!existingFines.isEmpty()) {
            Fine fine = existingFines.get(0);
            if (userId != null && fine.getUserId() == null) {
                fine.setUserId(userId);
            }
            if (!"PAID".equalsIgnoreCase(fine.getStatus())
                    && !"WAIVED".equalsIgnoreCase(fine.getStatus())) {
                fine.setAmount(amount);
                fine.setStatus("UNPAID");
                return fineRepository.save(fine);
            }
            return fine;
        }

        Fine fine = new Fine(borrowId, userId, amount, "UNPAID");
        return fineRepository.save(fine);
    }

    public List<Fine> getAllFines(String status) {
        if (status != null && !status.isBlank()) {
            return fineRepository.findByStatusIgnoreCase(status.trim());
        }
        return fineRepository.findAll();
    }

    public List<Fine> getFinesByBorrowId(Long borrowId) {
        return fineRepository.findByBorrowId(borrowId);
    }

    public List<Fine> getFinesByUserId(Long userId) {
        return fineRepository.findByUserId(userId);
    }

    public Fine getFineById(Long fineId) {
        return fineRepository.findById(fineId)
                .orElseThrow(() -> new ResourceNotFoundException("Fine not found with ID: " + fineId));
    }

    @Transactional
    public Fine payFine(Long fineId) {
        Fine fine = getFineById(fineId);
        if ("PAID".equalsIgnoreCase(fine.getStatus())) {
            throw new IllegalStateException("Fine ID " + fineId + " has already been paid.");
        }
        if ("WAIVED".equalsIgnoreCase(fine.getStatus())) {
            throw new IllegalStateException("Fine ID " + fineId + " has already been waived.");
        }
        fine.setStatus("PAID");
        return fineRepository.save(fine);
    }

    @Transactional
    public Fine waiveFine(Long fineId) {
        Fine fine = getFineById(fineId);
        if ("PAID".equalsIgnoreCase(fine.getStatus())) {
            throw new IllegalStateException("Cannot waive Fine ID " + fineId + " because it is already PAID.");
        }
        if ("WAIVED".equalsIgnoreCase(fine.getStatus())) {
            throw new IllegalStateException("Fine ID " + fineId + " has already been waived.");
        }
        fine.setStatus("WAIVED");
        return fineRepository.save(fine);
    }

    public Map<String, Object> getFineSummary() {
        List<Fine> all = fineRepository.findAll();
        long unpaidCount = 0;
        long paidCount = 0;
        long waivedCount = 0;
        double unpaidTotal = 0.0;
        double paidTotal = 0.0;
        double waivedTotal = 0.0;

        for (Fine fine : all) {
            if ("PAID".equalsIgnoreCase(fine.getStatus())) {
                paidCount++;
                paidTotal += fine.getAmount();
            } else if ("WAIVED".equalsIgnoreCase(fine.getStatus())) {
                waivedCount++;
                waivedTotal += fine.getAmount();
            } else {
                unpaidCount++;
                unpaidTotal += fine.getAmount();
            }
        }

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalRecords", all.size());
        summary.put("unpaidCount", unpaidCount);
        summary.put("paidCount", paidCount);
        summary.put("waivedCount", waivedCount);
        summary.put("totalUnpaidAmount", unpaidTotal);
        summary.put("totalCollectedAmount", paidTotal);
        summary.put("totalWaivedAmount", waivedTotal);
        summary.put("borrowingDays", borrowingDays);
        summary.put("finePerDay", finePerDay);
        return summary;
    }
}
