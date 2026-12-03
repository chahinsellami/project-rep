package com.startupconnect.common.model;

import java.io.Serializable;

/** An investor's interest in an idea, which the founder accepts or declines. */
public record Interest(String id, String ideaId, String ideaTitle, String investorId, String investorName,
                       String founderId, String founderName, String message, Status status, long createdAt)
        implements Serializable {

    public enum Status { PENDING, ACCEPTED, DECLINED }

    public Interest withStatus(Status newStatus) {
        return new Interest(id, ideaId, ideaTitle, investorId, investorName, founderId, founderName,
                message, newStatus, createdAt);
    }
}
