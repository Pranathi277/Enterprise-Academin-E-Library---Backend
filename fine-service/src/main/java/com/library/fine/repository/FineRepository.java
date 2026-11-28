package com.library.fine.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.library.fine.entity.Fine;

public interface FineRepository extends JpaRepository<Fine, Long> {

    List<Fine> findByBorrowId(Long borrowId);

    List<Fine> findByUserId(Long userId);

    List<Fine> findByStatusIgnoreCase(String status);

}