package com.library.fine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import com.library.fine.entity.Fine;
import com.library.fine.exception.ResourceNotFoundException;
import com.library.fine.repository.FineRepository;
import com.library.fine.service.FineService;

@ExtendWith(MockitoExtension.class)
class FineServiceTest {

    @Mock
    private FineRepository fineRepository;

    private FineService fineService;

    @BeforeEach
    void setUp() {
        fineService = new FineService(fineRepository);
    }

    @Test
    void calculateFine_whenReturnedWithinBorrowingWindow_returnsNoFineWithoutPersisting() {
        when(fineRepository.findByBorrowId(10L)).thenReturn(Collections.emptyList());

        Fine result = fineService.calculateFine(
                10L,
                6L,
                LocalDate.of(2026, 9, 1),
                LocalDate.of(2026, 9, 8));

        assertThat(result.getBorrowId()).isEqualTo(10L);
        assertThat(result.getAmount()).isZero();
        assertThat(result.getStatus()).isEqualTo("NO FINE");
    }

    @Test
    void calculateFine_whenOverdue_persistsUnpaidFineAtTenPerDay() {
        when(fineRepository.findByBorrowId(20L)).thenReturn(Collections.emptyList());
        when(fineRepository.save(any(Fine.class))).thenAnswer(inv -> {
            Fine f = inv.getArgument(0);
            f.setFineId(1L);
            return f;
        });

        Fine result = fineService.calculateFine(
                20L,
                6L,
                LocalDate.of(2026, 9, 1),
                LocalDate.of(2026, 9, 13)); // 12 days total -> 5 days late -> $50

        assertThat(result.getFineId()).isEqualTo(1L);
        assertThat(result.getAmount()).isEqualTo(50.0);
        assertThat(result.getStatus()).isEqualTo("UNPAID");
        assertThat(result.getUserId()).isEqualTo(6L);
    }

    @Test
    void calculateFine_whenPriorUnpaidFineBecomesOnTime_deletesUnpaidFine() {
        Fine existing = new Fine(30L, 6L, 20.0, "UNPAID");
        when(fineRepository.findByBorrowId(30L)).thenReturn(List.of(existing));

        Fine result = fineService.calculateFine(
                30L,
                6L,
                LocalDate.of(2026, 9, 1),
                LocalDate.of(2026, 9, 5));

        verify(fineRepository).delete(existing);
        assertThat(result.getStatus()).isEqualTo("NO FINE");
    }

    @Test
    void calculateFine_whenReturnDateBeforeIssueDate_throwsIllegalArgumentException() {
        assertThatThrownBy(() -> fineService.calculateFine(
                40L,
                6L,
                LocalDate.of(2026, 9, 10),
                LocalDate.of(2026, 9, 5)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("returnDate cannot be earlier than issueDate");
    }

    @Test
    void payFine_whenUnpaid_transitionsToPaid() {
        Fine unpaid = new Fine(50L, 6L, 40.0, "UNPAID");
        unpaid.setFineId(5L);
        when(fineRepository.findById(5L)).thenReturn(Optional.of(unpaid));
        when(fineRepository.save(any(Fine.class))).thenAnswer(inv -> inv.getArgument(0));

        Fine paid = fineService.payFine(5L);
        assertThat(paid.getStatus()).isEqualTo("PAID");
    }

    @Test
    void payFine_whenAlreadyPaid_throwsIllegalStateException() {
        Fine paid = new Fine(50L, 6L, 40.0, "PAID");
        paid.setFineId(5L);
        when(fineRepository.findById(5L)).thenReturn(Optional.of(paid));

        assertThatThrownBy(() -> fineService.payFine(5L))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already been paid");
    }

    @Test
    void getFineById_whenMissing_throwsResourceNotFoundException() {
        when(fineRepository.findById(999L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> fineService.getFineById(999L))
                .isInstanceOf(ResourceNotFoundException.class);
    }
}
