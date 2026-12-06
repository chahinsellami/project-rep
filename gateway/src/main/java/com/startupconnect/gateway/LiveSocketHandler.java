package com.startupconnect.gateway;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.startupconnect.common.Messaging;
import com.startupconnect.common.model.User;
import jakarta.jms.Connection;
import jakarta.jms.Destination;
import jakarta.jms.JMSException;
import jakarta.jms.MapMessage;
import jakarta.jms.Message;
import jakarta.jms.MessageConsumer;
import jakarta.jms.Session;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import org.springframework.web.util.UriComponentsBuilder;

import javax.naming.Context;
import java.io.IOException;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * One WebSocket per logged-in browser tab (ws://host:8080/ws?token=...). For each socket the gateway opens:
 * a JMS consumer on the user's own queue (notify.&lt;userId&gt;, messages wait there while the user is offline)
 * and a TCP connection to the chat server. Idea broadcasts from the JMS topic are pushed by {@link IdeaFeedListener}.
 */
@Component
public class LiveSocketHandler extends TextWebSocketHandler {

    private record Live(User user, WebSocketSession ws, Session jms, ChatConnection chat) {}

    private final Map<String, Live> live = new ConcurrentHashMap<>();
    private final AuthService auth;
    private final Connection jmsConnection;
    private final Context jndi;
    private final ObjectMapper json;

    public LiveSocketHandler(AuthService auth, Connection jmsConnection, Context jndi, ObjectMapper json) {
        this.auth = auth;
        this.jmsConnection = jmsConnection;
        this.jndi = jndi;
        this.json = json;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession raw) throws Exception {
        String token = UriComponentsBuilder.fromUri(raw.getUri()).build().getQueryParams().getFirst("token");
        User user = auth.find(token);
        if (user == null) {
            raw.close(CloseStatus.POLICY_VIOLATION.withReason("Please log in"));
            return;
        }
        // Spring's WebSocketSession is not thread-safe; JMS and TCP threads both write to it.
        WebSocketSession ws = new ConcurrentWebSocketSessionDecorator(raw, 5000, 512 * 1024);

        // JMS point to point: listen on this user's own queue (found by name through JNDI).
        // Requests and answers sent while the user was away are delivered now.
        Session jms = jmsConnection.createSession(false, Session.AUTO_ACKNOWLEDGE);
        MessageConsumer consumer = jms.createConsumer(
                (Destination) jndi.lookup("dynamicQueues/" + Messaging.userQueue(user.id())));
        consumer.setMessageListener(m -> push(ws, "notification", toMap(m)));

        // TCP: one socket to the chat server per user; the browser cannot open a raw TCP connection itself.
        ChatConnection chat = null;
        try {
            chat = new ChatConnection(user.id(), line -> onChatLine(ws, line));
        } catch (IOException e) {
            push(ws, "chatError", Map.of("error", "Chat server unreachable"));
        }
        live.put(raw.getId(), new Live(user, ws, jms, chat));
        push(ws, "ready", Map.of("chat", chat != null)); // the browser's onopen fires before this method ends
    }

    /** Browser -> gateway: {"type":"chat","to":"u2","text":"hello"} */
    @Override
    protected void handleTextMessage(WebSocketSession raw, TextMessage message) throws Exception {
        Live l = live.get(raw.getId());
        if (l == null) return;
        JsonNode node = json.readTree(message.getPayload());
        String to = node.path("to").asText(""), text = node.path("text").asText("").trim();
        if (!"chat".equals(node.path("type").asText()) || to.isBlank() || text.isEmpty()) return;
        if (l.chat() == null) {
            push(l.ws(), "chatError", Map.of("error", "Chat server unreachable"));
            return;
        }
        l.chat().sendMessage(to, text.length() > 2000 ? text.substring(0, 2000) : text);
    }

    /** The tab was closed: free the JMS session and the TCP socket so nothing keeps running for a gone user. */
    @Override
    public void afterConnectionClosed(WebSocketSession raw, CloseStatus status) {
        Live l = live.remove(raw.getId());
        if (l == null) return;
        try {
            l.jms().close();
            if (l.chat() != null) l.chat().close();
        } catch (JMSException | IOException e) {
            System.err.println("[GW] cleanup failed for " + l.user().id() + ": " + e.getMessage());
        }
    }

    /** Sends an event to every connected browser (used for idea broadcasts). */
    public void broadcast(String type, Map<String, Object> data) {
        live.values().forEach(l -> push(l.ws(), type, data));
    }

    private void onChatLine(WebSocketSession ws, String line) {
        String[] p = line.split(" ", 3);
        if (p[0].equals("MSG") && p.length == 3) push(ws, "chat", Map.of("from", p[1], "text", p[2]));
        else if (p[0].equals("ERROR")) push(ws, "chatError", Map.of("error", line.substring(Math.min(6, line.length()))));
    }

    private void push(WebSocketSession ws, String type, Map<String, ?> data) {
        Map<String, Object> event = new HashMap<>(data);
        event.put("type", type);
        try {
            if (ws.isOpen()) ws.sendMessage(new TextMessage(json.writeValueAsString(event)));
        } catch (IOException e) {
            System.err.println("[GW] websocket send failed: " + e.getMessage());
        }
    }

    /** JMS MapMessage -> plain map, which Jackson turns into the JSON the website reads. */
    static Map<String, Object> toMap(Message message) {
        Map<String, Object> map = new HashMap<>();
        try {
            if (message instanceof MapMessage m) {
                for (Object name : Collections.list(m.getMapNames())) map.put((String) name, m.getObject((String) name));
            }
        } catch (JMSException e) {
            System.err.println("[GW] bad JMS message: " + e.getMessage());
        }
        return map;
    }
}
