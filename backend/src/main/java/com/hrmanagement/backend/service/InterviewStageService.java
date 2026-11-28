package com.hrmanagement.backend.service;

import com.hrmanagement.backend.entity.InterviewStage;
import com.hrmanagement.backend.repository.InterviewProcessRepository;
import com.hrmanagement.backend.repository.InterviewStageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.HashSet;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class InterviewStageService {
    private final InterviewStageRepository stages;
    private final InterviewProcessRepository interviews;

    public record StageView(UUID id, String name, Integer order, boolean inUse, boolean historyOnly) {}

    public List<StageView> list() {
        var used = new HashSet<>(interviews.findUsedStageIds());
        return stages.findAllByOrderByIsOrderAscIsIdAsc().stream()
                .map(stage -> view(stage, used.contains(stage.getIsId()))).toList();
    }

    @Transactional
    public StageView create(String name, int order) {
        return save(new InterviewStage(), name, order, false);
    }

    @Transactional
    public StageView update(UUID id, String name, int order) {
        var stage = locked(id);
        if (LegacyOutcomeStages.isOutcome(stage)) throw conflict("Vòng kết quả cũ chỉ dùng để lưu lịch sử.");
        boolean inUse = interviews.existsByInterviewStage_IsId(id);
        if (inUse && !stage.getIsOrder().equals(order)) {
            throw conflict("Vòng đã có hồ sơ nên không thể đổi thứ tự.");
        }
        return save(stage, name, order, inUse);
    }

    @Transactional
    public void delete(UUID id) {
        var stage = locked(id);
        if (interviews.existsByInterviewStage_IsId(id)) {
            throw conflict("Vòng đã có hồ sơ nên không thể xóa.");
        }
        stages.delete(stage);
        stages.flush();
    }

    private StageView save(InterviewStage stage, String name, int order, boolean inUse) {
        String normalizedName = name.strip();
        if (LegacyOutcomeStages.isReservedName(normalizedName))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đã tuyển và Từ chối là kết quả hồ sơ, không tạo thành vòng phỏng vấn.");
        for (var other : stages.findAll()) {
            if (other.getIsId().equals(stage.getIsId())) continue;
            if (other.getIsName().equalsIgnoreCase(normalizedName)) throw conflict("Tên vòng đã được sử dụng.");
            if (other.getIsOrder().equals(order)) throw conflict("Thứ tự này đã được sử dụng.");
        }
        stage.setIsName(normalizedName);
        stage.setIsOrder(order);
        return view(stages.saveAndFlush(stage), inUse);
    }

    private InterviewStage locked(UUID id) {
        return stages.findLockedById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Vòng phỏng vấn không tồn tại."));
    }

    private StageView view(InterviewStage stage, boolean inUse) {
        return new StageView(stage.getIsId(), stage.getIsName(), stage.getIsOrder(), inUse, LegacyOutcomeStages.isOutcome(stage));
    }

    private ResponseStatusException conflict(String detail) {
        return new ResponseStatusException(HttpStatus.CONFLICT, detail);
    }
}
