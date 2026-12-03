# StartupConnect

A distributed Java platform where **founders post startup ideas** and **investors / companies** discover them, get notified in real time, express interest and chat privately with the founder.

Mini-project — *Développement d'applications réparties* (LSI 3, FSS 2026–2027).

## Distributed technologies

| Technology | Role in the project |
|---|---|
| **RMI** | Core business service (`IdeaService`): register, login, post ideas, express interest, accept/decline |
| **JMS** (ActiveMQ) | Topics `ideas.<sector>` broadcast new ideas to investors; queues `interest.<founderId>` notify founders |
| **JNDI** | Lookup of the JMS `ConnectionFactory`, topics and queues by name |
| **TCP Sockets** | Private real-time chat between a founder and an investor once interest is accepted |

## Architecture

```
Next.js website  ──REST / WebSocket──►  Java gateway (Spring Boot)
                                          │ RMI     │ JMS (JNDI)   │ TCP
                                          ▼         ▼              ▼
                                      RMI server ─► ActiveMQ    Chat server
```

## Project layout

*(filled in as modules are added)*

## Getting started

*(filled in as modules are added)*
