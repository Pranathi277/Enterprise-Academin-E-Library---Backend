package com.library.gateway;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.reactive.server.WebTestClient;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class ApiGatewayApplicationTests {

    private static final String SECRET = "MySecretKeyForJWTAuthentication12345678901234567890";

    @Autowired
    private WebTestClient webTestClient;

    @Autowired
    private RouteLocator routeLocator;

    @Test
    void gatewayLoadsAllMicroserviceRoutes() {
        var routes = routeLocator.getRoutes().collectList().block();
        assertThat(routes).isNotNull();
        assertThat(routes).extracting(r -> r.getId())
                .contains(
                        "auth-service-route",
                        "book-service-route",
                        "borrow-service-route",
                        "reservation-service-route",
                        "fine-service-route");
    }

    @Test
    void gatewayServicesEndpointReturnsRegistrySummary() {
        webTestClient.get()
                .uri("/gateway/services")
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.gatewayStatus").isEqualTo("UP")
                .jsonPath("$.routesCount").isNumber();
    }

    @Test
    void protectedEndpointWithoutJwt_returns401AndCorrelationHeader() {
        webTestClient.get()
                .uri("/books")
                .exchange()
                .expectStatus().isUnauthorized()
                .expectHeader().exists("X-Correlation-Id")
                .expectBody()
                .jsonPath("$.status").isEqualTo(401)
                .jsonPath("$.path").isEqualTo("/books");
    }

    @Test
    void protectedEndpointWithExpiredJwt_returns401WithExpiryMessage() {
        SecretKey key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        String expiredToken = Jwts.builder()
                .subject("student")
                .claim("role", "USER")
                .issuedAt(new Date(System.currentTimeMillis() - 120_000))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(key)
                .compact();

        webTestClient.get()
                .uri("/fines")
                .header("Authorization", "Bearer " + expiredToken)
                .exchange()
                .expectStatus().isUnauthorized()
                .expectBody()
                .jsonPath("$.error").isEqualTo("JWT token has expired. Please login again.");
    }

    @Test
    void actuatorHealthAndUnknownRouteHandledCleanly() {
        webTestClient.get()
                .uri("/actuator/health")
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.status").isEqualTo("UP");

        SecretKey key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        String validToken = Jwts.builder()
                .subject("admin")
                .claim("role", "ADMIN")
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(key)
                .compact();

        webTestClient.get()
                .uri("/nonexistent-route")
                .header("Authorization", "Bearer " + validToken)
                .exchange()
                .expectStatus().isNotFound()
                .expectBody()
                .jsonPath("$.status").isEqualTo(404);
    }
}
