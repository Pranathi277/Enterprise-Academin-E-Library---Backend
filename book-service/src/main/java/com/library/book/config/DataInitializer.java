package com.library.book.config;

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
            if (bookRepository.count() == 0) {
                bookRepository.save(new Book("Service-Oriented Architecture: Concepts and Technology", "Thomas Erl", 5));
                bookRepository.save(new Book("Building Microservices: Designing Fine-Grained Systems", "Sam Newman", 4));
                bookRepository.save(new Book("Enterprise Integration Patterns", "Gregor Hohpe", 3));
                bookRepository.save(new Book("Spring Boot in Action", "Craig Walls", 6));
                bookRepository.save(new Book("Designing Data-Intensive Applications", "Martin Kleppmann", 2));
            }
        };
    }
}
