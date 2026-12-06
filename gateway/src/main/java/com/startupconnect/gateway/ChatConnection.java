package com.startupconnect.gateway;

import com.startupconnect.common.Messaging;

import java.io.BufferedReader;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.function.Consumer;

/** TCP client to the chat server, one per connected web user. Lines received are handed to onLine on a reader thread. */
public class ChatConnection implements Closeable {

    private final Socket socket;
    private final PrintWriter out;

    public ChatConnection(String userId, Consumer<String> onLine) throws IOException {
        socket = new Socket(Messaging.CHAT_HOST, Messaging.CHAT_PORT);
        out = new PrintWriter(socket.getOutputStream(), true, StandardCharsets.UTF_8);
        BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        // readLine() blocks, so incoming messages are read on their own thread; sending stays on the caller's thread.
        Thread reader = new Thread(() -> {
            try {
                String line;
                while ((line = in.readLine()) != null) onLine.accept(line);
            } catch (IOException e) {
                if (!socket.isClosed()) onLine.accept("ERROR chat connection lost");
            }
        }, "chat-reader-" + userId);
        reader.setDaemon(true);
        reader.start();
        send("LOGIN " + userId);
    }

    public synchronized void send(String line) {
        out.println(line);
    }

    public void sendMessage(String to, String text) {
        // The protocol is line-based: a newline inside the text would split the message.
        send("MSG " + to + " " + text.replace('\r', ' ').replace('\n', ' '));
    }

    @Override
    public void close() throws IOException {
        socket.close();
    }
}
