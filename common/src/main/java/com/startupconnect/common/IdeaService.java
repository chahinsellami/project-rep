package com.startupconnect.common;

import com.startupconnect.common.model.Idea;
import com.startupconnect.common.model.Interest;
import com.startupconnect.common.model.Role;
import com.startupconnect.common.model.User;

import java.rmi.Remote;
import java.rmi.RemoteException;
import java.util.List;

/**
 * Remote business service, exported by the RMI server and bound in the RMI Registry
 * under {@link #BINDING_NAME}. Business errors are reported with {@link AppException}.
 */
public interface IdeaService extends Remote {

    String BINDING_NAME = "IdeaService";
    int REGISTRY_PORT = 1099;

    User register(String name, String password, Role role) throws RemoteException, AppException;

    User login(String name, String password) throws RemoteException, AppException;

    Idea postIdea(String founderId, String title, String summary, String sector, String stage, String city,
                  long fundingNeeded)
            throws RemoteException, AppException;

    /** @param sector a sector name, or null for every sector */
    List<Idea> listIdeas(String sector) throws RemoteException;

    Interest expressInterest(String investorId, String ideaId, String message) throws RemoteException, AppException;

    /** Interests received by a founder or sent by an investor. */
    List<Interest> interestsFor(String userId) throws RemoteException, AppException;

    Interest respond(String founderId, String interestId, boolean accept) throws RemoteException, AppException;

    /** True when the two users share an accepted interest; used by the chat server. */
    boolean canChat(String userA, String userB) throws RemoteException;
}
