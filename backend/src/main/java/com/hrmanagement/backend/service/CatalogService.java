package com.hrmanagement.backend.service;

import com.hrmanagement.backend.dto.CatalogDTO.*;
import com.hrmanagement.backend.dto.DepartmentViewDTO;
import com.hrmanagement.backend.entity.Campaign;
import com.hrmanagement.backend.entity.Department;
import com.hrmanagement.backend.entity.Skill;
import com.hrmanagement.backend.repository.CampaignRepository;
import com.hrmanagement.backend.repository.DepartmentRepository;
import com.hrmanagement.backend.repository.SkillRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class CatalogService {

    private final DepartmentRepository departmentRepository;
    private final SkillRepository skillRepository;
    private final CampaignRepository campaignRepository;

    // ==================== PHÒNG BAN ====================

    @Transactional(readOnly = true)
    public List<DepartmentViewDTO> getAllDepartments() {
        return departmentRepository.findAllByOrderByDepNameAsc().stream()
                .map(d -> new DepartmentViewDTO(d.getDepId(), d.getDepName()))
                .toList();
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public DepartmentViewDTO createDepartment(DepartmentRequest req) {
        String name = req.depName().trim();
        if (departmentRepository.existsByDepNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên phòng ban đã tồn tại.");
        }
        Department dep = new Department();
        dep.setDepName(name);
        Department saved = departmentRepository.save(dep);
        return new DepartmentViewDTO(saved.getDepId(), saved.getDepName());
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public DepartmentViewDTO updateDepartment(UUID id, DepartmentRequest req) {
        Department dep = departmentRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phòng ban."));
        String name = req.depName().trim();
        if (departmentRepository.existsByDepNameIgnoreCaseAndDepIdNot(name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên phòng ban đã tồn tại.");
        }
        dep.setDepName(name);
        Department saved = departmentRepository.save(dep);
        return new DepartmentViewDTO(saved.getDepId(), saved.getDepName());
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public void deleteDepartment(UUID id) {
        if (!departmentRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy phòng ban.");
        }
        try {
            departmentRepository.deleteById(id);
            departmentRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Không thể xóa phòng ban đang có nhân viên hoặc tin tuyển dụng sử dụng."
            );
        }
    }

    // ==================== KỸ NĂNG ====================

    @Transactional(readOnly = true)
    public List<SkillViewDTO> getAllSkills() {
        return skillRepository.findAllByOrderBySkillNameAsc().stream()
                .map(s -> new SkillViewDTO(s.getSkillId(), s.getSkillName()))
                .toList();
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public SkillViewDTO createSkill(SkillRequest req) {
        String name = req.skillName().trim();
        if (skillRepository.existsBySkillNameIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Kỹ năng này đã tồn tại.");
        }
        Skill skill = new Skill();
        skill.setSkillName(name);
        Skill saved = skillRepository.save(skill);
        return new SkillViewDTO(saved.getSkillId(), saved.getSkillName());
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public SkillViewDTO updateSkill(UUID id, SkillRequest req) {
        Skill skill = skillRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy kỹ năng."));
        String name = req.skillName().trim();
        if (skillRepository.existsBySkillNameIgnoreCaseAndSkillIdNot(name, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Kỹ năng này đã tồn tại.");
        }
        skill.setSkillName(name);
        Skill saved = skillRepository.save(skill);
        return new SkillViewDTO(saved.getSkillId(), saved.getSkillName());
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public void deleteSkill(UUID id) {
        if (!skillRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy kỹ năng.");
        }
        try {
            skillRepository.deleteById(id);
            skillRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Không thể xóa kỹ năng đang được gắn với tin tuyển dụng hoặc hồ sơ ứng viên."
            );
        }
    }

    // ==================== CHIẾN DỊCH ====================

    @Transactional(readOnly = true)
    public List<CampaignViewDTO> getAllCampaigns() {
        return campaignRepository.findAllByOrderByCpSourceAscCpMediumAsc().stream()
                .map(c -> new CampaignViewDTO(c.getCpId(), c.getCpSource(), c.getCpMedium()))
                .toList();
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public CampaignViewDTO createCampaign(CampaignRequest req) {
        String source = req.cpSource().trim();
        String medium = req.cpMedium().trim();
        if (campaignRepository.existsByCpSourceIgnoreCaseAndCpMediumIgnoreCase(source, medium)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chiến dịch với nguồn và kênh này đã tồn tại.");
        }
        Campaign cp = new Campaign();
        cp.setCpSource(source);
        cp.setCpMedium(medium);
        Campaign saved = campaignRepository.save(cp);
        return new CampaignViewDTO(saved.getCpId(), saved.getCpSource(), saved.getCpMedium());
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public CampaignViewDTO updateCampaign(UUID id, CampaignRequest req) {
        Campaign cp = campaignRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch."));
        String source = req.cpSource().trim();
        String medium = req.cpMedium().trim();
        if (campaignRepository.existsByCpSourceIgnoreCaseAndCpMediumIgnoreCaseAndCpIdNot(source, medium, id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chiến dịch với nguồn và kênh này đã tồn tại.");
        }
        cp.setCpSource(source);
        cp.setCpMedium(medium);
        Campaign saved = campaignRepository.save(cp);
        return new CampaignViewDTO(saved.getCpId(), saved.getCpSource(), saved.getCpMedium());
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public void deleteCampaign(UUID id) {
        if (!campaignRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy chiến dịch.");
        }
        try {
            campaignRepository.deleteById(id);
            campaignRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Không thể xóa chiến dịch đang được gắn với tin tuyển dụng."
            );
        }
    }
}