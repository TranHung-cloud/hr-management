package com.hrmanagement.backend.repository;

import com.hrmanagement.backend.entity.Skill;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface SkillRepository extends JpaRepository<Skill, UUID> {
    List<Skill> findAllByOrderBySkillNameAsc();
    boolean existsBySkillNameIgnoreCase(String skillName);
    boolean existsBySkillNameIgnoreCaseAndSkillIdNot(String skillName, UUID skillId);
}