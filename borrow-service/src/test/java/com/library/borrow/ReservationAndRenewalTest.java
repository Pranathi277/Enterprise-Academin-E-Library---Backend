package com.library.borrow;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import com.library.borrow.entity.Borrow;
import com.library.borrow.entity.Reservation;
import com.library.borrow.repository.BorrowRepository;
import com.library.borrow.repository.ReservationRepository;
import com.library.borrow.security.JwtUtil;
import com.library.borrow.service.BorrowService;
import com.library.borrow.service.ReservationService;

@ExtendWith(MockitoExtension.class)
class ReservationAndRenewalTest {

    @Mock
    private BorrowRepository borrowRepository;

    @Mock
    private ReservationRepository reservationRepository;

    private MockRestServiceServer mockServer;
    private BorrowService borrowService;
    private ReservationService reservationService;

    @BeforeEach
    void setUp() {
        RestClient.Builder builder = RestClient.builder();
        mockServer = MockRestServiceServer.bindTo(builder).build();
        RestClient restClient = builder.build();
        MockHttpServletRequest request = new MockHttpServletRequest();
        JwtUtil jwtUtil = new JwtUtil("MySecretKeyForJWTAuthentication12345678901234567890");
        borrowService = new BorrowService(borrowRepository, reservationRepository, restClient, request, jwtUtil);
        ReflectionTestUtils.setField(borrowService, "bookServiceUrl", "http://book-service");
        ReflectionTestUtils.setField(borrowService, "fineServiceUrl", "http://fine-service");

        reservationService = new ReservationService(
                reservationRepository, borrowRepository, borrowService, restClient, request, jwtUtil);
        ReflectionTestUtils.setField(reservationService, "bookServiceUrl", "http://book-service");
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void renewBorrow_extendsDueDateWhenNoUnpaidFinesOrWaitlist() {
        Borrow loan = new Borrow(2L, 1L, LocalDate.now().minusDays(2), null);
        loan.setBorrowId(10L);
        LocalDate originalDue = loan.getDueDate();

        when(borrowRepository.findById(10L)).thenReturn(Optional.of(loan));
        when(reservationRepository.findByBookIdAndStatusInOrderByCreatedAtAsc(eq(1L), any()))
                .thenReturn(Collections.emptyList());
        when(borrowRepository.save(any(Borrow.class))).thenAnswer(inv -> inv.getArgument(0));

        mockServer.expect(requestTo("http://fine-service/fines/user/2"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("[]", MediaType.APPLICATION_JSON));

        Borrow renewed = borrowService.renewBorrow(10L);

        mockServer.verify();
        assertThat(renewed.getRenewalCount()).isEqualTo(1);
        assertThat(renewed.getDueDate()).isEqualTo(originalDue.plusDays(7));
    }

    @Test
    void renewBorrow_blockedWhenUnpaidFineExists() {
        Borrow loan = new Borrow(2L, 1L, LocalDate.now().minusDays(2), null);
        loan.setBorrowId(11L);
        when(borrowRepository.findById(11L)).thenReturn(Optional.of(loan));

        mockServer.expect(requestTo("http://fine-service/fines/user/2"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("[{\"fineId\":1,\"borrowId\":9,\"amount\":20.0,\"status\":\"UNPAID\"}]",
                        MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> borrowService.renewBorrow(11L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("unpaid overdue fines");
        mockServer.verify();
    }

    @Test
    void createReservation_whenOutOfStock_placesUserInWaitlist() {
        when(borrowRepository.findByUserIdAndBookIdAndReturnDateIsNull(3L, 5L)).thenReturn(Collections.emptyList());
        when(reservationRepository.findByUserIdAndBookIdAndStatusIn(eq(3L), eq(5L), any()))
                .thenReturn(Collections.emptyList());
        when(reservationRepository.save(any(Reservation.class))).thenAnswer(inv -> {
            Reservation r = inv.getArgument(0);
            r.setReservationId(101L);
            return r;
        });
        when(reservationRepository.findByBookIdAndStatusInOrderByCreatedAtAsc(eq(5L), any()))
                .thenAnswer(inv -> {
                    Reservation r = new Reservation(3L, 5L, "PENDING");
                    r.setReservationId(101L);
                    return List.of(r);
                });

        mockServer.expect(requestTo("http://book-service/books/5"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"bookId\":5,\"title\":\"DDIA\",\"author\":\"Kleppmann\",\"availableCopies\":0}",
                        MediaType.APPLICATION_JSON));

        Reservation created = reservationService.createReservation(3L, 5L);

        mockServer.verify();
        assertThat(created.getReservationId()).isEqualTo(101L);
        assertThat(created.getStatus()).isEqualTo("PENDING");
        assertThat(created.getQueuePosition()).isEqualTo(1);
    }

    @Test
    void returnBook_promotesNextPendingReservationToReadyForPickup() {
        Borrow existing = new Borrow(2L, 5L, LocalDate.now().minusDays(2), null);
        existing.setBorrowId(30L);
        Reservation waiting = new Reservation(3L, 5L, "PENDING");
        waiting.setReservationId(201L);

        when(borrowRepository.findById(30L)).thenReturn(Optional.of(existing));
        when(borrowRepository.save(any(Borrow.class))).thenAnswer(inv -> inv.getArgument(0));
        when(reservationRepository.findByBookIdAndStatusOrderByCreatedAtAsc(5L, "PENDING"))
                .thenReturn(List.of(waiting));
        when(reservationRepository.save(any(Reservation.class))).thenAnswer(inv -> inv.getArgument(0));

        mockServer.expect(requestTo("http://book-service/books/5/return-copy"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"bookId\":5,\"availableCopies\":1}", MediaType.APPLICATION_JSON));

        String fineUrl = String.format(
                "http://fine-service/fines/calculate?borrowId=30&userId=2&issueDate=%s&returnDate=%s",
                existing.getIssueDate(), LocalDate.now());
        mockServer.expect(requestTo(fineUrl))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"fineId\":null,\"borrowId\":30,\"amount\":0.0,\"status\":\"NO FINE\"}",
                        MediaType.APPLICATION_JSON));

        borrowService.returnBook(30L);

        mockServer.verify();
        assertThat(waiting.getStatus()).isEqualTo("READY_FOR_PICKUP");
        assertThat(waiting.getExpiresAt()).isNotNull();
    }

    @Test
    void claimReservation_checksOutBookAndMarksFulfilled() {
        Reservation ready = new Reservation(3L, 5L, "READY_FOR_PICKUP");
        ready.setReservationId(201L);

        when(reservationRepository.findById(201L)).thenReturn(Optional.of(ready));
        when(borrowRepository.findByUserIdAndBookIdAndReturnDateIsNull(3L, 5L)).thenReturn(Collections.emptyList());
        when(borrowRepository.save(any(Borrow.class))).thenAnswer(inv -> {
            Borrow b = inv.getArgument(0);
            b.setBorrowId(55L);
            return b;
        });
        when(reservationRepository.save(any(Reservation.class))).thenAnswer(inv -> inv.getArgument(0));

        mockServer.expect(requestTo("http://book-service/books/5"))
                .andExpect(method(HttpMethod.GET))
                .andRespond(withSuccess("{\"bookId\":5,\"availableCopies\":1}", MediaType.APPLICATION_JSON));
        mockServer.expect(requestTo("http://book-service/books/5/borrow-copy"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"bookId\":5,\"availableCopies\":0}", MediaType.APPLICATION_JSON));

        Map<String, Object> claimed = reservationService.claimReservation(201L);

        mockServer.verify();
        assertThat(ready.getStatus()).isEqualTo("FULFILLED");
        assertThat(((Borrow) claimed.get("borrow")).getBorrowId()).isEqualTo(55L);
    }
}
