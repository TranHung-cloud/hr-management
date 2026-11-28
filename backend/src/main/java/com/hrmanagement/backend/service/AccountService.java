package com.hrmanagement.backend.service;

import java.security.SecureRandom;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.hrmanagement.backend.dto.AccountViewDTO;
import com.hrmanagement.backend.dto.AccountViewDetailDTO;
import com.hrmanagement.backend.dto.OptionViewDTO;
import com.hrmanagement.backend.dto.AdminAccountCreateDTO;
import com.hrmanagement.backend.dto.AdminAccountDetailDTO;
import com.hrmanagement.backend.dto.AdminAccountUpdateDTO;
import com.hrmanagement.backend.dto.CandidateAccountDetailDTO;
import com.hrmanagement.backend.dto.CandidateAccountUpdateDTO;
import com.hrmanagement.backend.dto.CandidateRegisterDTO;
import com.hrmanagement.backend.entity.Account;
import com.hrmanagement.backend.entity.Candidate;
import com.hrmanagement.backend.entity.Department;
import com.hrmanagement.backend.entity.Role;
import com.hrmanagement.backend.entity.Skill;
import com.hrmanagement.backend.entity.enums.AccountStatus;
import com.hrmanagement.backend.notification.event.AdminAccountCreatedEvent;
import com.hrmanagement.backend.repository.AccountRepository;
import com.hrmanagement.backend.repository.CandidateRepository;
import com.hrmanagement.backend.repository.DegreeTypeRepository;
import com.hrmanagement.backend.repository.DepartmentRepository;
import com.hrmanagement.backend.repository.RoleRepository;
import com.hrmanagement.backend.repository.SkillRepository;
import com.hrmanagement.backend.security.AppRole;
import com.hrmanagement.backend.security.CustomUserDetails;

