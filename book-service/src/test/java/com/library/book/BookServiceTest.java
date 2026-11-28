package com.library.book;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.library.book.entity.Book;
import com.library.book.exception.ResourceNotFoundException;
import com.library.book.repository.BookRepository;
import com.library.book.service.BookService;

@ExtendWith(MockitoExtension.class)
class BookServiceTest {

    @Mock
    private BookRepository bookRepository;

    private BookService bookService;

    @BeforeEach
    void setUp() {
        bookService = new BookService(bookRepository);
    }

    @Test
    void addBook_whenDuplicateTitleAndAuthor_mergesAvailableCopies() {
        Book existing = new Book("Microservices Patterns", "Chris Richardson", 3);
        existing.setBookId(1L);
        when(bookRepository.findByTitleIgnoreCaseAndAuthorIgnoreCase("Microservices Patterns", "Chris Richardson"))
                .thenReturn(Optional.of(existing));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        Book merged = bookService.addBook(new Book("  Microservices Patterns ", "Chris Richardson", 4));
        assertThat(merged.getAvailableCopies()).isEqualTo(7);
    }

    @Test
    void borrowCopy_whenOutOfStock_throwsIllegalStateException() {
        Book empty = new Book("SOA", "Thomas Erl", 0);
        empty.setBookId(5L);
        when(bookRepository.findById(5L)).thenReturn(Optional.of(empty));

        assertThatThrownBy(() -> bookService.borrowCopy(5L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("No available copies");
    }

    @Test
    void borrowAndReturnCopy_updatesStockCount() {
        Book book = new Book("SOA", "Thomas Erl", 2);
        book.setBookId(5L);
        when(bookRepository.findById(5L)).thenReturn(Optional.of(book));
        when(bookRepository.save(any(Book.class))).thenAnswer(inv -> inv.getArgument(0));

        Book borrowed = bookService.borrowCopy(5L);
        assertThat(borrowed.getAvailableCopies()).isEqualTo(1);

        Book returned = bookService.returnCopy(5L);
        assertThat(returned.getAvailableCopies()).isEqualTo(2);
    }

    @Test
    void getBookById_whenMissing_throwsResourceNotFound() {
        when(bookRepository.findById(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> bookService.getBookById(99L))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
