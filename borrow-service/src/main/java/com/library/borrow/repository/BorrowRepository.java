package com.library.borrow.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.library.borrow.entity.Borrow;

public interface BorrowRepository extends JpaRepository<Borrow, Long> {

    List<Borrow> findByUserIdAndBookIdAndReturnDateIsNull(Long userId, Long bookId);

    List<Borrow> findByUserId(Long userId);

    List<Borrow> findByReturnDateIsNull();
}
