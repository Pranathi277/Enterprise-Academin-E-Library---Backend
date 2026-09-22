package com.library.borrow.service;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.library.borrow.dto.BookResponse;
import com.library.borrow.dto.FineResponse;
import com.library.borrow.entity.Borrow;
import com.library.borrow.repository.BorrowRepository;

import jakarta.servlet.http.HttpServletRequest;

@Service
public class BorrowService {

    private final BorrowRepository borrowRepository;
    private final RestClient restClient;
    private final HttpServletRequest request;

    public BorrowService(
            BorrowRepository borrowRepository,
            RestClient restClient,
            HttpServletRequest request) {

        this.borrowRepository = borrowRepository;
        this.restClient = restClient;
        this.request = request;
    }

    private String getToken() {
        String authHeader = request.getHeader(HttpHeaders.AUTHORIZATION);

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            return authHeader;
        }

        return null;
    }

    public Borrow borrowBook(Long userId, Long bookId) {

        String token = getToken();

        BookResponse book = restClient.get()
                .uri("http://localhost:8081/books/" + bookId)
                .header(HttpHeaders.AUTHORIZATION, token)
                .retrieve()
                .body(BookResponse.class);

        if (book == null) {
            return null;
        }

        if (book.getAvailableCopies() <= 0) {
            return null;
        }

        book.setAvailableCopies(book.getAvailableCopies() - 1);

        restClient.put()
                .uri("http://localhost:8081/books/" + bookId)
                .header(HttpHeaders.AUTHORIZATION, token)
                .body(book)
                .retrieve()
                .toBodilessEntity();

        Borrow borrow = new Borrow();

        borrow.setUserId(userId);
        borrow.setBookId(bookId);
        borrow.setIssueDate(LocalDate.now());
        borrow.setReturnDate(null);

        return borrowRepository.save(borrow);
    }

    public List<Borrow> getAllBorrows() {
        return borrowRepository.findAll();
    }

    public Borrow returnBook(Long borrowId) {

        String token = getToken();

        Borrow borrow = borrowRepository
                .findById(borrowId)
                .orElse(null);

        if (borrow == null) {
            return null;
        }

        BookResponse book = restClient.get()
                .uri("http://localhost:8081/books/" + borrow.getBookId())
                .header(HttpHeaders.AUTHORIZATION, token)
                .retrieve()
                .body(BookResponse.class);

        if (book == null) {
            return null;
        }

        book.setAvailableCopies(book.getAvailableCopies() + 1);

        restClient.put()
                .uri("http://localhost:8081/books/" + borrow.getBookId())
                .header(HttpHeaders.AUTHORIZATION, token)
                .body(book)
                .retrieve()
                .toBodilessEntity();

        borrow.setReturnDate(LocalDate.now());

        Borrow savedBorrow = borrowRepository.save(borrow);

        FineResponse fine = restClient.post()
                .uri(uriBuilder -> uriBuilder
                        .scheme("http")
                        .host("localhost")
                        .port(8083)
                        .path("/fines/calculate")
                        .queryParam("borrowId", savedBorrow.getBorrowId())
                        .queryParam("issueDate", savedBorrow.getIssueDate())
                        .queryParam("returnDate", savedBorrow.getReturnDate())
                        .build())
                .header(HttpHeaders.AUTHORIZATION, token)
                .retrieve()
                .body(FineResponse.class);

        return savedBorrow;
    }
}