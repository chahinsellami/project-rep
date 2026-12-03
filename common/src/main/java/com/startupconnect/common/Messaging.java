package com.startupconnect.common;

import java.util.List;

/** JMS destination names and shared constants, used by the publisher (RMI server) and subscriber (gateway). */
public final class Messaging {
    private Messaging() {
    }

    public static final String BROKER_URL = "tcp://localhost:61616";
    public static final String CHAT_HOST = "localhost";
    public static final int CHAT_PORT = 5555;

    public static final List<String> SECTORS =
            List.of("fintech", "health", "edtech", "agritech", "greentech", "ecommerce", "ai", "other");

    /** How far the startup has gone, from a bare idea to a paying business. */
    public static final List<String> STAGES = List.of("idea", "prototype", "customers", "revenue");

    /** One topic per sector, e.g. ideas.fintech. Subscribers can use the wildcard ideas.> */
    public static String ideaTopic(String sector) {
        return "ideas." + sector;
    }

    /** One queue per user, e.g. notify.u3: interest received (founder) or answer (investor). */
    public static String userQueue(String userId) {
        return "notify." + userId;
    }
}
