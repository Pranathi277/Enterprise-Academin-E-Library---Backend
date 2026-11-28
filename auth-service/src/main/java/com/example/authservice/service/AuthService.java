package com.example.authservice.service;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.example.authservice.dto.RegisterRequest;
import com.example.authservice.dto.UserResponse;
import com.example.authservice.entity.User;
import com.example.authservice.repository.UserRepository;
import com.example.authservice.security.JwtUtil;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    public AuthService(UserRepository userRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
    }

    @Transactional
    public UserResponse registerPublic(RegisterRequest request) {
        String normalizedUsername = request.getUsername().trim();
        if (userRepository.findByUsername(normalizedUsername).isPresent()) {
            throw new IllegalStateException("Username already exists");
        }

        // Public self-registration always assigns USER role to prevent privilege escalation
        User user = new User(
                normalizedUsername,
                passwordEncoder.encode(request.getPassword()),
                "USER");
        User saved = userRepository.save(user);
        return new UserResponse(saved.getId(), saved.getUsername(), saved.getRole());
    }

    @Transactional
    public UserResponse createUserByAdmin(RegisterRequest request) {
        String normalizedUsername = request.getUsername().trim();
        if (userRepository.findByUsername(normalizedUsername).isPresent()) {
            throw new IllegalStateException("Username already exists");
        }

        String role = "USER";
        if (request.getRole() != null && !request.getRole().trim().isEmpty()) {
            String candidate = request.getRole().trim().toUpperCase();
            if (candidate.startsWith("ROLE_")) {
                candidate = candidate.substring(5);
            }
            if (!"USER".equals(candidate) && !"ADMIN".equals(candidate)) {
                throw new IllegalArgumentException("Invalid role. Allowed roles: USER, ADMIN");
            }
            role = candidate;
        }

        User user = new User(
                normalizedUsername,
                passwordEncoder.encode(request.getPassword()),
                role);
        User saved = userRepository.save(user);
        return new UserResponse(saved.getId(), saved.getUsername(), saved.getRole());
    }

    public Map<String, Object> login(String username, String password) {
        String normalizedUsername = username != null ? username.trim() : "";
        User user = userRepository.findByUsername(normalizedUsername)
                .orElseThrow(() -> new SecurityException("Invalid username or password"));

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new SecurityException("Invalid username or password");
        }

        String role = user.getRole() != null ? user.getRole() : "USER";
        String token = jwtUtil.generateToken(user.getUsername(), role, user.getId());

        Map<String, Object> response = new HashMap<>();
        response.put("token", token);
        response.put("type", "Bearer");
        response.put("username", user.getUsername());
        response.put("role", role);
        response.put("userId", user.getId());
        response.put("expiresInMs", jwtUtil.getExpirationMillis());
        response.put("message", "Login successful");

        return response;
    }

    public User getUserByUsername(String username) {
        return userRepository.findByUsername(username).orElse(null);
    }

    public UserResponse getProfile(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("User not found: " + username));
        return new UserResponse(user.getId(), user.getUsername(), user.getRole());
    }

    public List<UserResponse> getAllUsers() {
        return userRepository.findAll().stream()
                .map(u -> new UserResponse(u.getId(), u.getUsername(), u.getRole()))
                .toList();
    }
}
