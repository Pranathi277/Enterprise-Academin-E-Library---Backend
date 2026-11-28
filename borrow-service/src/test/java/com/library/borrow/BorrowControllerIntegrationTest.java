package com.library.borrow;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Date;

import javax.crypto.SecretKey;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.client.RestClient;

import com.library.borrow.dto.BookResponse;
import com.library.borrow.entity.Borrow;
import com.library.borrow.repository.BorrowRepository;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BorrowControllerIntegrationTest {

    private static final String SECRET = "MySecretKeyForJWTAuthentication12345678901234567890";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private BorrowRepository borrowRepository;

    @MockitoBean
    private RestClient restClient;

    private String studentToken;
    private String adminToken;

    @BeforeEach
    void setUp() {
        borrowRepository.deleteAll();
        SecretKey key = Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8));
        studentToken = Jwts.builder()
                .subject("student")
                .claim("role", "USER")
                .claim("userId", 6L)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 600_000))
                .signWith(key)
                .compact();
        adminToken = Jwts.builder()
                .subject("admin")
                .claim("role", "ADMIN")
                .claim("userId", 5L)
                .issuedAt(new Date())
                .expiration(new Date(System.currentTimeMillis() + 600_000))
                .signWith(key)
                .compact();
    }

    @Test
    void unauthenticatedRequestReturns401() throws Exception {
        mockMvc.perform(get("/borrows"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status", is(401)));
    }

    @Test
    void studentCannotBorrowForAnotherUser_returns403() throws Exception {
        mockMvc.perform(post("/borrows")
                        .param("userId", "99")
                        .param("bookId", "1")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void borrowLifecycleAndNotFoundHandling() throws Exception {
        RestClient.RequestBodyUriSpec postSpec = org.mockito.Mockito.mock(RestClient.RequestBodyUriSpec.class);
        RestClient.RequestBodySpec bodySpec = org.mockito.Mockito.mock(RestClient.RequestBodySpec.class);
        RestClient.ResponseSpec responseSpec = org.mockito.Mockito.mock(RestClient.ResponseSpec.class);

        BookResponse bookResp = new BookResponse();
        bookResp.setBookId(1L);
        bookResp.setTitle("SOA");
        bookResp.setAvailableCopies(4);

        when(restClient.post()).thenReturn(postSpec);
        when(postSpec.uri(any(String.class))).thenReturn(bodySpec);
        when(bodySpec.header(any(), any())).thenReturn(bodySpec);
        when(bodySpec.retrieve()).thenReturn(responseSpec);
        when(responseSpec.body(BookResponse.class)).thenReturn(bookResp);

        mockMvc.perform(post("/borrows")
                        .param("userId", "6")
                        .param("bookId", "1")
                        .header("Authorization", "Bearer " + studentToken)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId", is(6)))
                .andExpect(jsonPath("$.bookId", is(1)));

        mockMvc.perform(get("/borrows/99999").header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isNotFound());

        Borrow saved = borrowRepository.save(new Borrow(6L, 2L, LocalDate.now(), LocalDate.now()));
        mockMvc.perform(post("/borrows/" + saved.getBorrowId() + "/return")
                        .header("Authorization", "Bearer " + studentToken))
                .andExpect(status().isConflict());
    }
}
