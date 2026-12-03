package com.startupconnect.common.model;

import java.io.Serializable;

public record Idea(String id, String founderId, String founderName, String title, String summary,
                   String sector, long fundingNeeded, long createdAt) implements Serializable {
}
