package com.example;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

import com.example.authservice.security.JwtUtil;

class JwtUtilTest {

    private static final String SECRET = "MySecretKeyForJWTAuthentication12345678901234567890";

    @Test
    void generateAndValidateToken_extractsClaimsAccurately() {
        JwtUtil jwtUtil = new JwtUtil(SECRET, 60_000L);
        String token = jwtUtil.generateToken("alice", "ADMIN", 42L);

        assertThat(jwtUtil.validateToken(token)).isTrue();
        assertThat(jwtUtil.validateToken(token, "alice")).isTrue();
        assertThat(jwtUtil.validateToken(token, "bob")).isFalse();
        assertThat(jwtUtil.extractUsername(token)).isEqualTo("alice");
        assertThat(jwtUtil.extractRole(token)).isEqualTo("ADMIN");
        assertThat(jwtUtil.extractUserId(token)).isEqualTo(42L);
        assertThat(jwtUtil.getValidationError(token)).isNull();
    }

    @Test
    void expiredToken_isRejectedWithExpiryError() {
        JwtUtil jwtUtil = new JwtUtil(SECRET, -10_000L);
        String expired = jwtUtil.generateToken("alice", "USER", 1L);

        assertThat(jwtUtil.validateToken(expired)).isFalse();
        assertThat(jwtUtil.getValidationError(expired)).contains("expired");
    }

    @Test
    void tamperedToken_isRejected() {
        JwtUtil jwtUtil = new JwtUtil(SECRET, 60_000L);
        String token = jwtUtil.generateToken("alice", "USER", 1L) + "tampered";

        assertThat(jwtUtil.validateToken(token)).isFalse();
        assertThat(jwtUtil.getValidationError(token)).contains("Invalid JWT");
        assertThatThrownBy(() -> jwtUtil.extractUsername(token)).isInstanceOf(Exception.class);
    }
}
