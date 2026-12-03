package com.startupconnect.common.model;

import java.io.Serializable;

/** @param stage one of {@link com.startupconnect.common.Messaging#STAGES} */
public record Idea(String id, String founderId, String founderName, String title, String summary,
                   String sector, String stage, String city, long fundingNeeded, long createdAt)
        implements Serializable {
}
