package com.example.authservice.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.example.authservice.entity.User;
import com.example.authservice.repository.UserRepository;

@Configuration
public class DataInitializer {

    @Bean
    public CommandLineRunner initUsers(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        return args -> {
            if (userRepository.findByUsername("admin").isEmpty()) {
                userRepository.save(new User("admin", passwordEncoder.encode("admin123"), "ADMIN"));
            }
            if (userRepository.findByUsername("student").isEmpty()) {
                userRepository.save(new User("student", passwordEncoder.encode("student123"), "USER"));
            }
            if (userRepository.findByUsername("pranathi").isEmpty()) {
                userRepository.save(new User("pranathi", passwordEncoder.encode("pranathi123"), "ADMIN"));
            }
        };
    }
}
