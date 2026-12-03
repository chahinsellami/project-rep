package com.startupconnect.server;

import com.startupconnect.common.model.Idea;
import com.startupconnect.common.model.Interest;

/** Pushes business events to the outside world (JMS in production, a no-op in tests). */
public interface EventPublisher {

    /** Broadcast on the sector topic. */
    void ideaPosted(Idea idea);

    /** Point-to-point notification on the user's queue. type = INTEREST_RECEIVED | INTEREST_ANSWERED */
    void notifyUser(String userId, String type, Interest interest);
}
