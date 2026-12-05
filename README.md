# ServiceHub

**See why your messages dead-lettered, replay them safely, and check that the fix held.** Azure Service Bus, AWS SQS/SNS and Google Pub/Sub, plus the failed runs of Logic Apps, Step Functions and more, in one place.

**[Try the demo in your browser](https://debdevops.github.io/servicehub/)**: made-up data on all three clouds, nothing to install.

![ServiceHub, all clouds: what is connected, what is dead-lettered and what needs a person](docs/screenshots/readme/home-all.png)

*Screenshots on this page are the built-in demo (made-up data).*

## Why

When a consumer cannot process a message, the cloud retries a few times and then sets it aside in a **dead-letter queue**. The console then gives you a count: "4,218 dead-lettered". Not which messages, not why, and not whether it is safe to send them back.

| The problem | What ServiceHub does |
|---|---|
| A count, not a story | Groups messages by **why they failed**, and shows each one's body, properties and delivery history |
| Replaying is risky | **Previews every replay** (what, where, which safety checks ran) before anything is sent. One, a few or a whole group; always stoppable |
| Nobody knows if it worked | **Watches afterwards** and marks each replay *Verified*, *Came back* or *Unverified* |
| Three clouds, three consoles | **One app** for Azure, AWS and Google Cloud, saying plainly what each cloud cannot do |
| The same failure again and again | The **Agent** replays a repeat on its own only after that failure has earned trust; until then it asks a person |
| "Who replayed that, and why?" | A tamper-evident **evidence ledger** you can export and verify offline |

It runs on your own machine: one process, one SQLite file. New to queues? The **[user guide](docs/USER-GUIDE.md)** starts from "what is a dead letter".

## Is it for you?

**Best for one person or a small team, on a private network, working with dev and staging dead letters.**

| Good fit | Not a fit |
|---|---|
| You want to see why messages failed and replay them from dev or staging, with a preview first | You need to replay **in production**: ServiceHub refuses, with no override |
| You can keep it on `localhost` or behind a private network or a sign-in proxy | You need a shared, highly available service with browser sign-in |
| A short preview of each message body may be stored on that machine | You cannot store any message content |

Read [Know the limits](#know-the-limits) before you connect a real cloud.

## Start it

| | macOS / Linux | Windows |
|---|---|---|
| **From source** (needs only git) | `./run.sh` → <http://localhost:3000> | `.\run.ps1` in PowerShell, or `run.cmd` in Command Prompt → <http://localhost:3000> |
| **Docker** | [commands below](#docker) → <http://localhost:8080> | [PowerShell commands](docs/DOCKER.md#windows-powershell) → <http://localhost:8080> |

### From source

```bash
git clone https://github.com/debdevops/servicehub.git
cd servicehub
./run.sh            # Windows: .\run.ps1  (PowerShell)  or  run.cmd  (Command Prompt)
```

The first start takes a few minutes. The script downloads .NET 10 and Node.js into your user folder if you don't have them (no admin rights, nothing system-wide), builds, and starts. When it says **ServiceHub is ready**, open <http://localhost:3000> and choose **Try it with sample data**. **Ctrl-C** stops it.

`./run.sh --check` shows what it would install without changing anything. Other ports, other data folders, Windows tips and troubleshooting: **[Local setup guide](docs/LOCAL-SETUP.md)**.

### Docker

```bash
# 1. Make an encryption key once and keep it safe: it protects the cloud credentials ServiceHub stores.
export SERVICEHUB_ENCRYPTION_KEY="$(openssl rand -hex 32)"

# 2. Download and start
docker run -d --name servicehub --restart unless-stopped \
  -p 127.0.0.1:8080:8080 -v servicehub-data:/data \
  -e SECURITY__ENCRYPTIONKEY="$SERVICEHUB_ENCRYPTION_KEY" \
  ghcr.io/debdevops/servicehub:latest
```

Open <http://localhost:8080>. Works on Linux `amd64` and `arm64` (Intel, AMD and Apple silicon). **Lose the key and the saved cloud connections cannot be read**, so keep it in a password manager. Windows PowerShell commands, building from a clone, updating, backups and troubleshooting: **[Run with Docker](docs/DOCKER.md)**.

### Check it works

```bash
curl -s http://localhost:3000/health/ready     # says Healthy (Docker: port 8080)
```

## Connect your cloud

Each guide starts in the cloud's own console (what to create, what to copy), then walks through ServiceHub screen by screen with annotated screenshots. The same guides are in the app under **Help**.

| | Azure | AWS | Google Cloud |
|---|---|---|---|
| **Service** | Service Bus | SQS and SNS | Pub/Sub |
| **You give ServiceHub** | A connection string from a ServiceHub-only policy | An access key for a ServiceHub-only IAM user | A service-account key file |
| **Counts dead letters** | Exactly, in the background | Approximately, when you press **Look now** | No counts; you press **Look now** |
| **Confirms a fix held** | Yes | After you switch on fix-confirming | After you switch on fix-confirming |
| **Guide** | **[Azure guide](docs/clouds/azure.md)** | **[AWS guide](docs/clouds/aws.md)** | **[Google Cloud guide](docs/clouds/gcp.md)** |

## What it looks like

A menu on the left, the page on the right, and the cloud you are looking at in the address (`/azure`, `/aws`, `/gcp`, or all of them), so a link shows someone exactly what you see.

| | Azure | AWS | Google Cloud |
|---|---|---|---|
| **Home** | ![Azure Home](docs/screenshots/readme/home-azure.png) | ![AWS Home](docs/screenshots/readme/home-aws.png) | ![Google Cloud Home](docs/screenshots/readme/home-gcp.png) |
| **Dead letters** | ![Azure dead letters](docs/screenshots/readme/dead-letters-azure.png) | ![AWS dead letters](docs/screenshots/readme/dead-letters-aws.png) | ![Google Cloud dead letters](docs/screenshots/readme/dead-letters-gcp.png) |

- **Operational Tools**, the same on every cloud: Needs your attention, Pending approvals, Active messages, Replay history, Auto Replay rules, Failure signatures (failures grouped by how they fail), Evidence ledger and Agents.
- **PaaS components**: tick Logic Apps, Event Grid, Step Functions, Kinesis and DynamoDB streams, Workflows, Eventarc or Cloud Scheduler on a connection to list their failed runs or dead-lettered events. Access is checked, read-only, before a component is added; unticking it keeps everything it recorded.

| Auto Replay rules | Failure signatures | Agents |
|---|---|---|
| ![Auto Replay rules](docs/screenshots/readme/auto-replay.png) | ![Failure signatures](docs/screenshots/readme/advanced-signatures.png) | ![Agents](docs/screenshots/readme/advanced-agents.png) |

### Videos

Recorded on ServiceHub 5.0.0 against real development clouds, with captions. The **short** clip (about 2 minutes) shows the problem and the core loop: list, detail, replay preview, proof afterwards, and how the Agent earns trust. The **full** clip (six to eight minutes) shows every component and screen for that cloud. All clips are 1920×1080.

| Azure | AWS | Google Cloud |
|:---:|:---:|:---:|
| [![Azure short clip](docs/media/azure-short.gif)](docs/media/azure-short.mp4) | [![AWS short clip](docs/media/aws-short.gif)](docs/media/aws-short.mp4) | [![Google Cloud short clip](docs/media/gcp-short.gif)](docs/media/gcp-short.mp4) |
| [▶ Short, 1:40](docs/media/azure-short.mp4) · [▶ Full, 6:55](docs/media/azure-full.mp4) | [▶ Short, 1:58](docs/media/aws-short.mp4) · [▶ Full, 6:23](docs/media/aws-full.mp4) | [▶ Short, 1:53](docs/media/gcp-short.mp4) · [▶ Full, 7:34](docs/media/gcp-full.mp4) |

## What it covers

Each row is one place a message gets stuck, and what ServiceHub can do about it. **Supported** rows have been run against a real cloud.
**Being validated** rows are built and read-only, but have not yet had that live run: use them to *see* failures, not to act on them.
This table is generated from the code, and a test fails if it drifts.

<!-- coverage-table:start -->
| Cloud | Component | Where it gets stuck | Found by | Moves on by | Status | Note |
|---|---|---|---|---|---|---|
| Azure | Service Bus | Dead-letter queue | Reads the place that holds the failed message | ServiceHub replays one message and verifies it | Supported | Can reach Verified |
| Azure | Service Bus | Transfer dead-letter queue | Reads the place that holds the failed message | Shown as a count; reading it is being validated | Being validated | Replay target needs a live check |
| Azure | Service Bus | Deferred messages, stuck sessions | A metric or a state only | Handed to a person | Being validated | No replay offered |
| Azure | Storage Queues | Poison queue | Reads the failed records the service keeps | Handed to a person | Being validated | Not yet validated: read only. A message in a poison queue (a queue named *-poison) is listed with when it arrived and how often it was tried; its text is never read. Needs an Azure connection that signs in with Entra |
| Azure | Event Grid | Dead-letter blobs | Reads the failed records the service keeps | Handed to a person | Being validated | Read only: the reason and delivery attempts of each dead-lettered event. ServiceHub cannot retry these: Event Grid has no way to redeliver an event, and republishing one to the topic would reach every subscription. Needs an Azure connection that signs in with Entra |
| Azure | Logic Apps | Failed runs | Reads the failed runs | A person asks Azure to resubmit the run | Supported | Failed, timed-out and cancelled runs. A resubmit starts a new run from the trigger and every step runs again, including steps that already succeeded; the original run stays Failed. Ends Unverified. Needs an Azure connection that signs in with Entra |
| Azure | Event Hubs, Stream Analytics, Data Factory, Synapse, IoT Hub | No failed copy is kept | A metric or a state only | Not supported | Not supported | Only a lag or job metric exists; your monitoring already alerts on it |
| Azure | Function Apps, Container Apps, AKS, Web Apps, App Service | Not a message store | — | Not supported | Not supported | They are consumers; their failures reach ServiceHub through the queue they read |
| Azure | Cosmos DB, Azure SQL, Storage Accounts, Data Lake, Key Vault, API Management | Not messaging | — | Not supported | Not supported | No message, so nothing to put back |
| AWS | SQS | Dead-letter queue | Reads the place that holds the failed message | ServiceHub replays one message, on approval | Supported | Ends Unverified |
| AWS | SQS | Ageing source queue | A metric or a state only | Handed to a person | Being validated | No replay offered |
| AWS | SNS | Dead-letter queue of each subscriber queue | Reads the place that holds the failed message | ServiceHub replays to the one subscriber queue | Supported | Queue subscribers only. Ends Unverified |
| AWS | Lambda, EventBridge | Dead letters that land in SQS | Reads the place that holds the failed message | Reason shown; replay on request | Being validated | Read as SQS dead letters |
| AWS | Step Functions | Failed runs | Reads the failed runs | A person asks AWS to redrive the run | Supported | Failed, timed-out and aborted Standard runs; AWS restarts the run from the step that failed. Ends Unverified. Express runs are not listed |
| AWS | Kinesis, DynamoDB streams | Failure records point at the original | Reads the failed records the service keeps | Handed to a person | Being validated | Read only: where a failed batch was in the stream. The original record expires, and may already be gone |
| AWS | Data Firehose, MSK, Amazon MQ | No failed copy, or a connected broker | A metric or a state only | Not supported | Not supported | Brokers are out of scope |
| AWS | ECS, EKS, S3, DynamoDB, RDS, ElastiCache, API Gateway | Not messaging | — | Not supported | Not supported | No message, so nothing to put back |
| Google Cloud | Pub/Sub | Dead-letter topic of each subscription | Reads the place that holds the failed message | ServiceHub puts one message back on its topic, on approval | Supported | No counts. Every subscription on that topic receives it again. Ends Unverified |
| Google Cloud | Pub/Sub | Backlog, oldest unacked age | A metric or a state only | Handed to a person | Being validated | No replay offered |
| Google Cloud | Eventarc | Undelivered events | Reads the failed records the service keeps | A person retries it in Pub/Sub | Being validated | Read only: events held in a trigger's dead-letter topic. Retry one in Pub/Sub, which puts it back on the topic this trigger reads from; every subscription on that topic receives it again. A trigger with no dead-letter policy keeps nothing |
| Google Cloud | Workflows | Failed runs | Reads the failed runs | Handed to a person | Being validated | Read only: failed and cancelled runs. Re-run in the Google Cloud console |
| Google Cloud | Cloud Scheduler | Jobs whose last attempt failed | Reads the failed runs | Detected, handed to an owner | Being validated | Read only: the last attempt of each job, not a history. A job that failed and then succeeded shows nothing. A paused job is listed, never counted as failed |
| Google Cloud | Dataflow, Dataproc, BigQuery, Cloud Tasks | No failed copy is kept | A metric or a state only | Not supported | Not supported | Only a job or lag metric exists |
| Google Cloud | Cloud Functions, Cloud Run, GKE, Cloud Storage, Firestore, Spanner, Apigee | Not messaging | — | Not supported | Not supported | No message, so nothing to put back |
<!-- coverage-table:end -->

## Know the limits

- **No replay in production.** Replay is refused on any connection marked Production, with no override. Investigate there; replay in dev and staging.
- **Only Azure confirms fixes out of the box.** AWS and Google Cloud say "verification required" until you switch on fix-confirming for that connection (its Configuration tab). Google Cloud often records no failure reason.
- **Anyone who can reach its port is the admin.** ServiceHub does not sign the browser in. Keep it on `localhost`, or behind a private network or a sign-in proxy.
- **Message content is stored unencrypted.** The first 500 characters of each dead-letter body, its properties and a hash are kept in the SQLite file, so protect the data folder like the queue. Cloud credentials and webhook URLs are encrypted. See [SECURITY.md](SECURITY.md).
- **Upgrades:** 4.2.x upgrades in place (same data folder and key; take a backup first). There is no upgrade from 4.0.0; its source stays at the [`v4.0.0` tag](https://github.com/debdevops/servicehub/tree/v4.0.0).

## How it stays safe

- **A person decides by default.** Every replay, by a person or the Agent, goes through one gate that **fails closed**: if a check cannot run, the replay is blocked.
- **Honest results.** Where a cloud cannot prove a fix held, the result says *verification required*, never *verified*.
- **Emergency stop.** Stops everything ServiceHub does on its own. Turning it on or off needs a reason and a typed word (`STOP` / `LIFT`), and both are recorded.
- **Evidence you can check offline.** Every recovery action goes into a hash-chained ledger. Export it and verify it without ServiceHub: `python3 scripts/verify-recovery-chain.py <export.json>` ([Recovery evidence](docs/RECOVERY-EVIDENCE.md)).
- **Credentials encrypted at rest** (AES-GCM), with [key rotation](docs/ENCRYPTION-KEY-ROTATION.md).

## Running it for real

- **One instance per data folder.** A second instance on the same folder refuses to start. Keep the SQLite file on a local disk, not a network share.
- **Hosting:** a small Azure VM, by [CLI](docs/HOSTING-AZURE-CLI.md) or [Portal](docs/HOSTING-AZURE-PORTAL.md) ([full runbook](docs/HOSTING-AZURE.md)). Read [App Service: should you?](docs/HOSTING-AZURE-APP-SERVICE.md) before choosing App Service. Terraform for all three clouds is in [`infra/`](infra/README.md) (not yet run against a real account).
- **Backups:** Configuration → Backup ([Backup and restore](docs/BACKUP-RESTORE.md)).
- **Access for others:** API keys (`X-API-KEY`) let a second person or a script work on the same connections, limited by Viewer, Operator, Approver or Admin roles. OIDC and Azure Easy Auth identify each signed-in person, but each of them gets a **separate workspace** with its own connections ([how access works](SECURITY.md#giving-a-person-or-a-script-access)). ServiceHub answers only to `localhost`, `127.0.0.1` and `[::1]` unless you set `AllowedHosts`. See [SECURITY.md](SECURITY.md).
- **Cloud permissions:** read/receive on the queues you want watched; send and delete only if you want to replay and purge. Prefer managed identity, IAM roles or workload identity over long-lived keys.

## Questions people ask

**How do I see why a message was dead-lettered in Azure Service Bus, AWS SQS or Google Pub/Sub?**
Connect the cloud and open its dead letters. ServiceHub shows each message's reason (when the cloud recorded one), body, properties and delivery history, grouped by why they failed. AWS SNS subscriptions and Google pull subscriptions record no reason, and ServiceHub says so instead of guessing.

**How do I replay dead-letter messages safely?**
Pick one message, several, or a group. You get a preview first: how many, where to, the risk, and which checks ran. Nothing moves until you confirm, and a running replay can be stopped.

**How do I know a replay fixed the problem?**
Each replay is watched and marked *Verified*, *Came back* or *Unverified*. Azure confirms this on its own; AWS and Google Cloud need fix-confirming switched on for that connection.

**Can it replay dead letters automatically?**
Yes, but only for a failure that has earned trust through enough verified fixes. Until then the Agent asks a person, and it stops again if results turn bad. There is also an Emergency stop.

**Which services does it support?**
Azure Service Bus, AWS SQS and SNS, and Google Pub/Sub, plus failed runs of Logic Apps, Event Grid, Step Functions, Kinesis and DynamoDB streams, Workflows, Eventarc and Cloud Scheduler. See [What it covers](#what-it-covers).

**Is it free? Where does my data go?**
Free and open source (MIT), and self-hosted: everything stays on your machine or server. Nothing is sent to anyone.

**Can I try it without a cloud account?**
Yes: [open the demo in your browser](https://debdevops.github.io/servicehub/), or run it locally and choose **Try it with sample data**.

**Can I keep an audit trail of who replayed what?**
Yes: the hash-chained [evidence ledger](docs/RECOVERY-EVIDENCE.md), which you can export and verify offline.

**Can an AI assistant query it?**
Yes, read-only, through the [MCP server](tools/mcp/README.md). There is also a summary for AI tools in [`llms.txt`](llms.txt).

## Documentation

| Guide | What it covers |
|---|---|
| [User guide](docs/USER-GUIDE.md) | For a first-time user: the problem, the map of the app, a fifteen-minute first run, a glossary |
| [Local setup](docs/LOCAL-SETUP.md) | Run, check and troubleshoot on your own machine (macOS, Linux, Windows), with or without Docker |
| [Run with Docker](docs/DOCKER.md) | Run the published image, update it, back it up, fix problems |
| [Azure](docs/clouds/azure.md) · [AWS](docs/clouds/aws.md) · [Google Cloud](docs/clouds/gcp.md) | Connect a cloud and use ServiceHub on it, with annotated screenshots |
| [Hosting on Azure](docs/HOSTING-AZURE.md) · [CLI](docs/HOSTING-AZURE-CLI.md) · [Portal](docs/HOSTING-AZURE-PORTAL.md) · [App Service](docs/HOSTING-AZURE-APP-SERVICE.md) | Run it always-on in Azure, safely |
| [Backup and restore](docs/BACKUP-RESTORE.md) | Take, check and restore a backup |
| [Encryption key rotation](docs/ENCRYPTION-KEY-ROTATION.md) | Rotate the key that protects stored credentials, and what to do if it leaks |
| [Recovery evidence](docs/RECOVERY-EVIDENCE.md) | The hash-chained ledger, and how an auditor verifies an export |
| [Adding a provider](docs/extending/adding-a-provider.md) · [Adding an agent](docs/extending/adding-an-agent.md) | For engineers extending ServiceHub |
| [MCP server](tools/mcp/README.md) | Read-only access for AI assistants |
| [Tests](tests/README.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md) | |

## Contributing

```bash
./runtest.sh --all     # everything CI runs (about 12 minutes; bash, so use WSL 2 on Windows)
```

See [CONTRIBUTING.md](CONTRIBUTING.md). Licensed under the [MIT License](LICENSE).
