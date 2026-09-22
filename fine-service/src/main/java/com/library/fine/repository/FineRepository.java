package com.library.fine.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.library.fine.entity.Fine;

public interface FineRepository extends JpaRepository<Fine, Long> {

}