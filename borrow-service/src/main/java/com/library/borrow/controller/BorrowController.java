package com.library.borrow.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.library.borrow.entity.Borrow;
import com.library.borrow.service.BorrowService;

@RestController
@RequestMapping("/borrows")
public class BorrowController {

    private final BorrowService borrowService;

    public BorrowController(BorrowService borrowService) {
        this.borrowService = borrowService;
    }

    @PostMapping
    public ResponseEntity<Borrow> borrowBook(
            @RequestParam Long userId,
            @RequestParam Long bookId) {

        Borrow borrow = borrowService.borrowBook(userId, bookId);

        if (borrow == null) {
            return ResponseEntity.badRequest().build();
        }

        return ResponseEntity.ok(borrow);
    }

    @GetMapping
    public List<Borrow> getAllBorrows() {
        return borrowService.getAllBorrows();
    }

    @PostMapping("/{borrowId}/return")
    public ResponseEntity<Borrow> returnBook(
            @PathVariable Long borrowId) {

        Borrow borrow = borrowService.returnBook(borrowId);

        if (borrow == null) {
            return ResponseEntity.notFound().build();
        }

        return ResponseEntity.ok(borrow);
    }
}