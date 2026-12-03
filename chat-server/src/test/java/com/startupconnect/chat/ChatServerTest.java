package com.startupconnect.chat;

import org.junit.jupiter.api.Test;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ChatServerTest {

    @Test
    void relaysOnlyBetweenAllowedUsers() throws Exception {
        ChatServer server = new ChatServer(0, (a, b) -> !a.equals("stranger") && !b.equals("stranger"));
        Thread t = new Thread(server::serve);
        t.setDaemon(true);
        t.start();

        try (Socket alice = new Socket("localhost", server.port());
             Socket bob = new Socket("localhost", server.port());
             Socket stranger = new Socket("localhost", server.port())) {
            Client a = new Client(alice), b = new Client(bob), s = new Client(stranger);

            assertEquals("OK", a.send("LOGIN alice"));
            assertEquals("OK", b.send("LOGIN bob"));
            assertEquals("OK", s.send("LOGIN stranger"));

            a.out.println("MSG bob hello bob!");
            assertEquals("MSG alice hello bob!", b.in.readLine());

            assertEquals("ERROR you can only chat after the founder accepts", s.send("MSG bob hi"));
            assertEquals("ERROR user is offline", a.send("MSG carol hi"));
        } finally {
            server.close();
        }
    }

    private static class Client {
        final PrintWriter out;
        final BufferedReader in;

        Client(Socket socket) throws Exception {
            out = new PrintWriter(socket.getOutputStream(), true, StandardCharsets.UTF_8);
            in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        }

        String send(String line) throws Exception {
            out.println(line);
            return in.readLine();
        }
    }
}
