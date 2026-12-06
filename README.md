# StartupConnect

A distributed Java platform where **founders post startup ideas** and **investors or companies** discover them,
get notified in real time, ask to talk, and chat privately with the founder once the founder accepts.

Mini-project, *Développement d'applications réparties* (LSI 3, FSS Sfax, 2026–2027),
by **Mohamed Chahin Sellami** and **Noura Khedher**.

![Home page](docs/home.png)

*The demo: on the left a founder posts an idea, on the right an investor gets it instantly, sends a request and
chats with her once she accepts.*

![Founder and investor side by side](docs/demo.jpg)

## Features

- Anyone can browse the ideas without an account; an account is only needed to contact a founder and chat.
- Accounts for founders and investors (salted SHA-256 password hashes, session tokens).
- Founders post an idea with a sector and the funding they need.
- Investors see a live feed: a new idea appears instantly, with a notification, without reloading the page.
- Investors filter the feed by the sectors they follow.
- An investor sends a request with a short note; the founder is notified instantly and accepts or declines.
- Once accepted, a private real-time chat opens between the two. Before that, the chat server refuses messages.
- Notifications sent while a user is offline wait in their JMS queue and arrive when they log back in.

## Distributed technologies and why

| Technology | Where | Why this technology |
|---|---|---|
| **RMI** | `IdeaService` remote interface, bound in the **RMI Registry** by `rmi-server`; called by the gateway and the chat server | Business operations are request/response calls with a typed result (register, post an idea, accept...). RMI gives remote method calls on Java objects with checked business exceptions (`AppException`). |
| **JMS** (ActiveMQ) | **Topics** `ideas.<sector>` (publish/subscribe) and **queues** `notify.<userId>` (point to point) | A new idea concerns *every* interested investor, so it is broadcast on a topic. A request or an answer concerns *one* user and must not be lost if they are offline, so it goes to that user's queue. |
| **JNDI** | `jndi.properties` in `rmi-server` and `gateway` | The JMS `ConnectionFactory`, topics and queues are looked up by name (`lookup("ConnectionFactory")`, `lookup("dynamicTopics/ideas.ai")`) instead of being hard-coded, so the broker can move without changing code. |
| **TCP Sockets** | `chat-server`: `ServerSocket`, one thread per client, line protocol | Chat is a long-lived, bidirectional, low-latency stream between two clients: a natural fit for raw sockets. The server checks `canChat` over RMI before relaying each message. |

## Architecture

```
┌──────────────────────────────┐
│  Website (Next.js, port 3000) │
└───────────────┬──────────────┘
                │ REST (actions)  +  WebSocket (live ideas, notifications, chat)
┌───────────────▼──────────────────────────────┐
│  Gateway (Spring Boot, port 8080)             │
│  REST → RMI client                            │
│  JMS subscriber via JNDI → WebSocket          │
│  one TCP chat connection per online user      │
└───────┬───────────────────┬──────────────┬────┘
        │ RMI (1099)        │ JMS (61616)  │ TCP (5555)
┌───────▼────────┐   ┌──────▼──────┐   ┌───▼──────────────┐
│ RMI server     │──►│  ActiveMQ    │   │ Chat server       │
│ IdeaService    │pub│  broker      │   │ thread per client │
│ (in memory)    │   │ topics/queues│   │ asks RMI canChat  │
└────────────────┘   └──────────────┘   └──────────────────┘
```

A browser cannot speak RMI, JMS or raw TCP, so the **gateway** translates between the web world and the
distributed back end. All the business logic stays in the RMI server.

### One flow, end to end

1. A founder posts an idea → `POST /api/ideas` → gateway calls `postIdea()` over **RMI**.
2. The RMI server stores it and **publishes** a `MapMessage` on the topic `ideas.<sector>`.
3. The gateway, subscribed to `ideas.>` (ActiveMQ wildcard, looked up through **JNDI**), pushes it over WebSocket. Investors see it slide into their feed.
4. An investor clicks *Contact founder* → **RMI** `expressInterest()` → message on the founder's **queue** `notify.<founderId>`.
5. The founder accepts → **RMI** `respond()` → message on the investor's queue.
6. They chat: browser → WebSocket → gateway → **TCP** chat server → checks **RMI** `canChat()` → other user.

## Interfaces between the parts

### RMI: `IdeaService` (registry name `IdeaService`, port 1099)

| Method | Called when | Side effect |
|---|---|---|
| `register(name, password, role)` / `login(name, password)` | sign-up / sign-in | — |
| `postIdea(founderId, title, summary, sector, stage, city, funding)` | a founder posts an idea | JMS message on topic `ideas.<sector>` |
| `listIdeas(sector)` | the feed is loaded | — |
| `expressInterest(investorId, ideaId, message)` | an investor clicks *Contact founder* | JMS message on queue `notify.<founderId>` |
| `interestsFor(userId)` | a dashboard is loaded | — |
| `respond(founderId, interestId, accept)` | the founder accepts or declines | JMS message on queue `notify.<investorId>` |
| `canChat(userA, userB)` | the chat server receives a message | — |

