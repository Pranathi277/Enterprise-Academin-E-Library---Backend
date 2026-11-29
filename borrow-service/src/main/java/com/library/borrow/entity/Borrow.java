package com.library.borrow.entity;

import java.time.LocalDate;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;

@Entity
public class Borrow {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long borrowId;

    private Long userId;

    private Long bookId;

    private LocalDate issueDate;

    private LocalDate dueDate;

    private LocalDate returnDate;

    private Integer renewalCount = 0;

    public Borrow() {
    }

    public Borrow(Long userId, Long bookId, LocalDate issueDate, LocalDate returnDate) {
        this.userId = userId;
        this.bookId = bookId;
        this.issueDate = issueDate;
        this.dueDate = issueDate != null ? issueDate.plusDays(7) : null;
        this.returnDate = returnDate;
        this.renewalCount = 0;
    }

    public Long getBorrowId() {
        return borrowId;
    }

    public void setBorrowId(Long borrowId) {
        this.borrowId = borrowId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public Long getBookId() {
        return bookId;
    }

    public void setBookId(Long bookId) {
        this.bookId = bookId;
    }

    public LocalDate getIssueDate() {
        return issueDate;
    }

    public void setIssueDate(LocalDate issueDate) {
        this.issueDate = issueDate;
    }

    public LocalDate getDueDate() {
        if (dueDate != null) {
            return dueDate;
        }
        return issueDate != null ? issueDate.plusDays(7) : null;
    }

    public void setDueDate(LocalDate dueDate) {
        this.dueDate = dueDate;
    }

    public LocalDate getReturnDate() {
        return returnDate;
    }

    public void setReturnDate(LocalDate returnDate) {
        this.returnDate = returnDate;
    }

    public Integer getRenewalCount() {
        return renewalCount != null ? renewalCount : 0;
    }

    public void setRenewalCount(Integer renewalCount) {
        this.renewalCount = renewalCount != null ? renewalCount : 0;
    }
}
