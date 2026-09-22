package com.library.book.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.library.book.entity.Book;

public interface BookRepository extends JpaRepository<Book, Long> {

    List<Book> findByTitleContainingIgnoreCaseOrAuthorContainingIgnoreCase(
            String title,
            String author);

}