import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class AccountService {

    private final AccountRepository accountRepository;
    private final RoleRepository roleRepository;
    private final DepartmentRepository departmentRepository;
    private final CandidateRepository candidateRepository;
    private final DegreeTypeRepository degreeTypeRepository;
    private final SkillRepository skillRepository;
    private final PasswordEncoder passwordEncoder;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional(readOnly = true)
    public Page<AccountViewDTO> getAccountsPage(
            UUID roleId,
            UUID depId,
            String keyword,
            Pageable pageable) {
        // Xử lý pageable mặc định size 10 và sort theo accName
        if (pageable == null || pageable.isUnpaged()) {
            pageable = PageRequest.of(0, 10, Sort.by("accName"));
        } else if (pageable.getSort().isUnsorted()) {
            pageable = PageRequest.of(
                    pageable.getPageNumber(),
                    pageable.getPageSize() > 0 ? pageable.getPageSize() : 10,
                    Sort.by("accName"));
        }

        // Lọc theo role, department và like search theo accName, accEmail, accPhone
        Specification<Account> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (roleId != null) {
                predicates.add(cb.equal(root.get("role").get("roleId"), roleId));
            }

            if (depId != null) {
                predicates.add(cb.equal(root.get("department").get("depId"), depId));
            }

            if (keyword != null && !keyword.trim().isEmpty()) {
                String searchPattern = "%" + keyword.trim().toLowerCase() + "%";
                Predicate nameMatch = cb.like(cb.lower(root.get("accName")), searchPattern);
                Predicate emailMatch = cb.like(cb.lower(root.get("accEmail")), searchPattern);
                Predicate phoneMatch = cb.like(root.get("accPhone"), searchPattern);

                predicates.add(cb.or(nameMatch, emailMatch, phoneMatch));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        // Query và map trực tiếp sang AccountViewDTO
        return accountRepository.findAll(spec, pageable).map(account -> new AccountViewDTO(
                account.getAccId(),
                account.getAccName(),
                account.getAccEmail(),
                account.getAccPhone(),
                account.getRole() != null ? account.getRole().getRoleName() : null,
                account.getAccStatus(),
                account.getDepartment() != null ? account.getDepartment().getDepName() : null));
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public void createAdminAccount(AdminAccountCreateDTO dto) {
        Set<AppRole> allowedRoles = Set.of(
                AppRole.HR_MANAGER,
                AppRole.RECRUITER,
                AppRole.INTERVIEWER);
        if (accountRepository.findByAccEmail(dto.getEmail()).isPresent()) {
            throw new IllegalArgumentException("Email đã tồn tại: " + dto.getEmail());
        }

        Role role = roleRepository.findById(dto.getRoleId())
                .orElseThrow(() -> new IllegalArgumentException("Vai trò không tồn tại với id: " + dto.getRoleId()));

        AppRole appRole = AppRole.fromRoleName(role.getRoleName());
        if (!allowedRoles.contains(appRole)) {
            throw new IllegalArgumentException(
                    "Không thể tạo tài khoản admin với vai trò: " + appRole.getVietnameseName());
        }

        Department department = null;
        if (dto.getDepId() != null) {
            department = departmentRepository.findById(dto.getDepId())
                    .orElseThrow(
                            () -> new IllegalArgumentException("Không tìm thấy phòng ban với id: " + dto.getDepId()));
        }

        // Tự sinh mật khẩu ngẫu nhiên
        String rawPassword = generateRandomPassword(10);

        Account account = new Account();
        account.setAccEmail(dto.getEmail().trim().toLowerCase(java.util.Locale.ROOT));
        account.setAccIsMale(dto.getAccIsMale());
        account.setAccPassword(passwordEncoder.encode(rawPassword));
        account.setRole(role);
        account.setDepartment(department);
        // Name, birth date and phone may be completed later.

        Account saved = accountRepository.save(account);

        // Gửi mail thông tin tài khoản và mật khẩu tạm thời cho nhân viên
        eventPublisher.publishEvent(new AdminAccountCreatedEvent(
                saved.getAccEmail(),
                rawPassword,
                role.getRoleName()));
    }

    @Transactional
    public void createCandidateAccount(CandidateRegisterDTO dto) {
        if (!accountRepository.findByAccEmailIgnoreCase(dto.getAccEmail().trim()).isEmpty()) {
            throw new IllegalArgumentException("Email đã tồn tại: " + dto.getAccEmail());
        }

        // Tìm role Ứng viên (CANDIDATE)
        Role candidateRole = roleRepository.findByRoleName(AppRole.CANDIDATE.getVietnameseName())
                .or(() -> roleRepository.findByRoleName(AppRole.CANDIDATE.name()))
                .orElseThrow(() -> new IllegalStateException("Không tìm thấy vai trò ứng viên trong cơ sở dữ liệu"));

        // 1. Tạo và lưu Account của ứng viên
        Account account = new Account();
        account.setAccEmail(dto.getAccEmail().trim().toLowerCase(java.util.Locale.ROOT));
        account.setAccPassword(passwordEncoder.encode(dto.getAccPassword()));
        account.setAccName(dto.getAccName());
        account.setAccIsMale(dto.getAccIsMale());
        account.setAccDob(dto.getAccDob());
        account.setAccPhone(dto.getAccPhone());
        account.setRole(candidateRole);

        Account savedAccount = accountRepository.save(account);

        // 2. Tạo và lưu Candidate
        Candidate candidate = new Candidate();
        candidate.setCandCvPath(storeCandidateCv(dto.getCandCv()));
        candidate.setAccount(savedAccount);
        candidate.setCandExpYear(dto.getCandExpYear());

        if (dto.getDtId() != null) {
            degreeTypeRepository.findById(dto.getDtId()).ifPresent(candidate::setDt);
        }

        if (dto.getSkillIds() != null && !dto.getSkillIds().isEmpty()) {
            Set<Skill> skills = new HashSet<>(skillRepository.findAllById(dto.getSkillIds()));
            candidate.setSkills(skills);
        }

        if (dto.getCandMajor() != null) {
            candidate.setCandMajor(dto.getCandMajor());
        }

        candidateRepository.save(candidate);
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public void inactiveAccounts(List<UUID> accIds) {
        if (accIds == null || accIds.isEmpty())
            return;
        for (UUID accId : accIds) {
            Account account = accountRepository.findById(accId)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản với id: " + accId));
            if (account.getAccStatus() == AccountStatus.INACTIVE) {
                throw new IllegalArgumentException("Tài khoản với id: " + accId + " đã bị vô hiệu hóa");
            }
            account.setAccStatus(AccountStatus.INACTIVE);
            accountRepository.save(account);
        }
    }

    @PreAuthorize("hasRole('HR_MANAGER')")
    @Transactional
    public void activeAccounts(List<UUID> accIds) {
        if (accIds == null || accIds.isEmpty())
            return;
        for (UUID accId : accIds) {
            Account account = accountRepository.findById(accId)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản với id: " + accId));
            if (account.getAccStatus() == AccountStatus.ACTIVE) {
                throw new IllegalArgumentException("Tài khoản với id: " + accId + " đã được kích hoạt");
            }
            account.setAccStatus(AccountStatus.ACTIVE);
            accountRepository.save(account);
        }
    }

    private String generateRandomPassword(int length) {
        final String chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%&*";
        SecureRandom random = new SecureRandom();
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(chars.charAt(random.nextInt(chars.length())));
        }
        return sb.toString();
    }

    public Account getCurrentAccount() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new AccessDeniedException("Người dùng chưa được xác thực");
        }

        Object principal = authentication.getPrincipal();
        if (principal instanceof CustomUserDetails userDetails) {
            return accountRepository.findById(userDetails.getAccId())
                    .orElseThrow(() -> new AccessDeniedException("Không tìm thấy tài khoản hiện tại"));
        }

        throw new AccessDeniedException("Không xác định được danh tính người dùng hiện tại");
    }

    @Transactional(readOnly = true)
    public Object getCurrentAccountDetails() {
        Account currentAccount = getCurrentAccount();
        String roleName = currentAccount.getRole() != null
                ? currentAccount.getRole().getRoleName()
                : null;
        if (roleName == null) {
            throw new IllegalStateException("Tài khoản hiện tại không có vai trò");
        }
        if (roleName.equalsIgnoreCase(AppRole.CANDIDATE.name())
                || roleName.equalsIgnoreCase(AppRole.CANDIDATE.getVietnameseName())) {
            Candidate candidate = candidateRepository.findByAccount_AccId(currentAccount.getAccId())
                    .orElseThrow(() -> new IllegalStateException(
                            "Không tìm thấy thông tin ứng viên cho tài khoản hiện tại"));
            return new AccountViewDetailDTO(
                    currentAccount.getAccName(), currentAccount.getAccEmail(), currentAccount.getAccIsMale(),
                    currentAccount.getAccDob(), currentAccount.getAccPhone(), null, candidate.getCandExpYear(),
                    candidate.getCandCvPath(), candidate.getCandMajor(),
                    candidate.getSkills() != null ? candidate.getSkills().stream()
                            .map(skill -> new OptionViewDTO(skill.getSkillId(), skill.getSkillName())).toList()
                            : new ArrayList<>(),
                    candidate.getDt() != null
                            ? new OptionViewDTO(candidate.getDt().getDtId(), candidate.getDt().getDtName())
                            : null);
        } else {
            String depName = currentAccount.getDepartment() != null
                    ? currentAccount.getDepartment().getDepName()
                    : null;
            return new AccountViewDetailDTO(
                    currentAccount.getAccName(), currentAccount.getAccEmail(), currentAccount.getAccIsMale(),
                    currentAccount.getAccDob(), currentAccount.getAccPhone(),
                    currentAccount.getDepartment() != null
                            ? new OptionViewDTO(currentAccount.getDepartment().getDepId(), depName)
                            : null,
                    null, null, null, new ArrayList<>(), null);
        }
    }

    @Transactional(readOnly = true)
    public List<OptionViewDTO> getSkills() {
        return skillRepository.findAll().stream()
                .map(skill -> new OptionViewDTO(skill.getSkillId(), skill.getSkillName())).toList();
    }

    @Transactional
    public void updateAdminAccount(AdminAccountUpdateDTO dto) {
        Account currentAccount = getCurrentAccount();
        Department department = departmentRepository.findById(dto.getDepId())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phòng ban với id: " + dto.getDepId()));
        if (currentAccount.getRole().getRoleName().equalsIgnoreCase(AppRole.CANDIDATE.name())
                || currentAccount.getRole().getRoleName().equalsIgnoreCase(AppRole.CANDIDATE.getVietnameseName())) {
            throw new IllegalArgumentException("Không thể cập nhật thông tin tài khoản ứng viên bằng phương thức này");
        }
        if (dto.getAccPassword() != null && !dto.getAccPassword().isEmpty()) {
            currentAccount.setAccPassword(passwordEncoder.encode(dto.getAccPassword()));
        }
        currentAccount.setAccName(dto.getAccName());
        currentAccount.setAccEmail(dto.getAccEmail());
        currentAccount.setAccIsMale(dto.getAccIsMale());
        currentAccount.setAccDob(dto.getAccDob());
        currentAccount.setAccPhone(dto.getAccPhone());
        currentAccount.setDepartment(department);
        accountRepository.save(currentAccount);
    }

    @Transactional
    public void updateCandidateAccount(CandidateAccountUpdateDTO dto) {
        Account currentAccount = getCurrentAccount();
        if (!currentAccount.getRole().getRoleName().equalsIgnoreCase(AppRole.CANDIDATE.name())
                && !currentAccount.getRole().getRoleName().equalsIgnoreCase(AppRole.CANDIDATE.getVietnameseName())) {
            throw new IllegalArgumentException("Không thể cập nhật thông tin tài khoản admin bằng phương thức này");
        }
        Candidate candidate = candidateRepository.findByAccount_AccId(currentAccount.getAccId())
                .orElseThrow(() -> new IllegalStateException(
                        "Không tìm thấy thông tin ứng viên cho tài khoản hiện tại"));

        currentAccount.setAccName(dto.getAccName());
        currentAccount.setAccEmail(dto.getAccEmail());
        currentAccount.setAccIsMale(dto.getAccIsMale());
        currentAccount.setAccDob(dto.getAccDob());
        currentAccount.setAccPhone(dto.getAccPhone());

        candidate.setCandExpYear(dto.getCandExpYear());
        if (dto.getCandCv() != null && !dto.getCandCv().isEmpty()) {
            validateCandidateCv(dto.getCandCv());
            deleteCandidateCv(candidate.getCandCvPath());
            candidate.setCandCvPath(storeCandidateCv(dto.getCandCv()));
        }
        candidate.setCandMajor(dto.getCandMajor());

        if (dto.getDtId() != null) {
            degreeTypeRepository.findById(dto.getDtId()).ifPresent(candidate::setDt);
        }

        if (dto.getSkillIds() != null) {
            Set<Skill> skills = new HashSet<>(skillRepository.findAllById(dto.getSkillIds()));
            candidate.setSkills(skills);
        }

        accountRepository.save(currentAccount);
        candidateRepository.save(candidate);
    }

    private String storeCandidateCv(MultipartFile cv) {
        validateCandidateCv(cv);
        try {
            byte[] content = cv.getBytes();
            Path uploadsDirectory = Paths.get("frontend", "public", "uploads", "cv");
            Path workingDirectory = Paths.get("").toAbsolutePath();
            if (workingDirectory.getFileName() != null
                    && workingDirectory.getFileName().toString().equals("backend")) {
                uploadsDirectory = Paths.get("..", "frontend", "public", "uploads", "cv");
            }
            Files.createDirectories(uploadsDirectory);
            String filename = UUID.randomUUID() + ".pdf";
            Files.write(uploadsDirectory.resolve(filename), content);
            return "/uploads/cv/" + filename;
        } catch (IOException e) {
            throw new IllegalStateException("Không thể lưu file CV", e);
        }
    }

    private void validateCandidateCv(MultipartFile cv) {
        if (cv == null || cv.isEmpty()) {
            throw new IllegalArgumentException("CV PDF là bắt buộc");
        }
        String originalFilename = cv.getOriginalFilename();
        if (originalFilename == null || !originalFilename.toLowerCase().endsWith(".pdf")) {
            throw new IllegalArgumentException("CV phải là file PDF");
        }
        try {
            byte[] content = cv.getBytes();
            if (content.length < 5 || content[0] != '%' || content[1] != 'P'
                    || content[2] != 'D' || content[3] != 'F' || content[4] != '-') {
                throw new IllegalArgumentException("Nội dung CV không phải file PDF hợp lệ");
            }
        } catch (IOException e) {
            throw new IllegalStateException("Không thể đọc file CV", e);
        }
    }

    private void deleteCandidateCv(String cvPath) {
        if (cvPath == null || !cvPath.startsWith("/uploads/cv/")) {
            return;
        }
        String filename = cvPath.substring("/uploads/cv/".length());
        if (filename.isBlank() || filename.contains("/") || filename.contains("\\")) {
            return;
        }
        Path uploadsDirectory = Paths.get("frontend", "public", "uploads", "cv");
        Path workingDirectory = Paths.get("").toAbsolutePath();
        if (workingDirectory.getFileName() != null
                && workingDirectory.getFileName().toString().equals("backend")) {
            uploadsDirectory = Paths.get("..", "frontend", "public", "uploads", "cv");
        }
        try {
            Files.deleteIfExists(uploadsDirectory.resolve(filename));
        } catch (IOException e) {
            throw new IllegalStateException("Không thể xóa CV cũ", e);
        }
    }

    @PreAuthorize("hasAnyRole('HR_MANAGER', 'RECRUITER', 'INTERVIEWER')")
    @Transactional
    public Object getAccountDetailsById(UUID accId) {
        Account account = accountRepository.findById(accId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản với id: " + accId));
        String roleName = account.getRole() != null
                ? account.getRole().getRoleName()
                : null;
        if (roleName == null) {
            throw new IllegalStateException("Tài khoản không có vai trò");
        }
        if (roleName.equalsIgnoreCase(AppRole.CANDIDATE.name())
                || roleName.equalsIgnoreCase(AppRole.CANDIDATE.getVietnameseName())) {
            Candidate candidate = candidateRepository.findByAccount_AccId(account.getAccId())
                    .orElseThrow(() -> new IllegalStateException(
                            "Không tìm thấy thông tin ứng viên cho tài khoản này"));
            return new CandidateAccountDetailDTO(
                    account.getAccId(),
                    account.getAccName(),
                    account.getAccEmail(),
                    account.getAccIsMale(),
                    account.getAccDob(),
                    account.getAccPhone(),
                    candidate.getCandExpYear(),
                    candidate.getCandCvPath(),
                    candidate.getCandMajor(),
                    candidate.getSkills() != null
                            ? candidate.getSkills().stream().map(Skill::getSkillName).toList()
                            : new ArrayList<>(),
                    candidate.getDt().getDtName(),
                    account.getAccStatus());
        } else {
            String depName = account.getDepartment() != null
                    ? account.getDepartment().getDepName()
                    : null;
            return new AdminAccountDetailDTO(
                    account.getAccId(),
                    account.getAccName(),
                    account.getAccEmail(),
                    account.getAccIsMale(),
                    account.getAccDob(),
                    account.getAccPhone(),
                    roleName,
                    depName,
                    account.getAccStatus());
        }
    }

    @Transactional
    public void changePassword(String oldPassword, String newPassword) {
        Account account = getCurrentAccount();

        if (!passwordEncoder.matches(oldPassword, account.getAccPassword())) {
            throw new IllegalArgumentException("Mật khẩu cũ không đúng");
        }

        account.setAccPassword(passwordEncoder.encode(newPassword));
        accountRepository.save(account);
    }
}
