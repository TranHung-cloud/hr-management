package com.hrmanagement.backend.service;

import com.hrmanagement.backend.entity.InterviewStage;
import java.util.Locale;
import java.util.Set;

/** Compatibility for result columns stored as rounds by the original seed data. */
public final class LegacyOutcomeStages {
    private static final Set<String> NAMES = Set.of("đã tuyển dụng", "đã tuyển", "từ chối");
    private LegacyOutcomeStages() {}
    public static boolean isOutcome(InterviewStage stage) {
        return stage != null && isReservedName(stage.getIsName());
    }
    public static boolean isReservedName(String name) {
        if (name == null) return false;
        String value = name.strip().toLowerCase(Locale.ROOT);
        return NAMES.contains(value) || value.startsWith("[kết quả cũ]");
    }
}
