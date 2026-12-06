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
        // 1. JMS: start an ActiveMQ broker inside this process, so the project runs without installing one.
        //    Non-persistent: messages live in memory, like the rest of the demo data.
        if (embeddedBroker) {
            BrokerService broker = new BrokerService();
            broker.setBrokerName("startupconnect");
            broker.setPersistent(false);
            broker.setUseJmx(false);
            broker.addConnector(Messaging.BROKER_URL);
            broker.start();
            System.out.println("[JMS] ActiveMQ broker started on " + Messaging.BROKER_URL);
        }

        // 2. JMS publisher; it finds the broker through JNDI (jndi.properties).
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

        // 3. RMI: create the Registry on port 1099 and publish the service under the name "IdeaService".
        //    Clients (gateway, chat server) call lookup("IdeaService") and get a stub.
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

        seedMoreIdeas(service, now, hour);

        // A few requests already in progress, so both dashboards have history.
        service.respond(sara.id(), service.expressInterest(carthage.id(), oliveTrace.id(),
                "We back agritech exporters. Can we visit one of the cooperatives?").id(), true);
        service.expressInterest(medina.id(), mediQueue.id(), "Interested in a pilot with a private clinic group.");
        service.expressInterest(carthage.id(), kassa.id(), "What does your monthly revenue look like?");
    }

    /** Founder, title, summary, sector, stage, city, funding (TND), hours since posting. */
    private static final String[][] MORE_IDEAS = {
            {"Rania", "Kiraya", "Students in Sfax find a verified room near their faculty, see real photos and sign the lease online. No more agency fees for a mattress in a garage.", "other", "prototype", "Sfax", "45000", "3"},
            {"Rania", "BacPrep Live", "Live evening revision sessions for bac students, taught by top engineering students and paid per session with a phone top-up card.", "edtech", "customers", "Sfax", "35000", "50"},
            {"Hamza", "FarmLink", "Farmers sell vegetables directly to restaurants in Tunis. One truck route a day, orders taken the evening before, prices 20% fairer for both.", "agritech", "customers", "Bizerte", "130000", "8"},
            {"Hamza", "Pesticide Check", "A cheap test strip and an app that tell a market vendor in five minutes if fruit has too much pesticide residue.", "agritech", "idea", "Bizerte", "75000", "160"},
            {"Skander", "Rakcha", "A shared electric scooter network for the campus of the University of Sfax, unlocked with the student card.", "greentech", "prototype", "Sfax", "160000", "12"},
            {"Skander", "Recycli", "Collect plastic bottles in schools with a reverse vending machine that pays children in bus credit.", "greentech", "idea", "Sfax", "95000", "75"},
            {"Khalil", "PharmaFind", "Type the name of a medicine and see which nearby pharmacy has it in stock right now, instead of calling ten of them.", "health", "prototype", "Tunis", "85000", "16"},
            {"Khalil", "SafeDose", "A pill box that lights up and texts a family member when an elderly parent forgets a dose.", "health", "idea", "Tunis", "55000", "110"},
            {"Yasmine", "Hanout Pay", "The corner shop's notebook of debts, on a phone. The grocer records credit, customers get a reminder and pay by mobile money.", "fintech", "customers", "Sousse", "140000", "6"},
            {"Yasmine", "MicroInsure", "Weekly insurance for delivery riders: one dinar a day covers accidents and the motorbike, paid from their earnings.", "fintech", "idea", "Sousse", "220000", "90"},
            {"Omar", "Tbib Online", "Video consultations with Tunisian doctors for people living abroad, with prescriptions sent to a pharmacy near their family.", "health", "revenue", "Tunis", "350000", "36"},
            {"Omar", "ClinicBook", "Online booking and reminders for private clinics, so patients stop missing appointments and doctors stop losing slots.", "health", "customers", "Ariana", "120000", "130"},
            {"Salma", "Arabic OCR", "Reads handwritten Arabic from old administrative records and makes them searchable for municipalities.", "ai", "prototype", "Tunis", "200000", "22"},
            {"Salma", "DarijaBot", "A customer-service chatbot that understands Tunisian Darija in Latin letters and Arabic script.", "ai", "prototype", "Tunis", "260000", "4"},
            {"Aziz", "ShipTN", "One dashboard for small online shops to book any local delivery company, print labels and track cash on delivery.", "ecommerce", "customers", "Sfax", "150000", "28"},
            {"Aziz", "Fripe Online", "Second-hand clothes from Tunisian fripes, photographed, sized and sold online with returns accepted.", "ecommerce", "revenue", "Sfax", "80000", "100"},
            {"Lina", "Matbakh", "Home cooks sell their dishes to office workers nearby. Orders before 10 a.m., lunch delivered by noon.", "ecommerce", "customers", "Tunis", "70000", "14"},
            {"Lina", "Sahha Kids", "A school canteen service with balanced meals and a menu parents can see and pay for on their phone.", "health", "idea", "La Marsa", "110000", "150"},
            {"Bilel", "SunPump", "Solar-powered water pumps for small farms, rented by season so farmers don't pay diesel up front.", "greentech", "customers", "Sidi Bouzid", "240000", "40"},
            {"Bilel", "OliveWaste", "Turns olive mill waste water into fertiliser instead of dumping it in nature. Tested with two mills.", "greentech", "prototype", "Sfax", "180000", "84"},
            {"Meriem", "Kitabi", "Students sell and swap last year's textbooks with students from the same school, by grade and subject.", "edtech", "customers", "Monastir", "25000", "18"},
            {"Meriem", "LabSim", "Virtual chemistry and physics labs for high schools that don't have the equipment.", "edtech", "prototype", "Monastir", "140000", "120"},
            {"Fares", "Garage Pro", "Mechanics publish their prices and free slots; drivers book a repair and see the bill before they arrive.", "other", "prototype", "Sousse", "65000", "26"},
            {"Fares", "ParkSfax", "Find a free parking spot in the centre of Sfax with sensors in public car parks, and pay by text message.", "other", "idea", "Sfax", "190000", "190"},
            {"Hiba", "Hirfa", "Short video courses in trades (plumbing, electricity, tiling) with a certificate employers recognise.", "edtech", "customers", "Gafsa", "60000", "33"},
            {"Hiba", "JobBridge", "Matches graduates from interior regions with remote jobs at Tunisian and European companies.", "ai", "idea", "Gafsa", "100000", "7"},
            {"Seif", "FlousHome", "Cheaper money transfers from Tunisians in France to their families, cashed out at the post office.", "fintech", "prototype", "Tunis", "400000", "56"},
            {"Seif", "SplitBill", "Split rent, groceries and bills with flatmates; the app keeps track of who owes what.", "fintech", "revenue", "Tunis", "40000", "200"},
            {"Rim", "AgriDrone", "Drones that map palm groves in Tozeur and spot sick trees before the disease spreads.", "agritech", "prototype", "Tozeur", "280000", "11"},
            {"Rim", "DateMarket", "Export platform for small date producers in the south, with quality grading and buyers in Europe.", "agritech", "customers", "Kebili", "170000", "66"},
            {"Ahmed", "MedVoice", "Doctors dictate in French or Arabic and get a structured medical report, ready to sign.", "ai", "prototype", "Sfax", "230000", "19"},
            {"Ahmed", "QueueLess", "Virtual queue for administrations and banks: take a number online and arrive when it's your turn.", "other", "customers", "Sfax", "90000", "44"},
    };

    private static void seedMoreIdeas(IdeaServiceImpl service, long now, long hour) throws Exception {
        for (String investor : new String[]{"Sfax Startup Fund", "Djerba Seed", "Tunisia Impact Partners", "Gabes Bay Angels"})
            service.register(investor, "demo", Role.INVESTOR);
        java.util.Map<String, User> founders = new java.util.HashMap<>();
        for (String[] r : MORE_IDEAS) {
            User founder = founders.get(r[0]);
            if (founder == null) founders.put(r[0], founder = service.register(r[0], "demo", Role.FOUNDER));
            service.postIdea(founder.id(), r[1], r[2], r[3], r[4], r[5], Long.parseLong(r[6]),
                    now - Long.parseLong(r[7]) * hour);
        }
    }
}
