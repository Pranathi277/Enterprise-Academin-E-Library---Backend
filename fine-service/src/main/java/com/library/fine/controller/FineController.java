package com.library.fine.controller;

import java.time.LocalDate;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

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
            @RequestParam String returnDate) {

        LocalDate issue = LocalDate.parse(issueDate);
        LocalDate returned = LocalDate.parse(returnDate);

        Fine fine = fineService.calculateFine(
                borrowId,
                issue,
                returned);

        return ResponseEntity.ok(fine);
    }
    @GetMapping
    public java.util.List<Fine> getAllFines() {
        return fineService.getAllFines();
    }
    
}