package com.hrmanagement.backend.repository;

import com.hrmanagement.backend.entity.InterviewStage;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InterviewStageRepository extends JpaRepository<InterviewStage, UUID> {
    List<InterviewStage> findAllByOrderByIsOrderAscIsIdAsc();

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from InterviewStage s where s.isId = :id")
    Optional<InterviewStage> findLockedById(@Param("id") UUID id);

    Optional<InterviewStage> findFirstByIsOrderGreaterThanOrderByIsOrderAscIsIdAsc(Integer isOrder);
}
