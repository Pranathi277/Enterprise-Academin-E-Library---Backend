package com.library.book.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

@Entity
@Table(name = "book")
public class Book {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long bookId;

    @NotBlank(message = "Book title is required")
    private String title;

    @NotBlank(message = "Book author is required")
    private String author;

    @Min(value = 0, message = "Available copies cannot be negative")
    private int availableCopies;

    private String isbn;

    private String category;

    private String digitalFormat;

    private Integer publicationYear;

    public Book() {
    }

    public Book(String title, String author, int availableCopies) {
        this.title = title;
        this.author = author;
        this.availableCopies = availableCopies;
        this.digitalFormat = "PDF";
    }

    public Book(String title, String author, int availableCopies, String isbn, String category, String digitalFormat, Integer publicationYear) {
        this.title = title;
        this.author = author;
        this.availableCopies = availableCopies;
        this.isbn = isbn;
        this.category = category;
        this.digitalFormat = digitalFormat;
        this.publicationYear = publicationYear;
    }

    public Long getBookId() {
        return bookId;
    }

    public void setBookId(Long bookId) {
        this.bookId = bookId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getAuthor() {
        return author;
    }

    public void setAuthor(String author) {
        this.author = author;
    }

    public int getAvailableCopies() {
        return availableCopies;
    }

    public void setAvailableCopies(int availableCopies) {
        this.availableCopies = availableCopies;
    }

    public String getIsbn() {
        return isbn;
    }

    public void setIsbn(String isbn) {
        this.isbn = isbn;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getDigitalFormat() {
        return digitalFormat;
    }

    public void setDigitalFormat(String digitalFormat) {
        this.digitalFormat = digitalFormat;
    }

    public Integer getPublicationYear() {
        return publicationYear;
    }

    public void setPublicationYear(Integer publicationYear) {
        this.publicationYear = publicationYear;
    }
}
