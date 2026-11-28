package com.library.borrow;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.library.borrow.entity.Borrow;
import com.library.borrow.exception.ResourceNotFoundException;
import com.library.borrow.repository.BorrowRepository;
import com.library.borrow.security.JwtUtil;
import com.library.borrow.service.BorrowService;

@ExtendWith(MockitoExtension.class)
class BorrowServiceTest {

    @Mock
    private BorrowRepository borrowRepository;

    private MockRestServiceServer mockServer;
    private BorrowService borrowService;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        RestClient restClient = builder.build();
        MockHttpServletRequest request = new MockHttpServletRequest();
        JwtUtil jwtUtil = new JwtUtil("MySecretKeyForJWTAuthentication12345678901234567890");
        borrowService = new BorrowService(borrowRepository, restClient, request, jwtUtil);
        ReflectionTestUtils.setField(borrowService, "bookServiceUrl", "http://book-service");
        ReflectionTestUtils.setField(borrowService, "fineServiceUrl", "http://fine-service");
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void borrowBook_callsBookServiceContractAndSavesLoan() {
        when(borrowRepository.findByUserIdAndBookIdAndReturnDateIsNull(6L, 1L))
                .thenReturn(Collections.emptyList());
        when(borrowRepository.save(any(Borrow.class))).thenAnswer(inv -> {
            Borrow b = inv.getArgument(0);
            b.setBorrowId(10L);
            return b;
        });

        mockServer.expect(requestTo("http://book-service/books/1/borrow-copy"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"bookId\":1,\"title\":\"SOA\",\"author\":\"Erl\",\"availableCopies\":4}", MediaType.APPLICATION_JSON));

        Borrow result = borrowService.borrowBook(6L, 1L);

        mockServer.verify();
        assertThat(result.getBorrowId()).isEqualTo(10L);
        assertThat(result.getIssueDate()).isEqualTo(LocalDate.now());
        assertThat(result.getReturnDate()).isNull();
    }

    @Test
    void borrowBook_whenDuplicateActiveLoan_throwsIllegalStateException() {
        Borrow active = new Borrow(6L, 1L, LocalDate.now(), null);
        active.setBorrowId(5L);
        when(borrowRepository.findByUserIdAndBookIdAndReturnDateIsNull(6L, 1L))
                .thenReturn(List.of(active));

        assertThatThrownBy(() -> borrowService.borrowBook(6L, 1L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("active loan");
    }

    @Test
    void borrowBook_whenBookNotFoundInBookService_throwsResourceNotFound() {
        when(borrowRepository.findByUserIdAndBookIdAndReturnDateIsNull(6L, 999L))
                .thenReturn(Collections.emptyList());

        mockServer.expect(requestTo("http://book-service/books/999/borrow-copy"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withStatus(HttpStatus.NOT_FOUND));

        assertThatThrownBy(() -> borrowService.borrowBook(6L, 999L))
                .isInstanceOf(ResourceNotFoundException.class);
        mockServer.verify();
    }

    @Test
    void returnBook_restocksBookAndCallsFineServiceContract() {
        Borrow existing = new Borrow(6L, 1L, LocalDate.now().minusDays(10), null);
        existing.setBorrowId(22L);
        when(borrowRepository.findById(22L)).thenReturn(Optional.of(existing));
        when(borrowRepository.save(any(Borrow.class))).thenAnswer(inv -> inv.getArgument(0));

        mockServer.expect(requestTo("http://book-service/books/1/return-copy"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"bookId\":1,\"availableCopies\":5}", MediaType.APPLICATION_JSON));

        String expectedFineUrl = String.format(
                "http://fine-service/fines/calculate?borrowId=22&userId=6&issueDate=%s&returnDate=%s",
                existing.getIssueDate(), LocalDate.now());
        mockServer.expect(requestTo(expectedFineUrl))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"fineId\":1,\"borrowId\":22,\"amount\":30.0,\"status\":\"UNPAID\"}", MediaType.APPLICATION_JSON));

        Borrow returned = borrowService.returnBook(22L);

        mockServer.verify();
        assertThat(returned.getReturnDate()).isEqualTo(LocalDate.now());
    }
}
