package com.startupconnect.common.model;

import java.io.Serializable;

/** Public view of a user (never carries the password). */
public record User(String id, String name, Role role) implements Serializable {
}
