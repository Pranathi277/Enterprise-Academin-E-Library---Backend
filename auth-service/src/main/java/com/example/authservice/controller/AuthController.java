package com.example.authservice.controller;

import org.springframework.web.bind.annotation.*;

import com.example.authservice.entity.User;
import com.example.authservice.service.AuthService;

@RestController
@RequestMapping("/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public String register(@RequestBody User user) {
        return authService.register(user);
    }

    @PostMapping("/login")
    public String login(@RequestBody User user) {
        return authService.login(
                user.getUsername(),
                user.getPassword()
        );
    }
}