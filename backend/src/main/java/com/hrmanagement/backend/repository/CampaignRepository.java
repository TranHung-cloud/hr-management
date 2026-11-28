package com.hrmanagement.backend.repository;

import com.hrmanagement.backend.entity.Campaign;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface CampaignRepository extends JpaRepository<Campaign, UUID> {
    List<Campaign> findAllByOrderByCpSourceAscCpMediumAsc();
    boolean existsByCpSourceIgnoreCaseAndCpMediumIgnoreCase(String cpSource, String cpMedium);
    boolean existsByCpSourceIgnoreCaseAndCpMediumIgnoreCaseAndCpIdNot(String cpSource, String cpMedium, UUID cpId);
}