package com.startupconnect.server;

import com.startupconnect.common.AppException;
import com.startupconnect.common.IdeaService;
import com.startupconnect.common.Messaging;
import com.startupconnect.common.model.Idea;
import com.startupconnect.common.model.Interest;
import com.startupconnect.common.model.Role;
import com.startupconnect.common.model.User;

import java.nio.charset.StandardCharsets;
import java.rmi.RemoteException;
import java.rmi.server.UnicastRemoteObject;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Comparator;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * RMI implementation. Each remote call may run on a different thread, so all state lives in
 * concurrent collections and compound check-then-act operations are synchronized.
 * shortcut: data is kept in memory and lost on restart; plug a database in here if it must persist.
 */
public class IdeaServiceImpl extends UnicastRemoteObject implements IdeaService {

    private record Account(User user, String salt, String passwordHash) {
    }

    private final Map<String, Account> accountsByName = new ConcurrentHashMap<>();
    private final Map<String, User> usersById = new ConcurrentHashMap<>();
    private final Map<String, Idea> ideas = new ConcurrentHashMap<>();
    private final Map<String, Interest> interests = new ConcurrentHashMap<>();
    private final AtomicInteger sequence = new AtomicInteger();
    private final SecureRandom random = new SecureRandom();
    private final EventPublisher events;

    public IdeaServiceImpl(EventPublisher events) throws RemoteException {
        super();
        this.events = events;
    }

    @Override
    public synchronized User register(String name, String password, Role role) throws AppException {
        name = required(name, "Name", 40);
        if (password == null || password.length() < 4) throw new AppException("Password must have at least 4 characters");
        if (role == null) throw new AppException("Role is required");
        if (accountsByName.containsKey(name.toLowerCase())) throw new AppException("This name is already taken");

        User user = new User(nextId("u"), name, role);
        byte[] saltBytes = new byte[16];
        random.nextBytes(saltBytes);
        String salt = HexFormat.of().formatHex(saltBytes);
        accountsByName.put(name.toLowerCase(), new Account(user, salt, hash(salt, password)));
        usersById.put(user.id(), user);
        log("registered " + user);
        return user;
    }

    @Override
    public User login(String name, String password) throws AppException {
        Account account = name == null ? null : accountsByName.get(name.trim().toLowerCase());
        // Same message for an unknown name and a wrong password, and a constant-time comparison,
        // so a caller cannot guess which accounts exist.
        if (account == null || password == null
                || !MessageDigest.isEqual(account.passwordHash().getBytes(StandardCharsets.UTF_8),
                hash(account.salt(), password).getBytes(StandardCharsets.UTF_8))) {
            throw new AppException("Wrong name or password");
        }
        return account.user();
    }

    @Override
    public Idea postIdea(String founderId, String title, String summary, String sector, String stage, String city,
                         long fundingNeeded) throws AppException {
        return postIdea(founderId, title, summary, sector, stage, city, fundingNeeded, System.currentTimeMillis());
    }

    /** Same as the remote method with an explicit date; the demo data uses it to spread ideas over past days. */
    Idea postIdea(String founderId, String title, String summary, String sector, String stage, String city,
                  long fundingNeeded, long createdAt) throws AppException {
        User founder = user(founderId, Role.FOUNDER);
        if (sector == null || !Messaging.SECTORS.contains(sector)) throw new AppException("Unknown sector");
        if (stage == null || !Messaging.STAGES.contains(stage)) throw new AppException("Unknown stage");
        if (fundingNeeded < 0) throw new AppException("Funding must be positive");
        Idea idea = new Idea(nextId("i"), founder.id(), founder.name(), required(title, "Title", 100),
                required(summary, "Summary", 2000), sector, stage, required(city, "City", 40), fundingNeeded, createdAt);
        ideas.put(idea.id(), idea);
        log("idea posted " + idea.id() + " [" + sector + "] " + idea.title());
        // RMI answers the founder right away; JMS tells every investor of the sector (topic ideas.<sector>).
        events.ideaPosted(idea);
        return idea;
    }

