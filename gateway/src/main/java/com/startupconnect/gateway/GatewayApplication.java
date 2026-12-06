package com.startupconnect.gateway;

import com.startupconnect.common.IdeaService;
import jakarta.jms.Connection;
import jakarta.jms.ConnectionFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

import javax.naming.Context;
import javax.naming.InitialContext;
import java.rmi.registry.LocateRegistry;

/** Bridge between the website (HTTP / WebSocket) and the distributed back end (RMI, JMS, TCP). */
@SpringBootApplication
public class GatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(GatewayApplication.class, args);
    }

    /**
     * RMI client stub, looked up in the RMI Registry. Every REST call of the website ends up as a method call
     * on this stub; the stub serializes the arguments and sends them to the RMI server.
     */
    @Bean
    IdeaService ideaService(@Value("${rmi.host}") String host) throws Exception {
        return (IdeaService) LocateRegistry.getRegistry(host, IdeaService.REGISTRY_PORT).lookup(IdeaService.BINDING_NAME);
    }

    /** JNDI context configured by jndi.properties: broker URL and factory names live there, not in the code. */
    @Bean(destroyMethod = "close")
    Context jndiContext() throws Exception {
        return new InitialContext();
    }

    /** One shared JMS connection; each subscriber gets its own Session (sessions are not thread-safe). */
    @Bean(destroyMethod = "close")
    Connection jmsConnection(Context jndi) throws Exception {
        Connection connection = ((ConnectionFactory) jndi.lookup("ConnectionFactory")).createConnection();
        connection.start();
        return connection;
    }
}
