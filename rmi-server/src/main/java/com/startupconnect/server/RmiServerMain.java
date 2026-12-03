package com.startupconnect.server;

import com.startupconnect.common.IdeaService;
import com.startupconnect.common.Messaging;
import com.startupconnect.common.model.Role;
import com.startupconnect.common.model.User;
import org.apache.activemq.broker.BrokerService;

import java.rmi.registry.LocateRegistry;
import java.rmi.registry.Registry;

/**
 * Starts the JMS broker (ActiveMQ, embedded), the JMS publisher and the RMI service.
 * Pass --no-broker to use an external ActiveMQ already listening on 61616 (e.g. the Docker one).
 */
public class RmiServerMain {

    public static void main(String[] args) throws Exception {
        boolean embeddedBroker = !java.util.Arrays.asList(args).contains("--no-broker");
        if (embeddedBroker) {
            BrokerService broker = new BrokerService();
            broker.setBrokerName("startupconnect");
            broker.setPersistent(false);
            broker.setUseJmx(false);
            broker.addConnector(Messaging.BROKER_URL);
            broker.start();
            System.out.println("[JMS] ActiveMQ broker started on " + Messaging.BROKER_URL);
        }

        JmsEventPublisher publisher = new JmsEventPublisher();
        IdeaServiceImpl service = new IdeaServiceImpl(publisher);
        seedDemoData(service);

        Registry registry = LocateRegistry.createRegistry(IdeaService.REGISTRY_PORT);
        registry.rebind(IdeaService.BINDING_NAME, service);
        System.out.println("[RMI] " + IdeaService.BINDING_NAME + " bound in registry on port " + IdeaService.REGISTRY_PORT);
    }

    /** A few ideas so the investor feed is not empty during the demo (password: demo). */
    private static void seedDemoData(IdeaServiceImpl service) throws Exception {
        User sara = service.register("Sara", "demo", Role.FOUNDER);
        service.register("Atlas Ventures", "demo", Role.INVESTOR);
        service.postIdea(sara.id(), "OliveTrace", "Blockchain traceability for Tunisian olive oil exports, from farm to shelf.", "agritech", 150_000);
        service.postIdea(sara.id(), "MediQueue", "Book a slot at public hospitals and get notified when it is your turn.", "health", 80_000);
        service.postIdea(sara.id(), "TutorAI", "An AI tutor that follows the Tunisian curriculum for bac students.", "edtech", 120_000);
    }
}
