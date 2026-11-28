package com.library.fine;

import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import com.library.fine.entity.Fine;
import com.library.fine.repository.FineRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class FineControllerIntegrationTest {

    private static final String SECRET = "MySecretKeyForJWTAuthentication12345678901234567890";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private FineRepository fineRepository;

    private String userToken;
    private String adminToken;
    private String expiredToken;

    @BeforeEach
    void setUp() {
        fineRepository.deleteAll();
        SecretKey key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        userToken = Jwts.builder()
                .subject("student")
                .claim("role", "USER")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 600_000))
                .signWith(key)
                .compact();
        adminToken = Jwts.builder()
                .subject("admin")
                .claim("role", "ADMIN")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 600_000))
                .signWith(key)
                .compact();
        expiredToken = Jwts.builder()
                .subject("student")
                .claim("role", "USER")
                .issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(key)
                .compact();
    }

    @Test
    void unauthenticatedRequestReturns401Json() throws Exception {
        mockMvc.perform(get("/fines"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status", is(401)));
    }

    @Test
    void expiredJwtReturns401WithExpiryMessage() throws Exception {
        mockMvc.perform(get("/fines").header("Authorization", "Bearer " + expiredToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("JWT token has expired. Please login again."));
    }

    @Test
    void calculateAndPayFineEndToEnd() throws Exception {
        mockMvc.perform(post("/fines/calculate")
                        .param("borrowId", "101")
                        .param("userId", "6")
                        .param("issueDate", "2026-09-01")
                        .param("returnDate", "2026-09-20")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.borrowId", is(101)))
                .andExpect(jsonPath("$.amount", is(120.0)))
                .andExpect(jsonPath("$.status", is("UNPAID")));

        Fine saved = fineRepository.findByBorrowId(101L).get(0);

        mockMvc.perform(put("/fines/" + saved.getFineId() + "/pay")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("PAID")));
    }

    @Test
    void studentCannotWaiveFineOrViewAdminSummary_returns403() throws Exception {
        Fine saved = fineRepository.save(new Fine(202L, 6L, 50.0, "UNPAID"));

        mockMvc.perform(put("/fines/" + saved.getFineId() + "/waive")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/fines/summary")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/fines/" + saved.getFineId() + "/waive")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("WAIVED")));
    }

    @Test
    void invalidDateFormatReturns400BadRequest() throws Exception {
        mockMvc.perform(post("/fines/calculate")
                        .param("borrowId", "303")
                        .param("issueDate", "not-a-date")
                        .param("returnDate", "2026-09-20")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status", is(400)));
    }
}
