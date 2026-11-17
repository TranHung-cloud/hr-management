package com.hrmanagement.backend.repository;

import com.hrmanagement.backend.entity.Department;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DepartmentRepository extends JpaRepository<Department, UUID> {
    List<Department> findAllByOrderByDepNameAsc();
    boolean existsByDepNameIgnoreCase(String depName);
    boolean existsByDepNameIgnoreCaseAndDepIdNot(String depName, UUID depId);
}