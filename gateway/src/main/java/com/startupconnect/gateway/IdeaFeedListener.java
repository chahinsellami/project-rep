package com.startupconnect.gateway;

import jakarta.jms.Connection;
import jakarta.jms.Destination;
import jakarta.jms.MessageConsumer;
import jakarta.jms.Session;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Component;

import javax.naming.Context;

/**
 * JMS subscriber on every sector topic at once (ActiveMQ wildcard ideas.&gt;).
 * Each new idea is pushed to all browsers; the website filters by the sectors the investor follows.
 */
@Component
public class IdeaFeedListener {

    private final Connection jmsConnection;
    private final Context jndi;
    private final LiveSocketHandler sockets;

    public IdeaFeedListener(Connection jmsConnection, Context jndi, LiveSocketHandler sockets) {
        this.jmsConnection = jmsConnection;
        this.jndi = jndi;
        this.sockets = sockets;
    }

    @PostConstruct
    void subscribe() throws Exception {
        Session session = jmsConnection.createSession(false, Session.AUTO_ACKNOWLEDGE);
        MessageConsumer consumer = session.createConsumer((Destination) jndi.lookup("dynamicTopics/ideas.>"));
        consumer.setMessageListener(m -> sockets.broadcast("idea", LiveSocketHandler.toMap(m)));
        System.out.println("[JMS] gateway subscribed to topic ideas.>");
    }
}