### REST: gateway, `http://localhost:8080/api`

| Request | RMI call |
|---|---|
| `POST /register`, `POST /login` | `register`, `login` (returns a session token) |
| `GET /ideas` | `listIdeas` (no account needed) |
| `POST /ideas` | `postIdea` |
| `POST /ideas/{id}/interest` | `expressInterest` |
| `GET /interests` | `interestsFor` |
| `POST /interests/{id}/respond` | `respond` |

Requests that need an account send the token in the `Authorization` header.

### WebSocket: `ws://localhost:8080/ws?token=…`

| Event pushed to the browser | Comes from |
|---|---|
| `idea` | JMS topic `ideas.>` (a new idea in any sector; the page keeps the sectors the investor follows) |
| `notification` | JMS queue `notify.<userId>` (`INTEREST_RECEIVED` or `INTEREST_ANSWERED`) |
| `chat`, `chatError` | TCP chat server |

The browser sends `{"type":"chat","to":"<userId>","text":"…"}` to chat.

### TCP chat protocol (port 5555, one line per command)

```
client -> server   LOGIN <userId>            MSG <toUserId> <text>
server -> client   OK   |   ERROR <reason>   MSG <fromUserId> <text>
```

## Project layout

```
common/        RMI interface IdeaService, models (User, Idea, Interest), JMS destination names
rmi-server/    IdeaServiceImpl, embedded ActiveMQ broker, JMS publisher (JNDI), unit tests
chat-server/   TCP chat server (thread per client), socket test
gateway/       Spring Boot: REST controller, WebSocket handler, JMS subscribers, TCP chat client
web/           Next.js + Tailwind website
docs/          screenshots used in this README
start.ps1      starts everything in order (Windows)
```

## Getting started

**Prerequisites:** JDK 17 or newer, Node.js 20 or newer. Maven is not needed: the project ships the Maven Wrapper (`mvnw`).

### Windows, one command

```powershell
powershell -ExecutionPolicy Bypass -File start.ps1
```

It builds the project and opens four windows: RMI server + broker, chat server, gateway, website.
Then open **http://localhost:3000**.

### By hand (any OS), in this order, one terminal each

```bash
./mvnw install -DskipTests                 # build all Java modules (once)
./mvnw -pl rmi-server exec:java            # 1. ActiveMQ broker + RMI registry + IdeaService
./mvnw -pl chat-server exec:java           # 2. TCP chat server (needs the RMI server)
java -jar gateway/target/gateway-1.0.0.jar # 3. gateway (needs RMI, broker and chat)
cd web && npm install && npm run dev       # 4. website on http://localhost:3000
```

To use an external ActiveMQ instead of the embedded one, start it on port 61616 and run the RMI server with
`-Dexec.args=--no-broker`.

### Demo accounts

The RMI server creates sample data on start-up: 43 ideas from 21 founders across Tunisia, and 7 investors.
Every demo account uses the password `demo`.

- Founders to try: **Sara**, **Youssef**, **Amira**, **Mehdi**, **Ines**
- Investors: **Atlas Ventures** (no requests yet, best for the demo), **Carthage Angels**, **Medina Capital**,
  **Sfax Startup Fund**, **Djerba Seed**, **Tunisia Impact Partners**, **Gabes Bay Angels**
- Sara already has one accepted request (Carthage Angels) and one waiting (Medina Capital)

You can also create your own founder and investor accounts from the home page.

Open two browser windows (one private) to be the founder and the investor at the same time.

### Tests

```bash
./mvnw test
```

Covers the business rules of `IdeaServiceImpl` (roles, duplicates, the interest workflow, `canChat`) and the chat
server's routing over real sockets.

## Concurrency and robustness

- RMI serves each call on its own thread: state lives in `ConcurrentHashMap`s, and check-then-act operations
  (register, express interest, respond) are `synchronized`.
- A JMS `Session` is not thread-safe: the publisher's methods are `synchronized`, and the gateway creates one
  session per subscriber.
- Spring's `WebSocketSession` is written to from JMS and TCP threads, so it is wrapped in a
  `ConcurrentWebSocketSessionDecorator`.
- The chat server uses a thread pool with one handler per client, and synchronizes writes to each socket.
- Business errors travel back as `AppException` and are shown to the user; a JMS failure never fails the RMI call
  that triggered it (the data is already saved).

## Known limits

- Data is kept in memory: restarting the RMI server resets it (demo data is re-created).
- Gateway session tokens never expire and are lost when the gateway restarts (the website then asks to log in again).
- Chat history is not stored; it lives in the browser while the page is open.

## Team

- **Mohamed Chahin Sellami**
- **Noura Khedher**

LSI 3, Faculté des Sciences de Sfax, 2026–2027.
