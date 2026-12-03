package com.startupconnect.common;

/** A business error (bad credentials, unknown idea...) sent back to the RMI client. */
public class AppException extends Exception {
    public AppException(String message) {
        super(message);
    }
}
