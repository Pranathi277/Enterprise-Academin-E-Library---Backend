package com.library.borrow.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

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
        return ResponseEntity.ok(borrowService.borrowBook(userId, bookId));
    }

    @GetMapping
    public List<Borrow> getAllBorrows() {
        return borrowService.getAllBorrows();
    }

    @GetMapping("/user/{userId}")
    public List<Borrow> getBorrowsByUserId(@PathVariable Long userId) {
        return borrowService.getBorrowsByUserId(userId);
    }

    @GetMapping("/active")
    public List<Borrow> getActiveBorrows() {
        return borrowService.getActiveBorrows();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Borrow> getBorrowById(@PathVariable Long id) {
        return ResponseEntity.ok(borrowService.getBorrowById(id));
    }

    @PostMapping("/{borrowId}/return")
    public ResponseEntity<Borrow> returnBook(@PathVariable Long borrowId) {
        return ResponseEntity.ok(borrowService.returnBook(borrowId));
    }

    @PostMapping("/{borrowId}/renew")
    public ResponseEntity<Borrow> renewBook(@PathVariable Long borrowId) {
        return ResponseEntity.ok(borrowService.renewBorrow(borrowId));
    }
}
