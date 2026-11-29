package com.library.book.config;

import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.library.book.entity.Book;
import com.library.book.repository.BookRepository;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner initBooks(BookRepository bookRepository) {
        return args -> {
            List<Book> seeds = List.of(
                    new Book("Service-Oriented Architecture: Concepts and Technology", "Thomas Erl", 5,
                            "978-0133858587", "SOA & Architecture", "PDF", 2016),
                    new Book("Building Microservices: Designing Fine-Grained Systems", "Sam Newman", 4,
                            "978-1492034025", "Microservices", "EPUB", 2021),
                    new Book("Enterprise Integration Patterns", "Gregor Hohpe", 3,
                            "978-0321200686", "Distributed Systems", "PDF", 2003),
                    new Book("Spring Boot in Action", "Craig Walls", 6,
                            "978-1617292545", "Java & Spring", "PDF", 2016),
                    new Book("Designing Data-Intensive Applications", "Martin Kleppmann", 2,
                            "978-1449373320", "Data Engineering", "EPUB", 2017)
            );

            for (Book seed : seeds) {
                bookRepository.findByTitleIgnoreCaseAndAuthorIgnoreCase(seed.getTitle(), seed.getAuthor())
                        .ifPresentOrElse(existing -> {
                            boolean changed = false;
                            if (existing.getIsbn() == null) {
                                existing.setIsbn(seed.getIsbn());
                                changed = true;
                            }
                            if (existing.getCategory() == null) {
                                existing.setCategory(seed.getCategory());
                                changed = true;
                            }
                            if (existing.getDigitalFormat() == null) {
                                existing.setDigitalFormat(seed.getDigitalFormat());
                                changed = true;
                            }
                            if (existing.getPublicationYear() == null) {
                                existing.setPublicationYear(seed.getPublicationYear());
                                changed = true;
                            }
                            if (changed) {
                                bookRepository.save(existing);
                            }
                        }, () -> bookRepository.save(seed));
            }
        };
    }
}
