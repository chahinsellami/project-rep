package com.startupconnect.gateway;

import com.startupconnect.common.model.User;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Session tokens handed to the browser after login, so the client never chooses its own user id.
 * shortcut: tokens live in memory and never expire; use JWT or Spring Security for a real deployment.
 */
@Service
public class AuthService {

    private final Map<String, User> sessions = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    public String open(User user) {
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        String token = HexFormat.of().formatHex(bytes);
        sessions.put(token, user);
        return token;
    }

    /** @return the user, or null when the token is missing or unknown */
    public User find(String token) {
        return token == null ? null : sessions.get(token);
    }

    public User fromHeader(String authorization) {
        if (authorization == null || !authorization.startsWith("Bearer ")) return null;
        return find(authorization.substring(7));
    }
}
