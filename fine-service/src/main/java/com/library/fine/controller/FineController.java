package com.library.fine.controller;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.library.fine.entity.Fine;
import com.library.fine.service.FineService;

@RestController
@RequestMapping("/fines")
public class FineController {

    private final FineService fineService;

    public FineController(FineService fineService) {
        this.fineService = fineService;
    }

    @PostMapping("/calculate")
    public ResponseEntity<Fine> calculateFine(
            @RequestParam Long borrowId,
            @RequestParam String issueDate,
            @RequestParam String returnDate,
            @RequestParam(required = false) Long userId) {

        LocalDate issue = LocalDate.parse(issueDate);
        LocalDate returned = LocalDate.parse(returnDate);

        Fine fine = fineService.calculateFine(borrowId, userId, issue, returned);
        return ResponseEntity.ok(fine);
    }

    @GetMapping
    public List<Fine> getAllFines(@RequestParam(required = false) String status) {
        return fineService.getAllFines(status);
    }

    @GetMapping("/summary")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Map<String, Object>> getFineSummary() {
        return ResponseEntity.ok(fineService.getFineSummary());
    }

    @GetMapping("/borrow/{borrowId}")
    public List<Fine> getFinesByBorrowId(@PathVariable Long borrowId) {
        return fineService.getFinesByBorrowId(borrowId);
    }

    @GetMapping("/user/{userId}")
    public List<Fine> getFinesByUserId(@PathVariable Long userId) {
        return fineService.getFinesByUserId(userId);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Fine> getFineById(@PathVariable Long id) {
        return ResponseEntity.ok(fineService.getFineById(id));
    }

    @PutMapping("/{id}/pay")
    public ResponseEntity<Fine> payFine(@PathVariable Long id) {
        return ResponseEntity.ok(fineService.payFine(id));
    }

    @PutMapping("/{id}/waive")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Fine> waiveFine(@PathVariable Long id) {
        return ResponseEntity.ok(fineService.waiveFine(id));
    }
}
