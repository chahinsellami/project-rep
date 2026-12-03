package com.startupconnect.server;

import com.startupconnect.common.Messaging;
import com.startupconnect.common.model.Idea;
import com.startupconnect.common.model.Interest;
import jakarta.jms.Connection;
import jakarta.jms.ConnectionFactory;
import jakarta.jms.Destination;
import jakarta.jms.JMSException;
import jakarta.jms.MapMessage;
import jakarta.jms.MessageProducer;
import jakarta.jms.Session;

import javax.naming.Context;
import javax.naming.InitialContext;
import javax.naming.NamingException;

/**
 * JMS publisher. The ConnectionFactory and every destination are obtained through JNDI (see jndi.properties).
 * A JMS Session is not thread-safe while RMI serves each call on its own thread, hence the synchronized methods.
 */
public class JmsEventPublisher implements EventPublisher, AutoCloseable {

    private final Context jndi;
    private final Connection connection;
    private final Session session;
    private final MessageProducer producer;

    public JmsEventPublisher() throws NamingException, JMSException {
        jndi = new InitialContext();
        ConnectionFactory factory = (ConnectionFactory) jndi.lookup("ConnectionFactory");
        connection = factory.createConnection();
        connection.start();
        session = connection.createSession(false, Session.AUTO_ACKNOWLEDGE);
        producer = session.createProducer(null); // destination chosen per message
    }

    @Override
    public synchronized void ideaPosted(Idea idea) {
        try {
            MapMessage msg = session.createMapMessage();
            msg.setString("type", "IDEA_POSTED");
            msg.setString("id", idea.id());
            msg.setString("founderId", idea.founderId());
            msg.setString("founderName", idea.founderName());
            msg.setString("title", idea.title());
            msg.setString("summary", idea.summary());
            msg.setString("sector", idea.sector());
            msg.setString("stage", idea.stage());
            msg.setString("city", idea.city());
            msg.setLong("fundingNeeded", idea.fundingNeeded());
            msg.setLong("createdAt", idea.createdAt());
            producer.send(lookup("dynamicTopics/" + Messaging.ideaTopic(idea.sector())), msg);
        } catch (JMSException | NamingException e) {
            // The idea is already saved: a lost notification must not fail the RMI call.
            System.err.println("[JMS] could not publish idea " + idea.id() + ": " + e.getMessage());
        }
    }

    @Override
    public synchronized void notifyUser(String userId, String type, Interest interest) {
        try {
            MapMessage msg = session.createMapMessage();
            msg.setString("type", type);
            msg.setString("userId", userId);
            msg.setString("interestId", interest.id());
            msg.setString("ideaId", interest.ideaId());
            msg.setString("ideaTitle", interest.ideaTitle());
            msg.setString("investorId", interest.investorId());
            msg.setString("investorName", interest.investorName());
            msg.setString("founderId", interest.founderId());
            msg.setString("founderName", interest.founderName());
            msg.setString("message", interest.message());
            msg.setString("status", interest.status().name());
            producer.send(lookup("dynamicQueues/" + Messaging.userQueue(userId)), msg);
        } catch (JMSException | NamingException e) {
            System.err.println("[JMS] could not notify " + userId + ": " + e.getMessage());
        }
    }

    private Destination lookup(String name) throws NamingException {
        return (Destination) jndi.lookup(name);
    }

    @Override
    public void close() throws JMSException, NamingException {
        connection.close();
        jndi.close();
    }
}
