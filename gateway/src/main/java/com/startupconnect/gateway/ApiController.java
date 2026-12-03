package com.startupconnect.gateway;

import com.startupconnect.common.AppException;
import com.startupconnect.common.IdeaService;
import com.startupconnect.common.Messaging;
import com.startupconnect.common.model.Idea;
import com.startupconnect.common.model.Interest;
import com.startupconnect.common.model.Role;
import com.startupconnect.common.model.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.rmi.RemoteException;
import java.util.List;
import java.util.Map;

/** REST API used by the website. Every call is translated into an RMI call on IdeaService. */
@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "${web.origin}")
public class ApiController {

    record Credentials(String name, String password, String role) {}
    record NewIdea(String title, String summary, String sector, long fundingNeeded) {}
    record InterestRequest(String message) {}
    record Answer(boolean accept) {}
    record Session(String token, User user) {}

    private final IdeaService rmi;
    private final AuthService auth;

    public ApiController(IdeaService rmi, AuthService auth) {
        this.rmi = rmi;
        this.auth = auth;
    }

    @PostMapping("/register")
    public Session register(@RequestBody Credentials c) throws Exception {
        Role role;
        try {
            role = Role.valueOf(String.valueOf(c.role()).toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new AppException("Role must be FOUNDER or INVESTOR");
        }
        User user = rmi.register(c.name(), c.password(), role);
        return new Session(auth.open(user), user);
    }

    @PostMapping("/login")
    public Session login(@RequestBody Credentials c) throws Exception {
        User user = rmi.login(c.name(), c.password());
        return new Session(auth.open(user), user);
    }

    @GetMapping("/sectors")
    public List<String> sectors() {
        return Messaging.SECTORS;
    }

    @GetMapping("/ideas")
    public List<Idea> ideas(@RequestParam(required = false) String sector) throws RemoteException {
        return rmi.listIdeas(sector);
    }

    @PostMapping("/ideas")
    public Idea postIdea(@RequestHeader(value = "Authorization", required = false) String token,
                         @RequestBody NewIdea body) throws Exception {
        return rmi.postIdea(me(token).id(), body.title(), body.summary(), body.sector(), body.fundingNeeded());
    }

    @PostMapping("/ideas/{id}/interest")
    public Interest interest(@RequestHeader(value = "Authorization", required = false) String token,
                             @PathVariable String id, @RequestBody InterestRequest body) throws Exception {
        return rmi.expressInterest(me(token).id(), id, body.message());
    }

    @GetMapping("/interests")
    public List<Interest> interests(@RequestHeader(value = "Authorization", required = false) String token) throws Exception {
        return rmi.interestsFor(me(token).id());
    }

    @PostMapping("/interests/{id}/respond")
    public Interest respond(@RequestHeader(value = "Authorization", required = false) String token,
                            @PathVariable String id, @RequestBody Answer body) throws Exception {
        return rmi.respond(me(token).id(), id, body.accept());
    }

    private User me(String token) {
        User user = auth.fromHeader(token);
        if (user == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Please log in");
        return user;
    }

    @ExceptionHandler(AppException.class)
    ResponseEntity<Map<String, String>> businessError(AppException e) {
        return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
    }

    @ExceptionHandler(RemoteException.class)
    ResponseEntity<Map<String, String>> rmiDown(RemoteException e) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("error", "The RMI server is unreachable: " + e.getMessage()));
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> status(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("error", String.valueOf(e.getReason())));
    }
}