    @Override
    public List<Idea> listIdeas(String sector) {
        return ideas.values().stream()
                .filter(i -> sector == null || sector.isBlank() || i.sector().equals(sector))
                .sorted(Comparator.comparingLong(Idea::createdAt).reversed())
                .toList();
    }

    /** synchronized: the duplicate check and the insert must happen as one step, even with two clicks at once. */
    @Override
    public synchronized Interest expressInterest(String investorId, String ideaId, String message) throws AppException {
        User investor = user(investorId, Role.INVESTOR);
        Idea idea = ideas.get(ideaId);
        if (idea == null) throw new AppException("Unknown idea");
        boolean already = interests.values().stream()
                .anyMatch(i -> i.ideaId().equals(ideaId) && i.investorId().equals(investorId));
        if (already) throw new AppException("You already contacted this founder for this idea");

        String text = message == null ? "" : message.trim();
        if (text.length() > 1000) throw new AppException("Message is too long");
        Interest interest = new Interest(nextId("r"), idea.id(), idea.title(), investor.id(), investor.name(),
                idea.founderId(), idea.founderName(), text, Interest.Status.PENDING, System.currentTimeMillis());
        interests.put(interest.id(), interest);
        log(investor.name() + " is interested in " + idea.id());
        // Only the founder is concerned: JMS queue notify.<founderId>, kept by the broker if they are offline.
        events.notifyUser(idea.founderId(), "INTEREST_RECEIVED", interest);
        return interest;
    }

    @Override
    public List<Interest> interestsFor(String userId) throws AppException {
        user(userId, null);
        return interests.values().stream()
                .filter(i -> i.founderId().equals(userId) || i.investorId().equals(userId))
                .sorted(Comparator.comparingLong(Interest::createdAt).reversed())
                .toList();
    }

    /** Only the founder who received the request can answer it, and only once (PENDING -> ACCEPTED or DECLINED). */
    @Override
    public synchronized Interest respond(String founderId, String interestId, boolean accept) throws AppException {
        Interest interest = interests.get(interestId);
        if (interest == null || !interest.founderId().equals(founderId)) throw new AppException("Unknown request");
        if (interest.status() != Interest.Status.PENDING) throw new AppException("Request already answered");
        Interest updated = interest.withStatus(accept ? Interest.Status.ACCEPTED : Interest.Status.DECLINED);
        interests.put(updated.id(), updated);
        events.notifyUser(updated.investorId(), "INTEREST_ANSWERED", updated);
        return updated;
    }

    /** Called over RMI by the TCP chat server before it relays each message. */
    @Override
    public boolean canChat(String userA, String userB) {
        return interests.values().stream().anyMatch(i -> i.status() == Interest.Status.ACCEPTED
                && ((i.founderId().equals(userA) && i.investorId().equals(userB))
                || (i.founderId().equals(userB) && i.investorId().equals(userA))));
    }

    private User user(String id, Role expected) throws AppException {
        User u = id == null ? null : usersById.get(id);
        if (u == null) throw new AppException("Unknown user");
        if (expected != null && u.role() != expected) throw new AppException("Only a " + expected.name().toLowerCase() + " can do this");
        return u;
    }

    private static String required(String value, String field, int max) throws AppException {
        if (value == null || value.isBlank()) throw new AppException(field + " is required");
        String v = value.trim();
        if (v.length() > max) throw new AppException(field + " is too long (max " + max + ")");
        return v;
    }

    private String nextId(String prefix) {
        return prefix + sequence.incrementAndGet();
    }

    /** SHA-256 of salt + password; the random salt per account makes two equal passwords hash differently. */
    private static String hash(String salt, String password) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest((salt + password).getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e); // SHA-256 is guaranteed by every JDK
        }
    }

    private static void log(String text) {
        System.out.println("[RMI] " + text);
    }
}
