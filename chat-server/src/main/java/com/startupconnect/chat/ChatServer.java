package com.startupconnect.chat;

import com.startupconnect.common.IdeaService;
import com.startupconnect.common.Messaging;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.PrintWriter;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.rmi.registry.LocateRegistry;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.BiPredicate;

/**
 * Private chat over TCP. One thread per connected client; a line-based text protocol:
 * <pre>
 *   client -> server : LOGIN &lt;userId&gt;          |  MSG &lt;toUserId&gt; &lt;text&gt;
 *   server -> client : OK | ERROR &lt;reason&gt;      |  MSG &lt;fromUserId&gt; &lt;text&gt;
 * </pre>
 * Before relaying, the server asks the RMI service whether the two users share an accepted interest.
 * shortcut: LOGIN trusts the userId because only the gateway connects here; add a token if the port is exposed.
 */
public class ChatServer {

    private final ServerSocket serverSocket;
    private final BiPredicate<String, String> canChat;
    private final Map<String, ClientHandler> online = new ConcurrentHashMap<>();
    private final ExecutorService pool = Executors.newCachedThreadPool();

    public ChatServer(int port, BiPredicate<String, String> canChat) throws IOException {
        this.serverSocket = new ServerSocket(port);
        this.canChat = canChat;
    }

    public int port() {
        return serverSocket.getLocalPort();
    }

    public void serve() {
        System.out.println("[TCP] chat server listening on port " + port());
        while (!serverSocket.isClosed()) {
            try {
                Socket socket = serverSocket.accept(); // waits for the next client
                pool.submit(new ClientHandler(socket)); // one thread per client, so a slow client never blocks the others
            } catch (IOException e) {
                if (!serverSocket.isClosed()) System.err.println("[TCP] accept failed: " + e.getMessage());
            }
        }
    }

    public void close() throws IOException {
        serverSocket.close();
        pool.shutdownNow();
    }

    private class ClientHandler implements Runnable {
        private final Socket socket;
        private PrintWriter out;
        private String userId;

        ClientHandler(Socket socket) {
            this.socket = socket;
        }

        @Override
        public void run() {
            try (socket;
                 BufferedReader in = new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8))) {
                out = new PrintWriter(socket.getOutputStream(), true, StandardCharsets.UTF_8);
                String line;
                while ((line = in.readLine()) != null) {
                    handle(line);
                }
            } catch (IOException e) {
                System.err.println("[TCP] connection lost (" + userId + "): " + e.getMessage());
            } finally {
                if (userId != null) online.remove(userId, this);
                System.out.println("[TCP] " + userId + " disconnected");
            }
        }

        private void handle(String line) {
            String[] parts = line.split(" ", 3);
            switch (parts[0]) {
                case "LOGIN" -> {
                    if (parts.length < 2 || parts[1].isBlank()) { send("ERROR missing user id"); return; }
                    userId = parts[1];
                    ClientHandler previous = online.put(userId, this);
                    if (previous != null && previous != this) previous.send("ERROR logged in elsewhere");
                    System.out.println("[TCP] " + userId + " connected");
                    send("OK");
                }
                case "MSG" -> {
                    if (userId == null) { send("ERROR login first"); return; }
                    if (parts.length < 3 || parts[2].isBlank()) { send("ERROR empty message"); return; }
                    String to = parts[1];
                    // RMI call to the business server: chat is allowed only after the founder accepted a request.
                    if (!canChat.test(userId, to)) { send("ERROR you can only chat after the founder accepts"); return; }
                    ClientHandler target = online.get(to);
                    if (target == null) { send("ERROR user is offline"); return; }
                    target.send("MSG " + userId + " " + parts[2]);
                }
                default -> send("ERROR unknown command");
            }
        }

        /** Several handler threads may write to the same client at once. */
        synchronized void send(String line) {
            if (out != null) out.println(line);
        }
    }

    public static void main(String[] args) throws Exception {
        // The chat server is itself an RMI client: it asks IdeaService who may talk to whom.
        IdeaService service = (IdeaService) LocateRegistry.getRegistry("localhost", IdeaService.REGISTRY_PORT)
                .lookup(IdeaService.BINDING_NAME);
        BiPredicate<String, String> canChat = (a, b) -> {
            try {
                return service.canChat(a, b);
            } catch (java.rmi.RemoteException e) {
                System.err.println("[TCP] RMI unavailable: " + e.getMessage());
                return false;
            }
        };
        new ChatServer(Messaging.CHAT_PORT, canChat).serve();
    }
}
