package com.startupconnect.server;

import com.startupconnect.common.AppException;
import com.startupconnect.common.model.Idea;
import com.startupconnect.common.model.Interest;
import com.startupconnect.common.model.Role;
import com.startupconnect.common.model.User;
import org.junit.jupiter.api.Test;

import java.rmi.server.UnicastRemoteObject;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class IdeaServiceImplTest {

    private final List<String> events = new ArrayList<>();

    private final EventPublisher recorder = new EventPublisher() {
        public void ideaPosted(Idea idea) { events.add("topic:" + idea.sector()); }
        public void notifyUser(String userId, String type, Interest i) { events.add(type + ":" + userId); }
    };

    @Test
    void fullFlowFromIdeaToChat() throws Exception {
        IdeaServiceImpl s = new IdeaServiceImpl(recorder);
        try {
            User founder = s.register("Ali", "pass", Role.FOUNDER);
            User investor = s.register("Fund", "pass", Role.INVESTOR);

            assertThrows(AppException.class, () -> s.login("Ali", "wrong"));
            assertEquals(founder, s.login("ali", "pass"));

            Idea idea = s.postIdea(founder.id(), "Title", "Summary", "fintech", "prototype", "Sfax", 1000);
            assertThrows(AppException.class, () -> s.postIdea(investor.id(), "T", "S", "fintech", "idea", "Sfax", 1));
            assertThrows(AppException.class, () -> s.postIdea(founder.id(), "T", "S", "fintech", "unicorn", "Sfax", 1));
            assertEquals(1, s.listIdeas("fintech").size());
            assertEquals(0, s.listIdeas("health").size());

            Interest interest = s.expressInterest(investor.id(), idea.id(), "Let's talk");
            assertThrows(AppException.class, () -> s.expressInterest(investor.id(), idea.id(), "again"));
            assertFalse(s.canChat(founder.id(), investor.id()));

            assertThrows(AppException.class, () -> s.respond(investor.id(), interest.id(), true));
            assertEquals(Interest.Status.ACCEPTED, s.respond(founder.id(), interest.id(), true).status());
            assertTrue(s.canChat(investor.id(), founder.id()));

            assertEquals(List.of("topic:fintech", "INTEREST_RECEIVED:" + founder.id(),
                    "INTEREST_ANSWERED:" + investor.id()), events);
        } finally {
            UnicastRemoteObject.unexportObject(s, true);
        }
    }

    @Test
    void rejectsDuplicateNamesAndBadInput() throws Exception {
        IdeaServiceImpl s = new IdeaServiceImpl(recorder);
        try {
            s.register("Ali", "pass", Role.FOUNDER);
            assertThrows(AppException.class, () -> s.register("ALI", "pass", Role.INVESTOR));
            assertThrows(AppException.class, () -> s.register("Bob", "1", Role.INVESTOR));
            assertThrows(AppException.class, () -> s.register(" ", "pass", Role.INVESTOR));
        } finally {
            UnicastRemoteObject.unexportObject(s, true);
        }
    }
}
