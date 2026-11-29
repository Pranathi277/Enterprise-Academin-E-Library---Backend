package com.library.book.service;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.library.book.entity.Book;
import com.library.book.exception.ResourceNotFoundException;
import com.library.book.repository.BookRepository;

@Service
public class BookService {

    private final BookRepository bookRepository;

    public BookService(BookRepository bookRepository) {
        this.bookRepository = bookRepository;
    }

    @Transactional
    public Book addBook(Book book) {
        String title = book.getTitle() != null ? book.getTitle().trim() : "";
        String author = book.getAuthor() != null ? book.getAuthor().trim() : "";
        Optional<Book> existing = bookRepository.findByTitleIgnoreCaseAndAuthorIgnoreCase(title, author);
        if (existing.isPresent()) {
            Book existingBook = existing.get();
            existingBook.setAvailableCopies(existingBook.getAvailableCopies() + book.getAvailableCopies());
            if (book.getIsbn() != null && !book.getIsbn().isBlank()) {
                existingBook.setIsbn(book.getIsbn().trim());
            }
            if (book.getCategory() != null && !book.getCategory().isBlank()) {
                existingBook.setCategory(book.getCategory().trim());
            }
            if (book.getDigitalFormat() != null && !book.getDigitalFormat().isBlank()) {
                existingBook.setDigitalFormat(book.getDigitalFormat().trim());
            }
            if (book.getPublicationYear() != null) {
                existingBook.setPublicationYear(book.getPublicationYear());
            }
            return bookRepository.save(existingBook);
        }
        book.setTitle(title);
        book.setAuthor(author);
        if (book.getDigitalFormat() == null || book.getDigitalFormat().isBlank()) {
            book.setDigitalFormat("PDF");
        }
        return bookRepository.save(book);
    }

    public List<Book> getAllBooks() {
        return bookRepository.findAll();
    }

    public Book getBookById(Long id) {
        return bookRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Book not found with ID: " + id));
    }

    @Transactional
    public Book updateBook(Long id, Book book) {
        Book existingBook = getBookById(id);
        existingBook.setTitle(book.getTitle().trim());
        existingBook.setAuthor(book.getAuthor().trim());
        existingBook.setAvailableCopies(book.getAvailableCopies());
        if (book.getIsbn() != null) {
            existingBook.setIsbn(book.getIsbn().trim());
        }
        if (book.getCategory() != null) {
            existingBook.setCategory(book.getCategory().trim());
        }
        if (book.getDigitalFormat() != null && !book.getDigitalFormat().isBlank()) {
            existingBook.setDigitalFormat(book.getDigitalFormat().trim());
        }
        if (book.getPublicationYear() != null) {
            existingBook.setPublicationYear(book.getPublicationYear());
        }
        return bookRepository.save(existingBook);
    }

    @Transactional
    public void deleteBook(Long id) {
        if (!bookRepository.existsById(id)) {
            throw new ResourceNotFoundException("Book not found with ID: " + id);
        }
        bookRepository.deleteById(id);
    }

    public List<Book> searchBooks(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return bookRepository.findAll();
        }
        return bookRepository.findByTitleContainingIgnoreCaseOrAuthorContainingIgnoreCase(
                keyword.trim(), keyword.trim());
    }

    @Transactional
    public Book borrowCopy(Long id) {
        Book book = getBookById(id);
        if (book.getAvailableCopies() <= 0) {
            throw new IllegalStateException("No available copies for book ID: " + id);
        }
        book.setAvailableCopies(book.getAvailableCopies() - 1);
        return bookRepository.save(book);
    }

    @Transactional
    public Book returnCopy(Long id) {
        Book book = getBookById(id);
        book.setAvailableCopies(book.getAvailableCopies() + 1);
        return bookRepository.save(book);
    }
}
