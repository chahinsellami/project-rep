package com.startupconnect.server;

import com.startupconnect.common.IdeaService;
import com.startupconnect.common.Messaging;
import com.startupconnect.common.model.Idea;
import com.startupconnect.common.model.Interest;
import com.startupconnect.common.model.Role;
import com.startupconnect.common.model.User;
import org.apache.activemq.broker.BrokerService;

import java.rmi.registry.LocateRegistry;
import java.rmi.registry.Registry;
import java.util.concurrent.atomic.AtomicBoolean;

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
        // Demo data must not send notifications: users would get toasts about requests already answered.
        AtomicBoolean seeding = new AtomicBoolean(true);
        IdeaServiceImpl service = new IdeaServiceImpl(new EventPublisher() {
            public void ideaPosted(Idea idea) {
                if (!seeding.get()) publisher.ideaPosted(idea);
            }

            public void notifyUser(String userId, String type, Interest interest) {
                if (!seeding.get()) publisher.notifyUser(userId, type, interest);
            }
        });
        seedDemoData(service);
        seeding.set(false);

        Registry registry = LocateRegistry.createRegistry(IdeaService.REGISTRY_PORT);
        registry.rebind(IdeaService.BINDING_NAME, service);
        System.out.println("[RMI] " + IdeaService.BINDING_NAME + " bound in registry on port " + IdeaService.REGISTRY_PORT);
    }

    /** Demo founders, investors and ideas so the site is not empty during the demo (password: demo). */
    private static void seedDemoData(IdeaServiceImpl service) throws Exception {
        User sara = service.register("Sara", "demo", Role.FOUNDER);
        User youssef = service.register("Youssef", "demo", Role.FOUNDER);
        User amira = service.register("Amira", "demo", Role.FOUNDER);
        User mehdi = service.register("Mehdi", "demo", Role.FOUNDER);
        User ines = service.register("Ines", "demo", Role.FOUNDER);
        service.register("Atlas Ventures", "demo", Role.INVESTOR);
        User carthage = service.register("Carthage Angels", "demo", Role.INVESTOR);
        User medina = service.register("Medina Capital", "demo", Role.INVESTOR);

        long hour = 3_600_000L, now = System.currentTimeMillis();
        Idea oliveTrace = service.postIdea(sara.id(), "OliveTrace",
                "Traceability for Tunisian olive oil exports: each bottle gets a QR code showing the farm, the press and the harvest date. Three cooperatives already use it.",
                "agritech", "customers", "Sfax", 150_000, now - 140 * hour);
        Idea mediQueue = service.postIdea(sara.id(), "MediQueue",
                "Take a ticket for a public hospital from your phone and get a text when your turn is close, instead of waiting all morning in the corridor.",
                "health", "prototype", "Tunis", 80_000, now - 30 * hour);
        service.postIdea(sara.id(), "TutorAI",
                "An AI tutor that follows the Tunisian curriculum and helps bac students practise maths and physics exercises step by step.",
                "edtech", "idea", "Sfax", 120_000, now - 5 * hour);
        service.postIdea(youssef.id(), "SolarSouk",
                "Pay-as-you-go solar kits for small shops in the south, paid weekly by mobile money. Shops stop losing stock to power cuts.",
                "greentech", "customers", "Gabès", 200_000, now - 96 * hour);
        Idea kassa = service.postIdea(youssef.id(), "Kassa",
                "A digital version of the family savings circle: members contribute every month, the app tracks turns and reminds late payers.",
                "fintech", "revenue", "Sousse", 300_000, now - 70 * hour);
        service.postIdea(amira.id(), "Darna Crafts",
                "An online shop for potters and weavers from Nabeul, with photos, shipping and payment handled for them. 40 artisans signed up.",
                "ecommerce", "revenue", "Nabeul", 90_000, now - 120 * hour);
        service.postIdea(amira.id(), "DermaScan",
                "A phone photo of a skin spot gives a first risk score and finds the nearest dermatologist with a free slot.",
                "ai", "prototype", "Monastir", 250_000, now - 48 * hour);
        service.postIdea(mehdi.id(), "WaterWise",
                "Cheap soil-moisture sensors that tell farmers in Kairouan exactly when to switch the drip irrigation on, saving up to 30% of water.",
                "agritech", "prototype", "Kairouan", 110_000, now - 20 * hour);
        service.postIdea(mehdi.id(), "Louage Live",
                "See how many seats are left in the louage before going to the station, and keep your seat with a small deposit.",
                "other", "idea", "Tunis", 60_000, now - 2 * hour);
        service.postIdea(ines.id(), "CodeDar",
                "Evening coding bootcamps for girls in interior regions, run with local youth centres and paid by companies that hire graduates.",
                "edtech", "customers", "Kasserine", 70_000, now - 60 * hour);
        service.postIdea(ines.id(), "InvoiceBot",
                "Small businesses photograph their invoices; the app reads them and prepares the monthly declaration for their accountant.",
                "ai", "prototype", "Tunis", 180_000, now - 10 * hour);

        // A few requests already in progress, so both dashboards have history.
        service.respond(sara.id(), service.expressInterest(carthage.id(), oliveTrace.id(),
                "We back agritech exporters. Can we visit one of the cooperatives?").id(), true);
        service.expressInterest(medina.id(), mediQueue.id(), "Interested in a pilot with a private clinic group.");
        service.expressInterest(carthage.id(), kassa.id(), "What does your monthly revenue look like?");
    }
}
